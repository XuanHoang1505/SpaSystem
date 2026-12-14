using NhuNguyetSpa.Domain.Common;
using NhuNguyetSpa.Domain.Enums;

namespace NhuNguyetSpa.Domain.Entities;

/// <summary>
/// Table <c>user_push_tokens</c> (UC-SPA-34 / Q-99): mobile device push tokens belonging to signed-in users.
/// One physical device token belongs to at most one user at a time; signing in as another user on the same
/// device transfers ownership so notifications never leak to the previous account.
/// </summary>
public sealed class UserPushToken : BaseEntity, IHasCreatedAt
{
    public const int TokenMaxLength = 255;
    public const int DeviceNameMaxLength = 120;

    public Guid UserId { get; private set; }
    public User User { get; private set; } = null!;
    public string Token { get; private set; } = string.Empty;
    public PushPlatform Platform { get; private set; }
    public string? DeviceName { get; private set; }
    public bool IsActive { get; private set; } = true;
    public DateTime LastSeenAtUtc { get; private set; }
    public DateTime CreatedAtUtc { get; set; }
    public DateTime UpdatedAtUtc { get; private set; }

    private UserPushToken() { }

    public static UserPushToken Create(
        Guid userId,
        string token,
        PushPlatform platform,
        string? deviceName,
        DateTime nowUtc)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(token);
        var normalizedToken = token.Trim();
        var normalizedDevice = NormalizeDeviceName(deviceName);

        return new UserPushToken
        {
            UserId = userId,
            Token = normalizedToken,
            Platform = platform,
            DeviceName = normalizedDevice,
            IsActive = true,
            LastSeenAtUtc = nowUtc,
            CreatedAtUtc = nowUtc,
            UpdatedAtUtc = nowUtc,
        };
    }

    /// <summary>Transfers ownership (if another user signed in on the same device) and marks the token active.</summary>
    public void Refresh(Guid userId, PushPlatform platform, string? deviceName, DateTime nowUtc)
    {
        UserId = userId;
        Platform = platform;
        DeviceName = NormalizeDeviceName(deviceName);
        IsActive = true;
        LastSeenAtUtc = nowUtc;
        UpdatedAtUtc = nowUtc;
    }

    public bool Deactivate(DateTime nowUtc)
    {
        if (!IsActive) return false;
        IsActive = false;
        UpdatedAtUtc = nowUtc;
        return true;
    }

    private static string? NormalizeDeviceName(string? value)
    {
        if (string.IsNullOrWhiteSpace(value)) return null;
        var trimmed = value.Trim();
        return trimmed.Length <= DeviceNameMaxLength ? trimmed : trimmed[..DeviceNameMaxLength];
    }
}
