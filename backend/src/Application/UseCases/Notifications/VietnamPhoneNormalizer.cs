using System.Diagnostics.CodeAnalysis;
using System.Text;

namespace NhuNguyetSpa.Application.UseCases.Notifications;

/// <summary>
/// Converts Vietnamese local phone numbers (<c>0xxxxxxxxx</c>) or already-prefixed numbers (<c>84xxxxxxxxx</c>,
/// <c>+84xxxxxxxxx</c>) into E.164 format (<c>+84xxxxxxxxx</c>) required by SMS gateways.
/// </summary>
public static class VietnamPhoneNormalizer
{
    public static bool TryNormalize(string? rawPhoneNumber, [NotNullWhen(true)] out string? e164PhoneNumber)
    {
        e164PhoneNumber = null;
        if (string.IsNullOrWhiteSpace(rawPhoneNumber))
            return false;

        var trimmed = rawPhoneNumber.Trim();
        var hasLeadingPlus = trimmed[0] == '+';
        var digits = new StringBuilder(trimmed.Length);
        for (var i = hasLeadingPlus ? 1 : 0; i < trimmed.Length; i++)
        {
            var ch = trimmed[i];
            if (char.IsAsciiDigit(ch))
                digits.Append(ch);
            else if (ch is not (' ' or '-' or '.'))
                return false;
        }

        var normalized = digits.ToString();
        if (!hasLeadingPlus && normalized.Length == 10 && normalized[0] == '0' && normalized[1] != '0')
        {
            e164PhoneNumber = "+84" + normalized[1..];
            return true;
        }

        if (normalized.Length == 11 && normalized.StartsWith("84", StringComparison.Ordinal) && normalized[2] != '0')
        {
            e164PhoneNumber = "+" + normalized;
            return true;
        }

        return false;
    }
}
