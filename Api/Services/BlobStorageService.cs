using Azure;
using Azure.Storage.Blobs;
using Azure.Storage.Blobs.Models;
using Azure.Storage.Blobs.Specialized;
using Azure.Storage.Sas;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace Nti.Api.Services;

/// <summary>Azure Blob Storage（正式為 <c>stntiprod</c>，本機為 Azurite）。</summary>
public sealed class BlobStorageService : IBlobStorageService
{
    private readonly BlobServiceClient _client;
    private readonly ILogger<BlobStorageService> _logger;

    public BlobStorageService(IConfiguration cfg, ILogger<BlobStorageService> logger)
    {
        var connStr = cfg["BlobStorageConnection"]
            ?? throw new InvalidOperationException("BlobStorageConnection is required.");

        // 釘住 API 版本：SDK 預設會用最新版，本機 Azurite 不一定跟得上（會回 400
        // InvalidHeaderValue，訊息完全不指向版本問題）。固定一個保守版本，dev 與 prod 都相容。
        var options = new BlobClientOptions(BlobClientOptions.ServiceVersion.V2024_11_04);

        _client = new BlobServiceClient(connStr, options);
        _logger = logger;
    }

    public async Task<string> UploadAsync(string container, string fileName, Stream content, string contentType)
    {
        var now  = Common.Clock.UtcNow;
        var ext  = Path.GetExtension(fileName);
        var path = $"{now:yyyy}/{now:MM}/{Guid.NewGuid():N}{ext}";

        var client = _client.GetBlobContainerClient(container);

        // PublicAccessType.None：容器一律 private（docs/10 §9.5）
        await client.CreateIfNotExistsAsync(PublicAccessType.None);

        await client.GetBlobClient(path).UploadAsync(content, new BlobUploadOptions
        {
            HttpHeaders = new BlobHttpHeaders { ContentType = contentType },
        });

        return path;
    }

    public async Task<IReadOnlyList<(string Path, DateTimeOffset? CreatedOn)>> ListAsync(string container)
    {
        var client = _client.GetBlobContainerClient(container);
        if (!await client.ExistsAsync()) return [];

        var items = new List<(string, DateTimeOffset?)>();
        await foreach (var blob in client.GetBlobsAsync())
            items.Add((blob.Name, blob.Properties.CreatedOn));

        return items;
    }

    public async Task DeleteAsync(string container, string relativePath) =>
        await _client.GetBlobContainerClient(container).GetBlobClient(relativePath).DeleteIfExistsAsync();

    public async Task<(Stream Content, string ContentType)?> DownloadAsync(string container, string relativePath)
    {
        try
        {
            var client = _client.GetBlobContainerClient(container);
            if (!await client.ExistsAsync()) return null;

            var blob = client.GetBlobClient(relativePath);
            if (!await blob.ExistsAsync()) return null;

            var download = await blob.DownloadAsync();
            return (download.Value.Content, download.Value.ContentType ?? "application/octet-stream");
        }
        catch (RequestFailedException ex) when (ex.Status == 404 || ex.ErrorCode is "ContainerNotFound" or "BlobNotFound")
        {
            // 找不到降為 null → 上層回 404。其他狀態（403／5xx）往上拋，才看得到真正的問題。
            return null;
        }
        catch (RequestFailedException ex)
        {
            _logger.LogError(ex, "Blob 取得失敗（非 404）：container={Container} path={Path} status={Status} code={Code}",
                container, relativePath, ex.Status, ex.ErrorCode);
            throw;
        }
    }

    public async Task<Stream> OpenWriteAsync(string container, string relativePath, string contentType)
    {
        var client = _client.GetBlobContainerClient(container);
        await client.CreateIfNotExistsAsync(PublicAccessType.None);

        return await client.GetBlockBlobClient(relativePath).OpenWriteAsync(overwrite: true, new BlockBlobOpenWriteOptions
        {
            HttpHeaders = new BlobHttpHeaders { ContentType = contentType },
            // 預設 4MB 一個區塊；Block Blob 最多 50,000 個區塊，4MB 已可到 195GB，不必調大吃記憶體
        });
    }

    public async Task WriteTextAsync(string container, string relativePath, string text, string contentType)
    {
        var client = _client.GetBlobContainerClient(container);
        await client.CreateIfNotExistsAsync(PublicAccessType.None);

        await client.GetBlobClient(relativePath).UploadAsync(BinaryData.FromString(text), new BlobUploadOptions
        {
            HttpHeaders = new BlobHttpHeaders { ContentType = contentType },
        });
    }

    public async Task<string?> ReadTextAsync(string container, string relativePath)
    {
        try
        {
            var result = await _client.GetBlobContainerClient(container).GetBlobClient(relativePath).DownloadContentAsync();
            return result.Value.Content.ToString();
        }
        catch (RequestFailedException ex) when (ex.Status == 404)
        {
            return null;
        }
    }

    public Uri GetReadSasUri(string container, string relativePath, TimeSpan lifetime, string downloadName)
    {
        var blob = _client.GetBlobContainerClient(container).GetBlobClient(relativePath);

        // 用 Managed Identity 或 SAS 建的連線字串沒有帳戶金鑰，簽不出 SAS。
        // 這裡直接講清楚，而不是讓 SDK 丟一個看不出原因的 ArgumentNullException
        if (!blob.CanGenerateSasUri)
            throw new InvalidOperationException(
                "BlobStorageConnection 沒有帳戶金鑰（AccountKey），無法簽發備份下載連結。");

        var sas = new BlobSasBuilder(BlobSasPermissions.Read, DateTimeOffset.UtcNow.Add(lifetime))
        {
            BlobContainerName  = container,
            BlobName           = relativePath,
            Resource           = "b",
            // 時鐘偏差：開始時間往前抓幾分鐘，否則簽完立刻用偶爾會被判「尚未生效」
            StartsOn           = DateTimeOffset.UtcNow.AddMinutes(-5),
            // 正式只允許 https；本機 Azurite 是 http，不放寬的話本機簽出來的連結用不了
            Protocol           = blob.Uri.Scheme == Uri.UriSchemeHttps ? SasProtocol.Https : SasProtocol.HttpsAndHttp,
            ContentDisposition = $"attachment; filename=\"{downloadName}\"",
            ContentType        = "application/zip",
        };

        return blob.GenerateSasUri(sas);
    }
}
