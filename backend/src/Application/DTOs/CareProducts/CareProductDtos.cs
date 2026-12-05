using NhuNguyetSpa.Domain.Enums;

namespace NhuNguyetSpa.Application.DTOs.CareProducts;

public sealed class CareProductListQuery
{
    public string? Category { get; set; }
    public string? Status { get; set; }
}

public sealed record CareProductSearchCriteria(
    string? Search,
    CareProductCategory? Category,
    bool? IsActive,
    int PageNumber,
    int PageSize);

public sealed record CareProductDto(
    Guid Id,
    string Name,
    string? Brand,
    CareProductCategory Category,
    string? Description,
    string? ImageUrl,
    bool IsActive,
    int UsageCount);

public sealed record CreateCareProductRequest(
    string Name,
    string? Brand,
    string Category,
    string? Description);

public sealed record UpdateCareProductRequest(
    string Name,
    string? Brand,
    string Category,
    string? Description,
    bool IsActive);

public sealed record CareProductImportFileRequest(
    string FileName,
    string ContentType,
    long Length,
    Func<Stream> OpenReadStream);

public sealed record CareProductImportRow(
    int RowNumber,
    string? Name,
    string? Brand,
    string? CategoryRaw,
    string? Description,
    string? StatusRaw);

public sealed record CareProductImportRowErrorDto(
    int RowNumber,
    string? Name,
    string Code,
    string Message);

public sealed record CareProductImportResultDto(
    int TotalRows,
    int CreatedCount,
    int FailedCount,
    IReadOnlyList<CareProductImportRowErrorDto> Errors);
