using FluentValidation;
using Microsoft.Extensions.Options;
using NhuNguyetSpa.Application.Common.Interfaces;
using NhuNguyetSpa.Application.Common.Options;
using NhuNguyetSpa.Application.DTOs.Bookings;

namespace NhuNguyetSpa.Application.Validators.Bookings;

public sealed class BookNowRequestValidator : AbstractValidator<BookNowRequest>
{
    public BookNowRequestValidator(IDateTimeProvider clock, IOptions<BookingOptions> options)
    {
        RuleFor(request => request.SpaServiceId).NotNull().WithMessage("Vui lòng chọn dịch vụ.");
        BookingSlotRules.Date(RuleFor(request => request.Date), clock, options.Value);
        BookingSlotRules.StartTime(RuleFor(request => request.StartTime), options.Value);
        RuleFor(request => request.PromotionCode).MaximumLength(50).WithMessage("Mã khuyến mãi tối đa 50 ký tự.");
        RuleFor(request => request.Note).MaximumLength(500).WithMessage("Ghi chú tối đa 500 ký tự.");
        RuleFor(request => request.PaymentMethod).IsInEnum().When(request => request.PaymentMethod.HasValue)
            .WithMessage("Phương thức thanh toán không hợp lệ.");
        RuleFor(request => request.ExpectedTotal).GreaterThanOrEqualTo(0).When(request => request.ExpectedTotal.HasValue)
            .WithMessage("Tổng thanh toán dự kiến không hợp lệ.");
    }
}
