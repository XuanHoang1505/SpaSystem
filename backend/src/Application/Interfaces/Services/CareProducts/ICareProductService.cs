using NhuNguyetSpa.Application.Common.Models;
using NhuNguyetSpa.Application.DTOs.CareProducts;

namespace NhuNguyetSpa.Application.Interfaces.Services.CareProducts;

public interface ICareProductService
{
    Task<OperationResult<PagedResult<CareProductDto>>> ListAsync(PagedQuery paging, CareProductListQuery query, CancellationToken cancellationToken);
    Task<OperationResult<CareProductDto>> GetByIdAsync(Guid id, CancellationToken cancellationToken);
    Task<OperationResult<CareProductDto>> CreateAsync(CreateCareProductRequest request, CancellationToken cancellationToken);
    Task<OperationResult<CareProductDto>> UpdateAsync(Guid id, UpdateCareProductRequest request, CancellationToken cancellationToken);
    Task DeleteAsync(Guid id, CancellationToken cancellationToken);
}
