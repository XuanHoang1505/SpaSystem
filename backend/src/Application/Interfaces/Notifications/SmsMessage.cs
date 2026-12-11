namespace NhuNguyetSpa.Application.Interfaces.Notifications;

/// <summary>
/// An outbound SMS message addressed to an E.164 phone number (for example <c>+84901234567</c>).
/// <paramref name="ExternalId"/> carries an optional idempotency key (such as the reminder dedup key) for gateways that support it.
/// </summary>
public sealed record SmsMessage(string PhoneNumber, string Body, string? ExternalId = null);
