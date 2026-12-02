using Microsoft.Extensions.Options;
using NhuNguyetSpa.Application.Common.Options;
using NhuNguyetSpa.Application.Interfaces.Notifications;

namespace NhuNguyetSpa.Infrastructure.Notifications;

/// <summary>Routes outbound SMS messages to the configured provider (<c>log</c> or <c>infinireach</c>).</summary>
public sealed class RoutingSmsSender : ISmsSender
{
    private readonly IOptions<SmsOptions> _options;
    private readonly LoggingSmsSender _loggingSender;
    private readonly InfiniReachSmsSender _infiniReachSender;

    public RoutingSmsSender(IOptions<SmsOptions> options, LoggingSmsSender loggingSender, InfiniReachSmsSender infiniReachSender)
    {
        _options = options;
        _loggingSender = loggingSender;
        _infiniReachSender = infiniReachSender;
    }

    public Task SendAsync(SmsMessage message, CancellationToken cancellationToken = default)
    {
        var provider = _options.Value.Provider?.Trim().ToLowerInvariant();
        return provider == SmsOptions.InfiniReachProvider
            ? _infiniReachSender.SendAsync(message, cancellationToken)
            : _loggingSender.SendAsync(message, cancellationToken);
    }
}
