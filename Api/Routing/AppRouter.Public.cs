using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;

namespace Nti.Api.Routing;

/// <summary>
/// 前台路由表（04-api §3.1 唯讀內容、§3.2 表單）。
/// <para>
/// <see cref="IsPublicRoute"/> 是<b>列舉式</b>白名單：新增前台端點時必須同時補進來，
/// 否則直接回 404（docs/10 §7.6）。前台沒有會員系統，全站匿名，這張表就是它的全部範圍。
/// </para>
/// </summary>
public sealed partial class AppRouter
{
    /// <summary>公開路由（不需 JWT）。</summary>
    private static bool IsPublicRoute(string method, string[] segments) =>
        (method, segments) is
            ("GET",  ["health"]) or

            // ── 04-api §3.1 前台內容 ──────────────────────────────────────
            ("GET",  ["content", "home"]) or
            ("GET",  ["solutions"]) or
            ("GET",  ["solutions", _]) or
            ("GET",  ["projects"]) or
            ("GET",  ["facility"]) or
            ("GET",  ["certifications"]) or
            ("GET",  ["certification-items"]) or
            ("GET",  ["performance-metrics"]) or
            ("GET",  ["sustainability-goals"]) or
            ("GET",  ["clients"]) or
            ("GET",  ["categories"]) or
            ("GET",  ["news"]) or
            ("GET",  ["news", _]) or
            ("GET",  ["news", _, "moved"]) or
            ("GET",  ["tags"]) or
            ("GET",  ["tags", _]) or
            ("GET",  ["green-vlog"]) or
            ("GET",  ["faq"]) or
            ("GET",  ["industry-trends"]) or
            ("GET",  ["industry-trends", _]) or
            ("GET",  ["industry-trends", _, "moved"]) or
            ("GET",  ["careers"]) or
            ("GET",  ["pages"]) or
            ("GET",  ["pages", _]) or
            ("GET",  ["redirects", "lookup"]) or
            ("GET",  ["site-settings"]) or

            // Blob 代理。只開 media 容器——報價附件另有帶授權的路徑（見 FileHandler）
            ("GET",  ["files", "media", ..]) or

            // ── 04-api §3.2 表單（reCAPTCHA v3 + rate limit 擋在 Handler 裡）──
            ("POST", ["quotes"]) or
            ("POST", ["contacts"]) or

            // 後台登入。改密碼不在這裡——它需要有效的後台 token（見 IsAdminAuthRoute）
            ("POST", ["auth", "admin", "login"]) or

            // 供應商登入（docs/04 §3.5）。專區的其他端點要供應商 token，見 IsSupplierRoute
            ("POST", ["auth", "supplier", "login"]);

    /// <summary>
    /// 需要<b>供應商</b> token（audience <c>nti-supplier</c>）的路由（docs/04 §3.5，2026-12-18）。
    /// <para>
    /// 原本這四支在公開白名單裡（任何人都看得到公告、下載得到檔案）；客戶決定改登入制後
    /// 整組搬到這裡。後台 token 打這裡、供應商 token 打 <c>/admin/*</c> 都會因 audience 不符而 401。
    /// </para>
    /// </summary>
    private static bool IsSupplierRoute(string method, string[] segments) =>
        (method, segments) is
            ("GET", ["supplier", "me"]) or
            ("GET", ["supplier", "notices"]) or
            ("GET", ["supplier", "specs"]) or
            ("GET", ["supplier", "downloads"]) or
            ("GET", ["supplier", "downloads", _, "file"]);

    /// <summary>
    /// 需要**後台** token 但不需要任何權限碼的路由。
    /// <para>
    /// 目前只有改密碼：<c>MustChangePassword = 1</c> 的使用者本來就還沒有任何權限可用，
    /// 要求權限碼會讓首登直接卡死。
    /// </para>
    /// </summary>
    private static bool IsAdminAuthRoute(string method, string[] segments) =>
        (method, segments) is ("POST", ["auth", "admin", "change-password"]);

    /// <summary>前台分派；無對應路由回 null 交給下一張表。</summary>
    private async Task<IActionResult?> RoutePublicAsync(HttpRequest req, string method, string[] segments) =>
        (method, segments) switch
        {
            ("GET",  ["health"])                  => health.Get(),

            // ── 內容 ──────────────────────────────────────────────────────
            ("GET",  ["content", "home"])         => await content.GetHomeAsync(req),
            ("GET",  ["solutions"])               => await solutions.GetListAsync(req),
            ("GET",  ["solutions", var slug])     => await solutions.GetBySlugAsync(req, slug),
            ("GET",  ["projects"])                => await projects.GetListAsync(req),
            ("GET",  ["facility"])                => await facility.GetListAsync(req),
            ("GET",  ["certifications"])          => await certifications.GetListAsync(req),
            ("GET",  ["certification-items"])     => await certifications.GetListItemsAsync(req),
            ("GET",  ["performance-metrics"])     => await certifications.GetPerformanceMetricsAsync(req),
            ("GET",  ["sustainability-goals"])    => await certifications.GetSustainabilityGoalsAsync(req),
            ("GET",  ["clients"])                 => await clients.GetListAsync(req),
            ("GET",  ["categories"])              => await categories.GetListAsync(req),
            ("GET",  ["news"])                    => await news.GetListAsync(req),
            ("GET",  ["news", var slug])          => await news.GetBySlugAsync(req, slug),
            ("GET",  ["news", var slug, "moved"]) => await news.GetMovedAsync(req, slug),
            // 標籤封存頁：標籤本身走這裡，該標籤的消息走 /news?tag={slug}
            ("GET",  ["tags"])                    => await tags.GetListAsync(req),
            ("GET",  ["tags", var tagSlug])       => await tags.GetBySlugAsync(req, tagSlug),
            ("GET",  ["green-vlog"])              => await vlogs.GetListAsync(req),
            ("GET",  ["faq"])                     => await faqs.GetListAsync(req),
            ("GET",  ["industry-trends"])         => await trends.GetListAsync(req),
            ("GET",  ["industry-trends", var trendSlug])          => await trends.GetBySlugAsync(req, trendSlug),
            ("GET",  ["industry-trends", var trendSlug, "moved"]) => await trends.GetMovedAsync(req, trendSlug),
            ("GET",  ["careers"])                 => await jobs.GetListAsync(req),

            // ── 供應商專區（要供應商 token，見 IsSupplierRoute）─────────────
            ("GET",  ["supplier", "me"])          => await supplier.GetMeAsync(req),
            ("GET",  ["supplier", "notices"])     => await supplier.GetNoticesAsync(req),
            ("GET",  ["supplier", "specs"])       => await supplier.GetSpecsAsync(req),
            ("GET",  ["supplier", "downloads"])   => await supplier.GetDownloadsAsync(req),
            ("GET",  ["supplier", "downloads", var id, "file"]) => await supplier.DownloadFileAsync(req, id),
            ("POST", ["auth", "supplier", "login"]) => await auth.SupplierLoginAsync(req),

            // ── 頁面 SEO 與全站設定 ───────────────────────────────────────
            ("GET",  ["pages"])                   => await pages.GetIndexabilityAsync(req),
            ("GET",  ["pages", var pageKey])      => await pages.GetByKeyAsync(req, pageKey),
            // 單元 16 轉址：前台 middleware 在「舊站網址」與「對不到路由」時查（見 apps/web/src/middleware.ts）
            ("GET",  ["redirects", "lookup"])     => await pages.LookupRedirectAsync(req),
            ("GET",  ["site-settings"])           => await settings.GetPublicAsync(req),
            ("GET",  ["files", "media", .. var mediaPath]) => await files.GetMediaAsync(req, string.Join("/", mediaPath)),

            // ── 表單（§3.2）───────────────────────────────────────────────
            ("POST", ["quotes"])                  => await forms.CreateQuoteAsync(req),
            ("POST", ["contacts"])                => await forms.CreateContactAsync(req),

            // ── 後台登入與改密碼 ─────────────────────────────────────────
            ("POST", ["auth", "admin", "login"])           => await auth.AdminLoginAsync(req),
            ("POST", ["auth", "admin", "change-password"]) => await auth.AdminChangePasswordAsync(req),

            _ => null,
        };
}
