using NhuNguyetSpa.Application.Common.Models;
using NhuNguyetSpa.Application.DTOs.CareProducts;
using NhuNguyetSpa.Domain.Entities;

namespace NhuNguyetSpa.Application.Interfaces.Repositories;

public interface ICareProductRepository : IRepository<CareProduct>
{
    Task<PagedResult<CareProductDto>> SearchAsync(CareProductSearchCriteria criteria, CancellationToken cancellationToken);
    Task<CareProductDto?> GetDtoByIdAsync(Guid id, CancellationToken cancellationToken);
    Task<bool> NameExistsAsync(string name, Guid? excludeId, CancellationToken cancellationToken);
    Task<int> CountUsagesAsync(Guid id, CancellationToken cancellationToken);
    Task<IReadOnlyDictionary<Guid, CareProduct>> GetByIdsAsync(IReadOnlyCollection<Guid> ids, CancellationToken cancellationToken);
    Task<IReadOnlyList<string>> GetAllNamesAsync(CancellationToken cancellationToken);
}
