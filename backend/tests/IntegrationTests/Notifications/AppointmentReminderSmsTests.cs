using System.Net;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using NhuNguyetSpa.Application.Common;
using NhuNguyetSpa.Application.Interfaces.Services.Notifications;
using NhuNguyetSpa.Domain.Enums;
using NhuNguyetSpa.IntegrationTests.Bookings;
using NhuNguyetSpa.IntegrationTests.Infrastructure;
using Xunit;
using static NhuNguyetSpa.IntegrationTests.Bookings.BookingApi;
using static NhuNguyetSpa.IntegrationTests.Catalog.CatalogApi;

namespace NhuNguyetSpa.IntegrationTests.Notifications;

[Collection(PostgresCollection.Name)]
public sealed class AppointmentReminderSmsTests
{
    private readonly PostgresFixture _postgres;

    public AppointmentReminderSmsTests(PostgresFixture postgres)
    {
        _postgres = postgres;
    }

    [Fact]
    public async Task SendsOneSmsPerDueAppointmentDedupsRepeatsResendsAfterRescheduleAndSupportsCounterBooking()
    {
        await using var factory = new AuthApiFactory(_postgres.ConnectionString, settings: new Dictionary<string, string?>
        {
            ["Sms:Enabled"] = "true",
            ["Sms:Provider"] = "log",
            ["Notifications:ReminderJob:Enabled"] = "false",
        });
        using var api = new CustomerBookingApi(factory, _postgres);
        var today = VietnamToday(factory);
        var visitDay = today.AddDays(3);

        var ownerToken = await LoginOwnerAsync(factory, api);
        var (customerToken, customerId) = await api.Booking.LoginCustomerAsync();
        var customerPhone = await GetUserPhoneAsync(customerId);
        var expectedE164 = "+84" + customerPhone[1..];
        var (serviceId, staffId) = await SeedServiceAndStaffAsync(api, visitDay, visitDay.AddDays(1));

        var appointmentId = await BookPayAtSpaAsync(api, customerToken, serviceId, staffId, visitDay, "10:00");

        // Advance clock into the 24h reminder window (2 hours before the appointment).
        api.SetVietnamNow(visitDay.ToDateTime(At(8, 0)));
        var firstRun = await RunReminderScanAsync(factory);
        var secondRun = await RunReminderScanAsync(factory);

        firstRun.Should().BeGreaterThanOrEqualTo(1);
        secondRun.Should().Be(0);
        var sentForCustomer = factory.Sms.SentTo(expectedE164);
        sentForCustomer.Should().ContainSingle();
        sentForCustomer[0].Body.Should().Contain("Cham soc da dac tri")
            .And.Contain("10:00")
            .And.Contain(visitDay.ToString("dd/MM/yyyy"));
        sentForCustomer[0].Body.Length.Should().BeLessThanOrEqualTo(120);
        sentForCustomer[0].Body.All(ch => ch is >= ' ' and <= '~').Should().BeTrue();
        sentForCustomer[0].ExternalId.Should().StartWith($"appointment_reminder:{appointmentId}:");

        // Reset clock to real now while calling the HTTP reschedule endpoint, then advance to the new visit's window.
        factory.Clock.Offset = TimeSpan.Zero;
        var newDay = visitDay.AddDays(1);
        var (rescheduleRes, rescheduleBody) = await api.Api.SendJsonAsync(HttpMethod.Post, $"/api/v1/appointments/{appointmentId}/reschedule",
            new { date = D(newDay), startTime = "15:00" }, ownerToken);
        rescheduleRes.StatusCode.Should().Be(HttpStatusCode.OK, rescheduleBody.RootElement.ToString());

        api.SetVietnamNow(newDay.ToDateTime(At(12, 0)));
        await RunReminderScanAsync(factory);

        var allSentForCustomer = factory.Sms.SentTo(expectedE164);
        allSentForCustomer.Should().HaveCount(2);
        allSentForCustomer[1].Body.Should().Contain("15:00").And.Contain(newDay.ToString("dd/MM/yyyy"));
    }

    [Fact]
    public async Task IsolatesSmsFailurePerAppointmentWithoutBreakingBatchOrInAppNotifications()
    {
        await using var factory = new AuthApiFactory(_postgres.ConnectionString, settings: new Dictionary<string, string?>
        {
            ["Sms:Enabled"] = "true",
            ["Notifications:ReminderJob:Enabled"] = "false",
        });
        using var api = new CustomerBookingApi(factory, _postgres);
        var visitDay = VietnamToday(factory).AddDays(5);

        var (customer1Token, customer1Id) = await api.Booking.LoginCustomerAsync();
        var (customer2Token, customer2Id) = await api.Booking.LoginCustomerAsync();
        var phone1E164 = "+84" + (await GetUserPhoneAsync(customer1Id))[1..];
        var phone2E164 = "+84" + (await GetUserPhoneAsync(customer2Id))[1..];
        var (serviceId, staffId) = await SeedServiceAndStaffAsync(api, visitDay, visitDay);

        var id1 = await BookPayAtSpaAsync(api, customer1Token, serviceId, staffId, visitDay, "09:00");
        var id2 = await BookPayAtSpaAsync(api, customer2Token, serviceId, staffId, visitDay, "11:00");

        // Fail SMS only for the first customer.
        factory.Sms.FailWhen = msg => msg.PhoneNumber == phone1E164;

        api.SetVietnamNow(visitDay.ToDateTime(At(7, 0)));
        var created = await RunReminderScanAsync(factory);

        created.Should().BeGreaterThanOrEqualTo(2);
        await using var db = _postgres.CreateContext();
        var inAppCount = await db.Notifications.AsNoTracking()
            .CountAsync(n => (n.ReferenceId == id1 || n.ReferenceId == id2) && n.DedupKey != null);
        inAppCount.Should().Be(2);
        factory.Sms.SentTo(phone1E164).Should().BeEmpty();
        factory.Sms.SentTo(phone2E164).Should().ContainSingle();
    }

    [Fact]
    public async Task DoesNotSendSmsWhenFeatureIsDisabled()
    {
        await using var factory = new AuthApiFactory(_postgres.ConnectionString, settings: new Dictionary<string, string?>
        {
            ["Sms:Enabled"] = "false",
            ["Notifications:ReminderJob:Enabled"] = "false",
        });
        using var api = new CustomerBookingApi(factory, _postgres);
        var visitDay = VietnamToday(factory).AddDays(6);

        var (customerToken, _) = await api.Booking.LoginCustomerAsync();
        var (serviceId, staffId) = await SeedServiceAndStaffAsync(api, visitDay, visitDay);
        var appointmentId = await BookPayAtSpaAsync(api, customerToken, serviceId, staffId, visitDay, "10:00");

        api.SetVietnamNow(visitDay.ToDateTime(At(8, 0)));
        var created = await RunReminderScanAsync(factory);

        created.Should().BeGreaterThanOrEqualTo(1);
        await using var db = _postgres.CreateContext();
        (await db.Notifications.AsNoTracking().AnyAsync(n => n.ReferenceId == appointmentId && n.DedupKey != null)).Should().BeTrue();
        factory.Sms.Sent.Should().BeEmpty();
    }

    [Fact]
    public async Task DoesNotSendSmsForAppointmentBookedInsideReminderWindow()
    {
        await using var factory = new AuthApiFactory(_postgres.ConnectionString, settings: new Dictionary<string, string?>
        {
            ["Sms:Enabled"] = "true",
            ["Notifications:AppointmentReminderHoursBefore"] = "72",
            ["Notifications:ReminderJob:Enabled"] = "false",
        });
        using var api = new CustomerBookingApi(factory, _postgres);
        var visitDay = VietnamToday(factory).AddDays(2);

        var (customerToken, customerId) = await api.Booking.LoginCustomerAsync();
        var phoneE164 = "+84" + (await GetUserPhoneAsync(customerId))[1..];
        var (serviceId, staffId) = await SeedServiceAndStaffAsync(api, visitDay, visitDay);
        // Booked ~48h ahead, which is already inside the 72h reminder window -> skipped by BR-NTF-06.
        await BookPayAtSpaAsync(api, customerToken, serviceId, staffId, visitDay, "10:00");

        api.SetVietnamNow(visitDay.ToDateTime(At(8, 0)));
        await RunReminderScanAsync(factory);

        factory.Sms.SentTo(phoneE164).Should().BeEmpty();
    }

    private static DateOnly VietnamToday(AuthApiFactory factory) =>
        DateOnly.FromDateTime(factory.Clock.UtcNow.AddHours(7));

    private async Task<string> GetUserPhoneAsync(Guid userId)
    {
        await using var db = _postgres.CreateContext();
        return await db.Users.AsNoTracking().Where(u => u.Id == userId).Select(u => u.PhoneNumber).SingleAsync();
    }

    private static async Task<string> LoginOwnerAsync(AuthApiFactory factory, CustomerBookingApi api)
    {
        var owner = await factory.CreateUserAsync(Password, role: UserRole.Owner);
        var (_, login) = await AuthApiFactory.PostAsync(api.Api.Client, "/api/v1/auth/login", new { login = owner.Email, password = Password });
        return Data(login).GetProperty("accessToken").GetString()!;
    }

    private static async Task<int> RunReminderScanAsync(AuthApiFactory factory)
    {
        using var scope = factory.Services.CreateScope();
        return await scope.ServiceProvider.GetRequiredService<IAppointmentReminderService>().SendDueAsync(CancellationToken.None);
    }

    private static async Task<Guid> BookPayAtSpaAsync(CustomerBookingApi api, string customerToken, Guid serviceId, Guid staffId, DateOnly day, string startTime)
    {
        var (res, body) = await api.Api.SendJsonAsync(HttpMethod.Post, "/api/v1/me/appointments/book-now",
            new
            {
                spaServiceId = serviceId,
                staffMemberId = staffId,
                date = D(day),
                startTime,
                paymentMethod = "pay_at_spa",
                expectedTotal = 350_000,
            }, customerToken);
        res.StatusCode.Should().Be(HttpStatusCode.Created, body.RootElement.ToString());
        return Data(body).GetProperty("appointment").GetProperty("id").GetGuid();
    }

    private static async Task<(Guid ServiceId, Guid StaffId)> SeedServiceAndStaffAsync(CustomerBookingApi api, DateOnly fromDay, DateOnly toDay)
    {
        var service = await api.Api.SeedServiceAsync("Chăm sóc da đặc trị " + NewTag(), price: 350_000);
        var (_, staffId) = await api.Booking.LoginStaffAsync();
        await api.Booking.AddSkillAsync(staffId, service.Id);
        for (var day = fromDay; day <= toDay; day = day.AddDays(1))
            await api.Booking.Staff.SeedShiftAsync(staffId, day, 8, 18);
        return (service.Id, staffId);
    }
}
