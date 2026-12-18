namespace Nti.Api.Services;

/// <summary>
/// Blob 儲存（docs/10 §9.5）。
/// <para>
/// <b>所有容器一律 private</b>：前台取檔一律經後端代理路由，不給直連 URL——
/// 這樣才能對報價附件施加授權（需 <c>quote.download</c>，僅超管）。
/// </para>
/// <para>
/// DB 只存**相對路徑**（docs/08 §2.6），不存完整 URL：換儲存體或換網域時不用改資料。
/// </para>
/// </summary>
public interface IBlobStorageService
{
    /// <summary>上傳並回傳相對路徑（<c>{yyyy}/{MM}/{guid}{ext}</c>）。</summary>
    Task<string> UploadAsync(string container, string fileName, Stream content, string contentType);

    Task DeleteAsync(string container, string relativePath);

    /// <summary>列出容器內所有 blob 的相對路徑與建立時間（孤兒檔清除用）。</summary>
    Task<IReadOnlyList<(string Path, DateTimeOffset? CreatedOn)>> ListAsync(string container);

    /// <summary>下載；找不到回 null（讓上層回 404 而不是 500）。</summary>
    Task<(Stream Content, string ContentType)?> DownloadAsync(string container, string relativePath);

    /// <summary>
    /// 開一個寫入串流到指定路徑（覆寫）。資料備份用：zip 邊產生邊上傳，不在記憶體或暫存檔裡組整包。
    /// <para>呼叫端負責 <c>Dispose</c>——關閉時才會送出最後一個區塊並 commit。</para>
    /// </summary>
    Task<Stream> OpenWriteAsync(string container, string relativePath, string contentType);

    /// <summary>寫一個小型文字檔（覆寫）。資料備份的工作狀態檔用。</summary>
    Task WriteTextAsync(string container, string relativePath, string text, string contentType);

    /// <summary>讀一個小型文字檔；找不到回 null。</summary>
    Task<string?> ReadTextAsync(string container, string relativePath);

    /// <summary>
    /// 簽一條唯讀、限時的 SAS 下載網址，並以 <c>Content-Disposition: attachment</c> 指定下載檔名。
    /// <para>
    /// 只用在資料備份：zip 可能有數百 MB，經 Function 代理會撞 HTTP 請求的時間上限，
    /// 後台用 fetch 收也得把整包放進瀏覽器記憶體。讓瀏覽器直接從 Blob 下載兩個問題都沒有。
    /// </para>
    /// <para>需要連線字串帶 AccountKey（本機 Azurite 的 <c>UseDevelopmentStorage=true</c> 也算）；否則丟例外。</para>
    /// </summary>
    Uri GetReadSasUri(string container, string relativePath, TimeSpan lifetime, string downloadName);
}
