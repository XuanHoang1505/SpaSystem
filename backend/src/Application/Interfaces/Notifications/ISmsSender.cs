namespace NhuNguyetSpa.Application.Interfaces.Notifications;

/// <summary>
/// Port for sending outbound SMS messages (appointment reminders, BR-NTF-06).
/// Infrastructure provides <c>LoggingSmsSender</c> for local development and <c>InfiniReachSmsSender</c> for real SMS delivery.
/// </summary>
public interface ISmsSender
{
    Task SendAsync(SmsMessage message, CancellationToken cancellationToken = default);
}
