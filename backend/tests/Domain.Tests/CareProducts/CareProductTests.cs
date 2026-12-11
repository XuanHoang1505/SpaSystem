using FluentAssertions;
using NhuNguyetSpa.Domain.Entities;
using NhuNguyetSpa.Domain.Enums;
using Xunit;

namespace NhuNguyetSpa.Domain.Tests.CareProducts;

public sealed class CareProductTests
{
    [Fact]
    public void Create_TrimsAndNormalizesOptionalFields()
    {
        var product = CareProduct.Create(
            "  Sữa rửa mặt dịu nhẹ  ",
            "  La Roche-Posay  ",
            CareProductCategory.Cleanser,
            "   ");

        product.Name.Should().Be("Sữa rửa mặt dịu nhẹ");
        product.Brand.Should().Be("La Roche-Posay");
        product.Category.Should().Be(CareProductCategory.Cleanser);
        product.Description.Should().BeNull();
        product.ImageUrl.Should().BeNull();
        product.IsActive.Should().BeTrue();
    }

    [Fact]
    public void Create_WithInvalidName_Throws()
    {
        var emptyAct = () => CareProduct.Create("   ", null, CareProductCategory.Serum, null);
        var tooLongAct = () => CareProduct.Create(new string('a', CareProduct.NameMaxLength + 1), null, CareProductCategory.Serum, null);

        emptyAct.Should().Throw<ArgumentException>();
        tooLongAct.Should().Throw<ArgumentException>();
    }

    [Fact]
    public void SetImageAndRemoveImage_UpdatesImageUrl()
    {
        var product = CareProduct.Create("Serum B5", "Skinceuticals", CareProductCategory.Serum, "Cấp ẩm");
        product.SetImage("  https://res.cloudinary.com/demo/care-products/1.jpg  ");
        product.ImageUrl.Should().Be("https://res.cloudinary.com/demo/care-products/1.jpg");

        product.RemoveImage();
        product.ImageUrl.Should().BeNull();
    }

    [Fact]
    public void AppointmentProduct_Create_ValidatesAndNormalizes()
    {
        var appointmentId = Guid.NewGuid();
        var productId = Guid.NewGuid();

        var item = AppointmentProduct.Create(appointmentId, productId, "  Mặt nạ trà xanh ", " Innisfree ", "  Vùng chữ T  ", 1);

        item.AppointmentId.Should().Be(appointmentId);
        item.CareProductId.Should().Be(productId);
        item.ProductName.Should().Be("Mặt nạ trà xanh");
        item.Brand.Should().Be("Innisfree");
        item.Note.Should().Be("Vùng chữ T");
        item.SortOrder.Should().Be(1);

        var invalidSortOrder = () => AppointmentProduct.Create(appointmentId, productId, "Mặt nạ", null, null, 0);
        invalidSortOrder.Should().Throw<ArgumentOutOfRangeException>();
    }
}
