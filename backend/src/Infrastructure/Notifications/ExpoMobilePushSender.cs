using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using NhuNguyetSpa.Application.Common.Options;
using NhuNguyetSpa.Application.Interfaces.Notifications;

namespace NhuNguyetSpa.Infrastructure.Notifications;

/// <summary>
/// Sends push notification batches to the Expo Push Service (<c>https://exp.host/--/api/v2/push/send</c>).
/// Automatically chunks messages into batches of <see cref="PushNotificationOptions.BatchSize"/> (max 100)
/// and reports any <c>DeviceNotRegistered</c> tokens so callers can deactivate them.
/// </summary>
public sealed class ExpoMobilePushSender : IMobilePushSender
{
    private const string DeviceNotRegisteredError = "DeviceNotRegistered";

    private static readonly JsonSerializerOptions SerializerOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
    };

    private readonly HttpClient _http;
    private readonly IOptions<PushNotificationOptions> _options;
    private readonly ILogger<ExpoMobilePushSender> _logger;

    public ExpoMobilePushSender(
        HttpClient http,
        IOptions<PushNotificationOptions> options,
        ILogger<ExpoMobilePushSender> logger)
    {
        _http = http;
        _options = options;
        _logger = logger;
    }

    public async Task<MobilePushSendResult> SendBatchAsync(
        IReadOnlyList<MobilePushMessage> messages,
        CancellationToken cancellationToken = default)
    {
        if (messages.Count == 0)
            return MobilePushSendResult.Empty;

        var opts = _options.Value;
        var batchSize = Math.Clamp(opts.BatchSize, 1, 100);
        var invalidTokens = new HashSet<string>(StringComparer.Ordinal);

        for (var offset = 0; offset < messages.Count; offset += batchSize)
        {
            var chunk = messages.Skip(offset).Take(batchSize).ToList();
            var payload = chunk.Select(MapPayload).ToList();

            using var request = new HttpRequestMessage(HttpMethod.Post, opts.Expo.Endpoint);
            request.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));
            if (!string.IsNullOrWhiteSpace(opts.Expo.AccessToken))
                request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", opts.Expo.AccessToken.Trim());
            request.Content = JsonContent.Create(payload, options: SerializerOptions);

            try
            {
                using var response = await _http.SendAsync(request, cancellationToken);
                if (!response.IsSuccessStatusCode)
                {
                    var body = await response.Content.ReadAsStringAsync(cancellationToken);
                    _logger.LogWarning(
                        "Expo Push API returned HTTP {StatusCode} for chunk of {Count} messages: {Body}",
                        (int)response.StatusCode,
                        chunk.Count,
                        body.Length > 300 ? body[..300] : body);
                    continue;
                }

                var ticketResponse = await response.Content.ReadFromJsonAsync<ExpoPushTicketResponse>(SerializerOptions, cancellationToken);
                if (ticketResponse?.Data is null)
                    continue;

                for (var i = 0; i < ticketResponse.Data.Count && i < chunk.Count; i++)
                {
                    var ticket = ticketResponse.Data[i];
                    if (!string.Equals(ticket.Status, "error", StringComparison.OrdinalIgnoreCase))
                        continue;

                    var errorCode = ticket.Details?.Error;
                    if (string.Equals(errorCode, DeviceNotRegisteredError, StringComparison.OrdinalIgnoreCase))
                    {
                        invalidTokens.Add(chunk[i].To);
                    }
                    else
                    {
                        _logger.LogWarning(
                            "Expo push ticket error for token {Token}: code={ErrorCode} message={Message}",
                            LoggingMobilePushSender.MaskToken(chunk[i].To),
                            errorCode ?? "unknown",
                            ticket.Message);
                    }
                }
            }
            catch (Exception exception) when (exception is not OperationCanceledException)
            {
                _logger.LogWarning(exception, "Failed to send Expo push batch of {Count} messages.", chunk.Count);
            }
        }

        return invalidTokens.Count == 0
            ? MobilePushSendResult.Empty
            : new MobilePushSendResult([.. invalidTokens]);
    }

    private static ExpoPushPayload MapPayload(MobilePushMessage message) => new(
        To: message.To,
        Title: message.Title,
        Body: message.Body,
        Sound: "default",
        Badge: message.Badge,
        ChannelId: "default",
        Priority: "high",
        Data: new ExpoPushData(
            NotificationId: message.NotificationId.ToString("D"),
            Type: ToSnakeCase(message.Type),
            ReferenceType: message.ReferenceType.HasValue ? ToSnakeCase(message.ReferenceType.Value) : null,
            ReferenceId: message.ReferenceId?.ToString("D")));

    private static string ToSnakeCase<TEnum>(TEnum value) where TEnum : struct, Enum =>
        JsonNamingPolicy.SnakeCaseLower.ConvertName(value.ToString());

    private sealed record ExpoPushPayload(
        string To,
        string Title,
        string Body,
        string Sound,
        int? Badge,
        string ChannelId,
        string Priority,
        ExpoPushData Data);

    private sealed record ExpoPushData(
        string NotificationId,
        string Type,
        string? ReferenceType,
        string? ReferenceId);

    private sealed record ExpoPushTicketResponse(List<ExpoPushTicket>? Data);

    private sealed record ExpoPushTicket(string? Status, string? Message, ExpoPushTicketDetails? Details);

    private sealed record ExpoPushTicketDetails(string? Error);
}
