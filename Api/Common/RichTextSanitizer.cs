using AngleSharp.Css.Dom;
using Ganss.Xss;

namespace Nti.Api.Common;

/// <summary>
/// 富文本的伺服器端白名單清洗（docs/09 §5.5）。
/// <para>
/// 後台編輯器（<c>apps/admin/src/components/fields.tsx</c> 的 <c>sanitizeHtml</c>）只是讓編輯者當下看到結果，
/// 跑在瀏覽器裡，任何持有後台 token 的人直接打 API 就繞過了。前台用 <c>dangerouslySetInnerHTML</c>
/// 原樣輸出，而前台與 <c>/admin/</c> 同源、後台 token 在 localStorage——一段 <c>onerror</c> 就能讓
/// 低權限編輯者偷到超管 token（2026-11-27 弱點掃描）。所以真正的關卡在這裡。
/// </para>
/// <para>白名單與編輯器一致：後台存過的內容本來就符合，清洗對正常資料是 no-op。</para>
/// </summary>
public static class RichTextSanitizer
{
    // 設定建好後不再更動，Sanitize 可多執行緒共用
    private static readonly HtmlSanitizer Sanitizer = new(new HtmlSanitizerOptions
    {
        AllowedTags = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
        {
            "p", "h2", "h3", "h4", "strong", "b", "em", "i", "ul", "ol", "li",
            "a", "blockquote", "img", "figure", "figcaption", "br",
        },
        AllowedAttributes = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
        {
            "href", "target", "rel", "src", "alt",
        },
        // 相對路徑（/zh/...、#anchor）本來就允許；絕對網址只收這幾種，javascript:／data: 一律拿掉
        AllowedSchemes = new HashSet<string>(StringComparer.OrdinalIgnoreCase) { "http", "https", "mailto", "tel" },
        UriAttributes  = new HashSet<string>(StringComparer.OrdinalIgnoreCase) { "href", "src" },
        AllowedCssProperties = new HashSet<string>(),
        AllowedAtRules       = new HashSet<CssRuleType>(),
    });

    public static string? Sanitize(string? html) =>
        string.IsNullOrWhiteSpace(html) ? html : Sanitizer.Sanitize(html);
}
