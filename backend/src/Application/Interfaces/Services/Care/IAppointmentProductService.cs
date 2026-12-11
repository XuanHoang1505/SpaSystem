using NhuNguyetSpa.Application.Common.Models;
using NhuNguyetSpa.Application.DTOs.Care;

namespace NhuNguyetSpa.Application.Interfaces.Services.Care;

public interface IAppointmentProductService
{
    Task<OperationResult<AppointmentProductsDto>> GetAsync(Guid appointmentId, CancellationToken cancellationToken);
    Task<OperationResult<AppointmentProductsDto>> SaveAsync(Guid appointmentId, SaveAppointmentProductsRequest request, CancellationToken cancellationToken);
}
