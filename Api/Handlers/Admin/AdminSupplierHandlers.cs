using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Nti.Api.Common;
using Nti.Api.Data;
using Nti.Api.Models.Entities;
using Nti.Api.Services;

namespace Nti.Api.Handlers.Admin;

/// <summary>
/// 14 supplier-download（docs/09 §14）。CRUD 沿用 <see cref="AdminContentHandler{TEntity, TI18n}"/>，
/// 這裡只補 2026-12-18 登入制帶來的差異：
/// <list type="bullet">
///   <item>清單可依「對象」篩（<c>?supplierAccountId=</c> 數字＝某一家、<c>shared</c>＝全部共用）。</item>
///   <item>「對象」下拉的帳號清單——編輯者不一定有 <c>supplier-account.view</c>，不能叫他去打單元 26。</item>
///   <item>後台下載原檔：檔案在私有容器，後台也不能再用 <c>/files/media</c> 預覽。</item>
///   <item>單檔的下載紀錄。</item>
/// </list>
/// 這三支附屬端點的權限都是 <c>supplier-download.view</c>（Router 的 ContentPermission 對 GET 的規則）。
/// </summary>
public sealed class AdminSupplierDownloadHandler(AppDbContext db, IBlobStorageService blobs)
    : AdminContentHandler<SupplierDownload, SupplierDownloadI18n>(db)
{
    protected override IQueryable<SupplierDownload> FilterList(IQueryable<SupplierDownload> query, HttpRequest req)
    {
        var target = QueryValues.Text(req, "supplierAccountId");
        if (target is null) return query;

        if (string.Equals(target, "shared", StringComparison.OrdinalIgnoreCase))
            return query.Where(d => d.SupplierAccountId == null);

        return int.TryParse(target, out var accountId)
            ? query.Where(d => d.SupplierAccountId == accountId)
            : throw AppException.BadRequest(ErrorCodes.ValidationFormat, "supplierAccountId 必須是數字或 shared。");
    }

    /// <summary><c>GET /admin/supplier-download/accounts</c>：「對象」下拉。停用的也列（舊檔案仍掛著它），前端標「（已停用）」。</summary>
    public async Task<IActionResult> GetAccountOptionsAsync(HttpRequest req)
    {
        var rows = await Db.SupplierAccount.AsNoTracking()
            .Where(a => !a.IsDeleted)
            .OrderBy(a => a.CompanyName)
            .Select(a => new { a.Id, a.CompanyName, a.Username, a.IsActive })
            .ToListAsync();

        CacheControl.NoStore(req.HttpContext.Response);
        return new OkObjectResult(ApiResponse.Ok(rows));
    }

    /// <summary><c>GET /admin/supplier-download/{id}/file</c>：後台下載原檔。不計入下載次數與紀錄（那是供應商的行為紀錄）。</summary>
    public async Task<IActionResult> DownloadFileAsync(HttpRequest req, string rawId)
    {
        var id   = ParseId(rawId);
        var item = await Db.SupplierDownload.AsNoTracking()
            .Where(d => d.Id == id && !d.IsDeleted)
            .Select(d => new
            {
                d.FilePath, d.FileExt,
                Name = Db.SupplierDownloadI18n.Where(i => i.SupplierDownloadId == d.Id)
                         .OrderBy(i => i.Lang == Langs.Zh ? 0 : 1).Select(i => i.Name).FirstOrDefault(),
            })
            .FirstOrDefaultAsync() ?? throw AppException.NotFound("SupplierDownload");

        var file = await blobs.DownloadAsync(UploadRules.Containers.SupplierFiles, item.FilePath)
            ?? throw AppException.NotFound("檔案");

        var headers = req.HttpContext.Response.Headers;
        headers.CacheControl        = "private, no-store";
        headers.XContentTypeOptions = "nosniff";

        return new FileStreamResult(file.Content, UploadRules.MediaContentType(item.FilePath))
        {
            FileDownloadName = SupplierHandler.DownloadName(item.Name ?? "download", item.FileExt),
        };
    }

    /// <summary><c>GET /admin/supplier-download/{id}/logs</c>：這份檔案被哪些供應商下載過，依時間倒序、分頁。</summary>
    public async Task<IActionResult> GetLogsAsync(HttpRequest req, string rawId)
    {
        var id     = ParseId(rawId);
        var paging = Paging.From(req);

        var query = from l in Db.SupplierDownloadLog.AsNoTracking()
                    join a in Db.SupplierAccount.AsNoTracking() on l.SupplierAccountId equals a.Id
                    where l.SupplierDownloadId == id
                    select new SupplierDownloadLogRow
                    {
                        Id = l.Id, DownloadedAt = l.DownloadedAt, Ip = l.Ip,
                        SupplierAccountId = a.Id, CompanyName = a.CompanyName, Username = a.Username,
                    };

        var total = await query.CountAsync();
        var rows  = await query.OrderByDescending(x => x.DownloadedAt).ThenByDescending(x => x.Id)
            .Skip(paging.Skip).Take(paging.PageSize).ToListAsync();

        CacheControl.NoStore(req.HttpContext.Response);
        return new OkObjectResult(ApiResponse.Ok(PagedResult<SupplierDownloadLogRow>.From(rows, total, paging.Page, paging.PageSize)));
    }

    private static int ParseId(string rawId) =>
        int.TryParse(rawId, out var id) ? id : throw AppException.BadRequest(ErrorCodes.ValidationFormat, "id 必須是數字。");
}

/// <summary>
/// 26 supplier-account — 供應商帳號（docs/09 §26，2026-12-18）。
/// <para>
/// 做法刻意對齊 23 管理員（<see cref="AdminAccountHandler"/>）：密碼由 NTI 直接設定、不寄信、
/// 帳號建立後唯讀、登入失敗不鎖帳號。NTI 學一次兩處通用。
/// </para>
/// </summary>
public sealed class AdminSupplierAccountHandler(AppDbContext db, IPasswordHasher hasher)
{
    private const int MinUsernameLength = 3;
    private const int MaxUsernameLength = 80;   // 與 SupplierAccountConfiguration 一致

    public async Task<IActionResult> GetListAsync(HttpRequest req)
    {
        var paging = Paging.From(req);
        var query  = KeywordSearch.Apply(
            db.SupplierAccount.AsNoTracking().Where(a => !a.IsDeleted),
            db.Model.FindEntityType(typeof(SupplierAccount))!,
            QueryValues.Text(req, "keyword"));

        var status = QueryValues.Text(req, "status");
        if (status == "active")   query = query.Where(a => a.IsActive);
        if (status == "inactive") query = query.Where(a => !a.IsActive);

        var total = await query.CountAsync();
        var rows  = await query.OrderBy(a => a.CompanyName).ThenBy(a => a.Id)
            .Skip(paging.Skip).Take(paging.PageSize)
            .Select(a => new
            {
                a.Id, a.Username, a.CompanyName, a.ContactName, a.Email, a.IsActive, a.LastLoginAt, a.CreatedAt,
                fileCount      = db.SupplierDownload.Count(d => d.SupplierAccountId == a.Id && !d.IsDeleted),
                downloadCount  = db.SupplierDownloadLog.Count(l => l.SupplierAccountId == a.Id),
                lastDownloadAt = db.SupplierDownloadLog.Where(l => l.SupplierAccountId == a.Id)
                                   .Max(l => (DateTime?)l.DownloadedAt),
            })
            .ToListAsync();

        CacheControl.NoStore(req.HttpContext.Response);
        return new OkObjectResult(ApiResponse.Ok(new
        {
            items      = rows,
            totalCount = total,
            page       = paging.Page,
            pageSize   = paging.PageSize,
            totalPages = Math.Max(1, (int)Math.Ceiling((double)total / paging.PageSize)),
        }));
    }

    /// <summary>單筆：帳號資料＋這家的專屬檔案（共用檔不列，它們不屬於任何一家）。</summary>
    public async Task<IActionResult> GetByIdAsync(HttpRequest req, string rawId)
    {
        var account = await FindAsync(rawId, tracking: false);

        var files = await db.SupplierDownload.AsNoTracking()
            .Where(d => d.SupplierAccountId == account.Id && !d.IsDeleted)
            .OrderBy(d => d.SortOrder).ThenBy(d => d.Id)
            .Select(d => new
            {
                d.Id, d.FileExt, d.FileSizeBytes, d.DownloadCount, d.IsPublished,
                name = db.SupplierDownloadI18n.Where(i => i.SupplierDownloadId == d.Id)
                         .OrderBy(i => i.Lang == Langs.Zh ? 0 : 1).Select(i => i.Name).FirstOrDefault(),
            })
            .ToListAsync();

        CacheControl.NoStore(req.HttpContext.Response);
        return new OkObjectResult(ApiResponse.Ok(new
        {
            account.Id, account.Username, account.CompanyName, account.ContactName, account.Email,
            account.Note, account.IsActive, account.LastLoginAt, account.CreatedAt,
            files,
        }));
    }

    /// <summary><c>GET /admin/supplier-account/{id}/downloads</c>：這家的下載紀錄（含共用檔），依時間倒序、分頁。</summary>
    public async Task<IActionResult> GetDownloadsAsync(HttpRequest req, string rawId)
    {
        var account = await FindAsync(rawId, tracking: false);
        var paging  = Paging.From(req);

        var query = db.SupplierDownloadLog.AsNoTracking().Where(l => l.SupplierAccountId == account.Id);
        var total = await query.CountAsync();
        var rows  = await query.OrderByDescending(l => l.DownloadedAt).ThenByDescending(l => l.Id)
            .Skip(paging.Skip).Take(paging.PageSize)
            .Select(l => new
            {
                l.Id, l.DownloadedAt, l.Ip, l.SupplierDownloadId,
                shared   = db.SupplierDownload.Where(d => d.Id == l.SupplierDownloadId).Select(d => d.SupplierAccountId == null).FirstOrDefault(),
                fileName = db.SupplierDownloadI18n.Where(i => i.SupplierDownloadId == l.SupplierDownloadId)
                             .OrderBy(i => i.Lang == Langs.Zh ? 0 : 1).Select(i => i.Name).FirstOrDefault(),
            })
            .ToListAsync();

        CacheControl.NoStore(req.HttpContext.Response);
        return new OkObjectResult(ApiResponse.Ok(new
        {
            items      = rows,
            totalCount = total,
            page       = paging.Page,
            pageSize   = paging.PageSize,
            totalPages = Math.Max(1, (int)Math.Ceiling((double)total / paging.PageSize)),
        }));
    }

    public async Task<IActionResult> CreateAsync(HttpRequest req)
    {
        var dto = await req.ReadFromJsonAsync<SupplierAccountUpsertDto>()
            ?? throw AppException.BadRequest(ErrorCodes.ValidationRequired, "缺少內容。");

        if (string.IsNullOrWhiteSpace(dto.Username) || string.IsNullOrWhiteSpace(dto.CompanyName))
            throw AppException.BadRequest(ErrorCodes.ValidationRequired, "username、companyName 為必填。");

        if (string.IsNullOrWhiteSpace(dto.Password))
            throw AppException.BadRequest(ErrorCodes.ValidationRequired, "password 為必填。");

        ValidatePassword(dto.Password);

        var username = dto.Username.Trim();
        if (username.Length < MinUsernameLength || username.Length > MaxUsernameLength)
            throw AppException.BadRequest(ErrorCodes.ValidationRange,
                $"帳號長度需介於 {MinUsernameLength}–{MaxUsernameLength} 字。");

        if (username.Any(char.IsWhiteSpace))
            throw AppException.BadRequest(ErrorCodes.ValidationFormat, "帳號不可包含空白。");

        if (await db.SupplierAccount.AnyAsync(a => a.Username == username))
            throw AppException.Conflict(ErrorCodes.ConflictDuplicate, "此帳號已存在。");

        var account = new SupplierAccount
        {
            Username     = username,
            PasswordHash = hasher.Hash(dto.Password),
            CompanyName  = Required(dto.CompanyName, 200, "公司名稱"),
            ContactName  = Optional(dto.ContactName, 100, "聯絡人"),
            Email        = NormalizeEmail(dto.Email),
            Note         = Optional(dto.Note, 500, "內部備註"),
            IsActive     = dto.IsActive ?? true,
        };

        db.SupplierAccount.Add(account);
        await db.SaveChangesAsync();

        CacheControl.NoStore(req.HttpContext.Response);
        return new OkObjectResult(ApiResponse.Ok(new { id = account.Id }));
    }

    /// <summary>PATCH 語意：沒帶的欄位不動。帳號（username）建立後唯讀，帶了也忽略。</summary>
    public async Task<IActionResult> UpdateAsync(HttpRequest req, string rawId)
    {
        var account = await FindAsync(rawId, tracking: true);
        var dto     = await req.ReadFromJsonAsync<SupplierAccountUpsertDto>()
            ?? throw AppException.BadRequest(ErrorCodes.ValidationRequired, "缺少內容。");

        if (dto.CompanyName is not null) account.CompanyName = Required(dto.CompanyName, 200, "公司名稱");
        if (dto.ContactName is not null) account.ContactName = Optional(dto.ContactName, 100, "聯絡人");
        if (dto.Email       is not null) account.Email       = NormalizeEmail(dto.Email);
        if (dto.Note        is not null) account.Note        = Optional(dto.Note, 500, "內部備註");

        if (dto.IsActive is not null)
        {
            if (account.IsActive && !dto.IsActive.Value) account.TokenVersion++;   // 停用＝已登入的下一個請求就被登出
            account.IsActive = dto.IsActive.Value;
        }

        await db.SaveChangesAsync();

        CacheControl.NoStore(req.HttpContext.Response);
        return new OkObjectResult(ApiResponse.Ok("已更新。"));
    }

    /// <summary><c>PUT /admin/supplier-account/{id}/password</c>：忘記密碼時由 NTI 重設，不寄信；已登入的 session 一併踢出。</summary>
    public async Task<IActionResult> SetPasswordAsync(HttpRequest req, string rawId)
    {
        var account = await FindAsync(rawId, tracking: true);
        var dto     = await req.ReadFromJsonAsync<AdminPasswordDto>()
            ?? throw AppException.BadRequest(ErrorCodes.ValidationRequired, "缺少內容。");

        if (string.IsNullOrWhiteSpace(dto.Password))
            throw AppException.BadRequest(ErrorCodes.ValidationRequired, "password 為必填。");

        ValidatePassword(dto.Password);

        account.PasswordHash = hasher.Hash(dto.Password);
        account.TokenVersion++;
        await db.SaveChangesAsync();

        CacheControl.NoStore(req.HttpContext.Response);
        return new OkObjectResult(ApiResponse.Ok("密碼已更新。"));
    }

    /// <summary>
    /// 真刪（docs/10 §8.4）。底下還有<b>專屬檔案</b>就擋：刪掉帳號後那些檔案沒有對象，
    /// 也不該默默變成「全部共用」。下載紀錄跟著帳號一起刪——要保留紀錄就改用停用。
    /// </summary>
    public async Task<IActionResult> DeleteAsync(HttpRequest req, string rawId)
    {
        var account = await FindAsync(rawId, tracking: false);

        var fileCount = await db.SupplierDownload.CountAsync(d => d.SupplierAccountId == account.Id && !d.IsDeleted);
        if (fileCount > 0)
            throw AppException.Conflict(ErrorCodes.ConflictState,
                $"這個帳號還有 {fileCount} 份專屬檔案。請先到「下載專區」刪除，或把對象改成其他供應商／全部共用。");

        var strategy = db.Database.CreateExecutionStrategy();
        await strategy.ExecuteAsync(async () =>
        {
            await using var tx = await db.Database.BeginTransactionAsync();
            await db.SupplierDownloadLog.Where(l => l.SupplierAccountId == account.Id).ExecuteDeleteAsync();
            await db.SupplierAccount.Where(a => a.Id == account.Id).ExecuteDeleteAsync();
            await tx.CommitAsync();
        });

        CacheControl.NoStore(req.HttpContext.Response);
        return new OkObjectResult(ApiResponse.Ok("已刪除。"));
    }

    private static string Required(string value, int max, string label)
    {
        var text = value.Trim();
        if (text.Length == 0) throw AppException.BadRequest(ErrorCodes.ValidationRequired, $"{label}為必填。");
        if (text.Length > max) throw AppException.BadRequest(ErrorCodes.ValidationRange, $"{label}最多 {max} 字。");
        return text;
    }

    private static string? Optional(string? value, int max, string label)
    {
        var text = value?.Trim();
        if (string.IsNullOrEmpty(text)) return null;
        if (text.Length > max) throw AppException.BadRequest(ErrorCodes.ValidationRange, $"{label}最多 {max} 字。");
        return text;
    }

    private static string? NormalizeEmail(string? raw)
    {
        var value = raw?.Trim();
        if (string.IsNullOrEmpty(value)) return null;

        if (!value.Contains('@') || value.Any(char.IsWhiteSpace) || value.Length > 160)
            throw AppException.BadRequest(ErrorCodes.ValidationFormat, "email 格式不正確。");

        return value;
    }

    private static void ValidatePassword(string password)
    {
        if (password.Length < AuthHandler.MinPasswordLength)
            throw AppException.BadRequest(ErrorCodes.ValidationRange, $"密碼至少 {AuthHandler.MinPasswordLength} 碼。");
    }

    private async Task<SupplierAccount> FindAsync(string rawId, bool tracking)
    {
        if (!int.TryParse(rawId, out var id))
            throw AppException.BadRequest(ErrorCodes.ValidationFormat, "id 必須是數字。");

        var query = tracking ? db.SupplierAccount : db.SupplierAccount.AsNoTracking();
        return await query.FirstOrDefaultAsync(a => a.Id == id && !a.IsDeleted)
            ?? throw AppException.NotFound("SupplierAccount");
    }
}

public sealed class SupplierAccountUpsertDto
{
    /// <summary>登入帳號；建立後唯讀（編輯時帶了也忽略）。</summary>
    public string? Username    { get; set; }
    public string? CompanyName { get; set; }
    public string? ContactName { get; set; }
    public string? Email       { get; set; }
    public string? Note        { get; set; }
    public bool?   IsActive    { get; set; }

    /// <summary>新增時必填；編輯改密碼走 <c>PUT /admin/supplier-account/{id}/password</c>。</summary>
    public string? Password    { get; set; }
}

public sealed class SupplierDownloadLogRow
{
    public long     Id                { get; set; }
    public DateTime DownloadedAt      { get; set; }
    public string?  Ip                { get; set; }
    public int      SupplierAccountId { get; set; }
    public string   CompanyName       { get; set; } = null!;
    public string   Username          { get; set; } = null!;
}
