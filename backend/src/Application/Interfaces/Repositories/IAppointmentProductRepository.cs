using NhuNguyetSpa.Application.DTOs.Care;
using NhuNguyetSpa.Domain.Entities;

namespace NhuNguyetSpa.Application.Interfaces.Repositories;

public interface IAppointmentProductRepository : IRepository<AppointmentProduct>
{
    Task<IReadOnlyList<AppointmentProductItemDto>> GetByAppointmentIdAsync(Guid appointmentId, CancellationToken cancellationToken);
    Task<IReadOnlyList<AppointmentProduct>> GetEntitiesByAppointmentIdAsync(Guid appointmentId, CancellationToken cancellationToken);
    Task<IReadOnlyDictionary<Guid, IReadOnlyList<AppointmentProductSummaryDto>>> GetSummariesByAppointmentIdsAsync(
        IReadOnlyCollection<Guid> appointmentIds, CancellationToken cancellationToken);
    Task<bool> HasAnyForAppointmentAsync(Guid appointmentId, CancellationToken cancellationToken);
    Task ReplaceForAppointmentAsync(Guid appointmentId, IReadOnlyList<AppointmentProduct> items, CancellationToken cancellationToken);
}
