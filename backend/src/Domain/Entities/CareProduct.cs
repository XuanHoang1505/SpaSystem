using NhuNguyetSpa.Domain.Common;
using NhuNguyetSpa.Domain.Enums;

namespace NhuNguyetSpa.Domain.Entities;

/// <summary>Table <c>care_products</c> (UC-SPA-35). See docs/domain/data-model.md and docs/specs/care-products.md.</summary>
public sealed class CareProduct : BaseAuditableEntity
{
    public const int NameMaxLength = 150;
    public const int BrandMaxLength = 100;
    public const int DescriptionMaxLength = 1000;
    public const int ImageUrlMaxLength = 500;

    public string Name { get; private set; } = string.Empty;
    public string? Brand { get; private set; }
    public CareProductCategory Category { get; private set; }
    public string? Description { get; private set; }
    public string? ImageUrl { get; private set; }
    public bool IsActive { get; private set; } = true;

    private CareProduct()
    {
    }

    public static CareProduct Create(
        string name,
        string? brand,
        CareProductCategory category,
        string? description,
        bool isActive = true)
    {
        var product = new CareProduct();
        product.Update(name, brand, category, description, isActive);
        return product;
    }

    public void Update(
        string name,
        string? brand,
        CareProductCategory category,
        string? description,
        bool isActive)
    {
        var trimmedName = name?.Trim() ?? string.Empty;
        if (trimmedName.Length == 0 || trimmedName.Length > NameMaxLength)
            throw new ArgumentException($"Tên sản phẩm phải từ 1 đến {NameMaxLength} ký tự.", nameof(name));

        var normalizedBrand = NormalizeOptional(brand, BrandMaxLength, nameof(brand));
        var normalizedDescription = NormalizeOptional(description, DescriptionMaxLength, nameof(description));

        Name = trimmedName;
        Brand = normalizedBrand;
        Category = category;
        Description = normalizedDescription;
        IsActive = isActive;
    }

    public void SetImage(string imageUrl)
    {
        var trimmed = imageUrl?.Trim() ?? string.Empty;
        if (trimmed.Length == 0 || trimmed.Length > ImageUrlMaxLength)
            throw new ArgumentException($"Đường dẫn ảnh phải từ 1 đến {ImageUrlMaxLength} ký tự.", nameof(imageUrl));

        ImageUrl = trimmed;
    }

    public void RemoveImage() => ImageUrl = null;

    private static string? NormalizeOptional(string? value, int maxLength, string paramName)
    {
        var trimmed = value?.Trim();
        if (string.IsNullOrEmpty(trimmed))
            return null;
        if (trimmed.Length > maxLength)
            throw new ArgumentException($"Giá trị không được vượt quá {maxLength} ký tự.", paramName);
        return trimmed;
    }
}
