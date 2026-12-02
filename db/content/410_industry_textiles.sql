/* =============================================================================
   410_industry_textiles.sql  —  產業別追加「紡織業 Textiles」（2026-12-02）
   -----------------------------------------------------------------------------
   客戶追加產業：Projects 頁產業圖示格、Solutions 頁產業標籤、報價表單產業下拉
   三處都多了 Textiles（報價下拉的 value = textiles，API 依 Code 對到這個分類）。

   為什麼不走 EF 種子（SeedData.cs HasData）：Category 的 Id 是 IDENTITY，客戶已在
   後台自建分類（本機 Id 已到 65），HasData 必須寫死 Id，正式庫上很可能撞號。
   所以跟 db/seed/120_category.sql 一樣用自然鍵 (CategoryType, Code) 判斷，Id 交給 IDENTITY。

   冪等，可重跑。客戶在後台改過名稱或停用的話，這支不會覆寫。
   ============================================================================= */
SET NOCOUNT ON;
SET XACT_ABORT ON;
GO

BEGIN TRAN;

IF NOT EXISTS (SELECT 1 FROM dbo.Category WHERE CategoryType = 'Industry' AND Code = 'textiles')
    INSERT dbo.Category (CategoryType, Code, SortOrder, IsActive)
    VALUES ('Industry', 'textiles', 110, 1);

INSERT dbo.CategoryI18n (CategoryId, Lang, Name)
SELECT c.Id, x.Lang, x.Name
FROM dbo.Category c
CROSS APPLY (VALUES ('zh', N'紡織業'), ('en', N'Textiles')) x (Lang, Name)
WHERE c.CategoryType = 'Industry' AND c.Code = 'textiles'
  AND NOT EXISTS (SELECT 1 FROM dbo.CategoryI18n i WHERE i.CategoryId = c.Id AND i.Lang = x.Lang);

COMMIT;
GO

SELECT c.Id, c.Code, c.SortOrder, c.IsActive, i.Lang, i.Name
FROM dbo.Category c JOIN dbo.CategoryI18n i ON i.CategoryId = c.Id
WHERE c.CategoryType = 'Industry' AND c.Code = 'textiles'
ORDER BY i.Lang;
GO
