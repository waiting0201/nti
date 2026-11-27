using Microsoft.EntityFrameworkCore;
using Nti.Api.Common;
using Nti.Api.Data;
using System.Globalization;
using System.Security.Claims;

namespace Nti.Api.Services;

/// <summary>
/// 後台 token 的撤銷檢查（2026-11-27 弱點掃描）。
/// <para>
/// JWT 本身只能驗簽章與效期。帳號被停用、刪除、改密碼、換角色之後，舊 token 原本還能
/// 帶著舊權限用到過期（60 分鐘），token 外洩時被害人改密碼也踢不掉攻擊者。
/// 這裡每個後台請求以主鍵查一次 <c>AdminUser</c>，帳號不可用或版本不符就 401。
/// </para>
/// <para>成本：一次 PK 讀取，只回三個欄位。後台流量很小，不值得為它加快取（快取等於又開了一個撤銷延遲窗口）。</para>
/// </summary>
public sealed class AdminTokenGuard(AppDbContext db)
{
    public const string VersionClaim = "tv";

    public async Task EnsureCurrentAsync(ClaimsPrincipal principal, CancellationToken ct = default)
    {
        var userId = RequestContext.UserId(principal)
            ?? throw AppException.Unauthorized("缺少或無效的後台憑證。");

        // 沒有版本 claim 的是這次改版前簽發的舊 token：一律要求重登一次
        if (!int.TryParse(principal.FindFirst(VersionClaim)?.Value, NumberStyles.None, CultureInfo.InvariantCulture, out var version))
            throw AppException.Unauthorized("登入已失效，請重新登入。");

        var user = await db.AdminUser.AsNoTracking()
            .Where(u => u.Id == userId)
            .Select(u => new { u.IsActive, u.IsDeleted, u.TokenVersion })
            .FirstOrDefaultAsync(ct);

        if (user is null || user.IsDeleted || !user.IsActive || user.TokenVersion != version)
            throw AppException.Unauthorized("登入已失效，請重新登入。");
    }
}
