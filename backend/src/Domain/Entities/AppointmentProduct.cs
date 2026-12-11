using NhuNguyetSpa.Domain.Common;

namespace NhuNguyetSpa.Domain.Entities;

/// <summary>
/// Table <c>appointment_products</c> (UC-SPA-36). Captures product name and brand snapshots at recording time (BR-CPR-04);
/// internal only for staff and owner (Q-94).
/// </summary>
public sealed class AppointmentProduct : BaseAuditableEntity
{
    public const int NoteMaxLength = 255;

    public Guid AppointmentId { get; private set; }
    public Appointment Appointment { get; private set; } = null!;
    public Guid CareProductId { get; private set; }
    public CareProduct CareProduct { get; private set; } = null!;
    public string ProductName { get; private set; } = string.Empty;
    public string? Brand { get; private set; }
    public string? Note { get; private set; }
    public int SortOrder { get; private set; }

    private AppointmentProduct()
    {
    }

    public static AppointmentProduct Create(
        Guid appointmentId,
        Guid careProductId,
        string productName,
        string? brand,
        string? note,
        int sortOrder)
    {
        if (appointmentId == Guid.Empty)
            throw new ArgumentException("Mã lịch hẹn không hợp lệ.", nameof(appointmentId));
        if (careProductId == Guid.Empty)
            throw new ArgumentException("Mã sản phẩm không hợp lệ.", nameof(careProductId));

        var trimmedName = productName?.Trim() ?? string.Empty;
        if (trimmedName.Length == 0 || trimmedName.Length > CareProduct.NameMaxLength)
            throw new ArgumentException($"Tên sản phẩm chụp phải từ 1 đến {CareProduct.NameMaxLength} ký tự.", nameof(productName));

        var normalizedBrand = string.IsNullOrWhiteSpace(brand) ? null : brand.Trim();
        if (normalizedBrand is not null && normalizedBrand.Length > CareProduct.BrandMaxLength)
            throw new ArgumentException($"Thương hiệu không được vượt quá {CareProduct.BrandMaxLength} ký tự.", nameof(brand));

        var normalizedNote = string.IsNullOrWhiteSpace(note) ? null : note.Trim();
        if (normalizedNote is not null && normalizedNote.Length > NoteMaxLength)
            throw new ArgumentException($"Ghi chú không được vượt quá {NoteMaxLength} ký tự.", nameof(note));

        if (sortOrder < 1)
            throw new ArgumentOutOfRangeException(nameof(sortOrder), "Thứ tự phải lớn hơn hoặc bằng 1.");

        return new AppointmentProduct
        {
            AppointmentId = appointmentId,
            CareProductId = careProductId,
            ProductName = trimmedName,
            Brand = normalizedBrand,
            Note = normalizedNote,
            SortOrder = sortOrder,
        };
    }
}
