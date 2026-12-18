namespace Nti.Api.Models.Entities;

/// <summary>
/// 後台登入與改密碼的失敗紀錄，只給頻率限制用（docs/10 §9.6）。
/// <para>
/// 只記失敗、不記成功：成功的登入不該消耗配額，同一個 NAT 後面的同仁才不會互相擠掉。
/// 鍵是 IP（登入）或帳號（改密碼，需已持有有效 token），不做「鎖帳號」——
/// 那等於開放對帳號的阻斷服務（2026-09-09 已拿掉的理由）。
/// </para>
/// <para>紀錄只需要最近 15 分鐘；寫入時順手清掉一天前的，不另排程。</para>
/// </summary>
public sealed class AdminLoginFailure
{
    public long     Id          { get; set; }
    public string   Kind        { get; set; } = null!;   // Login|ChangePassword|SupplierLogin
    public string?  SourceIp    { get; set; }
    public string   Username    { get; set; } = null!;
    public DateTime AttemptedAt { get; set; }
}

public static class AdminLoginFailureKinds
{
    public const string Login          = "Login";
    public const string ChangePassword = "ChangePassword";

    /// <summary>供應商登入（2026-12-18）：與後台登入分開計數，互不佔配額。</summary>
    public const string SupplierLogin  = "SupplierLogin";
}
