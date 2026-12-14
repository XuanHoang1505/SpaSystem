using System.Text.RegularExpressions;
using FluentValidation;
using NhuNguyetSpa.Application.DTOs.Notifications;
using NhuNguyetSpa.Domain.Entities;

namespace NhuNguyetSpa.Application.UseCases.Notifications;

public sealed partial class RegisterPushTokenRequestValidator : AbstractValidator<RegisterPushTokenRequest>
{
    public RegisterPushTokenRequestValidator()
    {
        RuleFor(x => x.Token)
            .NotEmpty().WithMessage("Push token không được để trống.")
            .Must(token => token.Trim().Length <= UserPushToken.TokenMaxLength)
            .WithMessage($"Push token tối đa {UserPushToken.TokenMaxLength} ký tự.")
            .Must(IsValidExpoToken)
            .WithMessage("Push token không đúng định dạng Expo Push Token.");

        RuleFor(x => x.Platform)
            .IsInEnum().WithMessage("Nền tảng thiết bị không hợp lệ.");

        RuleFor(x => x.DeviceName)
            .MaximumLength(UserPushToken.DeviceNameMaxLength)
            .When(x => !string.IsNullOrWhiteSpace(x.DeviceName))
            .WithMessage($"Tên thiết bị tối đa {UserPushToken.DeviceNameMaxLength} ký tự.");
    }

    internal static bool IsValidExpoToken(string? token) =>
        !string.IsNullOrWhiteSpace(token) && ExpoTokenRegex().IsMatch(token.Trim());

    [GeneratedRegex(@"^(ExponentPushToken|ExpoPushToken)\[[^\s\[\]]+\]$", RegexOptions.CultureInvariant)]
    private static partial Regex ExpoTokenRegex();
}

public sealed class UnregisterPushTokenRequestValidator : AbstractValidator<UnregisterPushTokenRequest>
{
    public UnregisterPushTokenRequestValidator()
    {
        RuleFor(x => x.Token)
            .NotEmpty().WithMessage("Push token không được để trống.")
            .Must(token => token.Trim().Length <= UserPushToken.TokenMaxLength)
            .WithMessage($"Push token tối đa {UserPushToken.TokenMaxLength} ký tự.");
    }
}
