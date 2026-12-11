/* =============================================================================
   460_meeting_dec11.sql  —  客戶 2026-12-11 會議修改需求的內容配合
   -----------------------------------------------------------------------------
   1. #7 「綠色部落格」改名「永續影音」：選單、麵包屑、H1 在前台 zh.ts；這裡改該頁中文的 SEO
      標題與描述（250 帶入的「綠色 Vlog」）。只換這個詞，客戶在後台改過的其他字不動。英文不改。
   2. #5 「設備與廠房」頁的工廠導覽區塊移除：那四段英文原文已不在 /facility 上，覆寫對不到任何文字
      → 刪除（真刪，與 420／440 相同：前台讀 PageText 不看 IsDeleted）。/facility-tour 的覆寫不動。

   不需 migration。冪等，可直接在正式庫執行；先印出要動的列給人看。
   ============================================================================= */
SET NOCOUNT ON;
SET XACT_ABORT ON;
GO

BEGIN TRAN;

/* ── 1. 永續影音 ── */
SELECT i.SeoTitle AS [原 SEO 標題], i.SeoDescription AS [原 SEO 描述]
FROM dbo.PageI18n i JOIN dbo.Page p ON p.Id = i.PageId
WHERE p.PageKey = N'green-vlog' AND i.Lang = 'zh';

UPDATE i SET
  SeoTitle       = REPLACE(REPLACE(i.SeoTitle,       N'綠色 Vlog', N'永續影音'), N'綠色部落格', N'永續影音'),
  SeoDescription = REPLACE(REPLACE(i.SeoDescription, N'綠色 Vlog', N'永續影音'), N'綠色部落格', N'永續影音')
FROM dbo.PageI18n i JOIN dbo.Page p ON p.Id = i.PageId
WHERE p.PageKey = N'green-vlog' AND i.Lang = 'zh'
  AND (i.SeoTitle LIKE N'%綠色 Vlog%' OR i.SeoTitle LIKE N'%綠色部落格%'
    OR i.SeoDescription LIKE N'%綠色 Vlog%' OR i.SeoDescription LIKE N'%綠色部落格%');
PRINT CONCAT(N'永續影音 SEO 更新 ', @@ROWCOUNT, N' 筆');

/* ── 2. /facility 工廠導覽區塊的失效覆寫 ── */
DECLARE @gone TABLE (SourceText NVARCHAR(2000) NOT NULL);
INSERT @gone VALUES
  (N'See Sustainability in Action'),
  (N'NTI’s factory is built around environmental care and employee well-being. Our modern, fully air-conditioned office and production facility has been designed to provide a safe, clean and inspiring workplace for every member of our team.'),
  (N'Visitors can explore our clean water treatment system, energy-efficient production lines, and green facilities designed for both people and the planet.'),
  (N'Inside the NTI factory floor — palletised packaging stock and clean production aisles');

SELECT t.Lang, t.SourceText AS [原文], t.Value AS [覆寫（刪除）]
FROM dbo.PageText t JOIN dbo.Page p ON p.Id = t.PageId JOIN @gone g ON g.SourceText = t.SourceText
WHERE p.PageKey = N'facility';

DELETE t
FROM dbo.PageText t JOIN dbo.Page p ON p.Id = t.PageId JOIN @gone g ON g.SourceText = t.SourceText
WHERE p.PageKey = N'facility';
PRINT CONCAT(N'設備與廠房頁失效覆寫刪除 ', @@ROWCOUNT, N' 筆');

COMMIT;
GO
