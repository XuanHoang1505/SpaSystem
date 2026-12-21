using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Metadata;
using Microsoft.EntityFrameworkCore.Migrations;
using NhuNguyetSpa.Domain.Entities;
using NhuNguyetSpa.Domain.Enums;
using NhuNguyetSpa.Infrastructure;
using NhuNguyetSpa.Infrastructure.Persistence;
using NhuNguyetSpa.Infrastructure.Persistence.Conversions;
using NhuNguyetSpa.IntegrationTests.Infrastructure;
using Npgsql;
using Xunit;

namespace NhuNguyetSpa.IntegrationTests;

/// <summary>
/// Guards that the EF Core model matches docs/domain/data-model.md. Builds the model only; no database is needed.
/// Expected tables, columns and enum values are generated from docs/spec-source/data_db.py.
/// </summary>
public sealed class PersistenceModelTests
{
    private static readonly Dictionary<string, string> ExpectedColumns = new()
    {
        ["users"] = "id,full_name,email,phone_number,password_hash,role,avatar_url,status,date_of_birth,gender,created_at_utc,updated_at_utc,created_by,updated_by",
        ["owner_profiles"] = "id,note",
        ["customers"] = "id,note",
        ["staff_members"] = "id,hire_date,specialty,resignation_date",
        ["service_categories"] = "id,name,description,image_url,is_active,created_at_utc,updated_at_utc,created_by,updated_by",
        ["spa_services"] = "id,name,category_id,short_description,description,duration_minutes,price,image_url,status,created_at_utc,updated_at_utc,created_by,updated_by",
        ["service_steps"] = "id,spa_service_id,sort_order,title,description,duration_minutes",
        ["service_packages"] = "id,name,short_description,description,price,validity_days,status,sale_start_date,sale_end_date,image_url,created_at_utc,updated_at_utc,created_by,updated_by",
        ["service_package_items"] = "id,spa_service_id,service_package_id,session_count,min_days_between_sessions,sort_order,note",
        ["staff_skills"] = "staff_member_id,spa_service_id",
        ["staff_certifications"] = "id,staff_member_id,name,issuer,credential_number,issued_on,expires_on,is_public,note,image_url,verification_status,rejection_reason,reviewed_at_utc,reviewed_by_user_id,created_at_utc,updated_at_utc,created_by,updated_by",
        ["work_schedules"] = "id,staff_member_id,date,start_time,end_time,status",
        ["promotions"] = "id,code,description,discount_type,discount_value,min_order_amount,max_discount_amount,starts_at_utc,ends_at_utc,per_customer_limit,usage_limit,status",
        ["carts"] = "id,customer_id,created_at_utc,updated_at_utc,created_by,updated_by",
        ["cart_items"] = "id,cart_id,spa_service_id,service_package_id,unit_price,added_at_utc",
        ["orders"] = "id,code,customer_id,subtotal,discount_total,grand_total,status,payment_plan,payment_method,note,payment_due_at_utc,idempotency_key,cancelled_at_utc,cancellation_reason,created_at_utc,updated_at_utc,created_by,updated_by",
        ["order_items"] = "id,order_id,spa_service_id,service_package_id,product_name,unit_price,discount_amount,line_total,note",
        ["payments"] = "id,order_id,installment_id,provider,amount,status,request_code,provider_transaction_id,payment_url,expires_at_utc,paid_at_utc,collected_by_user_id,created_at_utc,updated_at_utc,created_by,updated_by",
        ["order_installments"] = "id,order_id,sequence_number,first_session_number,last_session_number,amount,status,paid_at_utc",
        ["promotion_redemptions"] = "id,order_id,promotion_id,promotion_code,discount_amount,redeemed_at_utc",
        ["service_entitlements"] = "id,customer_id,order_item_id,expires_at_utc,status",
        ["customer_packages"] = "id,customer_id,order_item_id,package_name,purchased_at_utc,activated_at_utc,expires_at_utc,total_sessions,used_sessions,status",
        ["treatment_plans"] = "id,customer_package_id,primary_staff_member_id,start_date,expected_end_date,actual_end_date,goal,status,status_reason,note",
        ["treatment_sessions"] = "id,treatment_plan_id,spa_service_id,sequence_number,service_name,duration_minutes,status,note,completed_at_utc",
        ["appointments"] = "id,customer_id,staff_member_id,service_entitlement_id,treatment_session_id,order_item_id,hold_expires_at_utc,date,start_time,end_time,status,cancelled_at_utc,cancellation_reason,note,created_at_utc",
        ["skin_profiles"] = "id,customer_id,assessed_by_staff_member_id,appointment_id,assessed_at_utc,skin_type,main_concerns,current_products,care_goals,recommended_treatment,note,created_at_utc,updated_at_utc,created_by,updated_by",
        ["customer_allergies"] = "id,customer_id,allergen,severity,note,recorded_at_utc",
        ["care_products"] = "id,name,brand,category,description,image_url,is_active,created_at_utc,updated_at_utc,created_by,updated_by",
        ["appointment_products"] = "id,appointment_id,care_product_id,product_name,brand,note,sort_order,created_at_utc,updated_at_utc,created_by,updated_by",
        ["reviews"] = "id,customer_id,spa_service_id,service_package_id,comment,owner_reply,replied_at_utc,rating,image_url,status,created_at_utc,updated_at_utc,created_by,updated_by",
        ["ai_chat_messages"] = "id,customer_id,question,answer,created_at_utc",
        ["notifications"] = "id,user_id,title,body,type,reference_type,reference_id,dedup_key,read_at_utc,created_at_utc",
        ["user_push_tokens"] = "id,user_id,token,platform,device_name,is_active,last_seen_at_utc,created_at_utc,updated_at_utc",
        ["otp_codes"] = "id,email,purpose,code_hash,pending_registration,failed_attempts,expires_at_utc,used_at_utc,created_at_utc",
        ["refresh_tokens"] = "id,user_id,token_hash,expires_at_utc,revoked_at_utc,created_at_utc",
        ["user_external_logins"] = "id,user_id,provider,provider_key,email,created_at_utc",
        ["spa_profiles"] = "id,name,introduction,address,phone_number,opening_hours,policies",
    };

    public static TheoryData<string, string, string> EnumColumns => new()
    {
        { "users", "role", "customer,staff,owner" },
        { "users", "status", "active,locked,inactive" },
        { "users", "gender", "male,female,other" },
        { "spa_services", "status", "on_sale,discontinued" },
        { "service_packages", "status", "on_sale,discontinued" },
        { "work_schedules", "status", "active,cancelled" },
        { "promotions", "discount_type", "percentage,fixed_amount" },
        { "promotions", "status", "active,stopped" },
        { "orders", "status", "pending_payment,partially_paid,paid,cancelled,expired" },
        { "orders", "payment_plan", "full,installment" },
        { "orders", "payment_method", "vnpay,pay_at_spa" },
        { "order_installments", "status", "pending,paid,cancelled" },
        { "payments", "status", "pending,succeeded,failed,expired" },
        { "service_entitlements", "status", "available,booked,used,expired" },
        { "customer_packages", "status", "active,completed,expired,cancelled" },
        { "treatment_plans", "status", "not_started,in_progress,completed,paused,cancelled" },
        { "treatment_sessions", "status", "not_booked,booked,completed,skipped" },
        { "appointments", "status", "held,pending_confirmation,confirmed,completed,cancelled,no_show,hold_expired" },
        { "skin_profiles", "skin_type", "normal,dry,oily,combination,sensitive" },
        { "customer_allergies", "severity", "mild,moderate,severe" },
        { "reviews", "status", "visible,hidden" },
        { "notifications", "type", "appointment,payment,treatment,promotion,system" },
        { "user_push_tokens", "platform", "android,ios" },
        { "otp_codes", "purpose", "registration,password_reset" },
        { "user_external_logins", "provider", "google" },
        { "care_products", "category", "cleanser,toner,exfoliant,serum,mask,moisturizer,sunscreen,massage_oil,hair_care,body_care,other" },
    };

    [Fact]
    public void TablesAndColumnsMatchDataModelDocument()
    {
        using var context = CreateContext();
        var actual = Model(context).GetEntityTypes().ToDictionary(
            entity => entity.GetTableName()!,
            entity => Columns(entity).Select(pair => pair.Column).Order().ToArray());

        actual.Keys.Should().BeEquivalentTo(ExpectedColumns.Keys);
        foreach (var (table, columns) in ExpectedColumns)
            actual[table].Should().BeEquivalentTo(columns.Split(','), $"columns of {table} must match docs/domain/data-model.md");
    }

    [Theory]
    [MemberData(nameof(EnumColumns))]
    public void EnumColumnsAreSnakeCaseTextWithCheckConstraint(string table, string column, string values)
    {
        using var context = CreateContext();
        var entity = EntityFor(context, table);
        var property = Columns(entity).Single(pair => pair.Column == column).Property;

        // The design-time model only records the converter type; the runtime model carries the resolved mapping.
        var mapping = context.Model.FindEntityType(entity.Name)!.FindProperty(property.Name)!.GetTypeMapping();
        mapping.Converter.Should().NotBeNull();
        mapping.Converter!.GetType().GetGenericTypeDefinition().Should().Be(typeof(SnakeCaseEnumConverter<>));
        mapping.Converter.ProviderClrType.Should().Be<string>();
        property.GetColumnType().Should().Be($"character varying({AppDbContext.EnumMaxLength})");
        var check = entity.GetCheckConstraints().Single(constraint => constraint.Name == $"ck_{table}_{column}");
        foreach (var value in values.Split(','))
            check.Sql.Should().Contain($"'{value}'");
    }

    [Fact]
    public void EnumConverterRoundTripsSnakeCaseValues()
    {
        SnakeCaseEnumConverter<AppointmentStatus>.ToProvider(AppointmentStatus.PendingConfirmation).Should().Be("pending_confirmation");
        SnakeCaseEnumConverter<OrderStatus>.FromProvider("pending_payment").Should().Be(OrderStatus.PendingPayment);
        foreach (var status in Enum.GetValues<AppointmentStatus>())
            SnakeCaseEnumConverter<AppointmentStatus>.FromProvider(SnakeCaseEnumConverter<AppointmentStatus>.ToProvider(status)).Should().Be(status);
        FluentActions.Invoking(() => SnakeCaseEnumConverter<OrderStatus>.FromProvider("PendingPayment")).Should().Throw<InvalidOperationException>();
    }

    [Theory]
    [InlineData("users", "email", "citext")]
    [InlineData("orders", "grand_total", "numeric(12,0)")]
    [InlineData("promotions", "discount_value", "numeric(12,2)")]
    [InlineData("appointments", "date", "date")]
    [InlineData("appointments", "start_time", "time without time zone")]
    [InlineData("appointments", "hold_expires_at_utc", "timestamp with time zone")]
    [InlineData("otp_codes", "pending_registration", "jsonb")]
    [InlineData("users", "full_name", "character varying(100)")]
    public void ColumnTypesFollowDatabaseConventions(string table, string column, string storeType)
    {
        using var context = CreateContext();
        Columns(EntityFor(context, table)).Single(pair => pair.Column == column).Property.GetColumnType().Should().Be(storeType);
    }

    [Fact]
    public void ForeignKeysRestrictDeletesExceptCartItems()
    {
        using var context = CreateContext();
        foreach (var foreignKey in Model(context).GetEntityTypes().SelectMany(entity => entity.GetForeignKeys()))
        {
            var table = foreignKey.DeclaringEntityType.GetTableName();
            var principal = foreignKey.PrincipalEntityType.GetTableName();
            var expected = (table == "cart_items" && principal == "carts") ||
                           (table == "appointment_products" && principal == "appointments")
                ? DeleteBehavior.Cascade
                : DeleteBehavior.Restrict;
            foreignKey.DeleteBehavior.Should().Be(expected, $"{table} → {principal}");
        }
    }

    [Fact]
    public void ModelHasNoChangesMissingFromMigrations()
    {
        using var context = CreateContext();
        context.Database.GetMigrations().Should().NotBeEmpty();
        context.Database.HasPendingModelChanges().Should().BeFalse("run dotnet ef migrations add after changing entities or configurations");
    }

    private static AppDbContext CreateContext()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>();
        DependencyInjection.ConfigureDbContext(options, "Host=localhost;Database=model_only");
        return new AppDbContext(options.Options);
    }

    private static IModel Model(AppDbContext context) => context.GetService<IDesignTimeModel>().Model;

    private static IEntityType EntityFor(AppDbContext context, string table) =>
        Model(context).GetEntityTypes().Single(entity => entity.GetTableName() == table);

    private static IEnumerable<(string Column, IProperty Property)> Columns(IEntityType entity)
    {
        var store = StoreObjectIdentifier.Table(entity.GetTableName()!, entity.GetSchema());
        return entity.GetProperties().Select(property => (property.GetColumnName(store)!, property));
    }

    [Collection(PostgresCollection.Name)]
    public sealed class CounterPaymentMigration
    {
        private readonly PostgresFixture _postgres;

        public CounterPaymentMigration(PostgresFixture postgres) => _postgres = postgres;

        [Fact]
        public async Task MigratesLegacyOrdersToVnpayAndBlocksDuplicateCashPayments()
        {
            var dbName = $"counter_mig_{Guid.NewGuid():N}";
            await ExecuteAdminSqlAsync($"CREATE DATABASE \"{dbName}\"");

            try
            {
                var createdAt = new DateTime(2026, 11, 25, 10, 0, 0, DateTimeKind.Utc);
                var dueAt = createdAt.AddMinutes(15);
                var customerId = Guid.NewGuid();
                var ownerId = Guid.NewGuid();
                var legacyOrderId = Guid.NewGuid();
                var legacyPaymentId = Guid.NewGuid();

                await using (var pre = _postgres.CreateContext(dbName))
                {
                    await pre.GetService<IMigrator>().MigrateAsync("20261121164816_AddOrderInstallments");
                    await pre.Database.ExecuteSqlInterpolatedAsync($"""
                        INSERT INTO users (id, full_name, email, phone_number, password_hash, role, status, created_at_utc)
                        VALUES ({customerId}, 'Khách cũ', 'legacy@test.local', '0901234567', 'hash', 'customer', 'active', {createdAt}),
                               ({ownerId}, 'Chủ spa', 'owner@test.local', '0907654321', 'hash', 'owner', 'active', {createdAt});
                        INSERT INTO customers (id) VALUES ({customerId});
                        INSERT INTO orders (id, code, customer_id, subtotal, discount_total, grand_total, status, payment_plan, payment_due_at_utc, created_at_utc)
                        VALUES ({legacyOrderId}, 'ORD-LEGACY-01', {customerId}, 650000, 0, 650000, 'pending_payment', 'full', {dueAt}, {createdAt});
                        INSERT INTO payments (id, order_id, provider, amount, status, request_code, expires_at_utc, created_at_utc)
                        VALUES ({legacyPaymentId}, {legacyOrderId}, 'vnpay', 650000, 'pending', 'ORD-LEGACY-01-1', {dueAt}, {createdAt});
                        """);
                }

                await using var post = _postgres.CreateContext(dbName);
                await post.Database.MigrateAsync();

                var legacyOrder = await post.Orders.AsNoTracking().SingleAsync(o => o.Id == legacyOrderId);
                legacyOrder.PaymentMethod.Should().Be(OrderPaymentMethod.Vnpay);
                legacyOrder.PaymentDueAtUtc.Should().Be(dueAt);
                legacyOrder.Status.Should().Be(OrderStatus.PendingPayment);

                var legacyPayment = await post.Payments.AsNoTracking().SingleAsync(p => p.Id == legacyPaymentId);
                legacyPayment.Provider.Should().Be("vnpay");
                legacyPayment.ExpiresAtUtc.Should().Be(dueAt);
                legacyPayment.Status.Should().Be(PaymentStatus.Pending);
                legacyPayment.CollectedByUserId.Should().BeNull();

                var counterOrder = new Order
                {
                    Code = "ORD-COUNTER-01",
                    CustomerId = customerId,
                    Subtotal = 650_000,
                    DiscountTotal = 0,
                    GrandTotal = 650_000,
                    Status = OrderStatus.PendingPayment,
                    PaymentPlan = PaymentPlan.Full,
                    PaymentMethod = OrderPaymentMethod.PayAtSpa,
                    PaymentDueAtUtc = null,
                    CreatedAtUtc = createdAt,
                };
                post.Orders.Add(counterOrder);
                post.Payments.Add(new Payment
                {
                    OrderId = counterOrder.Id,
                    Provider = "cash",
                    Amount = 650_000,
                    Status = PaymentStatus.Succeeded,
                    RequestCode = "ORD-COUNTER-01-1",
                    ExpiresAtUtc = null,
                    PaidAtUtc = createdAt.AddHours(1),
                    CollectedByUserId = ownerId,
                    CreatedAtUtc = createdAt.AddHours(1),
                });
                await post.SaveChangesAsync();

                post.Payments.Add(new Payment
                {
                    OrderId = counterOrder.Id,
                    Provider = "cash",
                    Amount = 650_000,
                    Status = PaymentStatus.Succeeded,
                    RequestCode = "ORD-COUNTER-01-2",
                    ExpiresAtUtc = null,
                    PaidAtUtc = createdAt.AddHours(1).AddMinutes(1),
                    CollectedByUserId = ownerId,
                    CreatedAtUtc = createdAt.AddHours(1).AddMinutes(1),
                });
                var act = () => post.SaveChangesAsync();
                var ex = await act.Should().ThrowAsync<DbUpdateException>();
                ex.Which.InnerException.Should().BeOfType<PostgresException>()
                    .Which.ConstraintName.Should().Be("ux_payments_order_id_cash_succeeded");
            }
            finally
            {
                await ExecuteAdminSqlAsync($"DROP DATABASE IF EXISTS \"{dbName}\" WITH (FORCE)");
            }
        }

        private async Task ExecuteAdminSqlAsync(string sql)
        {
            await using var conn = new NpgsqlConnection(_postgres.ConnectionString);
            await conn.OpenAsync();
            await using var cmd = new NpgsqlCommand(sql, conn);
            await cmd.ExecuteNonQueryAsync();
        }
    }
}
