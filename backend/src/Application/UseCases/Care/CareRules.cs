using NhuNguyetSpa.Application.Common;
using NhuNguyetSpa.Application.UseCases.Bookings;
using NhuNguyetSpa.Domain.Enums;

namespace NhuNguyetSpa.Application.UseCases.Care;

/// <summary>Pure checks of docs/specs/care.md: when a skin profile may be written (BR-CARE-04) and a visit completed (BR-CARE-03).</summary>
public static class CareRules
{
    /// <summary>
    /// A confirmed appointment from its day on, or a completed one up to <paramref name="windowDays"/> days after its date
    /// (Q-34); every other status is <c>appointment_status_invalid</c>.
    /// </summary>
    public static void EnsureSkinProfileWritable(AppointmentStatus status, DateOnly date, DateOnly today, int windowDays)
    {
        var evaluation = CareEditWindow.Evaluate(status, date, today, windowDays);
        switch (evaluation.State)
        {
            case CareEditWindowState.Writable:
                return;
            case CareEditWindowState.TooEarly:
                throw CareErrors.SkinProfileTooEarly();
            case CareEditWindowState.Locked:
                throw CareErrors.SkinProfileLocked(windowDays);
            default:
                throw BookingErrors.StatusInvalid(status);
        }
    }

    /// <summary>BR-CPR-03: same edit window as skin profiles, with care-product-specific error codes.</summary>
    public static void EnsureCareProductsWritable(AppointmentStatus status, DateOnly date, DateOnly today, int windowDays)
    {
        var evaluation = CareEditWindow.Evaluate(status, date, today, windowDays);
        switch (evaluation.State)
        {
            case CareEditWindowState.Writable:
                return;
            case CareEditWindowState.TooEarly:
                throw CareErrors.CareProductsTooEarly();
            case CareEditWindowState.Locked:
                throw CareErrors.CareProductsLocked(windowDays);
            default:
                throw BookingErrors.StatusInvalid(status);
        }
    }

    /// <summary>The appointment is confirmed and its start (Vietnam time) has been reached; there is no upper limit.</summary>
    public static void EnsureCompletable(AppointmentStatus status, DateOnly date, TimeOnly start, DateTime nowUtc)
    {
        if (status != AppointmentStatus.Confirmed)
            throw BookingErrors.StatusInvalid(status);
        if (SpaTime.ToLocal(nowUtc) < date.ToDateTime(start))
            throw CareErrors.CompleteTooEarly();
    }
}
