using FluentValidation;
using Microsoft.Extensions.Options;
using NhuNguyetSpa.Application.Common.Options;
using NhuNguyetSpa.Application.DTOs.Care;
using NhuNguyetSpa.Domain.Entities;

namespace NhuNguyetSpa.Application.UseCases.Care;

public sealed class SaveAppointmentProductsRequestValidator : AbstractValidator<SaveAppointmentProductsRequest>
{
    public SaveAppointmentProductsRequestValidator(IOptions<CareProductsOptions> options)
    {
        var maxItems = options.Value.MaxPerAppointment;

        RuleFor(x => x.Products)
            .NotNull()
            .WithMessage("Danh sách sản phẩm không được để trống.")
            .WithErrorCode("validation_error");

        When(x => x.Products is not null, () =>
        {
            RuleFor(x => x.Products)
                .Must(items => items.Count <= maxItems)
                .WithMessage($"Mỗi lịch hẹn chỉ được ghi tối đa {maxItems} sản phẩm.")
                .WithErrorCode("validation_error")
                .Must(items => items.Select(i => i.CareProductId).Distinct().Count() == items.Count)
                .WithMessage("Danh sách sản phẩm không được chứa sản phẩm trùng lặp.")
                .WithErrorCode("validation_error");

            RuleForEach(x => x.Products).ChildRules(item =>
            {
                item.RuleFor(i => i.CareProductId)
                    .NotEmpty()
                    .WithMessage("Mã sản phẩm không hợp lệ.")
                    .WithErrorCode("validation_error");

                item.RuleFor(i => i.Note)
                    .Must(note => string.IsNullOrWhiteSpace(note) || note.Trim().Length <= AppointmentProduct.NoteMaxLength)
                    .WithMessage($"Ghi chú sản phẩm không được vượt quá {AppointmentProduct.NoteMaxLength} ký tự.")
                    .WithErrorCode("validation_error");
            });
        });
    }
}
