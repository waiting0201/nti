using System.IO.Compression;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Nti.Api.Common;
using Nti.Api.Data;

namespace Nti.Api.Services;

/// <summary>一次備份工作的狀態。存成 <c>backups/jobs/{Id}.json</c>，不進資料庫——備份本身就在讀資料庫，狀態另放才不會互相影響。</summary>
public sealed class BackupJob
{
    public required string Id { get; init; }

    /// <summary><c>queued</c>／<c>running</c>／<c>done</c>／<c>failed</c>。</summary>
    public string Status { get; set; } = BackupStatus.Queued;

    public DateTime  CreatedAt  { get; init; }
    public DateTime? StartedAt  { get; set; }
    public DateTime? FinishedAt { get; set; }

    public int?    CreatedBy     { get; init; }
    public string? CreatedByName { get; init; }

    /// <summary>zip 在 <c>backups</c> 容器裡的路徑；完成前為 null。</summary>
    public string? FilePath   { get; set; }
    public long?   SizeBytes  { get; set; }
    public int?    TableCount { get; set; }
    public long?   RowCount   { get; set; }
    public int?    FileCount  { get; set; }
    public string? Error      { get; set; }
}

public static class BackupStatus
{
    public const string Queued  = "queued";
    public const string Running = "running";
    public const string Done    = "done";
    public const string Failed  = "failed";
}

/// <summary>
/// 資料備份（單元 21，2026-12-18）：整個資料庫轉 JSON ＋ 三個 Blob 容器的檔案，打包成一個 zip。
/// <para>
/// <b>為什麼走背景工作</b>：後台直接以 fetch 打 Function，單一 HTTP 請求約 230 秒就會被切斷，
/// 而圖片會一直變多。所以按鈕只負責寫一個 queued 狀態檔（<see cref="EnqueueAsync"/>），
/// <see cref="Functions.BackupFunction"/>（每分鐘的 Timer）撿起來執行，把 zip <b>串流</b>寫進
/// <c>backups</c> 容器；完成後後台拿一條 15 分鐘的 SAS 連結讓瀏覽器直接從 Blob 下載。
/// </para>
/// <para>
/// <b>只做匯出，不做還原</b>。zip 裡的 <c>manifest.json</c> 記下 EF 的最新 MigrationId 與每張表的筆數，
/// 日後要還原時才知道這份資料對應哪一版 schema。
/// </para>
/// </summary>
public sealed class BackupService(
    AppDbContext          db,
    IBlobStorageService   blobs,
    ILogger<BackupService> logger)
{
    /// <summary>保留最近幾份；更舊的在下一份完成時刪掉。</summary>
    public const int KeepCount = 5;

    /// <summary>
    /// 排隊或執行中超過這麼久就視為已死。Function 執行到一半被回收時狀態檔會停在
    /// running，不這樣處理的話「已有備份進行中」會永遠擋住下一次。
    /// </summary>
    private static readonly TimeSpan StaleAfter = TimeSpan.FromHours(2);

    private const string JobsPrefix = "jobs/";

    /// <summary>要一起打包的容器。backups 自己不在內——備份裡包舊備份只會讓檔案越滾越大。</summary>
    private static readonly string[] Containers =
    [
        UploadRules.Containers.Media,
        UploadRules.Containers.QuoteAttachments,
        UploadRules.Containers.SupplierFiles,
    ];

    internal static readonly JsonSerializerOptions Json = new()
    {
        PropertyNamingPolicy   = JsonNamingPolicy.CamelCase,
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
    };

    // ── 狀態檔 ──────────────────────────────────────────────────────────

    public async Task<IReadOnlyList<BackupJob>> ListJobsAsync()
    {
        var entries = await blobs.ListAsync(UploadRules.Containers.Backups);
        var jobs    = new List<BackupJob>();

        foreach (var (path, _) in entries.Where(e => e.Path.StartsWith(JobsPrefix, StringComparison.Ordinal)))
        {
            var job = await LoadAsync(path);
            if (job is not null) jobs.Add(MarkStale(job));
        }

        return jobs.OrderByDescending(j => j.CreatedAt).ToList();
    }

    public async Task<BackupJob?> GetJobAsync(string id) =>
        await LoadAsync(JobPath(id)) is { } job ? MarkStale(job) : null;

    private async Task<BackupJob?> LoadAsync(string path)
    {
        var text = await blobs.ReadTextAsync(UploadRules.Containers.Backups, path);
        if (text is null) return null;

        try { return JsonSerializer.Deserialize<BackupJob>(text, Json); }
        catch (JsonException ex)
        {
            logger.LogWarning(ex, "備份狀態檔讀不懂，略過：{Path}", path);
            return null;
        }
    }

    private Task SaveAsync(BackupJob job) =>
        blobs.WriteTextAsync(UploadRules.Containers.Backups, JobPath(job.Id),
            JsonSerializer.Serialize(job, Json), "application/json");

    private static string JobPath(string id) => $"{JobsPrefix}{id}.json";

    /// <summary>只改回傳的物件，不寫回去：判斷依據是時間，下次讀到結果一樣。</summary>
    private static BackupJob MarkStale(BackupJob job)
    {
        if (job.Status is BackupStatus.Queued or BackupStatus.Running &&
            Clock.UtcNow - job.CreatedAt > StaleAfter)
        {
            job.Status = BackupStatus.Failed;
            job.Error ??= "逾時未完成（執行中斷），請重新建立。";
        }
        return job;
    }

    public static bool IsValidId(string id) =>
        id.Length == 32 && id.All(char.IsAsciiHexDigitLower);

    // ── 排隊 ────────────────────────────────────────────────────────────

    /// <summary>建立 queued 狀態檔，等 Timer 撿走。已有排隊／執行中的工作時回 null（由呼叫端回 409）。</summary>
    public async Task<BackupJob?> EnqueueAsync(int? userId, string? userName)
    {
        var jobs = await ListJobsAsync();
        if (jobs.Any(j => j.Status is BackupStatus.Queued or BackupStatus.Running))
            return null;

        var job = new BackupJob
        {
            Id            = Guid.NewGuid().ToString("N"),
            CreatedAt     = Clock.UtcNow,
            CreatedBy     = userId,
            CreatedByName = userName,
        };
        await SaveAsync(job);

        logger.LogInformation("資料備份已排隊：{Id}，操作者 {UserId}", job.Id, userId);
        return job;
    }

    // ── 下載連結 ────────────────────────────────────────────────────────

    public Uri GetDownloadUri(BackupJob job, TimeSpan lifetime)
    {
        var local = Clock.ToTaipei(job.CreatedAt);
        return blobs.GetReadSasUri(UploadRules.Containers.Backups, job.FilePath!, lifetime,
            $"nti-backup-{local:yyyyMMdd-HHmmss}.zip");
    }

    // ── 執行（由 BackupFunction 呼叫）────────────────────────────────────

    /// <summary>撿最早一份 queued 的工作來跑；沒有就什麼都不做（每分鐘都會被叫一次，絕大多數是這種情況）。</summary>
    public async Task RunPendingAsync(CancellationToken ct)
    {
        var next = (await ListJobsAsync())
            .Where(j => j.Status == BackupStatus.Queued)
            .OrderBy(j => j.CreatedAt)
            .FirstOrDefault();

        if (next is not null) await RunAsync(next, ct);
    }

    private async Task RunAsync(BackupJob job, CancellationToken ct)
    {
        job.Status    = BackupStatus.Running;
        job.StartedAt = Clock.UtcNow;
        job.FilePath  = $"{Clock.ToTaipei(job.CreatedAt):yyyyMMdd-HHmmss}-{job.Id}.zip";
        job.Error     = null;
        await SaveAsync(job);

        try
        {
            var (manifest, size) = await WriteZipAsync(job, ct);

            job.Status     = BackupStatus.Done;
            job.FinishedAt = Clock.UtcNow;
            job.SizeBytes  = size;
            job.TableCount = manifest.Tables.Count;
            job.RowCount   = manifest.Tables.Sum(t => t.Rows);
            job.FileCount  = manifest.Containers.Sum(c => c.Files);
            await SaveAsync(job);

            logger.LogInformation("資料備份完成：{Id}，{Tables} 張表 {Rows} 列、{Files} 個檔案、{Bytes} bytes",
                job.Id, job.TableCount, job.RowCount, job.FileCount, job.SizeBytes);
        }
        catch (Exception ex)
        {
            // 不往上拋：佇列會重試，而一份失敗的備份重跑五次只是多花五倍的時間與流量。
            // 失敗原因寫進狀態檔，後台看得到，操作者自己決定要不要重來
            logger.LogError(ex, "資料備份失敗：{Id}", job.Id);

            job.Status     = BackupStatus.Failed;
            job.FinishedAt = Clock.UtcNow;
            job.Error      = ex.Message.Length > 300 ? ex.Message[..300] : ex.Message;
            await SaveAsync(job);

            // 半成品不要留著被誤下載
            await blobs.DeleteAsync(UploadRules.Containers.Backups, job.FilePath);
        }

        await PruneAsync();
    }

    private sealed record TableManifest(string Name, long Rows);
    private sealed record ContainerManifest(string Name, int Files, long Bytes, int Missing);
    private sealed record Manifest(
        string Format, DateTime CreatedAtUtc, string? CreatedBy, string? LatestMigration,
        List<TableManifest> Tables, List<ContainerManifest> Containers);

    /// <summary>寫出整份 zip，回傳 manifest 與檔案大小。</summary>
    private async Task<(Manifest Manifest, long Bytes)> WriteZipAsync(BackupJob job, CancellationToken ct)
    {
        var tables     = new List<TableManifest>();
        var containers = new List<ContainerManifest>();
        Manifest manifest;
        long size;

        await using (var blobStream = await blobs.OpenWriteAsync(UploadRules.Containers.Backups, job.FilePath!, "application/zip"))
        await using (var counted    = new CountingStream(blobStream))
        {
            // Create 模式可以寫進不能 seek 的串流：每個 entry 用 data descriptor 收尾，不需要回頭改標頭
            using (var zip = new ZipArchive(counted, ZipArchiveMode.Create, leaveOpen: true))
            {
                await using var conn = new SqlConnection(db.Database.GetConnectionString());
                await conn.OpenAsync(ct);

                foreach (var (schema, table) in TableNames())
                {
                    ct.ThrowIfCancellationRequested();
                    var rows = await WriteTableAsync(zip, conn, schema, table, ct);
                    tables.Add(new TableManifest($"{schema}.{table}", rows));
                }

                var latestMigration = await LatestMigrationAsync(conn, ct);

                foreach (var container in Containers)
                {
                    ct.ThrowIfCancellationRequested();
                    containers.Add(await WriteContainerAsync(zip, container, ct));
                }

                manifest = new Manifest(
                    Format:          "NTI backup v1 — db/{schema}.{table}.json：每張表一個 JSON 陣列（欄位照資料庫原名）；blobs/{container}/{相對路徑}：Blob 原檔",
                    CreatedAtUtc:    job.CreatedAt,
                    CreatedBy:       job.CreatedByName,
                    LatestMigration: latestMigration,
                    Tables:          tables,
                    Containers:      containers);

                var entry = zip.CreateEntry("manifest.json", CompressionLevel.Optimal);
                await using (var es = entry.Open())
                    await JsonSerializer.SerializeAsync(es, manifest, new JsonSerializerOptions(Json) { WriteIndented = true }, ct);
            }
            // zip 關閉時才寫出中央目錄；之後的位元組數才是整份檔案的大小
            size = counted.BytesWritten;
        }

        return (manifest, size);
    }

    /// <summary>
    /// 要匯出的資料表：從 EF 模型取，新增的表自動納入，不用另外維護清單。
    /// 再補上 <c>__EFMigrationsHistory</c>——它不在模型裡，卻是判斷 schema 版本唯一的依據。
    /// </summary>
    private IEnumerable<(string Schema, string Table)> TableNames()
    {
        var names = db.Model.GetEntityTypes()
            .Where(t => t.GetTableName() is not null && t.GetViewName() is null)
            .Select(t => (Schema: t.GetSchema() ?? "dbo", Table: t.GetTableName()!))
            .Distinct()
            .OrderBy(t => t.Schema, StringComparer.Ordinal).ThenBy(t => t.Table, StringComparer.Ordinal)
            .ToList();

        names.Add(("dbo", "__EFMigrationsHistory"));
        return names;
    }

    private static async Task<long> WriteTableAsync(
        ZipArchive zip, SqlConnection conn, string schema, string table, CancellationToken ct)
    {
        var entry = zip.CreateEntry($"db/{schema}.{table}.json", CompressionLevel.Optimal);
        await using var es     = entry.Open();
        await using var writer = new Utf8JsonWriter(es);

        // 名稱來自 EF 模型而不是輸入，仍用 QUOTENAME 規則包起來，防的是表名本身含 ]
        await using var cmd = new SqlCommand(
            $"SELECT * FROM [{schema.Replace("]", "]]")}].[{table.Replace("]", "]]")}]", conn)
        {
            CommandTimeout = 300,
        };
        await using var reader = await cmd.ExecuteReaderAsync(System.Data.CommandBehavior.SequentialAccess, ct);

        var columns = Enumerable.Range(0, reader.FieldCount).Select(reader.GetName).ToArray();
        long rows = 0;

        writer.WriteStartArray();
        while (await reader.ReadAsync(ct))
        {
            writer.WriteStartObject();
            for (var i = 0; i < columns.Length; i++)
            {
                writer.WritePropertyName(columns[i]);
                WriteValue(writer, await reader.IsDBNullAsync(i, ct) ? null : reader.GetValue(i));
            }
            writer.WriteEndObject();

            // 逐列沖出去：一張大表不會整份留在 writer 的緩衝裡
            if (++rows % 200 == 0) await writer.FlushAsync(ct);
        }
        writer.WriteEndArray();
        await writer.FlushAsync(ct);

        return rows;
    }

    private static void WriteValue(Utf8JsonWriter w, object? value)
    {
        switch (value)
        {
            case null:               w.WriteNullValue(); break;
            case string s:           w.WriteStringValue(s); break;
            case bool b:             w.WriteBooleanValue(b); break;
            case byte n:             w.WriteNumberValue(n); break;
            case short n:            w.WriteNumberValue(n); break;
            case int n:              w.WriteNumberValue(n); break;
            case long n:             w.WriteNumberValue(n); break;
            case decimal n:          w.WriteNumberValue(n); break;
            case double n:           w.WriteNumberValue(n); break;
            case float n:            w.WriteNumberValue(n); break;
            case Guid g:             w.WriteStringValue(g); break;
            // DATETIME2 沒有時區；照原值輸出，不加 Z，免得還原時被當成 UTC 再換算一次
            case DateTime d:         w.WriteStringValue(d.ToString("yyyy-MM-ddTHH:mm:ss.FFFFFFF", System.Globalization.CultureInfo.InvariantCulture)); break;
            case DateTimeOffset d:   w.WriteStringValue(d); break;
            case TimeSpan t:         w.WriteStringValue(t.ToString("c", System.Globalization.CultureInfo.InvariantCulture)); break;
            case byte[] bytes:       w.WriteBase64StringValue(bytes); break;
            default:                 w.WriteStringValue(Convert.ToString(value, System.Globalization.CultureInfo.InvariantCulture)); break;
        }
    }

    private static async Task<string?> LatestMigrationAsync(SqlConnection conn, CancellationToken ct)
    {
        await using var cmd = new SqlCommand(
            "SELECT TOP 1 MigrationId FROM dbo.__EFMigrationsHistory ORDER BY MigrationId DESC", conn);
        return await cmd.ExecuteScalarAsync(ct) as string;
    }

    private async Task<ContainerManifest> WriteContainerAsync(ZipArchive zip, string container, CancellationToken ct)
    {
        var items   = await blobs.ListAsync(container);
        int files   = 0, missing = 0;
        long bytes  = 0;

        foreach (var (path, _) in items.OrderBy(i => i.Path, StringComparer.Ordinal))
        {
            ct.ThrowIfCancellationRequested();

            // 列完到下載之間被刪掉（編輯者剛好換圖）就略過，記下數量；不讓整份備份因為一個檔案失敗
            var file = await blobs.DownloadAsync(container, path);
            if (file is null) { missing++; continue; }

            // 圖片、PDF、zip 本身都已壓縮過，再壓只是白花 CPU
            // Create 模式下 entry.Length 讀不到，自己數
            var entry = zip.CreateEntry($"blobs/{container}/{path}", CompressionLevel.NoCompression);
            await using (var source = file.Value.Content)
            await using (var es = entry.Open())
            await using (var counted = new CountingStream(es))
            {
                await source.CopyToAsync(counted, ct);
                bytes += counted.BytesWritten;
            }

            files++;
        }

        return new ContainerManifest(container, files, bytes, missing);
    }

    // ── 保留份數 ────────────────────────────────────────────────────────

    /// <summary>只留最近 <see cref="KeepCount"/> 份（不論成敗），更舊的連同 zip 一起刪。</summary>
    private async Task PruneAsync()
    {
        try
        {
            var jobs = await ListJobsAsync();
            foreach (var old in jobs.Where(j => j.Status is BackupStatus.Done or BackupStatus.Failed).Skip(KeepCount))
            {
                if (old.FilePath is not null)
                    await blobs.DeleteAsync(UploadRules.Containers.Backups, old.FilePath);
                await blobs.DeleteAsync(UploadRules.Containers.Backups, JobPath(old.Id));
            }
        }
        catch (Exception ex)
        {
            // 清不掉舊備份不影響這一份；Storage 的 lifecycle 規則是第二道
            logger.LogWarning(ex, "清除舊備份失敗");
        }
    }

    /// <summary>計算實際寫出的位元組數（不負責關閉內層串流）。Blob 寫入串流與 zip entry 都讀不到 Length。</summary>
    private sealed class CountingStream(Stream inner) : Stream
    {
        public long BytesWritten { get; private set; }

        public override bool CanRead  => false;
        public override bool CanSeek  => false;
        public override bool CanWrite => true;
        public override long Length   => throw new NotSupportedException();
        public override long Position { get => BytesWritten; set => throw new NotSupportedException(); }

        public override void Write(byte[] buffer, int offset, int count)
        {
            inner.Write(buffer, offset, count);
            BytesWritten += count;
        }

        public override async ValueTask WriteAsync(ReadOnlyMemory<byte> buffer, CancellationToken ct = default)
        {
            await inner.WriteAsync(buffer, ct);
            BytesWritten += buffer.Length;
        }

        public override Task WriteAsync(byte[] buffer, int offset, int count, CancellationToken ct) =>
            WriteAsync(buffer.AsMemory(offset, count), ct).AsTask();

        public override void Flush() => inner.Flush();
        public override Task FlushAsync(CancellationToken ct) => inner.FlushAsync(ct);
        public override int  Read(byte[] buffer, int offset, int count) => throw new NotSupportedException();
        public override long Seek(long offset, SeekOrigin origin) => throw new NotSupportedException();
        public override void SetLength(long value) => throw new NotSupportedException();
    }
}
