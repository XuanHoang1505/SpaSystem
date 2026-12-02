using Microsoft.Extensions.Options;
using NhuNguyetSpa.Application.Common.Interfaces;
using NhuNguyetSpa.Application.Common.Options;
using NhuNguyetSpa.Application.DTOs.Orders;
using NhuNguyetSpa.Application.Interfaces.Persistence;
using NhuNguyetSpa.Application.Interfaces.Repositories;
using NhuNguyetSpa.Application.Interfaces.Services.Notifications;
using NhuNguyetSpa.Application.UseCases.Bookings;
using NhuNguyetSpa.Application.UseCases.Notifications;
using NhuNguyetSpa.Domain.Enums;

namespace NhuNguyetSpa.Application.UseCases.Orders;

/// <summary>
/// Cancels an unpaid order for the customer (UC-SPA-12) or the owner (UC-SPA-13): BR-ORD-04, BR-ORD-12, Q-44, BR-BKC-05. Takes the same
/// order → appointment lock order as counter payment collection and appointment commands, so collection and cancellation never interleave.
/// </summary>
public sealed class OrderCancellation
{
    private readonly IOrderRepository _orders;
    private readonly IAppointmentRepository _appointments;
    private readonly IUnitOfWork _unitOfWork;
    private readonly IDateTimeProvider _clock;
    private readonly IOptions<OrderOptions> _options;
    private readonly IOptions<BookingOptions> _bookingOptions;
    private readonly INotificationPublisher _notifications;

    public OrderCancellation(IOrderRepository orders, IAppointmentRepository appointments, IUnitOfWork unitOfWork, IDateTimeProvider clock,
        IOptions<OrderOptions> options, IOptions<BookingOptions> bookingOptions, INotificationPublisher notifications)
    {
        _notifications = notifications;
        _orders = orders;
        _appointments = appointments;
        _unitOfWork = unitOfWork;
        _clock = clock;
        _options = options;
        _bookingOptions = bookingOptions;
    }

    /// <summary><paramref name="customerId"/> null means the owner: no ownership check and no Q-44 or 24h customer cutoff block.</summary>
    public async Task CancelAsync(Guid orderId, Guid? customerId, string reason, CancellationToken cancellationToken)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(reason);
        var trimmed = reason.Trim();
        await _unitOfWork.ExecuteInTransactionAsync(async token =>
        {
            var order = await _orders.LockAsync(orderId, token);
            if (order == null || customerId.HasValue && order.CustomerId != customerId.Value)
                throw OrderErrors.OrderNotFound();
            if (!order.IsCancellable)
                throw OrderErrors.NotCancellable();

            var now = _clock.UtcNow;
            if (customerId.HasValue)
            {
                var pending = order.Payments.Where(payment => payment.Status == PaymentStatus.Pending).ToList();
                var facts = new OrderActionFacts(order.Status, order.PaymentDueAtUtc, order.Payments.Count,
                    pending.Count == 0 ? null : pending.Max(payment => payment.CreatedAtUtc), null, order.PaymentMethod);
                if (OrderActionPolicy.CustomerCancelBlockedFor(facts, now, _options.Value.CancelBlockMinutesAfterPaymentStart) is { } wait)
                    throw OrderErrors.PaymentInProgress((int)Math.Ceiling(wait.TotalMinutes));
            }

            if (order.PaymentMethod == OrderPaymentMethod.PayAtSpa &&
                await _appointments.FindBookingForOrderAsync(order.Id, token) is { } appointmentId)
            {
                // Order lock is already held; GetForUpdateAsync locks the appointment row next (order → appointment).
                var locked = await _appointments.GetForUpdateAsync(appointmentId, token);
                if (locked is { } found)
                {
                    var (appointment, spaServiceId) = found;
                    if (customerId.HasValue)
                    {
                        AppointmentChangePolicy.EnsureCanChange(appointment.Status, appointment.Date, appointment.StartTime, now,
                            _bookingOptions.Value.CustomerChangeCutoffHours);
                    }
                    else if (!appointment.CanBeManaged)
                    {
                        throw BookingErrors.StatusInvalid(appointment.Status);
                    }

                    appointment.Cancel($"Hủy đơn hàng {order.Code}: {trimmed}", now);
                    order.Cancel(trimmed, now);
                    if (customerId.HasValue)
                        await _notifications.AppointmentChangedByCustomerAsync(AppointmentNotice.Of(appointment, spaServiceId), null, customerId, token);
                    else
                        await _notifications.AppointmentCancelledByOwnerAsync(AppointmentNotice.Of(appointment, spaServiceId), trimmed, null, token);
                    await _unitOfWork.SaveChangesAsync(token);
                    return;
                }
            }

            order.Cancel(trimmed, now);
            // Expired, not failed: a late result from the gateway is still recorded (BR-ORD-05), the order stays cancelled.
            foreach (var payment in order.Payments.Where(payment => payment.Status == PaymentStatus.Pending))
                payment.Expire();
            var holds = await _appointments.GetHoldsForOrdersAsync([order.Id], token);
            foreach (var hold in holds.Where(hold => hold.Status == AppointmentStatus.Held))
                hold.CancelHold($"Hủy đơn hàng {order.Code}: {trimmed}", now);
            // NTF-E02: only an owner's cancel is news to the customer; the customer's own cancel is not notified (Q-80).
            if (!customerId.HasValue)
                await _notifications.OrderCancelledByOwnerAsync(order, trimmed, null, token);
            await _unitOfWork.SaveChangesAsync(token);
        }, cancellationToken);
    }
}
