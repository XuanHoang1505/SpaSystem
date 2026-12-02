using Microsoft.Extensions.Logging;
using NhuNguyetSpa.Application.Interfaces.Notifications;

namespace NhuNguyetSpa.Infrastructure.Notifications;

/// <summary>
/// Development/local SMS adapter: logs outbound reminders with a masked recipient instead of calling a paid gateway.
/// </summary>
public sealed class LoggingSmsSender : ISmsSender
{
    private readonly ILogger<LoggingSmsSender> _logger;

    public LoggingSmsSender(ILogger<LoggingSmsSender> logger)
    {
        _logger = logger;
    }

    public Task SendAsync(SmsMessage message, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(message);
        _logger.LogInformation("[SMS:log] To={Recipient} Body={Body}", PhoneNumberMask.Mask(message.PhoneNumber), message.Body);
        return Task.CompletedTask;
    }
}
