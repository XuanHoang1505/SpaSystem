namespace NhuNguyetSpa.Application.DTOs.Care;

public sealed record AppointmentProductItemDto(
    Guid Id,
    Guid CareProductId,
    string Name,
    string? Brand,
    string? ImageUrl,
    string? Note,
    int SortOrder,
    bool IsProductActive);

public sealed record AppointmentProductsDto(
    Guid AppointmentId,
    bool CanEdit,
    DateOnly? EditDeadlineDate,
    IReadOnlyList<AppointmentProductItemDto> Items);

/// <summary>Compact internal summary embedded into appointment detail and internal treatment sessions (Q-94).</summary>
public sealed record AppointmentProductSummaryDto(
    Guid CareProductId,
    string Name,
    string? Brand,
    string? ImageUrl,
    string? Note);

public sealed record SaveAppointmentProductItem(
    Guid CareProductId,
    string? Note);

public sealed record SaveAppointmentProductsRequest(
    IReadOnlyList<SaveAppointmentProductItem> Products);
