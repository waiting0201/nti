using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;
using Nti.Api.Common;
using Nti.Api.Services;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;

namespace Nti.Api.Handlers.Admin;

/// <summary>
/// 21 setting 的資料備份（2026-12-18）。權限沿用 <c>setting.edit</c>——種子裡只有超管有，
/// 而 zip 內含客戶個資與密碼雜湊，本來就只該給超管。
/// </summary>
public sealed class AdminBackupHandler(BackupService backups, ILogger<AdminBackupHandler> logger)
{
    /// <summary>下載連結的有效時間：只需要夠瀏覽器開始下載；SAS 只在請求開始時檢查，下載途中過期不會中斷。</summary>
    private static readonly TimeSpan LinkLifetime = TimeSpan.FromMinutes(15);

    public async Task<IActionResult> GetListAsync(HttpRequest req)
    {
        var jobs = await backups.ListJobsAsync();

        CacheControl.NoStore(req.HttpContext.Response);
        return new OkObjectResult(ApiResponse.Ok(jobs.Select(ToDto)));
    }

    public async Task<IActionResult> CreateAsync(HttpRequest req)
    {
        var user = req.HttpContext.User;
        var job  = await backups.EnqueueAsync(RequestContext.UserId(user), DisplayName(user))
            ?? throw AppException.Conflict(ErrorCodes.ConflictState, "已有一份備份正在產生，請等它完成。");

        CacheControl.NoStore(req.HttpContext.Response);
        return new OkObjectResult(ApiResponse.Ok(ToDto(job), "備份已開始產生。"));
    }

    public async Task<IActionResult> GetLinkAsync(HttpRequest req, string id)
    {
        if (!BackupService.IsValidId(id)) throw AppException.NotFound("備份");

        var job = await backups.GetJobAsync(id);
        if (job is null || job.Status != BackupStatus.Done || job.FilePath is null)
            throw AppException.NotFound("備份");

        var url = backups.GetDownloadUri(job, LinkLifetime);

        // 沒有通用的操作紀錄表；下載含個資的整包資料至少要留在 App Insights 查得到
        logger.LogWarning("資料備份下載連結已簽發：{Id}，操作者 {UserId}，來源 {Ip}",
            job.Id, RequestContext.UserId(req.HttpContext.User), RequestContext.SourceIp(req));

        CacheControl.NoStore(req.HttpContext.Response);
        return new OkObjectResult(ApiResponse.Ok(new
        {
            url       = url.ToString(),
            expiresAt = Clock.UtcNow.Add(LinkLifetime),
        }));
    }

    /// <summary>不把 Blob 路徑與操作者 Id 外露給前端，只給畫面要用的欄位。</summary>
    private static object ToDto(BackupJob j) => new
    {
        j.Id, j.Status, j.CreatedAt, j.StartedAt, j.FinishedAt, j.CreatedByName,
        j.SizeBytes, j.TableCount, j.RowCount, j.FileCount, j.Error,
    };

    private static string? DisplayName(ClaimsPrincipal user) =>
        user.FindFirst(JwtRegisteredClaimNames.Name)?.Value
        ?? user.FindFirst(ClaimTypes.Name)?.Value
        ?? user.FindFirst(JwtRegisteredClaimNames.PreferredUsername)?.Value;
}
