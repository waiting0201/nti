# 10 · 後端技術規範 Backend Design — Harness 規範書

| 欄位 | 內容 |
|------|------|
| **主責 Agent** | `backend-engineer` |
| **共責 Agent** | `system-analyst`（契約／schema／權限模型）、`code-review-optimizer`（合併前審查） |
| **搭配 Skills** | `run`、`verify`、`code-review`／`simplify`、`security-review` |
| **對應階段** | P4（後端／CMS／API 實作）／P6（表單）／持續維護 |
| **核心定位** | 本文件規範**怎麼寫**；[`04-api.md`](04-api.md) 規範**寫什麼**。P4 開工後，所有後端程式碼以本文件為唯一施工標準。 |
| **範本來源** | `/Users/tim/webapps/Jabez/Api`（同技術棧、已上線）與其 `docs/backend-design.md`。凡標註「Jabez 已驗證」者為實戰結論，不再重新評估。 |

---

## 1. 上游輸入

| 來源 | 用途 |
|------|------|
| [`04-api.md`](04-api.md) | API 契約：端點清單、權限碼對照、回應信封（本文件 §5 為其實作規格） |
| [`08-database.md`](08-database.md) | 資料表 DDL、多語策略、索引、種子 —— 本文件 §8 定義如何以 EF Core 表達 |
| [`09-cms-admin.md`](09-cms-admin.md) | 23 個後台單元、上傳尺寸規則、**權限矩陣（173 列，權威來源）** |
| [`03-backend.md`](03-backend.md) | 領域範圍與模組邊界 |
| [`07-deployment.md`](07-deployment.md) | Azure 資源與部署地圖（本文件 §11 為其 CI/CD 落地） |
| [`db/README.md`](../db/README.md) | **Azure SQL Basic 相容性 checklist**（§8.6 沿用該表） |

---

## 2. 執行環境與相依

### 2.1 執行模型（關鍵分水嶺）

**Azure Functions v4 — Isolated Worker Model + ASP.NET Core Integration。**

`Program.cs` 使用 `ConfigureFunctionsWebApplication()`（**不是** `ConfigureFunctionsWorkerDefaults()`）。這個選擇決定了整套程式碼的形狀：

| | ASP.NET Core Integration（本專案） | Worker Defaults（**不用**） |
|---|---|---|
| Handler 參數 | `HttpRequest` | `HttpRequestData` |
| Handler 回傳 | `IActionResult` | `HttpResponseData` |
| 讀 body | `req.ReadFromJsonAsync<T>()` | `await new StreamReader(...)` |
| 讀 form | `req.ReadFormAsync()` → `IFormFile` | 需自行解析 multipart |
| 例外處理 | `context.GetHttpContext()` 寫回應 | `HttpResponseData` |

> ⚠️ 網路上多數 isolated worker 範例是後者。**抄範例前先確認它用的是哪一套**，混用會出現 `HttpRequestData` 無法轉型的編譯錯誤。（Jabez 已驗證）

### 2.2 專案設定

- `net10.0`、`AzureFunctionsVersion` = `v4`、`OutputType` = `Exe`
- `Nullable=enable`、`ImplicitUsings=enable`
- `RootNamespace` = `Nti.Api`
- 根目錄放 `global.json` 鎖 SDK（`10.0.1xx` + `rollForward: latestFeature`），避免不同機器 SDK 版本產出的 Migration 有差異
- `local.settings.json` 設 `CopyToPublishDirectory=Never`（見 §10）

### 2.3 套件與版本注意事項

| 套件 | 用途 | 注意 |
|---|---|---|
| `Microsoft.Azure.Functions.Worker` + `.Extensions.Http.AspNetCore` | 執行模型 | 需 AspNetCore 版才有 §2.1 的整合 |
| `Microsoft.EntityFrameworkCore.SqlServer` (10.x) | 寫入 + Migration | 見 §8.1 |
| `Dapper` (2.x) | 讀取 | 見 §8.2 |
| `Microsoft.ApplicationInsights.WorkerService` | 遙測 | **必須 2.x。3.x 在 isolated worker 會 `TypeLoadException`**（Jabez 已驗證） |
| `BCrypt.Net-Next` | 密碼雜湊 | 見 §7.4 |
| `Azure.Storage.Blobs` | 檔案 | 本機用 Azurite |
| `System.IdentityModel.Tokens.Jwt` | JWT 自簽 | 見 §7.1 |

### 2.4 `host.json`

`routePrefix` 設為 **`api/v1`**，使 §4 的 `AppRouter` 只需處理版本後的路徑，而 `04-api.md` §3 列出的 `/solutions`、`/admin/quote` 等即為對外的 `/api/v1/solutions`、`/api/v1/admin/quote`。

```jsonc
{
  "version": "2.0",
  "extensions": { "http": { "routePrefix": "api/v1" } },
  "logging": {
    "applicationInsights": {
      "samplingSettings": { "isEnabled": true, "excludedTypes": "Request" }
    }
  }
}
```

---

## 3. 目錄結構與分層鐵律

```
Api/
├── Api.csproj  host.json  Program.cs
├── local.settings.example.json      # 進版控；local.settings.json 不進
├── Functions/                       # trigger binding，僅此而已
│   ├── RouterFunction.cs            # 唯一 HTTP entry point（catch-all）
│   ├── PublishScheduleFunction.cs   # Timer：上下架排程生效
│   └── OrphanMediaFunction.cs       # Timer：孤兒檔清除
├── Routing/
│   ├── AppRouter.cs                 # 分派 + 授權（partial class）
│   ├── AppRouter.Public.cs          # 前台唯讀路由表
│   └── AppRouter.Admin.cs           # 後台路由表 + 權限對照
├── Middleware/ExceptionMiddleware.cs
├── Handlers/                        # <Unit>Handler.cs
├── Services/                        # I<X>Service.cs + <X>Service.cs
│   └── Dapper/                      # <Unit>ReadService.cs（純讀）
├── Models/
│   ├── Entities/                    # EF Core POCO
│   └── Dtos/                        # <Unit>Dtos.cs（一單元一檔）
├── Data/
│   ├── AppDbContext.cs  AppDbContextFactory.cs
│   ├── Configurations/              # <Entity>Configuration.cs
│   └── Migrations/                  # ★ schema 權威來源
└── Common/                          # ApiResponse / AppException / Clock / Constants / Helpers
```

### 3.1 各層職責

| 層 | 路徑 | 職責 | 命名 |
|---|---|---|---|
| Function | `Functions/` | 只做 trigger binding，立刻轉交 | `RouterFunction`、`<X>Function`（Timer） |
| Router | `Routing/` | segments 拆解 → JWT 驗證 → 權限檢查 → List Pattern 分派 | `AppRouter` partial |
| Handler | `Handlers/` | HTTP 解析／參數驗證／業務協調／`ApiResponse` 包裝 | `<Unit>Handler.cs`，`<Unit>` 用 [`09-cms-admin.md` §2](09-cms-admin.md) 的單元代號 |
| Service | `Services/` | 跨 Handler 共用的業務協調（JWT／Blob／Email／Audit／Lang） | `<X>Service.cs` + `I<X>Service.cs` |
| ReadService | `Services/Dapper/` | **純讀取** SQL + DTO 投影 | `<Unit>ReadService.cs` + `I<Unit>ReadService.cs` |
| Data | `Data/` | 寫入、交易、schema | `<Entity>Configuration.cs` |
| Common | `Common/` | 純函式 static helper、常數、統一時間源 | `<X>Helper.cs`／`<X>Calculator.cs` |

### 3.2 鐵律

1. **Handler 內禁止直接寫 SQL** —— 讀走 Dapper ReadService，寫走 `AppDbContext`。
2. **ReadService 禁止寫入** —— 任何 INSERT/UPDATE/DELETE 一律 EF Core。
3. **Service 禁止回傳 HTTP** —— 只有 Handler 呼叫 `ApiResponse.Ok(...)`／`Fail(...)`。
4. **Handler 內禁止重複檢查權限碼** —— 授權集中在 `AppRouter`（§7.5）。唯一例外是欄位級可見性（目前 NTI 無此需求）。
5. **禁止引入**：Repository Pattern、In-Process Model、自訂 IoC 容器、AutoMapper。
6. 一個單元一個 Handler、一個 ReadService、一個 Dtos 檔。**單元代號逐字對應** 09 §2 與權限碼，不做單複數轉換。

---

## 4. `Program.cs` 組成

唯一的 composition root，所有註冊都在這裡手寫，**不用組件掃描**（註冊清單本身就是模組清冊，可讀性優先）。

```csharp
var host = new HostBuilder()
    .ConfigureFunctionsWebApplication(worker =>
    {
        worker.UseMiddleware<ExceptionMiddleware>();      // 包住整個 Function 執行
    })
    .ConfigureServices((ctx, services) =>
    {
        var cfg = ctx.Configuration;

        // ── 遙測：isolated worker 少了這兩行，所有 ILogger 輸出都不會進 App Insights
        services.AddApplicationInsightsTelemetryWorkerService();
        services.ConfigureFunctionsApplicationInsights();

        // ── JSON camelCase：★ 兩處都要設，少一處就會半邊 PascalCase
        services.Configure<JsonOptions>(o =>              // IActionResult 回應序列化
        {
            o.JsonSerializerOptions.PropertyNamingPolicy        = JsonNamingPolicy.CamelCase;
            o.JsonSerializerOptions.PropertyNameCaseInsensitive = true;
        });
        services.ConfigureHttpJsonOptions(o =>            // ReadFromJsonAsync 反序列化
        {
            o.SerializerOptions.PropertyNamingPolicy        = JsonNamingPolicy.CamelCase;
            o.SerializerOptions.PropertyNameCaseInsensitive = true;
        });

        var connStr = cfg["ConnectionStrings:DefaultConnection"]
            ?? throw new InvalidOperationException("ConnectionStrings:DefaultConnection is required.");

        // ── EF Core（寫入）
        services.AddDbContext<AppDbContext>(opt =>
            opt.UseSqlServer(connStr, sql =>
            {
                sql.EnableRetryOnFailure(3);              // ★ 影響交易寫法，見 §8.1
                sql.UseQuerySplittingBehavior(QuerySplittingBehavior.SplitQuery);
            }));

        // ── Dapper（讀取）：與 EF Core 共用同一條連線字串
        services.AddScoped<IDbConnection>(_ => new SqlConnection(connStr));

        // Singleton：只讀設定、無狀態
        services.AddSingleton<IJwtService, JwtService>();
        services.AddSingleton<IBlobStorageService, BlobStorageService>();
        services.AddSingleton<IEmailService, EmailService>();
        services.AddHttpClient<IBotCheckService, RecaptchaService>(c => c.Timeout = TimeSpan.FromSeconds(8));

        // Scoped：碰 AppDbContext / IDbConnection
        services.AddScoped<IAuditService, AuditService>();
        services.AddScoped<INewsReadService, NewsReadService>();
        // ... 每個單元一列
        services.AddScoped<NewsHandler>();
        // ... 每個單元一列
        services.AddScoped<AppRouter>();
        services.AddHttpContextAccessor();
    })
    .Build();

// 啟動時套用 pending migration（schema 權威，見 §8.4）
using (var scope = host.Services.CreateScope())
{
    await scope.ServiceProvider.GetRequiredService<AppDbContext>().Database.MigrateAsync();
}

await host.RunAsync();
```

### 4.1 DI 生命週期慣例

| 生命週期 | 適用 | 例 |
|---|---|---|
| `Singleton` | 只讀設定、無 per-request 狀態 | `JwtService`、`BlobStorageService`、`EmailService` |
| `Scoped` | 依賴 `AppDbContext` 或 `IDbConnection` | **所有 Handler、所有 ReadService、`AppRouter`**、`AuditService` |
| `Transient` | 不使用 | — |

> 把 `Handler` 誤設 Singleton 會捕獲已釋放的 `DbContext`，且錯誤在高併發下才浮現。**沒有例外**：碰 DB 的一律 `Scoped`。

---

## 5. 統一回應格式

> 本節是 [`04-api.md`](04-api.md) §2 的實作規格。**所有端點一律回傳此信封，禁止直接回傳裸 data。**

### 5.1 `ApiResponse<T>`

```csharp
namespace Nti.Api.Common;

public sealed class ApiResponse<T>
{
    public bool     Success   { get; init; }
    public string?  Code      { get; init; }                    // 成功時 null；失敗時為 §5.4 的錯誤碼
    public T?       Data      { get; init; }
    public string   Message   { get; init; } = string.Empty;    // 給人看
    public string[] Errors    { get; init; } = [];              // 細節（欄位驗證訊息等）
    public string   Timestamp { get; init; } = DateTimeOffset.UtcNow.ToString("o");
}

public static class ApiResponse
{
    public static ApiResponse<T> Ok<T>(T data, string message = "Success") =>
        new() { Success = true, Data = data, Message = message };

    public static ApiResponse<object?> Ok(string message = "Success") =>
        new() { Success = true, Data = null, Message = message };

    public static ApiResponse<object?> Fail(string code, string message, params string[] errors) =>
        new() { Success = false, Code = code, Data = null, Message = message, Errors = errors };
}
```

序列化後（camelCase）：

```jsonc
// 成功
{ "success": true, "code": null, "data": { ... }, "message": "Success", "errors": [], "timestamp": "..." }
// 失敗
{ "success": false, "code": "VALIDATION_REQUIRED", "data": null,
  "message": "缺少必填欄位。", "errors": ["email is required"], "timestamp": "..." }
```

> `code` 欄是 NTI 相對 Jabez 的增補，用來承接 04 §2 原訂的 `{ code, message, details }`：**`code` 給程式判斷、`message` 給人看、`errors` 放細節**。前端一律以 `code` 分支，不得比對 `message` 字串。

### 5.2 `PagedResult<T>`

```csharp
public sealed record PagedResult<T>(
    IEnumerable<T> Items, int TotalCount, int Page, int PageSize, int TotalPages);
```

### 5.3 分頁雙模式

同一 URL 兩種行為（Jabez 已驗證，省掉一組 `/lookup` 端點）：

- 帶 `page` 或 `pageSize` → `data` 為 `PagedResult<T>`
- 兩者皆無 → `data` 為平面陣列（供後台下拉選單、前台完整清單）

```csharp
int page     = int.TryParse(req.Query["page"],     out var p)  ? Math.Max(1, p)         : 1;
int pageSize = int.TryParse(req.Query["pageSize"], out var ps) ? Math.Clamp(ps, 1, 100) : 20;
```

**`pageSize` 一律 `Math.Clamp(ps, 1, 100)`，禁止無上限** —— Azure SQL Basic 只有 5 DTU，一個 `pageSize=99999` 就能拖垮全站。後台清單預設 20（[`09-cms-admin.md` §5](09-cms-admin.md)）。

### 5.4 錯誤碼值域

| `code` | HTTP | 用於 |
|---|---|---|
| `VALIDATION_REQUIRED` | 400 | 缺必填欄位 |
| `VALIDATION_FORMAT` | 400 | 格式錯誤（email、日期、slug） |
| `VALIDATION_RANGE` | 400 | 長度／數值超出範圍（SEO Title 70 字等） |
| `AUTH_INVALID_CREDENTIALS` | 401 | 帳密錯誤 |
| `AUTH_TOKEN_INVALID` | 401 | token 缺失／過期／簽章不符 |
| `AUTH_MUST_CHANGE_PASSWORD` | 403 | `MustChangePassword=1` 尚未改密碼 |
| `AUTH_ACCOUNT_INACTIVE` | 403 | 帳號停用 |
| `FORBIDDEN` | 403 | 權限碼不足（§7.5） |
| `NOT_FOUND` | 404 | 資源不存在／未上架 |

| `CONFLICT_DUPLICATE` | 409 | slug、`Code`、email 重複 |
| `CONFLICT_STATE` | 409 | 狀態不允許此操作（如上架但缺英文語系） |
| `UPLOAD_TYPE` | 400 | 副檔名或 magic bytes 不在白名單 |
| `UPLOAD_SIZE` | 400／413 | 單檔 > 20MB、超過 5 個、合計 > 95MB；請求本文過大回 413 |
| `UPLOAD_CONTENT` | 400 | 報價附件 ZIP 內含執行檔／腳本／捷徑／巢狀壓縮檔、路徑穿越、異常壓縮比，或 ZIP 損毀 |
| `RATE_LIMITED` | 429 | 公開表單／登入頻率限制（§9.6） |
| `BOT_CHECK_FAILED` | 400 | reCAPTCHA v3 未通過（分數低於門檻、action 不符或驗證服務異常） |
| `INTERNAL` | 500 | 未預期例外（不得洩漏堆疊） |

新增錯誤碼時同步更新本表與 `Common/ErrorCodes.cs`，並在 04 的變更紀錄補記。

---

## 6. 例外處理

### 6.1 `AppException`

```csharp
public sealed class AppException(string code, string message, int statusCode = 400) : Exception(message)
{
    public string Code       { get; } = code;
    public int    StatusCode { get; } = statusCode;

    public static AppException NotFound(string resource)  => new(ErrorCodes.NotFound, $"{resource} 不存在。", 404);
    public static AppException Unauthorized(string? d = null) => new(ErrorCodes.AuthTokenInvalid, d ?? "未授權。", 401);
    public static AppException Forbidden(string? d = null)    => new(ErrorCodes.Forbidden, d ?? "權限不足。", 403);
    public static AppException BadRequest(string code, string detail) => new(code, detail, 400);
    public static AppException Conflict(string code, string detail)   => new(code, detail, 409);
}
```

**禁止 `throw new Exception(...)`** —— 沒有 code、沒有 status，只會變成 500。

### 6.2 `ExceptionMiddleware`

`IFunctionsWorkerMiddleware`（worker 層，**不是** ASP.NET Core middleware），透過 `context.GetHttpContext()` 寫回應：

- `AppException` → `LogWarning` + 對應 status + 其 `Code`
- `InvalidOperationException` 且訊息含 `Incorrect Content-Type` → 400 `UPLOAD_TYPE`。這是 `ReadFormAsync` 對非 multipart 請求的行為，必須單獨接住否則會變 500（Jabez 已驗證）
- 其他 → `LogError` + 500 `INTERNAL`，**對外只回通用訊息**，細節只進 App Insights
- 寫回應前檢查 `httpContext.Response.HasStarted`

---

## 7. 認證與授權

### 7.1 JWT 自簽

使用自寫 `JwtService`（HS256），**不接 `AddAuthentication().AddJwtBearer()`** —— isolated worker 的 middleware pipeline 與 ASP.NET Core 不同，自己驗證比接管線可控（Jabez 已驗證）。

要點：
- `JwtSecurityTokenHandler { MapInboundClaims = false }`，保持 claim 原名（`sub`／`name`／`email`）
- `TokenValidationParameters` 全開（issuer／audience／lifetime／signing key），`ClockSkew = 30s`
- 驗證失敗一律回 `null`，由呼叫端轉 401，**不讓例外冒出**

### 7.2 只有一套身分

**前台全站匿名**，只有後台管理員需要登入：

| | 後台 |
|---|---|
| 資料表 | `AdminUser` / `Role` / `RolePermission` |
| audience | `nti-admin` |
| claims | `roles`、`permissions`、`is_superadmin` |
| 可達路由 | `/admin/*`、`/auth/admin/*` |

> 原本規劃的前台會員（audience `nti-web`）已於 **2026-09-06 移出專案範圍**——客戶
> 2026-08-31 版 sitemap 沒有會員節點。`AppRouter` 因此只驗一種 audience；非 `/admin/*`
> 且不在白名單的路由回 404（§7.6）。

### 7.3 Token 生命週期

- access token：`Jwt__ExpiryMinutes`（後台 60 分鐘）
- refresh token：`Convert.ToBase64String(RandomNumberGenerator.GetBytes(64))` 的不透明字串，存 DB
- **rotation**：每次 refresh 撤銷舊 token（`IsRevoked=1`）並發新的一對；偵測到已撤銷 token 被重用 → 撤銷該使用者全部 token

### 7.4 密碼

- `BCrypt.Net.BCrypt.HashPassword` / `.Verify`，work factor 用預設
- **密碼長度下限 6 碼**（2026-09-06 由 8 放寬）。權威為 `AuthHandler.MinPasswordLength`，
  前端 `apps/admin/src/pages/Login.tsx` 的 `MIN_PASSWORD_LENGTH` 要跟著改
- **登入識別是 `AdminUser.Username`，不限定 email 格式**（2026-09-06）。`Email` 是選填的
  通知信箱，token 的 `email` claim 因此可能不存在——身分一律看 `sub`，不要拿 email 當識別
- **後台帳號的密碼由建立者直接指定**（2026-09-09）：`POST /admin/admin` 收 `password`，
  忘記密碼走 `PUT /admin/admin/{id}/password`（權限 `admin.edit`）。兩者都不寄信、
  也不回傳密碼，`MustChangePassword` 一律清為 false——密碼是人選的，沒有再逼改一次的理由
- 正式環境第一位超管由部署流程建立：隨機密碼 + `MustChangePassword=1`
  （`BOOTSTRAP_SUPERADMIN_USERNAME` / `_EMAIL` / `_PASSWORD`，見 `SuperAdminBootstrapper`）
- 登入失敗訊息不區分「帳號不存在」與「密碼錯誤」，一律 `AUTH_INVALID_CREDENTIALS`

### 7.5 授權集中在 Router：**預設拒絕**

```csharp
private static string? GetRequiredPermission(string method, string[] segments) =>
    (method, segments) switch
    {
        ("GET",            ["admin", "news", ..])  => PermissionCodes.NewsView,
        ("POST",           ["admin", "news"])      => PermissionCodes.NewsEdit,
        ("PUT" or "PATCH", ["admin", "news", _])   => PermissionCodes.NewsEdit,
        ("DELETE",         ["admin", "news", _])   => PermissionCodes.NewsDelete,
        // ... 各單元逐條
        _ => DenySentinel,      // ★ 未列出的 /admin/* 一律拒絕
    };
```

> Jabez 此處的預設是 `_ => null`（＝登入即可），其文件自承是已知風險。**NTI 改為預設拒絕**：新增 `/admin/*` 端點若忘了補權限表，會直接 403 而不是靜默放行。非 `/admin/*` 的公開路由走 `IsPublicRoute` 白名單，不經此表。

`RequirePermission` 檢查 `permissions` claim；`is_superadmin=true` 自動通過。權限碼值域＝[`09-cms-admin.md` §6](09-cms-admin.md) 的 173 列，與 `db/seed/110_role_permission.sql` 逐字對應（§9.2）。

### 7.6 公開路由白名單

`IsPublicRoute` 對應 [`04-api.md`](04-api.md) §3.1／§3.2 的前台唯讀端點與兩支表單端點。白名單是**列舉式**，新增前台端點時必須補進去，否則會直接回 404——前台沒有會員系統，這張白名單就是前台的完整範圍。

---

## 8. 資料存取（EF Core 寫 + Dapper 讀）

> **2026-09-02 決策**：資料存取由原訂的 Dapper 單軌改為雙軌，**schema 權威來源為 `Api/Data/Migrations/`**。`db/` 目錄降為參考實作與交付腳本（見 [`db/README.md`](../db/README.md)）。

### 8.1 寫入：EF Core

- Entity 為單純 POCO，設定全寫在 `Data/Configurations/<Entity>Configuration.cs`，由 `ApplyConfigurationsFromAssembly` 自動套用
- `AppDbContextFactory`（`IDesignTimeDbContextFactory`）供 `dotnet ef` 使用
- **交易必須包 execution strategy**：因為啟用了 `EnableRetryOnFailure`，直接 `BeginTransactionAsync` 會被擋下（Jabez 已驗證）

```csharp
var strategy = db.Database.CreateExecutionStrategy();
await strategy.ExecuteAsync(async () =>
{
    await using var tx = await db.Database.BeginTransactionAsync();
    // ... 多表寫入（例如主表 + 兩筆 i18n）
    await db.SaveChangesAsync();
    await tx.CommitAsync();
});
```

### 8.2 讀取：Dapper ReadService

```csharp
public sealed class NewsReadService(IDbConnection db) : INewsReadService
{
    private const string BaseSelect = """
        SELECT n.Id, n.CategoryId, n.CoverImagePath, n.PublishDate, n.SortOrder,
               i.Title, i.Slug, i.Summary, i.SeoTitle, i.SeoDescription, i.CanonicalUrl
        FROM News n
        INNER JOIN NewsI18n i ON i.NewsId = n.Id AND i.Lang = @Lang
        """;

    /// <summary>前台可見性條件，所有公開查詢共用（避免條件漂移）</summary>
    private const string PublicFilter = """
        WHERE n.IsDeleted = 0 AND n.IsPublished = 1
          AND (n.PublishAt   IS NULL OR n.PublishAt   <= @Now)
          AND (n.UnpublishAt IS NULL OR n.UnpublishAt >  @Now)
        """;

    public async Task<PagedResult<NewsListDto>> GetPagedAsync(string lang, int page, int pageSize)
    {
        var p = new { Lang = lang, Now = Clock.UtcNow, Skip = (page - 1) * pageSize, Take = pageSize };
        var countSql = $"SELECT COUNT(*) FROM News n INNER JOIN NewsI18n i ON i.NewsId = n.Id AND i.Lang = @Lang {PublicFilter}";
        var sql = $"""
            {BaseSelect}
            {PublicFilter}
            ORDER BY n.PublishDate DESC, n.Id DESC
            OFFSET @Skip ROWS FETCH NEXT @Take ROWS ONLY
            """;
        int total = await db.ExecuteScalarAsync<int>(countSql, p);
        var rows  = await db.QueryAsync<NewsListDto>(sql, p);
        return new PagedResult<NewsListDto>(rows, total, page, pageSize,
            Math.Max(1, (int)Math.Ceiling((double)total / pageSize)));
    }
}
```

規則：
- SQL 一律 `const string` raw string literal，**完全參數化**，禁止字串串接使用者輸入
- 共用片段（可見性條件、關鍵字篩選）抽成 `const` 或 `BuildXxxFilter()`，避免「清單看得到、詳細頁 404」這類條件漂移
- 分頁一律 `OFFSET/FETCH NEXT` + 另跑 `COUNT(*)`
- 介面放成對的 `I<Unit>ReadService.cs`

### 8.3 多語（NTI 特有，Jabez 無先例）

- 可翻譯文字在 `{Entity}I18n`，PK = (`{Entity}Id`, `Lang`)，`Lang` 值域 `'zh'` / `'en'`
- **語系解析**：`?lang=` 優先，其次 `Accept-Language`，皆無則 `'zh'`。集中在 `Common/LangResolver.cs`，Handler 呼叫一次後往下傳，**不讓 ReadService 自己讀 `HttpRequest`**
- **缺語系不 fallback**（[`08-database.md`](08-database.md) §2.5）→ 前台查詢一律 **`INNER JOIN` i18n 子表**，該語系無資料即不出現在清單、詳細頁回 404 `NOT_FOUND`
- 後台查詢相反：用 `LEFT JOIN` 兩語系，供「中英完成度 badge」與雙分頁編輯（09 §5.3）
- 上架時檢查兩語系齊備，缺則 409 `CONFLICT_STATE`
- slug 唯一鍵是 `(Lang, Slug)`，中英可不同網址；`hreflang` 由同一 `Id` 的兩筆 i18n 推導，不落欄位

### 8.4 稽核與上下架欄位的統一填法

override `SaveChangesAsync`，集中填 [`08-database.md`](08-database.md) §2.3 的稽核五欄：

- 新增 → `CreatedAt = Clock.UtcNow`、`CreatedBy = 目前 AdminUser.Id`
- 修改 → `UpdatedAt` / `UpdatedBy`
- 刪除 → **真刪**（2026-09-09 改，原為一律軟刪）。`Remove()` 就是 `DELETE`，`SaveChangesAsync`
  不再把 `Deleted` 改寫成 `IsDeleted = 1`
  - 改的理由與 `AdminUser` 當初改真刪是同一個：軟刪的那一列從清單消失、前台也查不到，
    卻仍佔著 slug、分類代號這些唯一鍵，同名重建被擋成「已存在」——操作者看到的是
    「刪了卻沒刪掉，而且名字再也用不回來」
  - 子表（17 張 `*I18n`、`SolutionItem`、`QuoteAttachment`、`NewsTag`）的 FK 為
    `ON DELETE CASCADE`，跟著主檔走。**新增子表時要一併設 Cascade**，
    否則那個單元一按刪除就撞 FK；`db/verify` 有「CASCADE 外鍵數 = 20」的斷言守著
  - 仍是 `Restrict` 的是「被引用」而非「被擁有」的關聯：`Category`、`Tag`、
    `QuoteRequest → Solution`。這類刪除由 handler 先擋並給出理由（「仍有 N 筆內容引用」），
    漏擋的則由 `ExceptionMiddleware` 把 SQL 547 翻成 409
  - `IsDeleted` 欄位與查詢中的 `IsDeleted = 0` 條件**保留**（索引依賴它、日後要對特定表
    恢復軟刪也不必再開遷移），但**沒有任何一處寫入它**
  - 既有的軟刪列由 migration `HardDeleteCascades` 一次清掉

- 目前使用者由 `IHttpContextAccessor` 取 `sub` claim

前台所有查詢共用 §8.2 的 `PublicFilter`。

### 8.5 08-database 既有規格如何以 EF Core 表達

| 08／`db/` 的規格 | EF Core Configuration 寫法 |
|---|---|
| 所有約束具名（`PK_`／`FK_`／`UQ_`／`CK_`／`DF_`） | `HasConstraintName(...)`、`HasCheckConstraint("CK_...", "...")`、`HasDefaultValue`／`HasDefaultValueSql` 後於 Migration 內指定名稱 |
| Category 型別安全的 9 條 PERSISTED 常數計算欄 | `Property(x => x.CategoryTypeGuard).HasComputedColumnSql("'News'", stored: true)` + `HasOne().WithMany().HasForeignKey(x => new { x.CategoryId, x.CategoryTypeGuard })` |
| filtered unique index（`UX_Vlog_MainFeature`、可為 NULL 的 `Code`） | `HasIndex(...).IsUnique().HasFilter("[Code] IS NOT NULL")` |
| 定序 `Latin1_General_100_CI_AS_SC` | 資料庫由 `az sql db create --collation` 建立；Migration 不改定序 |
| 種子：角色 3／權限 167／Category 44／SiteSetting 15／Page 29／Solution 4 | `HasData(...)` 寫在各自的 Configuration，**Id 固定硬編**（跨環境一致，對日後內容遷移對照與 hotfix SQL 很重要） |
| 時間欄 `DATETIME2(0)` 存 UTC | `HasColumnType("datetime2(0)")` |
| 狀態欄 `VARCHAR(20)` + `CHECK` | `HasColumnType("varchar(20)")` + `HasCheckConstraint` |
| `SchemaVersion` 表 | 由 EF 的 `__EFMigrationsHistory` 取代；`db/` 版保留供交付腳本使用 |
| 具名 DEFAULT 約束（`DF_*`） | `modelBuilder.UseNamedDefaultConstraints()`，自動命名為 `DF_<表>_<欄>`。少了這行，EF 產出的是匿名約束，`verify` 的「匿名約束數 = 0」會直接 FAIL |
| 索引寧缺勿濫（Basic 5 DTU） | EF 預設**每條外鍵自動建索引**（35 條 FK ＝ 35 個多餘索引）。`ConfigureConventions` 移除 `ForeignKeyIndexConvention`，索引只留 08 §5 明列的 20 條 |
| 預設值為 `true` 的 bool 欄位 | 必須設 `ValueGenerated.Never`。`HasDefaultValue(true)` 會讓 EF 在值等於 CLR 預設（`false`）時**把整欄從 INSERT 拿掉**，於是 `IsPublished = false` 進 DB 變成 1 且無錯誤訊息——「先建好、暫不上架」會被靜默上架。`AppDbContext` 以迴圈掃全模型統一處理 |

### 8.6 Azure SQL Basic 相容性

**[`db/README.md`](../db/README.md) 的「Azure SQL 相容性 checklist」（禁用語法表 + 預設值差異表）繼續適用**，只是檢查對象從手寫 `.sql` 換成 EF Migration 產出的 SQL。

每次 `dotnet ef migrations add` 後**必須**跑一次 `dotnet ef migrations script` 並逐條對照該表 —— 特別是 `CREATE INDEX ... WITH (ONLINE = ON)`（Basic 不支援）與資料壓縮相關選項。本機容器是 Developer Edition，這些在本機都跑得過。

### 8.7 效能底線（Basic 5 DTU）

- 索引寧缺勿濫（[`08-database.md`](08-database.md) §5）
- 禁止 N+1：清單頁的關聯資料在同一支 SQL 用 JOIN 取回，或一次 `QueryMultiple`
- ⚠️ 前台**每個請求**都會打唯讀端點（2026-09-11 拿掉 ISR 之後）——原本這裡寫的是「由 ISR 承接流量，API 不承擔每次請求」，已經不成立。Azure SQL Basic 的 5 DTU 是這條路徑上最先撐不住的一環
- 後台清單一律分頁

---

## 9. 橫切關注

### 9.1 時間

`Common/Clock.cs` 是唯一時間源，**業務邏輯禁用 `DateTime.Now` / `DateTime.UtcNow`**（例外只有 JWT 有效期與 cron 判定）。它提供兩個時間，用途不可互換：

| | 用途 |
|---|---|
| `Clock.UtcNow` | **所有寫進 DB 與拿來比較 DB 時間欄的值**：稽核五欄、上下架時間窗、`SubmittedAt`／`ConsentAt`、`PublicFilter` 的 `@Now` |
| `Clock.Now`／`Clock.Today` | 台北時區，**只給顯示與營業日判定**；不得寫入 DB |

> ⚠ 本節初版寫「稽核欄位與上下架比較一律 `Clock.Now`」，與 [`08-database.md` §2.2](08-database.md)（時間欄存 UTC、DDL 預設值為 `SYSUTCDATETIME()`）相衝突：EF 寫入會是台北時間、DB 預設值會是 UTC，同一欄兩種時區，上下架時間窗還會整整差 8 小時。**儲存語意屬 schema 規範，以 08 為準**，故持久化一律 UTC。

### 9.2 常數

`Common/Constants.cs` 內以 static class 分組：

| class | 內容 | 權威來源 |
|---|---|---|
| `PermissionCodes` | 173 列權限碼 | [`09-cms-admin.md` §6](09-cms-admin.md) ＝ `db/seed/110_role_permission.sql` |
| `RoleNames` | 超級管理員／內容編輯／檢視者 | 09 §6 |
| `CategoryTypes` | 九種 `CategoryType` | [`08-database.md`](08-database.md) §4.1 |
| `PageKeys` | 29 個固定頁 key | 08 §4／`db/seed/140_page.sql` |
| `QuoteStatuses` | `New/InProgress/Quoted/Closed/Spam` | [`03-backend.md`](03-backend.md) §3 |
| `ContactStatuses` | `New/Replied/Closed/Spam` | 03 §3 |
| `ErrorCodes` | §5.4 全表 | 本文件 |

**這些字串在程式中不得再出現字面值。**

### 9.3 AuditLog（2026-09-06 移出本期範圍）

操作紀錄不做。`AuditLog` 表、`IAuditService`／`AuditService`、`AppRouter` 的稽核寫入與 `RetentionCleanupFunction` 皆已移除；`IAuditable`（`CreatedAt`／`CreatedBy`／`UpdatedAt`／`UpdatedBy`／`IsDeleted`）是另一回事，照舊。

單元 24 保留，內容改為只有信件紀錄（§9.4），權限碼 `audit.view`／`audit.resend` 沿用。

### 9.4 EmailLog

`POST /quotes`、`POST /contacts` 的業務通知信與客戶確認信，**寄送結果一律寫 `EmailLog`**（成功與失敗都寫）。寄信失敗**不得讓表單提交失敗** —— 表單資料先落庫、回 200，寄信失敗只記 log 並允許後台 `POST /admin/audit/emails/{id}/resend` 重寄。

信件內容由 `FormMailService` 從原始的報價單／聯絡訊息組出（2026-11-05）：

- **內容不存在 `EmailLog`**，重寄時從原始資料重組——表單送出與重寄走同一條路，兩邊寄出去的信一致，`EmailLog` 也不多存一份個資。原始資料已刪除時重寄回 409 `CONFLICT_STATE`。
- 重寄的收件者：內部通知寄**目前**的收件者設定（通知寄不出去常是收件者填錯，改好再重寄才有意義）；客戶確認信寄回原本的客戶信箱。
- 內部通知列出客戶填的全部欄位（附件只列檔名與大小，下載仍限超管），`Reply-To` 設為客戶信箱，收件同仁直接回覆就回給客戶。
- 客戶確認信依填表語系（`SourceLang`）寄中文或英文，頁尾的公司名稱／電話／信箱讀網站設定。
- 後台設定 `mail.bcc` 有值時，**每封信**都密件副本給它（逗號或分號分隔，格式錯的那組略過並留 log）。
- 所有使用者輸入一律 `HtmlEncode`；樣式只用 inline style（多數郵件軟體會丟掉 `<style>`）。

### 9.5 檔案上傳

流程（[`09-cms-admin.md`](09-cms-admin.md) §3 為尺寸與格式權威）：

1. **讀本文之前**（公開表單）：以 `Content-Length` 擋過大請求（報價 96MB、聯絡 256KB，超過回 413），
   並先驗 `X-Recaptcha-Token` 標頭與 rate limit——沒通過的請求不讓伺服器先把附件收進暫存（§9.6）
2. `ReadFormAsync(FormOptions)` → `IFormFile`。公開表單帶上限：本文同上、欄位（含檔案）≤64 個、單一值 ≤64KB；
   超過時 ASP.NET Core 拋 `InvalidDataException`，轉成 413 `UPLOAD_SIZE`
3. **檔名淨化**（`Common/UploadFileName.cs`）：去路徑、控制字元與雙向文字控制字元（U+202E 可把 `fdp.exe` 顯示成 `exe.pdf`），截到 200 字保留副檔名。**白名單判斷的是淨化後的名字**
4. 副檔名白名單（報價設計稿：PDF/AI/PSD/JPG/PNG/ZIP；後台圖片：JPG/PNG/WebP/SVG 依單元）
5. 大小：報價附件單檔 ≤20MB、最多 5 個、**合計 ≤95MB**（Functions host 預設本文上限 100MB，5×20MB 會在 host 層被切斷）；後台圖片依 09 §3
6. **magic bytes 驗證**（`Common/FileSignatureValidator.cs`）—— 只信任檔頭，不信任 `Content-Type` 與副檔名（Jabez 已驗證，防偽造）
7. **ZIP 內容檢查**（`Common/ZipInspector.cs`，只讀中央目錄、不解壓）：擋執行檔／腳本／捷徑／帶巨集 Office／巢狀壓縮檔與磁碟映像、Zip Slip 路徑、>2000 項、解壓合計 >1GB、單項壓縮比 >200 倍
8. **全部附件驗完才開始上傳**；上傳到一半或落庫失敗，當場刪掉已傳的 Blob（`quote-attachments` 不在孤兒檔排程範圍內，漏刪就是永久殘留的客戶檔案）
9. 上傳 Blob，路徑 `{container}/{yyyy}/{MM}/{guid}{ext}`；報價附件的 `Content-Type` **由副檔名決定**（`UploadRules.QuoteAttachmentContentTypes`），不採用上傳端送來的值
10. 影像另存 WebP 衍生檔、原檔保留；命名慣例 `{原檔名}.webp` 同目錄（補上 `db/README.md` 已知缺口 #4）
11. 報價附件不做病毒掃描（2026-09-08 決策，09 §17）——下載限超管且一律以 octet-stream 送出。第 7 條的 ZIP 檢查**不是防毒**：PDF／AI／PSD 內嵌的惡意內容仍擋不到，擋的是「不需漏洞、點兩下就執行」的那一類

**所有 Blob 容器一律 private**（`PublicAccessType.None`），前端經後端代理路由 `/files/{container}/{*path}` 取檔，避開 403/CORS 並可施加授權（附件下載需 `quote.download`，僅超管）。

### 9.6 公開端點防護（NTI 特有）

Jabez 是內網 ERP，無此需求；NTI 的 `/quotes`、`/contacts`、`/auth/*` 對外開放：

- **Google reCAPTCHA v3**（2026-09-08 由 Cloudflare Turnstile 換來）：前端 `grecaptcha.execute(siteKey, { action })`
  取 token，後端 `RecaptchaService` 呼叫 siteverify 驗證後才處理。失敗回 400 `BOT_CHECK_FAILED`。
  - **token 放 `X-Recaptcha-Token` 標頭**（`FormHandler.BotTokenHeader`）：報價表單是 multipart，token 若只在本文欄位，
    伺服器得先收完附件才看得到它。標頭讓驗證與 rate limit 發生在讀本文之前。前端同時在本文帶 `recaptchaToken`
    給舊版 API；後端有標頭就只驗標頭，同一個 token 不會驗兩次（v3 token 一次性）。自訂標頭會觸發 CORS preflight，
    平台層 CORS 須放行（App Service CORS 不限制請求標頭）
  - **v3 不回「過／不過」，回 0.0–1.0 的分數**，門檻由 `Recaptcha__MinScore` 決定（預設 0.5，Google 建議值）。
    上線後要看實際分佈再調：訂太高會擋掉用 VPN 或隱私瀏覽器的真人，訂太低等於沒擋。拒絕時分數會進 log。
  - **一定要比對 `action`**：少了這道，攻擊者可以拿在別頁取得的合法 token 打這支端點。
    動作名稱定義在 `BotCheckActions`（`quote`／`contact`／`admin_login`），前端 execute 時要送一模一樣的字串。
  - 介面是 `IBotCheckService`，刻意不帶供應商名稱——已經換過一次，呼叫端不該再因為換供應商而改動。
- **Rate limit**：以 IP + 端點為鍵，公開表單 10 次／小時、登入**失敗** 10 次／15 分鐘（只算失敗，不鎖帳號；改密碼的「目前密碼」錯 5 次／15 分鐘，以帳號為鍵。實作 `AdminLoginThrottle`，2026-11-27）。Consumption plan 無共享記憶體，**狀態存 DB 或 Blob**，不要用 `MemoryCache`（多實例會失效）。超限回 429 `RATE_LIMITED`
  - **IP 取 `X-Forwarded-For` 的最後一段**（`RequestContext.SourceIp`）：瀏覽器直連 Function App，App Service 前端把真實位址附加在最後；前面各段是用戶端自己送的，取第一段等於讓人換個標頭值就繞過限流。日後若加 Front Door／APIM 等代理層，最後一段會變成代理位址、所有人被算成同一個 IP，屆時要改成從右邊數過信任的層數
- 隱私同意：`consent` 為必填，伺服器端另記 `ConsentAt`／IP／UA／來源語系
- 表單回應**不回傳內部 Id**，只回 `quoteNo`（`Q20260901-0001`）

### 9.7 CORS

程式內只處理 `OPTIONS → new OkResult()`；實際 allow-list 在平台層：

- 本機：`local.settings.json` 的 `Host.CORS`
- 正式：Function App → CORS，**兩個 origin**（公開站 SWA domain、CMS SPA domain）。禁用 `*`（後台端點帶憑證）

### 9.8 快取標頭

**所有端點一律 `Cache-Control: no-store`**（`Common/CacheControl.cs` 只剩 `NoStore` 一支）。

2026-09-11 之前前台唯讀端點帶 `public, max-age=0, s-maxage=300, stale-while-revalidate=600` 給 Next.js 的 ISR 消費；前台拿掉快取之後這個標頭沒有任何消費者，留著只會誤導。唯一的例外是 `Handlers/FileHandler.cs` 的媒體代理：回的是檔案位元組、檔名帶 GUID、內容不可變，仍為一年 `immutable`。

### 9.9 排程（Timer Trigger）

Azure SQL 無 Agent Job，排程一律走 Functions Timer。cron 由 app setting 注入（`"%PublishScheduleCron%"`），並遵守：**時間窗判定 + DB 冪等閘 + `IsPastDue` 時不 return**（Flex/Consumption 冷啟動會延遲觸發；Jabez 已驗證）。

| Function | 工作 |
|---|---|
| `PublishScheduleFunction` | `PublishAt`／`UnpublishAt` 到期生效 |
| `OrphanMediaFunction` | 孤兒檔清除的**安全網**。**必須額外解析所有 `*Html` 欄位內的 `<img src>`**，否則會誤刪內文插圖（`db/README.md` 已知缺口 #2） |

編輯者移除或換掉的檔案不等排程：`AppRouter` 在後台寫入成功後呼叫 `IMediaCleaner`，把這次
「被拿掉引用」的路徑重掃一次（`MediaReferenceScanner`，與排程同一份欄位清單），確認沒有別處
引用就當場從 Blob 刪掉。不這樣做的話，前台頁面雖然立刻不再顯示那張圖，檔案本身仍取得自
`/files/media/{path}`——對按了「移除」的人來說就是沒移除。哪些路徑算「被拿掉」由
`AppDbContext.SaveChangesAsync` 從 ChangeTracker 的 OriginalValue → CurrentValue 判定，
所以 handler 必須先讀出實體再改欄位（對 detached 實體 `Update()` 會沒有舊值可比）。

### 9.10 Logging

`ILogger<T>` 建構式注入 + Application Insights。**日誌不得寫入密碼、token、完整 email、附件內容**。`host.json` 設取樣（`excludedTypes: "Request"`）。

---

## 10. 設定管理

- 本機：`local.settings.json`（**不進版控**）＋ `local.settings.example.json`（**進版控**，只有 key 與假值）
- 正式：Azure Function App → Configuration → Application Settings，**key 名稱完全相同**
- **雙底線慣例**：`Jwt__Secret` ↔ `IConfiguration["Jwt:Secret"]`
- 連線字串用 `cfg["ConnectionStrings:DefaultConnection"]`（EF Core 與 Dapper 共用同一條）
- **不使用 Key Vault**（本期規模不需要，成本與維運複雜度不划算）

| Key 群組 | 內容 |
|---|---|
| `ConnectionStrings__DefaultConnection` | Azure SQL |
| `Jwt__Secret` / `__Issuer` / `__AudienceAdmin` / `__ExpiryMinutes` / `__RefreshExpiryDays` | §7 |
| `Smtp__Host` / `__Port` / `__User` / `__Password` / `__From` | 通知信 |
| `Mail__AdminUrl` | 選填。通知信裡「到後台查看」按鈕的網址前綴（例如 `https://www.nti-printing.com/admin`）；沒設就不放按鈕 |
| `Smtp__PickupDirectory` | **只限本機**。設了就不連 SMTP，信寫成 `.eml` 放進該資料夾，用來看信件排版；正式環境不得設定 |
| `BlobStorageConnection` | §9.5，本機為 Azurite |
| `Recaptcha__SecretKey` / `__MinScore` | §9.6（site key 是前端的，不放這裡） |
| `PublishScheduleCron` / `OrphanMediaCron` | §9.9 |
| `Cors__AllowedOrigins` | 參考用；實際生效在平台層 |

**任何金鑰不得出現在前端**（04 §5 DoD）。

---

## 11. 部署

詳見 [`07-deployment.md`](07-deployment.md)；本節只定 API 這一段的 CI/CD 形狀。

- GitHub Actions，觸發於 `Api/**` 變更
- **OIDC 聯合身分登入**（`permissions: id-token: write` + `azure/login@v2`），**不用 publish profile** —— Flex Consumption 不支援（Jabez 已驗證）
- `dotnet publish -c Release -o ./output` → `Azure/functions-action@v1`
- **分支即環境**：`staging` → staging Function App，`master` → 正式
- Migration **不在 CI 跑**，由 `Program.cs` 啟動時 `MigrateAsync()` 套用
- 部署後跑 `db/verify/verify.sql` 作為 schema 驗收閘（§8.6）

### 11.1 Migration 的三條紅線（2026-09-06 用四次失敗的部署換到的）

`MigrateAsync()` 在 `host.RunAsync()` 之前跑，**migration 掛掉 = worker 起不來 =
0 functions loaded**。此時 Kestrel 仍在，`/api/v1/health` 回的是 404 而不是 500，
部署步驟本身也照樣顯示成功——只有 `api.yml` 的 health 冒煙測試會抓到。
症狀不指向原因，所以先看 App Insights 的 `traces`（不是 `exceptions`，SQL 的實際
訊息在 traces 裡）：

```kusto
traces | where timestamp > ago(30m)
      | where message contains "Exception" or message contains "Error Number"
      | order by timestamp desc
```

1. **已套用的 migration 不得重生。** 重新產生 `InitialSchema` 會換掉 migration ID，
   正式庫的 `__EFMigrationsHistory` 記的是舊 ID，EF 把新的當成 pending 又跑一次
   `CREATE TABLE` → **SQL 2714 物件已存在**。要改 schema 一律 append 一支新的。
2. **不要依賴約束的名稱——DEFAULT 如此，UNIQUE 也一樣。** 正式庫該約束的實際名稱
   可能與 model 對不上，依名稱刪 → **SQL 3728 不是一個約束**，整支交易回滾。
   `DropColumn` **不要帶** `Relational:DefaultConstraintName`，EF 會自己查
   `sys.default_constraints` 找實際名稱。
   > 2026-09-06 第二次踩到：`AdminUsernameLogin` 的 `DropUniqueConstraint("UQ_AdminUser_Email")`
   > 在正式庫回 3728——而 `HasAlternateKey().HasName()`、`InitialSchema`、
   > `db/migrations/0002` 三處都是這個名字。**唯一鍵沒有 EF 版的「自己查名稱」**，
   > 得自己寫：查 `sys.key_constraints`（單欄且該欄是目標欄）拿實際名稱再 `EXEC` 刪，
   > 並且要一併處理「它其實是唯一索引不是約束」——對索引下 `DROP CONSTRAINT` 同樣是 3728。
   > FK 名稱則可靠（`HasConstraintName` 指定）。
   > **教訓**：migration 裡凡是「按名字刪既有物件」的操作，都要先問「正式庫上真的叫這個嗎」。
3. **不要在 migration 裡手寫 SQL。** `EXEC()` 的括號內只接受字串與變數相加，
   放函式呼叫是語法錯誤 → **SQL 102 Incorrect syntax near 'QUOTENAME'**。
   EF 產的寫法是 `SELECT @var = QUOTENAME(d.name) ... EXEC(N'...' + @var)`，
   QUOTENAME 在 SELECT 就套上。要手寫之前先問「EF 自己會不會產」。
   > 唯一的例外是**資料回填**（EF 沒有對應的操作），例如 `AdminUsernameLogin` 的
   > `UPDATE dbo.AdminUser SET Username = LEFT(Email, 80)`：一行靜態 SQL、不組動態字串。
   > 加欄位時也走「先 NULL → 回填 → 收成 NOT NULL」，避免 `defaultValue` 在 DB 留下
   > model 沒有的系統命名 DEFAULT 約束（會撞上 verify 的「匿名約束數 = 0」）。

> 送出前一律先看產物：`dotnet ef migrations script <from> <to>`。
> 這四次失敗每一次都能在那份 SQL 裡看出來。

---

## 12. Coding Style Checklist

> `code-review` / `simplify` skill 的審查依據。PR 合併前逐條確認。

- [ ] `dotnet build` **0 errors / 0 warnings**
- [ ] 所有端點回傳 `ApiResponse<T>`，無裸 data、無裸字串
- [ ] 失敗回應帶 §5.4 的 `code`；新錯誤碼已補進本文件與 `ErrorCodes.cs`
- [ ] 清單端點有分頁且 `pageSize` 有 `Math.Clamp(ps, 1, 100)` 上限
- [ ] Handler 內無 SQL；ReadService 內無寫入；Service 內無 `IActionResult`
- [ ] Handler 內無權限碼檢查（授權在 Router）；新 `/admin/*` 端點已補進 `GetRequiredPermission`
- [ ] 所有 SQL 完全參數化，無字串串接使用者輸入
- [ ] 無 `DateTime.Now` / `DateTime.UtcNow`（JWT／cron 除外）；寫入 DB 與比較 DB 時間欄一律 `Clock.UtcNow`，`Clock.Now` 只用於顯示
- [ ] 無字面值狀態碼／權限碼／`CategoryType`／`PageKey`（一律用 `Constants`）
- [ ] 前台查詢帶 `PublicFilter`（`IsDeleted` + `IsPublished` + 上下架時間窗）
- [ ] 前台 i18n 用 `INNER JOIN`（不 fallback）；後台用 `LEFT JOIN`
- [ ] 刪除為真刪；新增的子表 FK 已設 `ON DELETE CASCADE`，「被引用」的關聯維持 `Restrict` 並在 handler 給出擋下的理由（見 §8.4）

- [ ] 多表寫入包在 `CreateExecutionStrategy()` + transaction 內
- [ ] 上傳有副檔名白名單 + 大小限制 + **magic bytes 驗證**
- [ ] 公開寫入端點有 reCAPTCHA v3（含 action 比對與分數門檻）+ rate limit
- [ ] 新增／修改端點已同步更新 [`04-api.md`](04-api.md) §3 與 `Api/openapi.yaml`，並補變更紀錄（`node tools/check-openapi.mjs` 應通過）
- [ ] `dotnet ef migrations script` 已對照 §8.6 的 Azure SQL Basic checklist
- [ ] 日誌無密碼／token／個資

---

## 13. 已知取捨與待決

| 項目 | 現況 | 待決 |
|---|---|---|
| **OpenAPI** | **已定案（2026-09-04）：手寫 [`Api/openapi.yaml`](../Api/openapi.yaml) 進版控** | 不用 `Extensions.OpenApi`：catch-all 路由下它只看得到「一支接受所有路徑的 Function」，內省不出任何端點。代價是手寫會漂移，故加了 [`tools/check-openapi.mjs`](../tools/check-openapi.mjs)——靜態比對每個路徑的字面 segment 是否存在於 `AppRouter`，`--live` 另外實打所有 GET 端點 |
| **`AppRouter` 檔案膨脹** | Jabez 的 `AppRouter.cs` 已達 62KB | NTI 端點量約其 1/3，先拆 `AppRouter.Public.cs` / `AppRouter.Admin.cs` 兩個 partial 即可 |
| **測試專案** | Jabez 完全沒有測試，靠 checklist 人工自檢 | NTI 是否補單元測試（至少涵蓋權限判定表與 `PublicFilter`）待定 |
| **Rate limit 儲存** | Consumption 多實例，`MemoryCache` 不可用 | 用 DB 表或 Blob；若量小可先用 DB，上線後看 DTU 再評估 |
| **`db/` 與 EF Migration 的搬遷** | `db/` 現有 4 支 migration + 6 支 seed + 24 項 verify 斷言 | 搬遷為 `Configuration` + `HasData` 屬 P4 第一項工作；`verify.sql` 保留為驗收閘 |
| **`EmailLog` 保留期** | 未定義 | 需客戶確認（`db/README.md` 已知缺口 #3） |

---

## 變更紀錄

| 日期 | 修改者 | 摘要 |
|------|--------|------|
| 2026-09-02 | Tim（Claude Code） | 初版：以 `/Users/tim/webapps/Jabez/Api` 及其 `docs/backend-design.md` 為範本，建立 NTI 後端技術規範。定案四項：資料存取改 **EF Core 寫 + Dapper 讀**雙軌、路由改**集中式 `AppRouter`**、schema 權威改 **EF Migration**、授權**預設拒絕**。補齊 04 缺口：成功回應信封、錯誤碼值域、分頁回應形狀。新增 Jabez 無先例的 NTI 特有規範：多語 i18n 查詢、兩套身分、CORS 雙 origin、Turnstile／rate limit、快取標頭、AuditLog／EmailLog 慣例 |

| 2026-09-04 | Tim（Claude Code） | P4 開工。修正 §9.1 與 08 §2.2 的時區衝突：**持久化一律 UTC**（`Clock.UtcNow`），`Clock.Now` 僅供顯示，§8.2／§8.4 範例同步更正。補 §8.5 兩條 EF 實作要點：`UseNamedDefaultConstraints()`（對應 verify 的「匿名約束數 = 0」）、移除 `ForeignKeyIndexConvention` 並把「預設值為 true 的 bool 欄位」設為 `ValueGenerated.Never`。新增 `db/verify/verify-ef.sql` 為 EF 版驗收閘 |

| 2026-09-04 | Tim（Claude Code） | §13 的 OpenAPI 待決項定案：**手寫 `Api/openapi.yaml`**（catch-all 路由讓自動產生器無從內省），另附 `tools/check-openapi.mjs` 做漂移檢查。三支 Timer Function 完成並實測（含 `IsPastDue` 不 return、冪等閘）；孤兒檔清除預設只報告不刪除，並有 7 天寬限期 |

| 2026-09-06 | Tim（Claude Code） | 會員系統移出範圍：§7.2 由「兩套身分」改為「只有一套身分」（audience 只剩 `nti-admin`）、§7.3 刪除會員 token 生命週期、§7.6 白名單以外的前台路由改為回 404（原為要求會員 token）；權限碼 171 → 167 列 |
| 2026-09-06 | Tim（Claude Code） | 新增 §11.1「Migration 的三條紅線」：已套用的 migration 不得重生（SQL 2714）、不得依賴 DEFAULT 約束名稱（SQL 3728）、不要在 migration 裡手寫 SQL（SQL 102）。三條都是這天四次部署失敗實際踩到的，附 App Insights 的查法——migration 掛掉時 health 回 404 而非 500，症狀不指向原因 |

| 2026-09-06 | Tim（Claude Code） | §7.4：後台登入識別改為 `Username`（不限定 email 格式，`email` claim 變成選填）、密碼長度下限 8 → 6 碼。§11.1 第 3 條補一條例外：資料回填可以用一行靜態 `migrationBuilder.Sql`，並記下「先 NULL → 回填 → 收成 NOT NULL」的加欄位順序 |

| 2026-09-06 | Tim（Claude Code） | §11.1 第 2 條擴充為「不要依賴約束的名稱」（原本只講 DEFAULT）：`AdminUsernameLogin` 的 `DropUniqueConstraint` 在正式庫回 SQL 3728，即使 model／InitialSchema／`db/0002` 三處命名一致。附上查 `sys.key_constraints`／`sys.indexes` 取實際名稱的寫法，並提醒唯一鍵可能是索引而非約束 |
| 2026-09-06 | Tim（Claude Code） | **操作紀錄移出本期範圍**：§9.3 改為移除說明；刪除 `AuditLog` 實體與表、`IAuditService`／`AuditService`、`AppRouter` 分派後的稽核寫入、`RetentionCleanupFunction` 與 `RetentionCleanupCron`，以及 Coding Checklist 的稽核那條。`IAuditable` 的稽核五欄不受影響。單元 24 只剩信件紀錄（§9.4），權限碼 `audit.*` 沿用 |
| 2026-09-08 | Tim（Claude Code） | **報價附件不做病毒掃描**（09 §17）：錯誤碼表移除 `UPLOAD_UNSCANNED`，§9.5 上傳流程第 7 條與 Blob 代理段落改為「下載限 `quote.download`、一律 octet-stream」。`QuoteAttachment.ScanStatus` 欄位與 `CK_QuoteAtt_Scan` 由 migration `DropAttachmentScanStatus` 移除——該 migration 依 §11.1 用 `sys.default_constraints` 查名再砍，不寫死 `DF_QuoteAttachment_ScanStatus` |
| 2026-09-08 | Tim（Claude Code） | **機器人防護由 Cloudflare Turnstile 改為 Google reCAPTCHA v3**：§9.6 改寫（v3 是分數制，需 `Recaptcha__MinScore` 門檻與 `action` 比對）、§4.2 註冊改為 `IBotCheckService`／`RecaptchaService`（介面刻意不帶供應商名稱）、錯誤碼 `BOT_CHECK_FAILED` 的說明與 §12 環境變數表同步。前端 DTO 欄位 `turnstileToken` → `recaptchaToken` |
| 2026-09-09 | Tim（Claude Code） | §7.4 補一條：後台帳號的密碼由建立者直接指定（`POST /admin/admin` 的 `password`、`PUT /admin/admin/{id}/password`），不寄信、不回傳密碼、`MustChangePassword` 清為 false。`AdminAccountHandler` 因此不再相依 `IEmailService` |
| 2026-09-09 | Tim（Claude Code） | §8.4 補上軟刪鐵律的唯一例外：**`AdminUser` 改為真刪**。軟刪的帳號雖然從清單消失也登不進來，卻永久佔著 `UQ_AdminUser_Username`，同名重建被擋成「此帳號已存在」。改用 `ExecuteDeleteAsync()`；既有的軟刪列由 migration `PurgeDeletedAdminUsers` 一次清掉 |

| 2026-09-09 | Tim（Claude Code） | §8.4 的軟刪鐵律**整條翻面：刪除一律真刪**。`AdminUser` 的例外變成通則——軟刪列佔著唯一鍵，操作者看到的是「刪了卻沒刪掉、名字再也用不回來」。`SaveChangesAsync` 不再改寫 `Deleted`；子表 FK 改 `ON DELETE CASCADE`（共 20 條，`db/verify` 有斷言）；「被引用」的關聯維持 `Restrict`，並由 `ExceptionMiddleware` 把 DELETE 撞到的 SQL 547 翻成一句看得懂的 409。`IsDeleted` 欄位保留但不再寫入 |

| 2026-09-10 | Tim（Claude Code） | **§9.9 補即時媒體清除**：編輯者移除或換掉的檔案不再等夜間排程。`AppDbContext.SaveChangesAsync` 從 ChangeTracker 記下「被拿掉引用」的路徑（`*Path` 欄位比對舊值、`*Html` 比對內文的 `<img src>`），`AppRouter` 在後台寫入成功後交給 `IMediaCleaner` 重掃引用並刪檔。孤兒檔排程降為安全網。欄位清單抽成共用的 `MediaReferenceScanner`，兩條路徑各維護一份遲早會分岔。同時修掉 `Normalize` 的一個既有錯誤：內文若存的是代理路由的完整網址（`{apiBase}/api/v1/files/media/…`），原本只比對開頭的寫法剝不掉 `api/v1/`，正規化後與 DB 的相對路徑對不起來——排程開啟刪除後會把還掛在內文裡的圖判成孤兒 |
| 2026-09-11 | Tim（Claude Code） | **§9.8 快取標頭改為一律 `no-store`**，並移除 `FrontendRevalidator`（前台的 `/api/revalidate` 一起拿掉）。同時更正 §效能那條「API 不承擔每次請求」——前台不快取之後，每個訪客的每一頁都會進 API 與 DB |
| 2026-11-05 | Tim（Claude Code） | §9.4：通知信內容改由 `FormMailService` 從原始資料組出（完整欄位、Reply-To 客戶、確認信依語系、讀 `mail.bcc` 密件副本）；重寄改為重組原內容（原本只寄出「（重寄）」兩個字）。§12 新增 `Mail__AdminUrl`（選填）與本機用的 `Smtp__PickupDirectory` |
| 2026-11-17 | Tim（Claude Code） | **報價附件上傳加固**（§9.5 改寫為 11 步、§9.6 補標頭 token、錯誤碼補 `UPLOAD_CONTENT`）：讀本文前先擋 `Content-Length` 與驗 reCAPTCHA（token 改走 `X-Recaptcha-Token` 標頭）、`FormOptions` 收窄（原為預設 128MB／1024 欄）、合計 95MB 上限、檔名淨化（雙向控制字元、超長檔名原本會在上傳 Blob 後才撞 DB 截斷）、Content-Type 改由副檔名決定、ZIP 內容檢查、全部驗完才上傳且失敗時回收 Blob（原本第 3 個檔被擋時前 2 個會永久殘留）、`FileSignatureValidator` 改 `ReadAtLeastAsync`（`ReadAsync` 不保證讀滿檔頭） |
| 2026-11-17 | Tim（Claude Code） | **§9.6 來源 IP 改取 `X-Forwarded-For` 最後一段**：原本取第一段（註解寫「前面有 SWA／Front Door」，但正式站是瀏覽器直連 `func-nti-prod.azurewebsites.net`），第一段是用戶端可任意填的值，表單與後台登入的 rate limit 都能被繞過 |

*最後更新：2026-11-17*
