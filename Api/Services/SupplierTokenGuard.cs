using Microsoft.EntityFrameworkCore;
using Nti.Api.Common;
using Nti.Api.Data;
using System.Globalization;
using System.Security.Claims;

namespace Nti.Api.Services;

/// <summary>
/// 供應商 token 的即時檢查（2026-12-18），與 <see cref="AdminTokenGuard"/> 同一個道理：
/// JWT 只驗得了簽章與效期，帳號被停用、重設密碼、或整個專區被關掉之後，
/// 舊 token 都不該再能用。每個供應商請求查一次——專區流量很小，不值得為它加快取。
/// </summary>
public sealed class SupplierTokenGuard(AppDbContext db)
{
    /// <summary>通過時回帳號 Id。</summary>
    public async Task<int> EnsureCurrentAsync(ClaimsPrincipal principal, CancellationToken ct = default)
    {
        var accountId = RequestContext.UserId(principal)
            ?? throw AppException.Unauthorized("請先登入供應商專區。");

        if (!int.TryParse(principal.FindFirst(AdminTokenGuard.VersionClaim)?.Value, NumberStyles.None, CultureInfo.InvariantCulture, out var version))
            throw AppException.Unauthorized("登入已失效，請重新登入。");

        if (!await IsAreaEnabledAsync(db, ct))
            throw AppException.Unauthorized("供應商專區目前未開放。");

        var account = await db.SupplierAccount.AsNoTracking()
            .Where(a => a.Id == accountId)
            .Select(a => new { a.IsActive, a.IsDeleted, a.TokenVersion })
            .FirstOrDefaultAsync(ct);

        if (account is null || account.IsDeleted || !account.IsActive || account.TokenVersion != version)
            throw AppException.Unauthorized("登入已失效，請重新登入。");

        return accountId;
    }

    /// <summary>專區開關（後台 21 網站設定）。值必須是 <c>"true"</c>：NULL 或其他值一律當關閉，預設安全。</summary>
    public static async Task<bool> IsAreaEnabledAsync(AppDbContext db, CancellationToken ct = default)
    {
        var value = await db.SiteSetting.AsNoTracking()
            .Where(s => s.SettingKey == SiteSettingKeys.SupplierEnabled)
            .Select(s => s.ValueZh)
            .FirstOrDefaultAsync(ct);

        return string.Equals(value?.Trim(), "true", StringComparison.OrdinalIgnoreCase);
    }
}
