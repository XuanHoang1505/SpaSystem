using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using NhuNguyetSpa.Domain.Entities;

namespace NhuNguyetSpa.Infrastructure.Persistence.Configurations;

internal sealed class UserPushTokenConfiguration : IEntityTypeConfiguration<UserPushToken>
{
    public const string UniqueTokenIndex = "ux_user_push_tokens_token";

    public void Configure(EntityTypeBuilder<UserPushToken> builder)
    {
        builder.ToTable("user_push_tokens", table =>
        {
            table.HasCheckConstraint("ck_user_push_tokens_platform", "platform IN ('android', 'ios')");
        });

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).ValueGeneratedNever();
        builder.Property(x => x.Token).HasMaxLength(UserPushToken.TokenMaxLength).IsRequired();
        builder.Property(x => x.DeviceName).HasMaxLength(UserPushToken.DeviceNameMaxLength);
        builder.Property(x => x.IsActive).HasDefaultValue(true);

        builder.HasOne(x => x.User)
            .WithMany()
            .HasForeignKey(x => x.UserId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasIndex(x => x.Token)
            .IsUnique()
            .HasDatabaseName(UniqueTokenIndex);

        builder.HasIndex(x => x.UserId)
            .HasFilter("is_active = true")
            .HasDatabaseName("ix_user_push_tokens_user_id_active");
    }
}
