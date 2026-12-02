using System.Net;
using System.Text.Json;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using NhuNguyetSpa.Application.Common;
using NhuNguyetSpa.Application.Interfaces.Repositories;
using NhuNguyetSpa.Application.Interfaces.Services.Notifications;
using NhuNguyetSpa.Domain.Enums;
using NhuNguyetSpa.IntegrationTests.Catalog;
using NhuNguyetSpa.IntegrationTests.Infrastructure;
using Xunit;
using static NhuNguyetSpa.IntegrationTests.Bookings.BookingApi;
using static NhuNguyetSpa.IntegrationTests.Catalog.CatalogApi;

namespace NhuNguyetSpa.IntegrationTests.Bookings;

[Collection(PostgresCollection.Name)]
public sealed class CounterPaymentEndpointsTests : IAsyncLifetime
{
    private readonly PostgresFixture _postgres;
    private readonly AuthApiFactory _factory;
    private readonly CustomerBookingApi _api;
    private string _owner = null!;
    private string _staff = null!;
    private string _customer = null!;
    private Guid _staffId;
    private Guid _serviceId;
    private Guid _ownerId;
    private static DateOnly Day => CustomerBookingApi.Day;

    public CounterPaymentEndpointsTests(PostgresFixture postgres)
    {
        _postgres = postgres;
        _factory = new AuthApiFactory(postgres.ConnectionString);
        _api = new CustomerBookingApi(_factory, postgres);
    }

    public async Task InitializeAsync()
    {
        var owner = await _factory.CreateUserAsync(Password, role: UserRole.Owner);
        var (_, login) = await AuthApiFactory.PostAsync(_api.Api.Client, "/api/v1/auth/login", new { login = owner.Email, password = Password });
        _owner = Data(login).GetProperty("accessToken").GetString()!;
        _ownerId = owner.Id;
        (_staff, _staffId) = await _api.Booking.LoginStaffAsync();
        (_customer, _) = await _api.Booking.LoginCustomerAsync();
        var service = await _api.Api.SeedServiceAsync(NewTag() + " dịch vụ", price: 650_000);
        _serviceId = service.Id;
        await _api.Booking.AddSkillAsync(_staffId, service.Id);
        await _api.Booking.Staff.SeedShiftAsync(_staffId, Day, 8, 12);
    }

    public async Task DisposeAsync()
    {
        _api.Dispose();
        _api.Api.Client.Dispose();
        await _factory.DisposeAsync();
    }

    private async Task<(Guid Visit, Guid Order)> BookAsync(string method = "pay_at_spa")
    {
        var (response, body) = await _api.Api.SendJsonAsync(HttpMethod.Post, "/api/v1/me/appointments/book-now",
            new { spaServiceId = _serviceId, staffMemberId = _staffId, date = D(Day), startTime = "09:00", paymentMethod = method, expectedTotal = 650_000 }, _customer);
        response.StatusCode.Should().Be(HttpStatusCode.Created, body.RootElement.ToString());
        return (Data(body).GetProperty("appointment").GetProperty("id").GetGuid(), Data(body).GetProperty("order").GetProperty("id").GetGuid());
    }

    private Task<(HttpResponseMessage Response, JsonDocument Body)> Collect(Guid id, string? token) =>
        _api.Api.SendAsync(HttpMethod.Post, $"/api/v1/appointments/{id}/collect-payment", null, token);

    [Fact]
    public async Task CollectionRequiresOwnerAndCollectibleVisit()
    {
        var (visit, _) = await BookAsync("vnpay");
        (await Collect(visit, null)).Response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        (await Collect(visit, _customer)).Response.StatusCode.Should().Be(HttpStatusCode.Forbidden);
        (await Collect(visit, _staff)).Response.StatusCode.Should().Be(HttpStatusCode.Forbidden);
        var missing = await Collect(Guid.NewGuid(), _owner);
        (missing.Response.StatusCode, ErrorCode(missing.Body)).Should().Be((HttpStatusCode.NotFound, "appointment_not_found"));
        var online = await Collect(visit, _owner);
        (online.Response.StatusCode, ErrorCode(online.Body)).Should().Be((HttpStatusCode.Conflict, "counter_payment_unavailable"));
    }

    [Fact]
    public async Task ConcurrentCollectionAndRetryIssueOneBookedEntitlementAndAllowCompletion()
    {
        var (visit, order) = await BookAsync();
        var path = $"/api/v1/appointments/{visit}";
        var ownerDetail = Data((await _api.Api.GetAsync(path, _owner)).Body);
        ownerDetail.GetProperty("canCollectPayment").GetBoolean().Should().BeTrue();
        var staffDetail = Data((await _api.Api.GetAsync(path, _staff)).Body);
        staffDetail.GetProperty("canCollectPayment").GetBoolean().Should().BeFalse();
        staffDetail.GetProperty("paymentRequired").GetBoolean().Should().BeTrue();
        var mine = Data((await _api.GetMineAsync(_customer, visit)).Body).GetProperty("order");
        mine.GetProperty("remainingAmount").GetDecimal().Should().Be(650_000);
        mine.GetProperty("paymentMethod").GetString().Should().Be("pay_at_spa");
        _api.SetVietnamNow(Day.ToDateTime(At(9, 5)));
        var blocked = await _api.Api.SendAsync(HttpMethod.Post, path + "/complete", null, _staff);
        (blocked.Response.StatusCode, ErrorCode(blocked.Body)).Should().Be((HttpStatusCode.Conflict, "appointment_payment_required"));
        var before = _factory.Clock.UtcNow;
        var results = await Task.WhenAll(Collect(visit, _owner), Collect(visit, _owner));
        foreach (var result in results.Append(await Collect(visit, _owner)))
        {
            result.Response.StatusCode.Should().Be(HttpStatusCode.OK, result.Body.RootElement.ToString());
            var detail = Data(result.Body);
            detail.GetProperty("canCollectPayment").GetBoolean().Should().BeFalse();
            detail.GetProperty("cashReceipt").GetProperty("collectedByUserId").GetGuid().Should().Be(_ownerId);
            detail.GetProperty("order").GetProperty("remainingAmount").GetDecimal().Should().Be(0);
        }
        var after = _factory.Clock.UtcNow;
        var updated = Data((await _api.Api.GetAsync(path, _staff)).Body);
        updated.GetProperty("paymentRequired").GetBoolean().Should().BeFalse();
        updated.GetProperty("cashReceipt").ValueKind.Should().Be(JsonValueKind.Null);
        await using var db = _postgres.CreateContext();
        var payment = await db.Payments.SingleAsync(p => p.OrderId == order);
        payment.Provider.Should().Be("cash");
        payment.Status.Should().Be(PaymentStatus.Succeeded);
        payment.CollectedByUserId.Should().Be(_ownerId);
        payment.PaidAtUtc.Should().BeOnOrAfter(before.AddMilliseconds(-1)).And.BeOnOrBefore(after);
        payment.Amount.Should().Be(650_000);
        var appointment = await db.Appointments.AsNoTracking().SingleAsync(a => a.Id == visit);
        var entitlement = await db.ServiceEntitlements.AsNoTracking().SingleAsync(e => e.OrderItemId == appointment.OrderItemId);
        entitlement.Id.Should().Be(appointment.ServiceEntitlementId!.Value);
        entitlement.Status.Should().Be(EntitlementStatus.Booked);
        // Only one payment-received notice on the order (no duplicate confirmation notice).
        (await db.Notifications.CountAsync(n => n.ReferenceId == order)).Should().Be(1);
        (await db.Notifications.CountAsync(n => n.ReferenceId == visit && n.UserId == appointment.CustomerId)).Should().Be(1);

        // Revenue is recorded once on the collection date (not duplicated across concurrent calls).
        var collectDay = SpaTime.Today(payment.PaidAtUtc!.Value);
        var (_, report) = await _api.Api.GetAsync($"/api/v1/reports/revenue?fromDate={D(collectDay)}&toDate={D(collectDay)}", _owner);
        Data(report).GetProperty("totalRevenue").GetDecimal().Should().Be(650_000);
        Data(report).GetProperty("orderCount").GetInt32().Should().Be(1);

        (await _api.Api.SendAsync(HttpMethod.Post, path + "/complete", null, _staff)).Response.StatusCode.Should().Be(HttpStatusCode.OK);
        (await db.ServiceEntitlements.AsNoTracking().SingleAsync(e => e.Id == entitlement.Id)).Status.Should().Be(EntitlementStatus.Used);
    }

    [Fact]
    public async Task CancelFromEitherEndNoShowRescheduleAndCutoffStaySynchronized()
    {
        var day2 = Day.AddDays(1);
        var day3 = Day.AddDays(2);
        var day4 = Day.AddDays(3);
        await _api.Booking.Staff.SeedShiftAsync(_staffId, day2, 8, 14);
        await _api.Booking.Staff.SeedShiftAsync(_staffId, day3, 8, 14);
        await _api.Booking.Staff.SeedShiftAsync(_staffId, day4, 8, 14);

        async Task<(Guid Visit, Guid Order)> BookOnAsync(DateOnly date, string time)
        {
            var (res, body) = await _api.Api.SendJsonAsync(HttpMethod.Post, "/api/v1/me/appointments/book-now",
                new { spaServiceId = _serviceId, staffMemberId = _staffId, date = D(date), startTime = time, paymentMethod = "pay_at_spa", expectedTotal = 650_000 }, _customer);
            res.StatusCode.Should().Be(HttpStatusCode.Created, body.RootElement.ToString());
            return (Data(body).GetProperty("appointment").GetProperty("id").GetGuid(), Data(body).GetProperty("order").GetProperty("id").GetGuid());
        }

        // 1) Customer cancels from appointment side -> closes order too and remainingAmount becomes 0.
        var (visitA, orderA) = await BookOnAsync(day2, "09:00");
        var (rescheduleRes, _) = await _api.Api.SendJsonAsync(HttpMethod.Post, $"/api/v1/me/appointments/{visitA}/reschedule",
            new { date = D(day2), startTime = "10:00", staffMemberId = _staffId }, _customer);
        rescheduleRes.StatusCode.Should().Be(HttpStatusCode.OK);
        var afterMoveOrder = Data((await _api.Api.GetAsync($"/api/v1/me/orders/{orderA}", _customer)).Body);
        afterMoveOrder.GetProperty("paymentMethod").GetString().Should().Be("pay_at_spa");
        afterMoveOrder.GetProperty("grandTotal").GetDecimal().Should().Be(650_000);

        var (cancelApptRes, _) = await _api.Api.SendJsonAsync(HttpMethod.Post, $"/api/v1/me/appointments/{visitA}/cancel",
            new { reason = "Bận đột xuất" }, _customer);
        cancelApptRes.StatusCode.Should().Be(HttpStatusCode.OK);
        await using (var db = _postgres.CreateContext())
        {
            (await db.Appointments.AsNoTracking().SingleAsync(a => a.Id == visitA)).Status.Should().Be(AppointmentStatus.Cancelled);
            (await db.Orders.AsNoTracking().SingleAsync(o => o.Id == orderA)).Status.Should().Be(OrderStatus.Cancelled);
        }
        var cancelledMine = Data((await _api.GetMineAsync(_customer, visitA)).Body);
        cancelledMine.GetProperty("order").GetProperty("remainingAmount").GetDecimal().Should().Be(0);

        // 2) Customer cancels from order side -> cancels appointment too.
        var (visitB, orderB) = await BookOnAsync(day3, "09:00");
        var (cancelOrderRes, _) = await _api.Api.SendJsonAsync(HttpMethod.Post, $"/api/v1/me/orders/{orderB}/cancel",
            new { reason = "Đổi kế hoạch" }, _customer);
        cancelOrderRes.StatusCode.Should().Be(HttpStatusCode.OK);
        await using (var db = _postgres.CreateContext())
        {
            (await db.Appointments.AsNoTracking().SingleAsync(a => a.Id == visitB)).Status.Should().Be(AppointmentStatus.Cancelled);
            (await db.Orders.AsNoTracking().SingleAsync(o => o.Id == orderB)).Status.Should().Be(OrderStatus.Cancelled);
        }

        // 3) Owner cancels appointment -> closes unpaid counter order.
        var (visitC, orderC) = await BookOnAsync(day4, "09:00");
        var (ownerCancelRes, _) = await _api.Api.SendJsonAsync(HttpMethod.Post, $"/api/v1/appointments/{visitC}/cancel",
            new { reason = "KTV bận" }, _owner);
        ownerCancelRes.StatusCode.Should().Be(HttpStatusCode.OK);
        await using (var db = _postgres.CreateContext())
        {
            (await db.Appointments.AsNoTracking().SingleAsync(a => a.Id == visitC)).Status.Should().Be(AppointmentStatus.Cancelled);
            (await db.Orders.AsNoTracking().SingleAsync(o => o.Id == orderC)).Status.Should().Be(OrderStatus.Cancelled);
        }

        // 4) Inside 24h cutoff -> blocked from BOTH appointment and order endpoints; owner no-show after start closes order.
        var (visitD, orderD) = await BookOnAsync(Day, "10:00");
        _api.SetVietnamNow(Day.ToDateTime(At(8, 0)));
        var nearOrderDetail = Data((await _api.Api.GetAsync($"/api/v1/me/orders/{orderD}", _customer)).Body);
        nearOrderDetail.GetProperty("canCancel").GetBoolean().Should().BeFalse();
        var (nearApptCancel, nearApptBody) = await _api.Api.SendJsonAsync(HttpMethod.Post, $"/api/v1/me/appointments/{visitD}/cancel",
            new { reason = "Hủy muộn" }, _customer);
        (nearApptCancel.StatusCode, ErrorCode(nearApptBody)).Should().Be((HttpStatusCode.BadRequest, "change_window_passed"));
        var (nearOrderCancel, nearOrderBody) = await _api.Api.SendJsonAsync(HttpMethod.Post, $"/api/v1/me/orders/{orderD}/cancel",
            new { reason = "Hủy muộn từ đơn" }, _customer);
        (nearOrderCancel.StatusCode, ErrorCode(nearOrderBody)).Should().Be((HttpStatusCode.BadRequest, "change_window_passed"));

        _api.SetVietnamNow(Day.ToDateTime(At(10, 5)));
        var (noShowRes, _) = await _api.Api.SendJsonAsync(HttpMethod.Post, $"/api/v1/appointments/{visitD}/no-show",
            new { note = "Không liên lạc được" }, _owner);
        noShowRes.StatusCode.Should().Be(HttpStatusCode.OK);
        await using (var db = _postgres.CreateContext())
        {
            (await db.Appointments.AsNoTracking().SingleAsync(a => a.Id == visitD)).Status.Should().Be(AppointmentStatus.NoShow);
            (await db.Orders.AsNoTracking().SingleAsync(o => o.Id == orderD)).Status.Should().Be(OrderStatus.Cancelled);
        }
        var afterNoShowCollect = await Collect(visitD, _owner);
        (afterNoShowCollect.Response.StatusCode, ErrorCode(afterNoShowCollect.Body)).Should().Be((HttpStatusCode.Conflict, "counter_payment_unavailable"));
    }

    [Fact]
    public async Task ConcurrentCollectAndOrderCancelHaveOneConsistentWinner()
    {
        var (visit, order) = await BookAsync();
        var collectTask = Collect(visit, _owner);
        var cancelTask = _api.Api.SendJsonAsync(HttpMethod.Post, $"/api/v1/orders/{order}/cancel", new { reason = "Hủy song song" }, _owner);
        await Task.WhenAll(collectTask, cancelTask);

        var (collectRes, collectBody) = await collectTask;
        var (cancelRes, cancelBody) = await cancelTask;
        new[] { collectRes.StatusCode, cancelRes.StatusCode }.Should().BeEquivalentTo([HttpStatusCode.OK, HttpStatusCode.Conflict]);

        await using var db = _postgres.CreateContext();
        var savedOrder = await db.Orders.AsNoTracking().SingleAsync(o => o.Id == order);
        var savedVisit = await db.Appointments.AsNoTracking().SingleAsync(a => a.Id == visit);
        if (collectRes.StatusCode == HttpStatusCode.OK)
        {
            ErrorCode(cancelBody).Should().Be("order_not_cancellable");
            savedOrder.Status.Should().Be(OrderStatus.Paid);
            savedVisit.Status.Should().Be(AppointmentStatus.Confirmed);
            (await db.Payments.CountAsync(p => p.OrderId == order && p.Status == PaymentStatus.Succeeded)).Should().Be(1);
        }
        else
        {
            ErrorCode(collectBody).Should().Be("counter_payment_unavailable");
            savedOrder.Status.Should().Be(OrderStatus.Cancelled);
            savedVisit.Status.Should().Be(AppointmentStatus.Cancelled);
            (await db.Payments.CountAsync(p => p.OrderId == order)).Should().Be(0);
        }
    }

    [Fact]
    public async Task ReminderFindsUnpaidCounterBookingViaOrderItemAndDeduplicates()
    {
        var futureDay = Day.AddDays(5);
        await _api.Booking.Staff.SeedShiftAsync(_staffId, futureDay, 8, 12);
        var (res, body) = await _api.Api.SendJsonAsync(HttpMethod.Post, "/api/v1/me/appointments/book-now",
            new { spaServiceId = _serviceId, staffMemberId = _staffId, date = D(futureDay), startTime = "10:00", paymentMethod = "pay_at_spa", expectedTotal = 650_000 }, _customer);
        res.StatusCode.Should().Be(HttpStatusCode.Created, body.RootElement.ToString());
        var visitId = Data(body).GetProperty("appointment").GetProperty("id").GetGuid();

        // Advance clock to 2 hours before the visit (inside the default 24h reminder window).
        _api.SetVietnamNow(futureDay.ToDateTime(At(8, 0)));
        using var scope = _factory.Services.CreateScope();
        var reminders = scope.ServiceProvider.GetRequiredService<IAppointmentReminderService>();
        var firstRun = await reminders.SendDueAsync(CancellationToken.None);
        var secondRun = await reminders.SendDueAsync(CancellationToken.None);

        firstRun.Should().BeGreaterThanOrEqualTo(1);
        secondRun.Should().Be(0);
        await using var db = _postgres.CreateContext();
        var notices = await db.Notifications.AsNoTracking()
            .Where(n => n.ReferenceId == visitId && n.DedupKey != null)
            .ToListAsync();
        notices.Should().ContainSingle();
        notices[0].Body.Should().Contain("dịch vụ");
    }
}
