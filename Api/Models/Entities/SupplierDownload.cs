namespace Nti.Api.Models.Entities;

/// <summary>
/// 供應商下載（docs/08 §4.10，後台單元 14）。
/// <para>
/// 2026-12-18 起要登入才下載得到：檔案放在私有容器 <c>supplier-files</c>（不是 <c>media</c>，
/// 公開的 <c>/files/media</c> 代理拿不到），<see cref="SupplierAccountId"/> 決定給誰。
/// </para>
/// </summary>
public sealed class SupplierDownload : IAuditable
{
    public int    Id            { get; set; }
    public string FilePath      { get; set; } = null!;
    public string FileExt       { get; set; } = null!;  // 自動帶入，前台顯示 PDF/XLSX 標籤
    public long   FileSizeBytes { get; set; }           // 自動帶入，前台格式化為 2.4 MB
    public int    DownloadCount { get; set; }

    /// <summary>給哪一家供應商；<c>null</c>＝全部供應商共用。</summary>
    public int?   SupplierAccountId { get; set; }
    public int    SortOrder     { get; set; }
    public bool   IsPublished   { get; set; } = true;

    public DateTime  CreatedAt { get; set; }
    public int?      CreatedBy { get; set; }
    public DateTime? UpdatedAt { get; set; }
    public int?      UpdatedBy { get; set; }
    public bool      IsDeleted { get; set; }
}

public sealed class SupplierDownloadI18n : II18n
{
    public int    SupplierDownloadId { get; set; }
    public string Lang               { get; set; } = null!;
    public string Name               { get; set; } = null!;
}
