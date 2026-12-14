using NhuNguyetSpa.Domain.Enums;

namespace NhuNguyetSpa.Application.DTOs.Notifications;

public sealed record RegisterPushTokenRequest(
    string Token,
    PushPlatform Platform,
    string? DeviceName = null);

public sealed record UnregisterPushTokenRequest(string Token);
