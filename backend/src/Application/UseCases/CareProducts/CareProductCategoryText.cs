using System.Globalization;
using System.Text;
using NhuNguyetSpa.Domain.Enums;

namespace NhuNguyetSpa.Application.UseCases.CareProducts;

/// <summary>
/// Enum-to-code and Vietnamese label lookup for <see cref="CareProductCategory"/> (BR-CPR-01, BR-CPR-08), plus
/// accent-insensitive name normalization matching PostgreSQL <c>f_unaccent(lower(x))</c>.
/// </summary>
public static class CareProductCategoryText
{
    public sealed record CategoryInfo(CareProductCategory Category, string Code, string VietnameseLabel);

    public static readonly IReadOnlyList<CategoryInfo> All =
    [
        new(CareProductCategory.Cleanser, "cleanser", "Làm sạch"),
        new(CareProductCategory.Toner, "toner", "Cân bằng"),
        new(CareProductCategory.Exfoliant, "exfoliant", "Tẩy tế bào chết"),
        new(CareProductCategory.Serum, "serum", "Tinh chất"),
        new(CareProductCategory.Mask, "mask", "Mặt nạ"),
        new(CareProductCategory.Moisturizer, "moisturizer", "Dưỡng ẩm"),
        new(CareProductCategory.Sunscreen, "sunscreen", "Chống nắng"),
        new(CareProductCategory.MassageOil, "massage_oil", "Dầu massage"),
        new(CareProductCategory.HairCare, "hair_care", "Chăm sóc tóc"),
        new(CareProductCategory.BodyCare, "body_care", "Chăm sóc cơ thể"),
        new(CareProductCategory.Other, "other", "Khác"),
    ];

    private static readonly Dictionary<string, CareProductCategory> ByCode = All.ToDictionary(
        x => x.Code,
        x => x.Category,
        StringComparer.OrdinalIgnoreCase);

    private static readonly Dictionary<string, CareProductCategory> ByLabelOrCode = BuildFlexibleLookup();

    public static bool TryParseCode(string? raw, out CareProductCategory category)
    {
        category = default;
        return !string.IsNullOrWhiteSpace(raw) && ByCode.TryGetValue(raw.Trim(), out category);
    }

    /// <summary>Parses either the snake_case code or Vietnamese label (with or without accents) for Excel import (BR-CPR-08).</summary>
    public static bool TryParseImportValue(string? raw, out CareProductCategory category)
    {
        category = default;
        if (string.IsNullOrWhiteSpace(raw))
            return false;
        return ByLabelOrCode.TryGetValue(NormalizeKey(raw), out category);
    }

    public static bool TryParseStatusFilter(string? raw, out bool? isActive)
    {
        isActive = null;
        if (string.IsNullOrWhiteSpace(raw))
            return true;
        var trimmed = raw.Trim().ToLowerInvariant();
        if (trimmed == "active")
        {
            isActive = true;
            return true;
        }
        if (trimmed == "inactive")
        {
            isActive = false;
            return true;
        }
        return false;
    }

    /// <summary>Parses Excel optional status column ("active"/"đang dùng" → true, "inactive"/"ngừng dùng" → false, empty → true).</summary>
    public static bool TryParseImportStatus(string? raw, out bool isActive)
    {
        isActive = true;
        if (string.IsNullOrWhiteSpace(raw))
            return true;
        var key = NormalizeKey(raw);
        if (key is "active" or "dang dung" or "true" or "1" or "co")
        {
            isActive = true;
            return true;
        }
        if (key is "inactive" or "ngung dung" or "false" or "0" or "khong")
        {
            isActive = false;
            return true;
        }
        return false;
    }

    /// <summary>Lowercase + trim + collapse spaces + strip Vietnamese diacritics (including đ → d).</summary>
    public static string NormalizeKey(string value)
    {
        var trimmed = value.Trim().Normalize(NormalizationForm.FormD);
        var builder = new StringBuilder(trimmed.Length);
        var prevSpace = false;
        foreach (var ch in trimmed)
        {
            if (CharUnicodeInfo.GetUnicodeCategory(ch) == UnicodeCategory.NonSpacingMark)
                continue;
            var mapped = ch switch
            {
                'đ' or 'Đ' => 'd',
                _ => char.ToLowerInvariant(ch),
            };
            if (char.IsWhiteSpace(mapped))
            {
                if (!prevSpace)
                {
                    builder.Append(' ');
                    prevSpace = true;
                }
            }
            else
            {
                builder.Append(mapped);
                prevSpace = false;
            }
        }
        return builder.ToString().Normalize(NormalizationForm.FormC);
    }

    private static Dictionary<string, CareProductCategory> BuildFlexibleLookup()
    {
        var map = new Dictionary<string, CareProductCategory>(StringComparer.Ordinal);
        foreach (var item in All)
        {
            map[NormalizeKey(item.Code)] = item.Category;
            map[NormalizeKey(item.VietnameseLabel)] = item.Category;
            // Also support "code - VietnameseLabel" in case user picks a combined label
            map[NormalizeKey($"{item.Code} - {item.VietnameseLabel}")] = item.Category;
        }
        return map;
    }
}
