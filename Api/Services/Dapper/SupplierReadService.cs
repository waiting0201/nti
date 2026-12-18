using Dapper;
using Nti.Api.Common;
using Nti.Api.Models.Dtos;
using System.Data;

namespace Nti.Api.Services.Dapper;

public interface ISupplierReadService
{
    Task<IEnumerable<SupplierNoticeDto>> GetNoticesAsync(string lang, int? categoryId);
    Task<PagedResult<SupplierNoticeDto>> GetNoticesPagedAsync(string lang, int? categoryId, Paging paging);
    Task<IEnumerable<SupplierSpecDto>> GetSpecsAsync(string lang);
    Task<IEnumerable<SupplierDownloadDto>> GetDownloadsAsync(string lang, int accountId);
    Task<SupplierDownloadDto?> GetDownloadAsync(string lang, int id, int accountId);
    Task RecordDownloadAsync(int id, int accountId, string? ip);
    Task<SupplierMeDto?> GetMeAsync(int accountId);
}

/// <summary>
/// 供應商專區（後台單元 12／13／14，2026-12-18 起要登入）。三個單元共用一支 ReadService——
/// 它們在前台是同一頁的三個區塊，分三支只會讓 Handler 多注入兩個相依。
/// </summary>
public sealed class SupplierReadService(IDbConnection db) : ISupplierReadService
{
    // ── 12 supplier-notice ────────────────────────────────────────────────
    private const string NoticeFrom = """
        FROM SupplierNotice n
        INNER JOIN SupplierNoticeI18n i ON i.SupplierNoticeId = n.Id AND i.Lang = @Lang
        INNER JOIN Category c ON c.Id = n.CategoryId AND c.IsDeleted = 0 AND c.IsActive = 1
        INNER JOIN CategoryI18n ci ON ci.CategoryId = c.Id AND ci.Lang = @Lang
        """;

    private static readonly string NoticeWhere = $"""
        WHERE {Common.Sql.PublicFilter("n")}
          AND (@CategoryId IS NULL OR n.CategoryId = @CategoryId)
        """;

    private static readonly string NoticeSql = $"""
        SELECT n.Id, n.CategoryId, c.Code AS CategoryCode, ci.Name AS CategoryName,
               n.NoticeDate, n.AttachmentPath, i.Title, i.BodyHtml
        {NoticeFrom}
        {NoticeWhere}
        ORDER BY n.NoticeDate DESC, n.Id DESC
        """;

    private static readonly string NoticeCountSql = $"SELECT COUNT(*) {NoticeFrom} {NoticeWhere}";

    // ── 13 supplier-spec ──────────────────────────────────────────────────
    private static readonly string SpecSql = $"""
        SELECT s.Id, s.SortOrder, i.Title, i.Description
        FROM SupplierSpec s
        INNER JOIN SupplierSpecI18n i ON i.SupplierSpecId = s.Id AND i.Lang = @Lang
        WHERE {Common.Sql.PublicFlag("s")}
        ORDER BY s.SortOrder, s.Id
        """;

    // ── 14 supplier-download ──────────────────────────────────────────────
    // 2026-12-18 起要登入：只回「全部共用」與「對象＝本帳號」的檔案（docs/04 §3.5）。
    // 別家的專屬檔案在這裡就濾掉，handler 不必再判斷——查不到就是 404。
    private static readonly string DownloadSelect = $"""
        SELECT d.Id, d.FilePath, d.FileExt, d.FileSizeBytes,
               d.DownloadCount, d.SortOrder, i.Name,
               CAST(CASE WHEN d.SupplierAccountId IS NULL THEN 1 ELSE 0 END AS bit) AS Shared
        FROM SupplierDownload d
        INNER JOIN SupplierDownloadI18n i ON i.SupplierDownloadId = d.Id AND i.Lang = @Lang
        WHERE {Common.Sql.PublicFlag("d")}
          AND (d.SupplierAccountId IS NULL OR d.SupplierAccountId = @AccountId)
        """;

    public async Task<IEnumerable<SupplierNoticeDto>> GetNoticesAsync(string lang, int? categoryId) =>
        await db.QueryAsync<SupplierNoticeDto>(NoticeSql,
            new { Lang = lang, Now = Clock.UtcNow, CategoryId = categoryId });

    public async Task<PagedResult<SupplierNoticeDto>> GetNoticesPagedAsync(string lang, int? categoryId, Paging paging)
    {
        var p = new { Lang = lang, Now = Clock.UtcNow, CategoryId = categoryId, Skip = paging.Skip, Take = paging.PageSize };

        var total = await db.ExecuteScalarAsync<int>(NoticeCountSql, p);
        var rows  = await db.QueryAsync<SupplierNoticeDto>($"{NoticeSql} {Common.Sql.PageTail}", p);

        return PagedResult<SupplierNoticeDto>.From(rows, total, paging.Page, paging.PageSize);
    }

    public async Task<IEnumerable<SupplierSpecDto>> GetSpecsAsync(string lang) =>
        await db.QueryAsync<SupplierSpecDto>(SpecSql, new { Lang = lang });

    public async Task<IEnumerable<SupplierDownloadDto>> GetDownloadsAsync(string lang, int accountId) =>
        await db.QueryAsync<SupplierDownloadDto>($"{DownloadSelect} ORDER BY d.SortOrder, d.Id",
            new { Lang = lang, AccountId = accountId });

    public async Task<SupplierDownloadDto?> GetDownloadAsync(string lang, int id, int accountId) =>
        await db.QuerySingleOrDefaultAsync<SupplierDownloadDto>(
            $"{DownloadSelect} AND d.Id = @Id", new { Lang = lang, Id = id, AccountId = accountId });

    public async Task<SupplierMeDto?> GetMeAsync(int accountId) =>
        await db.QuerySingleOrDefaultAsync<SupplierMeDto>(
            "SELECT Id, Username, CompanyName FROM SupplierAccount WHERE Id = @Id AND IsDeleted = 0",
            new { Id = accountId });

    /// <summary>
    /// 記一筆下載（<c>GET /supplier/downloads/{id}/file</c> 取檔成功前）：次數 +1、寫 <c>SupplierDownloadLog</c>。
    /// <para>
    /// ⚠ 本 ReadService 唯一的寫入，刻意的例外：純計數與附加紀錄，不碰稽核欄位，
    /// 走 EF 會為了 +1 載入整個 entity。有業務語意的寫入仍一律走 <c>AppDbContext</c>（docs/10 §3.2 鐵律 2）。
    /// 兩句包在同一個批次裡，次數與明細不會一邊有一邊沒有。
    /// </para>
    /// </summary>
    public async Task RecordDownloadAsync(int id, int accountId, string? ip)
    {
        const string sql = """
            SET XACT_ABORT ON;
            BEGIN TRAN;
            UPDATE SupplierDownload SET DownloadCount = DownloadCount + 1 WHERE Id = @Id;
            INSERT INTO SupplierDownloadLog (SupplierDownloadId, SupplierAccountId, DownloadedAt, Ip)
            VALUES (@Id, @AccountId, @Now, @Ip);
            COMMIT;
            """;

        await db.ExecuteAsync(sql, new { Id = id, AccountId = accountId, Now = Clock.UtcNow, Ip = ip });
    }
}
