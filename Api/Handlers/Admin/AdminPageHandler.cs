using Microsoft.Extensions.Configuration;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Nti.Api.Common;
using Nti.Api.Data;
using Nti.Api.Models.Entities;
using System.Text;

namespace Nti.Api.Handlers.Admin;

/// <summary>
/// 15 page。29 筆固定頁**不可新增**（是寫死對應前台路由的），只能改 SEO 欄位；
/// <c>HasRichBody = 1</c> 的兩頁另可編輯內文。
/// <para>
/// 刪除自 2026-09-09 開放，但只給 SuperAdmin（<c>page.delete</c>）：刪掉之後前台那條路由
/// 還在，只是再也讀不到它的 SEO 設定，等於整頁的 title／description 消失。
/// </para>
/// </summary>

public sealed class AdminPageHandler(AppDbContext db)
{
    public async Task<IActionResult> GetListAsync(HttpRequest req)
    {
        // 這個清單不分頁（固定 29 頁），但搜尋一樣走後端：兩套搜尋語意會讓
        // 「同樣的字在這個單元找得到、在那個單元找不到」，比慢一點更難解釋
        var keyword = QueryValues.Text(req, "keyword");

        var query = db.Page.AsNoTracking().Where(p => !p.IsDeleted);

        if (keyword is not null)
        {
            var onPage = KeywordSearch.Predicate<Models.Entities.Page>(
                db.Model.FindEntityType(typeof(Models.Entities.Page))!, keyword);
            var onI18n = KeywordSearch.Predicate<Models.Entities.PageI18n>(
                db.Model.FindEntityType(typeof(Models.Entities.PageI18n))!, keyword);

            var matched = db.PageI18n.AsNoTracking().Where(onI18n!).Select(i => i.PageId);
            query = query.Where(KeywordSearch.Or(onPage!, p => matched.Contains(p.Id)));
        }

        // 要先轉成陣列：直接在查詢裡用 PageVideoPages.All（IReadOnlySet）EF 翻不成 SQL，
        // 執行期丟 MissingMethodException，整個清單 500（2026-10-07 上線後才發現）
        var videoKeys = PageVideoPages.All.ToArray();
        var bannerKeys = PageBannerPages.All.ToArray();
        var midBannerKeys = PageMidBannerPages.Count.Keys.ToArray();

        var rows = await query
            .OrderBy(p => p.Id)
            .Select(p => new
            {
                p.Id, p.PageKey, p.RouteTemplate, p.HasRichBody, p.IsIndexable, p.OgImagePath, p.UpdatedAt,
                HasVideo = videoKeys.Contains(p.PageKey),
                p.BannerImagePath, HasBanner = bannerKeys.Contains(p.PageKey),
                p.MidBanner1ImagePath, p.MidBanner2ImagePath, p.MidBanner3ImagePath, p.MidBanner4ImagePath,
                HasMidBanner = midBannerKeys.Contains(p.PageKey),
                i18n = db.PageI18n.Where(i => i.PageId == p.Id)
                    .Select(i => new { i.Lang, i.Slug, i.SeoTitle, i.SeoDescription })
                    .ToList(),
            })
            .ToListAsync();

        CacheControl.NoStore(req.HttpContext.Response);
        return new OkObjectResult(ApiResponse.Ok(rows));
    }

    public async Task<IActionResult> GetByKeyAsync(HttpRequest req, string pageKey)
    {
        var page = await db.Page.AsNoTracking().FirstOrDefaultAsync(p => p.PageKey == pageKey && !p.IsDeleted)
            ?? throw AppException.NotFound("Page");

        var i18ns = await db.PageI18n.AsNoTracking().Where(i => i.PageId == page.Id).ToListAsync();
        var gallery = await db.PageGalleryImage.AsNoTracking()
            .Where(g => g.PageId == page.Id)
            .OrderBy(g => g.SortOrder).ThenBy(g => g.Id)
            .ToListAsync();

        CacheControl.NoStore(req.HttpContext.Response);
        return new OkObjectResult(ApiResponse.Ok(new
        {
            item = page,
            hasVideo = PageVideoPages.All.Contains(page.PageKey),
            // 有影片的語系：後台只在這些語系分頁顯示「頁面影片」（工廠導覽只有中文）
            videoLangs = PageVideoPages.LangsOf(page.PageKey),
            // 有相簿照片的語系（工廠導覽只有英文），以及各語系目前的照片（依排序）
            galleryLangs = PageGalleryPages.LangsOf(page.PageKey),
            gallery = gallery.GroupBy(g => g.Lang).ToDictionary(
                g => g.Key, g => g.Select(x => new { x.ImagePath, x.ImageAlt }).ToList()),
            hasBanner = PageBannerPages.All.Contains(page.PageKey),
            midBannerCount = PageMidBannerPages.Of(page.PageKey),
            i18n = i18ns.ToDictionary(i => i.Lang, i => i),
        }));
    }

    public async Task<IActionResult> UpdateAsync(HttpRequest req, string pageKey)
    {
        var page = await db.Page.FirstOrDefaultAsync(p => p.PageKey == pageKey && !p.IsDeleted)
            ?? throw AppException.NotFound("Page");

        var dto = await req.ReadFromJsonAsync<PageUpdateDto>()
            ?? throw AppException.BadRequest(ErrorCodes.ValidationRequired, "缺少內容。");

        // PageKey 與 RouteTemplate 不可改：前端是照 PageKey 取 SEO 的，改了會整頁抓不到
        page.OgImagePath = dto.OgImagePath;
        page.IsIndexable = dto.IsIndexable;

        // 頂部橫幅同理；清空 → null，前台落回 mockup 那張
        if (PageBannerPages.All.Contains(page.PageKey))
            page.BannerImagePath = string.IsNullOrWhiteSpace(dto.BannerImagePath) ? null : dto.BannerImagePath.Trim();

        // 中段橫幅：只收該頁有的那幾格，超出張數的格子忽略（不會冒出 mockup 沒有的區塊）
        var mid = PageMidBannerPages.Of(page.PageKey);
        if (mid >= 1) page.MidBanner1ImagePath = ImagePath(dto.MidBanner1ImagePath);
        if (mid >= 2) page.MidBanner2ImagePath = ImagePath(dto.MidBanner2ImagePath);
        if (mid >= 3) page.MidBanner3ImagePath = ImagePath(dto.MidBanner3ImagePath);
        if (mid >= 4) page.MidBanner4ImagePath = ImagePath(dto.MidBanner4ImagePath);

        foreach (var (lang, body) in dto.I18n)
        {
            if (!Langs.All.Contains(lang)) continue;

            var i18n = await db.PageI18n.FirstOrDefaultAsync(i => i.PageId == page.Id && i.Lang == lang);
            if (i18n is null)
            {
                i18n = new PageI18n { PageId = page.Id, Lang = lang, Slug = body.Slug ?? lang };
                db.PageI18n.Add(i18n);
            }

            if (!string.IsNullOrWhiteSpace(body.Slug)) i18n.Slug = body.Slug.Trim();

            i18n.SeoTitle       = Limit(body.SeoTitle, 70, "seoTitle");
            i18n.SeoDescription = Limit(body.SeoDescription, 180, "seoDescription");
            i18n.CanonicalUrl   = body.CanonicalUrl;
            i18n.OgTitle        = Limit(body.OgTitle, 90, "ogTitle");
            i18n.OgDescription  = Limit(body.OgDescription, 200, "ogDescription");

            // 內文只有 HasRichBody = 1 的兩頁（privacy-legal、預留的 green-csr）能編
            if (page.HasRichBody) i18n.BodyHtml = body.BodyHtml;

            // 影片分語系，只有 PageVideoPages 列出的頁與語系有前台位置；別處送來的值直接忽略，與 BodyHtml 同理
            if (PageVideoPages.Has(page.PageKey, lang)) i18n.YoutubeId = PageVideoPages.ParseYoutubeId(body.YoutubeId);
        }

        // 相簿照片同理，只收 PageGalleryPages 列出的語系；有送的語系才整組替換，沒送就是這次沒動
        foreach (var (lang, items) in dto.Gallery ?? [])
            if (PageGalleryPages.Has(page.PageKey, lang)) await ReplaceGalleryAsync(page.Id, lang, items ?? []);

        await db.SaveChangesAsync();

        CacheControl.NoStore(req.HttpContext.Response);
        return new OkObjectResult(ApiResponse.Ok("已更新。"));
    }

    /// <summary>
    /// 「頁面文字」：這一頁目前所有的覆寫。要改哪些字由後台的清單（前台 mockup 抽出來的）決定，
    /// 這裡只回存過的列；清單上有、這裡沒有的就是「沿用原文」。
    /// </summary>
    public async Task<IActionResult> GetTextsAsync(HttpRequest req, string pageKey)
    {
        var page = await FindTextPageAsync(pageKey);

        var rows = await db.PageText.AsNoTracking()
            .Where(t => t.PageId == page.Id)
            .OrderBy(t => t.Id)
            .Select(t => new { t.Lang, t.SourceText, t.Value, t.UpdatedAt })
            .ToListAsync();

        CacheControl.NoStore(req.HttpContext.Response);
        return new OkObjectResult(ApiResponse.Ok(rows));
    }

    /// <summary>
    /// 存「頁面文字」。只送有變動的列即可：值非空 → 新增或更新；值為空 → 刪掉那一列（回到原文）。
    /// </summary>
    public async Task<IActionResult> SaveTextsAsync(HttpRequest req, string pageKey)
    {
        var page = await FindTextPageAsync(pageKey);

        var dto = await req.ReadFromJsonAsync<PageTextSaveDto>()
            ?? throw AppException.BadRequest(ErrorCodes.ValidationRequired, "缺少內容。");

        var existing = await db.PageText.Where(t => t.PageId == page.Id).ToListAsync();
        var (saved, removed) = (0, 0);

        foreach (var item in dto.Items)
        {
            if (!Langs.All.Contains(item.Lang))
                throw AppException.BadRequest(ErrorCodes.ValidationFormat, $"不支援的語系：{item.Lang}");

            var source = PageTextPages.Normalize(item.SourceText ?? "");
            if (source.Length == 0)
                throw AppException.BadRequest(ErrorCodes.ValidationRequired, "sourceText 為必填。");

            var value = item.Value?.Trim() ?? "";
            if (value.Length > MaxTextLength)
                throw AppException.BadRequest(ErrorCodes.ValidationRange, $"單段文字不可超過 {MaxTextLength} 字。");

            var hash = PageTextPages.Hash(source);
            var row  = existing.FirstOrDefault(t => t.Lang == item.Lang && t.SourceHash == hash);

            if (value.Length == 0)
            {
                if (row is not null) { db.PageText.Remove(row); existing.Remove(row); removed++; }
                continue;
            }

            if (row is null)
            {
                row = new PageText { PageId = page.Id, Lang = item.Lang, SourceHash = hash, SourceText = source };
                db.PageText.Add(row);
                existing.Add(row);
            }
            row.Value = value;
            saved++;
        }

        await db.SaveChangesAsync();

        CacheControl.NoStore(req.HttpContext.Response);
        return new OkObjectResult(ApiResponse.Ok(new { saved, removed }));
    }

    private const int MaxTextLength = 4000;

    /// <summary>只有 <see cref="PageTextPages.All"/> 的頁面前台有接線；其他頁存了也不會出現，直接擋。</summary>
    private async Task<Models.Entities.Page> FindTextPageAsync(string pageKey)
    {
        if (!PageTextPages.All.Contains(pageKey))
            throw AppException.BadRequest(ErrorCodes.ValidationFormat, $"{pageKey} 沒有開放頁面文字編輯。");

        return await db.Page.AsNoTracking().FirstOrDefaultAsync(p => p.PageKey == pageKey && !p.IsDeleted)
            ?? throw AppException.NotFound("Page");
    }

    /// <summary>
    /// 刪除一筆固定頁（真刪，docs/10 §8.4）。<c>PageI18n</c> 由 FK 的 CASCADE 一起帶走。
    /// </summary>
    public async Task<IActionResult> DeleteAsync(HttpRequest req, string pageKey)
    {
        var page = await db.Page.FirstOrDefaultAsync(p => p.PageKey == pageKey && !p.IsDeleted)
            ?? throw AppException.NotFound("Page");

        db.Page.Remove(page);
        await db.SaveChangesAsync();

        CacheControl.NoStore(req.HttpContext.Response);
        return new OkObjectResult(ApiResponse.Ok("已刪除。"));
    }

    /// <summary>SEO 欄位長度上限（05-seo）。超過就擋，不要靜默截斷。</summary>

    private static string? ImagePath(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    /// <summary>
    /// 整組替換某語系的相簿照片。舊列要先載入再 Remove，不能 ExecuteDelete：
    /// 被拿掉的圖靠 SaveChanges 的變更追蹤收集，存檔後由 MediaCleaner 從 Blob 刪掉。
    /// </summary>
    private async Task ReplaceGalleryAsync(int pageId, string lang, List<PageGalleryImageDto> items)
    {
        if (items.Count > PageGalleryPages.MaxImages)
            throw AppException.BadRequest(ErrorCodes.ValidationRange, $"相簿照片最多 {PageGalleryPages.MaxImages} 張。");

        var rows = items.Select((x, i) =>
        {
            var path = ImagePath(x.ImagePath)
                ?? throw AppException.BadRequest(ErrorCodes.ValidationRequired, "相簿照片缺少圖片。");
            var alt = string.IsNullOrWhiteSpace(x.ImageAlt)
                ? throw AppException.BadRequest(ErrorCodes.ValidationRequired, $"相簿照片第 {i + 1} 張還沒填替代文字。")
                : Limit(x.ImageAlt.Trim(), 200, "imageAlt")!;
            return new PageGalleryImage { PageId = pageId, Lang = lang, ImagePath = path, ImageAlt = alt, SortOrder = (i + 1) * 10 };
        }).ToList();

        db.PageGalleryImage.RemoveRange(
            await db.PageGalleryImage.Where(g => g.PageId == pageId && g.Lang == lang).ToListAsync());
        db.PageGalleryImage.AddRange(rows);
    }

    private static string? Limit(string? value, int max, string field)
    {
        if (value is null) return null;

        return value.Length <= max
            ? value
            : throw AppException.BadRequest(ErrorCodes.ValidationRange, $"{field} 不可超過 {max} 字。");
    }
}

public sealed class PageUpdateDto
{
    public string? OgImagePath { get; set; }
    public bool    IsIndexable { get; set; } = true;
    public string? BannerImagePath { get; set; }
    public string? MidBanner1ImagePath { get; set; }
    public string? MidBanner2ImagePath { get; set; }
    public string? MidBanner3ImagePath { get; set; }
    public string? MidBanner4ImagePath { get; set; }
    public Dictionary<string, PageI18nDto> I18n { get; set; } = [];
    /// <summary>各語系的相簿照片（依排序）。沒送的語系 → 這次沒動；空陣列 → 全部拿掉。</summary>
    public Dictionary<string, List<PageGalleryImageDto>?>? Gallery { get; set; }
}

public sealed class PageTextSaveDto
{
    public List<PageTextItemDto> Items { get; set; } = [];
}

public sealed class PageTextItemDto
{
    public string  Lang       { get; set; } = null!;
    public string? SourceText { get; set; }
    public string? Value      { get; set; }
}

public sealed class PageI18nDto
{
    public string? Slug           { get; set; }
    public string? SeoTitle       { get; set; }
    public string? SeoDescription { get; set; }
    public string? CanonicalUrl   { get; set; }
    public string? OgTitle        { get; set; }
    public string? OgDescription  { get; set; }
    public string? BodyHtml       { get; set; }
    public string? YoutubeId      { get; set; }
}

public sealed class PageGalleryImageDto
{
    public string? ImagePath { get; set; }
    public string? ImageAlt  { get; set; }
}

/// <summary>16 redirect。舊站 301 對照，內容遷移（P8）會一次匯入幾百筆，故有 CSV 匯出入。</summary>
public sealed class AdminRedirectHandler(AppDbContext db, IConfiguration cfg)
{
    public async Task<IActionResult> GetListAsync(HttpRequest req)
    {
        var paging = Paging.From(req);
        var query  = db.Redirect.AsNoTracking().Where(r => !r.IsDeleted);
        query = KeywordSearch.Apply(query, db.Model.FindEntityType(typeof(Redirect))!,
            QueryValues.Text(req, "keyword"));

        var total = await query.CountAsync();
        var rows  = await query.OrderBy(r => r.FromPath)
            .Skip(paging.Skip).Take(paging.PageSize).ToListAsync();

        CacheControl.NoStore(req.HttpContext.Response);
        return new OkObjectResult(ApiResponse.Ok(PagedResult<Redirect>.From(rows, total, paging.Page, paging.PageSize)));
    }

    /// <summary>
    /// 取單筆。後台的編輯畫面進去就打這支——先前漏了這條路由，點任何一筆都是 404
    /// （2026-09-09 補；單元 16 在那之前是隱藏的，所以沒被發現）。
    /// </summary>
    public async Task<IActionResult> GetByIdAsync(HttpRequest req, string rawId)
    {
        var item = await FindAsync(rawId);

        CacheControl.NoStore(req.HttpContext.Response);
        return new OkObjectResult(ApiResponse.Ok(item));
    }

    public async Task<IActionResult> CreateAsync(HttpRequest req)
    {
        var dto = await req.ReadFromJsonAsync<Redirect>()
            ?? throw AppException.BadRequest(ErrorCodes.ValidationRequired, "缺少內容。");

        Validate(dto);

        if (await db.Redirect.AnyAsync(r => r.FromPath == dto.FromPath))
            throw AppException.Conflict(ErrorCodes.ConflictDuplicate, $"{dto.FromPath} 已存在。");

        dto.Id = 0;
        db.Redirect.Add(dto);
        await db.SaveChangesAsync();

        CacheControl.NoStore(req.HttpContext.Response);
        return new OkObjectResult(ApiResponse.Ok(new { id = dto.Id }));
    }

    public async Task<IActionResult> UpdateAsync(HttpRequest req, string rawId)
    {
        var item = await FindAsync(rawId);
        var dto  = await req.ReadFromJsonAsync<Redirect>()
            ?? throw AppException.BadRequest(ErrorCodes.ValidationRequired, "缺少內容。");

        Validate(dto);

        item.FromPath   = Normalize(dto.FromPath);
        item.ToPath     = dto.ToPath;
        item.StatusCode = dto.StatusCode;
        item.IsActive   = dto.IsActive;
        await db.SaveChangesAsync();

        CacheControl.NoStore(req.HttpContext.Response);
        return new OkObjectResult(ApiResponse.Ok("已更新。"));
    }

    public async Task<IActionResult> DeleteAsync(HttpRequest req, string rawId)
    {
        db.Redirect.Remove(await FindAsync(rawId));
        await db.SaveChangesAsync();

        CacheControl.NoStore(req.HttpContext.Response);
        return new OkObjectResult(ApiResponse.Ok("已刪除。"));
    }

    /// <summary>匯出 CSV。內容遷移時要跟舊站清單對照，用試算表比對比在畫面上翻頁快得多。</summary>
    public async Task<IActionResult> ExportAsync(HttpRequest req)
    {
        var rows = await db.Redirect.AsNoTracking().Where(r => !r.IsDeleted)
            .OrderBy(r => r.FromPath).ToListAsync();

        var csv = new StringBuilder("fromPath,toPath,statusCode,isActive,hitCount\n");
        foreach (var r in rows)
            csv.Append($"{Csv(r.FromPath)},{Csv(r.ToPath)},{r.StatusCode},{(r.IsActive ? 1 : 0)},{r.HitCount}\n");

        CacheControl.NoStore(req.HttpContext.Response);
        // BOM 要自己接上去：UTF8Encoding(true) 只影響 GetPreamble()，GetBytes() 不含 BOM
        return new FileContentResult(
            [.. Encoding.UTF8.GetPreamble(), .. Encoding.UTF8.GetBytes(csv.ToString())], "text/csv")
        {
            FileDownloadName = $"redirects-{Clock.Today:yyyyMMdd}.csv",
        };
    }

    /// <summary>匯入 CSV。已存在的 fromPath 更新、沒有的新增——重跑同一份檔案不會產生重複。</summary>
    public async Task<IActionResult> ImportAsync(HttpRequest req)
    {
        if (!req.HasFormContentType)
            throw AppException.BadRequest(ErrorCodes.UploadType, "請以 multipart/form-data 上傳 CSV。");

        var form = await req.ReadFormAsync();
        var file = form.Files.FirstOrDefault()
            ?? throw AppException.BadRequest(ErrorCodes.ValidationRequired, "缺少檔案。");

        using var reader = new StreamReader(file.OpenReadStream());
        var (created, updated, skipped) = (0, 0, 0);
        var lineNumber = 0;

        while (await reader.ReadLineAsync() is { } line)
        {
            lineNumber++;
            if (lineNumber == 1 && line.StartsWith("fromPath", StringComparison.OrdinalIgnoreCase)) continue;
            if (string.IsNullOrWhiteSpace(line)) continue;

            var parts = line.Split(',');
            if (parts.Length < 2) { skipped++; continue; }

            var fromPath = Normalize(parts[0].Trim().Trim('"'));
            var toPath   = parts[1].Trim().Trim('"');
            var status   = parts.Length > 2 && short.TryParse(parts[2], out var s) ? s : (short)301;

            if (string.IsNullOrWhiteSpace(fromPath) || string.IsNullOrWhiteSpace(toPath)
                || status is not (301 or 302 or 308)
                || !IsAllowedTarget(toPath, AllowedExternalHosts))
            {
                skipped++;
                continue;
            }

            var existing = await db.Redirect.FirstOrDefaultAsync(r => r.FromPath == fromPath);
            if (existing is null)
            {
                db.Redirect.Add(new Redirect { FromPath = fromPath, ToPath = toPath, StatusCode = status });
                created++;
            }
            else
            {
                existing.ToPath     = toPath;
                existing.StatusCode = status;
                existing.IsDeleted  = false;
                updated++;
            }
        }

        await db.SaveChangesAsync();

        CacheControl.NoStore(req.HttpContext.Response);
        return new OkObjectResult(ApiResponse.Ok(new { created, updated, skipped }));
    }

    private void Validate(Redirect dto)
    {
        if (string.IsNullOrWhiteSpace(dto.FromPath) || string.IsNullOrWhiteSpace(dto.ToPath))
            throw AppException.BadRequest(ErrorCodes.ValidationRequired, "fromPath 與 toPath 為必填。");

        if (dto.StatusCode is not (301 or 302 or 308))
            throw AppException.BadRequest(ErrorCodes.ValidationFormat, "statusCode 只能是 301／302／308。");

        dto.FromPath = Normalize(dto.FromPath);

        if (!IsAllowedTarget(dto.ToPath, AllowedExternalHosts))
            throw AppException.BadRequest(ErrorCodes.ValidationFormat,
                "toPath 必須是站內路徑（/ 開頭），或白名單網域的 https 網址。");
        dto.ToPath = dto.ToPath.Trim();
    }

    /// <summary>
    /// 轉址落點白名單（2026-11-27 弱點掃描）。原本任何字串都收，前台 middleware 對 http(s) 原樣轉出——
    /// 等於讓持有 redirect.edit 的人把官網任一舊網址 301 到釣魚站，而且舊網址在搜尋結果與外部連結裡的權重全數帶過去。
    /// 外部網域由 <c>Redirect:AllowedExternalHosts</c>（逗號分隔）設定；沒設就只收站內路徑。
    /// </summary>
    private string[] AllowedExternalHosts =>
        (cfg["Redirect:AllowedExternalHosts"] ?? "")
            .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);

    internal static bool IsAllowedTarget(string? toPath, IReadOnlyCollection<string> allowedHosts)
    {
        var t = toPath?.Trim();
        if (string.IsNullOrEmpty(t) || t.Any(char.IsControl) || t.Contains('\\')) return false;

        // 站內：/ 開頭、但不是 //（protocol-relative 會變成外站）
        if (t.StartsWith('/')) return !t.StartsWith("//", StringComparison.Ordinal);

        return Uri.TryCreate(t, UriKind.Absolute, out var uri)
            && uri.Scheme is "https" or "http"
            && string.IsNullOrEmpty(uri.UserInfo)
            && allowedHosts.Contains(uri.Host, StringComparer.OrdinalIgnoreCase);
    }

    /// <summary>一律小寫、含前導斜線（docs/08 §4.11）——大小寫不同的同一條路徑會變成兩筆，永遠有一筆沒生效。</summary>
    private static string Normalize(string path)
    {
        var trimmed = path.Trim().ToLowerInvariant();
        return trimmed.StartsWith('/') ? trimmed : $"/{trimmed}";
    }

    private static string Csv(string value) => CsvCell.Escape(value);

    private async Task<Redirect> FindAsync(string rawId)
    {
        if (!int.TryParse(rawId, out var id))
            throw AppException.BadRequest(ErrorCodes.ValidationFormat, "id 必須是數字。");

        return await db.Redirect.FirstOrDefaultAsync(x => x.Id == id && !x.IsDeleted)
            ?? throw AppException.NotFound("Redirect");
    }
}
