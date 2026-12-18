using Microsoft.AspNetCore.Http;
using System.Security.Claims;

namespace Nti.Api.Services;

/// <summary>JWT 自簽（docs/10 §7）。兩套身分：後台管理員（nti-admin）與供應商（nti-supplier，2026-12-18）。</summary>
public interface IJwtService
{
    /// <summary>後台管理員 access token（audience = nti-admin）。</summary>
    string GenerateAdminToken(
        int                 adminUserId,
        int                 tokenVersion,
        string              name,
        string              username,
        string?             email,
        IEnumerable<string> roleCodes,
        IEnumerable<string> permissionCodes,
        bool                isSuperAdmin = false);

    /// <summary>供應商專區 access token（audience = nti-supplier，2026-12-18）。</summary>
    string GenerateSupplierToken(int supplierAccountId, int tokenVersion, string companyName, string username);

    /// <summary>供應商 token 的有效分鐘數（前台 cookie 的 Max-Age 跟著它）。</summary>
    int SupplierExpiryMinutes { get; }

    /// <summary>不透明 refresh token（存 DB，rotation 見 docs/10 §7.3）。</summary>
    string GenerateRefreshToken();

    /// <summary>驗證 token；失敗一律回 null，不讓例外冒出。</summary>
    ClaimsPrincipal? ValidateToken(string token, string audience);

    /// <summary>從 Authorization: Bearer 取 token 並驗證。</summary>
    ClaimsPrincipal? ValidateRequest(HttpRequest req, string audience);
}
