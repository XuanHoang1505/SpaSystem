using NhuNguyetSpa.Application.Common.Interfaces;
using NhuNguyetSpa.Application.Common.Models;
using NhuNguyetSpa.Application.DTOs.Bookings;
using NhuNguyetSpa.Application.Interfaces.Persistence;
using NhuNguyetSpa.Application.Interfaces.Repositories;
using NhuNguyetSpa.Application.Interfaces.Services.Payments;
using NhuNguyetSpa.Application.UseCases.Bookings;
using NhuNguyetSpa.Application.UseCases.Orders;
using NhuNguyetSpa.Domain.Entities;
using NhuNguyetSpa.Domain.Enums;
using NhuNguyetSpa.Domain.Exceptions;

namespace NhuNguyetSpa.Application.UseCases.Payments;

/// <summary>
/// Records full cash payment collected at the spa counter for a confirmed pay-at-spa booking (BR-BKC-03, BR-BKC-04).
/// Locks in order → appointment sequence so concurrent collections and cancellations never interleave or double-charge.
/// </summary>
public sealed class CounterPaymentService : ICounterPaymentService
{
    private readonly IAppointmentRepository _appointments;
    private readonly IOrderRepository _orders;
    private readonly IPaymentRepository _payments;
    private readonly EntitlementIssuer _entitlementIssuer;
    private readonly IUnitOfWork _unitOfWork;
    private readonly ICurrentUserService _currentUser;
    private readonly IDateTimeProvider _clock;

    public CounterPaymentService(
        IAppointmentRepository appointments,
        IOrderRepository orders,
        IPaymentRepository payments,
        EntitlementIssuer entitlementIssuer,
        IUnitOfWork unitOfWork,
        ICurrentUserService currentUser,
        IDateTimeProvider clock)
    {
        _appointments = appointments;
        _orders = orders;
        _payments = payments;
        _entitlementIssuer = entitlementIssuer;
        _unitOfWork = unitOfWork;
        _currentUser = currentUser;
        _clock = clock;
    }

    public async Task<OperationResult<AppointmentDetailDto>> CollectAsync(Guid appointmentId, CancellationToken cancellationToken)
    {
        var collectorId = _currentUser.UserId ?? throw new UnauthorizedException("Vui lòng đăng nhập.", "unauthorized");

        await _unitOfWork.ExecuteInTransactionAsync(async token =>
        {
            // GetForUpdateAsync locks a linked pay_at_spa order first, then the appointment row (same lock order as cancellation).
            var (appointment, _) = await _appointments.GetForUpdateAsync(appointmentId, token)
                ?? throw BookingErrors.AppointmentNotFound();
            if (appointment.OrderItem is null)
                throw PaymentErrors.CounterPaymentUnavailable();

            var order = await _orders.LockAsync(appointment.OrderItem.OrderId, token)
                ?? throw PaymentErrors.CounterPaymentUnavailable();
            if (order.PaymentMethod != OrderPaymentMethod.PayAtSpa || order.PaymentPlan != PaymentPlan.Full)
                throw PaymentErrors.CounterPaymentUnavailable();

            var belongsToOrder = order.Items.Any(item => item.Id == appointment.OrderItemId);
            if (!belongsToOrder)
                throw PaymentErrors.CounterPaymentUnavailable();

            // Idempotent replay: already collected in cash for this appointment's order.
            var alreadyCollected = order.Status == OrderStatus.Paid &&
                order.Payments.Any(payment => payment.Provider == "cash" && payment.Status == PaymentStatus.Succeeded);
            if (alreadyCollected)
                return;

            if (appointment.Status != AppointmentStatus.Confirmed ||
                appointment.ServiceEntitlementId is not null ||
                order.Status != OrderStatus.PendingPayment ||
                order.GrandTotal <= 0)
            {
                throw PaymentErrors.CounterPaymentUnavailable();
            }

            var now = _clock.UtcNow;
            var payment = new Payment
            {
                OrderId = order.Id,
                Provider = "cash",
                Amount = order.GrandTotal,
                Status = PaymentStatus.Succeeded,
                RequestCode = OrderCodeGenerator.PaymentRequestCode(order.Code, order.Payments.Count + 1),
                ExpiresAtUtc = null,
                PaidAtUtc = now,
                CollectedByUserId = collectorId,
            };
            await _payments.AddAsync(payment, token);
            order.MarkPaid();
            await _entitlementIssuer.IssueAsync(order, now, token, counterAppointment: appointment);
            await _unitOfWork.SaveChangesAsync(token);
        }, cancellationToken);

        var detail = await _appointments.GetDetailAsync(appointmentId, cancellationToken, forOwner: true)
            ?? throw BookingErrors.AppointmentNotFound();
        return OperationResult<AppointmentDetailDto>.Success(detail);
    }
}
