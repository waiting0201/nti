/* =============================================================================
   0031_admin_token_version_login_failure.sql  —  後台 token 可撤銷＋登入頻率限制（2026-11-27）
   -----------------------------------------------------------------------------
   弱點掃描的兩項修正：
   - AdminUser.TokenVersion：JWT 帶版本號，每次後台請求與此欄比對；改密碼、被重設密碼、
     換角色、停用時 +1，舊 token 當場失效（原本可帶著舊權限用到過期）。
   - AdminLoginFailure：登入與改密碼的失敗紀錄，給頻率限制用（只記失敗，不鎖帳號）。

   與 EF 那條路徑的 Api/Data/Migrations/*_AdminTokenVersionLoginFailure 一對一
   （schema 權威在那邊，見 db/README 與 docs/10 §8）。冪等。
   ============================================================================= */
SET NOCOUNT ON;
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;
GO

BEGIN TRAN;

IF COL_LENGTH('dbo.AdminUser', 'TokenVersion') IS NULL
    ALTER TABLE dbo.AdminUser ADD TokenVersion INT NOT NULL
        CONSTRAINT DF_AdminUser_TokenVersion DEFAULT (0);

IF OBJECT_ID('dbo.AdminLoginFailure', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.AdminLoginFailure (
        Id          BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_AdminLoginFailure PRIMARY KEY,
        Kind        VARCHAR(20)   NOT NULL,                 -- Login|ChangePassword
        SourceIp    VARCHAR(45)   NULL,
        Username    NVARCHAR(80)  NOT NULL,
        AttemptedAt DATETIME2(0)  NOT NULL CONSTRAINT DF_AdminLoginFailure_AttemptedAt DEFAULT (SYSUTCDATETIME())
    );
    CREATE INDEX IX_AdminLoginFailure_Ip   ON dbo.AdminLoginFailure (Kind, SourceIp, AttemptedAt);
    CREATE INDEX IX_AdminLoginFailure_User ON dbo.AdminLoginFailure (Kind, Username, AttemptedAt);
END

IF NOT EXISTS (SELECT 1 FROM dbo.SchemaVersion WHERE ScriptName = N'0031_admin_token_version_login_failure.sql')
    INSERT dbo.SchemaVersion (ScriptName) VALUES (N'0031_admin_token_version_login_failure.sql');

COMMIT;
