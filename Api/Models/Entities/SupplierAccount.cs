namespace Nti.Api.Models.Entities;

/// <summary>
/// 供應商帳號（docs/08 §4.10.1，後台單元 26；2026-12-18 客戶定案：每家供應商一組帳號）。
/// <para>
/// 做法刻意對齊 <see cref="AdminUser"/>：密碼由 NTI 在後台直接設定、系統不寄信、
/// 登入失敗不鎖帳號（暴力破解由登入端點的 reCAPTCHA v3＋IP 頻率限制擋）。
/// </para>
/// </summary>
public sealed class SupplierAccount : IAuditable
{
    public int       Id           { get; set; }

    /// <summary>登入帳號。不限 email 格式、建立後唯讀（下載紀錄要對得回同一家），唯一。</summary>
    public string    Username     { get; set; } = null!;
    public string    PasswordHash { get; set; } = null!;

    /// <summary>後台清單與單元 14「對象」下拉顯示這個；前台登入後顯示在專區頁首。</summary>
    public string    CompanyName  { get; set; } = null!;
    public string?   ContactName  { get; set; }

    /// <summary>聯絡用，與登入無關，系統不寄信。</summary>
    public string?   Email        { get; set; }
    public string?   Note         { get; set; }
    public bool      IsActive     { get; set; } = true;
    public DateTime? LastLoginAt  { get; set; }

    /// <summary>
    /// token 版本，同 <see cref="AdminUser.TokenVersion"/>：重設密碼、停用時 +1，
    /// 已登入的 session 下一個請求就失效。
    /// </summary>
    public int       TokenVersion { get; set; }

    public DateTime  CreatedAt { get; set; }
    public int?      CreatedBy { get; set; }
    public DateTime? UpdatedAt { get; set; }
    public int?      UpdatedBy { get; set; }
    public bool      IsDeleted { get; set; }
}

/// <summary>
/// 供應商下載紀錄（docs/08 §4.10.1）：誰、什麼時候、從哪個 IP 下載了哪份檔案。
/// 檔案刪除時紀錄一起刪（CASCADE）；帳號刪除時由 handler 先刪紀錄。
/// </summary>
public sealed class SupplierDownloadLog
{
    public long     Id                 { get; set; }
    public int      SupplierDownloadId { get; set; }
    public int      SupplierAccountId  { get; set; }
    public DateTime DownloadedAt       { get; set; }
    public string?  Ip                 { get; set; }
}
