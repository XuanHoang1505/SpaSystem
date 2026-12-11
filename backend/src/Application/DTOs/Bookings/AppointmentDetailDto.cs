using NhuNguyetSpa.Application.DTOs.Care;
using NhuNguyetSpa.Domain.Enums;

namespace NhuNguyetSpa.Application.DTOs.Bookings;

/// <summary><c>GET /appointments/{id}</c> and the result of every owner command (docs/specs/bookings.md).</summary>
public sealed record AppointmentDetailDto(
    Guid Id,
    DateOnly Date,
    TimeOnly StartTime,
    TimeOnly EndTime,
    AppointmentStatus Status,
    AppointmentCustomerDto Customer,
    AppointmentStaffDto Staff,
    AppointmentServiceDto Service,
    DateTime? HoldExpiresAtUtc,
    DateTime? CancelledAtUtc,
    string? CancellationReason,
    string? Note,
    DateTime CreatedAtUtc,
    IReadOnlyList<CustomerAllergyDto> Allergies,
    TreatmentSessionRefDto? TreatmentSession,
    bool HasSkinProfile,
    Guid? SkinProfileId)
{
    public MyAppointmentOrderDto? Order { get; init; }
    public bool PaymentRequired { get; init; }
    public bool CanCollectPayment { get; init; }
    public CashReceiptDto? CashReceipt { get; init; }
    public IReadOnlyList<AppointmentProductSummaryDto> ProductsUsed { get; init; } = [];
}

public sealed record CashReceiptDto(decimal Amount, Guid CollectedByUserId, string CollectedByName, DateTime PaidAtUtc);
