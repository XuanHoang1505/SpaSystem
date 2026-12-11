using Microsoft.Extensions.Options;
using NhuNguyetSpa.Application.Common.Models;
using NhuNguyetSpa.Application.Common.Options;
using NhuNguyetSpa.Application.DTOs.CareProducts;
using NhuNguyetSpa.Application.Interfaces.Persistence;
using NhuNguyetSpa.Application.Interfaces.Repositories;
using NhuNguyetSpa.Application.Interfaces.Services.CareProducts;
using NhuNguyetSpa.Domain.Entities;

namespace NhuNguyetSpa.Application.UseCases.CareProducts;

/// <summary>
/// Excel batch import and template download for care products (BR-CPR-08, Q-98):
/// partial import, create-only (duplicates against DB or earlier rows in the same file are reported as row errors).
/// </summary>
public sealed class CareProductImportService : ICareProductImportService
{
    private const string ExpectedExtension = ".xlsx";

    private readonly ICareProductRepository _products;
    private readonly IUnitOfWork _unitOfWork;
    private readonly ICareProductExcelCodec _codec;
    private readonly IOptions<CareProductsOptions> _options;

    public CareProductImportService(
        ICareProductRepository products,
        IUnitOfWork unitOfWork,
        ICareProductExcelCodec codec,
        IOptions<CareProductsOptions> options)
    {
        _products = products;
        _unitOfWork = unitOfWork;
        _codec = codec;
        _options = options;
    }

    public byte[] BuildTemplate() => _codec.BuildTemplate();

    public async Task<OperationResult<CareProductImportResultDto>> ImportAsync(
        CareProductImportFileRequest file, CancellationToken cancellationToken)
    {
        if (file is null || file.Length <= 0)
            throw CareProductErrors.FileRequired();

        var opts = _options.Value;
        if (file.Length > opts.MaxImportBytes)
            throw CareProductErrors.ImportFileTooLarge(opts.MaxImportFileSizeMb);

        var extension = Path.GetExtension(file.FileName ?? string.Empty);
        if (!string.Equals(extension, ExpectedExtension, StringComparison.OrdinalIgnoreCase))
            throw CareProductErrors.ImportFileInvalid("Chỉ chấp nhận file Excel định dạng .xlsx.");

        IReadOnlyList<CareProductImportRow> rows;
        await using (var stream = file.OpenReadStream())
        {
            rows = _codec.ReadRows(stream);
        }

        if (rows.Count == 0)
            throw CareProductErrors.ImportEmpty();

        if (rows.Count > opts.MaxImportRows)
            throw CareProductErrors.ImportTooManyRows(opts.MaxImportRows);

        var existingNames = await _products.GetAllNamesAsync(cancellationToken);
        var seenNames = new HashSet<string>(
            existingNames.Select(CareProductCategoryText.NormalizeKey),
            StringComparer.Ordinal);

        var toInsert = new List<CareProduct>();
        var errors = new List<CareProductImportRowErrorDto>();

        foreach (var row in rows)
        {
            var trimmedName = row.Name?.Trim();
            if (string.IsNullOrEmpty(trimmedName))
            {
                errors.Add(new CareProductImportRowErrorDto(row.RowNumber, null, "validation_error", "Thiếu tên sản phẩm."));
                continue;
            }
            if (trimmedName.Length > CareProduct.NameMaxLength)
            {
                errors.Add(new CareProductImportRowErrorDto(
                    row.RowNumber, trimmedName, "validation_error", $"Tên sản phẩm vượt quá {CareProduct.NameMaxLength} ký tự."));
                continue;
            }

            var trimmedBrand = string.IsNullOrWhiteSpace(row.Brand) ? null : row.Brand.Trim();
            if (trimmedBrand is not null && trimmedBrand.Length > CareProduct.BrandMaxLength)
            {
                errors.Add(new CareProductImportRowErrorDto(
                    row.RowNumber, trimmedName, "validation_error", $"Thương hiệu vượt quá {CareProduct.BrandMaxLength} ký tự."));
                continue;
            }

            if (!CareProductCategoryText.TryParseImportValue(row.CategoryRaw, out var category))
            {
                errors.Add(new CareProductImportRowErrorDto(
                    row.RowNumber, trimmedName, "validation_error", "Loại sản phẩm không hợp lệ. Vui lòng xem sheet HuongDan."));
                continue;
            }

            var trimmedDesc = string.IsNullOrWhiteSpace(row.Description) ? null : row.Description.Trim();
            if (trimmedDesc is not null && trimmedDesc.Length > CareProduct.DescriptionMaxLength)
            {
                errors.Add(new CareProductImportRowErrorDto(
                    row.RowNumber, trimmedName, "validation_error", $"Mô tả vượt quá {CareProduct.DescriptionMaxLength} ký tự."));
                continue;
            }

            if (!CareProductCategoryText.TryParseImportStatus(row.StatusRaw, out var isActive))
            {
                errors.Add(new CareProductImportRowErrorDto(
                    row.RowNumber, trimmedName, "validation_error", "Trạng thái chỉ chấp nhận Đang dùng / Ngừng dùng (hoặc active / inactive)."));
                continue;
            }

            var normalizedKey = CareProductCategoryText.NormalizeKey(trimmedName);
            if (!seenNames.Add(normalizedKey))
            {
                errors.Add(new CareProductImportRowErrorDto(
                    row.RowNumber, trimmedName, CareProductErrors.ExistsCode, "Tên sản phẩm bị trùng với danh mục hoặc dòng trước trong file."));
                continue;
            }

            toInsert.Add(CareProduct.Create(trimmedName, trimmedBrand, category, trimmedDesc, isActive));
        }

        if (toInsert.Count > 0)
        {
            foreach (var product in toInsert)
                await _products.AddAsync(product, cancellationToken);
            await _unitOfWork.SaveChangesAsync(cancellationToken);
        }

        var result = new CareProductImportResultDto(rows.Count, toInsert.Count, errors.Count, errors);
        var message = errors.Count == 0
            ? $"Đã nhập thành công {toInsert.Count} sản phẩm chăm sóc."
            : $"Đã nhập {toInsert.Count}/{rows.Count} sản phẩm, có {errors.Count} dòng lỗi.";
        return OperationResult<CareProductImportResultDto>.Success(result, message);
    }
}
