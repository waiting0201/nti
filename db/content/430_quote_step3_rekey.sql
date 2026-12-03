/* =============================================================================
   430_quote_step3_rekey.sql  —  索取報價步驟 3：把後台覆寫搬到新原文上（2026-12-03）
   -----------------------------------------------------------------------------
   頁面文字覆寫以「英文原文」為 key（SourceHash = SHA-256(norm(原文))）。
   413101b 把步驟 3 的原文從「Quote with carbon estimate included」改成
   「A formal quote within one business day」，客戶在後台寫的中英文覆寫
   （如您需要包裝碳排資料…／If you need packaging emissions data…）就對不到了，
   前台退回字典預設值「一個工作天內提供正式報價」。

   客戶希望步驟 3 由後台決定 → 把兩筆覆寫的 key 改成新原文，前台改顯示後台的字，
   之後客戶在後台改第 3 格就直接生效。

   冪等：新 key 已有覆寫（客戶已在新版後台重填）就保留新的、只刪舊的。
   ============================================================================= */
SET NOCOUNT ON;
SET XACT_ABORT ON;
GO

BEGIN TRAN;

DECLARE @pid     INT          = (SELECT Id FROM dbo.Page WHERE PageKey = N'get-a-quote');
DECLARE @oldHash CHAR(64)     = '7fa9054197b5f9797fa6864a54dfbc98af7103962160d2d8b7cd017522ab5aa1'; -- Quote with carbon estimate included
DECLARE @newHash CHAR(64)     = '94845b459a6341b5d976f7847c3a93b3b9985d187c7353230a561077a5decb46'; -- A formal quote within one business day
DECLARE @newText NVARCHAR(200) = N'A formal quote within one business day';

-- 給人看：要搬的列
SELECT t.Lang, t.SourceText AS [舊原文], t.Value AS [覆寫]
FROM dbo.PageText t
WHERE t.PageId = @pid AND t.SourceHash = @oldHash;

-- 新 key 還沒有覆寫的語系：直接改 key
UPDATE t
SET    t.SourceHash = @newHash, t.SourceText = @newText, t.UpdatedAt = SYSUTCDATETIME()
FROM   dbo.PageText t
WHERE  t.PageId = @pid AND t.SourceHash = @oldHash
  AND  NOT EXISTS (SELECT 1 FROM dbo.PageText x
                   WHERE x.PageId = @pid AND x.Lang = t.Lang AND x.SourceHash = @newHash);
PRINT CONCAT(N'get-a-quote 步驟 3 覆寫改 key ', @@ROWCOUNT, N' 筆');

-- 新 key 已有覆寫的語系：以新的為準，舊的刪掉
DELETE t
FROM   dbo.PageText t
WHERE  t.PageId = @pid AND t.SourceHash = @oldHash;
PRINT CONCAT(N'get-a-quote 步驟 3 舊覆寫刪除 ', @@ROWCOUNT, N' 筆');

COMMIT;
GO
