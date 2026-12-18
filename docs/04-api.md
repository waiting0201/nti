# 04 · API — Harness 作業書

| 欄位 | 內容 |
|------|------|
| **主責 Agent** | `system-analyst`（API 契約 / ER Model 定義） |
| **共責 Agent** | `backend-engineer`（實作）、`frontend-architect`（消費端） |
| **搭配 Skills** | `run`、`verify`、`code-review` |
| **對應階段** | P1（API 結構/ER Model 藍圖）／P4（實作）／持續維護 |
| **核心定位** | API 契約是**前後端平行 fan-out 的唯一介面**。契約先行、雙方並行、契約變更雙向同步。 |

---

## 1. 上游輸入

| 來源 | 用途 |
|------|------|
| [`reference/NTI_Printing_官網規劃書.md`](../reference/NTI_Printing_官網規劃書.md) §1、§3 | 前台資料需求 + CMS 功能 → endpoint 推導 |
| [`03-backend.md`](03-backend.md) | 資料模型與模組邊界 |
| [`05-seo.md`](05-seo.md) | 內容型別需回傳的 SEO 欄位 |
| [`08-database.md`](08-database.md) | ER Model／資料表欄位（endpoint 回傳欄位的來源） |
| [`09-cms-admin.md`](09-cms-admin.md) | 後台 24 個單元 → `/admin/*` 資源與權限碼對照 |
| [`10-backend-design.md`](10-backend-design.md) | **本契約的實作規格**：回應信封、錯誤碼、分頁、路由與授權的落地寫法 |
| 過往案例（webservice/SAP RFC/SAP RFC 串接經驗） | 第三方串接模式參考 |

---

## 2. 契約規範

> 本節定義**契約形狀**；對應的實作寫法（類別、middleware、Router）見 [`10-backend-design.md`](10-backend-design.md)。

- **執行環境**：**Azure Functions .NET 10（isolated）+ ASP.NET Core Integration**。**單一 `RouterFunction` catch-all（`Route = "{*route}"`）+ `AppRouter` 集中式分派**，不是每個資源群組一支 Function —— 路由表與權限表集中在一處，便於與 [`09-cms-admin.md` §6](09-cms-admin.md) 的 173 列權限矩陣逐條對照。詳見 [`10-backend-design.md` §3](10-backend-design.md)。
- **風格**：RESTful（資源導向）；JSON。
- **路徑前綴**：**`/api/v1`**（`host.json` 的 `routePrefix`）。下方 §3 列出的路徑一律省略此前綴，例如 `GET /solutions` 的實際位址是 `GET /api/v1/solutions`。
- **JSON 命名**：一律 **camelCase**（請求與回應皆然）。
- **語系**：以 `?lang=zh|en` 或 `Accept-Language` 提供雙語內容；列表回傳當前語系，必要時帶 `hreflang` 對應資訊。**缺語系不 fallback**（[`08-database.md` §2.5](08-database.md)）—— 該語系無內容者不列出，詳細頁回 404。
- **認證**：**前台全站匿名**（無會員系統，2026-09-06 移出範圍）；只有後台 API 用 **JWT**（audience `nti-admin`）並需 RBAC（超管／編輯／檢視者）。
- **成功回應信封**：所有端點一律回傳統一信封，**不回裸 data**：

  ```jsonc
  { "success": true, "code": null, "data": { ... }, "message": "Success",
    "errors": [], "timestamp": "2026-09-02T10:00:00.0000000+00:00" }
  ```

- **錯誤格式**：同一信封，`success: false` 並帶 `code`／`message`／`errors`，HTTP 狀態語意正確：

  ```jsonc
  { "success": false, "code": "VALIDATION_REQUIRED", "data": null,
    "message": "缺少必填欄位。", "errors": ["email is required"], "timestamp": "..." }
  ```

  `code` 給程式判斷、`message` 給人看、`errors` 放細節。**前端一律以 `code` 分支，不得比對 `message` 字串**。錯誤碼值域見 [`10-backend-design.md` §5.4](10-backend-design.md)。
- **分頁**：查詢參數 `page` / `pageSize`（`pageSize` 上限 **100**，預設 20）。**雙模式**：帶分頁參數時 `data` 為

  ```jsonc
  { "items": [ ... ], "totalCount": 137, "page": 1, "pageSize": 20, "totalPages": 7 }
  ```

  不帶分頁參數時 `data` 為平面陣列（供下拉選單與前台完整清單）。
- **檔案**：上傳走 multipart；下載一律經後端代理路由 `/files/{container}/{*path}`（Blob 容器全為 private）。回傳 Blob 相對路徑（無資產表，見 [`08-database.md` §2.6](08-database.md)）。
- **CORS**：allow-list 兩個 origin（公開站、CMS SPA），**不使用 `*`**。
- **公開寫入端點防護**：`POST /quotes`、`POST /contacts`、`POST /auth/admin/login` 需通過 **Google reCAPTCHA v3** 驗證並受 rate limit（超限回 429 `RATE_LIMITED`）。
  v3 是分數制：後端另比對 `action`（`quote`／`contact`／`admin_login`）並套用分數門檻，未達回 400 `BOT_CHECK_FAILED`。
- **快取**：**所有端點一律 `Cache-Control: no-store`**（2026-09-11 改；原為前台唯讀端點帶 `s-maxage` + `stale-while-revalidate` 供 Next.js ISR 消費）。例外是 `/files/media/*`，回的是檔案位元組、檔名帶 GUID，仍為一年 `immutable`。
- **文件化**：OpenAPI/Swagger 為單一事實來源，與本文件對齊（產生方式待定，見 [`10-backend-design.md` §13](10-backend-design.md)）。

---

## 3. Endpoint 群組（依 sitemap / 功能推導）

> 下列為**契約藍圖**，欄位細節以 OpenAPI 為準；資料表與欄位定義見 [`08-database.md`](08-database.md)。

### 3.1 前台內容（公開、唯讀，吃 CMS）
> 依 `mockup/` 44 頁實際結構對齊：**Projects 與 Green Vlog 無詳細頁**（前者卡片即完整內容，後者外連 YouTube）。

- `GET /content/home`（Banner、Solutions 卡、Proof 認證牆、Clients）
- `GET /solutions`、`GET /solutions/{slug}`（含品項卡）
- `GET /projects`（分類篩選）、`GET /facility?group={code}`、`GET /certifications`、`GET /certification-items`、`GET /performance-metrics`、`GET /sustainability-goals`、`GET /clients`
- `GET /categories?type={CategoryType}`（下拉／篩選選項來源；`type` 值域為 `08-database.md` §4.1 的九種 `CategoryType`）——供 `projects.html` 的分類篩選與 Industries 清單、`get-a-quote` 的產業與材質下拉、`faq` 分組使用
- `GET /news`、`GET /news/{slug}`、`GET /green-vlog`
  - `GET /news` 另吃 `?tag={slug}`（標籤封存頁用；slug 不分語系，中英同一個值）
  - `GET /news/{slug}` 的回應含 `tags: TagDto[]`
  - `GET /news/{slug}/moved` → `{ toPath }`：舊 slug 的新網址，沒搬過回 404。已上架消息在後台改 slug 時
    自動寫一筆 `Redirect`（`/{lang}/news/{舊}` → `/{lang}/news/{新}`），前台詳細頁找不到文章時才查
- 消息／方案／標籤／產業趨勢的 slug 值域一律 `^[a-z0-9]+(?:-[a-z0-9]+)*$`（`Api/Common/Slugs.cs`），不合規回 `VALIDATION_FORMAT`
- `GET /tags`、`GET /tags/{slug}` — 消息標籤（單元 25）。**只回有已上架消息的標籤**；
  `NewsCount = 0` 的標籤在 `/tags/{slug}` 回 404，避免產出空的封存頁
- `GET /faq`、`GET /careers`
- `GET /industry-trends`（清單：`id`／`title`／`summary`／`slug`，**不含內文**）、
  `GET /industry-trends/{slug}`（詳細頁：`title`／`summary`／`bodyHtml`／`seo`）、
  `GET /industry-trends/{slug}/moved` → `{ toPath }`（同 news：已上架趨勢改 slug 時自動建的 301）。2026-11-16 起
- `GET /supplier/notices`、`/supplier/specs`、`/supplier/downloads`
  > ⚠️ 2026-12-18 起這三支**移出公開白名單**、要供應商 token，見 §3.5；原本的 `POST /supplier/downloads/{id}/hit` 已移除
- `GET /pages/{pageKey}`（**29 個**固定頁的 SEO 欄位；`HasRichBody = 1` 者另含 `bodyHtml` —— `privacy-legal` 與預留的 `green-csr`；
  另含 `texts`：頁面文字覆寫，英文原文 → 該語系的字，沒改過就是 `{}`，見 [09 §7.1](09-cms-admin.md)）
- `GET /site-settings`（公司資訊與社群連結；信件收件者等內部設定不外露）
- `GET /pages`（每個固定頁的 `pageKey` 與 `isIndexable`；前台 sitemap 用來排除關掉索引的頁）
- `GET /redirects/lookup?path=/old-page`（單元 16 轉址，前台 middleware 專用）：有啟用中的對照回
  `{ toPath, statusCode }` 並把 `HitCount` 加一；沒有回 **200 + `data: null`**（不是 404——middleware 要分得出
  「資料庫說沒有」與「API 沒回應」，後者才退回前台內建的舊站對照表）。`path` 要先解碼、轉小寫、去結尾斜線
- 每筆內容回傳 **SEO 欄位**：`title/metaDescription/h1/canonical/og/slug/imageAlt/hreflang`。

### 3.2 表單（公開寫入）
> 欄位以 [`08-database.md` §4.12](08-database.md) 的 `QuoteRequest` / `ContactMessage` 為準，下列為完整清單（非摘要）。兩者皆須帶隱私權同意時間，伺服器端另記錄 IP／UA／來源語系。

- `POST /quotes` → 觸發業務通知信 + 客戶確認信（結果記入 `EmailLog`），可串 CRM。
  必填：`fullName`、`company`、`email`、`phone`（2026-12-11 起）、`quantity`、`requirement`、`consent`
  選填：`solutionId`（產品類型）、`industryCategoryId`、`sizeText`、`materialCategoryId`、`targetDate`、`needsSustainableAdvice`（永續建議勾選）、`attachments[]`（設計稿，PDF/AI/PSD/JPG/PNG/ZIP，單檔 ≤20MB、最多 5 個）
  回傳系統產生的 `quoteNo`（格式 `Q20260901-0001`）。
- `POST /contacts` → 通知信。
  必填：`name`、`email`、`message`、`consent`
  選填：`company`、`phone`
  **無「主旨」欄位** —— `mockup/contact.html` 與 `ContactMessage` 皆無此欄。

### 3.3 後台認證
- `POST /auth/admin/login`（reCAPTCHA v3 + rate limit；body 為 `username` + `password`——
  **帳號不限定 email 格式**，2026-09-06；回 access token、角色、權限碼、`mustChangePassword`）
- `POST /auth/admin/change-password`（需有效的後台 token，但不需權限碼——首登強制改密碼時使用者還沒有任何權限）

### 3.5 供應商專區（登入制，2026-12-18）

新增 JWT audience **`nti-supplier`**（與 `nti-admin` 互不通用，有效 8 小時，`Jwt:SupplierExpiryMinutes`）。
**登入由瀏覽器直接呼叫 API**——頻率限制以來源 IP 計，經 Next.js 轉發的話所有供應商會共用伺服器的 IP。
拿到 token 後交給前台自己的路由存成 `HttpOnly; Secure; SameSite=Lax` cookie，之後由 SSR／下載代理帶 `Authorization` 呼叫 API。

| 端點 | 說明 |
|---|---|
| `POST /auth/supplier/login` | `username`＋`password`，reCAPTCHA v3＋rate limit；不鎖帳號（同後台）。`supplier.enabled` 關閉或帳號停用時一律回同一個錯誤，不透露帳號是否存在 |
| `GET /supplier/me` | 需 token；`{ id, username, companyName }`，前台用來確認 cookie 仍有效 |
| `GET /supplier/notices`、`GET /supplier/specs` | 需 `nti-supplier` token；所有供應商看到的一樣 |
| `GET /supplier/downloads` | 需 token；回**對象＝本帳號或全部共用**的已上架檔案，每筆帶 `shared`（布林），前台可分「共用文件／專屬文件」兩區。**不回 `filePath`** |
| `GET /supplier/downloads/{id}/file` | 需 token；由 API 從私有容器 `supplier-files` 讀出後回傳（`attachment`，檔名用後台的顯示名稱）。對象是別家（非本帳號、也非共用）或未上架回 **404**（不用 403，免得透露別家有哪些檔案）。成功時寫 `SupplierDownloadLog`、`DownloadCount`＋1。取代原本公開的 `POST …/hit`。**不用 SAS**：與全站「容器一律 private、經 API 代理」一致（docs/10 §9.5），也不必管 SAS 金鑰 |

每個 `nti-supplier` 請求都檢查 **`supplier.enabled` 為開且帳號仍啟用**，任一不成立回 401——停用與關閉都立即生效，不必等 token 過期。

前台「專區開了沒」不需要新端點：`GET /site-settings` 多一列 `supplier.enabled`（值 `"true"` 才算開），middleware 與頁尾都看它。

後台：
- `/admin/supplier-account`（清單／單筆／新增／`PATCH`／刪除，`supplier-account.*`）、`PUT /admin/supplier-account/{id}/password`（`supplier-account.edit`）、
  `GET /admin/supplier-account/{id}/downloads`（這家的下載紀錄，`supplier-account.view`）。刪除時還有專屬檔案回 409。
- 單元 14 的附屬端點，權限都是 `supplier-download.view`（編輯者不一定看得到單元 26）：
  `GET /admin/supplier-download/accounts`（「對象」下拉）、`GET /admin/supplier-download/{id}/file`（後台下載原檔，不計次數）、
  `GET /admin/supplier-download/{id}/logs`（這份檔案的下載紀錄）。清單多吃 `?supplierAccountId={id}|shared`。
- `POST /admin/supplier-download/upload-file` 的檔案放進私有容器 `supplier-files`（其他單元仍是 `media`）。

> **前台沒有會員系統**（2026-09-06 移出範圍，見 §5 變更紀錄），故無 `/auth/register`、`/me/*` 等端點；
> 前台路由全部匿名，白名單以外的非 `/admin/*` 路徑一律回 404。

### 3.4 後台管理（RBAC）
- `GET/POST/PUT/DELETE /admin/{unit}`（各單元 CRUD + 排序 + 上下架排程）
- **`{unit}` 一律使用 [`09-cms-admin.md` §2](09-cms-admin.md) 的單元代號原字串**（單數、含連字號），與 RBAC 權限碼 `{單元代號}.{action}` 逐字對應，不做單複數轉換：

  | 路徑 | 單元 | 權限碼前綴 |
  |---|---|---|
  | `/admin/tag` | 25 標籤 | `tag.view`／`tag.edit`／`tag.delete`（`PUT /admin/tag/sort` 為 `tag.edit`）|
  | `/admin/home-banner`、`/admin/solution`、`/admin/project`、`/admin/news`、`/admin/vlog`、`/admin/faq`、`/admin/trend`、`/admin/certification`、`/admin/client`、`/admin/facility`、`/admin/job`、`/admin/supplier-notice`、`/admin/supplier-spec`、`/admin/supplier-download` | 01–14 內容 | 同路徑名 |
  | `/admin/page`、`/admin/redirect` | 15、16 | `page.*`、`redirect.*`（`GET /admin/page/{pageKey}/texts` 為 `page.view`、`PUT` 為 `page.edit`；只接受開放的頁面，其餘 400） |
  | `/admin/quote`、`/admin/contact` | 17、18（檢視／改狀態／匯出） | `quote.*`、`contact.*` |
  | `/admin/setting`、`/admin/category` | 21、22 | `setting.*`、`category.*`（資料備份 `GET`／`POST /admin/setting/backup`、`GET /admin/setting/backup/{id}/link` 一律 `setting.edit`） |
  | `/admin/admin`、`/admin/audit/emails` | 23 管理員與角色、24 信件紀錄 | `admin.*`、`audit.*` |
| `/admin/supplier-account`（§3.5） | 26 供應商帳號 | `supplier-account.*` |

- **上傳**：`POST /admin/{unit}/upload` 收圖片（JPG／PNG／WebP／SVG，≤10MB）、
  `POST /admin/{unit}/upload-file` 收文件（PDF／DOCX／XLSX／ZIP，≤20MB）。
  兩者都沿用 `{unit}.edit`，都驗 magic bytes，都只回 Blob **相對路徑**。
  分成兩支是因為白名單互不通用——圖片欄位收到 .zip 是錯的，文件欄位收到 .webp 也是錯的，
  併成一份只會讓兩邊都擋不住原本擋得住的東西。
- 非 CRUD 的動作端點與其權限碼：`GET /admin/quote/export`（`quote.export`，僅超管）、`GET /admin/quote/{id}/attachments/{attId}`（`quote.download`，僅超管；一律以 octet-stream 送出，不做病毒掃描）、`GET|POST /admin/redirect/export|import`（`redirect.export`）、`POST /admin/audit/emails/{id}/resend`（`audit.resend`）。
- **清單的共同查詢參數**：`page`／`pageSize`／`status`／`categoryId`／**`keyword`**。
  `keyword` 比對主表與 i18n 側表所有有長度上限的字串欄（`nvarchar(max)` 的內文不在範圍內），
  在 SQL 層過濾，因此跨頁也準——後台清單一律分頁，在前端過濾只會搜到當頁那 20 筆。
- `PATCH /admin/contact/{id}` 可改的欄位與 `/admin/quote/{id}` 相同：狀態、**承辦人**、內部備註、標記已回覆。
- 中英對照無獨立端點（`/admin/i18n` 已移除），兩語系隨各資源一併讀寫。
- **未列於上表與權限對照的 `/admin/*` 路徑一律拒絕（403）**。新增後台端點時必須同步補進路由表與權限表，否則不會靜默放行（[`10-backend-design.md` §7.5](10-backend-design.md)）。

> 本期不含 AI 客服端點（原 `/ai/chat` 已移除），亦不含 Pacdora／3D 包裝客製端點（廠商不提供技術崁入服務）。

---

## 4. 工作分解

1. **P1 契約凍結 v1**：ER Model + OpenAPI 草稿，經 Gate 簽核。
2. **Mock server**：供 frontend 解耦開發。
3. **P4 實作對齊**：backend-engineer 依 [`10-backend-design.md`](10-backend-design.md) 實作，逐 endpoint 與契約 diff。
4. **契約變更流程**：任何欄位/路徑變更 → 更新 OpenAPI + 本文件 §3 + 通知前後端 + 補變更紀錄。

---

## 5. DoD

- [ ] OpenAPI 與本文件一致，前後端皆可由契約獨立開發。
- [ ] 認證/RBAC/錯誤格式/分頁一致落實。
- [ ] 內容 endpoint 回傳完整 SEO 欄位（與 05-seo 對齊）。
- [ ] 第三方金鑰一律後端持有，前端零金鑰。
- [ ] `verify` 實機通過、`code-review` 審查通過。

---

## 6. 與其他 Agent 的介面

- `system-analyst` 定契約 → `backend-engineer` 實作 ← `frontend-architect` 消費。三方共用 OpenAPI。
- 契約是雙向同步點：實作或前端發現契約缺口 → 回 system-analyst 修訂並補紀錄。

---

## 7. 風險與對策

| 風險 | 對策 |
|------|------|
| 契約頻繁變動拖累雙方 | v1 凍結 + CR 流程；mock 先行 |
| SEO 欄位漏在 API 層 | 內容 endpoint 強制含 SEO 欄位，列入 DoD |

---

## 變更紀錄

| 日期 | 修改者 | 摘要 |
|------|--------|------|
| 2026-06-12 | Tim（Claude Code） | 初版：定義 API 契約 harness 作業書 |
| 2026-06-12 | Tim（Claude Code） | 改為 Azure Functions .NET10 HTTP trigger；移除 `/ai/chat`；Pacdora 設計結果併入 `/quotes` 可選欄位 |
| 2026-06-16 | Tim（Claude Code） | Pacdora／3D 包裝客製本期不納入（廠商不提供技術崁入服務）；移除 §3.5 Pacdora 契約、/quotes 之 pacdora 欄位、相關風險 |
| 2026-09-01 | Tim（Claude Code） | 上游輸入補 08（DDL）／09（後台單元）；ER Model 權威來源改指向 `08-database.md` |
| 2026-09-06 | Tim（Claude Code） | 後台帳號不限定 email 格式：`POST /auth/admin/login` 的 body 由 `email` 改為 `username`，`AuthToken` 多回 `username`、`email` 改為可為 null；`POST /admin/admin` 必填欄位改 `username`＋選填 `email`，沒填信箱時回應多帶一次性的 `data.initialPassword`。`Api/openapi.yaml` 已同步 |
| 2026-09-01 | Tim（Claude Code） | §3.1 依 mockup 44 頁對齊（移除 `/projects/{slug}`、`/green-vlog/{slug}`；`/nti-difference`、`/advantages` 併入 `/pages/{pageKey}`；新增 faq／industry-trends／careers／certifications／clients／site-settings）；檔案上傳由「預簽章 URL（S3）」更正為 Azure Blob SAS；`/admin/i18n` 移除 |
| 2026-09-02 | Tim（Claude Code） | 對齊 08／09 修正四處契約缺口：`POST /contacts` 刪除不存在的「主旨」、補回「公司」（依 `ContactMessage` 與 `mockup/contact.html`）；`POST /quotes` 欄位補齊為完整清單（產業／尺寸／材質／目標日期／永續建議勾選／同意時間）；新增 `GET /categories?type=`（前台下拉選項來源，原為契約缺口）與 `POST /supplier/downloads/{id}/hit`；§3.4 `/admin/{resource}` 改為 `{unit}` 並附完整路徑↔單元↔權限碼對照表（不再單複數混用、`/admin/users` 更正為 `/admin/admin`），補列非 CRUD 動作端點；固定頁 28 → 29 |
| 2026-09-02 | Tim（Claude Code） | 以 `Jabez/Api` 為範本補齊契約缺口：新增成功回應信封與錯誤碼欄位 `code`（原僅有 `{code,message,details}` 形狀）、分頁回應形狀與雙模式、`pageSize` 上限 100；執行環境由「每資源群組一支 Function」改為**單一 `RouterFunction` + 集中式 `AppRouter`**；明訂 §3 路徑省略的前綴為 `/api/v1`；補 camelCase、CORS 雙 origin、Turnstile／rate limit、快取標頭、會員與後台 audience 分離；§3.4 補「未列出的 `/admin/*` 預設拒絕」；新增 [`10-backend-design.md`](10-backend-design.md) 為實作規格 |

| 2026-09-04 | Tim（Claude Code） | §3.1 實作完成（20 支）。三處契約明確化：`/facility` 的 `?group=` 收 `Category.Code`（前端子頁路徑本身就是 code）、其餘清單的分類篩選統一為 `?categoryId=`（id 由 `/categories?type=` 取得）、`/content/home` 另含 `featuredNews`（`IsFeaturedHome = 1` 取三筆）。`/site-settings` 明確排除 `Mail` 群組。HEAD 一律當 GET 處理（CDN 與監控探測用） |

| 2026-09-04 | Tim（Claude Code） | §3.2／§3.3／§3.4 實作完成。契約補充四處：(1) 新增**後台認證** `POST /auth/admin/login`、`POST /auth/admin/change-password`——原 §3.3 只涵蓋前台會員，後台無登入端點；(2) 後台圖片上傳掛在各單元底下 `POST /admin/{unit}/upload` 並沿用 `{unit}.edit`，避免新增權限碼破壞 171 列矩陣；(3) 內容單元補 `PATCH /admin/{unit}/{id}/publish`（對應既有的 `{unit}.publish`）與 `PUT /admin/{unit}/sort`；(4) `POST /admin/member/{id}/resend-verify`、`POST /admin/order/{id}/progress`。**已知缺口**：docs/10 §7.3 的 refresh token rotation 未實作——schema 無對應資料表，且 §3.3 端點清單未列 `/auth/refresh` |

| 2026-09-04 | Tim（Claude Code） | 後台接上 API 時補齊三處：(1) **`GET /files/media/{*path}`** —— §2 早就寫明「下載一律經後端代理路由」，但 §3 漏了這支；只開 media 容器，報價附件另有帶授權的路徑。(2) `/admin/{unit}` 清單改回**主表整列 + i18n**（原本只回標題，後台清單需要縮圖、分類、日期等欄位）；i18n 刻意排除 `nvarchar(max)` 欄位，內文只在單筆端點出現。(3) `/admin/category` 清單補 `usageCount`（刪除前要顯示前台影響，且 UI 是同步取值）。另：DB 約束違反（FK／CHECK／唯一鍵）改回 409 而非 500 |

| 2026-09-06 | Tim（Claude Code） | **會員系統與訂單／生產進度移出專案範圍**（客戶 2026-08-31 sitemap 無此節點，見 STATUS.md）。移除 §3.3 的 `/auth/register`、`/auth/login`、`/auth/forgot-password`、`/auth/reset-password`、`/me`、`/me/quotes`、`/me/orders*` 共 9 支，§3.3 改為後台認證；移除 §3.4 的 `/admin/member`、`/admin/order` 共 9 支與 `member.*`／`order.*` 權限碼（矩陣 171 → 167 列）；JWT 只剩 `nti-admin` 一個 audience；受控文件 `RequireLogin` 概念整個移除，供應商下載一律公開 |

| 2026-09-06 | Tim（Claude Code） | **操作紀錄移出本期範圍**：移除 `GET /admin/audit`；單元 24 只剩信件紀錄（`GET /admin/audit/emails`、`POST /admin/audit/emails/{id}/resend`），權限碼 `audit.view`／`audit.resend` 沿用，矩陣仍為 167 列。匯出／下載／重寄三個動作不再有稽核寫入的要求 |
| 2026-09-08 | Tim（Claude Code） | `GET /admin/quote/{id}/attachments/{attId}` 移除 `ScanStatus <> 'Clean'` 的拒絕條件（本期不做病毒掃描，09 §17），改註明僅超管且一律以 octet-stream 送出 |
| 2026-09-08 | Tim（Claude Code） | §3.4 補上清單的共同查詢參數 **`keyword`**（後台清單一律分頁，前端過濾只搜得到當頁 20 筆），比對主表與 i18n 側表所有有長度上限的字串欄、在 SQL 層過濾；openapi 新增共用參數 `Keyword`。`PATCH /admin/contact/{id}` 補列承辦人 |
| 2026-09-08 | Tim（Claude Code） | 公開寫入端點的機器人防護由 **Turnstile 改為 Google reCAPTCHA v3**：§2 與 §3.3 更新，請求欄位 `turnstileToken` → `recaptchaToken`，另註明 v3 是分數制且後端會比對 `action`（`quote`／`contact`／`admin_login`） |
| 2026-09-08 | Tim（Claude Code） | `POST /quotes` 新增三個選填的代號欄位 `solutionCode`／`industryCode`／`materialCode`（未給對應 Id 時由伺服器換算）。公開表單不該知道資料庫 Id，代號是 `db/seed` 裡穩定的公開識別；對不到只留 log 不擋單，因為那三欄本來就選填 |
| 2026-09-09 | Tim（Claude Code） | **後台管理員密碼改為直接指定**：`POST /admin/admin` 新增必填 `password`（至少 6 碼），回應不再帶 `data.initialPassword`；新增 `PUT /admin/admin/{id}/password`（`admin.edit`）重設密碼。兩者都不寄信——啟用信與初始密碼轉交的那套流程整個移除。`Api/openapi.yaml` 已同步 |
| 2026-09-10 | Tim（Claude Code） | 新增 **`POST /admin/{unit}/upload-file`**（文件：PDF／DOCX／XLSX／ZIP，≤20MB，權限同 `{unit}.edit`）。原本只有一支 `/upload` 且白名單寫死圖片，公告附件與供應商下載檔（docs/09 §3 就寫明收 PDF／XLSX／DOCX／ZIP）接上 API 後會一律被退成 `UPLOAD_TYPE`。不把 zip／docx 併進 `/upload` 的白名單，是因為那會讓圖片欄位也開始收壓縮檔。`Api/openapi.yaml` 已同步 |
| 2026-09-11 | Tim（Claude Code） | **快取標頭全面改 `no-store`**：前台跟著拿掉 ISR（見 docs/02），留著沒有人遵守的 `s-maxage=300` 只會在哪天中間冒出一層共用快取時，讓「後台改了前台沒變」以無法重現的方式回來 |
| 2026-11-05 | Tim（Claude Code） | 新增 `GET /sustainability-goals`（ESG 頁永續目標表，每筆 `id`／`sortOrder`／`goal`／`timeline`，依排序）。後台 `/admin/certification/goal` 沿用 `certification.*`，權限矩陣不變。`Api/openapi.yaml` 已同步 |
| 2026-11-16 | Tim（Claude Code） | 產業趨勢分清單與詳細頁：`GET /industry-trends` 改回卡片欄位（不含 `bodyHtml`），新增 `GET /industry-trends/{slug}` 與 `/{slug}/moved`；兩條都登記在 `AppRouter.Public.cs` 白名單 |

*最後更新：2026-11-16*

| 2026-09-24 | Tim（Claude Code） | 頁面文字覆寫（09 §7.1）：`GET /pages/{pageKey}` 多回 `texts`（原文 → 該語系的字）；新增 `GET`／`PUT /admin/page/{pageKey}/texts`，PUT body 為 `{ items: [{ lang, sourceText, value }] }`，value 為空＝刪除該覆寫。沿用 `page.view`／`page.edit`，權限矩陣不變。首批開放 About Us 五頁 |
| 2026-09-24 | Tim（Claude Code） | `GET /certifications`（與首頁 `certifications`）每筆多回 `certificateNo`、`certifiedDate`、`lastAuditDate`（皆可空）；頁面文字的開放範圍擴大到所有固定頁（`green-csr` 除外），端點不變 |
| 2026-10-21 | Tim（Claude Code） | `GET /certifications`（與首頁 `certifications`）每筆多回 `shortName`（可空，首頁 Proof 牆用的簡稱）；端點不變 |
| 2026-10-22 | Tim（Claude Code） | 新增 `GET /certification-items`（認證頁的色彩標準／GMI 通路／獎項，每筆 `section`／`title`／`description`）；`GET /certifications` 每筆多回 `showInDetailList`。後台 `/admin/certification/item`（CRUD／排序／上下架）沿用 `certification.*`，權限矩陣不變。`Api/openapi.yaml` 已同步 |
| 2026-10-30 | Tim（Claude Code） | `GET /certification-items` 的 `section` 改為 `management`／`quality`／`material`／`building`／`membership`／`award`／`partner`（認證頁七個區塊）；`/certifications` 的 `showInDetailList` 保留但前台不再使用。`Api/openapi.yaml` 已同步 |
| 2026-11-09 | Tim（Claude Code） | `GET /certification-items` 每筆的 `section` 改為 `categoryId`／`sectionCode`／`sectionTitle`（區塊＝認證分類 `Certification`，與 `/certifications` 的分組同一套），排序改為區塊排序→項目排序，停用區塊不回傳。後台 `/admin/certification/item` 的欄位 `section` → `categoryId`（同日一度開了 `CertSection` 型別，已併回）。`Api/openapi.yaml` 已同步 |
| 2026-11-13 | Tim（Claude Code） | 新增 `GET /redirects/lookup`：前台 middleware 改讀後台的轉址表（單元 16），接上 CMS 後以資料庫為準，內建的舊站對照表只在 API 沒回應時備援。命中即累加 `HitCount` |
| 2026-11-13 | Tim（Claude Code） | 新增 `GET /pages`（固定頁的索引開關清單，sitemap 用）。`POST /supplier/downloads/{id}/hit` 前台開始實際呼叫（之前只有端點、沒有呼叫端） |
| 2026-11-17 | Tim（Claude Code） | `POST /quotes`／`POST /contacts`：reCAPTCHA token 可（前端一律）放 `X-Recaptcha-Token` 標頭，讓後端在讀本文前驗證；本文的 `recaptchaToken` 欄位保留相容。新增錯誤碼 `UPLOAD_CONTENT`（ZIP 內含執行檔等）；`UPLOAD_SIZE` 增加「附件合計 > 95MB」與 413「請求本文過大」。細節見 10 §9.5–9.6。`Api/openapi.yaml` 已同步 |
| 2026-12-11 | Tim（Claude Code） | §3.2：`POST /quotes` 的 `phone` 改必填（客戶會議），缺少時回 `VALIDATION_REQUIRED`；`/contacts` 維持選填 |
| 2026-12-18 | Tim（Claude Code） | 新增 §3.5 供應商專區登入制（規格，尚未實作）：`nti-supplier` audience、`POST /auth/supplier/login`、下載只回本帳號與共用的檔案、`/supplier/downloads/{id}/url` 換 5 分鐘 SAS 並記錄下載（取代 `/hit`）；`/site-settings` 加 `supplierAreaEnabled`（後台開關）；後台 `/admin/supplier-account` |
| 2026-12-18 | Tim（Claude Code） | §3.5 實作：下載改由 API 代理（`GET /supplier/downloads/{id}/file`，不用 SAS）、新增 `GET /supplier/me`；開關沿用 `/site-settings` 的 `supplier.enabled` 列；單元 14 附屬端點 `accounts`／`{id}/file`／`{id}/logs`（`supplier-download.view`）；`POST /supplier/downloads/{id}/hit` 移除 |
| 2026-12-18 | Tim（Claude Code） | §3.4 新增資料備份三支端點（`setting.edit`）：`POST /admin/setting/backup` 排隊（已有進行中的回 409 `CONFLICT_STATE`）、`GET /admin/setting/backup` 清單與狀態、`GET /admin/setting/backup/{id}/link` 回 15 分鐘 SAS 下載網址 |
