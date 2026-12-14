using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using NhuNguyetSpa.Application.Common.Interfaces;
using NhuNguyetSpa.Application.Common.Options;
using NhuNguyetSpa.Application.Interfaces.Notifications;
using NhuNguyetSpa.Application.Interfaces.Repositories;

namespace NhuNguyetSpa.Infrastructure.BackgroundJobs;

/// <summary>
/// Consumes committed notification batches from <see cref="IMobilePushQueue"/> and delivers mobile push notifications
/// asynchronously to each recipient's active device tokens. Deactivates tokens reported as <c>DeviceNotRegistered</c>.
/// </summary>
public sealed class MobilePushBackgroundService : BackgroundService
{
    private readonly IMobilePushQueue _queue;
    private readonly IServiceScopeFactory _scopes;
    private readonly IOptions<PushNotificationOptions> _options;
    private readonly IDateTimeProvider _clock;
    private readonly ILogger<MobilePushBackgroundService> _logger;

    public MobilePushBackgroundService(
        IMobilePushQueue queue,
        IServiceScopeFactory scopes,
        IOptions<PushNotificationOptions> options,
        IDateTimeProvider clock,
        ILogger<MobilePushBackgroundService> logger)
    {
        _queue = queue;
        _scopes = scopes;
        _options = options;
        _clock = clock;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await foreach (var batch in _queue.ReadAllAsync(stoppingToken))
        {
            if (!_options.Value.Enabled || batch.Count == 0)
                continue;

            await ProcessBatchAsync(batch, stoppingToken);
        }
    }

    internal async Task ProcessBatchAsync(IReadOnlyList<MobilePushItem> batch, CancellationToken cancellationToken)
    {
        try
        {
            await using var scope = _scopes.CreateAsyncScope();
            var tokenRepository = scope.ServiceProvider.GetRequiredService<IUserPushTokenRepository>();
            var notificationRepository = scope.ServiceProvider.GetRequiredService<INotificationRepository>();
            var pushSender = scope.ServiceProvider.GetRequiredService<IMobilePushSender>();

            var recipientIds = batch.Select(item => item.UserId).Distinct().ToArray();
            var activeTokens = await tokenRepository.ListActiveByUserIdsAsync(recipientIds, cancellationToken);
            if (activeTokens.Count == 0)
                return;

            var tokensByUser = activeTokens
                .GroupBy(token => token.UserId)
                .ToDictionary(group => group.Key, group => group.ToList());

            var unreadCountByUser = new Dictionary<Guid, int>(tokensByUser.Count);
            foreach (var userId in tokensByUser.Keys)
                unreadCountByUser[userId] = await notificationRepository.CountUnreadAsync(userId, cancellationToken);

            var messages = new List<MobilePushMessage>();
            foreach (var item in batch)
            {
                if (!tokensByUser.TryGetValue(item.UserId, out var userTokens))
                    continue;

                var badge = unreadCountByUser.GetValueOrDefault(item.UserId);
                foreach (var device in userTokens)
                {
                    messages.Add(new MobilePushMessage(
                        To: device.Token,
                        Title: item.Title,
                        Body: item.Body,
                        Badge: badge,
                        NotificationId: item.NotificationId,
                        Type: item.Type,
                        ReferenceType: item.ReferenceType,
                        ReferenceId: item.ReferenceId));
                }
            }

            if (messages.Count == 0)
                return;

            var result = await pushSender.SendBatchAsync(messages, cancellationToken);
            if (result.InvalidTokens.Count > 0)
            {
                var deactivated = await tokenRepository.DeactivateByTokensAsync(result.InvalidTokens, _clock.UtcNow, cancellationToken);
                _logger.LogInformation("Deactivated {Count} unregistered mobile push tokens.", deactivated);
            }
        }
        catch (Exception exception) when (exception is not OperationCanceledException)
        {
            _logger.LogWarning(exception, "Failed to process mobile push batch of {Count} items.", batch.Count);
        }
    }
}
