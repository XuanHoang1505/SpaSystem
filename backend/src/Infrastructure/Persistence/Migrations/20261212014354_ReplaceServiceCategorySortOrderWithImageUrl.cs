using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace NhuNguyetSpa.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class ReplaceServiceCategorySortOrderWithImageUrl : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_service_categories_sort_order",
                table: "service_categories");

            migrationBuilder.DropColumn(
                name: "sort_order",
                table: "service_categories");

            migrationBuilder.AddColumn<string>(
                name: "image_url",
                table: "service_categories",
                type: "character varying(500)",
                maxLength: 500,
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "image_url",
                table: "service_categories");

            migrationBuilder.AddColumn<int>(
                name: "sort_order",
                table: "service_categories",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddCheckConstraint(
                name: "ck_service_categories_sort_order",
                table: "service_categories",
                sql: "sort_order BETWEEN 0 AND 999");
        }
    }
}
