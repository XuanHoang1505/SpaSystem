namespace NhuNguyetSpa.Application.Common.Options;

/// <summary>
/// Configuration for mobile push notification delivery (<c>PushNotifications</c> section; overridden via <c>PUSH_*</c> in <c>.env</c>).
/// </summary>
public sealed class PushNotificationOptions
{
    public const string SectionName = "PushNotifications";
    public const string LogProvider = "log";
    public const string ExpoProvider = "expo";

    public bool Enabled { get; set; }

    public string Provider { get; set; } = LogProvider;

    public int TimeoutSeconds { get; set; } = 15;

    public int MaxTokensPerUser { get; set; } = 10;

    public int BatchSize { get; set; } = 100;

    public ExpoPushOptions Expo { get; set; } = new();

    public static bool IsValid(PushNotificationOptions options)
    {
        ArgumentNullException.ThrowIfNull(options);
        var provider = options.Provider?.Trim().ToLowerInvariant();
        return provider is LogProvider or ExpoProvider
               && options.TimeoutSeconds is >= 3 and <= 60
               && options.MaxTokensPerUser is >= 1 and <= 50
               && options.BatchSize is >= 1 and <= 100
               && Uri.TryCreate(options.Expo.Endpoint, UriKind.Absolute, out _);
    }
}

public sealed class ExpoPushOptions
{
    public const string DefaultEndpoint = "https://exp.host/--/api/v2/push/send";

    public string Endpoint { get; set; } = DefaultEndpoint;

    /// <summary>Optional Expo Push Security access token (sent as <c>Authorization: Bearer</c> when configured).</summary>
    public string AccessToken { get; set; } = string.Empty;
}
