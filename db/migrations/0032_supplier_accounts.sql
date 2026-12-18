/* =============================================================================
   0032_supplier_accounts.sql  —  供應商專區改登入制（2026-12-18 客戶定案）
   -----------------------------------------------------------------------------
   - SupplierAccount：每家供應商一組帳號（後台單元 26，docs/09 §26）。
   - SupplierDownload.SupplierAccountId：這份檔案給哪一家；NULL＝全部供應商共用。
   - SupplierDownloadLog：誰、何時、從哪個 IP 下載了哪份檔案。
   - CK_SiteSetting_Group 多 'Supplier'（專區開關 supplier.enabled 的群組；key 本身由 seed/130 建）。
   - 既有的下載檔是 mockup 示意、檔案在公開的 media 容器：清掉，免得在新欄位 NULL 下
     變成「全部共用」被每家看到。

   套用後：表 +2、外鍵 +3（CASCADE +1）、非 PK/UQ 索引 +3、CHECK 數不變。
   與 EF 那條路徑的 Api/Data/Migrations/*_SupplierAccounts 一對一
   （schema 權威在那邊，見 db/README 與 docs/10 §8）。冪等。
   ============================================================================= */
SET NOCOUNT ON;
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;
GO

BEGIN TRAN;

IF OBJECT_ID('dbo.SupplierAccount', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.SupplierAccount (
        Id           INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_SupplierAccount PRIMARY KEY,
        Username     NVARCHAR(80)  NOT NULL,      -- 不限 email 格式、建立後唯讀
        PasswordHash NVARCHAR(200) NOT NULL,      -- BCrypt，與 AdminUser 同一套
        CompanyName  NVARCHAR(200) NOT NULL,
        ContactName  NVARCHAR(100) NULL,
        Email        NVARCHAR(160) NULL,          -- 聯絡用，與登入無關
        Note         NVARCHAR(500) NULL,
        IsActive     BIT           NOT NULL CONSTRAINT DF_SupplierAccount_IsActive DEFAULT (1),
        LastLoginAt  DATETIME2(0)  NULL,
        TokenVersion INT           NOT NULL CONSTRAINT DF_SupplierAccount_TokenVersion DEFAULT (0),
        CreatedAt    DATETIME2(0)  NOT NULL CONSTRAINT DF_SupplierAccount_CreatedAt DEFAULT (SYSUTCDATETIME()),
        CreatedBy    INT           NULL,
        UpdatedAt    DATETIME2(0)  NULL,
        UpdatedBy    INT           NULL,
        IsDeleted    BIT           NOT NULL CONSTRAINT DF_SupplierAccount_IsDeleted DEFAULT (0),
        CONSTRAINT UQ_SupplierAccount_Username UNIQUE (Username)
    );
END

DELETE FROM dbo.SupplierDownloadI18n;
DELETE FROM dbo.SupplierDownload;

IF COL_LENGTH('dbo.SupplierDownload', 'SupplierAccountId') IS NULL
BEGIN
    ALTER TABLE dbo.SupplierDownload ADD SupplierAccountId INT NULL;
END
GO

IF OBJECT_ID('dbo.FK_SupplierDownload_SupplierAccount', 'F') IS NULL
    ALTER TABLE dbo.SupplierDownload ADD CONSTRAINT FK_SupplierDownload_SupplierAccount
        FOREIGN KEY (SupplierAccountId) REFERENCES dbo.SupplierAccount (Id);

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_SupplierDownload_Account' AND object_id = OBJECT_ID('dbo.SupplierDownload'))
    CREATE INDEX IX_SupplierDownload_Account ON dbo.SupplierDownload (SupplierAccountId);

IF OBJECT_ID('dbo.SupplierDownloadLog', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.SupplierDownloadLog (
        Id                 BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_SupplierDownloadLog PRIMARY KEY,
        SupplierDownloadId INT          NOT NULL
            CONSTRAINT FK_SupplierDownloadLog_Download REFERENCES dbo.SupplierDownload (Id) ON DELETE CASCADE,
        -- 帳號刪除時由後台先刪紀錄（兩條 CASCADE 路徑會撞 SQL Server 的多重串聯限制）
        SupplierAccountId  INT          NOT NULL
            CONSTRAINT FK_SupplierDownloadLog_Account REFERENCES dbo.SupplierAccount (Id),
        DownloadedAt       DATETIME2(0) NOT NULL CONSTRAINT DF_SupplierDownloadLog_DownloadedAt DEFAULT (SYSUTCDATETIME()),
        Ip                 VARCHAR(45)  NULL
    );
    CREATE INDEX IX_SupplierDownloadLog_Account  ON dbo.SupplierDownloadLog (SupplierAccountId, DownloadedAt);
    CREATE INDEX IX_SupplierDownloadLog_Download ON dbo.SupplierDownloadLog (SupplierDownloadId, DownloadedAt);
END

ALTER TABLE dbo.SiteSetting DROP CONSTRAINT CK_SiteSetting_Group;
ALTER TABLE dbo.SiteSetting ADD CONSTRAINT CK_SiteSetting_Group
    CHECK (GroupName IN ('Company','Social','Home','Mail','Supplier'));

IF NOT EXISTS (SELECT 1 FROM dbo.SchemaVersion WHERE ScriptName = N'0032_supplier_accounts.sql')
    INSERT dbo.SchemaVersion (ScriptName) VALUES (N'0032_supplier_accounts.sql');

COMMIT;
GO
