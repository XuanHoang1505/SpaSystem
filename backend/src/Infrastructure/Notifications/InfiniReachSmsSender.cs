using System.Net.Http.Json;
using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using NhuNguyetSpa.Application.Common.Options;
using NhuNguyetSpa.Application.Interfaces.Notifications;
using NhuNguyetSpa.Domain.Exceptions;

namespace NhuNguyetSpa.Infrastructure.Notifications;

/// <summary>
/// Sends SMS via InfiniReach Cloud API (<c>POST https://api.infinireach.io/api/v1/messages</c>) routed through the
/// connected Android SIM device. Credentials are checked per send so missing keys never stop the API from starting.
/// </summary>
public sealed class InfiniReachSmsSender : ISmsSender
{
    private const string FailureCode = "sms_send_failed";
    private const string FailureMessage = "Không gửi được tin nhắn SMS lúc này, vui lòng thử lại sau.";
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping,
    };

    private readonly HttpClient _httpClient;
    private readonly IOptions<SmsOptions> _options;
    private readonly ILogger<InfiniReachSmsSender> _logger;

    public InfiniReachSmsSender(HttpClient httpClient, IOptions<SmsOptions> options, ILogger<InfiniReachSmsSender> logger)
    {
        _httpClient = httpClient;
        _options = options;
        _logger = logger;
    }

    public async Task SendAsync(SmsMessage message, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(message);
        var settings = _options.Value.InfiniReach;
        if (string.IsNullOrWhiteSpace(settings.ApiKey) || string.IsNullOrWhiteSpace(settings.FromNumber))
        {
            _logger.LogError("InfiniReach SMS is not configured: set SMS_INFINIREACH_API_KEY and SMS_INFINIREACH_FROM_NUMBER in .env");
            throw new ServiceUnavailableException(FailureMessage, FailureCode);
        }

        var payload = new InfiniReachSendRequest(
            To: message.PhoneNumber,
            From: settings.FromNumber.Trim(),
            Channel: settings.Channel.Trim().ToLowerInvariant(),
            Message: message.Body,
            ExternalId: string.IsNullOrWhiteSpace(message.ExternalId) ? null : message.ExternalId.Trim());

        using var request = new HttpRequestMessage(HttpMethod.Post, "api/v1/messages")
        {
            Content = JsonContent.Create(payload, options: JsonOptions),
        };
        request.Headers.Add("X-API-Key", settings.ApiKey.Trim());

        try
        {
            using var response = await _httpClient.SendAsync(request, cancellationToken);
            if (response.IsSuccessStatusCode)
            {
                _logger.LogInformation("Queued InfiniReach SMS to {Recipient}", PhoneNumberMask.Mask(message.PhoneNumber));
                return;
            }

            var responseBody = await response.Content.ReadAsStringAsync(cancellationToken);
            var reason = TryReadErrorMessage(responseBody);
            _logger.LogWarning("InfiniReach SMS to {Recipient} failed with HTTP {StatusCode} ({Reason}).",
                PhoneNumberMask.Mask(message.PhoneNumber), (int)response.StatusCode, reason ?? "unknown");
            throw new ServiceUnavailableException(FailureMessage, FailureCode);
        }
        catch (ServiceUnavailableException)
        {
            throw;
        }
        catch (Exception exception) when (exception is not OperationCanceledException || !cancellationToken.IsCancellationRequested)
        {
            _logger.LogWarning("InfiniReach SMS to {Recipient} failed: {ErrorType}: {ErrorMessage}",
                PhoneNumberMask.Mask(message.PhoneNumber), exception.GetType().Name, exception.Message);
            throw new ServiceUnavailableException(FailureMessage, FailureCode);
        }
    }

    private static string? TryReadErrorMessage(string responseBody)
    {
        if (string.IsNullOrWhiteSpace(responseBody))
            return null;
        try
        {
            using var doc = JsonDocument.Parse(responseBody);
            if (doc.RootElement.TryGetProperty("error", out var error))
                return error.ToString();
            if (doc.RootElement.TryGetProperty("message", out var msg))
                return msg.ToString();
        }
        catch (JsonException)
        {
            // Non-JSON gateway error body.
        }

        return null;
    }

    private sealed record InfiniReachSendRequest(
        [property: JsonPropertyName("to")] string To,
        [property: JsonPropertyName("from")] string From,
        [property: JsonPropertyName("channel")] string Channel,
        [property: JsonPropertyName("message")] string Message,
        [property: JsonPropertyName("externalId"), JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] string? ExternalId);
}
