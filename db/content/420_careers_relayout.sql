/* =============================================================================
   420_careers_relayout.sql  —  人才招募頁改版後，清掉對不到的頁面文字覆寫（2026-12-03）
   -----------------------------------------------------------------------------
   客戶 12 月《官網調整-人才招募＆報價》：
   - 「選擇南台」6 點原本是客戶在後台把整段導言（prose）覆寫成「1. 工作安心｜安全職場…」
   - 「為什麼選南台彩藝」6 條原本是覆寫舊的 6 條英文清單
   改版後這兩處換成 icon 格與 8 條理由，英文原文（＝覆寫的 key）都換了，舊覆寫已經
   對不到任何文字；內容已搬進 apps/web/src/lib/zh.ts 當預設中文，所以刪掉不會掉字。
   用真刪（與後台把一段清空的行為一致，AppDbContext 的刪除就是 DELETE），
   前台讀 PageText 不看 IsDeleted，軟刪沒有作用。

   保留不動：H1（Careers／Join the green print team）、副標、Why NTI 標題的覆寫，
   這些 key 沒變，客戶寫的中文繼續有效。

   冪等，可直接在正式庫執行；先印出要清的列給人看。
   ============================================================================= */
SET NOCOUNT ON;
SET XACT_ABORT ON;
GO

BEGIN TRAN;

DECLARE @pid INT = (SELECT Id FROM dbo.Page WHERE PageKey = N'careers');

DECLARE @gone TABLE (SourceText NVARCHAR(2000) NOT NULL);
INSERT @gone (SourceText) VALUES
  (N'Modern Heidelberg and HP lines, maintained properly'),
  (N'Training budget and certification support'),
  (N'Profit sharing and performance bonus'),
  (N'Group insurance above statutory cover'),
  (N'Stable orders from international brands'),
  (N'A real, audited sustainability programme');

-- 給人看：即將刪除的列
SELECT t.Lang, t.SourceText AS [原文], t.Value AS [覆寫]
FROM dbo.PageText t
WHERE t.PageId = @pid
  AND (t.SourceText IN (SELECT SourceText FROM @gone)
       OR t.SourceText LIKE N'NTI Printing has been printing in Tainan for over three decades%');

DELETE t
FROM dbo.PageText t
WHERE t.PageId = @pid
  AND (t.SourceText IN (SELECT SourceText FROM @gone)
       OR t.SourceText LIKE N'NTI Printing has been printing in Tainan for over three decades%');
PRINT CONCAT(N'careers 舊覆寫刪除 ', @@ROWCOUNT, N' 筆');

COMMIT;
GO
