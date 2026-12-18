namespace Nti.Api.Models.Dtos;

/// <summary>供應商公告（後台單元 12）。</summary>
public sealed class SupplierNoticeDto
{
    public int      Id             { get; set; }
    public int      CategoryId     { get; set; }
    public string   CategoryCode   { get; set; } = null!;
    public string   CategoryName   { get; set; } = null!;
    public DateOnly NoticeDate     { get; set; }
    public string?  AttachmentPath { get; set; }
    public string   Title          { get; set; } = null!;
    public string?  BodyHtml       { get; set; }
}

/// <summary>供應商規範（後台單元 13）。</summary>
public sealed class SupplierSpecDto
{
    public int    Id          { get; set; }
    public int    SortOrder   { get; set; }
    public string Title       { get; set; } = null!;
    public string Description { get; set; } = null!;
}

/// <summary>
/// 供應商下載（後台單元 14）。
/// <para>
/// <see cref="FilePath"/> 只給後端取檔用，不序列化出去：檔案在私有容器 <c>supplier-files</c>，
/// 前台一律經 <c>GET /supplier/downloads/{id}/file</c>（要供應商 token、對象相符）取得。
/// </para>
/// </summary>
public sealed class SupplierDownloadDto
{
    public int    Id            { get; set; }
    [System.Text.Json.Serialization.JsonIgnore]
    public string FilePath      { get; set; } = null!;
    public string FileExt       { get; set; } = null!;
    public long   FileSizeBytes { get; set; }
    public int    DownloadCount { get; set; }
    public int    SortOrder     { get; set; }
    public string Name          { get; set; } = null!;

    /// <summary>true＝全部供應商共用；false＝本帳號的專屬檔案。前台可分兩區顯示。</summary>
    public bool   Shared        { get; set; }
}

/// <summary>目前登入的供應商（<c>GET /supplier/me</c>）。</summary>
public sealed class SupplierMeDto
{
    public int    Id          { get; set; }
    public string Username    { get; set; } = null!;
    public string CompanyName { get; set; } = null!;
}
