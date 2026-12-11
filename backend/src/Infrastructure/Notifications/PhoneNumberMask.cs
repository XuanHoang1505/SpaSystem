namespace NhuNguyetSpa.Infrastructure.Notifications;

/// <summary>Hides the middle digits of a phone number in logs: <c>+84901234567</c> → <c>+8490***4567</c>.</summary>
public static class PhoneNumberMask
{
    public static string Mask(string? phoneNumber)
    {
        if (string.IsNullOrWhiteSpace(phoneNumber))
            return "***";

        var trimmed = phoneNumber.Trim();
        if (trimmed.Length <= 6)
            return "***";

        var prefixLength = trimmed.StartsWith('+') ? 5 : 3;
        const int suffixLength = 4;
        if (trimmed.Length <= prefixLength + suffixLength)
            return trimmed[..2] + "***" + trimmed[^2..];

        return trimmed[..prefixLength] + "***" + trimmed[^suffixLength..];
    }
}
