using NhuNguyetSpa.Application.Common.Models;
using NhuNguyetSpa.Application.DTOs.Bookings;

namespace NhuNguyetSpa.Application.Interfaces.Services.Payments;

/// <summary>Records counter cash payment for a confirmed pay-at-spa booking (BR-BKC-03, BR-BKC-04).</summary>
public interface ICounterPaymentService
{
    Task<OperationResult<AppointmentDetailDto>> CollectAsync(Guid appointmentId, CancellationToken cancellationToken);
}
