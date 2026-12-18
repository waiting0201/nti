using Nti.Api.Common;

namespace Nti.Api.Services;

/// <summary>
/// 這次請求裡「被拿掉引用」的檔案路徑。<c>AppDbContext</c> 在存檔時放進來，
/// <see cref="IMediaCleaner"/> 在存檔成功後取走。
/// <para>
/// 用一個 Scoped 的小袋子而不是讓 DbContext 直接刪檔，是為了不把 Blob 的網路 I/O
/// 塞進 <c>SaveChanges</c> 裡：存檔失敗要回滾的是資料庫，檔案卻刪不回來。
/// 順序必須是「先存檔成功，再刪檔」。
/// </para>
/// </summary>
public sealed class DroppedMediaPaths
{
    private readonly HashSet<(string Container, string Path)> paths = new(new KeyComparer());

    /// <param name="container">檔案所在容器。預設 <c>media</c>；供應商下載檔在 <c>supplier-files</c>（2026-12-18）。</param>
    public void Add(string path, string container = UploadRules.Containers.Media)
    {
        var normalized = MediaPaths.Normalize(path);
        if (normalized.Length > 0) paths.Add((container, normalized));
    }

    /// <summary>取走並清空。同一個請求存兩次檔時，第二次不該再看到第一次的清單。</summary>
    public IReadOnlyCollection<(string Container, string Path)> Drain()
    {
        var taken = paths.ToArray();
        paths.Clear();
        return taken;
    }

    private sealed class KeyComparer : IEqualityComparer<(string Container, string Path)>
    {
        public bool Equals((string Container, string Path) a, (string Container, string Path) b) =>
            a.Container == b.Container && string.Equals(a.Path, b.Path, StringComparison.OrdinalIgnoreCase);

        public int GetHashCode((string Container, string Path) key) =>
            HashCode.Combine(key.Container, StringComparer.OrdinalIgnoreCase.GetHashCode(key.Path));
    }
}
