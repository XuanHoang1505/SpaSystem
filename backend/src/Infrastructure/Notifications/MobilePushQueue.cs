using System.Threading.Channels;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using NhuNguyetSpa.Application.Common.Options;
using NhuNguyetSpa.Application.Interfaces.Notifications;

namespace NhuNguyetSpa.Infrastructure.Notifications;

/// <summary>
/// Bounded in-memory queue for outbound mobile push batches. Never blocks the HTTP request or EF interceptor;
/// if the channel fills under sustained outage, oldest unsent batches are dropped and logged.
/// </summary>
public sealed class MobilePushQueue : IMobilePushQueue
{
    private const int Capacity = 1024;

    private readonly Channel<IReadOnlyList<MobilePushItem>> _channel;
    private readonly IOptions<PushNotificationOptions> _options;
    private readonly ILogger<MobilePushQueue> _logger;

    public MobilePushQueue(IOptions<PushNotificationOptions> options, ILogger<MobilePushQueue> logger)
    {
        _options = options;
        _logger = logger;
        _channel = Channel.CreateBounded<IReadOnlyList<MobilePushItem>>(new BoundedChannelOptions(Capacity)
        {
            FullMode = BoundedChannelFullMode.DropOldest,
            SingleReader = true,
            SingleWriter = false,
        });
    }

    public void TryEnqueue(IReadOnlyList<MobilePushItem> items)
    {
        if (items.Count == 0 || !_options.Value.Enabled)
            return;

        if (!_channel.Writer.TryWrite(items))
            _logger.LogWarning("Could not enqueue {Count} mobile push items.", items.Count);
    }

    public IAsyncEnumerable<IReadOnlyList<MobilePushItem>> ReadAllAsync(CancellationToken cancellationToken) =>
        _channel.Reader.ReadAllAsync(cancellationToken);
}
