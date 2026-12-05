using NhuNguyetSpa.Application.Common.Models;
using NhuNguyetSpa.Application.Common.Storage;
using NhuNguyetSpa.Application.DTOs.Catalog;
using NhuNguyetSpa.Application.Interfaces.Persistence;
using NhuNguyetSpa.Application.Interfaces.Repositories;
using NhuNguyetSpa.Application.Interfaces.Services.CareProducts;
using NhuNguyetSpa.Application.Interfaces.Storage;

namespace NhuNguyetSpa.Application.UseCases.CareProducts;

/// <summary>
/// Image upload and delete for care products (BR-CPR-07). Stored URL changes only after storage succeeds.
/// </summary>
public sealed class CareProductImageService : ICareProductImageService
{
    private readonly ICareProductRepository _products;
    private readonly IFileStorage _storage;
    private readonly IUnitOfWork _unitOfWork;
    private readonly ImageUploadReader _reader;

    public CareProductImageService(
        ICareProductRepository products,
        IFileStorage storage,
        IUnitOfWork unitOfWork,
        ImageUploadReader reader)
    {
        _products = products;
        _storage = storage;
        _unitOfWork = unitOfWork;
        _reader = reader;
    }

    public async Task<OperationResult<ImageUrlDto>> UploadImageAsync(Guid id, ImageUploadRequest file, CancellationToken cancellationToken)
    {
        await using var image = await _reader.ReadAsync(file, cancellationToken);
        var product = await _products.GetByIdAsync(id, cancellationToken) ?? throw CareProductErrors.NotFound();

        var url = await _storage.UploadImageAsync(image.Content, PublicId(id), image.ContentType, cancellationToken);
        product.SetImage(url);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
        return OperationResult<ImageUrlDto>.Success(new ImageUrlDto(url), "Đã cập nhật ảnh sản phẩm.");
    }

    public async Task DeleteImageAsync(Guid id, CancellationToken cancellationToken)
    {
        var product = await _products.GetByIdAsync(id, cancellationToken) ?? throw CareProductErrors.NotFound();
        if (product.ImageUrl is null)
            return;

        await _storage.DeleteAsync(PublicId(id), cancellationToken);
        product.RemoveImage();
        await _unitOfWork.SaveChangesAsync(cancellationToken);
    }

    private static string PublicId(Guid id) => $"care-products/{id}";
}
