using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using NhuNguyetSpa.Domain.Entities;

namespace NhuNguyetSpa.Infrastructure.Persistence.Configurations;

internal sealed class AppointmentProductConfiguration : IEntityTypeConfiguration<AppointmentProduct>
{
    public const string UniqueAppointmentProduct = "ux_appointment_products_appointment_product";
    public const string CareProductIndex = "ix_appointment_products_care_product_id";

    public void Configure(EntityTypeBuilder<AppointmentProduct> builder)
    {
        builder.ToTable("appointment_products", table =>
            table.HasCheckConstraint("ck_appointment_products_sort_order", "sort_order >= 1"));

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).ValueGeneratedNever();
        builder.Property(x => x.ProductName).HasMaxLength(CareProduct.NameMaxLength).IsRequired();
        builder.Property(x => x.Brand).HasMaxLength(CareProduct.BrandMaxLength);
        builder.Property(x => x.Note).HasMaxLength(AppointmentProduct.NoteMaxLength);

        builder.HasIndex(x => new { x.AppointmentId, x.CareProductId })
            .IsUnique()
            .HasDatabaseName(UniqueAppointmentProduct);

        builder.HasIndex(x => x.CareProductId)
            .HasDatabaseName(CareProductIndex);

        builder.HasOne(x => x.Appointment)
            .WithMany()
            .HasForeignKey(x => x.AppointmentId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(x => x.CareProduct)
            .WithMany()
            .HasForeignKey(x => x.CareProductId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
