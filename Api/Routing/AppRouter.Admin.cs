using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Nti.Api.Common;

namespace Nti.Api.Routing;

/// <summary>
/// 後台路由表與權限對照（04-api §3.4、docs/09 §2 的 24 個單元）。
/// <para>
/// <see cref="GetRequiredPermission"/> <b>預設拒絕</b>：新增 <c>/admin/*</c> 端點若忘了在這裡登記，
/// 會直接 403 而不是靜默放行。路徑中的 <c>{unit}</c> 一律用 docs/09 §2 的單元代號原字串
/// （單數、含連字號），與權限碼 <c>{單元代號}.{action}</c> 逐字對應，不做單複數轉換。
/// </para>
/// </summary>
public sealed partial class AppRouter
{
    /// <summary>
    /// 內容單元 01–14：CRUD 形狀一致，權限碼也一致（<c>{unit}.view|edit|publish|delete</c>）。
    /// <para>
    /// 逐單元把同一組規則抄 14 次，遲早會有一行把 <c>news.delete</c> 寫成 <c>news.edit</c>，
    /// 而那種錯誤不會有任何症狀——只會讓某個角色多出它不該有的權限。
    /// 這裡改成用同一套規則展開，單元代號逐字對應 <see cref="PermissionCodes"/>。
    /// </para>
    /// </summary>
    private static readonly HashSet<string> ContentUnits = new(StringComparer.Ordinal)
    {
        "home-banner", "solution", "project", "news", "vlog", "faq", "trend",
        "certification", "client", "facility", "job",
        "supplier-notice", "supplier-spec", "supplier-download",
    };

    /// <summary>依 method + segments 決定所需權限碼；null = 登入即可，DenySentinel = 拒絕。</summary>
    private static string? GetRequiredPermission(string method, string[] segments) =>
        (method, segments) switch
        {
            // ── 01–14 內容單元（含 solution 的品項卡）────────────────────
            (_, ["admin", var unit, ..]) when ContentUnits.Contains(unit) =>
                ContentPermission(method, unit, segments),

            // ── 26 supplier-account（2026-12-18）：管帳密，暫定只給超管 ───
            ("GET",            ["admin", "supplier-account", ..])            => PermissionCodes.SupplierAccountView,
            ("POST",           ["admin", "supplier-account"])                => PermissionCodes.SupplierAccountEdit,
            ("PUT",            ["admin", "supplier-account", _, "password"]) => PermissionCodes.SupplierAccountEdit,
            ("PUT" or "PATCH", ["admin", "supplier-account", _])             => PermissionCodes.SupplierAccountEdit,
            ("DELETE",         ["admin", "supplier-account", _])             => PermissionCodes.SupplierAccountDelete,

            // ── 15 page：29 筆固定頁不可新增；刪除僅超管（刪掉前台就沒有該頁的 SEO）──
            ("POST",           ["admin", "page", "upload"]) => PermissionCodes.PageEdit,
            ("GET",            ["admin", "page", ..])       => PermissionCodes.PageView,
            ("PUT" or "PATCH", ["admin", "page", _])        => PermissionCodes.PageEdit,
            ("PUT",            ["admin", "page", _, "texts"]) => PermissionCodes.PageEdit,
            ("DELETE",         ["admin", "page", _])        => PermissionCodes.PageDelete,

            // ── 16 redirect ──────────────────────────────────────────────
            ("GET",            ["admin", "redirect", "export"]) => PermissionCodes.RedirectExport,
            ("POST",           ["admin", "redirect", "import"]) => PermissionCodes.RedirectExport,
            ("GET",            ["admin", "redirect", ..])       => PermissionCodes.RedirectView,
            ("POST",           ["admin", "redirect"])           => PermissionCodes.RedirectEdit,
            ("PUT" or "PATCH", ["admin", "redirect", _])        => PermissionCodes.RedirectEdit,
            ("DELETE",         ["admin", "redirect", _])        => PermissionCodes.RedirectDelete,

            // ── 17 quote：匯出與附件下載僅超管（矩陣第 7 列）─────────────
            ("GET",            ["admin", "quote", "export"])              => PermissionCodes.QuoteExport,
            ("GET",            ["admin", "quote", _, "attachments", _])   => PermissionCodes.QuoteDownload,
            ("GET",            ["admin", "quote", ..])                    => PermissionCodes.QuoteView,
            ("PUT" or "PATCH", ["admin", "quote", _])                     => PermissionCodes.QuoteEdit,
            ("DELETE",         ["admin", "quote", _])                     => PermissionCodes.QuoteDelete,

            // ── 18 contact ───────────────────────────────────────────────
            ("GET",            ["admin", "contact", ..]) => PermissionCodes.ContactView,
            ("PUT" or "PATCH", ["admin", "contact", _])  => PermissionCodes.ContactEdit,
            ("DELETE",         ["admin", "contact", _])  => PermissionCodes.ContactDelete,

            // ── 21 setting ───────────────────────────────────────────────
            ("POST",           ["admin", "setting", "upload"]) => PermissionCodes.SettingEdit,
            ("GET",            ["admin", "setting"])           => PermissionCodes.SettingView,
            ("PUT" or "PATCH", ["admin", "setting"])           => PermissionCodes.SettingEdit,
            // 資料備份：zip 內含客戶個資與密碼雜湊；setting.edit 種子裡只有超管有，連清單都不給其他角色看
            ("GET",            ["admin", "setting", "backup"])            => PermissionCodes.SettingEdit,
            ("POST",           ["admin", "setting", "backup"])            => PermissionCodes.SettingEdit,
            ("GET",            ["admin", "setting", "backup", _, "link"]) => PermissionCodes.SettingEdit,

            // ── 25 tag（消息標籤）─────────────────────────────────────────
            ("GET",            ["admin", "tag", ..]) => PermissionCodes.TagView,
            ("POST",           ["admin", "tag"])     => PermissionCodes.TagEdit,
            ("PUT",            ["admin", "tag", "sort"]) => PermissionCodes.TagEdit,
            ("PUT" or "PATCH", ["admin", "tag", _])  => PermissionCodes.TagEdit,
            ("DELETE",         ["admin", "tag", _])  => PermissionCodes.TagDelete,

            // ── 22 category ──────────────────────────────────────────────
            ("GET",            ["admin", "category", ..]) => PermissionCodes.CategoryView,
            ("POST",           ["admin", "category"])     => PermissionCodes.CategoryEdit,
            ("PUT" or "PATCH", ["admin", "category", _])  => PermissionCodes.CategoryEdit,
            ("DELETE",         ["admin", "category", _])  => PermissionCodes.CategoryDelete,

            // ── 23 admin（管理員與角色）──────────────────────────────────
            ("GET",            ["admin", "admin", ..])            => PermissionCodes.AdminView,
            ("PUT",            ["admin", "admin", _, "password"]) => PermissionCodes.AdminEdit,
            ("POST",           ["admin", "admin"])     => PermissionCodes.AdminEdit,
            ("PUT" or "PATCH", ["admin", "admin", _])  => PermissionCodes.AdminEdit,
            ("DELETE",         ["admin", "admin", _])  => PermissionCodes.AdminDelete,

            // ── 24 audit ─────────────────────────────────────────────────
            ("POST", ["admin", "audit", "emails", _, "resend"]) => PermissionCodes.AuditResend,
            ("GET",  ["admin", "audit", "emails"])              => PermissionCodes.AuditView,

            // ★ 未列出的 /admin/* 一律拒絕
            _ => DenySentinel,
        };

    /// <summary>內容單元的權限規則：檢視／編輯／上下架／刪除。</summary>
    private static string ContentPermission(string method, string unit, string[] segments) =>
        (method, segments) switch
        {
            ("GET", _)                                  => $"{unit}.view",
            ("PATCH", [.., "publish"])                  => $"{unit}.publish",
            ("POST" or "PUT" or "PATCH", _)             => $"{unit}.edit",
            ("DELETE", _)                               => $"{unit}.delete",
            _                                           => DenySentinel,
        };

    /// <summary>後台分派；無對應路由回 null。</summary>
    private async Task<IActionResult?> RouteAdminAsync(HttpRequest req, string method, string[] segments) =>
        (method, segments) switch
        {
            // ── 01 home-banner ───────────────────────────────────────────
            _ when segments is ["admin", "home-banner", ..] => await Content(adminBanners, req, method, segments),
            // ── 02 solution（固定 4 筆：不開放新增，但可刪除）────────────
            _ when segments is ["admin", "solution", "item", ..] =>
                await Content(adminSolutionItems, req, method, segments[1..]),
            _ when segments is ["admin", "solution", ..] =>
                await Content(adminSolutions, req, method, segments, allowCreate: false),

            // ── 03–14 ────────────────────────────────────────────────────
            _ when segments is ["admin", "project", ..]           => await Content(adminProjects, req, method, segments),
            _ when segments is ["admin", "news", ..]              => await Content(adminNews, req, method, segments),
            _ when segments is ["admin", "vlog", ..]              => await Content(adminVlogs, req, method, segments),
            _ when segments is ["admin", "faq", ..]               => await Content(adminFaqs, req, method, segments),
            _ when segments is ["admin", "trend", ..]             => await Content(adminTrends, req, method, segments),
            // 08 的附屬清單（色彩標準／GMI 通路／獎項）：權限碼沿用 certification.*，所以要排在主單元前面
            _ when segments is ["admin", "certification", "item", ..] =>
                await Content(adminCertificationItems, req, method, segments[1..]),
            // 08 的附屬清單（碳效率頁績效表）：同上，權限沿用 certification.*
            _ when segments is ["admin", "certification", "metric", ..] =>
                await Content(adminPerformanceMetrics, req, method, segments[1..]),
            // 08 的附屬清單（ESG 頁永續目標表）：同上
            _ when segments is ["admin", "certification", "goal", ..] =>
                await Content(adminSustainabilityGoals, req, method, segments[1..]),
            _ when segments is ["admin", "certification", ..]     => await Content(adminCertifications, req, method, segments),
            _ when segments is ["admin", "facility", ..]          => await Content(adminFacility, req, method, segments),
            _ when segments is ["admin", "job", ..]               => await Content(adminJobs, req, method, segments),
            _ when segments is ["admin", "supplier-notice", ..]   => await Content(adminSupplierNotices, req, method, segments),
            _ when segments is ["admin", "supplier-spec", ..]     => await Content(adminSupplierSpecs, req, method, segments),
            // 14 的附屬端點（權限沿用 supplier-download.view，ContentPermission 的 GET 規則）：
            // 「對象」下拉的帳號清單、後台下載原檔、單檔的下載紀錄。要排在 Content() 前面
            ("GET", ["admin", "supplier-download", "accounts"])     => await adminSupplierDownloads.GetAccountOptionsAsync(req),
            ("GET", ["admin", "supplier-download", var sdId, "file"]) => await adminSupplierDownloads.DownloadFileAsync(req, sdId),
            ("GET", ["admin", "supplier-download", var sdId, "logs"]) => await adminSupplierDownloads.GetLogsAsync(req, sdId),
            _ when segments is ["admin", "supplier-download", ..] => await Content(adminSupplierDownloads, req, method, segments),

            // ── 26 supplier-account ──────────────────────────────────────
            ("GET",            ["admin", "supplier-account"])                 => await adminSupplierAccounts.GetListAsync(req),
            ("GET",            ["admin", "supplier-account", var saId])       => await adminSupplierAccounts.GetByIdAsync(req, saId),
            ("GET",            ["admin", "supplier-account", var saId, "downloads"])
                                                                              => await adminSupplierAccounts.GetDownloadsAsync(req, saId),
            ("POST",           ["admin", "supplier-account"])                 => await adminSupplierAccounts.CreateAsync(req),
            ("PUT",            ["admin", "supplier-account", var saId, "password"])
                                                                              => await adminSupplierAccounts.SetPasswordAsync(req, saId),
            ("PUT" or "PATCH", ["admin", "supplier-account", var saId])       => await adminSupplierAccounts.UpdateAsync(req, saId),
            ("DELETE",         ["admin", "supplier-account", var saId])       => await adminSupplierAccounts.DeleteAsync(req, saId),

            // ── 09 client：唯一沒有 i18n 側表的內容單元，另走一套 ────────
            ("GET",            ["admin", "client"])          => await adminClients.GetListAsync(req),
            ("GET",            ["admin", "client", var id])  => await adminClients.GetByIdAsync(req, id),
            ("POST",           ["admin", "client"])          => await adminClients.CreateAsync(req),
            ("PUT" or "PATCH", ["admin", "client", var id])  => await adminClients.UpdateAsync(req, id),
            ("DELETE",         ["admin", "client", var id])  => await adminClients.DeleteAsync(req, id),
            ("POST",           ["admin", "client", "upload"]) => await adminMedia.UploadAsync(req, "client"),

            // ── 15 page ──────────────────────────────────────────────────
            ("POST",           ["admin", "page", "upload"])  => await adminMedia.UploadAsync(req, "page"),
            ("GET",            ["admin", "page"])           => await adminPages.GetListAsync(req),
            ("GET",            ["admin", "page", var key])  => await adminPages.GetByKeyAsync(req, key),
            ("GET",            ["admin", "page", var key, "texts"]) => await adminPages.GetTextsAsync(req, key),
            ("PUT",            ["admin", "page", var key, "texts"]) => await adminPages.SaveTextsAsync(req, key),
            ("PUT" or "PATCH", ["admin", "page", var key])  => await adminPages.UpdateAsync(req, key),
            ("DELETE",         ["admin", "page", var key])  => await adminPages.DeleteAsync(req, key),

            // ── 16 redirect ──────────────────────────────────────────────
            ("GET",            ["admin", "redirect", "export"]) => await adminRedirects.ExportAsync(req),
            ("POST",           ["admin", "redirect", "import"]) => await adminRedirects.ImportAsync(req),
            ("GET",            ["admin", "redirect"])           => await adminRedirects.GetListAsync(req),
            ("GET",            ["admin", "redirect", var rid])  => await adminRedirects.GetByIdAsync(req, rid),
            ("POST",           ["admin", "redirect"])           => await adminRedirects.CreateAsync(req),
            ("PUT" or "PATCH", ["admin", "redirect", var id])   => await adminRedirects.UpdateAsync(req, id),
            ("DELETE",         ["admin", "redirect", var id])   => await adminRedirects.DeleteAsync(req, id),

            // ── 17 quote ─────────────────────────────────────────────────
            ("GET",            ["admin", "quote", "export"])                 => await adminForms.ExportQuotesAsync(req),
            ("GET",            ["admin", "quote", var id, "attachments", var attId])
                                                                             => await adminForms.DownloadAttachmentAsync(req, id, attId),
            ("GET",            ["admin", "quote"])                           => await adminForms.GetQuotesAsync(req),
            ("GET",            ["admin", "quote", var id])                   => await adminForms.GetQuoteAsync(req, id),
            ("PUT" or "PATCH", ["admin", "quote", var id])                   => await adminForms.UpdateQuoteAsync(req, id),
            ("DELETE",         ["admin", "quote", var id])                   => await adminForms.DeleteQuoteAsync(req, id),

            // ── 18 contact ───────────────────────────────────────────────
            ("GET",            ["admin", "contact"])          => await adminForms.GetContactsAsync(req),
            ("GET",            ["admin", "contact", var id])  => await adminForms.GetContactAsync(req, id),
            ("PUT" or "PATCH", ["admin", "contact", var id])  => await adminForms.UpdateContactAsync(req, id),
            ("DELETE",         ["admin", "contact", var id])  => await adminForms.DeleteContactAsync(req, id),

            // ── 21 setting ───────────────────────────────────────────────
            ("POST",           ["admin", "setting", "upload"]) => await adminMedia.UploadAsync(req, "setting"),
            ("GET",            ["admin", "setting", "backup"]) => await adminBackups.GetListAsync(req),
            ("POST",           ["admin", "setting", "backup"]) => await adminBackups.CreateAsync(req),
            ("GET",            ["admin", "setting", "backup", var bkId, "link"]) => await adminBackups.GetLinkAsync(req, bkId),
            ("GET",            ["admin", "setting"]) => await adminSettings.GetListAsync(req),
            ("PUT" or "PATCH", ["admin", "setting"]) => await adminSettings.UpdateAsync(req),

            // ── 25 tag ───────────────────────────────────────────────────
            ("PUT",            ["admin", "tag", "sort"])       => await adminTags.SortAsync(req),
            ("GET",            ["admin", "tag"])               => await adminTags.GetListAsync(req),
            ("GET",            ["admin", "tag", var getTagId])  => await adminTags.GetByIdAsync(req, getTagId),
            ("POST",           ["admin", "tag"])               => await adminTags.CreateAsync(req),
            ("PUT" or "PATCH", ["admin", "tag", var tagId])    => await adminTags.UpdateAsync(req, tagId),
            ("DELETE",         ["admin", "tag", var delTagId]) => await adminTags.DeleteAsync(req, delTagId),

            // ── 22 category ──────────────────────────────────────────────
            ("GET",            ["admin", "category"])          => await adminCategories.GetListAsync(req),
            ("POST",           ["admin", "category"])          => await adminCategories.CreateAsync(req),
            ("PUT" or "PATCH", ["admin", "category", var id])  => await adminCategories.UpdateAsync(req, id),
            ("DELETE",         ["admin", "category", var id])  => await adminCategories.DeleteAsync(req, id),

            // ── 23 admin ─────────────────────────────────────────────────
            ("GET",            ["admin", "admin", "roles"])   => await adminAccounts.GetRolesAsync(req),
            ("GET",            ["admin", "admin"])            => await adminAccounts.GetListAsync(req),
            ("POST",           ["admin", "admin"])            => await adminAccounts.CreateAsync(req),
            ("PUT",            ["admin", "admin", var pwId, "password"])
                                                              => await adminAccounts.SetPasswordAsync(req, pwId),
            ("PUT" or "PATCH", ["admin", "admin", var id])    => await adminAccounts.UpdateAsync(req, id),
            ("DELETE",         ["admin", "admin", var id])    => await adminAccounts.DeleteAsync(req, id),

            // ── 24 audit ─────────────────────────────────────────────────
            ("GET",  ["admin", "audit", "emails"])                   => await adminAudits.GetEmailsAsync(req),
            ("POST", ["admin", "audit", "emails", var id, "resend"]) => await adminAudits.ResendAsync(req, id),

            _ => null,
        };

    /// <summary>
    /// 內容單元 01–14 的共同路由形狀。<paramref name="segments"/> 為 <c>["admin", unit, ...]</c>。
    /// </summary>
    private async Task<IActionResult?> Content<TEntity, TI18n>(
        Handlers.Admin.AdminContentHandler<TEntity, TI18n> handler,
        HttpRequest req, string method, string[] segments,
        bool allowCreate = true, bool allowDelete = true)
        where TEntity : class, Models.Entities.IAuditable, new()
        where TI18n   : class, Models.Entities.II18n, new()
        => (method, segments) switch
        {
            ("GET",            [_, _])                      => await handler.GetListAsync(req),
            ("PUT",            [_, _, "sort"])              => await handler.SortAsync(req),
            ("POST",           [_, var unit, "upload"])     => await adminMedia.UploadAsync(req, unit),
            // 文件欄位（公告附件、供應商下載檔）另走一個端點：白名單與大小上限都跟圖片不同
            // 供應商下載檔另放私有容器 supplier-files（UploadRules.DocumentContainerFor）
            ("POST",           [_, var docUnit, "upload-file"]) => await adminMedia.UploadFileAsync(req, docUnit),
            ("PATCH",          [_, _, var id, "publish"])   => await handler.PublishAsync(req, id),
            ("GET",            [_, _, var id])              => await handler.GetByIdAsync(req, id),
            ("POST",           [_, _]) when allowCreate     => await handler.CreateAsync(req),
            ("PUT" or "PATCH", [_, _, var id])              => await handler.UpdateAsync(req, id),
            ("DELETE",         [_, _, var id]) when allowDelete => await handler.DeleteAsync(req, id),
            _ => null,
        };
}
