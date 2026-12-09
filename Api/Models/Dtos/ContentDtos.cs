namespace Nti.Api.Models.Dtos;

/// <summary>首頁 Banner（後台單元 01）。</summary>
public sealed class HomeBannerDto
{
    public int     Id              { get; set; }
    public string  ImagePath       { get; set; } = null!;
    public string? ImagePathMobile { get; set; }
    public string  MediaType       { get; set; } = null!;
    public string? VideoPath       { get; set; }
    public string? LinkUrl         { get; set; }
    public bool    OpenInNewTab    { get; set; }
    public int     SortOrder       { get; set; }
    public string  ImageAlt        { get; set; } = null!;
    public string? Title           { get; set; }
    public string? Caption         { get; set; }
}

/// <summary>方案卡（後台單元 02）。首頁 Printing Solutions 四張卡與 solutions 列表共用。</summary>
public sealed class SolutionListDto
{
    public int     Id             { get; set; }
    public string  Code           { get; set; } = null!;
    public string  CoverImagePath { get; set; } = null!;
    public int     SortOrder      { get; set; }
    public string  Name           { get; set; } = null!;
    public string  H1             { get; set; } = null!;
    public string? Summary        { get; set; }
    public string  CoverAlt       { get; set; } = null!;
    public string  Slug           { get; set; } = null!;
}

/// <summary>方案詳細頁：列表欄位 + 導言 + 品項卡 + SEO。</summary>
public sealed class SolutionDetailDto
{
    public int     Id             { get; set; }
    public string  Code           { get; set; } = null!;
    public string  CoverImagePath { get; set; } = null!;
    public string  Name           { get; set; } = null!;
    public string  H1             { get; set; } = null!;
    public string? Summary        { get; set; }
    public string? IntroHtml      { get; set; }
    public string  CoverAlt       { get; set; } = null!;

    public SeoDto                 Seo   { get; set; } = null!;
    public IEnumerable<SolutionItemDto> Items { get; set; } = [];
}

public sealed class SolutionItemDto
{
    public int     Id          { get; set; }
    public string  ImagePath   { get; set; } = null!;
    public int     SortOrder   { get; set; }
    public string  Name        { get; set; } = null!;
    public string? Description { get; set; }
    public string  ImageAlt    { get; set; } = null!;
}

/// <summary>案例實績（後台單元 03）。無詳細頁，卡片即完整內容。</summary>
public sealed class ProjectDto
{
    public int     Id           { get; set; }
    public int     CategoryId   { get; set; }
    public string  CategoryCode { get; set; } = null!;
    public string  CategoryName { get; set; } = null!;
    public string  ImagePath    { get; set; } = null!;
    public string? VideoUrl     { get; set; }
    public string? StatValue    { get; set; }
    public int     SortOrder    { get; set; }
    public string  Title        { get; set; } = null!;
    public string? Summary      { get; set; }
    public string? StatLabel    { get; set; }
    public string  ImageAlt     { get; set; } = null!;
}

/// <summary>最新消息列表（後台單元 04）。</summary>
public sealed class NewsListDto
{
    public int      Id             { get; set; }
    public int      CategoryId     { get; set; }
    public string   CategoryCode   { get; set; } = null!;
    public string   CategoryName   { get; set; } = null!;
    public DateOnly PublishDate    { get; set; }
    public string   CoverImagePath { get; set; } = null!;
    public bool     IsFeaturedHome { get; set; }
    public string   Title          { get; set; } = null!;
    public string?  Summary        { get; set; }
    public string   CoverAlt       { get; set; } = null!;
    public string   Slug           { get; set; } = null!;
}

/// <summary>最新消息詳細頁。</summary>
public sealed class NewsDetailDto
{
    public int      Id             { get; set; }
    public int      CategoryId     { get; set; }
    public string   CategoryCode   { get; set; } = null!;
    public string   CategoryName   { get; set; } = null!;
    public DateOnly PublishDate    { get; set; }
    public string   CoverImagePath { get; set; } = null!;
    public string   Title          { get; set; } = null!;
    public string?  Summary        { get; set; }
    public string   BodyHtml       { get; set; } = null!;
    public string   CoverAlt       { get; set; } = null!;

    /// <summary>這篇的標籤（前台詳細頁列出，連到 <c>/{lang}/news/tag/{slug}</c>）。</summary>
    public IReadOnlyList<TagDto> Tags { get; set; } = [];

    public SeoDto   Seo            { get; set; } = null!;
}

/// <summary>
/// 消息標籤（後台單元 25）。<c>Slug</c> 不分語系、<c>Name</c> 分語系，理由見
/// <c>Models/Entities/Tag.cs</c>。<c>NewsCount</c> 只在標籤清單端點有值，
/// 詳細頁帶出來的標籤不算數量（省一次 join，畫面上也用不到）。
/// </summary>
public sealed class TagDto
{
    public int    Id        { get; set; }
    public string Slug      { get; set; } = null!;
    public string Name      { get; set; } = null!;
    public int    NewsCount { get; set; }
}

/// <summary>Green Vlog（後台單元 05）。無詳細頁，外連 YouTube。</summary>
public sealed class VlogDto
{
    public int     Id                { get; set; }
    public int     CategoryId        { get; set; }
    public string  CategoryCode      { get; set; } = null!;
    public string  CategoryName      { get; set; } = null!;
    public string  YoutubeId         { get; set; } = null!;
    public string? ThumbOverridePath { get; set; }
    public bool    IsMainFeature     { get; set; }
    public int     SortOrder         { get; set; }
    public string  Title             { get; set; } = null!;
    public string? Description       { get; set; }
}

/// <summary>常見問題（後台單元 06）。分類可為空——faq 頁的「未分組」區塊。</summary>
public sealed class FaqDto
{
    public int     Id           { get; set; }
    public int?    CategoryId   { get; set; }
    public string? CategoryCode { get; set; }
    public string? CategoryName { get; set; }
    public int     SortOrder    { get; set; }
    public string  Question     { get; set; } = null!;
    public string  AnswerHtml   { get; set; } = null!;
}

/// <summary>產業趨勢清單（後台單元 07）。清單只要卡片用的欄位，內文在詳細頁才取。</summary>
public sealed class IndustryTrendDto
{
    public int     Id        { get; set; }
    public int     SortOrder { get; set; }
    public string  Title     { get; set; } = null!;
    public string? Summary   { get; set; }
    public string  Slug      { get; set; } = null!;
    public string? CoverImagePath { get; set; }   // 未填時回社群分享圖（COALESCE），兩者皆空為 NULL
}

/// <summary>產業趨勢詳細頁（<c>/{lang}/printing-trends/{slug}</c>）。</summary>
public sealed class IndustryTrendDetailDto
{
    public int     Id       { get; set; }
    public string  Title    { get; set; } = null!;
    public string? Summary  { get; set; }
    public string  BodyHtml { get; set; } = null!;
    public SeoDto  Seo      { get; set; } = null!;
}

/// <summary>認證／夥伴／獎項（後台單元 08）。</summary>
public sealed class CertificationDto
{
    public int     Id           { get; set; }
    public int?    CategoryId   { get; set; }
    public string? CategoryCode { get; set; }
    public string? CategoryName { get; set; }
    /// <summary>認證頁區塊（2026-11-11 起）；NULL＝沿用 Category</summary>
    public string? PageCategoryCode { get; set; }
    public string? PageCategoryName { get; set; }
    public string  LogoPath     { get; set; } = null!;
    public string? LinkUrl      { get; set; }
    public bool    ShowOnHome   { get; set; }
    public bool    ShowInDetailList { get; set; }
    public int     SortOrder    { get; set; }
    public string  Name         { get; set; } = null!;
    public string? ShortName    { get; set; }
    public string? Description  { get; set; }
    public string  LogoAlt      { get; set; } = null!;
    public string? CertificateNo { get; set; }
    public DateOnly? CertifiedDate { get; set; }
    public DateOnly? LastAuditDate { get; set; }
}

/// <summary>認證頁的文字清單項目（單元 08 附屬清單）。<see cref="Section"/>：management／quality／material／building／membership／award／partner。</summary>
public sealed class CertificationListItemDto
{
    public int     Id          { get; set; }
    public int     CategoryId   { get; set; }
    public string  SectionCode  { get; set; } = null!;   // 區塊分類的代號（management／quality…）
    public string  SectionTitle { get; set; } = null!;   // 區塊分類該語系的名稱＝前台大標
    public int     SortOrder    { get; set; }
    public string  Title       { get; set; } = null!;
    public string? Description { get; set; }
    public short?  Year        { get; set; }
    public string? LinkUrl     { get; set; }
}

/// <summary>碳效率頁績效表的一列（單元 08 附屬清單）。</summary>
public sealed class PerformanceMetricDto
{
    public int    Id        { get; set; }
    public int    SortOrder { get; set; }
    public string Indicator { get; set; } = null!;
    public string Period    { get; set; } = null!;
    public string Result    { get; set; } = null!;
}

/// <summary>ESG 頁「南台彩藝永續目標」表的一列（單元 08 附屬清單）。</summary>
public sealed class SustainabilityGoalDto
{
    public int    Id        { get; set; }
    public int    SortOrder { get; set; }
    public string Goal      { get; set; } = null!;
    public string Timeline  { get; set; } = null!;
}

/// <summary>客戶 logo（後台單元 09）。品牌名不翻譯，<see cref="Name"/> 同時作為 alt。</summary>
public sealed class ClientLogoDto
{
    public int     Id        { get; set; }
    public string  Name      { get; set; } = null!;
    public string  LogoPath  { get; set; } = null!;
    public string? LinkUrl   { get; set; }
    public int     SortOrder { get; set; }
}

/// <summary>設備卡（後台單元 10）。<see cref="CategoryCode"/> 即 facility 的五個子頁。</summary>
public sealed class FacilityItemDto
{
    public int     Id           { get; set; }
    public int     CategoryId   { get; set; }
    public string  CategoryCode { get; set; } = null!;
    public string  CategoryName { get; set; } = null!;
    public string  ImagePath    { get; set; } = null!;
    public int     SortOrder    { get; set; }
    public string  Name         { get; set; } = null!;
    public string? Description  { get; set; }
    public string  ImageAlt     { get; set; } = null!;
}

/// <summary>職缺（後台單元 11）。</summary>
public sealed class JobPostingDto
{
    public int     Id              { get; set; }
    public int     SortOrder       { get; set; }
    public string  Title           { get; set; } = null!;
    public string? Location        { get; set; }
    public string  DescriptionHtml { get; set; } = null!;
}
