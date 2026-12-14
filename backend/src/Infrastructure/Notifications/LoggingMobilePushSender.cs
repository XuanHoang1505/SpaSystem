using Microsoft.Extensions.Logging;
using NhuNguyetSpa.Application.Interfaces.Notifications;

namespace NhuNguyetSpa.Infrastructure.Notifications;

/// <summary>Development/test mobile push provider: logs masked push payloads without hitting external services.</summary>
public sealed class LoggingMobilePushSender : IMobilePushSender
{
    private readonly ILogger<LoggingMobilePushSender> _logger;

    public LoggingMobilePushSender(ILogger<LoggingMobilePushSender> logger) => _logger = logger;

    public Task<MobilePushSendResult> SendBatchAsync(
        IReadOnlyList<MobilePushMessage> messages,
        CancellationToken cancellationToken = default)
    {
        foreach (var message in messages)
        {
            _logger.LogInformation(
                "MobilePush [log] to={Token} title={Title} type={Type} refType={RefType} refId={RefId} badge={Badge}",
                MaskToken(message.To),
                message.Title,
                message.Type,
                message.ReferenceType,
                message.ReferenceId,
                message.Badge);
        }

        return Task.FromResult(MobilePushSendResult.Empty);
    }

    internal static string MaskToken(string token)
    {
        if (string.IsNullOrWhiteSpace(token)) return "***";
        var trimmed = token.Trim();
        if (trimmed.Length <= 12) return "***";
        return $"{trimmed[..6]}...{trimmed[^4..]}";
    }
}
