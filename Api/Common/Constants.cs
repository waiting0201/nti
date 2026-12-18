namespace Nti.Api.Common;

/// <summary>
/// 權限碼（docs/10 §9.2）。權威來源：docs/09 §6 的權限矩陣
/// ＝ <c>db/seed/110_role_permission.sql</c>（173 列＝SuperAdmin 84／Editor 68／Viewer 21）
/// ＝ <c>apps/admin/src/lib/permissions.ts</c>。
/// <para>格式 <c>{單元代號}.{action}</c>，單元代號逐字對應 docs/09 §2，不做單複數轉換。</para>
/// <para>這些字串在程式中不得再出現字面值。</para>
/// </summary>
public static class PermissionCodes
{
    // ── 內容單元 01–14：四個動作一致（docs/09 §2）──────────────────────
    public const string HomeBannerView             = "home-banner.view";
    public const string HomeBannerEdit             = "home-banner.edit";
    public const string HomeBannerPublish          = "home-banner.publish";
    public const string HomeBannerDelete           = "home-banner.delete";
    public const string SolutionView               = "solution.view";
    public const string SolutionEdit               = "solution.edit";
    public const string SolutionPublish            = "solution.publish";
    public const string SolutionDelete             = "solution.delete";
    public const string ProjectView                = "project.view";
    public const string ProjectEdit                = "project.edit";
    public const string ProjectPublish             = "project.publish";
    public const string ProjectDelete              = "project.delete";
    public const string NewsView                   = "news.view";
    public const string NewsEdit                   = "news.edit";
    public const string NewsPublish                = "news.publish";
    public const string NewsDelete                 = "news.delete";
    public const string VlogView                   = "vlog.view";
    public const string VlogEdit                   = "vlog.edit";
    public const string VlogPublish                = "vlog.publish";
    public const string VlogDelete                 = "vlog.delete";
    public const string FaqView                    = "faq.view";
    public const string FaqEdit                    = "faq.edit";
    public const string FaqPublish                 = "faq.publish";
    public const string FaqDelete                  = "faq.delete";
    public const string TrendView                  = "trend.view";
    public const string TrendEdit                  = "trend.edit";
    public const string TrendPublish               = "trend.publish";
    public const string TrendDelete                = "trend.delete";
    public const string CertificationView          = "certification.view";
    public const string CertificationEdit          = "certification.edit";
    public const string CertificationPublish       = "certification.publish";
    public const string CertificationDelete        = "certification.delete";
    public const string ClientView                 = "client.view";
    public const string ClientEdit                 = "client.edit";
    public const string ClientPublish              = "client.publish";
    public const string ClientDelete               = "client.delete";
    public const string FacilityView               = "facility.view";
    public const string FacilityEdit               = "facility.edit";
    public const string FacilityPublish            = "facility.publish";
    public const string FacilityDelete             = "facility.delete";
    public const string JobView                    = "job.view";
    public const string JobEdit                    = "job.edit";
    public const string JobPublish                 = "job.publish";
    public const string JobDelete                  = "job.delete";
    public const string SupplierNoticeView         = "supplier-notice.view";
    public const string SupplierNoticeEdit         = "supplier-notice.edit";
    public const string SupplierNoticePublish      = "supplier-notice.publish";
    public const string SupplierNoticeDelete       = "supplier-notice.delete";
    public const string SupplierSpecView           = "supplier-spec.view";
    public const string SupplierSpecEdit           = "supplier-spec.edit";
    public const string SupplierSpecPublish        = "supplier-spec.publish";
    public const string SupplierSpecDelete         = "supplier-spec.delete";
    public const string SupplierDownloadView       = "supplier-download.view";
    public const string SupplierDownloadEdit       = "supplier-download.edit";
    public const string SupplierDownloadPublish    = "supplier-download.publish";
    public const string SupplierDownloadDelete     = "supplier-download.delete";

    // ── 26 供應商帳號（2026-12-18）：沒有上下架，三個動作 ────────────────
    public const string SupplierAccountView        = "supplier-account.view";
    public const string SupplierAccountEdit        = "supplier-account.edit";
    public const string SupplierAccountDelete      = "supplier-account.delete";

    // ── 15 固定頁：29 筆是寫死對應前台路由的，刪掉那一頁就沒有 SEO 設定可讀，
    //    故 page.delete 只給 SuperAdmin（2026-09-09）──
    public const string PageView                   = "page.view";
    public const string PageEdit                   = "page.edit";
    public const string PageDelete                 = "page.delete";

    // ── 16 轉址 ──
    public const string RedirectView               = "redirect.view";
    public const string RedirectEdit               = "redirect.edit";
    public const string RedirectDelete             = "redirect.delete";
    public const string RedirectExport             = "redirect.export";

    // ── 17 報價：download／export／delete 僅 SuperAdmin ──
    public const string QuoteView                  = "quote.view";
    public const string QuoteEdit                  = "quote.edit";
    public const string QuoteDownload              = "quote.download";
    public const string QuoteExport                = "quote.export";
    public const string QuoteDelete                = "quote.delete";

    // ── 18 聯絡訊息：delete 同報價，僅 SuperAdmin ──
    public const string ContactView                = "contact.view";
    public const string ContactEdit                = "contact.edit";
    public const string ContactDelete              = "contact.delete";

    // 19 會員／20 訂單已於 2026-09-06 移出專案範圍，編號不再使用。

    // ── 21 網站設定 ──
    public const string SettingView                = "setting.view";
    public const string SettingEdit                = "setting.edit";

    // ── 22 分類 ──
    public const string TagView                    = "tag.view";
    public const string TagEdit                    = "tag.edit";
    public const string TagDelete                  = "tag.delete";
    public const string CategoryView               = "category.view";
    public const string CategoryEdit               = "category.edit";
    public const string CategoryDelete             = "category.delete";

    // ── 23 管理員與角色 ──
    public const string AdminView                  = "admin.view";
    public const string AdminEdit                  = "admin.edit";
    public const string AdminDelete                = "admin.delete";

    // ── 24 操作紀錄：resend 為 EmailLog 重寄 ──
    public const string AuditView                  = "audit.view";
    public const string AuditResend                = "audit.resend";


    /// <summary>全部 84 個權限碼（SuperAdmin 的授權範圍）。</summary>

    public static readonly IReadOnlySet<string> All = new HashSet<string>(StringComparer.Ordinal)
    {
        HomeBannerView, HomeBannerEdit, HomeBannerPublish, HomeBannerDelete,
        SolutionView, SolutionEdit, SolutionPublish, SolutionDelete,
        ProjectView, ProjectEdit, ProjectPublish, ProjectDelete,
        NewsView, NewsEdit, NewsPublish, NewsDelete,
        VlogView, VlogEdit, VlogPublish, VlogDelete,
        FaqView, FaqEdit, FaqPublish, FaqDelete,
        TrendView, TrendEdit, TrendPublish, TrendDelete,
        CertificationView, CertificationEdit, CertificationPublish, CertificationDelete,
        ClientView, ClientEdit, ClientPublish, ClientDelete,
        FacilityView, FacilityEdit, FacilityPublish, FacilityDelete,
        JobView, JobEdit, JobPublish, JobDelete,
        SupplierNoticeView, SupplierNoticeEdit, SupplierNoticePublish, SupplierNoticeDelete,
        SupplierSpecView, SupplierSpecEdit, SupplierSpecPublish, SupplierSpecDelete,
        SupplierDownloadView, SupplierDownloadEdit, SupplierDownloadPublish, SupplierDownloadDelete,
        PageView, PageEdit, PageDelete, RedirectView,
        RedirectEdit, RedirectDelete, RedirectExport, QuoteView,
        QuoteEdit, QuoteDownload, QuoteExport, QuoteDelete,
        ContactView, ContactEdit, ContactDelete,
        SettingView, SettingEdit, TagView, TagEdit,
        TagDelete, CategoryView, CategoryEdit, CategoryDelete,
        AdminView, AdminEdit, AdminDelete, AuditView,
        AuditResend, SupplierAccountView, SupplierAccountEdit, SupplierAccountDelete,

    };
}

/// <summary>角色代碼（db/seed/100_role.sql，三個皆為 IsSystem）。</summary>
public static class RoleCodes
{
    public const string SuperAdmin = "SuperAdmin";   // 超級管理員
    public const string Editor     = "Editor";       // 內容編輯
    public const string Viewer     = "Viewer";       // 檢視者
}

/// <summary>九種 CategoryType（docs/08 §4.1 ＝ db/seed/120_category.sql，共 44 筆分類）。</summary>
public static class CategoryTypes
{
    public const string Certification  = "Certification";
    public const string Facility       = "Facility";
    public const string Faq            = "Faq";
    public const string Industry       = "Industry";
    public const string News           = "News";
    public const string Project        = "Project";
    public const string QuoteMaterial  = "QuoteMaterial";
    public const string SupplierNotice = "SupplierNotice";
    public const string Vlog           = "Vlog";

    public static readonly IReadOnlySet<string> All = new HashSet<string>(StringComparer.Ordinal)
    {
        Certification, Facility, Faq, Industry, News,
        Project, QuoteMaterial, SupplierNotice, Vlog,
    };
}

/// <summary>
/// 29 個固定頁 key（docs/08 §6.4 ＝ db/seed/140_page.sql）。
/// 固定頁不可增刪，Id 亦固定，供 <c>GET /pages/{pageKey}</c> 使用。
/// </summary>
public static class PageKeys
{
    public const string Home                 = "home";
    public const string AboutHub             = "about-hub";
    public const string AboutDifference      = "about-difference";
    public const string AboutBenefits        = "about-benefits";
    public const string AboutCertifications  = "about-certifications";
    public const string Facility             = "facility";
    public const string FacilityPrePress     = "facility-pre-press";
    public const string FacilityEcoPrinting  = "facility-eco-printing";
    public const string FacilityPostPress    = "facility-post-press";
    public const string FacilityQuality      = "facility-quality";
    public const string FacilityTour         = "facility-tour";
    public const string Solutions            = "solutions";
    public const string Projects             = "projects";
    public const string SustainabilityHub    = "sustainability-hub";
    public const string GreenOurAdvantage    = "green-our-advantage";
    public const string GreenCarbon          = "green-carbon";
    public const string GreenMaterials       = "green-materials";
    public const string GreenEsg             = "green-esg";
    public const string GreenCsr             = "green-csr";          // 預留，待客戶確認（IsIndexable = 0）
    public const string Insights             = "insights";
    public const string NewsList             = "news-list";
    public const string GreenVlog            = "green-vlog";
    public const string Faq                  = "faq";
    public const string IndustryTrends       = "industry-trends";
    public const string Careers              = "careers";
    public const string SupplierArea         = "supplier-area";
    public const string Contact              = "contact";
    public const string GetAQuote            = "get-a-quote";
    public const string PrivacyLegal         = "privacy-legal";

    public static readonly IReadOnlySet<string> All = new HashSet<string>(StringComparer.Ordinal)
    {
        Home, AboutHub, AboutDifference, AboutBenefits, AboutCertifications,
        Facility, FacilityPrePress, FacilityEcoPrinting, FacilityPostPress, FacilityQuality,
        FacilityTour, Solutions, Projects, SustainabilityHub, GreenOurAdvantage,
        GreenCarbon, GreenMaterials, GreenEsg, GreenCsr, Insights,
        NewsList, GreenVlog, Faq, IndustryTrends, Careers,
        SupplierArea, Contact, GetAQuote, PrivacyLegal,
    };
}

/// <summary>
/// 開放「頁面文字」覆寫的固定頁：2026-09-24 起為所有有前台路由的固定頁（原本只有 About Us 五頁）。
/// <para>
/// 前台要同時接線（該頁以 <c>&lt;T overrides&gt;</c> 包起來），後台才有意義；
/// 三邊要一致：這裡、<c>apps/web/scripts/extract-page-texts.mjs</c> 的 PAGES、以及前台那幾頁
/// （由 build-pages.mjs 產生的頁自動接線，HAND_MAINTAINED 的頁手動接）。
/// <c>green-csr</c> 沒有前台路由，不開放。
/// </para>
/// </summary>
public static class PageTextPages
{
    public static readonly IReadOnlySet<string> All = new HashSet<string>(
        PageKeys.All.Where(k => k != PageKeys.GreenCsr), StringComparer.Ordinal);

    /// <summary>與前台 <c>translate.tsx</c> 的 <c>norm()</c> 相同：連續空白（含 NBSP）壓成一格、去頭尾。</summary>
    public static string Normalize(string s) =>
        System.Text.RegularExpressions.Regex.Replace(s, @"\s+", " ").Trim();

    public static string Hash(string normalized) =>
        Convert.ToHexStringLower(System.Security.Cryptography.SHA256.HashData(
            System.Text.Encoding.UTF8.GetBytes(normalized)));
}

/// <summary>
/// 有 YouTube 影片的固定頁（後台單元 15 的「頁面影片」欄位只在這幾頁出現）。
/// <para>
/// 影片原本放在網站設定（<c>video.*</c>，2026-10-07 早上），同一天搬到這裡：
/// 編輯要改一頁的東西，應該都在那一頁的編輯畫面裡，不必再去另一個單元找。
/// 前台要同時接線（該頁讀 <c>PageDto.YoutubeId</c>）；三邊要一致：這裡、
/// <c>apps/admin/scripts/build-seed.mjs</c> 的 VIDEO_PAGES、以及前台那兩頁。
/// </para>
/// <para>
/// 2026-10-25 起影片分語系（<c>PageI18n.YoutubeId</c>）：關於我們中英各一支；
/// 工廠導覽只有中文版是影片，英文版是相簿（<see cref="PageGalleryPages"/>；2026-11-13 起中文版影片下方也有相簿）。
/// </para>
/// </summary>
public static class PageVideoPages
{
    /// <summary>頁面 → 有影片的語系。後台只在這些語系分頁顯示「頁面影片」，別的語系送來的值忽略。</summary>
    public static readonly IReadOnlyDictionary<string, string[]> LangsByPage = new Dictionary<string, string[]>(StringComparer.Ordinal)
    {
        [PageKeys.AboutHub]     = [Langs.Zh, Langs.En],
        [PageKeys.FacilityTour] = [Langs.Zh],
    };

    public static readonly IReadOnlySet<string> All = new HashSet<string>(LangsByPage.Keys, StringComparer.Ordinal);

    public static string[] LangsOf(string pageKey) => LangsByPage.TryGetValue(pageKey, out var langs) ? langs : [];

    public static bool Has(string pageKey, string lang) => LangsOf(pageKey).Contains(lang);

    /// <summary>
    /// 貼上的網址 → YouTube 影片 ID（與 <c>Vlog.YoutubeId</c> 同一個做法）；空值回 null。
    /// <para>
    /// 後台欄位貼網址時已經抽過一次 ID，這裡再抽一次是因為 API 不能假設呼叫端是那個表單：
    /// 存進去的值會被前台組進 iframe 的 <c>src</c>，只收 ID 的字元集，就不會有別的東西混進頁面。
    /// 規則與後台 <c>extractYoutubeId</c>（components/fields.tsx）相同。
    /// </para>
    /// </summary>
    public static string? ParseYoutubeId(string? value)
    {
        if (string.IsNullOrWhiteSpace(value)) return null;

        var text = value.Trim();
        var m = System.Text.RegularExpressions.Regex.Match(text,
            @"(?:youtube(?:-nocookie)?\.com/(?:watch\?(?:.*&)?v=|embed/|shorts/|live/|vi?/)|youtu\.be/)([\w-]{6,20})");
        var id = m.Success ? m.Groups[1].Value : text;

        if (!System.Text.RegularExpressions.Regex.IsMatch(id, @"^[\w-]{6,20}$"))
            throw AppException.BadRequest(ErrorCodes.ValidationFormat,
                "影片請貼 YouTube 影片網址（例如 https://www.youtube.com/watch?v=…）。");

        return id;
    }
}

/// <summary>
/// 有「相簿照片」的固定頁與語系（後台單元 15 該語系分頁的欄位只在這裡列出的出現，2026-10-25）。
/// <para>
/// 工廠導覽：英文版是相簿（一排四張縮圖、點開燈箱）；中文版是影片（<see cref="PageVideoPages"/>），
/// 2026-11-13 起影片下方也放同一種相簿。
/// Projects（2026-11-16）：產業圖示下方的橫幅改成可放多張，前台依序由上而下整張顯示，不做輪播
/// （原本是 <see cref="PageMidBannerPages"/> 的一格）。
/// 兩個語系各存各的一組照片與替代文字。
/// 照片原本借用單元 10 的「參觀」分類，同日搬到這裡——編輯要改一頁的東西，應該都在那一頁裡。
/// 三邊要一致：這裡、<c>apps/admin/scripts/build-seed.mjs</c> 的 GALLERY_PAGES、以及前台那一頁。
/// </para>
/// </summary>
public static class PageGalleryPages
{
    public const int MaxImages = 20;

    public static readonly IReadOnlyDictionary<string, string[]> LangsByPage = new Dictionary<string, string[]>(StringComparer.Ordinal)
    {
        [PageKeys.FacilityTour] = [Langs.Zh, Langs.En],
        [PageKeys.Projects]     = [Langs.Zh, Langs.En],
    };

    public static string[] LangsOf(string pageKey) => LangsByPage.TryGetValue(pageKey, out var langs) ? langs : [];

    public static bool Has(string pageKey, string lang) => LangsOf(pageKey).Contains(lang);
}

/// <summary>
/// 頂部有橫幅大圖（<c>.fac-banner</c>）的固定頁（後台單元 15 的「頂部橫幅」欄位只在這幾頁出現）。
/// <para>
/// 首頁的輪播不算在內，那是 01 首頁 Banner 單元。圖的替代文字不另開欄位：它本來就在
/// 「頁面文字」裡，可逐語系修改。
/// 三邊要一致：這裡、<c>apps/admin/scripts/build-seed.mjs</c> 的 BANNER_PAGES、以及前台那幾頁
/// （<c>bannerSrc(page, …)</c>；由 build-pages.mjs 產生的頁自動接線）。
/// </para>
/// </summary>
public static class PageBannerPages
{
    public static readonly IReadOnlySet<string> All = new HashSet<string>(
    [
        PageKeys.AboutHub, PageKeys.AboutDifference, PageKeys.AboutBenefits, PageKeys.AboutCertifications,
        PageKeys.Facility, PageKeys.FacilityPrePress, PageKeys.FacilityEcoPrinting, PageKeys.FacilityPostPress,
        PageKeys.FacilityQuality, PageKeys.FacilityTour, PageKeys.Solutions, PageKeys.SustainabilityHub,
        PageKeys.GreenOurAdvantage, PageKeys.GreenCarbon, PageKeys.GreenMaterials, PageKeys.GreenEsg,
        PageKeys.Insights, PageKeys.NewsList, PageKeys.IndustryTrends, PageKeys.Careers,
        PageKeys.Projects,   // 客戶 2026-11-11 新增
    ], StringComparer.Ordinal);
}

/// <summary>
/// 頁面中段有橫幅圖（不緊接 header 的 <c>.fac-banner</c>）的固定頁 → 張數（後台單元 15 的
/// 「中段橫幅 1～N」欄位只在這幾頁、依張數出現）。最多 <see cref="MaxSlots"/> 張，對應
/// <c>Page.MidBanner1ImagePath</c>～<c>MidBanner4ImagePath</c>，依頁面由上而下排。
/// <para>
/// 與頂部橫幅同一個做法：替代文字不另開欄位，在「頁面文字」裡改；清空 → 前台那個區塊不顯示。
/// 三邊要一致：這裡、<c>apps/admin/scripts/build-seed.mjs</c> 的 MID_BANNER_PAGES、以及前台那幾頁
/// （<c>midBannerSrc(page, n, …)</c>；由 build-pages.mjs 產生的頁自動接線）。
/// </para>
/// </summary>
public static class PageMidBannerPages
{
    public const int MaxSlots = 4;

    public static readonly IReadOnlyDictionary<string, int> Count = new Dictionary<string, int>(StringComparer.Ordinal)
    {
        [PageKeys.AboutHub]            = 3,
        [PageKeys.AboutDifference]     = 1,
        [PageKeys.AboutBenefits]       = 1,
        [PageKeys.AboutCertifications] = 1,
        // facility 的 Factory Tour 區塊客戶 2026-12-11 移除，那張全幅照跟著拿掉
        [PageKeys.FacilityTour]        = 2,
        [PageKeys.Solutions]           = 1,   // Projects 區塊那張
        [PageKeys.SustainabilityHub]   = 4,
        // 綠色永續四個子頁各 2 張，放在內容中間（2026-12-09 Figma #39）
        [PageKeys.GreenOurAdvantage]   = 2,
        [PageKeys.GreenCarbon]         = 2,   // 第 2 張在「水資源」與績效表之間
        [PageKeys.GreenMaterials]      = 2,
        [PageKeys.GreenEsg]            = 2,
        // Projects 產業圖示下方那張（客戶 2026-11-11 新增）2026-11-16 改成多張，搬到 PageGalleryPages
    };

    public static int Of(string pageKey) => Count.TryGetValue(pageKey, out var n) ? n : 0;
}

/// <summary>EmailLog.MailType 的值域（docs/08 §4.14）。重寄靠它決定要從哪張表重組內容。</summary>
public static class MailTypes
{
    public const string QuoteNotify   = "QuoteNotify";    // 報價 → NTI 內部
    public const string QuoteConfirm  = "QuoteConfirm";   // 報價 → 填表客戶
    public const string ContactNotify = "ContactNotify";  // 聯絡 → NTI 內部
}

/// <summary>報價單狀態（docs/03 §3）。</summary>
public static class QuoteStatuses
{
    public const string New        = "New";
    public const string InProgress = "InProgress";
    public const string Quoted     = "Quoted";
    public const string Closed     = "Closed";
    public const string Spam       = "Spam";
}

/// <summary>聯絡訊息狀態（docs/03 §3）。</summary>
public static class ContactStatuses
{
    public const string New     = "New";
    public const string Replied = "Replied";
    public const string Closed  = "Closed";
    public const string Spam    = "Spam";
}

/// <summary>語系值域（docs/08 §2.5）。缺語系不 fallback。</summary>
public static class Langs
{
    public const string Zh = "zh";
    public const string En = "en";

    public static readonly IReadOnlySet<string> All = new HashSet<string>(StringComparer.Ordinal) { Zh, En };
}

/// <summary>
/// JWT audience（docs/10 §7.2）。目前只有後台一套身分——前台全站匿名，沒有會員系統。
/// </summary>
public static class TokenAudiences
{
    public const string Admin = "nti-admin";

    /// <summary>供應商專區（2026-12-18）。與後台互不通用：供應商 token 打 /admin/* 一律 401。</summary>
    public const string Supplier = "nti-supplier";
}

/// <summary>前台會讀、後端也要判斷的設定 key。</summary>
public static class SiteSettingKeys
{
    /// <summary>供應商專區開關（docs/09 §21）。值為 <c>"true"</c> 才算開啟。</summary>
    public const string SupplierEnabled = "supplier.enabled";
}
