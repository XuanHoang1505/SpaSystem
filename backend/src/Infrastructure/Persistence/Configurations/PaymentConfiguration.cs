using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using NhuNguyetSpa.Domain.Entities;

namespace NhuNguyetSpa.Infrastructure.Persistence.Configurations;

internal sealed class PaymentConfiguration : IEntityTypeConfiguration<Payment>
{
    public void Configure(EntityTypeBuilder<Payment> builder)
    {
        builder.ToTable("payments", table =>
        {
            table.HasCheckConstraint("ck_payments_amount_non_negative", "amount >= 0");
            table.HasCheckConstraint("ck_payments_status", "status IN ('pending', 'succeeded', 'failed', 'expired')");
            // BR-BKC-03, BR-BKC-04: cash collection records collector, paid time, positive amount, and no gateway expiry.
            table.HasCheckConstraint("ck_payments_cash_collection",
                "(provider <> 'cash' AND expires_at_utc IS NOT NULL AND collected_by_user_id IS NULL) OR " +
                "(provider = 'cash' AND status = 'succeeded' AND collected_by_user_id IS NOT NULL AND paid_at_utc IS NOT NULL AND amount > 0 AND expires_at_utc IS NULL)");
        });
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).ValueGeneratedNever();
        builder.Property(x => x.Provider).HasMaxLength(50);
        builder.Property(x => x.Amount).HasPrecision(12, 0);
        builder.Property(x => x.RequestCode).HasMaxLength(50);
        builder.Property(x => x.ProviderTransactionId).HasMaxLength(100);
        builder.Property(x => x.PaymentUrl).HasMaxLength(1000);
        builder.HasIndex(x => x.RequestCode).IsUnique().HasDatabaseName("ux_payments_request_code");
        builder.HasIndex(x => x.OrderId).IsUnique()
            .HasFilter("provider = 'cash' AND status = 'succeeded'")
            .HasDatabaseName("ux_payments_order_id_cash_succeeded");
        builder.HasIndex(x => x.PaidAtUtc);
        // BR-INS-05: the installment an attempt pays; null for an order paid in full.
        builder.HasOne(x => x.Installment).WithMany().HasForeignKey(x => x.InstallmentId).OnDelete(DeleteBehavior.Restrict);
        builder.HasOne(x => x.Order).WithMany(x => x.Payments).HasForeignKey(x => x.OrderId).OnDelete(DeleteBehavior.Restrict);
        builder.HasOne(x => x.CollectedByUser).WithMany().HasForeignKey(x => x.CollectedByUserId).OnDelete(DeleteBehavior.Restrict);
    }
}
