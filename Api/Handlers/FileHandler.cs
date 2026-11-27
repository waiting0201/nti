using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Nti.Api.Common;
using Nti.Api.Services;

namespace Nti.Api.Handlers;

/// <summary>
/// Blob 代理（04-api §2「下載一律經後端代理路由」）。
/// <para>
/// 所有容器都是 private（docs/10 §9.5），前端拿不到可直連的 URL。走代理有三個好處：
/// 不必開放公開讀取、不會有跨網域問題、需要授權的檔案可以在這裡擋。
/// </para>
/// <para>
/// <b>只開放 <c>media</c> 容器</b>：報價附件走 <c>/admin/quote/{id}/attachments/{attId}</c>，
/// 那條限 <c>quote.download</c>（僅超管）。若把容器名開放成參數，
/// 任何人只要猜到路徑就能繞過權限把客戶的設計稿抓走。
/// </para>
/// </summary>
public sealed class FileHandler(IBlobStorageService blobs)
{
    /// <summary>
    /// 後台上傳的內容圖片。檔名含 GUID，內容不可變，可以長快取。
    /// <para>
    /// 檔案被移除時（<see cref="Services.IMediaCleaner"/> 當場刪 Blob）這裡就開始回 404，
    /// 但<b>已經下載過的那份仍留在該瀏覽器的快取裡</b>，最久到這個秒數為止。
    /// 移除擋得住的是之後的請求，不是已經送出去的副本。
    /// </para>
    /// </summary>
    private const int CacheSeconds = 31536000;   // 1 年

    public async Task<IActionResult> GetMediaAsync(HttpRequest req, string path)
    {
        // 路徑穿越防護：blob 名稱本來就不該有 ..，有的話直接拒絕
        if (path.Contains("..", StringComparison.Ordinal))
            throw AppException.BadRequest(ErrorCodes.ValidationFormat, "路徑不合法。");

        var file = await blobs.DownloadAsync(UploadRules.Containers.Media, path)
            ?? throw AppException.NotFound("檔案");

        var headers = req.HttpContext.Response.Headers;
        headers.CacheControl = $"public, max-age={CacheSeconds}, immutable";

        // 這條是匿名、從 API 來源 inline 回檔案（2026-11-27 弱點掃描）：
        // - Content-Type 依副檔名查表，不用 Blob 上存的值（舊檔存的是上傳端送來的，可能是 text/html）
        // - nosniff：不讓瀏覽器自己猜成 HTML
        // - CSP sandbox：SVG 直接開啟時裡面的 <script> 不會執行；<img> 引用不受影響（本來就不跑腳本）。
        //   PDF 不加——Chrome 的內建 PDF 檢視器在 sandbox 下會顯示空白
        // - 文件類（docx／xlsx／zip／未知）一律 attachment，不在瀏覽器裡開
        var contentType = UploadRules.MediaContentType(path);
        headers.XContentTypeOptions = "nosniff";
        if (contentType != "application/pdf")
            headers.ContentSecurityPolicy = "default-src 'none'; style-src 'unsafe-inline'; img-src data:; sandbox";

        if (contentType.StartsWith("image/", StringComparison.Ordinal) || contentType == "application/pdf")
            return new FileStreamResult(file.Content, contentType);

        return new FileStreamResult(file.Content, contentType) { FileDownloadName = Path.GetFileName(path) };
    }
}
