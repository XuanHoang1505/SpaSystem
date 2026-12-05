using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using NhuNguyetSpa.Domain.Entities;

namespace NhuNguyetSpa.Infrastructure.Persistence.Configurations;

internal sealed class CareProductConfiguration : IEntityTypeConfiguration<CareProduct>
{
    /// <summary>
    /// Unique on <c>lower(public.f_unaccent(name))</c> (BR-CPR-02). Created with SQL in the migration because EF Core
    /// cannot express functional indexes; kept here for <c>UnitOfWork</c> to translate violations to 409.
    /// </summary>
    public const string UniqueName = "ux_care_products_name_unaccent";

    public void Configure(EntityTypeBuilder<CareProduct> builder)
    {
        builder.ToTable("care_products", table =>
            table.HasCheckConstraint(
                "ck_care_products_category",
                "category IN ('cleanser', 'toner', 'exfoliant', 'serum', 'mask', 'moisturizer', 'sunscreen', 'massage_oil', 'hair_care', 'body_care', 'other')"));

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).ValueGeneratedNever();
        builder.Property(x => x.Name).HasMaxLength(CareProduct.NameMaxLength).IsRequired();
        builder.Property(x => x.Brand).HasMaxLength(CareProduct.BrandMaxLength);
        builder.Property(x => x.Description).HasMaxLength(CareProduct.DescriptionMaxLength);
        builder.Property(x => x.ImageUrl).HasMaxLength(CareProduct.ImageUrlMaxLength);
        builder.Property(x => x.IsActive).HasDefaultValue(true);
    }
}
