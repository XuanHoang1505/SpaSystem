using NhuNguyetSpa.Domain.Enums;

namespace NhuNguyetSpa.Application.Interfaces.Notifications;

public sealed record MobilePushMessage(
    string To,
    string Title,
    string Body,
    int? Badge,
    Guid NotificationId,
    NotificationType Type,
    NotificationReferenceType? ReferenceType,
    Guid? ReferenceId);

public sealed record MobilePushSendResult(IReadOnlyList<string> InvalidTokens)
{
    public static readonly MobilePushSendResult Empty = new([]);
}

/// <summary>Sends outbound mobile push notifications to the configured provider (<c>log</c> or <c>expo</c>).</summary>
public interface IMobilePushSender
{
    Task<MobilePushSendResult> SendBatchAsync(
        IReadOnlyList<MobilePushMessage> messages,
        CancellationToken cancellationToken = default);
}
