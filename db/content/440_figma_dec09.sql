/* =============================================================================
   440_figma_dec09.sql  —  Emily Figma 意見（2026-12-09 彙整）的內容配合
   -----------------------------------------------------------------------------
   須先套用 EF migration Dec09FigmaFixes（CertificationListItem.Year、
   CertificationListItemI18n.LinkUrl、HomeBannerI18n.Title/Caption、IndustryTrend.CoverImagePath）。

   1. 獲獎記錄（#22–23）：改為依年份的手風琴（預設展開最新一年），沒填年份的項目落到最後的「其他」。
      客戶原本把年份打在標題前面（「2026｜…」），這裡搬進新的年份欄、標題去掉前綴。
      每則連到哪篇文章（中英文各一）請客戶在後台 08b 的「連結網址」填——無法可靠地自動對應。
   2. 頁面文字覆寫（單元 15）：
      - #29 拿掉「預約參觀」：/facility 的一句、/facility-tour 的「Booking a visit」整段
        英文原文已從前台移除，覆寫對不到任何文字 → 刪除
      - #16 /differences 的「Take a factory tour」改為「Explore the factory」（中文：了解工廠）
        → 舊覆寫刪除，避免客戶在後台看到失效的項目
      - #16 「More details ›」的箭頭改由 CSS 統一加上，原文變成「More details」
        → 既有覆寫搬到新原文上（覆寫值裡手打的 › / » / [ ] 一併拿掉，否則會出現兩個箭頭）
      用真刪（與 420 相同：前台讀 PageText 不看 IsDeleted）。

   冪等，可直接在正式庫執行；先印出要動的列給人看。
   ============================================================================= */
SET NOCOUNT ON;
SET XACT_ABORT ON;
GO

BEGIN TRAN;

/* ── 1. 獲獎記錄：標題前綴的年份搬進 Year 欄 ──
   客戶在後台把年份打在標題前面（「2026｜國家永續發展獎…」）。手風琴的年份標題已經顯示年份，
   所以：中英文任一個標題是「四位數年份＋｜」開頭、且 Year 還是空的 → 填 Year，兩個語系的標題都去掉前綴。
   只認全形「｜」，標題中間的「｜」（例如 G7 那筆）不受影響。 */
DECLARE @yr TABLE (Id INT PRIMARY KEY, Yr SMALLINT NOT NULL);
INSERT @yr (Id, Yr)
SELECT t.Id, MAX(TRY_CAST(LEFT(i.Title, 4) AS SMALLINT))
FROM dbo.CertificationListItem t
JOIN dbo.CertificationListItemI18n i ON i.CertificationListItemId = t.Id
WHERE t.IsDeleted = 0 AND t.Year IS NULL
  AND i.Title LIKE N'[12][0-9][0-9][0-9]｜%'
GROUP BY t.Id;

-- 給人看：要改的列
SELECT y.Yr AS [年份], i.Lang, i.Title AS [原標題]
FROM @yr y JOIN dbo.CertificationListItemI18n i ON i.CertificationListItemId = y.Id
ORDER BY y.Yr DESC, y.Id, i.Lang;

UPDATE t SET Year = y.Yr, UpdatedAt = SYSUTCDATETIME()
FROM dbo.CertificationListItem t JOIN @yr y ON y.Id = t.Id;
PRINT CONCAT(N'獲獎記錄填入年份 ', @@ROWCOUNT, N' 筆');

UPDATE i SET Title = LTRIM(SUBSTRING(i.Title, 6, 200))
FROM dbo.CertificationListItemI18n i JOIN @yr y ON y.Id = i.CertificationListItemId
WHERE i.Title LIKE N'[12][0-9][0-9][0-9]｜%';
PRINT CONCAT(N'標題去掉年份前綴 ', @@ROWCOUNT, N' 筆');

/* ── 2. 頁面文字覆寫 ── */
DECLARE @gone TABLE (PageKey NVARCHAR(100) NOT NULL, SourceText NVARCHAR(2000) NOT NULL);
INSERT @gone VALUES
  (N'facility',      N'Book a guided tour and experience how we bring ‘The Courage to Print Green’ to life.'),
  (N'facility-tour', N'Booking a visit'),
  (N'facility-tour', N'Factory visits run by appointment, Monday to Friday, 08:30–17:30 (GMT+8) at the Tainan plant. Tell us what you produce and we will shape the route around it.'),
  (N'facility-tour', N'Arrange a visit'),
  (N'differences',   N'Take a factory tour');

SELECT p.PageKey, t.Lang, t.SourceText AS [原文], t.Value AS [覆寫（刪除）]
FROM dbo.PageText t
JOIN dbo.Page p ON p.Id = t.PageId
JOIN @gone g ON g.PageKey = p.PageKey AND g.SourceText = t.SourceText;

DELETE t
FROM dbo.PageText t
JOIN dbo.Page p ON p.Id = t.PageId
JOIN @gone g ON g.PageKey = p.PageKey AND g.SourceText = t.SourceText;
PRINT CONCAT(N'失效的頁面文字覆寫刪除 ', @@ROWCOUNT, N' 筆');

-- 「More details ›」→「More details」：新原文那頁還沒有覆寫時才搬，值裡的箭頭與方括號去掉
SELECT p.PageKey, t.Lang, t.Value AS [覆寫（搬到 More details）]
FROM dbo.PageText t JOIN dbo.Page p ON p.Id = t.PageId
WHERE t.SourceText = N'More details ›';

UPDATE t SET
  SourceHash = 'b5eff1dbd0154de8292af10fe3c9424573c847dcca5320f9828b637639addd2a',   -- SHA-256(UTF-8 'More details')，與 Constants.PageTexts.Hash 相同
  SourceText = N'More details',
  UpdatedAt  = SYSUTCDATETIME(),
  Value = LTRIM(RTRIM(REPLACE(REPLACE(REPLACE(REPLACE(t.Value, N'›', N''), N'»', N''), N'[', N''), N']', N'')))
FROM dbo.PageText t
WHERE t.SourceText = N'More details ›'
  AND NOT EXISTS (SELECT 1 FROM dbo.PageText x
                  WHERE x.PageId = t.PageId AND x.Lang = t.Lang AND x.SourceText = N'More details');
PRINT CONCAT(N'More details 覆寫搬移 ', @@ROWCOUNT, N' 筆');

DELETE FROM dbo.PageText WHERE SourceText = N'More details ›';   -- 新原文已有覆寫的那幾列

COMMIT;
GO
