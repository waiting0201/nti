using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Nti.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class Dec09FigmaFixes : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "CoverImagePath",
                table: "IndustryTrend",
                type: "nvarchar(260)",
                maxLength: 260,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Caption",
                table: "HomeBannerI18n",
                type: "nvarchar(120)",
                maxLength: 120,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Title",
                table: "HomeBannerI18n",
                type: "nvarchar(60)",
                maxLength: 60,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "LinkUrl",
                table: "CertificationListItemI18n",
                type: "nvarchar(300)",
                maxLength: 300,
                nullable: true);

            migrationBuilder.AddColumn<short>(
                name: "Year",
                table: "CertificationListItem",
                type: "smallint",
                nullable: true);

            migrationBuilder.AddCheckConstraint(
                name: "CK_CertificationListItem_Year",
                table: "CertificationListItem",
                sql: "[Year] IS NULL OR [Year] BETWEEN 1960 AND 2100");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "CK_CertificationListItem_Year",
                table: "CertificationListItem");

            migrationBuilder.DropColumn(
                name: "CoverImagePath",
                table: "IndustryTrend");

            migrationBuilder.DropColumn(
                name: "Caption",
                table: "HomeBannerI18n");

            migrationBuilder.DropColumn(
                name: "Title",
                table: "HomeBannerI18n");

            migrationBuilder.DropColumn(
                name: "LinkUrl",
                table: "CertificationListItemI18n");

            migrationBuilder.DropColumn(
                name: "Year",
                table: "CertificationListItem");
        }
    }
}
