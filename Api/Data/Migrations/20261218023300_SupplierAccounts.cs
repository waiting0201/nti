using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace Nti.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class SupplierAccounts : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // 供應商專區改登入制（docs/08 §4.10.1，2026-12-18）。
            // 既有的下載檔是 mockup 示意、檔案在公開可取的 media 容器：直接清掉，
            // 不讓它們在新欄位 SupplierAccountId = NULL 下變成「全部共用」而被每家看到。
            // media 裡的實體檔案沒人引用了，由夜間孤兒檔清除收尾。
            migrationBuilder.Sql("DELETE FROM SupplierDownloadI18n; DELETE FROM SupplierDownload;");

            migrationBuilder.DropCheckConstraint(
                name: "CK_SiteSetting_Group",
                table: "SiteSetting");

            migrationBuilder.AddColumn<int>(
                name: "SupplierAccountId",
                table: "SupplierDownload",
                type: "int",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "SupplierAccount",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    Username = table.Column<string>(type: "nvarchar(80)", maxLength: 80, nullable: false),
                    PasswordHash = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                    CompanyName = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                    ContactName = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: true),
                    Email = table.Column<string>(type: "nvarchar(160)", maxLength: 160, nullable: true),
                    Note = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true),
                    IsActive = table.Column<bool>(type: "bit", nullable: false, defaultValue: true)
                        .Annotation("Relational:DefaultConstraintName", "DF_SupplierAccount_IsActive"),
                    LastLoginAt = table.Column<DateTime>(type: "datetime2(0)", nullable: true),
                    TokenVersion = table.Column<int>(type: "int", nullable: false, defaultValue: 0)
                        .Annotation("Relational:DefaultConstraintName", "DF_SupplierAccount_TokenVersion"),
                    CreatedAt = table.Column<DateTime>(type: "datetime2(0)", nullable: false, defaultValueSql: "SYSUTCDATETIME()")
                        .Annotation("Relational:DefaultConstraintName", "DF_SupplierAccount_CreatedAt"),
                    CreatedBy = table.Column<int>(type: "int", nullable: true),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2(0)", nullable: true),
                    UpdatedBy = table.Column<int>(type: "int", nullable: true),
                    IsDeleted = table.Column<bool>(type: "bit", nullable: false, defaultValue: false)
                        .Annotation("Relational:DefaultConstraintName", "DF_SupplierAccount_IsDeleted")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SupplierAccount", x => x.Id);
                    table.UniqueConstraint("UQ_SupplierAccount_Username", x => x.Username);
                });

            migrationBuilder.CreateTable(
                name: "SupplierDownloadLog",
                columns: table => new
                {
                    Id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    SupplierDownloadId = table.Column<int>(type: "int", nullable: false),
                    SupplierAccountId = table.Column<int>(type: "int", nullable: false),
                    DownloadedAt = table.Column<DateTime>(type: "datetime2(0)", nullable: false, defaultValueSql: "SYSUTCDATETIME()")
                        .Annotation("Relational:DefaultConstraintName", "DF_SupplierDownloadLog_DownloadedAt"),
                    Ip = table.Column<string>(type: "varchar(45)", unicode: false, maxLength: 45, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SupplierDownloadLog", x => x.Id);
                    table.ForeignKey(
                        name: "FK_SupplierDownloadLog_Account",
                        column: x => x.SupplierAccountId,
                        principalTable: "SupplierAccount",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_SupplierDownloadLog_Download",
                        column: x => x.SupplierDownloadId,
                        principalTable: "SupplierDownload",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.InsertData(
                table: "RolePermission",
                columns: new[] { "PermissionCode", "RoleId" },
                values: new object[,]
                {
                    { "supplier-account.delete", 1 },
                    { "supplier-account.edit", 1 },
                    { "supplier-account.view", 1 }
                });

            migrationBuilder.InsertData(
                table: "SiteSetting",
                columns: new[] { "SettingKey", "GroupName", "IsLocalized", "SortOrder", "UpdatedAt", "UpdatedBy", "ValueEn", "ValueType", "ValueZh" },
                values: new object[] { "supplier.enabled", "Supplier", false, 10, null, null, null, "bool", null });

            migrationBuilder.CreateIndex(
                name: "IX_SupplierDownload_Account",
                table: "SupplierDownload",
                column: "SupplierAccountId");

            migrationBuilder.AddCheckConstraint(
                name: "CK_SiteSetting_Group",
                table: "SiteSetting",
                sql: "[GroupName] IN ('Company','Social','Home','Mail','Supplier')");

            migrationBuilder.CreateIndex(
                name: "IX_SupplierDownloadLog_Account",
                table: "SupplierDownloadLog",
                columns: new[] { "SupplierAccountId", "DownloadedAt" });

            migrationBuilder.CreateIndex(
                name: "IX_SupplierDownloadLog_Download",
                table: "SupplierDownloadLog",
                columns: new[] { "SupplierDownloadId", "DownloadedAt" });

            migrationBuilder.AddForeignKey(
                name: "FK_SupplierDownload_SupplierAccount",
                table: "SupplierDownload",
                column: "SupplierAccountId",
                principalTable: "SupplierAccount",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_SupplierDownload_SupplierAccount",
                table: "SupplierDownload");

            migrationBuilder.DropTable(
                name: "SupplierDownloadLog");

            migrationBuilder.DropTable(
                name: "SupplierAccount");

            migrationBuilder.DropIndex(
                name: "IX_SupplierDownload_Account",
                table: "SupplierDownload");

            migrationBuilder.DropCheckConstraint(
                name: "CK_SiteSetting_Group",
                table: "SiteSetting");

            migrationBuilder.DeleteData(
                table: "RolePermission",
                keyColumns: new[] { "PermissionCode", "RoleId" },
                keyValues: new object[] { "supplier-account.delete", 1 });

            migrationBuilder.DeleteData(
                table: "RolePermission",
                keyColumns: new[] { "PermissionCode", "RoleId" },
                keyValues: new object[] { "supplier-account.edit", 1 });

            migrationBuilder.DeleteData(
                table: "RolePermission",
                keyColumns: new[] { "PermissionCode", "RoleId" },
                keyValues: new object[] { "supplier-account.view", 1 });

            migrationBuilder.DeleteData(
                table: "SiteSetting",
                keyColumn: "SettingKey",
                keyValue: "supplier.enabled");

            migrationBuilder.DropColumn(
                name: "SupplierAccountId",
                table: "SupplierDownload");

            migrationBuilder.AddCheckConstraint(
                name: "CK_SiteSetting_Group",
                table: "SiteSetting",
                sql: "[GroupName] IN ('Company','Social','Home','Mail')");
        }
    }
}
