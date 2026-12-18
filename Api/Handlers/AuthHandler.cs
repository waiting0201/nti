using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Nti.Api.Common;
using Nti.Api.Data;
using Nti.Api.Models.Dtos;
using Nti.Api.Models.Entities;
using Nti.Api.Services;

namespace Nti.Api.Handlers;

/// <summary>
/// 後台登入（docs/09 §23）。
/// <para>
/// ⚠ <b>刻意沒有「連續失敗鎖定帳號」</b>（2026-09-09 依客戶決定移除）。
/// 那種鎖定會變成對帳號本身的阻斷服務——只要一直用錯誤密碼打某個帳號，
/// 就能讓真正的管理員登不進來，而攻擊者不必知道任何密碼。
/// 暴力破解由這支端點的 reCAPTCHA v3 擋（<see cref="IBotCheckService"/>）。
/// </para>
/// <para>
/// 04-api §3 沒有列後台的 auth 端點（§3.3 講的是前台會員），但後台一定要登得進去，
/// 故補 <c>/auth/admin/login</c> 與 <c>/auth/admin/change-password</c>，已回寫 04 的變更紀錄。
/// </para>
/// </summary>
public sealed class AuthHandler(
    AppDbContext      db,
    IPasswordHasher   hasher,
    IJwtService       jwt,
    IBotCheckService  botCheck,
    AdminLoginThrottle throttle,
    IConfiguration    cfg)
{
    /// <summary>密碼長度下限（2026-09-06 由 8 放寬為 6；前端 Login.tsx 同步）。</summary>
    public  const int  MinPasswordLength = 6;

    /// <summary>帳號不存在時拿來陪跑 Verify 的雜湊；用同一個 hasher 產生，成本因子與真雜湊相同。</summary>
    private static string? DummyHash;

    public async Task<IActionResult> AdminLoginAsync(HttpRequest req)
    {
        var dto      = await req.ReadFromJsonAsync<LoginDto>() ?? new LoginDto();
        var sourceIp = RequestContext.SourceIp(req);

        // 先擋頻率：被擋的請求不必再花一次 Google 驗證與 BCrypt
        await throttle.EnsureLoginAllowedAsync(sourceIp);

        if (!await botCheck.VerifyAsync(dto.RecaptchaToken, BotCheckActions.AdminLogin, sourceIp))
            throw AppException.BadRequest(ErrorCodes.BotCheckFailed, "機器人驗證未通過。");

        if (string.IsNullOrWhiteSpace(dto.Username) || string.IsNullOrWhiteSpace(dto.Password))
            throw AppException.BadRequest(ErrorCodes.ValidationRequired, "username 與 password 為必填。");

        // 帳號不限定 email 格式，比對前只去頭尾空白（貼上帳號時常帶到）
        var username = dto.Username.Trim();
        var user     = await db.AdminUser.FirstOrDefaultAsync(x => x.Username == username && !x.IsDeleted);

        // 帳號不存在與密碼錯誤回同一個錯誤（docs/10 §7.4）：分開回等於送對方一個帳號列舉工具。
        // 帳號不存在時也要對假雜湊跑一次 Verify——否則它不跑 BCrypt、幾毫秒就回，
        // 用回應時間就能分辨帳號存不存在，上面那條等於白做（2026-11-27 弱點掃描）
        bool ok;
        if (user is null)
        {
            hasher.Verify(dto.Password, DummyHash ??= hasher.Hash(Guid.NewGuid().ToString()));
            ok = false;
        }
        else ok = hasher.Verify(dto.Password, user.PasswordHash);

        if (!ok)
        {
            await throttle.RecordFailureAsync(AdminLoginFailureKinds.Login, sourceIp, username);
            throw new AppException(ErrorCodes.AuthInvalidCredentials, "帳號或密碼錯誤。", 401);
        }

        if (!user!.IsActive)
            throw new AppException(ErrorCodes.AuthAccountInactive, "帳號已停用。", 403);

        user.LastLoginAt = Clock.UtcNow;
        await db.SaveChangesAsync();

        CacheControl.NoStore(req.HttpContext.Response);
        return new OkObjectResult(ApiResponse.Ok(await IssueTokenAsync(user)));
    }

    /// <summary>
    /// 改密碼。需要有效的後台 token（Router 已驗過），
    /// <c>MustChangePassword = 1</c> 的使用者也要能打——否則首登就卡死。
    /// <para>
    /// 改完 token 版本 +1：其他地方（例如外洩的那份）手上的 token 當場失效。
    /// 本人這個分頁拿回傳的新 token 繼續用，不必重登。
    /// </para>
    /// </summary>
    public async Task<IActionResult> AdminChangePasswordAsync(HttpRequest req)
    {
        var dto    = await req.ReadFromJsonAsync<ChangePasswordDto>() ?? new ChangePasswordDto();
        var userId = RequestContext.UserId(req.HttpContext.User)
            ?? throw AppException.Unauthorized();

        if (string.IsNullOrWhiteSpace(dto.CurrentPassword) || string.IsNullOrWhiteSpace(dto.NewPassword))
            throw AppException.BadRequest(ErrorCodes.ValidationRequired, "currentPassword 與 newPassword 為必填。");

        if (dto.NewPassword.Length < MinPasswordLength)
            throw AppException.BadRequest(ErrorCodes.ValidationRange, $"新密碼至少 {MinPasswordLength} 碼。");

        var user = await db.AdminUser.FirstOrDefaultAsync(x => x.Id == userId && !x.IsDeleted)
            ?? throw AppException.NotFound("AdminUser");

        await throttle.EnsureChangePasswordAllowedAsync(user.Username);

        if (!hasher.Verify(dto.CurrentPassword, user.PasswordHash))
        {
            await throttle.RecordFailureAsync(AdminLoginFailureKinds.ChangePassword, RequestContext.SourceIp(req), user.Username);
            throw new AppException(ErrorCodes.AuthInvalidCredentials, "目前密碼錯誤。", 401);
        }

        user.PasswordHash       = hasher.Hash(dto.NewPassword);
        user.MustChangePassword = false;
        user.TokenVersion++;
        await db.SaveChangesAsync();

        CacheControl.NoStore(req.HttpContext.Response);
        return new OkObjectResult(ApiResponse.Ok(await IssueTokenAsync(user)));
    }

    /// <summary>
    /// 供應商登入（<c>POST /auth/supplier/login</c>，docs/04 §3.5，2026-12-18）。
    /// <para>
    /// 由<b>瀏覽器直接呼叫</b>（不經 Next.js 轉一手）：頻率限制以來源 IP 計，經伺服器轉發的話
    /// 所有供應商都會算成同一個 IP，一家打錯十次就把全部人擋在外面。
    /// 前台拿到 token 後交給自己的 <c>/api/supplier/session</c> 存成 HttpOnly cookie。
    /// </para>
    /// <para>
    /// 帳號不存在、密碼錯、帳號停用、專區關閉<b>一律回同一個錯誤</b>：
    /// 分開回等於告訴對方哪些帳號存在、哪些還有效。
    /// </para>
    /// </summary>
    public async Task<IActionResult> SupplierLoginAsync(HttpRequest req)
    {
        var dto      = await req.ReadFromJsonAsync<LoginDto>() ?? new LoginDto();
        var sourceIp = RequestContext.SourceIp(req);

        await throttle.EnsureLoginAllowedAsync(sourceIp, AdminLoginFailureKinds.SupplierLogin);

        if (!await botCheck.VerifyAsync(dto.RecaptchaToken, BotCheckActions.SupplierLogin, sourceIp))
            throw AppException.BadRequest(ErrorCodes.BotCheckFailed, "機器人驗證未通過。");

        if (string.IsNullOrWhiteSpace(dto.Username) || string.IsNullOrWhiteSpace(dto.Password))
            throw AppException.BadRequest(ErrorCodes.ValidationRequired, "username 與 password 為必填。");

        var username = dto.Username.Trim();
        var account  = await db.SupplierAccount.FirstOrDefaultAsync(x => x.Username == username && !x.IsDeleted);

        // 與後台同理：帳號不存在也陪跑一次 BCrypt，回應時間才分不出帳號存不存在
        bool ok;
        if (account is null)
        {
            hasher.Verify(dto.Password, DummyHash ??= hasher.Hash(Guid.NewGuid().ToString()));
            ok = false;
        }
        else ok = hasher.Verify(dto.Password, account.PasswordHash);

        if (!ok || !account!.IsActive || !await SupplierTokenGuard.IsAreaEnabledAsync(db))
        {
            await throttle.RecordFailureAsync(AdminLoginFailureKinds.SupplierLogin, sourceIp, username);
            throw new AppException(ErrorCodes.AuthInvalidCredentials, "帳號或密碼錯誤。", 401);
        }

        account.LastLoginAt = Clock.UtcNow;
        await db.SaveChangesAsync();

        CacheControl.NoStore(req.HttpContext.Response);
        return new OkObjectResult(ApiResponse.Ok(new SupplierAuthTokenDto
        {
            AccessToken      = jwt.GenerateSupplierToken(account.Id, account.TokenVersion, account.CompanyName, account.Username),
            ExpiresInMinutes = jwt.SupplierExpiryMinutes,
            CompanyName      = account.CompanyName,
            Username         = account.Username,
        }));
    }

    private async Task<AuthTokenDto> IssueTokenAsync(AdminUser user)
    {
        var role        = await db.Role.FirstAsync(r => r.Id == user.RoleId);
        var permissions = await db.RolePermission.Where(p => p.RoleId == user.RoleId)
                                                 .Select(p => p.PermissionCode)
                                                 .ToArrayAsync();

        var token = jwt.GenerateAdminToken(user.Id, user.TokenVersion, user.DisplayName, user.Username, user.Email,
            [role.Code], permissions, isSuperAdmin: role.Code == RoleCodes.SuperAdmin);

        return new AuthTokenDto
        {
            AccessToken        = token,
            ExpiresInMinutes   = int.TryParse(cfg["Jwt:ExpiryMinutes"], out var m) ? m : 60,
            DisplayName        = user.DisplayName,
            Username           = user.Username,
            Email              = user.Email,
            RoleCode           = role.Code,
            Permissions        = permissions,
            MustChangePassword = user.MustChangePassword,
        };
    }
}
