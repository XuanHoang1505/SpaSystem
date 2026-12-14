using NhuNguyetSpa.Domain.Enums;

namespace NhuNguyetSpa.Application.Interfaces.Notifications;

public sealed record MobilePushItem(
    Guid NotificationId,
    Guid UserId,
    NotificationType Type,
    string Title,
    string Body,
    NotificationReferenceType? ReferenceType,
    Guid? ReferenceId);

/// <summary>Non-blocking queue bridging committed notifications to the background mobile push worker.</summary>
public interface IMobilePushQueue
{
    void TryEnqueue(IReadOnlyList<MobilePushItem> items);

    IAsyncEnumerable<IReadOnlyList<MobilePushItem>> ReadAllAsync(CancellationToken cancellationToken);
}
