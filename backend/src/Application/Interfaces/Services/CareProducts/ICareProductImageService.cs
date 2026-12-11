using NhuNguyetSpa.Application.Common.Models;
using NhuNguyetSpa.Application.Common.Storage;
using NhuNguyetSpa.Application.DTOs.Catalog;

namespace NhuNguyetSpa.Application.Interfaces.Services.CareProducts;

public interface ICareProductImageService
{
    Task<OperationResult<ImageUrlDto>> UploadImageAsync(Guid id, ImageUploadRequest file, CancellationToken cancellationToken);
    Task DeleteImageAsync(Guid id, CancellationToken cancellationToken);
}
