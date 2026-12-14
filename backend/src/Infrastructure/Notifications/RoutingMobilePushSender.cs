using Microsoft.Extensions.Options;
using NhuNguyetSpa.Application.Common.Options;
using NhuNguyetSpa.Application.Interfaces.Notifications;

namespace NhuNguyetSpa.Infrastructure.Notifications;

/// <summary>Routes outbound mobile push messages to the configured provider (<c>log</c> or <c>expo</c>).</summary>
public sealed class RoutingMobilePushSender : IMobilePushSender
{
    private readonly IOptions<PushNotificationOptions> _options;
    private readonly LoggingMobilePushSender _loggingSender;
    private readonly ExpoMobilePushSender _expoSender;

    public RoutingMobilePushSender(
        IOptions<PushNotificationOptions> options,
        LoggingMobilePushSender loggingSender,
        ExpoMobilePushSender expoSender)
    {
        _options = options;
        _loggingSender = loggingSender;
        _expoSender = expoSender;
    }

    public Task<MobilePushSendResult> SendBatchAsync(
        IReadOnlyList<MobilePushMessage> messages,
        CancellationToken cancellationToken = default)
    {
        if (messages.Count == 0)
            return Task.FromResult(MobilePushSendResult.Empty);

        var provider = _options.Value.Provider?.Trim().ToLowerInvariant();
        return provider == PushNotificationOptions.ExpoProvider
            ? _expoSender.SendBatchAsync(messages, cancellationToken)
            : _loggingSender.SendBatchAsync(messages, cancellationToken);
    }
}
