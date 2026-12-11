namespace NhuNguyetSpa.Application.Common.Options;

/// <summary>
/// Configuration for outbound SMS delivery (<c>Sms</c> section; overridden via <c>SMS_*</c> in <c>.env</c>).
/// Credentials are checked per send so the API still starts when SMS keys are not configured.
/// </summary>
public sealed class SmsOptions
{
    public const string SectionName = "Sms";
    public const string LogProvider = "log";
    public const string InfiniReachProvider = "infinireach";

    public bool Enabled { get; set; }

    public string Provider { get; set; } = LogProvider;

    public int TimeoutSeconds { get; set; } = 15;

    public InfiniReachSmsOptions InfiniReach { get; set; } = new();

    public static bool IsValid(SmsOptions options)
    {
        ArgumentNullException.ThrowIfNull(options);
        var provider = options.Provider?.Trim().ToLowerInvariant();
        return provider is LogProvider or InfiniReachProvider
               && options.TimeoutSeconds is >= 3 and <= 60
               && Uri.TryCreate(options.InfiniReach.BaseUrl, UriKind.Absolute, out _)
               && !string.IsNullOrWhiteSpace(options.InfiniReach.Channel);
    }
}

public sealed class InfiniReachSmsOptions
{
    public const string DefaultBaseUrl = "https://api.infinireach.io/";

    public string BaseUrl { get; set; } = DefaultBaseUrl;

    public string ApiKey { get; set; } = string.Empty;

    public string FromNumber { get; set; } = string.Empty;

    public string Channel { get; set; } = "sms";
}
