using FluentValidation;
using NhuNguyetSpa.Application.DTOs.CareProducts;
using NhuNguyetSpa.Domain.Entities;

namespace NhuNguyetSpa.Application.UseCases.CareProducts;

public sealed class CareProductListQueryValidator : AbstractValidator<CareProductListQuery>
{
    public CareProductListQueryValidator()
    {
        RuleFor(x => x.Category)
            .Must(category => string.IsNullOrWhiteSpace(category) || CareProductCategoryText.TryParseCode(category, out _))
            .WithMessage("Loại sản phẩm không hợp lệ.")
            .WithErrorCode("validation_error");

        RuleFor(x => x.Status)
            .Must(status => CareProductCategoryText.TryParseStatusFilter(status, out _))
            .WithMessage("Trạng thái lọc chỉ chấp nhận active hoặc inactive.")
            .WithErrorCode("validation_error");
    }
}

public sealed class CreateCareProductRequestValidator : AbstractValidator<CreateCareProductRequest>
{
    public CreateCareProductRequestValidator()
    {
        RuleFor(x => x.Name)
            .Must(name => !string.IsNullOrWhiteSpace(name))
            .WithMessage("Vui lòng nhập tên sản phẩm.")
            .WithErrorCode("validation_error")
            .Must(name => (name?.Trim().Length ?? 0) <= CareProduct.NameMaxLength)
            .WithMessage($"Tên sản phẩm không được vượt quá {CareProduct.NameMaxLength} ký tự.")
            .WithErrorCode("validation_error");

        RuleFor(x => x.Brand)
            .Must(brand => string.IsNullOrWhiteSpace(brand) || brand.Trim().Length <= CareProduct.BrandMaxLength)
            .WithMessage($"Thương hiệu không được vượt quá {CareProduct.BrandMaxLength} ký tự.")
            .WithErrorCode("validation_error");

        RuleFor(x => x.Category)
            .Must(category => CareProductCategoryText.TryParseCode(category, out _))
            .WithMessage("Loại sản phẩm không hợp lệ.")
            .WithErrorCode("validation_error");

        RuleFor(x => x.Description)
            .Must(desc => string.IsNullOrWhiteSpace(desc) || desc.Trim().Length <= CareProduct.DescriptionMaxLength)
            .WithMessage($"Mô tả không được vượt quá {CareProduct.DescriptionMaxLength} ký tự.")
            .WithErrorCode("validation_error");
    }
}

public sealed class UpdateCareProductRequestValidator : AbstractValidator<UpdateCareProductRequest>
{
    public UpdateCareProductRequestValidator()
    {
        RuleFor(x => x.Name)
            .Must(name => !string.IsNullOrWhiteSpace(name))
            .WithMessage("Vui lòng nhập tên sản phẩm.")
            .WithErrorCode("validation_error")
            .Must(name => (name?.Trim().Length ?? 0) <= CareProduct.NameMaxLength)
            .WithMessage($"Tên sản phẩm không được vượt quá {CareProduct.NameMaxLength} ký tự.")
            .WithErrorCode("validation_error");

        RuleFor(x => x.Brand)
            .Must(brand => string.IsNullOrWhiteSpace(brand) || brand.Trim().Length <= CareProduct.BrandMaxLength)
            .WithMessage($"Thương hiệu không được vượt quá {CareProduct.BrandMaxLength} ký tự.")
            .WithErrorCode("validation_error");

        RuleFor(x => x.Category)
            .Must(category => CareProductCategoryText.TryParseCode(category, out _))
            .WithMessage("Loại sản phẩm không hợp lệ.")
            .WithErrorCode("validation_error");

        RuleFor(x => x.Description)
            .Must(desc => string.IsNullOrWhiteSpace(desc) || desc.Trim().Length <= CareProduct.DescriptionMaxLength)
            .WithMessage($"Mô tả không được vượt quá {CareProduct.DescriptionMaxLength} ký tự.")
            .WithErrorCode("validation_error");
    }
}
