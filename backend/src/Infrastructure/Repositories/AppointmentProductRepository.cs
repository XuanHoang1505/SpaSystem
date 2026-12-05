using Microsoft.EntityFrameworkCore;
using NhuNguyetSpa.Application.DTOs.Care;
using NhuNguyetSpa.Application.Interfaces.Repositories;
using NhuNguyetSpa.Domain.Entities;
using NhuNguyetSpa.Infrastructure.Persistence;

namespace NhuNguyetSpa.Infrastructure.Repositories;

/// <summary>Appointment care products queries and transactional replacement (UC-SPA-36).</summary>
public sealed class AppointmentProductRepository : Repository<AppointmentProduct>, IAppointmentProductRepository
{
    public AppointmentProductRepository(AppDbContext context) : base(context)
    {
    }

    public async Task<IReadOnlyList<AppointmentProductItemDto>> GetByAppointmentIdAsync(
        Guid appointmentId, CancellationToken cancellationToken) =>
        await Set.AsNoTracking()
            .Where(ap => ap.AppointmentId == appointmentId)
            .OrderBy(ap => ap.SortOrder)
            .ThenBy(ap => ap.Id)
            .Select(ap => new AppointmentProductItemDto(
                ap.Id,
                ap.CareProductId,
                ap.ProductName,
                ap.Brand,
                ap.CareProduct.ImageUrl,
                ap.Note,
                ap.SortOrder,
                ap.CareProduct.IsActive))
            .ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<AppointmentProduct>> GetEntitiesByAppointmentIdAsync(
        Guid appointmentId, CancellationToken cancellationToken) =>
        await Set.AsNoTracking()
            .Where(ap => ap.AppointmentId == appointmentId)
            .OrderBy(ap => ap.SortOrder)
            .ThenBy(ap => ap.Id)
            .ToListAsync(cancellationToken);

    public async Task<IReadOnlyDictionary<Guid, IReadOnlyList<AppointmentProductSummaryDto>>> GetSummariesByAppointmentIdsAsync(
        IReadOnlyCollection<Guid> appointmentIds, CancellationToken cancellationToken)
    {
        if (appointmentIds.Count == 0)
            return new Dictionary<Guid, IReadOnlyList<AppointmentProductSummaryDto>>();

        var rows = await Set.AsNoTracking()
            .Where(ap => appointmentIds.Contains(ap.AppointmentId))
            .OrderBy(ap => ap.SortOrder)
            .ThenBy(ap => ap.Id)
            .Select(ap => new
            {
                ap.AppointmentId,
                Summary = new AppointmentProductSummaryDto(
                    ap.CareProductId,
                    ap.ProductName,
                    ap.Brand,
                    ap.CareProduct.ImageUrl,
                    ap.Note),
            })
            .ToListAsync(cancellationToken);

        return rows
            .GroupBy(row => row.AppointmentId)
            .ToDictionary(
                group => group.Key,
                group => (IReadOnlyList<AppointmentProductSummaryDto>)group.Select(x => x.Summary).ToList());
    }

    public Task<bool> HasAnyForAppointmentAsync(Guid appointmentId, CancellationToken cancellationToken) =>
        Set.AsNoTracking().AnyAsync(ap => ap.AppointmentId == appointmentId, cancellationToken);

    public async Task ReplaceForAppointmentAsync(
        Guid appointmentId, IReadOnlyList<AppointmentProduct> items, CancellationToken cancellationToken)
    {
        var existing = await Set
            .Where(ap => ap.AppointmentId == appointmentId)
            .ToListAsync(cancellationToken);
        if (existing.Count > 0)
        {
            Set.RemoveRange(existing);
            // Flush deletes before inserts so the unique index (appointment_id, care_product_id) is never violated
            // when re-inserting an item with updated note or sort_order inside the same transaction.
            await Context.SaveChangesAsync(cancellationToken);
        }

        if (items.Count > 0)
            await Set.AddRangeAsync(items, cancellationToken);
    }
}
