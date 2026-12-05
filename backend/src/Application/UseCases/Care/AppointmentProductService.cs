using FluentValidation;
using Microsoft.Extensions.Options;
using NhuNguyetSpa.Application.Common;
using NhuNguyetSpa.Application.Common.Interfaces;
using NhuNguyetSpa.Application.Common.Models;
using NhuNguyetSpa.Application.Common.Options;
using NhuNguyetSpa.Application.Common.Security;
using NhuNguyetSpa.Application.DTOs.Care;
using NhuNguyetSpa.Application.Interfaces.Persistence;
using NhuNguyetSpa.Application.Interfaces.Repositories;
using NhuNguyetSpa.Application.Interfaces.Services.Care;
using NhuNguyetSpa.Application.UseCases.Bookings;
using NhuNguyetSpa.Application.UseCases.CareProducts;
using NhuNguyetSpa.Domain.Entities;

namespace NhuNguyetSpa.Application.UseCases.Care;

/// <summary>
/// UC-SPA-36 (docs/specs/care-products.md): staff assigned to the appointment records care products used;
/// owner and assigned staff read. Internal only (Q-94).
/// </summary>
public sealed class AppointmentProductService : IAppointmentProductService
{
    private readonly IAppointmentRepository _appointments;
    private readonly IAppointmentProductRepository _appointmentProducts;
    private readonly ICareProductRepository _careProducts;
    private readonly IUnitOfWork _unitOfWork;
    private readonly ICurrentUserService _currentUser;
    private readonly IDateTimeProvider _clock;
    private readonly IOptions<CareOptions> _careOptions;
    private readonly IValidator<SaveAppointmentProductsRequest> _validator;

    public AppointmentProductService(
        IAppointmentRepository appointments,
        IAppointmentProductRepository appointmentProducts,
        ICareProductRepository careProducts,
        IUnitOfWork unitOfWork,
        ICurrentUserService currentUser,
        IDateTimeProvider clock,
        IOptions<CareOptions> careOptions,
        IValidator<SaveAppointmentProductsRequest> validator)
    {
        _appointments = appointments;
        _appointmentProducts = appointmentProducts;
        _careProducts = careProducts;
        _unitOfWork = unitOfWork;
        _currentUser = currentUser;
        _clock = clock;
        _careOptions = careOptions;
        _validator = validator;
    }

    public async Task<OperationResult<AppointmentProductsDto>> GetAsync(Guid appointmentId, CancellationToken cancellationToken)
    {
        var appointment = await _appointments.GetCareInfoAsync(appointmentId, cancellationToken)
                          ?? throw BookingErrors.AppointmentNotFound();
        var isOwner = _currentUser.Roles.Contains(Roles.Owner);
        if (!isOwner)
            EnsureAssigned(appointment);

        var items = await _appointmentProducts.GetByAppointmentIdAsync(appointmentId, cancellationToken);
        var window = CareEditWindow.Evaluate(
            appointment.Status,
            appointment.Date,
            SpaTime.Today(_clock.UtcNow),
            _careOptions.Value.SkinProfileEditWindowDays);

        // Owner is read-only (BR-CPR-03).
        var canEdit = !isOwner && window.CanEdit;
        return OperationResult<AppointmentProductsDto>.Success(
            new AppointmentProductsDto(appointmentId, canEdit, window.EditDeadlineDate, items));
    }

    public async Task<OperationResult<AppointmentProductsDto>> SaveAsync(
        Guid appointmentId, SaveAppointmentProductsRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        await _validator.ValidateAndThrowAsync(request, cancellationToken);

        DateOnly? editDeadlineDate = null;

        await _unitOfWork.ExecuteInTransactionAsync(async token =>
        {
            // Lock appointment row so concurrent PUTs never interleave (BR-CPR-06).
            var locked = await _appointments.GetForUpdateAsync(appointmentId, token)
                         ?? throw BookingErrors.AppointmentNotFound();
            var appointment = locked.Appointment;

            if (!_currentUser.Roles.Contains(Roles.Staff) || _currentUser.UserId != appointment.StaffMemberId)
                throw BookingErrors.NotAssigned();

            var today = SpaTime.Today(_clock.UtcNow);
            var windowDays = _careOptions.Value.SkinProfileEditWindowDays;
            CareRules.EnsureCareProductsWritable(appointment.Status, appointment.Date, today, windowDays);
            editDeadlineDate = CareEditWindow.Evaluate(appointment.Status, appointment.Date, today, windowDays).EditDeadlineDate;

            var existing = await _appointmentProducts.GetEntitiesByAppointmentIdAsync(appointmentId, token);
            var existingByProductId = existing.ToDictionary(x => x.CareProductId);

            var requestedIds = request.Products.Select(x => x.CareProductId).ToList();
            var catalog = requestedIds.Count == 0
                ? new Dictionary<Guid, CareProduct>()
                : await _careProducts.GetByIdsAsync(requestedIds, token);

            var replacements = new List<AppointmentProduct>(request.Products.Count);
            for (var index = 0; index < request.Products.Count; index++)
            {
                var item = request.Products[index];
                if (!catalog.TryGetValue(item.CareProductId, out var product))
                    throw CareProductErrors.NotFound();

                var sortOrder = index + 1;
                if (existingByProductId.TryGetValue(item.CareProductId, out var prior))
                {
                    // BR-CPR-04: preserve original name & brand snapshot, and allow keeping inactive products already recorded.
                    replacements.Add(AppointmentProduct.Create(
                        appointmentId,
                        item.CareProductId,
                        prior.ProductName,
                        prior.Brand,
                        item.Note,
                        sortOrder));
                }
                else
                {
                    if (!product.IsActive)
                        throw CareProductErrors.Inactive(product.Name);

                    replacements.Add(AppointmentProduct.Create(
                        appointmentId,
                        item.CareProductId,
                        product.Name,
                        product.Brand,
                        item.Note,
                        sortOrder));
                }
            }

            await _appointmentProducts.ReplaceForAppointmentAsync(appointmentId, replacements, token);
            await _unitOfWork.SaveChangesAsync(token);
        }, cancellationToken);

        var savedItems = await _appointmentProducts.GetByAppointmentIdAsync(appointmentId, cancellationToken);
        return OperationResult<AppointmentProductsDto>.Success(
            new AppointmentProductsDto(appointmentId, CanEdit: true, editDeadlineDate, savedItems),
            "Đã lưu sản phẩm dùng trong buổi chăm sóc.");
    }

    private void EnsureAssigned(AppointmentCareInfo appointment)
    {
        if (!_currentUser.Roles.Contains(Roles.Staff) || _currentUser.UserId != appointment.StaffMemberId)
            throw BookingErrors.NotAssigned();
    }
}
