using Microsoft.EntityFrameworkCore;
using Nti.Api.Common;
using Nti.Api.Data;
using Nti.Api.Models.Entities;

namespace Nti.Api.Services;

/// <summary>
/// 後台登入與改密碼的頻率限制（docs/10 §9.6；2026-11-27 弱點掃描補上——原本只有兩支公開表單有）。
/// <list type="bullet">
/// <item>登入：同一 IP 15 分鐘內失敗 <see cref="LoginFailuresPerIp"/> 次就 429。
///   只算失敗，所以同一個 NAT 後面的同仁正常登入不會互相佔配額；
///   比 docs 的 5 次寬一點，留給整間辦公室偶爾打錯。</item>
/// <item>改密碼：同一帳號 15 分鐘內「目前密碼」錯 <see cref="ChangePasswordFailuresPerUser"/> 次就 429
///   ——這支要先有有效 token，擋的是拿到 token 的人去猜本人密碼。</item>
/// </list>
/// 不鎖帳號：鍵是 IP（或 token 持有者自己），不會變成對別人帳號的阻斷服務。
/// </summary>
public sealed class AdminLoginThrottle(AppDbContext db)
{
    public  const int      LoginFailuresPerIp            = 10;
    public  const int      ChangePasswordFailuresPerUser = 5;
    private static readonly TimeSpan Window = TimeSpan.FromMinutes(15);

    public async Task EnsureLoginAllowedAsync(string? sourceIp, string kind = AdminLoginFailureKinds.Login)
    {
        // 取不到 IP 就不擋，與公開表單同一個取捨（見 RateLimitService）
        if (string.IsNullOrWhiteSpace(sourceIp)) return;

        var since = Clock.UtcNow - Window;
        var count = await db.AdminLoginFailure.CountAsync(f =>
            f.Kind == kind && f.SourceIp == sourceIp && f.AttemptedAt >= since);

        if (count >= LoginFailuresPerIp)
            throw new AppException(ErrorCodes.RateLimited, "登入失敗次數過多，請 15 分鐘後再試。", 429);
    }

    public async Task EnsureChangePasswordAllowedAsync(string username)
    {
        var since = Clock.UtcNow - Window;
        var count = await db.AdminLoginFailure.CountAsync(f =>
            f.Kind == AdminLoginFailureKinds.ChangePassword && f.Username == username && f.AttemptedAt >= since);

        if (count >= ChangePasswordFailuresPerUser)
            throw new AppException(ErrorCodes.RateLimited, "目前密碼錯誤次數過多，請 15 分鐘後再試。", 429);
    }

    public async Task RecordFailureAsync(string kind, string? sourceIp, string username)
    {
        var now = Clock.UtcNow;
        db.AdminLoginFailure.Add(new AdminLoginFailure
        {
            Kind        = kind,
            SourceIp    = sourceIp,
            Username    = username.Length > 80 ? username[..80] : username,
            AttemptedAt = now,
        });
        await db.SaveChangesAsync();

        // 紀錄只需要最近 15 分鐘；順手清掉一天前的，不另開排程
        await db.AdminLoginFailure.Where(f => f.AttemptedAt < now.AddDays(-1)).ExecuteDeleteAsync();
    }
}
