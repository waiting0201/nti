using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Nti.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class AdminTokenVersionLoginFailure : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "TokenVersion",
                table: "AdminUser",
                type: "int",
                nullable: false,
                defaultValue: 0)
                .Annotation("Relational:DefaultConstraintName", "DF_AdminUser_TokenVersion");

            migrationBuilder.CreateTable(
                name: "AdminLoginFailure",
                columns: table => new
                {
                    Id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    Kind = table.Column<string>(type: "varchar(20)", unicode: false, maxLength: 20, nullable: false),
                    SourceIp = table.Column<string>(type: "varchar(45)", unicode: false, maxLength: 45, nullable: true),
                    Username = table.Column<string>(type: "nvarchar(80)", maxLength: 80, nullable: false),
                    AttemptedAt = table.Column<DateTime>(type: "datetime2(0)", nullable: false, defaultValueSql: "SYSUTCDATETIME()")
                        .Annotation("Relational:DefaultConstraintName", "DF_AdminLoginFailure_AttemptedAt")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AdminLoginFailure", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_AdminLoginFailure_Ip",
                table: "AdminLoginFailure",
                columns: new[] { "Kind", "SourceIp", "AttemptedAt" });

            migrationBuilder.CreateIndex(
                name: "IX_AdminLoginFailure_User",
                table: "AdminLoginFailure",
                columns: new[] { "Kind", "Username", "AttemptedAt" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "AdminLoginFailure");

            migrationBuilder.DropColumn(
                name: "TokenVersion",
                table: "AdminUser")
                .Annotation("Relational:DefaultConstraintName", "DF_AdminUser_TokenVersion");
        }
    }
}
