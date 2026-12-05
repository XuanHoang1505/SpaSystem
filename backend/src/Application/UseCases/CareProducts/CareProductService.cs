using FluentValidation;
using Microsoft.Extensions.Logging;
using NhuNguyetSpa.Application.Common.Interfaces;
using NhuNguyetSpa.Application.Common.Models;
using NhuNguyetSpa.Application.Common.Security;
using NhuNguyetSpa.Application.DTOs.CareProducts;
using NhuNguyetSpa.Application.Interfaces.Persistence;
using NhuNguyetSpa.Application.Interfaces.Repositories;
using NhuNguyetSpa.Application.Interfaces.Services.CareProducts;
using NhuNguyetSpa.Application.Interfaces.Storage;
using NhuNguyetSpa.Domain.Entities;

namespace NhuNguyetSpa.Application.UseCases.CareProducts;

/// <summary>
/// UC-SPA-35 (docs/specs/care-products.md). Owner manages the catalog; staff can list active items only.
/// </summary>
public sealed class CareProductService : ICareProductService
{
    private readonly ICareProductRepository _products;
    private readonly IUnitOfWork _unitOfWork;
    private readonly ICurrentUserService _currentUser;
    private readonly IFileStorage _storage;
    private readonly ILogger<CareProductService> _logger;
    private readonly IValidator<PagedQuery> _pagingValidator;
    private readonly IValidator<CareProductListQuery> _listValidator;
    private readonly IValidator<CreateCareProductRequest> _createValidator;
    private readonly IValidator<UpdateCareProductRequest> _updateValidator;

    public CareProductService(
        ICareProductRepository products,
        IUnitOfWork unitOfWork,
        ICurrentUserService currentUser,
        IFileStorage storage,
        ILogger<CareProductService> logger,
        IValidator<PagedQuery> pagingValidator,
        IValidator<CareProductListQuery> listValidator,
        IValidator<CreateCareProductRequest> createValidator,
        IValidator<UpdateCareProductRequest> updateValidator)
    {
        _products = products;
        _unitOfWork = unitOfWork;
        _currentUser = currentUser;
        _storage = storage;
        _logger = logger;
        _pagingValidator = pagingValidator;
        _listValidator = listValidator;
        _createValidator = createValidator;
        _updateValidator = updateValidator;
    }

    public async Task<OperationResult<PagedResult<CareProductDto>>> ListAsync(
        PagedQuery paging, CareProductListQuery query, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(paging);
        ArgumentNullException.ThrowIfNull(query);
        await _pagingValidator.ValidateAndThrowAsync(paging, cancellationToken);
        await _listValidator.ValidateAndThrowAsync(query, cancellationToken);

        Domain.Enums.CareProductCategory? category = null;
        if (!string.IsNullOrWhiteSpace(query.Category) && CareProductCategoryText.TryParseCode(query.Category, out var parsed))
            category = parsed;

        bool? isActive;
        if (_currentUser.Roles.Contains(Roles.Owner))
        {
            CareProductCategoryText.TryParseStatusFilter(query.Status, out isActive);
        }
        else
        {
            // Staff only receives active products regardless of status query param (UC-SPA-35/36).
            isActive = true;
        }

        var search = string.IsNullOrWhiteSpace(paging.Search) ? null : paging.Search.Trim();
        var criteria = new CareProductSearchCriteria(search, category, isActive, paging.PageNumber, paging.PageSize);
        var page = await _products.SearchAsync(criteria, cancellationToken);
        return OperationResult<PagedResult<CareProductDto>>.Success(page);
    }

    public async Task<OperationResult<CareProductDto>> GetByIdAsync(Guid id, CancellationToken cancellationToken)
    {
        var dto = await _products.GetDtoByIdAsync(id, cancellationToken) ?? throw CareProductErrors.NotFound();
        return OperationResult<CareProductDto>.Success(dto);
    }

    public async Task<OperationResult<CareProductDto>> CreateAsync(CreateCareProductRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        await _createValidator.ValidateAndThrowAsync(request, cancellationToken);

        var trimmedName = request.Name.Trim();
        if (await _products.NameExistsAsync(trimmedName, null, cancellationToken))
            throw CareProductErrors.Exists();

        CareProductCategoryText.TryParseCode(request.Category, out var category);
        var product = CareProduct.Create(trimmedName, request.Brand, category, request.Description, isActive: true);
        await _products.AddAsync(product, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        var dto = await _products.GetDtoByIdAsync(product.Id, cancellationToken) ?? throw CareProductErrors.NotFound();
        return OperationResult<CareProductDto>.Success(dto, "Đã thêm sản phẩm chăm sóc.");
    }

    public async Task<OperationResult<CareProductDto>> UpdateAsync(Guid id, UpdateCareProductRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        await _updateValidator.ValidateAndThrowAsync(request, cancellationToken);

        var product = await _products.GetByIdAsync(id, cancellationToken) ?? throw CareProductErrors.NotFound();
        var trimmedName = request.Name.Trim();
        if (await _products.NameExistsAsync(trimmedName, id, cancellationToken))
            throw CareProductErrors.Exists();

        CareProductCategoryText.TryParseCode(request.Category, out var category);
        product.Update(trimmedName, request.Brand, category, request.Description, request.IsActive);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        var dto = await _products.GetDtoByIdAsync(product.Id, cancellationToken) ?? throw CareProductErrors.NotFound();
        return OperationResult<CareProductDto>.Success(dto, "Đã cập nhật sản phẩm chăm sóc.");
    }

    public async Task DeleteAsync(Guid id, CancellationToken cancellationToken)
    {
        var product = await _products.GetByIdAsync(id, cancellationToken) ?? throw CareProductErrors.NotFound();
        if (await _products.CountUsagesAsync(id, cancellationToken) > 0)
            throw CareProductErrors.InUse();

        var hadImage = product.ImageUrl is not null;
        _products.Remove(product);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        if (hadImage)
        {
            try
            {
                await _storage.DeleteAsync($"care-products/{id}", CancellationToken.None);
            }
            catch (Exception ex)
            {
                // A3: image cleanup failure after DB deletion is logged and does not roll back deletion.
                _logger.LogWarning(ex, "Không xóa được ảnh của sản phẩm chăm sóc {CareProductId} trên storage sau khi xóa bản ghi.", id);
            }
        }
    }
}
