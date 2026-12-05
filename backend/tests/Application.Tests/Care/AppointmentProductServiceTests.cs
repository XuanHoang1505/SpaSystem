using FluentAssertions;
using Microsoft.Extensions.Options;
using NhuNguyetSpa.Application.Common.Interfaces;
using NhuNguyetSpa.Application.Common.Options;
using NhuNguyetSpa.Application.Common.Security;
using NhuNguyetSpa.Application.DTOs.Care;
using NhuNguyetSpa.Application.Interfaces.Persistence;
using NhuNguyetSpa.Application.Interfaces.Repositories;
using NhuNguyetSpa.Application.UseCases.Care;
using NhuNguyetSpa.Application.UseCases.CareProducts;
using NhuNguyetSpa.Domain.Entities;
using NhuNguyetSpa.Domain.Enums;
using NhuNguyetSpa.Domain.Exceptions;
using NSubstitute;
using Xunit;

namespace NhuNguyetSpa.Application.Tests.Care;

public sealed class AppointmentProductServiceTests
{
    private static readonly DateTime NowUtc = new(2026, 12, 3, 3, 0, 0, DateTimeKind.Utc); // 10:00 VN
    private static readonly DateOnly Today = new(2026, 12, 3);

    private readonly IAppointmentRepository _appointments = Substitute.For<IAppointmentRepository>();
    private readonly IAppointmentProductRepository _appointmentProducts = Substitute.For<IAppointmentProductRepository>();
    private readonly ICareProductRepository _careProducts = Substitute.For<ICareProductRepository>();
    private readonly IUnitOfWork _unitOfWork = Substitute.For<IUnitOfWork>();
    private readonly Guid _staffId = Guid.NewGuid();
    private readonly CareOptions _careOptions = new();
    private readonly CareProductsOptions _careProductsOptions = new();

    public AppointmentProductServiceTests()
    {
        _unitOfWork.ExecuteInTransactionAsync(Arg.Any<Func<CancellationToken, Task>>(), Arg.Any<CancellationToken>())
            .Returns(call => call.Arg<Func<CancellationToken, Task>>()(CancellationToken.None));
    }

    private AppointmentProductService CreateService(string role, Guid? userId = null)
    {
        var user = Substitute.For<ICurrentUserService>();
        user.IsAuthenticated.Returns(true);
        user.Roles.Returns([role]);
        user.UserId.Returns(userId ?? _staffId);

        var clock = Substitute.For<IDateTimeProvider>();
        clock.UtcNow.Returns(NowUtc);

        return new AppointmentProductService(
            _appointments,
            _appointmentProducts,
            _careProducts,
            _unitOfWork,
            user,
            clock,
            Options.Create(_careOptions),
            new SaveAppointmentProductsRequestValidator(Options.Create(_careProductsOptions)));
    }

    [Fact]
    public async Task GetAsync_Owner_ReturnsReadOnlyWithCanEditFalse()
    {
        var appointmentId = Guid.NewGuid();
        _appointments.GetCareInfoAsync(appointmentId, Arg.Any<CancellationToken>())
            .Returns(new AppointmentCareInfo(appointmentId, Guid.NewGuid(), _staffId, AppointmentStatus.Confirmed, Today, new TimeOnly(9, 0)));
        _appointmentProducts.GetByAppointmentIdAsync(appointmentId, Arg.Any<CancellationToken>()).Returns([]);

        var result = await CreateService(Roles.Owner, Guid.NewGuid()).GetAsync(appointmentId, CancellationToken.None);

        result.Data!.CanEdit.Should().BeFalse();
        result.Data.EditDeadlineDate.Should().BeNull();
    }

    [Fact]
    public async Task SaveAsync_KeepsSnapshotAndInactiveExistingProduct_RejectsNewInactiveProduct()
    {
        var appointment = new Appointment
        {
            CustomerId = Guid.NewGuid(),
            StaffMemberId = _staffId,
            Date = Today,
            StartTime = new TimeOnly(9, 0),
            EndTime = new TimeOnly(10, 0),
            Status = AppointmentStatus.Confirmed,
        };
        _appointments.GetForUpdateAsync(appointment.Id, Arg.Any<CancellationToken>())
            .Returns((appointment, Guid.NewGuid()));

        var inactiveExisting = CareProduct.Create("Tên mới đã đổi", "Hãng mới", CareProductCategory.Serum, null, isActive: false);
        var inactiveNew = CareProduct.Create("SP đã tắt mới", null, CareProductCategory.Mask, null, isActive: false);

        var prior = AppointmentProduct.Create(appointment.Id, inactiveExisting.Id, "Tên cũ lúc chụp", "Hãng cũ", "Ghi chú cũ", 1);
        _appointmentProducts.GetEntitiesByAppointmentIdAsync(appointment.Id, Arg.Any<CancellationToken>()).Returns([prior]);
        _appointmentProducts.GetByAppointmentIdAsync(appointment.Id, Arg.Any<CancellationToken>()).Returns([]);

        _careProducts.GetByIdsAsync(Arg.Any<IReadOnlyCollection<Guid>>(), Arg.Any<CancellationToken>())
            .Returns(new Dictionary<Guid, CareProduct>
            {
                [inactiveExisting.Id] = inactiveExisting,
                [inactiveNew.Id] = inactiveNew,
            });

        IReadOnlyList<AppointmentProduct>? saved = null;
        _appointmentProducts.ReplaceForAppointmentAsync(
                appointment.Id,
                Arg.Do<IReadOnlyList<AppointmentProduct>>(list => saved = list),
                Arg.Any<CancellationToken>())
            .Returns(Task.CompletedTask);

        // Keeping existing inactive product succeeds and preserves old snapshot.
        await CreateService(Roles.Staff).SaveAsync(
            appointment.Id,
            new SaveAppointmentProductsRequest([new(inactiveExisting.Id, "Ghi chú mới")]),
            CancellationToken.None);

        saved.Should().ContainSingle();
        saved![0].ProductName.Should().Be("Tên cũ lúc chụp");
        saved[0].Brand.Should().Be("Hãng cũ");
        saved[0].Note.Should().Be("Ghi chú mới");

        // Adding a NEW inactive product fails with 409 care_product_inactive.
        var act = () => CreateService(Roles.Staff).SaveAsync(
            appointment.Id,
            new SaveAppointmentProductsRequest([new(inactiveNew.Id, null)]),
            CancellationToken.None);

        (await act.Should().ThrowAsync<ConflictException>()).Which.Code.Should().Be(CareProductErrors.InactiveCode);
    }

    [Fact]
    public async Task SaveAsync_TooEarlyAndLocked_ThrowsExpectedCodes()
    {
        var futureAppt = new Appointment
        {
            CustomerId = Guid.NewGuid(),
            StaffMemberId = _staffId,
            Date = Today.AddDays(1),
            StartTime = new TimeOnly(9, 0),
            EndTime = new TimeOnly(10, 0),
            Status = AppointmentStatus.Confirmed,
        };
        _appointments.GetForUpdateAsync(futureAppt.Id, Arg.Any<CancellationToken>()).Returns((futureAppt, Guid.NewGuid()));

        var tooEarly = () => CreateService(Roles.Staff).SaveAsync(futureAppt.Id, new SaveAppointmentProductsRequest([]), CancellationToken.None);
        (await tooEarly.Should().ThrowAsync<BusinessRuleException>()).Which.Code.Should().Be(CareErrors.CareProductsTooEarlyCode);

        var oldCompleted = new Appointment
        {
            CustomerId = Guid.NewGuid(),
            StaffMemberId = _staffId,
            Date = Today.AddDays(-8),
            StartTime = new TimeOnly(9, 0),
            EndTime = new TimeOnly(10, 0),
            Status = AppointmentStatus.Completed,
        };
        _appointments.GetForUpdateAsync(oldCompleted.Id, Arg.Any<CancellationToken>()).Returns((oldCompleted, Guid.NewGuid()));

        var locked = () => CreateService(Roles.Staff).SaveAsync(oldCompleted.Id, new SaveAppointmentProductsRequest([]), CancellationToken.None);
        (await locked.Should().ThrowAsync<ConflictException>()).Which.Code.Should().Be(CareErrors.CareProductsLockedCode);
    }
}
