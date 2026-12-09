/* =============================================================================
   450_award_links.sql  —  獲獎記錄補文章連結＋清掉英文標題殘留的年份前綴（2026-12-09）
   -----------------------------------------------------------------------------
   1. Figma #22「每則連到文章」：最新消息裡已有報導的 3 筆先填連結（中英文各一）。
      站內路徑不含語系前綴，前台會自己補 /en（YearAccordion 的 href）。
      中文消息的網址代稱是「…-zh」，與英文不同，所以兩個語系分開填。
      只填還空著的：客戶在後台 08b 已經填過的不覆蓋。其他 6 筆沒有對應文章，由客戶在 08b 填。
   2. 440 只認全形「2026｜」前綴，英文標題還剩兩種寫法沒清到：
        "2026 ESG for Culture Impact Award (2nd Edition)…"   （年份＋空白）
        "2016 | 13th National Brand Yushan Award…"           （年份＋半形 |）
      規則：標題開頭的四位數＝該筆的 Year，後面接空白／| ／｜ → 去掉這段前綴。
      Year 必須已經有值且相符，標題本身以年份開頭但不是前綴的（理論上）不會被誤動。

   比對用 Id＋英文標題雙重確認（正式庫與本機 Id 相同，但標題對不上就不動）。
   冪等，可直接在正式庫執行；先印出要動的列給人看。
   ============================================================================= */
SET NOCOUNT ON;
SET XACT_ABORT ON;
GO

BEGIN TRAN;

/* ── 1. 三筆有報導的獲獎補連結 ── */
DECLARE @link TABLE (Id INT NOT NULL, EnTitle NVARCHAR(200) NOT NULL, Lang VARCHAR(5) NOT NULL, Url NVARCHAR(300) NOT NULL);
INSERT @link VALUES
  (10, N'National Sustainable Development Award',                       'en', N'/news/national-sustainable-development-award'),
  (10, N'National Sustainable Development Award',                       'zh', N'/news/national-sustainable-development-award-zh'),
  (23, N'Global Views ESG Corporate Sustainability Award',              'en', N'/news/global-views-esg-award'),
  (23, N'Global Views ESG Corporate Sustainability Award',              'zh', N'/news/global-views-esg-award-zh'),
  (28, N'SME Accelerated Investment Action Plan, Benchmark Enterprise', 'en', N'/news/sme-investment-benchmark'),
  (28, N'SME Accelerated Investment Action Plan, Benchmark Enterprise', 'zh', N'/news/sme-investment-benchmark-zh');

-- 只取英文標題對得上、且未刪除的那幾筆
DELETE k FROM @link k
WHERE NOT EXISTS (SELECT 1 FROM dbo.CertificationListItem t
                  JOIN dbo.CertificationListItemI18n e ON e.CertificationListItemId = t.Id AND e.Lang = 'en'
                  WHERE t.Id = k.Id AND t.IsDeleted = 0 AND e.Title = k.EnTitle);

SELECT k.Id, i.Lang, i.Title AS [標題], i.LinkUrl AS [現有連結], k.Url AS [填入連結]
FROM @link k
JOIN dbo.CertificationListItemI18n i ON i.CertificationListItemId = k.Id AND i.Lang = k.Lang
WHERE i.LinkUrl IS NULL OR i.LinkUrl = N''
ORDER BY k.Id, i.Lang;

UPDATE i SET LinkUrl = k.Url
FROM dbo.CertificationListItemI18n i
JOIN @link k ON k.Id = i.CertificationListItemId AND k.Lang = i.Lang
WHERE i.LinkUrl IS NULL OR i.LinkUrl = N'';
PRINT CONCAT(N'獲獎記錄補文章連結 ', @@ROWCOUNT, N' 筆');

/* ── 2. 英文標題殘留的年份前綴 ── */
DECLARE @pre TABLE (I18nItemId INT NOT NULL, Lang VARCHAR(5) NOT NULL, OldTitle NVARCHAR(200) NOT NULL, NewTitle NVARCHAR(200) NOT NULL);
INSERT @pre
SELECT i.CertificationListItemId, i.Lang, i.Title,
       LTRIM(STUFF(LTRIM(STUFF(i.Title, 1, 4, N'')), 1,
             CASE WHEN LEFT(LTRIM(STUFF(i.Title, 1, 4, N'')), 1) IN (N'|', N'｜') THEN 1 ELSE 0 END, N''))
FROM dbo.CertificationListItem t
JOIN dbo.CertificationListItemI18n i ON i.CertificationListItemId = t.Id
WHERE t.IsDeleted = 0 AND t.Year IS NOT NULL
  AND LEFT(i.Title, 4) = CAST(t.Year AS NVARCHAR(4))
  AND SUBSTRING(i.Title, 5, 1) IN (N' ', N'|', N'｜');

SELECT p.I18nItemId AS Id, p.Lang, p.OldTitle AS [原標題], p.NewTitle AS [新標題] FROM @pre p ORDER BY p.I18nItemId, p.Lang;

UPDATE i SET Title = p.NewTitle
FROM dbo.CertificationListItemI18n i
JOIN @pre p ON p.I18nItemId = i.CertificationListItemId AND p.Lang = i.Lang
WHERE p.NewTitle <> N'';
PRINT CONCAT(N'標題去掉年份前綴 ', @@ROWCOUNT, N' 筆');

COMMIT;
GO
