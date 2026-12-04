using Microsoft.EntityFrameworkCore;
using NhuNguyetSpa.Application.Common.Models;
using NhuNguyetSpa.Application.DTOs.CareProducts;
using NhuNguyetSpa.Application.Interfaces.Repositories;
using NhuNguyetSpa.Domain.Entities;
using NhuNguyetSpa.Infrastructure.Persistence;

namespace NhuNguyetSpa.Infrastructure.Repositories;

/// <summary>Care product catalog queries (UC-SPA-35). Accent-insensitive name and brand search via f_unaccent.</summary>
public sealed class CareProductRepository : Repository<CareProduct>, ICareProductRepository
{
    public CareProductRepository(AppDbContext context) : base(context)
    {
    }

    public async Task<PagedResult<CareProductDto>> SearchAsync(CareProductSearchCriteria criteria, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(criteria);
        var query = Set.AsNoTracking();

        if (criteria.Category is { } category)
            query = query.Where(product => product.Category == category);

        if (criteria.IsActive is { } isActive)
            query = query.Where(product => product.IsActive == isActive);

        if (criteria.Search is { } search)
        {
            var pattern = CatalogSearchText.Contains(search);
            query = query.Where(product =>
                EF.Functions.Like(AppDbContext.Unaccent(product.Name.ToLower()), AppDbContext.Unaccent(pattern.ToLower()), CatalogSearchText.EscapeCharacter) ||
                (product.Brand != null && EF.Functions.Like(AppDbContext.Unaccent(product.Brand.ToLower()), AppDbContext.Unaccent(pattern.ToLower()), CatalogSearchText.EscapeCharacter)));
        }

        var total = await query.CountAsync(cancellationToken);
        var items = await query
            .OrderBy(product => product.Name)
            .ThenBy(product => product.Id)
            .Skip((criteria.PageNumber - 1) * criteria.PageSize)
            .Take(criteria.PageSize)
            .Select(product => new CareProductDto(
                product.Id,
                product.Name,
                product.Brand,
                product.Category,
                product.Description,
                product.ImageUrl,
                product.IsActive,
                Context.AppointmentProducts.Count(ap => ap.CareProductId == product.Id)))
            .ToListAsync(cancellationToken);

        return new PagedResult<CareProductDto>(items, criteria.PageNumber, criteria.PageSize, total);
    }

    public Task<CareProductDto?> GetDtoByIdAsync(Guid id, CancellationToken cancellationToken) => Set.AsNoTracking()
        .Where(product => product.Id == id)
        .Select(product => new CareProductDto(
            product.Id,
            product.Name,
            product.Brand,
            product.Category,
            product.Description,
            product.ImageUrl,
            product.IsActive,
            Context.AppointmentProducts.Count(ap => ap.CareProductId == product.Id)))
        .FirstOrDefaultAsync(cancellationToken);

    public Task<bool> NameExistsAsync(string name, Guid? excludeId, CancellationToken cancellationToken) => Set.AsNoTracking()
        .AnyAsync(product =>
            (excludeId == null || product.Id != excludeId) &&
            AppDbContext.Unaccent(product.Name.ToLower()) == AppDbContext.Unaccent(name.Trim().ToLower()),
            cancellationToken);

    public Task<int> CountUsagesAsync(Guid id, CancellationToken cancellationToken) =>
        Context.AppointmentProducts.CountAsync(ap => ap.CareProductId == id, cancellationToken);

    public async Task<IReadOnlyDictionary<Guid, CareProduct>> GetByIdsAsync(
        IReadOnlyCollection<Guid> ids, CancellationToken cancellationToken)
    {
        if (ids.Count == 0)
            return new Dictionary<Guid, CareProduct>();

        var rows = await Set.AsNoTracking()
            .Where(product => ids.Contains(product.Id))
            .ToListAsync(cancellationToken);
        return rows.ToDictionary(product => product.Id);
    }

    public async Task<IReadOnlyList<string>> GetAllNamesAsync(CancellationToken cancellationToken) =>
        await Set.AsNoTracking()
            .Select(product => product.Name)
            .ToListAsync(cancellationToken);
}
