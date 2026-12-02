using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace NhuNguyetSpa.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddCounterBookingPayment : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ix_payments_order_id",
                table: "payments");

            migrationBuilder.DropIndex(
                name: "ix_orders_pending_payment_due",
                table: "orders");

            migrationBuilder.DropCheckConstraint(
                name: "ck_orders_payment_due_after_created",
                table: "orders");

            migrationBuilder.AlterColumn<DateTime>(
                name: "expires_at_utc",
                table: "payments",
                type: "timestamp with time zone",
                nullable: true,
                oldClrType: typeof(DateTime),
                oldType: "timestamp with time zone");

            migrationBuilder.AddColumn<Guid>(
                name: "collected_by_user_id",
                table: "payments",
                type: "uuid",
                nullable: true);

            migrationBuilder.AlterColumn<DateTime>(
                name: "payment_due_at_utc",
                table: "orders",
                type: "timestamp with time zone",
                nullable: true,
                oldClrType: typeof(DateTime),
                oldType: "timestamp with time zone");

            migrationBuilder.AddColumn<string>(
                name: "payment_method",
                table: "orders",
                type: "character varying(30)",
                maxLength: 30,
                nullable: false,
                defaultValue: "vnpay"); // Existing orders were all placed online via VNPay (BR-BKC-01).

            migrationBuilder.CreateIndex(
                name: "ix_payments_collected_by_user_id",
                table: "payments",
                column: "collected_by_user_id");

            migrationBuilder.CreateIndex(
                name: "ux_payments_order_id_cash_succeeded",
                table: "payments",
                column: "order_id",
                unique: true,
                filter: "provider = 'cash' AND status = 'succeeded'");

            migrationBuilder.AddCheckConstraint(
                name: "ck_payments_cash_collection",
                table: "payments",
                sql: "(provider <> 'cash' AND expires_at_utc IS NOT NULL AND collected_by_user_id IS NULL) OR (provider = 'cash' AND status = 'succeeded' AND collected_by_user_id IS NOT NULL AND paid_at_utc IS NOT NULL AND amount > 0 AND expires_at_utc IS NULL)");

            migrationBuilder.CreateIndex(
                name: "ix_orders_pending_payment_due",
                table: "orders",
                column: "payment_due_at_utc",
                filter: "status = 'pending_payment' AND payment_due_at_utc IS NOT NULL");

            migrationBuilder.AddCheckConstraint(
                name: "ck_orders_payment_due_after_created",
                table: "orders",
                sql: "(payment_method = 'vnpay' AND payment_due_at_utc IS NOT NULL AND payment_due_at_utc > created_at_utc) OR (payment_method = 'pay_at_spa' AND payment_due_at_utc IS NULL)");

            migrationBuilder.AddCheckConstraint(
                name: "ck_orders_payment_method",
                table: "orders",
                sql: "payment_method IN ('vnpay', 'pay_at_spa')");

            migrationBuilder.AddForeignKey(
                name: "fk_payments_users_collected_by_user_id",
                table: "payments",
                column: "collected_by_user_id",
                principalTable: "users",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "fk_payments_users_collected_by_user_id",
                table: "payments");

            migrationBuilder.DropIndex(
                name: "ix_payments_collected_by_user_id",
                table: "payments");

            migrationBuilder.DropIndex(
                name: "ux_payments_order_id_cash_succeeded",
                table: "payments");

            migrationBuilder.DropCheckConstraint(
                name: "ck_payments_cash_collection",
                table: "payments");

            migrationBuilder.DropIndex(
                name: "ix_orders_pending_payment_due",
                table: "orders");

            migrationBuilder.DropCheckConstraint(
                name: "ck_orders_payment_due_after_created",
                table: "orders");

            migrationBuilder.DropCheckConstraint(
                name: "ck_orders_payment_method",
                table: "orders");

            migrationBuilder.DropColumn(
                name: "collected_by_user_id",
                table: "payments");

            migrationBuilder.DropColumn(
                name: "payment_method",
                table: "orders");

            migrationBuilder.AlterColumn<DateTime>(
                name: "expires_at_utc",
                table: "payments",
                type: "timestamp with time zone",
                nullable: false,
                defaultValue: new DateTime(1, 1, 1, 0, 0, 0, 0, DateTimeKind.Unspecified),
                oldClrType: typeof(DateTime),
                oldType: "timestamp with time zone",
                oldNullable: true);

            migrationBuilder.AlterColumn<DateTime>(
                name: "payment_due_at_utc",
                table: "orders",
                type: "timestamp with time zone",
                nullable: false,
                defaultValue: new DateTime(1, 1, 1, 0, 0, 0, 0, DateTimeKind.Unspecified),
                oldClrType: typeof(DateTime),
                oldType: "timestamp with time zone",
                oldNullable: true);

            migrationBuilder.CreateIndex(
                name: "ix_payments_order_id",
                table: "payments",
                column: "order_id");

            migrationBuilder.CreateIndex(
                name: "ix_orders_pending_payment_due",
                table: "orders",
                column: "payment_due_at_utc",
                filter: "status = 'pending_payment'");

            migrationBuilder.AddCheckConstraint(
                name: "ck_orders_payment_due_after_created",
                table: "orders",
                sql: "payment_due_at_utc > created_at_utc");
        }
    }
}
