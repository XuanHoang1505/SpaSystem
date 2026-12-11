using System.Collections.Concurrent;
using NhuNguyetSpa.Application.Interfaces.Notifications;
using NhuNguyetSpa.Domain.Exceptions;

namespace NhuNguyetSpa.IntegrationTests.Infrastructure;

/// <summary>Records outbound SMS messages instead of calling the gateway; supports simulating outages per recipient.</summary>
public sealed class FakeSmsSender : ISmsSender
{
    private readonly ConcurrentQueue<SmsMessage> _sent = new();

    public bool Fail { get; set; }

    public Func<SmsMessage, bool>? FailWhen { get; set; }

    public IReadOnlyCollection<SmsMessage> Sent => _sent.ToArray();

    public Task SendAsync(SmsMessage message, CancellationToken cancellationToken = default)
    {
        if (Fail || (FailWhen is not null && FailWhen(message)))
            throw new ServiceUnavailableException("Không gửi được tin nhắn SMS lúc này, vui lòng thử lại sau.", "sms_send_failed");
        _sent.Enqueue(message);
        return Task.CompletedTask;
    }

    public IReadOnlyList<SmsMessage> SentTo(string e164Phone) =>
        _sent.Where(message => string.Equals(message.PhoneNumber, e164Phone, StringComparison.Ordinal)).ToList();

    public void Clear()
    {
        while (_sent.TryDequeue(out _))
        {
        }
    }
}
