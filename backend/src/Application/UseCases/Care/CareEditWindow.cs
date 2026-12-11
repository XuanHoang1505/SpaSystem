using NhuNguyetSpa.Domain.Enums;

namespace NhuNguyetSpa.Application.UseCases.Care;

public enum CareEditWindowState
{
    Writable,
    TooEarly,
    Locked,
    StatusInvalid,
}

public readonly record struct CareEditWindowEvaluation(CareEditWindowState State, DateOnly? EditDeadlineDate)
{
    public bool CanEdit => State == CareEditWindowState.Writable;
}

/// <summary>
/// Pure edit-window calculation shared between skin profiles (BR-CARE-04) and appointment care products (BR-CPR-03, Q-95).
/// </summary>
public static class CareEditWindow
{
    public static CareEditWindowEvaluation Evaluate(AppointmentStatus status, DateOnly appointmentDate, DateOnly today, int windowDays)
    {
        var deadline = appointmentDate.AddDays(windowDays);
        return status switch
        {
            AppointmentStatus.Confirmed when appointmentDate > today =>
                new CareEditWindowEvaluation(CareEditWindowState.TooEarly, null),
            AppointmentStatus.Confirmed =>
                new CareEditWindowEvaluation(CareEditWindowState.Writable, null),
            AppointmentStatus.Completed when today > deadline =>
                new CareEditWindowEvaluation(CareEditWindowState.Locked, deadline),
            AppointmentStatus.Completed =>
                new CareEditWindowEvaluation(CareEditWindowState.Writable, deadline),
            _ => new CareEditWindowEvaluation(CareEditWindowState.StatusInvalid, null),
        };
    }
}
