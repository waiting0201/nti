using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Nti.Api.Common;
using Nti.Api.Services;
using Nti.Api.Services.Dapper;

namespace Nti.Api.Handlers;

/// <summary>
/// 單元 12／13／14 供應商專區（docs/04 §3.5）。
/// <para>
/// 2026-12-18 起<b>全部要供應商 token</b>：Router 已驗過 token、帳號仍啟用、專區開著
/// （<see cref="SupplierTokenGuard"/>），這裡從 <c>sub</c> 取帳號 Id 決定看得到哪些檔案。
/// 公告與規範不分對象；下載檔只回「全部共用」與「對象＝本帳號」的。
/// </para>
/// </summary>
public sealed class SupplierHandler(ISupplierReadService reads, IBlobStorageService blobs)
{
    public async Task<IActionResult> GetMeAsync(HttpRequest req)
    {
        var me = await reads.GetMeAsync(AccountId(req)) ?? throw AppException.Unauthorized("登入已失效，請重新登入。");

        CacheControl.NoStore(req.HttpContext.Response);
        return new OkObjectResult(ApiResponse.Ok(me));
    }

    public async Task<IActionResult> GetNoticesAsync(HttpRequest req)
    {
        var lang       = LangResolver.Resolve(req);
        var paging     = Paging.From(req);
        var categoryId = QueryValues.Int(req, "categoryId");

        object data = paging.IsPaged
            ? await reads.GetNoticesPagedAsync(lang, categoryId, paging)
            : await reads.GetNoticesAsync(lang, categoryId);

        CacheControl.NoStore(req.HttpContext.Response);
        return new OkObjectResult(ApiResponse.Ok(data));
    }

    public async Task<IActionResult> GetSpecsAsync(HttpRequest req)
    {
        var rows = await reads.GetSpecsAsync(LangResolver.Resolve(req));

        CacheControl.NoStore(req.HttpContext.Response);
        return new OkObjectResult(ApiResponse.Ok(rows));
    }

    public async Task<IActionResult> GetDownloadsAsync(HttpRequest req)
    {
        var rows = await reads.GetDownloadsAsync(LangResolver.Resolve(req), AccountId(req));

        CacheControl.NoStore(req.HttpContext.Response);
        return new OkObjectResult(ApiResponse.Ok(rows));
    }

    /// <summary>
    /// 取檔（<c>GET /supplier/downloads/{id}/file</c>）。取代原本公開的 <c>POST …/hit</c>。
    /// <para>
    /// 別家的專屬檔案回 <b>404 而不是 403</b>：403 等於告訴對方「這個編號有檔案，只是不是給你的」。
    /// 未上架的同樣 404。成功才記一筆下載（次數 +1、寫明細）。
    /// </para>
    /// <para>
    /// 一律 <c>attachment</c>、不在瀏覽器裡開：這條回的是 API 來源的檔案，inline 的 PDF／文件
    /// 沒有理由出現在這裡；也省掉 <see cref="FileHandler"/> 為 inline 準備的那組 CSP。
    /// </para>
    /// </summary>
    public async Task<IActionResult> DownloadFileAsync(HttpRequest req, string rawId)
    {
        if (!int.TryParse(rawId, out var id))
            throw AppException.BadRequest(ErrorCodes.ValidationFormat, "id 必須是數字。");

        var accountId = AccountId(req);
        var lang      = LangResolver.Resolve(req);
        var item      = await reads.GetDownloadAsync(lang, id, accountId) ?? throw AppException.NotFound("SupplierDownload");

        var file = await blobs.DownloadAsync(UploadRules.Containers.SupplierFiles, item.FilePath)
            ?? throw AppException.NotFound("檔案");

        await reads.RecordDownloadAsync(id, accountId, RequestContext.SourceIp(req));

        var headers = req.HttpContext.Response.Headers;
        headers.CacheControl         = "private, no-store";
        headers.XContentTypeOptions  = "nosniff";

        return new FileStreamResult(file.Content, UploadRules.MediaContentType(item.FilePath))
        {
            FileDownloadName = DownloadName(item.Name, item.FileExt),
        };
    }

    /// <summary>下載檔名用後台填的顯示名稱（「Supplier Handbook 2026 (EN).pdf」），不是 Blob 上的 GUID。</summary>
    internal static string DownloadName(string name, string fileExt)
    {
        var invalid = Path.GetInvalidFileNameChars();
        var clean   = new string(name.Select(c => invalid.Contains(c) ? '_' : c).ToArray()).Trim();
        if (clean.Length == 0) clean = "download";

        var ext = fileExt.StartsWith('.') ? fileExt : "." + fileExt;
        return clean.EndsWith(ext, StringComparison.OrdinalIgnoreCase) ? clean : clean + ext.ToLowerInvariant();
    }

    private static int AccountId(HttpRequest req) =>
        RequestContext.UserId(req.HttpContext.User) ?? throw AppException.Unauthorized("請先登入供應商專區。");
}
