using Microsoft.Extensions.Logging;
using NhuNguyetSpa.Application.Interfaces.Repositories;
using NhuNguyetSpa.Application.Interfaces.Services.Notifications;
using NhuNguyetSpa.Application.UseCases.Notifications;
using NhuNguyetSpa.Domain.Common;
using NhuNguyetSpa.Domain.Entities;
using NhuNguyetSpa.Domain.Enums;

namespace NhuNguyetSpa.Application.UseCases.Payments;

/// <summary>
/// BR-ORD-06: what a paid order gives the customer. Each service line → one <see cref="ServiceEntitlement"/>; each package line →
/// <see cref="CustomerPackage"/> + <see cref="TreatmentPlan"/> + its <see cref="TreatmentSession"/>s in sort order. Runs inside
/// the caller's transaction; unique <c>order_item_id</c> columns stop a second issue. A book-now hold on a service line is confirmed
/// with the entitlement it gets (BR-BKG-06, Q-27).
/// </summary>
public sealed class EntitlementIssuer
{
    private readonly IRepository<ServiceEntitlement> _entitlements;
    private readonly IRepository<CustomerPackage> _customerPackages;
    private readonly IRepository<TreatmentPlan> _plans;
    private readonly IServicePackageRepository _packages;
    private readonly ICartRepository _carts;
    private readonly IAppointmentRepository _appointments;
    private readonly ILogger<EntitlementIssuer> _logger;
    private readonly INotificationPublisher _notifications;

    public EntitlementIssuer(
        IRepository<ServiceEntitlement> entitlements,
        IRepository<CustomerPackage> customerPackages,
        IRepository<TreatmentPlan> plans,
        IServicePackageRepository packages,
        ICartRepository carts,
        IAppointmentRepository appointments,
        ILogger<EntitlementIssuer> logger,
        INotificationPublisher notifications)
    {
        _notifications = notifications;
        _entitlements = entitlements;
        _customerPackages = customerPackages;
        _plans = plans;
        _packages = packages;
        _carts = carts;
        _appointments = appointments;
        _logger = logger;
    }

    public async Task IssueAsync(Order order, DateTime paidAtUtc, CancellationToken cancellationToken,
        Appointment? counterAppointment = null)
    {
        ArgumentNullException.ThrowIfNull(order);
        var serviceLines = order.Items.Where(item => item.SpaServiceId != null).ToList();
        var packageLines = order.Items.Where(item => item.ServicePackageId != null).ToList();

        // Book now (UC-SPA-15): a service line may carry a held appointment, or a confirmed pay-at-spa appointment.
        var holds = serviceLines.Count > 0 ? await _appointments.GetHoldsForOrdersAsync([order.Id], cancellationToken) : [];
        AppointmentNotice? holdNotice = null;
        var holdExpired = false;
        foreach (var line in serviceLines)
        {
            // Q-06: single services have no expiry for now.
            var entitlement = new ServiceEntitlement
            {
                CustomerId = order.CustomerId,
                OrderItemId = line.Id,
                Status = EntitlementStatus.Available,
            };
            if (counterAppointment is not null && counterAppointment.OrderItemId == line.Id &&
                counterAppointment.Status == AppointmentStatus.Confirmed && counterAppointment.ServiceEntitlementId is null)
            {
                // BR-BKC-03: already confirmed at booking; bind the booked entitlement and send payment-received notice only.
                entitlement.Status = EntitlementStatus.Booked;
                counterAppointment.AttachCollectedEntitlement(entitlement.Id);
            }
            else
            {
                var hold = holds.FirstOrDefault(appointment => appointment.OrderItemId == line.Id);
                if (hold?.Status == AppointmentStatus.Held)
                {
                    // BR-BKG-06: still held (the EXCLUDE constraint kept the slot even past its hold time), so the visit is confirmed.
                    entitlement.Status = EntitlementStatus.Booked;
                    hold.ConfirmPaidHold(entitlement.Id);
                    holdNotice ??= AppointmentNotice.Of(hold, line.SpaServiceId!.Value);
                }
                else if (hold?.Status == AppointmentStatus.HoldExpired)
                {
                    if (holdNotice is null)
                        (holdNotice, holdExpired) = (AppointmentNotice.Of(hold, line.SpaServiceId!.Value), true);
                    // Q-27: the slot may be someone else's now; the customer keeps the bought service and books again.
                    _logger.LogWarning("Order {OrderCode} paid after hold {AppointmentId} expired; entitlement left available.", order.Code, hold.Id);
                }
            }
            await _entitlements.AddAsync(entitlement, cancellationToken);
        }

        if (packageLines.Count > 0)
        {
            // Q-23: package contents and validity are read now, at payment time (order lines keep only name and price).
            var packages = (await _packages.GetForFulfilmentAsync(packageLines.Select(line => line.ServicePackageId!.Value).Distinct().ToList(),
                cancellationToken)).ToDictionary(package => package.Id);
            foreach (var line in packageLines)
            {
                var package = packages.GetValueOrDefault(line.ServicePackageId!.Value)
                              ?? throw new InvalidOperationException($"Package {line.ServicePackageId} of order {order.Code} no longer exists.");
                await IssuePackageAsync(order, line, package, paidAtUtc, cancellationToken);
            }
        }

        await _carts.RemoveProductsAsync(order.CustomerId,
            serviceLines.Select(line => line.SpaServiceId!.Value).Distinct().ToList(),
            packageLines.Select(line => line.ServicePackageId!.Value).Distinct().ToList(),
            cancellationToken);
        // NTF-E01 (+ E09 for a confirmed hold); issuing runs once per order, so a repeated gateway result adds nothing.
        await _notifications.OrderPaidAsync(order, holdNotice, holdExpired, cancellationToken);
    }

    private async Task IssuePackageAsync(Order order, OrderItem line, ServicePackage package, DateTime paidAtUtc, CancellationToken cancellationToken)
    {
        var items = package.Items.OrderBy(item => item.SortOrder).ToList();
        var bought = new CustomerPackage
        {
            CustomerId = order.CustomerId,
            OrderItemId = line.Id,
            PackageName = line.ProductName,
            PurchasedAtUtc = paidAtUtc,
            // Q-10: a package starts its validity when paid.
            ActivatedAtUtc = paidAtUtc,
            ExpiresAtUtc = paidAtUtc.AddDays(package.ValidityDays),
            TotalSessions = items.Sum(item => item.SessionCount),
            UsedSessions = 0,
            Status = CustomerPackageStatus.Active,
        };
        if (order.IsInstallmentPlan)
            ResplitInstallments(order, bought.TotalSessions);
        var plan = new TreatmentPlan { CustomerPackageId = bought.Id, Status = TreatmentPlanStatus.NotStarted };
        var sequence = 0;
        foreach (var item in items)
        {
            for (var session = 0; session < item.SessionCount; session++)
            {
                plan.Sessions.Add(new TreatmentSession
                {
                    TreatmentPlanId = plan.Id,
                    SpaServiceId = item.SpaServiceId,
                    SequenceNumber = ++sequence,
                    ServiceName = item.SpaService.Name,
                    DurationMinutes = item.SpaService.DurationMinutes,
                    Status = TreatmentSessionStatus.NotBooked,
                });
            }
        }

        await _customerPackages.AddAsync(bought, cancellationToken);
        await _plans.AddAsync(plan, cancellationToken);
    }

    /// <summary>
    /// BR-INS-04, Q-90: the package changed between creating the order and paying its first installment (at most 15 + 5 minutes).
    /// Amounts stay as agreed; only the session ranges are split again over the sessions actually issued.
    /// </summary>
    private void ResplitInstallments(Order order, int totalSessions)
    {
        var installments = order.Installments.OrderBy(item => item.SequenceNumber).ToList();
        if (installments.Count == 0 || installments[^1].LastSessionNumber == totalSessions)
            return;
        var count = Math.Min(installments.Count, totalSessions);
        var ranges = InstallmentPlanner.SplitSessions(totalSessions, count);
        for (var i = 0; i < installments.Count; i++)
        {
            // Fewer sessions than installments: the extra installments unlock the last session again.
            var (first, last) = i < ranges.Count ? ranges[i] : ranges[^1];
            installments[i].MoveSessions(first, last);
        }
        _logger.LogWarning("Package of installment order {OrderCode} changed before the first payment; sessions re-split over {Total}.",
            order.Code, totalSessions);
    }
}
