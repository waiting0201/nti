# 專案進度總表

> **這份文件是「做到哪裡了」的單一真相來源。** 每完成一項就更新對應那格。
>
> 分工：本檔記錄**狀態**；[`docs/`](docs/README.md) 的十份作業書記錄各領域的**規格與施工標準**；
> [`CLAUDE.md`](CLAUDE.md) 記錄**專案規範與索引**。三份不要互相抄，各司其職。

**最後更新**：2026-12-18

---

## 一句話現況

**前端切版、後台介面、部署管線三條線已完成並在 Azure 上運作**——
公開站 44 頁與後台 23 單元同站部署於 `stapp-nti-prod`，素材走 Blob，
push 到 GitHub 即自動部署。後台目前接的是本機 mock，所有內容都是從 mockup 與 `db/seed`
產生的種子資料——**資料庫與業務端點都還沒做**。

**整條線已經在 Azure 上跑起來了**：API、資料庫、111 筆內容都上線，公開站與後台
都已切換到 CMS，客戶現在可以在線上後台改內容、在線上公開站看到結果。
剩下的是上線前的收尾（正式網域、reCAPTCHA、SMTP 實寄驗證、中文校閱）。
⚠ **中文是機器翻譯初稿，上線前必須由客戶校閱**（見 db/content/README）。

---

## 圖例

| 記號 | 意思 |
|---|---|
| ✅ | 完成且驗證過 |
| 🟡 | 部分完成／有已知缺口 |
| ⬜ | 未開工 |
| ⛔ | 本期不納入（已決策） |

---

## 一、總覽

| 階段 | 領域 | 狀態 | 備註 |
|---|---|---|---|
| P0 | 需求凍結 | ✅ | 規劃書、sitemap、時程皆在 `reference/` |
| P1 | 系統分析／架構 | ✅ | 技術選型 2026-06-12 凍結，2026-09-02 修訂為 EF+Dapper 雙軌 |
| P2 | UI/UX 設計 + 原型 | ✅ | `mockup/` 44 頁，客戶已定案（`mockup2/` 未採用） |
| P3 | 前端框架／元件 | ✅ | Next.js App Router，共用元件與各頁行為自 mockup 移植 |
| P4 | 後端／CMS API | ✅ | 程式、資源、內容、CI 全數完成並上線（見 §五、§六） |
| P5 | 前台頁面開發 | 🟡 | 44 頁切版完成；內容仍為靜態，未接 API |
| P6 | 報價／聯絡表單 | ✅ | 兩支表單已接上後端，含附件上傳與 reCAPTCHA v3（2026-09-08） |
| P8 | 內容遷移／雙語／SEO 實作 | 🟡 | 雙語完成（CMS 內容 + 44 頁靜態文字皆有中文，**待客戶校閱**）；sitemap／結構化資料／舊站 301 已做，客戶 SEO 清單的 meta description／WebP／客製 404／OG＋Twitter 四項於 2026-09-09 補齊（見 §二）。標籤體系與 301 轉址單元於 2026-09-09 完成（舊站 100 個 `/tag/*` 有 99 條 1:1 轉址）。仍缺 GA4／GSC（要客戶帳號）；舊站 80 篇文章的落點待內容遷移 |
| P9 | 整合測試／QA／SEO 稽核 | ⬜ | |
| P10 | UAT 客戶驗收 | ⬜ | |
| P11 | 部署 | ✅ | SWA + Blob + CI 全通（見 §六） |
| — | AI 客服 | ⛔ | 本期不納入 |
| — | 會員系統／訂單與生產進度 | ⛔ | **2026-09-06 移出範圍**：客戶 2026-08-31 sitemap 無會員節點，mockup 44 頁亦無會員中心。前後端、資料表與後台單元皆已移除 |
| — | 3D 包裝客製（Pacdora） | ⛔ | 廠商不提供技術崁入服務 |

---

## 二、前台頁面（44 頁）

`apps/web`，Next.js App Router，1:1 承接 `mockup/`。

### ✅ 已完成

- **44 頁全數切版**，由 `scripts/build-pages.mjs` 從 mockup 機械式產生，結構、class、文案一字未動
- **版面驗收閘**：`pnpm --filter web verify:markup` 逐節點比對，輸出「全部 44 頁與 mockup 一致」
- **CSS 不重寫**：`globals.css` 是 `mockup/assets/site.css` 的原檔複製
- **行為不重寫**：mockup 各頁 inline script 原樣移植成 `useEffect`
  （HeroSlider／FacilityExplorer／ProductShowcase／FaqFilter／ProjectFilter／PageForm）
- **雙語路由**：中文無前綴（`/contact`）、英文 `/en/contact`；舊的 `/zh/*` 301 到無前綴（2026-10-06，見下方）
- **canonical 與 hreflang**：en／zh-Hant／x-default 已就緒（`src/lib/i18n.ts`）
- **素材走 Blob**：`mediaUrl()` + `NEXT_PUBLIC_MEDIA_BASE`

### 🟡 有缺口

| 項目 | 現況 |
|---|---|
| 中文文案 | 已補齊（見下方「靜態文字雙語」），但**是機器翻譯初稿，待客戶校閱** |
| 首頁 hero 素材 | 英文標語**燒在圖裡**（`ref-home-banner*.png`），中文站需要客戶提供中文版素材 |
| 公司傳真與地圖嵌入碼 | 仍待客戶提供（地址與電話已於 2026-09-06 更新，見下方） |

### ✅ 靜態文字雙語（2026-09-06）

CMS 那 16 頁的內容早就有中英兩版（§十），但**其餘 28 頁與 header／footer／浮動鈕
是寫死在前端的固定文案**（docs/08 決議 3），`/zh` 一直顯示英文。現在補上了：

| 做法 | 說明 |
|---|---|
| 字典 | `apps/web/src/lib/zh.ts`，**以英文原文為 key**，962／1003 筆有中文；剩下 41 筆是刻意不翻的品牌名、機型名、認證縮寫、Email 與檔案大小 |
| 套用 | 每頁把整棵 JSX 包在 `<T locale={locale}>`，由 `src/lib/translate.tsx` 走訪 element tree 換文字節點與 `alt`／`title`／`placeholder`／`aria-label` |
| client component | header 與兩個 explorer 另吃 `zh-client.ts`（83 筆子集，腳本產生），避免整本字典進 client bundle |
| 盤點工具 | `node apps/web/scripts/extract-i18n.mjs`（`--stale`／`--client`） |

**`/en` 完全不經過替換**，所以 `verify:markup` 仍然「全部 44 頁與 mockup 一致」。
44 頁的 `/zh` 都已渲染中文，掃過去只剩 5 個節點是英文（皆為機型／標準名稱）。

順手修掉的兩個既有問題：

- `<head>` 的 `title`／`description` 沒有解 HTML 實體，`&amp;` 被 React 再跳脫一次，
  英文站的標題長期顯示成 `…Packaging &amp;amp; Printing…`。改在 `build-pages.mjs` 解掉。
- 語系鈕在 900–1150px 之間會把「中文」拆成兩行直排（`.lang-btn` 沒有 `white-space:nowrap`、
  `.htools` 會被壓縮）。mockup 的按鈕永遠是 `EN`，所以從沒踩到。

### ✅ 手機版語系切換（2026-09-06）

mockup 的 `@media(max-width:900px)` 把 `.menu` 與 `.htools .lang` 一起藏起來，
於是手機上沒有任何切換語系的入口（漢堡選單在 mockup 本來就沒有行為）。
改成只藏 `.menu`，`.htools` 的 gap 由 18px 收成 12px。

以 CDP 在**真正的 320px 視窗**量過（headless 的 `--window-size` 最小 500px，
量不到手機寬度 —— 先前「header 會橫向溢出」的判斷就是被這個限制誤導的，
實際上從來沒有溢出）：320px 下 `document.scrollWidth` 等於視窗寬，
語系鈕在 175..233、漢堡在 276..300，下拉展開後選單落在 97..233 完全在畫面內，
兩個連結分別指向 `/en/contact` 與 `/zh/contact`。375px 與 900px 邊界同樣正常。

### ✅ 公司地址與電話更正（2026-09-06）

contact 頁原本掛的是**台中的暫代地址**與 04 開頭的電話（`db/seed/130_site_setting.sql`
與後台的提示都標著「待換台南實際廠址」）。客戶提供了正式資料，已更新：

| | 舊 | 新 |
|---|---|---|
| 地址（zh） | 台中市北屯區東山路一段 192 巷 56 弄 18 號 | 709 臺南市安南區媽祖宮里工業六路29號 |
| 地址（en） | No. 18, Aly. 56, Ln. 192, Sec. 1, Dongshan Rd., Beitun Dist., Taichung 406 | No. 29, Gongye 6th Rd., Annan Dist., Tainan City 709, Taiwan |
| 標題 | Taichung Plant & Office／台中廠與辦公室 | Tainan Plant & Office／台南廠與辦公室 |
| 電話 | +886 4 2436 6659 | +886 6 261 1358（`tel:+88662611358`） |

同步更新的位置：`mockup/contact.html`（英文權威來源）→ `build-pages.mjs` 重產
contact 頁、`zh.ts` 的三筆 key、Google Maps embed 的查詢字串與 iframe title、
後台 mock 的 `company.address`／`company.phone`，以及 `db/seed/130_site_setting.sql`
與後台提示裡「待換台南廠址」的註記。

⚠ 兩個需要確認的地方：英文地址的**郵遞區號 709** 與**省略「媽祖宮里」**都是依
慣例補的（沿用原本「Taichung 406」帶郵遞區號的格式），客戶只給了中文地址。

`SiteSetting` 的值當時在資料庫裡仍是 NULL，已於 2026-09-10 灌進去（見下一節）。

### ✅ 網站設定接上前台（2026-09-10）

後台單元 21 的值以前只有後端寄信時會讀（`mail.*`），畫面上一個字都不吃——客戶在後台改
公司資訊，前台不會有任何變化。`getSiteSettings()` 有定義、零個呼叫者。現在接的三處：

| 位置 | 吃哪些 key |
|---|---|
| `/contact` 的資訊卡與地圖 | `company.address`／`phone`／`email`／`hours`／`map_embed` |
| footer 的社群圖示 | `social.facebook`／`instagram`／`youtube` |
| 首頁形象圖帶 | `home.gallery_image`／`gallery_alt` |

規則在 [`lib/site-settings.ts`](apps/web/src/lib/site-settings.ts)：讀不到（沒設 API base、
端點掛了）回 `null`，呼叫端渲染寫死的 mockup 內容——所以**沒接 API 的預設建置下
`verify:markup` 仍然 44 頁全過**，與 `components/cms.tsx` 同一條原則。

社群圖示是唯一不落回 mockup 的：接上 CMS 之後只顯示填了網址的那幾個。mockup 那三個
`href="#"` 是設計稿的佔位，照著退回去等於把死連結送上線。

`/contact` 因此進了 `build-pages.mjs` 的 `HAND_MAINTAINED`（再跑那支會洗掉接線）。

**兩個順帶修掉的資料錯誤**（都是「同一組事實在兩個地方講反話」）：

- `social.facebook` 原本留白，但結構化資料的 `sameAs` 一直帶著粉專網址——那份對 Google
  說有粉專、footer 卻一個圖示都不顯示。改成從 `lib/jsonld.ts` 取，兩邊同一個來源。
- 公司中文名原本寫「沒有依據，刻意不編」，其實有：`南台彩藝` 在 `jsonld.ts` 的註解裡就
  記著取自客戶現有官網的 `<title>`。法定全名補進 `jsonld.ts` 的 `legalName`（schema.org
  的正式屬性），設定的 `company.name`（zh）讀那一筆。

`company.map_embed` 改存**網址**而非整段 `<iframe>`：那段要進頁面得走
`dangerouslySetInnerHTML`，等於開一條從後台注入任意 HTML 的路。後台仍可整段貼上，
`AdminSettingHandler` 存檔時只留 `src`，抽完不是 http(s) 就擋。

⚠ 仍是寫死的：`/contact` 的 `generateMetadata()` 的預設摘要（後台 15 沒填 SEO 摘要時才用到）。
`lib/jsonld.ts` 的結構化資料已於 2026-11-13 改吃網站設定（見下方稽核那一節）。

### ✅ 語系解析（2026-09-06，⚠ 2026-10-06 已由「中文拿掉 `/zh`」取代）

`src/middleware.ts` 從「一律導向 `/en`」改成：使用者選過的（`NEXT_LOCALE` cookie，
一年）→ `Accept-Language` → `en`。造訪任何 `/zh/...` 就會把語系記下來，之後回到 `/`
不會被打回英文。順序與後端 `Common/LangResolver.cs` 一致，只有預設值不同
（前台 `en`，API `zh`）。

### ✅ 已接上 API（2026-09-04）

由 `NEXT_PUBLIC_API_BASE` 決定，**兩種模式的版面完全相同**：沒設就渲染各頁寫死的
mockup 內容（現況部署），設了就改吃 CMS。

| 接上的部分 | 來源 |
|---|---|
| **全部 44 頁的 `<head>`** | 固定頁 SEO（對照表 `src/lib/pages.ts`）。含 noindex 開關與 OG 欄位 |
| 首頁 | Banner、Proof 認證牆、客戶 logo |
| `/news` + **新增的 `/news/{slug}`** | 消息列表與詳細頁 |
| `/printing-trends` + **新增的 `/printing-trends/{slug}`**（2026-11-16） | 產業趨勢清單（標題＋摘要）與詳細頁 |
| `/printing-projects`、`/faq`、`/blog`、`/careers` | 各內容單元 |
| `/about-certifications`、`/supplier-area` | 認證牆／公告、規範、下載 |
| `/facility-*`（4）、`/products-*`（3） | 設備卡、方案品項卡 |

其餘頁面只接 SEO——它們的內容是固定文案（docs/08 決議 3）。

**`verify:markup` 仍然 44 頁全過**：沒設 API 時輸出與 mockup 逐字相同。
接了 API 之後逐頁實測，各頁確實改吃 CMS（含「缺語系不 fallback」：
只有英文的消息在 `/zh` 不出現、詳細頁 404）。

⚠ 接了 CMS 的 16 頁不再由 `build-pages.mjs` 產生（會洗掉接線），
清單在該腳本的 `HAND_MAINTAINED`。

### ✅ 產業趨勢分清單頁與詳細頁（2026-11-16）

`/printing-trends` 改成純文字卡（標題＋摘要＋Read more），點進 `/printing-trends/{slug}`（導言＝摘要、正文＝內文、報價 CTA、返回清單）。
後台 07 加「摘要」與 SEO 欄位組；已上架改網址代稱自動 301。詳細頁有 canonical／hreflang／OG／`Article` 與麵包屑結構化資料，並列進 sitemap。

- schema：EF `*_TrendDetailPage`（參考 `db/migrations/0029`），verify-ef 全數 PASS
- **正式庫部署順序**：`dotnet ef database update` → `db/content/400_trend_detail.sql` → 再部署新版前台
- 沒接 API 時清單頁照舊是 mockup 的五段（`verify:markup` 不受影響），詳細頁 404
- ⚠ 5 筆的網址代稱、SEO 標題／搜尋摘要是我方初稿，待客戶校閱

### ✅ 後台資料備份（2026-12-18，已部署正式環境，線上已實際建立並下載確認）

21 網站設定底部加「資料備份」：資料庫所有資料表轉成 JSON，加上 `media`／`quote-attachments`／`supplier-files`
三個容器的檔案，打包成一個 zip。只有超管能用（沿用 `setting.edit`，種子裡本來就只給超管）。

- 按鈕只負責排隊；`BackupFunction`（每分鐘 Timer）撿起來串流寫進私有容器 `backups`，不受 HTTP 230 秒的限制
- 下載方式是向 API 要一條 15 分鐘的 SAS 連結，瀏覽器直接從 Blob 下載。連結過期不影響檔案，再按一次即可
- 只保留最近 5 份；zip 內附 `manifest.json`（最新 MigrationId、每張表筆數、每個容器的檔案數）。**只做匯出，不做還原**
- 本機驗證（獨立的測試資料庫）：58 張表的筆數與資料庫一致、圖片已收進 zip、重複按回 409、未登入回 401、竄改 SAS 回 403、第 6 份建好後最舊那份被刪
- ⚠ **部署前要確認**：正式的 `BlobStorageConnection` 必須帶 AccountKey 才能簽 SAS（沒帶時下載會回 500 並寫明原因）；✅ 2026-12-18 已在 `stntiprod` 設 lifecycle 規則 `delete-old-backups`（`backups/` 最後修改超過 30 天刪除）；AccountKey 已確認有帶
- 為什麼不用 QueueTrigger：佇列擴充套件會把需要 .NET 10 `Microsoft.Extensions.Options` 的 SDK 拉進 host，Core Tools 4.8.0 起不來（5.4.0～5.5.6 全部試過）

### 🟡 客戶會議修改需求（2026-12-11，《NTI 官網修改需求｜2026.12.11 會議》8 項＋資訊同仁 4 題）

回覆文件：`reference/output/NTI_20261211會議需求回覆.pdf`（只留資訊同仁 4 題；字級表、最新消息與供應商登入的評估在 `cd90f66` 的版本）。8 項皆已於 2026-12-11 部署，線上確認過。

- ✅ #1 報價表單電話必填：前端 `required`＋中英提示（只打空白也擋）、API `/quotes` 同步驗證；聯絡表單維持選填
- ✅ #2 供應商專區關閉：12/09 已下架，線上中英文皆 404。帳密登入 **2026-12-18 定案：每家供應商一組帳號**（40–56 小時；NTI 在後台建立／停用帳號，可停用單一供應商、查得到誰下載過什麼；檔案改放非公開空間，沒登入拿到網址也下載不了）。同日再定：**每份下載檔可指定一家，或選「全部供應商共用」**；**專區開關做在後台**（21 網站設定 `supplier.enabled`，開了前台頁面與頁尾那一欄就出現，不必改程式重新部署）。✅ **2026-12-18 已實作並部署正式環境**（`40322db`）：後台 21 開關、單元 26 供應商帳號、14 加「對象」與下載紀錄；前台登入頁（HttpOnly cookie）、下載經 API 代理、頁尾那一欄隨開關出現。規格見 docs/08 §4.10.1、09 §26／§14／§21、04 §3.5。
  ✅ 2026-12-18 部署：GitHub Actions api／web 皆成功；EF migration `SupplierAccounts` 已於 API 啟動時套用（既有的示意下載檔已清掉，檔案要重新上傳）。線上確認：`/site-settings` 已有 `supplier.enabled`（未設值＝關閉）、未登入呼叫 `/supplier/notices` 回 401、供應商登入有 reCAPTCHA 把關、`/supplier-area`／`/en/supplier-area`／`/supplier-download/*` 皆 404、頁尾沒有供應商那一欄。Blob 私有容器 `supplier-files` 第一次上傳時自動建立。⬜ 正式站尚未開專區實測登入與下載（開了才測得到）。⬜ 待客戶提供：供應商家數、要放的檔案、帳號管理人員（若是內容編輯，26 的權限要開給 Editor）
  ✅ 2026-12-18 後台 21 網站設定的頁面整理：拿掉供應商專區開關下方的藍色說明區塊，以及「聯絡我們頁地址電話已更新、傳真與地圖待提供」的過時提示（`86edf67`、`7745497`）。已部署，線上後台程式已確認不含這兩段
- ✅ #3 全站字體放大：照字級表套用（內文 19px／手機 18px，表單輸入與卡片內文不小於 16px）。`site.css`＝`globals.css`、`mockup/index.html`＝`home.css` 兩組同步；中英文逐頁 7 種寬度查過溢出。首頁方案卡改成 1100px 以下就兩欄，英文按鈕四欄放不下
- ✅ #4 首頁最新消息：採方案 B，頁尾上方列最新 4 則（日期＋標題）與「看更多」。資料取自 `/news`（依發佈日），不是 `/content/home` 的 `featuredNews`（那只有後台勾選的）；該語系沒有消息時整段不顯示
- ✅ #5 `/facility` 的工廠導覽（分頁鈕、輪播、整個區塊）移除；`facility-*` 四頁的分頁列也拿掉；`/facility-tour` 改歸「關於我們」（麵包屑、分頁列）
- ✅ #6 實績案例取消下拉：產業應用與精選案例本來就在同一頁，頁面內容不變
- ✅ #7 「綠色部落格」→「永續影音」（選單、麵包屑、H1、知識中心卡片、後台前台名稱）；英文維持 Green Vlog
- ✅ #8 知識中心順序：最新消息／永續影音／產業趨勢／常見問題（選單與 `/insights` 卡片）
- `get-a-quote` 列入 `build-pages.mjs` 的 `HAND_MAINTAINED`：先前漏列，重跑會把業務信箱的接線洗掉
- `verify:markup` 42 頁一致＋2 頁確認 404
- 🟡 `db/content/460_meeting_dec11.sql`：本機已跑（冪等）。正式站 2026-12-11 已看得到它的結果（分頁標題是「永續影音」、失效覆寫已清），**執行紀錄待確認**

### 🟡 Emily Figma 意見：需工程的項目（2026-12-09，`NTI_官網修正待辦_1209.pptx` p.6–8）

只做 pptx 歸為「需 WeyPro 調整」的三頁；後台手動、補圖、待決策的項目不在這裡。

- #29 拿掉「預約參觀」：`/facility` 工廠導覽段的一句、`/facility-tour` 的「Booking a visit」整段
- #40 供應商專區暫時下架：`/supplier-area` 所有語系 404、頁尾拿掉那一欄（頁尾改三欄）、sitemap 不列、後台選單拿掉 12–14（`lib/hidden-routes.ts`）
- #16 `/differences` 工廠導覽按鈕改「了解工廠 ›」；全站 `.blink` 拿掉方括號、箭頭改由 CSS 統一加 ›，首頁方案卡 » 改 ›
- #2 首頁 Banner 加「疊字標題／說明」（網頁文字疊在圖上，留空不疊）
- #8–11 首頁 Proof 認證標章整組放大 1.35 倍
- #14 `/differences`「客戶效益」副標與內文同寬（12/9 補：頁首 H1 下的導言原本漏改，仍是 56ch 約半欄，一併改全寬）；#17 四個子頁名稱（eyebrow）放大加粗
- #25–26 `/printing-solutions` 的「產品」「應用領域」改大標（h4 → h2）
- #34 最新消息頭條卡拿掉摘要；產業趨勢卡片改封面＋標題（新增封面欄，沒有就用社群分享圖）
- #22–23 認證頁「獲獎記錄」改依年份手風琴（預設展開最新一年），每則可連文章（新增年份欄、中英各一的連結欄）
- #31 「製版設備」→「印前設備」、「環保印刷」→「環保印刷流程」（`zh.ts` 預設、JSON-LD 麵包屑、後台 15 的前台名稱）
- `verify:markup` 42 頁一致＋2 頁確認 404（careers 英文、supplier-area）；本機接 API 實測 Banner 疊字、獲獎手風琴、趨勢卡片
- EF migration `Dec09FigmaFixes`：✅ 正式庫已套用（2026-12-09，API 部署後啟動時自動套用；正式 API 已回傳新欄位）
- `db/content/440_figma_dec09.sql`：✅ 正式庫已執行（2026-12-09，Tim）——獲獎 9 筆都有年份、中英標題已無「2026｜」前綴；線上認證頁手風琴 2026／2025／2024／2016，預設展開 2026
- #39 綠色永續四個子頁各 2 張中段橫幅（12/9 客戶確認，原本理解為只補頂部橫幅；位置由我方判斷放在內容中間）：
  - 碳效率：原本那張之後，第 2 張在「水資源」與績效表之間
  - 綠色優勢：第 1 段拆成兩塊，新的一張在「Benefit to Clients」之後；原本那張改為第 2 張
  - ESG：新的一張在永續目標表與 CSR 之間；原本那張（環境永續之後）改為第 2 張
  - 綠色材料：原本沒有中段橫幅，加 2 張——導言之後、「整合綠色生產」之後
  - `PageMidBannerPages`、前台、mockup、後台 demo 種子同步；欄位已存在，不需 migration。正式庫這四頁的中段橫幅原本就全空，綠色優勢／ESG 的編號挪動不影響資料
  - 本機接 API 實測四頁中英文位置正確
  - ⬜ 四頁的頂部橫幅與中段橫幅正式庫都是空的，前台目前不顯示，待客戶在後台 15 上傳（中段 2400×830）
- `db/content/450_award_links.sql`：✅ 正式庫已執行（2026-12-09，Tim；正式 API 中英文 3 筆已有連結、英文標題已無年份前綴，線上認證頁英文版已連到新聞）——獲獎記錄有報導的 3 筆補文章連結（國家永續發展獎、遠見 ESG、中小企業加速投資標竿；中英各一），英文標題殘留的「2026 」「2016 | 」前綴清掉（440 只認全形「｜」）
- ⬜ 客戶待辦：獲獎其餘 6 筆的文章連結（後台 08b）、要疊字的 Banner 填標題（後台 01）
- #1 第二張 Banner 綠框：12/9 換成 2400×900 新圖後，線上已無法重現（推測舊圖比例不符，露出 `.hero` 的薄荷綠底色），未改程式，待 Emily 確認

### ✅ 人才招募頁改版＋索取報價表單瘦身（2026-12-03，客戶《官網調整-人才招募＆報價》）

人才招募（只有中文版，`/en/careers` 維持 404）：「選擇南台」6 點改 icon 格、「為什麼選南台彩藝」擴充為 8 條並改左右分欄、
新增「未來六大發展空間」（深色滿版帶）與「人才招募流程」4 步驟（Step 1 連 104）。中文在 `zh.ts`，英文原文由我方翻譯只當 key。
索取報價：拿掉產品類型／產業／尺寸／材料偏好／希望完成日期與碳排勾選，左側步驟 3 改「一個工作天內提供正式報價」，
步驟下方加業務聯絡信箱（讀網站設定 `company.email`）；通知信不再對新單印「材質：未指定」「碳排：否」。

- `verify:markup` 43 頁一致；`/careers` 桌機／平板／手機與 `/get-a-quote` 實測版面正常
- `db/content/420_careers_relayout.sql`：✅ 正式庫已執行（2026-12-03，Tim）——刪掉改版後對不到的舊覆寫（客戶貼在導言與舊 6 條清單上的中文，已搬進 `zh.ts`）
- ⬜ 報價表單送出未在本機接 API 實測
- `db/content/430_quote_step3_rekey.sql`：✅ 正式庫已執行（2026-12-03，Tim；API 與前台中英文已確認顯示後台的字）——步驟 3 換了英文原文（＝覆寫的 key），客戶在後台填的中英文（碳排資料說明）對不到，前台退回預設「一個工作天內提供正式報價」。客戶要由後台決定，所以把覆寫搬到新原文上；本機以假資料驗證過改 key／新舊並存兩種情況

### ✅ 產業別追加「紡織業 Textiles」（2026-12-02）

Projects 頁產業圖示格（第 11 項）、Solutions 頁產業標籤、報價表單產業下拉（`value="textiles"`）、後台產業分類 `Industry/textiles` 同步加上。
分類不走 EF 種子（Category 是 IDENTITY，正式庫已有後台自建分類，寫死 Id 會撞號），改由 `db/content/410_industry_textiles.sql` 依 Code 冪等補入。

- `verify:markup` 43 頁一致；中英各 3 頁實測顯示正確
- `db/content/410_industry_textiles.sql`：✅ 正式庫已執行（2026-12-02，Tim）
- ⬜ Projects 頁桌機一排 5 個，第三排只剩「紡織業」一個靠左，版面待確認

### ✅ 稽核「後台改得到、前台卻讀另一份」（2026-11-13）

逐一對照後台 23 個單元的欄位 → API → 前台每一頁。已修：

| 項目 | 原本 | 現在 |
|---|---|---|
| **16 舊網址轉址** | middleware 只讀編譯進去的 `legacy-redirects.ts`，後台怎麼改都無效，「已轉址次數」永遠 0 | 新端點 `GET /redirects/lookup`；middleware 在「內建表認得的舊網址」與「即將回 404」時查，**接上 CMS 後以資料庫為準**（停用／刪除也生效），API 沒回應才用內建表。站上現存的頁面不查 |
| **清單清空＝退回 mockup 示範內容** | `資料?.length ? CMS : mockup` 把「沒接 API」與「接了但是空的」混在一起：職缺全下架會出現五個示範職缺 | 只有沒接 API（或取用失敗）才退回 mockup；接了而清單是空的就不顯示。涵蓋首頁 Proof／客戶、消息、FAQ、趨勢、Vlog、職缺、供應商三區、四個設備子頁、四個方案頁、Solutions 輪播 |
| **02 方案下架** | 方案頁退回寫死的版本 | 方案頁 404；頁首選單、首頁卡片、Solutions 頁分頁都不顯示 |
| **02 方案名稱** | 只有首頁卡片讀 | 頁首 Solutions 下拉也讀（layout 取清單傳給 `SiteHeader`） |
| **02 方案封面／封面替代文字** | 首頁四張卡的圖寫死 | 首頁卡片讀封面。⚠ 正式庫要先跑 `db/content/390_solution_cover_home.sql`（把預設封面換成首頁原本那四張） |
| **02 SEO 欄位組** | 方案頁只吃 SEO 標題與摘要 | canonical、社群標題／描述／分享圖也生效（分享圖沒傳沿用封面） |
| **12 篇 `/news-*` 靜態消息頁** | 與 CMS 的 `/news/{slug}` 並存、也在 sitemap | 接了 CMS 時 301 到 CMS 那一篇，並移出 sitemap |
| **結構化資料** | 電話／信箱／地址／社群／營業時間寫死在 `lib/jsonld.ts` | 吃網站設定（21）。地址改過就整段放 `streetAddress`、不發地圖連結；營業時間看不懂格式就不發 |
| **15 頁面文字** | 清單裡有 11 段實際由別處決定（聯絡頁的地址／信箱／營業時間、首頁方案卡與形象圖的 alt、Solutions 輪播第一張）；兩個輪播一互動覆寫就消失 | 那 11 段移出清單；`ProductShowcase`／`FacilityExplorer` 重畫時帶著覆寫 |
| **首頁客戶輪播的 `aria-label`** | 寫死六個品牌 | 跟著後台客戶名單 |

**部署順序**：API → `390_solution_cover_home.sql` → 前台。API 晚於前台也不會壞（查不到端點就退回內建表）。

**第二輪（同日）：原本「欄位能填、前台沒有顯示位置」的，全部接上或在後台寫明**

| 欄位 | 現在 |
|---|---|
| 01 Banner「手機圖」 | ≤600px 換成手機圖（`<picture>`）；任何一張有手機圖時，手機上的 hero 改成 4:5（`home.css` 的 `.hero--mobile`），沒傳的那幾張沿用桌機圖置中裁切 |
| 04「精選」 | 改名「精選（置頂）」：`/news` 列表把精選的排最前面，第一篇就是上方大卡。首頁仍沒有消息區塊（mockup 沒有設計） |
| 05 Vlog「說明」 | 主打影片的顯示在播放器下方（並寫進 `VideoObject`）；其餘的在燈箱播放時顯示 |
| 09 客戶「連結」 | 有填的 logo 可點、另開視窗 |
| 11 職缺「地點」 | 接在職稱後面（`職稱 —— 地點`）；職稱裡已有同樣的地點不重複 |
| 12 供應商公告「內文」 | 公告列可展開看內文，附件變成內文下方的下載連結；沒有內文也沒有附件的列不再是 `href="#"` 的死連結 |
| 14「下載次數」 | 前台點下載時回報 `POST /supplier/downloads/{id}/hit`（`behaviors/DownloadHit`） |
| 21 `company.fax` | 有填就顯示在聯絡頁信箱下方 |
| 21 `company.name` | 頁尾版權行改讀它（分語系） |
| 15「允許索引」 | 新端點 `GET /pages`；sitemap 不列關掉索引的固定頁 |
| 03 案例實績 | **沒有接**：Projects 頁隱藏案例是客戶 2026-10 的決定。後台單元說明寫明「目前不會出現在網站上」 |

**仍是寫死、後台也沒有對應欄位的**：方案名稱的長寫法（麵包屑、方案頁分頁列、Solutions 頁產品清單、報價表單選項的
「Color Box Packaging」）。後台 02 只有一個名稱欄位（＝選單與首頁卡片的短寫法），提示已改成只講這兩處。
要讓長寫法也能改，得加欄位（EF migration），這次沒做。

⚠ **部署後線上會看得到的變化**（取決於正式庫目前的資料）：`/news` 第一篇變成被標為精選的那篇；
職缺標題後面多出地點；中文版頁尾版權行變成設定裡的中文公司名（若有填中文）；
供應商公告變成可展開。

### ✅ ESG 頁「企業社會責任」上方加「南台彩藝永續目標」表（2026-11-05）

- `/green-esg` 新增兩欄表（目標／時程），初始 5 列：再生能源 RE60、ISO 50001、ISO 14067、綠色工廠標章、清真認證。
- 後台新單元 08d「永續目標表」（`sustainability-goal`，API `/admin/certification/goal`），中英分開、可排序／上下架；
  **權限沿用 `certification.*`**，矩陣不變。全部下架＝整張表（含標題）不顯示。標題與表頭在 15「頁面文字」修改。
- Schema：EF `SustainabilityGoal`／參考 `0023`（表 +2、FK +1、CHECK +1、索引 +0）。公開端點 `GET /sustainability-goals`。
- `db/content/360_sustainability_goals.sql`：初始 5 列。中文＝客戶 11-05 清單（「SO 50001」更正為 ISO 50001），
  **英文是我方翻譯，待客戶確認**。冪等。⬜ 正式庫尚未執行（migration 由 API 啟動時自動套用）。
- 前台 `MetricTable` 改為通用 `DataTable`（欄數不限），碳效率頁與 ESG 頁共用；CSS 加 `.mtable.cols2`。
- 驗證：本機 `verify-ef` 全數 PASS；`verify:markup` 全過；接本機 API 實測中英表格、後台新增／下架／刪除、360 重跑不重複；手機寬度無橫向捲動。

### ✅ 碳效率頁「水資源」下方加績效表（2026-11-05）

- `/green-carbon` 水資源段落下方新增「績效指標」表（指標／期間／結果），客戶可在後台自行更新數字、增減列。
- 後台新單元 08c「碳效率績效表」（`performance-metric`，API `/admin/certification/metric`）：三欄都分中英、
  可排序／上下架；**權限沿用 `certification.*`**，矩陣 173 列不變。全部下架＝整張表（含標題）不顯示。
  表格標題與表頭在 15「頁面文字」修改；表格的列已從頁面文字清單移除（`CMS_BLOCKS`）。
- Schema：EF `PerformanceMetric`／參考 `0022`（表 +2、FK +1、CHECK +1、索引 +0）。公開端點 `GET /performance-metrics`。
- `db/content/350_performance_metrics.sql`：初始 4 列。中文＝客戶 11-05 給的表；**英文是我方翻譯，待客戶確認**。
  冪等。⬜ 正式庫尚未執行（migration 由 API 啟動時自動套用）。
- mockup／`site.css` 加 `.mtable`（桌機三欄表格；≤560px 改成每列一塊：指標一行、期間＋結果在下）。
- 順手修：`verify-ef.sql` 的 migration 數上一支（SocialInstagram）沒跟著加，這次一起改成 25。
- 驗證：本機 `verify-ef` 全數 PASS；`verify:markup` 全過；接本機 API 實測中英表格、後台 CRUD／下架／刪除、350 重跑不重複；手機寬度無橫向捲動。

### ✅ 分類管理可新增／編輯（2026-11-05）

- 後台 22 分類管理：每列加「編輯」（中英名稱、排序、啟用），右上加「＋ 新增分類」（代號＋中英名稱＋排序＋啟用）。
  後端 `POST`／`PUT /admin/category` 原本就有，這次只補畫面。代號建立後不可改（後端本來就不收）。
- 前端先驗：代號限小寫英數與連字號、≤40 字元、同型別不可重複；中英名稱必填、≤80 字。
- **設備與廠房、產業別、報價材質不開放新增**（可改名／排序／啟用）：前台出口是寫死的——
  設備對應四個固定子頁，產業別與材質是報價表單裡寫死的選項，新增了前台也不會出現。頁面上有說明。
- 新增／改名／停用後會清掉內容單元下拉選單的分類快取，不必重新整理。
- 修：「報價材質」頁籤代號寫成 `Material`（資料是 `QuoteMaterial`），原本永遠是空的。
- 修（只影響 mock 模式）：`create` 會無條件蓋掉呼叫端給的排序。

### ✅ 頁尾聯絡資訊、社群改 FB／IG／YouTube、人才招募改外連 104（2026-11-05）

- 頁尾 Get in Touch 欄加上**電話與地址**（吃網站設定 `company.phone`／`company.address`，沒接 CMS 時用 contact 頁的值）。
- 社群圖示改為 **Facebook／Instagram／YouTube**：`social.linkedin` 換成 `social.instagram`
  （EF migration `SocialInstagram`；LinkedIn 從未填過值）。⬜ **IG、YouTube 網址待客戶提供**——
  接 CMS 後沿用「填了才顯示」，客戶在後台「網站設定 → 社群」填上前，正式站只會出現 FB。
- 人才招募（同日修正）：**中文**保留站內 `/careers` 頁（頁尾連到站內），職缺清單最下方加「更多訊息」
  外連 [104 公司頁](https://www.104.com.tw/company/afcnm08?jobsource=index_s_cs)；**英文**移除連結、`/en/careers` 回 404；
  sitemap 與 hreflang 只列中文。常數與說明集中在 `apps/web/src/lib/careers.ts`（`ZH_ONLY_ROUTES`）。
  （第一版是中文頁尾直接外連 104、`/careers` 301 到 104，客戶隨即改回保留站內頁。）
- mockup 44 頁頁尾同步改（`.faddr` 樣式加在 site.css／globals.css／index.html／home.css）。
- 驗證：`verify:markup` 43 頁一致＋`/en/careers` 確認為 404。正式庫不用手動跑 migration：API 部署後啟動時 `MigrateAsync()` 自動套用 `SocialInstagram`。

### ✅ 依客戶《NTI WEBSITE 調整》改選單與首頁服務流程（2026-10-21）

- **只改中文，英文維持原文**（客戶 2026-10-21 確認；第一版曾連英文一起翻，已全數還原）。
  中文改在 `zh.ts` 的既有 key：客製化解決方案、綠色永續、知識中心、南台彩藝的差異、客戶效益、
  品質認證與永續實踐、包裝紙卡、UV 印刷與特殊加工、綠色優勢、ESG 與永續目標。麵包屑、h1、頁內分頁、
  「下一頁」連結因為共用同一個 key，中文一併換新。
  ⚠ 「UV Printing」「Packaging Paperboard」也是品項名稱的 key，首頁產品卡／方案頁分頁／報價表單的中文（沒接 CMS 時）也跟著變。
- 實績案例恢復子選單：產業與解決方案／案例分享（英文用原本的 Industries / Applications／Case Studies & Photos）。
- ~~知識中心子選單只留最新消息~~ → 2026-10-22 恢復四項（最新消息／綠色 Vlog／常見問題／產業趨勢）。
- 頁尾「開始您的專案」→「洽談您的專案」。
- 首頁「我們做什麼」→「服務流程」，4 格改 5 格（需求確認→品質與交付）。內容整段換新、英文沒有原文，
  步驟用我方英譯初稿；英文標題維持 What We Do。
- `db/content/280_menu_rename_oct21.sql`：包裝紙卡、UV 頁的中文 H1（在 CMS）。✅ 正式庫已執行（2026-10-21，Tim）。
  第一版連英文 H1 也改了 → `300_keep_en_h1.sql` 還原英文。⬜ 正式庫尚未執行 300。
- 驗證：`verify:markup` 44 頁全過。

### ✅ 08 認證「說明」放寬到 1000 字＋欄位過長改回明確錯誤（2026-11-10）

- 客戶反映後台存「認證・夥伴・獎項」一直出現「伺服器發生非預期錯誤」：說明超過 DB 的 400 字，
  SQL 截斷錯誤（2628）沒被中介層接住，變成通用 500。
- `CertificationI18n.Description` 400 → 1000：EF `CertificationDescription1000`／參考 `0026`。
- `ExceptionMiddleware` 接住 2628／8152 → 400 `VALIDATION_RANGE`「「欄位」超過 N 字上限」（上限由 EF 模型反查），所有單元適用。
- 後台 08 的名稱／簡稱／說明／替代文字／連結／證號補上與 DB 一致的字數計數。
- 驗證：本機 1000 字可存、1001 字回 400 並指出欄位；`verify-ef` 全數 PASS。
- ⬜ 正式庫：API 部署後啟動時自動套用 migration。

### ✅ 認證頁清單區塊與首頁 Proof 分組合併為同一套「認證分類」（2026-11-09）

- 客戶反映「分類管理」的認證分類跟 08b 的區塊下拉對不起來：前者只管首頁 Proof 牆分卡，後者寫死七個值，
  而客戶已把兩邊的名稱改成幾乎一樣——實際上是同一套分類。
- 改為 08（logo）與 08b（文字清單）共用 `Certification` 分類：名稱＝首頁卡片標題＝認證頁區塊大標，
  排序決定先後、停用兩邊都隱藏；首頁 Proof 牆只顯示有 logo 的分類，認證頁只顯示有清單項目的分類。
  分類管理的分頁改名「認證分類」並加說明。
- Schema 兩步（同日）：EF `CertificationListSectionCategory`／參考 `0024`（Section 字串 → CategoryId，暫用 CertSection 型別）
  → `MergeCertSectionIntoCertification`／`0025`（併回 Certification）。區塊依名稱對到既有分類：
  本機為 管理系統、永續材料與責任供應鏈、雙綠建築認證（原「綠建築認證」）三個併入；會員與自有標章、國際獎項、
  獲獎紀錄、合作夥伴新建（代號 `section-*`）。區塊名稱取「頁面文字」對大標的覆寫，搬完刪除那些覆寫，
  大標也從「頁面文字」清單移除。
- `db/content/310` 的清單部分移到 `340`；`340` 只在清單整張是空的時候建初始內容（全新建庫用）。
- 驗證：本機兩支 migration up／down／up、`verify-ef` 全數 PASS、中英兩版認證頁大標與順序正確、首頁 Proof 三張卡不變。
- ⬜ 正式庫：API 部署時套用兩支 migration；套用後請客戶到「分類管理 › 認證分類」確認名稱與排序
  （英文名稱改用 Proof 那邊的，例如認證頁大標由 Management Systems 變 Management System）。

### ✅ 認證頁改為七個清單區塊（2026-10-30）

- 客戶要求分成：管理系統／色彩與印刷品質資格／紙材與油墨／廠房建築／會員與自有標章／獲獎記錄／合作夥伴，
  獎項要能自行增加。全部改由 08b「認證頁清單項目」驅動（區塊下拉 7 選 1，筆數不限、0 筆不顯示）；
  GMI 通路併入「色彩與印刷品質資格」的 GMI 一筆；08 的「列在認證頁說明清單」開關拿掉。
- 客戶反映「後台只看得到管理系統與紙材與油墨」的原因：10-21 客戶在「頁面文字」逐格改清單內容，
  10-22 清單改由資料驅動後那些覆寫就不生效，只剩大標兩格有效果。340 會還原誤填的大標與導言。
- Schema：EF `CertificationListSections`／參考 `0021`（只改 CHECK＋搬資料）。
- `db/content/340_cert_sections_oct30.sql`：補 12 筆初始內容，還原三筆誤填的頁面文字。⬜ 正式庫尚未執行（先讓 API 套用 migration）。
- ⬜ 待客戶提供：獎項其餘 5～6 筆、合作夥伴 5 筆、各項證書號碼／範圍／效期（草稿裡的「［請提供］」）。
- 驗證：`verify:markup` 44 頁全過；本機接 API 中英兩版七區正確、合作夥伴 0 筆時隱藏。

### ✅ 認證頁四個清單改由後台管理（2026-10-22）

- `about-certifications` 下方四個清單原本寫死，只能用「頁面文字」改字、不能增減：
  - **管理系統與環境認證** → 讀 08 認證單元：新開關「列在認證頁說明清單」，標題＝名稱、內文＝說明。
  - **印刷與色彩標準／GMI 通路／獲獎紀錄** → 新的 08b「認證頁清單項目」（`CertificationListItem`，
    權限沿用 `certification.*`、矩陣不變）。可增減、排序、上下架；某區塊 0 筆就整塊不顯示（GMI 只藏通路清單）。
  - 區塊大標與 GMI 兩段導言仍在「頁面文字」；這四個清單的字串已從頁面文字清單移除（`CMS_BLOCKS`）。
- Schema：EF `CertificationListItem`／參考 `0016`。`GET /certification-items`、`/certifications` 多回 `showInDetailList`。
- `db/content/310_cert_detail_list.sql`：建 10 筆清單（英文＝mockup、中文＝客戶 09-30 稿，稿裡沒有的用 `zh.ts`），
  依英文名稱勾選 FSC／ISO 14001／ISO 9001／ISO 45001／MOF，並補空的說明。冪等。⬜ 正式庫尚未執行（migration 由 API 啟動時自動套用）。
- ⚠ 正式庫這頁的**中文大標**有在後台改成另一套結構的覆寫（「紙材與油墨」「廠房建築、會員與自有標章」…），
  改由資料驅動後會跟底下清單對不上——上線 310 前後要在「頁面文字」清掉或改回。
- ⚠ 顯示差異（客戶可在後台改）：管理系統清單的標題改用認證名稱（如 FSC certified）、順序跟認證排序
  （MOF 的排序是 0 所以排第一）；頁面原本寫 OHSAS 18001，現在顯示認證單元的 ISO 45001。
- 驗證：本機 `verify-ef` 全數 PASS；`verify:markup` 44 頁全過；接本機 API 實測中英四個清單內容正確、310 重跑不重複。

### ✅ 首頁 Proof 三張卡改由後台管理（2026-10-21）

- 「品質管理／環境永續／社會責任與安全」原本依 logo 檔名寫死分卡，現在照後台 08 的「分組」分卡：
  卡片標題＝分組名稱，圖示依分組代碼（`quality`／`eco`／`safety`）。
  ~~⚠ 後台「分類管理」目前沒有新增／改名的畫面~~ → 2026-11-05 已補（見〈分類管理可新增／編輯〉）；
  「報價材質」頁籤代號 `Material` → `QuoteMaterial` 也一併修好。
- 後台 08 新增「簡稱」欄位（`CertificationI18n.ShortName`，EF `CertificationShortName`／參考 `0015`）：
  卡片內那行用簡稱串起來（中文以「、」分隔），空白就用全名。
- `db/content/290_cert_proof_groups.sql`：建三個分組、把 14 張認證分進去、補中英簡稱。
  ✅ 正式庫已執行（2026-10-21，Tim；migration 由 API 啟動時自動套用）。正式站實測三張卡標題／簡稱正確。
- 正式庫已在後台刪掉種子的認證／夥伴／獎項三個分組（前台從未用到）。`verify*.sql` 的 Category 筆數
  改為整類排除 Certification（41／82），正式庫與新建的庫都能過。
- 驗證：本機接 API 實測中英首頁三張卡標題／圖示／簡稱／logo 數正確；`verify-ef` 全數 PASS；`verify:markup` 44 頁全過。
- （上一版曾把內頁分頁連結 `.pr-tabs` 的英文改成新名稱，已隨「英文維持原文」還原。）

### ✅ 中文網址拿掉 `/zh`（2026-10-06）

客戶要求中文網址不帶 `/zh`。改成**中文在根目錄、英文在 `/en/`**——剛好與舊站 WordPress 的結構一致。
`/` 固定是中文首頁，**不再依瀏覽器語言自動導向**（客戶選的方案；Google 也不建議自動導向）。

| 網址 | 行為 |
|---|---|
| `/`、`/contact` | 中文頁（middleware rewrite 給 `[locale]=zh`，網址列不變） |
| `/en`、`/en/contact` | 英文頁，不變 |
| `/zh`、`/zh/xxx` | 301 → `/`、`/xxx`（改名的頁一次到新網址，例：`/zh/solutions` → `/printing-solutions`） |

- 前台：網址一律走 `lib/i18n.ts` 的 `localePath()`／`localeUrl()`——header 語系切換、canonical、hreflang、sitemap、JSON-LD、消息／標籤頁都改了；`NEXT_LOCALE` cookie 與 `Accept-Language` 判斷拿掉。
- 舊站 301：中文落點拿掉 `/zh`；舊站 `/contact` 與新站同網址，從表裡拿掉（否則自己轉自己）。對照剩 **226 條**，210 SQL／CSV、後台種子已重產。
- API：消息改 slug 時寫進 `Redirect` 的網址改走 `Common/SitePaths.cs`（中文 `/news/x`、英文 `/en/news/x`）。
- `db/content/270_drop_zh_prefix.sql`：正式庫既有的 `Redirect` 落點／來源拿掉 `/zh`，自轉的那筆停用。
  ✅ 正式庫已執行（2026-10-06，Tim）。
- 驗證：`verify:markup` 44 頁全過；本機 standalone 實測上表各網址、`/en/contactus`、`/tag/綠色印刷`、`/nope`（404）皆符合預期，sitemap 無 `/zh`。
- ⚠ 預覽站已流出去的 `/zh/...` 連結會 301 到新網址，不會壞。

### ✅ 依客戶「網頁優化」表更名 8 個網址（2026-10-06）

來源：《南台彩藝_網站改版_SEO 驗收檢核表》的「網頁優化」分頁。兩個語系同步，`/zh/`、`/en/` 前綴不變。

| 舊 | 新 |
|---|---|
| `/solutions` | `/printing-solutions` |
| `/products-boxes`／`-cardboard`／`-uv`／`-other` | `/colorbox`／`/cardboard`／`/uv-printing`／`/other-printing` |
| `/projects` | `/printing-projects`（`#industries`／`#cases` 錨點維持同一頁） |
| `/green-vlog` | `/blog` |
| `/industry-trends` | `/printing-trends` |

- **mockup 檔名一起改**（slug＝mockup 檔名，`verify:markup` 照舊 44 頁全過）；mockup 不進版控，改的是本機／NAS 那份。
- 舊網址由 middleware 301 到新網址（`lib/renamed-slugs.ts`），預覽站已經流出去的連結不會 404。
- 舊站 301 的落點同步改成新網址（`legacy-redirects.ts` → 210 SQL／CSV、對照表）。
- 前台撈 CMS 用的是 pageKey／`Solution.Code`，**DB 內容與 API 路由都沒動**；`Page.RouteTemplate`／`PageI18n.Slug` 仍是當初的提案值，前台沒用到。
- `db/content/260_slug_rename.sql`：已匯入的 301 落點（28 筆）與首頁 Banner 連結（1 筆）改到新網址。
  ✅ 正式庫已執行（2026-10-06，Tim，Portal 查詢編輯器）；API 與 `/zh` 首頁實測 Banner 已連到 `/zh/printing-solutions`。
- 表上另有兩項不是網址、未處理：「projects 兩區要不要併成一頁」（本來就是同一頁）、「green-advantage 第一段是否加不同內容」（待客戶給文案）。

### ✅ 客戶 09-30 中文文案匯入（2026-09-30）

依客戶 `NTI_Website_Content_ZH_Sep30.docx`（Subkarma 依 09-22 英文版翻譯的 SEO/GEO 中文稿），
`db/content/250_content_zh_sep30.sql`（**只寫中文**，產生器 `tools/build-content-zh-sep30-sql.mjs`）：

| 項目 | 內容 |
|---|---|
| 頁面文字覆寫 250 段（`PageText`，zh） | 21 頁；原文相同的段落在每一頁都換（例：設備導言在 `/facility` 與 `/solutions` 都換）。已在字典裡、譯法相同的不重寫 |
| SEO 標題 17 頁＋首頁描述 | 只補空的或「zh 列還是英文複本」的（首頁原本就是） |
| 方案頁 | 四頁的中文 SEO 標題與導言、8 個品項的名稱與說明（只換還是 200／230 初稿的） |
| 認證說明 7 筆、FAQ 10 題 | 認證只補空的；FAQ 替 240 的草稿補中文（仍未上架） |

- 公司中文名「**南台彩藝**」、口號「**勇於綠色印刷**」首次出現（文件註明口號譯法待客戶確認；Tim 2026-09-30 決定照文件上）。
  **只有覆寫到的段落**會換，header／footer／表單頁等仍是 `zh.ts` 的「NTI」「勇於印綠」——要全站一致得另改 `zh.ts`。
- 沒匯入的（站上沒有對應段落）：首頁三段式標語與兩張導覽卡、綠色優勢四頁共用引言、綠色印刷認證標章兩段、
  聯絡我們的副標與 CTA、「多摺頁吊卡」（紙板頁沒有這個品項）。佔位符同 240，拿掉後匯入。
- ✅ 正式庫已執行（2026-09-30，Tim）；API 與 `/zh` 首頁實測已是新文案與新 SEO 標題。

### ✅ 所有固定頁的文字可從後台改＋認證證號＋客戶 09-22 英文文案匯入（2026-09-24）

依客戶 `NTI_Website_Content_Sep22.docx`（SEO/GEO 改寫版英文文案）盤點「後台改不到的內容」後處理：

| 項目 | 現在 |
|---|---|
| **頁面文字擴大到所有固定頁** | 原本只有 About Us 五頁，現在 28 頁、801 段（綠色優勢、設備、方案總覽、專案、首頁 H1…）。`build-pages.mjs` 產生的頁自動接線；已接 CMS 的區塊不列入。只能改寫、不能增刪條目（docs/09 §7.1） |
| **認證證號／取得日期／最近稽核日期** | 單元 08 新欄位（EF migration `CertificationCredential`／`db/migrations/0011`）。有填就顯示在 `/about-certifications` 的 logo 下方，並寫進 JSON-LD `hasCredential` |
| **客戶 09-22 文案匯入** | `db/content/240_content_sep22.sql`（**只寫英文**）：頁面文字 10 段、SEO 標題 13 頁、認證說明 7 筆、FAQ 10 題草稿（未上架）。文件大半紅字 mockup 早已吸收，逐段比對後真正有差的只剩這些 |
| 後台清單分頁 | 頁面設定、分類、帳號這類不分頁的端點，原本每一頁都顯示整份清單；改成在後台切出當頁 |

⚠ **待客戶補的資料**（文件的 `[Add: …]` 佔位符已拿掉後匯入，這些資訊目前在站上不存在）：

- FSC CoC 證號（首頁、認證頁、綠色優勢的 GEO 引用句都要）；G7 取得年份；GMI 認證日期；ISO 9001／14001 證號與最近稽核日期
  → 拿到後填在後台 08 認證的新欄位，不必改文案
- 碳排數字：「NTI has reduced annual carbon emissions by X% since [year]…」（碳效率頁，整句都是佔位符，未匯入）
- 年度 ESG 報告 PDF（ESG 頁；目前綠色優勢頁沒有檔案欄位）
- FAQ：環保印刷是否較貴、MOQ、交期三題的答案（草稿已建、答案空白）；另七題需要中文才能上架
- 認證名稱不一致：文件寫 **OHSAS 18001**，站上是 **ISO 45001**（前者的後繼標準）——待客戶確認

⚠ **沒有匯入的**（站上沒有對應的位置，要先有設計）：首頁 Printing Solutions／Featured Projects 兩張 teaser 卡的文案、
綠色優勢四頁共用的 SECTION INTRO、Contact 的「Ready to Print Smarter?」CTA、首頁 Meta Description
（文件版 205 字，超過欄位上限 180；站上現行版是精簡過的同義句）、文件建議的新網址（`/color-box-packaging` 等，網址是固定路由）。

✅ **中文**（2026-09-30 由 250 補上）：改過的 10 段原本只有英文，`/zh` 是舊譯文：首頁 intro、
`/differences` 與 `/about-difference` 的品牌介紹、`/about-certifications` 開場段、`/facility` 與 `/solutions` 的設備導言、
`/green-advantage` 與 `/green-our-advantage` 的 Partnering 段、`/green-advantage` 與 `/green-esg` 的 ESG 路線段。

### ✅ About Us 文字可從後台改＋四個「後台有、前台沒接」的欄位（2026-09-24）

客戶問「網站很多區的文字能不能從後台改」。盤點結果：大部分不行（docs/09 決議 3），
另有四處是後台能改、API 也回了，前台卻沒顯示。本次處理：

| 項目 | 現在 |
|---|---|
| **About Us 五頁的文字**（`/differences`、`/about-difference`、`/about-benefits`、`/about-certifications`、`/facility-tour`） | 後台 15「頁面設定與 SEO」→ 中英分頁裡的「頁面文字」，欄位就是前台目前的字，逐段直接改（177 段，含圖片 alt）；清空＝回到原文。新表 `PageText`（EF migration `PageText`／`db/migrations/0010`）。機制與限制見 docs/09 §7.1 |
| `privacy-legal` 內文 | 後台「頁面內容」有填就顯示，沒填是 mockup 佔位稿 |
| 方案 H1／導言／SEO | `/products-*` 四頁（含原本完全沒接的 `products-uv`，品項卡也一併接上）；首頁方案卡的標題與短述。新的 `db/content/230_solution_copy.sql` 補成與 mockup 逐字相同的值（只補空的／仍是提案值的欄位）。⚠ **正式庫要在部署新版前台之前跑一次**，否則四個方案頁的 H1 與 title 會變成早期的提案值 |
| `/differences`、`/green-advantage` 的 SEO | 對應到 `about-hub`／`sustainability-hub`（docs/08 §6.4 早就這樣定，前台漏接） |
| 首頁 `featuredNews` | **刻意不接**：首頁最新消息（2026-12-11 起）取 `/news` 最新 4 則，不看後台的精選勾選 |

驗證：沒設 API 時 `verify:markup` 仍「全部 44 頁與 mockup 一致」；接上本機 API 後
逐項改值確認 `/en`、`/zh` 都生效、清空後回到原文；非開放頁面 PUT 回 400、無 token 回 401。

⚠ 其餘頁面（首頁 What We Do／Why NTI、green-*、facility 導言…）仍是寫死的。要開放，
走同一套「頁面文字」即可，不必改 schema（三處要一起改，見 docs/09 §7.1）。

### ✅ SEO 基礎建設（2026-09-07）

| 項目 | 做法 |
|---|---|
| `sitemap.xml` | `src/app/sitemap.ts`：44 條靜態路由 × 2 語系＝88 條，接了 CMS 再加消息詳細頁。標籤封存頁是 `noindex, follow`，不列入（2026-10-25）。逐條帶 `xhtml:link` hreflang，消息用 Id 把中英兩篇配對（slug 可翻譯、中英不同） |
| 路由清單 | `src/lib/routes.ts` 由 `build-pages.mjs` 從 mockup 產生，不是手寫 |
| `robots.txt` | 開放收錄時補上 sitemap 位址（預設仍是 `Disallow: /`，見 §七） |
| 結構化資料 | `Organization`＋`WebSite`（全站）、`LocalBusiness`（只在有地址＋地圖的 `/contact`）、`BreadcrumbList`（首頁以外 43 頁，來自 mockup 的 `.crumb`）、`NewsArticle`（CMS 消息詳細頁）、`FAQPage`（`/faq`）、`VideoObject`（嵌入影片的 `/differences`、`/facility-tour` 中文、`/blog` 主打影片；上傳日期讀 YouTube 觀看頁）。後兩者只在接 CMS 時輸出。不發 `Product`，理由記在 [docs/05 §2.3](docs/05-seo.md) |
| 舊站 301 | `src/lib/legacy-redirects.ts` + middleware，**229 條全部有去處**：158 條專屬落點（45 個固定頁、2 個分類、99 個標籤，加上 mockup 那 12 篇示範消息——它們正是舊站同一批文章），其餘 71 條依客戶決定導回首頁（產生檔 `legacy-archive.ts`） |
| 覆蓋率檢查 | `node tools/check-legacy-redirects.mjs [--write]`：抓舊站 sitemap 比對，並重產 [`reference/舊站301對照表.md`](reference/舊站301對照表.md) |
| 後台單元 16 的資料 | `node tools/build-redirect-sql.mjs` 由上面那份對照表產出 `db/content/210_legacy_redirects.{csv,sql}`（**227 條**＝229 扣掉兩條新舊相同的），後台一打開就是真的對照表。⚠ 前台目前**不讀這張表**，middleware 讀的是編譯進去的 `legacy-redirects.ts`——客戶現在改後台不會影響正式站，等 middleware 改讀 API 才會 |

### ✅ 依客戶 SEO 清單補上的四項（2026-09-09）

對照客戶 2026-09-08 的《網站建置 SEO 注意事項》逐條稽核後補的。

| 項目 | 做法 | 驗證 |
|---|---|---|
| **meta description** | 原本 44 頁只有 4 頁有。描述寫進 **mockup 的 `<meta name="description">`**（英文的權威來源），由 `build-pages.mjs` 帶到 28 頁，`HAND_MAINTAINED` 的 13 頁手動補；中文照舊走 `zh.ts`。全部 ≤155 字元（客戶簡報的上限），首頁那條原本 216 字元也一併修短 | 88 個網址（44×2）全部有、無重複、無過長 |
| **圖片 WebP** | 被引用且 >150KB 的 36 張轉 WebP（q82），原檔保留在 `mockup/assets-original/`（不在 `sync-assets` 的範圍內）。`ref-home-banner1` 另外從 10667×4000 縮到 2560 寬 | 47MB→4.8MB；最大單張 448K（原 3.2MB），符合簡報的 300–500K；首頁圖片總重 2.0MB |
| **客製化 404** | `app/[locale]/page-not-found/page.tsx`＋`middleware.ts` 的路由比對。**真的回 404 狀態碼**，不是 soft 404 | `/en/xxx`、`/zh/a/b/c`、`/{locale}/page-not-found` 皆 404，且有完整 header／footer／浮動鈕與正確 `<html lang>` |
| **OG 預設圖與 Twitter Cards** | `lib/i18n.ts` 補 `DEFAULT_OG_IMAGE`（`assets/og-default.jpg`，1200×630）與 `twitter: summary_large_image`；消息詳細頁同步 | 88 個網址全部有 `og:image` 與 `twitter:card` |

**404 的實作為什麼繞這麼遠**（註解裡都寫了，這裡只留結論）：
本專案的 root layout 是 `app/[locale]/layout.tsx`（`<html lang>` 要吃語系）。這種結構下
Next 的 `not-found.tsx` **兩種放法都不會有站台版型**——放 `[locale]/` 底下不會被編成
not-found 邊界，放 root 又在 `[locale]` 的 layout 樹之外，實測都只得到內建的
`__next_error__` 空殼。所以改成 middleware 比對 `ROUTES`，對不到就
`NextResponse.rewrite('/{locale}/page-not-found', { status: 404 })`：網址列維持使用者
打的那一個，狀態碼是真的 404，畫面吃得到 `[locale]` 的版型與 `<html lang>`。

> ⚠ **這裡走過一段冤枉路，記下來免得重蹈**：一開始判定「`rewrite` 帶 `status` 會被
> Next 攔掉」，因而改用 middleware 自我 `fetch` 取回 404 頁的 HTML。那個判定是**錯的**
> —— 它是用 `pnpm --filter web start`（`next start`）測出來的，而 `next start` 對
> `output: standalone` 會服務**過期的輸出**（它自己會印警告）。自我 fetch 的版本在本機
> 會過，但部署到 SWA 之後**每個 404 都變成 500**。
> **驗證這條路徑一定要用 `pnpm --filter web start:standalone`。**

### 🔴 三個單元接真 API 後才發現的編輯缺陷（2026-09-09 修）

後台先前只在 mock 模式下被點過，接上真 API 後這三個單元的「點進去編輯」全都是 404。

| 單元 | 問題 | 修法 |
|---|---|---|
| **15 頁面設定與 SEO** | 後端用 `PageKey` 當識別（`/admin/page/{pageKey}`，公開端點 `/pages/{key}` 也一樣），後台卻送整數 `Id` → **每一頁點進去都 404**。另外清單的 `i18n` 是**陣列** `[{lang,…}]` 不是以語系為鍵的物件（中/英欄與完整度檢查全錯），單筆端點回的是 `{item, i18n}` 信封不是平的一列（欄位全空） | 三處都修在 `client.api.ts`：`page` 以 `pageKey` 當 UI 的 id、i18n 陣列轉成以 lang 為鍵、單筆比照 quote 攤平 |
| **16 301 轉址** | **沒有取單筆的路由**（只有清單／新增／修改／刪除／匯入匯出），點任何一筆都 404 | 補 `AdminRedirectHandler.GetByIdAsync` 與路由；排在 `export` 之後，`export` 不會被當成 id |
| **25 消息標籤** | 同上，我新加時漏了取單筆 | 補 `AdminTagHandler.GetByIdAsync`（一併回 `usageCount` 與雙語名稱） |

實測方式：本機起 API（`func start --port 7072`，連 Docker SQL Server）＋真 token，
逐一驗證 29 個固定頁全部取得成功、三個單元的 GET／PUT 都 200。

⚠ **App Insights 完全沒有遙測**（requests／traces／exceptions 都是 0），所以線上出問題
時查不到任何線索——這次是靠本機重現才定位的。isolated worker 需要
`ConfigureFunctionsApplicationInsights()`＋`AddApplicationInsightsTelemetryWorkerService()`，
連線字串雖然設了但沒生效。**上線前應該補**，否則等於沒有可觀測性。

### ✅ 標籤體系與 301 轉址單元（2026-09-09）

| 項目 | 做法 |
|---|---|
| **單元 16 301 轉址** | 由隱藏改為啟用。後端 CRUD 與 CSV 匯入匯出本來就寫好了（`AdminRedirectHandler`），缺的是後台入口——補上「⬆ 匯入 CSV」按鈕（`ListPage`）。匯入以 `fromPath` 為鍵覆寫，**重跑同一份檔案不會產生重複**，客戶可以改完試算表再整份丟一次 |
| **單元 25 消息標籤** | 全新一條：`Tag`／`TagI18n`／`NewsTag` 三張表（EF Migration `AddNewsTags`，`db/migrations/0007` 為參考實作）、公開端點 `GET /tags`｜`/tags/{slug}`｜`/news?tag=`、後台 CRUD 與拖曳排序、消息單元的標籤多選欄位 |
| **前台封存頁** | `/{語系}/news/tag/{slug}`，含麵包屑結構化資料、hreflang、OG／Twitter；消息詳細頁底部有標籤列（客戶簡報的「站內連結」來源之一） |
| **舊站 100 個 `/tag/*`** | **99 條改為 1:1 轉址**（原本全部導回首頁＝soft 404）。舊標籤同義詞氾濫，收斂成 17 個有內容支撐的主題；沒有對應主題的長尾詞轉到內容最相近的頁面。唯一沒落點的是 `/tag/美國`（舊站拿它標兩類不相干的文章），維持導首頁 |
| 權限 | 167 → **173 列**（SuperAdmin 82／Editor 69／Viewer 22）。`tag.delete` 只給超管——刪標籤會改動前台網址 |

**兩個刻意的設計決定**（三處註解都寫了）：

- **Tag.Slug 不分語系**，與消息不同（消息的 slug 在 `NewsI18n`）。客戶簡報明訂網址
  「避免使用中文」，中文標籤名沒辦法當網址；而且中英共用同一個 slug 之後，
  封存頁的 hreflang 是恆等式，不必像消息那樣用 Id 兩邊配對。
- **沒有已上架消息的標籤前台一律 404**，不做「目前沒有文章」的空頁面。
  一個標籤體系最容易搞砸的方式就是產出一百個沒有內容的封存頁——那是 thin content。
  後台看得到全部標籤（編輯要先建才能掛），前台只看得到有東西可看的那些。

⚠ **仍未做**（需要客戶提供或屬另一批工作）：GA4／Search Console（要客戶帳號）、
HTML 網站地圖頁。
另外 `/news/{slug}` 打到不存在的 slug 時，狀態碼正確但畫面是 Next 空殼——
middleware 在 Edge runtime 查不到 CMS 的 slug，只能整個前綴放行。
舊站那 80 篇文章與其標籤仍待內容遷移；文章進 CMS 後，標籤的封存頁才會真正有量。

兩個實作上的限制，都寫成程式碼註解了：

- **JSON-LD 不能放在 `</header>` 到 `<footer>` 之間**——版面驗收閘比對那個區間的節點序列。
  全站的放在 layout 的 body 末端；`BreadcrumbList` 因為只跟路由有關，做成 client component
  掛在 layout（跟 `SiteHeader` 判 active 同一個做法），44 個 page.tsx 一個都不用改。
- **舊網址帶結尾斜線會走兩跳**（Next 先 308 去斜線、middleware 再 301）。Google 可接受。

`verify:markup` 仍然「全部 44 頁與 mockup 一致」。

### ✅ 兩支表單已接上後端（2026-09-08）

`PageForm` 原本只是把表單藏起來、顯示成功卡，沒有送出任何資料。現在：

- **欄位有名字了**：mockup 的 input 原本連 `name` 都沒有（只靠 label 文字辨識），
  已在 `mockup/contact.html`／`get-a-quote.html` 補上，再由 `build-pages.mjs` 同步。
- **報價表單真的能附檔**：設計稿的 `.fupload` 一直寫著「dieline、artwork… 最多 5 個」，
  底下卻沒有 `<input type="file">`。已補上（客戶 2026-09-08 確認），
  否則後台的附件下載永遠沒有東西可下載。
- **三個下拉送代號不送 Id**：`boxes`／`food-beverage`／`fsc` 這種 `db/seed` 的穩定代號，
  由 API 換算成 Id。公開表單不該知道資料庫的 Id。
- **reCAPTCHA v3**：`grecaptcha.execute` 取 token 後一併送出，action 為 `quote`／`contact`。
- 送出失敗的訊息依 API 錯誤碼中英對照顯示；節點是失敗時才在 client 端插入的，
  **`verify:markup` 仍然 44 頁全過**。

**真瀏覽器實測 5 項全過**（headless Chrome + 本機 API + DB）：兩支表單都確實
`POST` 出去並顯示成功卡；報價單的代號正確換成 Id（`boxes`→1、`food-beverage`→31、
`fsc`→41）、`SourceLang` 為 `zh`、附件 `browser-dieline.pdf` 存進 Blob 與資料表。

### ⬜ 未做

- 舊站那 170 條目前是導回首頁，**不是一對一 301**——擋在內容遷移。Google 會判成
  soft 404、權重傳不過去（客戶知情的取捨，2026-09-07）。內容搬進 CMS 後把落點補進
  `legacy-redirects.ts` 的 `POSTS` 即可，優先處理 47 篇 Dr.Print 電子報
- `/printing-solutions` 的 explorer 互動元件仍是寫死的四個方案（它不是卡片列表，
  是有 `data-set` 切換行為的自訂元件；四筆方案的代號固定，之後要接再說）

---

## 三、後台介面（24 單元）

`apps/admin`，React + Vite 純 SPA，掛在 `/admin/`。

### ✅ 已完成

- **23 個單元 + 儀表板**，依 [`docs/09`](docs/09-cms-admin.md) 實作（19 會員／20 訂單已移出範圍）
- **驗收閘**：`pnpm --filter admin check:units` →
  「每個上傳欄位都有 §3 提示、每個圖片欄位都有中英 Alt、權限矩陣 173 列」
- **權限矩陣**與 [`db/seed/110_role_permission.sql`](db/README.md) 一對一（173 列），數字對不上時 dev 模式 console 直接報錯
- **角色切換登入**（SuperAdmin／Editor／Viewer）用來驗權限矩陣

### ✅ 已接上 API（2026-09-04）

資料存取層改成兩套實作、同一組簽章，由 `VITE_API_BASE` 決定用哪一套：

| | 沒設（現況部署） | 設了 |
|---|---|---|
| 實作 | `client.mock.ts`（localStorage） | `client.api.ts`（打 `/api/v1/admin/*`） |
| 登入 | 選角色即進入 | 帳號 + 密碼（帳號不限定 email 格式），首登強制改密碼 |
| 權限 | 查本地 173 列矩陣 | 由 JWT 的 `permissions` claim 決定 |
| 圖片 | 本機素材 | 上傳 Blob，經 `/files/media/*` 代理取回 |

保留 mock 是因為後台已部署在 SWA 的 `/admin/` 供客戶操作，而 API 資源還沒開——
硬切會讓那個站當場壞掉。CI 已接上 `vars.API_BASE`，資源開好設定它即可切換。

**整合測試 21 項對真後端全數通過**：欄位改名雙向、內文只在單筆端點、
存檔、新增、缺語系上架被擋（409）、型別不符的分類被擋（409）、軟刪、
分類引用數、設定的單語／多語判斷。

⚠ 那 21 項**沒有涵蓋報價詳細頁**——2026-09-08 才發現 `GET /admin/quote/{id}` 回的是
`{ quote, attachments }` 巢狀物件，而 `client.api.ts` 當成平的一列在讀，正式站的報價詳細頁
其實組不出資料（`row.id` 為 `"undefined"`、欄位全空、附件陣列丟給 React 會直接炸）。已修。

### ✅ 缺口已清（2026-09-08）

| 原缺口 | 處置 |
|---|---|
| 3 個欄位存不進去 | **分別處理**：`contact.assignee` 補上 `ContactMessage.AssigneeId`（schema 真的漏了，`QuoteRequest` 早就有）；`vlog.thumbAlt` 與 `ogImageAlt` **從 UI 移除**——前者的縮圖在前台是 `alt=""` 的裝飾性圖片、緊鄰影片標題，補 Alt 會讓螢幕閱讀器把標題唸兩遍，後者是 meta 標籤、頁面上沒有那張圖。docs/09 §3「每個圖片欄位必附 Alt」的通則同步收斂，三個例外在欄位宣告處以 `altExempt` 寫明理由 |
| 清單搜尋 | **後端補上 `keyword` 參數**（04 §3.4），比對主表與 i18n 側表所有有長度上限的字串欄，`nvarchar(max)` 內文不進來。在 SQL 層過濾，跨頁也準；`%`／`_` 視為字面值。內容單元走 i18n 子查詢（`WHERE Id IN (SELECT …)`），不把側表拉回記憶體 |
| 匯出 CSV 沒有入口 | 報價清單補上「⬇ 匯出 CSV」鍵（`quote.export`，僅超管）。**順帶修好 BOM**：原本寫 `new UTF8Encoding(true).GetBytes(...)`，但那個旗標只影響 `GetPreamble()`，`GetBytes()` 從來不含 BOM——等於註解說要 BOM、實際一個都沒寫，Excel 開中文會亂碼。報價與轉址兩支匯出都修了 |

**實測 11 項全過**（本機 API + DB）：承辦人存得進去、i18n 側表搜得到、pageSize=1 時
總數與 pageSize=50 一致（證明在 SQL 層過濾）、扁平表／未分頁清單都搜得到、
查無資料回 0、搜 `%` 不會全部命中、CSV 帶 BOM。

### 🟡 有缺口

| 項目 | 現況 |
|---|---|
| 可拖曳單元的搜尋 | 走 `listAll`（`pageSize=100`）取整份再在前端過濾，資料完整所以結果是準的；但單元超過 100 筆時 `listAll` 會靜默截斷，拖曳排序也會一起失準 |

---

## 四、資料模型（45 張表）

### ✅ 已完成

- [`docs/08-database.md`](docs/08-database.md)：45 張表的 DDL、多語策略、索引、種子、遷移策略
- [`db/`](db/README.md) 參考實作：`migrations/`（0001–0004）、`seed/`（100–150 共 6 支）、`verify/`、`tools/run-local.sh`
- 本機一鍵建置：`cp db/.env.local.example db/.env.local && db/tools/run-local.sh`

- **EF Core Migration（schema 權威來源）已建立**（2026-09-04）：
  44 個 Entity + Configuration、`Api/Data/Migrations/` 五支 migration
  （`InitialSchema` 建立 schema 與種子；2026-09-06 的 `RemoveMemberAndOrder`／`AdminUsernameLogin`／
  `DropAuditLog`；2026-09-08 的 `DropAttachmentScanStatus` 移除附件掃描欄位）。
  `db/` 自此為參考實作與交付腳本。
  - 種子由 `Api/Data/Seed/SeedData.cs` 的 `HasData` 寫入，Id 硬編、跨環境一致：
    角色 3／權限 167／分類 44(+88)／設定 15／固定頁 29(+58)／方案 4(+8)
  - 驗收閘 [`db/verify/verify-ef.sql`](db/README.md)：結構 11 項 + 種子 16 項，本機**全數 PASS**
  - 與 `db/migrations/` 建出來的庫逐欄逐約束比對，差異只有 `SchemaVersion` ↔
    `__EFMigrationsHistory` 與四個 DEFAULT 約束的名稱縮寫（以 EF 為準）
  - ⚠ **那個「名稱縮寫」差異不是無害的**：2026-09-06 移除會員與訂單時，
    `DROP CONSTRAINT DF_SupplierDownload_RequireLogin` 在正式庫找不到該名稱
    （SQL 3728），migration 整支回滾、worker 起不來。教訓寫在
    [`docs/10 §11.1`](docs/10-backend-design.md)：migration 不得依賴 DEFAULT 約束的名稱

### ✅ 網站設定的值已匯入（2026-09-10）

`SiteSetting` 那 15 個 key 從建庫以來一直是 NULL——種子（`HasData`／`db/seed/130`）
只建 key，值「留給客戶在後台填」。同一時間**後台 demo 上的設定卻是滿的**：那份值是手寫在
`apps/admin/src/api/seed.manual.ts` 的，還編了一組傳真號碼（`+886-6-000-0001`）、一個
專案裡沒有出處的 `sales@` 收件者、和一段省略號的地圖嵌入碼。客戶照著 demo 驗收公司資訊，
正式站一個字都不會出現，而兩邊都不對、方向還相反。

值改成產生的，來源是 mockup 與前台的中文字典：

```
mockup/*.html + apps/web/src/lib/zh.ts
  → apps/admin/src/api/settings.generated.ts   （pnpm --filter admin seed，後台 demo 讀這份）
  → db/content/220_site_setting.sql            （node tools/build-settings-sql.mjs）
```

本機庫已匯入 10 個 key（公司名稱／地址／營業時間／電話／Email／地圖嵌入碼、首頁形象圖帶
與 Alt、兩個表單通知收件者），`verify-ef.sql` 全數 PASS。抽不到值時產生器直接丟例外——
空值在後台長得像「客戶還沒填」，會把「mockup 版面改了」偽裝成正常狀態。

⚠ **Azure 的 `NTI` 庫還沒跑這支**，跟 111 筆內容匯入是同一類的一次性腳本。

順帶修掉一個「填了也沒用」：報價通知信的收件者原本寫死在 `FormHandler.cs`
（`quote@nti-printing.com`，專案裡沒有出處），後台的「報價通知收件者」怎麼填都不會被讀到，
而且畫面上不會有任何異狀。現在兩種表單各讀各的 key，讀不到才退回聯絡頁公布的信箱。

### ⬜ 未做

- 本機 `NTI` 庫若仍是 `db/` 腳本建的版本，要切成 EF 版需先砍庫重建
  （`db/local/900_drop_database.sql` → `dotnet ef database update`）
- `db/migrations/0002` 仍帶著 `QuoteAttachment.ScanStatus` 與 `CK_QuoteAtt_Scan`——
  EF 已於 2026-09-08 移除。一次性腳本不回頭改，這是 `db/` 參考路徑與權威 schema 的已知漂移

> Azure SQL（`nti-sql-prod`／資料庫 `NTI`，Basic）**已於 2026-09-04 開設**並跑過
> migration 與 111 筆內容匯入，見 §六。

---

## 五、API（骨架完成，業務端點未開工）

`Api/`（namespace `Nti.Api`）已建立，施工標準見 [`docs/10-backend-design.md`](docs/10-backend-design.md)，
契約見 [`docs/04-api.md`](docs/04-api.md)。專案說明：[`Api/README.md`](Api/README.md)。

### ✅ 骨架（2026-09-04）

- **執行模型**：Functions v4 isolated + ASP.NET Core Integration（`ConfigureFunctionsWebApplication`），
  `routePrefix = api/v1`，單一 `RouterFunction` catch-all
- **統一信封** `ApiResponse<T>`（含 `code`）＋ **錯誤碼 18 個**（`ErrorCodes`）＋ `PagedResult<T>`
  ＋ `Paging`（`pageSize` 強制 `Clamp(1,100)`）
- **`ExceptionMiddleware`**：`AppException` → 對應 status + code；`ReadFormAsync` 的 Content-Type
  例外單獨接住；其餘一律 500 `INTERNAL`，堆疊不外洩
- **JWT 單一 audience**（`nti-admin`）——前台全站匿名，沒有會員系統
- **集中式 `AppRouter`**（三個 partial）＋ **授權預設拒絕**：未登記於權限表的 `/admin/*` 直接 403
- **`Common/` 常數**：權限碼 79 個（＝ `db/seed/110` 的 SuperAdmin 授權範圍）、CategoryType 9、
  PageKey 29、角色 3、報價／聯絡狀態、`Clock`（Asia/Taipei）、`LangResolver`
- **`AppDbContext`**：稽核五欄統一填寫、`Remove()` 自動改寫為軟刪
- **`GET /health`** 本機實測通過（`func start` + `dotnet build` 0 warning／0 error）

### ✅ 資料層（2026-09-04）

44 張表的 Entity、Configuration 與 Migration，詳見 §四。三個踩到的坑已寫成程式碼註解：

| 坑 | 後果 | 處置 |
|---|---|---|
| `Clock.Now`（台北）vs DDL 的 `SYSUTCDATETIME()`（UTC） | 同一欄兩種時區，上下架時間窗差 8 小時 | 持久化一律 `Clock.UtcNow`；docs/10 §9.1 已更正 |
| 預設值為 `true` 的 bool 欄位存不進 `false` | 「暫不上架」被靜默上架、預留的 `green-csr` 從 noindex 變成可索引 | 掃全模型設 `ValueGenerated.Never` |
| EF 自動幫每條外鍵建索引 | Basic 5 DTU 多出一堆沒用的索引 | 移除 `ForeignKeyIndexConvention`，只留明列的 17 條 |

本機實測（port 7072）：

| 情境 | 結果 |
|---|---|
| `GET /api/v1/health` | 200，信封正確、camelCase、時間為台北時區 |
| 無憑證打 `/admin/*` | 401 `AUTH_TOKEN_INVALID` |
| 後台 token 打未登記的 `/admin/news` | 403 `FORBIDDEN`（預設拒絕生效） |
| 不存在的路由 | 404 `NOT_FOUND` |

### ✅ 3.1 前台內容端點（2026-09-04）

20 支端點全部實作並實機打過（`func start` + curl），皆回 200 且信封正確：

`/content/home`（首頁五組資料一次給）、`/solutions`、`/solutions/{slug}`、`/projects`、
`/facility?group=`、`/certifications`、`/clients`、`/categories?type=`、`/news`、`/news/{slug}`、
`/green-vlog`、`/faq`、`/industry-trends`、`/careers`、`/supplier/notices`、`/supplier/specs`、
`/supplier/downloads`、`POST /supplier/downloads/{id}/hit`、`/pages/{pageKey}`、`/site-settings`

實測驗到的行為：

| 驗證項 | 結果 |
|---|---|
| 缺語系不 fallback | 只有英文的消息不出現在 `/zh` 清單，詳細頁 404 |
| 上下架時間窗 | `PublishAt` 在未來的消息不出現，直接打 slug 也 404 |
| 語系解析 | `?lang=` 優先，其次 `Accept-Language`（`zh-Hant-TW` 可解），皆無則 `zh` |
| hreflang | 由同一 Id 的兩筆 i18n 推導，回傳 `{en, zh}` slug 對照 |
| 分頁雙模式 | 帶 `page`／`pageSize` 回 `PagedResult`，不帶回平面陣列 |
| 值域驗證 | `?type=Bogus` 回 400 `VALIDATION_FORMAT`（不是靜默的空陣列） |
| 快取標頭 | **一律 `no-store`**（2026-09-11 起；前台也改成不快取，後台存檔後重整就是新的）。例外：`/files/media/*` 一年 `immutable` |
| 內部設定不外洩 | `/site-settings` 濾掉 `Mail` 群組（15 → 12 筆） |

本機假內容 fixture：`db/local/920_dev_content.sql`（各單元一筆 + 兩個邊界案例）。

### ✅ 3.2 表單／3.3 後台認證／3.4 後台（2026-09-04）

| 群組 | 端點數 | 狀態 |
|---|---|---|
| 3.1 前台內容（公開唯讀） | 20 | ✅ |
| 3.2 表單（公開寫入） | 2 | ✅ 含 reCAPTCHA v3、rate limit、附件上傳與 magic bytes 驗證 |
| 3.4 後台管理（RBAC） | 22 單元 + 動作端點 | ✅ 含上傳、匯出入、稽核 |
| 3.3 後台認證（契約原本沒有） | 2 | ✅ `/auth/admin/login`、`/auth/admin/change-password` |

支援服務：`PasswordHasher`（BCrypt）、`BlobStorageService`、`EmailService`（+EmailLog）、
`RecaptchaService`、`RateLimitService`、`AuditService`、`QuoteNumberGenerator`、
`SuperAdminBootstrapper`（第一位超管由部署流程建立）。

實測結果（`func start` + Azurite，51 項自動化斷言 + 逐項手驗）：

| 驗證項 | 結果 |
|---|---|
| 權限矩陣 | SuperAdmin 79／Editor 67／Viewer 21 逐項驗過：Viewer 可讀不可寫、Editor 沒有 `quote.export`／`admin.*`／`audit.*` |
| 預設拒絕 | 未登記的 `/admin/*` 回 403（不是靜默放行） |
| 上架前兩語系檢查 | 只有中文就上架回 409 `CONFLICT_STATE`，補上英文後成功 |
| 帳號列舉防護 | 帳號不存在與密碼錯誤回同一個 `AUTH_INVALID_CREDENTIALS`；忘記密碼一律回成功 |
| 首登強制改密碼 | 改完 `mustChangePassword=false`，舊密碼失效 |
| magic bytes | 副檔名改成 `.png` 的文字檔被擋（400 `UPLOAD_TYPE`） |
| 附件授權 | `ScanStatus=Pending` 拒絕下載（403），改 `Clean` 後下載且內容位元一致 |
| rate limit | 公開表單第 10 次起回 429 `RATE_LIMITED` |
| 寄信失敗不影響提交 | SMTP 未設定 → EmailLog 記 `Failed`，但表單仍回 200 |

### ✅ Timer Function（2026-09-04）

兩支都實測跑過（把 cron 調成每 10 秒觀察行為），皆遵守「`IsPastDue` 時不 return」與冪等閘：
（`RetentionCleanupFunction` 已隨操作紀錄一起移除，2026-09-06。）

| Function | 工作 | 實測 |
|---|---|---|
| `PublishScheduleFunction` | `UnpublishAt` 到期的內容改為下架 | 過期那筆被下架，第二輪不重複動作 |
| `OrphanMediaFunction` | 孤兒檔清除 | 掃描含富文本 `<img src>`；7 天內的新檔不視為孤兒 |

> ⚠ `OrphanMedia` **預設只報告不刪除**，要真的刪必須設 `OrphanMediaDeleteEnabled=true`。
> 判斷「哪些算孤兒」依賴那份欄位清單是否完整（`MediaReferenceScanner`）——新增 `*Path`
> 欄位卻忘了補進去，就會把正在用的圖當成孤兒。建議先看幾輪報告再打開。
>
> 它是**安全網不是主要機制**（2026-09-10）：編輯者移除或換掉的檔案由 `MediaCleaner`
> 在存檔成功後當場刪掉，刪前重掃一次引用。不然按了「移除」的檔案仍取得自
> `/files/media/{path}`，最久要等到寬限期過後的那次掃描——而排程預設還關著。
> 實測十種情境（換圖／刪整筆／同一張圖被兩筆引用／中英內文各自移除／OG 圖清空）皆如預期。
>
> `EmailLog` 的保留期仍未定義（`db/README` 缺口 #3），刻意不動它。

### ✅ OpenAPI 與 CI（2026-09-04）

- [`Api/openapi.yaml`](Api/README.md)：52 個路徑、65 個 operation，手寫
  （catch-all 路由讓自動產生器無從內省，docs/10 §13 的待決項已定案）
- [`tools/check-openapi.mjs`](tools/check-openapi.mjs)：漂移檢查。靜態比對路徑 segment
  是否存在於 `AppRouter`，`--live` 另外實打全部 47 個 GET 端點。**目前全數通過**
- [`.github/workflows/api.yml`](.github/workflows/api.yml)：觸發於 `Api/**`，OIDC 登入
  （Flex Consumption 不支援 publish profile），含 health 冒煙測試與
  「產物不得含 `local.settings.json`」的斷言

### ⬜ 其他未做

- **中文文案待客戶校閱**：CMS 內容已用 mockup 的實際內容填入（見 §十）
- **refresh token rotation**（docs/10 §7.3）：schema 無對應資料表，端點清單也未列
  `/auth/refresh`。目前只發 access token（後台 60 分鐘）
- ~~附件病毒掃描~~ → **本期不做**（2026-09-08 決策）：接掃描服務是每月固定成本
  （Defender for Storage ≈ US$10／storage account），與案子規模不成比例。
  閘已拆除、`ScanStatus` 欄位由 migration `DropAttachmentScanStatus` 移除，
  下載改為「限超管 + 一律 octet-stream/nosniff + 後台明示未掃描」

---

## 六、部署與維運 ✅

### 正式環境

| 資源 | 值 | 起用 |
|---|---|---|
| Static Web App | `stapp-nti-prod`（RG `NTIUS`／westus2／**Free**）<br>`gray-river-0a6ae341e.5.azurestaticapps.net` | 09-02 |
| Blob Storage | `stntiprod`／容器 `assets`（公開讀取）＋ `media`、`quote-attachments`（private） | 09-02 |
| **Function App** | `func-nti-prod`（**Flex Consumption FC1**）<br>`https://func-nti-prod.azurewebsites.net/api/v1` | **09-04** |
| **Azure SQL** | `nti-sql-prod`／資料庫 `NTI`（**Basic**，定序 `Latin1_General_100_CI_AS_SC`） | **09-04** |
| **App Insights** | `ai-nti-prod` | **09-04** |
| CI | `web.yml`（前端）＋ `api.yml`（後端，OIDC 登入），push `main` 觸發 | 09-04 |
| 月費 | 約 **US$5–8**（SQL Basic 約 $5，Flex Consumption 依用量） | |

**內容已上線**：111 筆 mockup 內容（中英雙語）已匯入 Azure SQL，
`vars.API_BASE` 已設，公開站與後台都改吃 CMS。

公開站與後台**在同一份產物裡**（`/` 與 `/admin/`），只需一個 SWA。

### 日常流程

```bash
git push Remote_NAS       # 完整版（含 reference/），不會部署
tools/sync-public.sh      # 產生去掉 reference/ 的 public 分支
git push Remote_GitHub    # ← 這一步才觸發部署
```

### 已驗證

- 前台 44 頁、後台全路由（含與前台撞名的 `/admin/news`）線上皆 200
- `_next/static` 的 CSS 與 chunk 線上 200（standalone 最典型的失敗是「部署成功但全站沒樣式」）
- 圖片指向 Blob 且載得到，頁面上**零**殘留的本機 `/assets/` 引用
- 移走 `public/assets` 後帶 base 建置仍成功——CI 不再依賴未進版控的 `mockup/`

### 踩過的坑（都已寫成程式碼註解，彙整於 [`docs/07`](docs/07-deployment.md) §7.1）

1. `[locale]` 動態段會吃掉 `/admin/*`，SPA fallback 只能寫在 middleware
2. SWA 對 Next.js hybrid 站**忽略** `staticwebapp.config.json` 的路由設定
3. middleware matcher 必須排除 `.swa`，否則 SWA 判定部署失敗且訊息不指向此處
4. `outputFileTracingRoot` 不可釘在 app 上，否則產物只剩斷掉的符號連結
5. CI 必須 `NPM_CONFIG_NODE_LINKER=hoisted`，SWA 打包器不跟隨符號連結

### ⬜ 未做

- 正式網域 `www.nti-printing.com` 綁定（custom domain + DNS，卡客戶端）
- **SMTP 待實寄驗證**：2026-11-27 已在 `func-nti-prod` 補齊 `Smtp__User`／`Password`／`From`
  （寄件人名稱寫在 `Smtp__From`，格式 `名稱 <地址>`；程式沒有獨立的 FromName 設定）。
  還沒實際寄一封確認：送一次表單 → 後台 EmailLog 應為成功；先前 `Failed` 的可在後台重寄。
  寄件網域的 SPF／DKIM／DMARC 需客戶在 DNS 設定，否則容易進垃圾信
- 🔴 **後台登入被 reCAPTCHA 擋住（2026-09-09 修）**：後端的 `/auth/admin/login` 在
  2026-09-08 隨 v3 一起加了機器人檢查，但**後台 SPA 從來沒送過 token**——
  `apps/admin/` 裡當時一行 reCAPTCHA 程式碼都沒有。Function App 一設
  `Recaptcha__SecretKey`，登入就必然回 `BOT_CHECK_FAILED`，畫面顯示
  「機器人驗證未通過，請重新整理後再試」，**沒有人登得進後台**。
  已補 `apps/admin/src/lib/recaptcha.ts`（與公開站的 `PageForm.tsx` 同一套做法）、
  登入時帶 token，並在 CI 的 admin build 補上 `VITE_RECAPTCHA_SITE_KEY`
  （少了它前端一樣拿不到 token）。**要重新部署一次才會生效。**
  - ⚠ **這個檢查讓後台登入相依於 Google 可連線**：`RecaptchaService` 是 fail closed，
    script 被廣告阻擋器或公司防火牆擋掉時，客戶會被鎖在自己的 CMS 外面而沒有救援途徑。
    帳號鎖定已於同日移除（見下一條），所以 reCAPTCHA 現在是登入端點**唯一**的
    暴力破解防護，不宜再拿掉。真的被 script 擋住時的救援途徑：暫時把 Function App 的
    `Recaptcha__SecretKey` 清成 `REPLACE_WITH_RECAPTCHA_SECRET`，驗證會整個略過。

- 🔴 **踩到的坑：正式庫的預設值約束是自動命名的**（2026-09-09）。
  `DropAdminLockout` 第一版讓 EF 產出
  `ALTER TABLE [AdminUser] DROP CONSTRAINT [DF_AdminUser_FailedLoginCount]`，
  但**正式庫裡那個約束叫 `DF__AdminUser__Faile__70DDC3D8`**——早期建庫沒有把
  `DefaultConstraintName` 帶進去。實測 107 個預設值約束裡 **103 個是自動命名的**，
  只有 4 個（新加的 Tag 那批）符合 `DF_<表>_<欄>` 慣例。
  - 後果比想像嚴重：`Program.cs` 在啟動時跑 `MigrateAsync()`，**migration 一失敗
    整個 Function App 就起不來**。health 連續回 404／502，而且
    **App Insights 一筆紀錄都沒有**——程序還沒走到能送遙測的地方就死了，
    Flex Consumption 又不留容器日誌。查不到錯誤時要直接連 DB 看
    `__EFMigrationsHistory` 停在哪一支。
  - 修法：拿掉 `DropColumn` 上的 `.Annotation("Relational:DefaultConstraintName", …)`，
    EF 就會改用「先查 `sys.default_constraints` 拿實際名稱再卸」的寫法。
  - ⚠ **這是全域性的**：往後任何 `DropColumn`／改欄位型別只要碰到有預設值的欄位，
    都會踩同一個雷。產生 migration 之後**務必先跑
    `dotnet ef migrations script <前一支> <這一支>` 看實際 SQL**，
    出現寫死的 `DROP CONSTRAINT [DF_…]` 就要照上面處理。

- ✅ **移除後台登入的帳號鎖定**（2026-09-09，客戶決定）：原本「連續 5 次失敗鎖 15 分鐘」
  已拿掉，`AdminUser.FailedLoginCount`／`LockoutEndAt` 兩個死欄位一併移除
  （EF Migration `DropAdminLockout`、`db/migrations/0008`）。
  理由是那種鎖定會變成對帳號本身的阻斷服務——只要持續用錯誤密碼打某個帳號，
  就能讓真正的管理員登不進來，而攻擊者不必知道任何密碼。
  暴力破解改由登入端點的 reCAPTCHA v3 擋。
  - ✅ （2026-11-27 已補，見〈弱點掃描〉）~~**登入端點目前沒有 IP rate limit**~~：[docs/10 §9.6](docs/10-backend-design.md) 設計了
    「登入 5 次／15 分鐘」，但只有兩支公開表單實作了（`FormHandler` 用 `IRateLimitService`），
    登入這支從來沒接。鎖定拿掉之後，reCAPTCHA 就是這支端點唯一的暴力破解防護。
    **要不要補上 IP rate limit 需要你決定**——它沒有「鎖住特定帳號」的問題（鍵是 IP 不是帳號），
    但同一個 NAT 後面的整間辦公室會共用配額，本質上是把阻斷服務的對象從帳號換成 IP。
- ✅ **reCAPTCHA v3 已完整設定並生效**（2026-09-08）：site key 走 `vars.RECAPTCHA_SITE_KEY`
  進前端 bundle，secret 已設進 Function App。實測不帶 token 的請求回 400 `BOT_CHECK_FAILED`
  且不寫入資料，確認驗證真的在跑。
  - ⚠ **最後一哩沒辦法用自動化驗證**：自動化瀏覽器送出時 Google 一律回 `browser-error`
    （這正是 v3 該做的事）。網域與金鑰本身沒問題——瀏覽器端取得了正常的 token、
    console 沒有 domain 錯誤。**需要一次真人手動送出才能確認真實訪客不會被擋。**
  - ⚠ **目前是 fail closed**：驗證沒過就退件。分數門檻 `Recaptcha__MinScore` 預設 0.5，
    用 VPN、隱私瀏覽器或公司 NAT 的真人可能被誤擋，而**被擋掉的詢價是直接消失的**。
    待評估：改成「驗證沒過仍收下，但標記為 `Spam` 狀態」——`ContactMessage`／`QuoteRequest`
    本來就有這個狀態，後台看得到、可以救回來，比讓客戶的生意消失好
- mockup 預覽站（Cloudflare Pages `nti-mockup`）**設計定案後下線**

### 🛡 弱點掃描（2026-11-27）

範圍：npm／NuGet 相依套件、API（認證授權、注入、上傳、表單、外送呼叫）、前台與後台（XSS、轉址、標頭）。

**已修**
- 🔴 `next` 15.5.4 → **15.5.29**：原版本帶 4 個 critical（含 RSC flight protocol 未驗證 RCE），共 38 筆通報。
  React 同步升到 19.1.10、vite 升到 6.4.4，`pnpm-workspace.yaml` 以 override 把 postcss／source-map-js 拉到修補版。
  NuGet 無已知弱點。
- 🔴 **富文本儲存型 XSS**：清洗原本只跑在後台瀏覽器，直接打 API 就能存入 `<img onerror>`，前台原樣輸出；
  前台與 `/admin/` 同源、token 在 localStorage → 低權限編輯者可偷超管 token。
  現在 `AppDbContext.SaveChangesAsync` 對所有 `*Html` 欄位套 `RichTextSanitizer`（HtmlSanitizer，白名單與編輯器一致，正常內容逐字不變）。
  ⚠ 既有資料未回頭清洗（來源是種子 SQL 與已過前端清洗的後台存檔）。
- 🔴 **媒體上傳 Content-Type 由上傳端決定**：改成依副檔名查表；`/files/media/*` 一律依副檔名回型別、加 `nosniff` 與 CSP sandbox，文件類改為下載。舊 Blob 不必修。
- 🟠 **公開表單 email 可塞多組位址**（確認信變成以 NTI 名義寄給任意人）：改為只收單一、不帶顯示名稱的位址；姓名／公司收成單行（換行會讓通知信寄不出去）。
- 🟠 **圖片解壓炸彈**：解碼前檢查像素，上限 50MP。
- 🟠 **CSV 匯出公式注入**：報價與轉址匯出共用 `CsvCell.Escape`，`= + - @` 開頭補 `'`。
- 🟠 **登入時間差可列舉帳號**：帳號不存在時也跑一次 BCrypt。
- 🟠 **reCAPTCHA 沒設 secret 時放行** → 非本機（`AZURE_FUNCTIONS_ENVIRONMENT≠Development`）改為退件。
- 🟠 **前台沒有任何安全標頭** → 加 `X-Frame-Options`／`frame-ancestors`、`nosniff`、HSTS、`Referrer-Policy`、`Permissions-Policy`，關掉 `X-Powered-By`。
- 🟡 CMS 連結（認證／客戶 logo、頁尾社群）擋 `javascript:` 等協定（`lib/safe-href.ts`，`A` 元件一併套用）。
- 🟡 帳號管理：降權或停用也要保留至少一位可用超管；不能改自己的角色。
- 🐞 順帶修：升級 Next 後 `/admin/` 會無限轉址（Next 的去斜線 308 與 middleware 的補斜線互相打架），`/admin` 改為直接 rewrite。

**第二輪（同日，「應該怎麼修就怎麼修」）**
- ✅ **token 可撤銷**：JWT 帶 `tv`，每個後台請求比對 `AdminUser.TokenVersion`（`AdminTokenGuard`）。
  改密碼、被重設密碼、換角色、停用時 +1，舊 token 當場 401；改密碼本人拿回傳的新 token 繼續用。
  EF Migration `AdminTokenVersionLoginFailure`／`db/migrations/0031`，API 啟動時自動套用。
  ⚠ **部署後所有人要重新登入一次**（舊 token 沒有版本號）。
- ✅ **登入頻率限制**（原本「需要你決定」那條）：同一 IP 15 分鐘失敗 10 次即 429，只算失敗、不鎖帳號；
  改密碼「目前密碼」錯 5 次／15 分鐘即 429。紀錄在新表 `AdminLoginFailure`，一天前的自動清掉。
- ✅ **後台 token 改存 sessionStorage**：前台頁面（另一個分頁）的腳本讀不到。開新分頁、關瀏覽器要重新登入。
  不改 HttpOnly cookie：API 與網站不同站，那會是第三方 cookie，Safari 已封鎖。
- ✅ **完整 CSP（nonce＋strict-dynamic）**：`src/middleware.ts` 逐請求產生 nonce，政策在 `lib/csp.ts`；
  後台為不需 nonce 的白名單版。實測 88 頁（中英）零違規、全數水合，YouTube／地圖／字型正常。
  為此頁面改為逐請求渲染（正式環境本來就是），並設 `htmlLimitedBots: /.*/` 讓 metadata 一律在 `<head>`。
  ⚠ 新增外部服務（嵌入、追蹤碼）要在 `lib/csp.ts` 補來源。
- ✅ **edit 權限不能經 PUT／POST 上架**：沒有 `{unit}.publish` 時忽略 `isPublished／publishAt／unpublishAt`，新增一律草稿。
- ✅ **轉址落點白名單**：只收站內路徑；外部網址須在 Function App 設定 `Redirect__AllowedExternalHosts`（逗號分隔）內。
  現有 227 條沒有外部落點。

**仍維持現狀**
- 密碼最短 6 碼（客戶 2026-09-06 決定）。
- sharp 0.35 未升：本站不走圖片優化，執行期碰不到。
- 「上架須兩語系齊備」只在 publish 端點檢查；有 publish 權限者經 PUT 上架不檢查（資料完整性，非安全問題）。

---

## 七、上線前 checklist

> ⚠️ **目前 `robots.txt` 是 `Disallow: /`**——SWA 網址公開可達而上線排在 2026-11，
> 中間被收錄會留下指向 `azurestaticapps.net` 的舊索引。

上線當天**兩個 variable 必須一起翻**（只翻前者的話 canonical 會把權重導到臨時網址）：

```bash
gh variable set ALLOW_INDEXING -R waiting0201/nti -b 1
gh variable set SITE_URL -R waiting0201/nti -b https://www.nti-printing.com
gh workflow run web.yml -R waiting0201/nti    # variable 是 build-time 內嵌，要重建才生效
```

翻完之後別忘了把 `https://www.nti-printing.com/sitemap.xml` 提交到 Google Search Console
（`robots.txt` 開放後才會帶出這條位址），並確認舊網域的 301 已經指過來。

其餘見 [`docs/07`](docs/07-deployment.md) §5 DoD。

---

## 八、擋住的事項

| 項目 | 擋在哪 | 影響 |
|---|---|---|
| **中文文案** | 客戶未提供正式文案 | 已用機器翻譯初稿填滿（111 筆內容，`/zh` 可以驗收了），但**上線前需客戶校閱**。公司中文名與董事長姓名沒有依據，刻意保留 `NTI`／「鄭董事長」 |
| 舊站內容遷移 | 待決策點見 `reference/現有網站盤點與內容遷移.md` | 80 篇文章與 100 個標籤還沒進 CMS，那 170 條舊網址只能先導回首頁（拿不回權重）；缺漏頁面內容同此。**建議向客戶要舊站 Search Console 存取權**，按點擊排序決定哪些文章必須遷移 |
| 公司傳真、Instagram／YouTube | 客戶未提供 | `SiteSetting` 的 `company.fax`、`social.instagram`、`social.youtube` 仍為 NULL——前台的規則是「填了才顯示」，所以 footer 目前只出現 Facebook 一個圖示。`company.map_embed` 是用**地址字串**查的 Google 地圖網址，客戶自己的商家嵌入碼給了再換 |
| 正式網域 | 客戶端 DNS | 上線 checklist 卡住 |

---

## 九、怎麼維護這份文件

- **每完成一項就改對應那格**，不要累積到最後補。
- 狀態改變時同步更新「一句話現況」與「最後更新」日期。
- 決策異動（不只是進度）要同時寫進對應 `docs/` 作業書的**變更紀錄**表——
  本檔只記狀態，不記決策理由。
- 踩到不會出現在錯誤訊息裡的坑時，**先寫成程式碼註解**，再在 §六摘要一行。

---

## 十、內容（2026-09-04）

`mockup/` 的頁面內容已匯入 CMS：[`db/content/200_mockup_content.sql`](db/content/README.md)，
由 [`tools/build-content-sql.mjs`](tools/build-content-sql.mjs) 產生，冪等、可重跑。

| 單元 | 筆數 | 單元 | 筆數 | 單元 | 筆數 |
|---|---|---|---|---|---|
| 首頁 Banner | 3 | 消息 | 12 | 設備 | 24 |
| 方案品項 | 15 | 影片 | 4 | 職缺 | 5 |
| 案例 | 6 | 常見問題 | 8 | 供應商公告 | 5 |
| 認證 | 14 | 產業趨勢 | 5 | 供應商規範 | 4 |
| 客戶 logo | 6 | | | | **合計 111** |

四筆固定方案的封面與文案一併補上並上架（種子原本刻意設為未上架）。

**逐頁實測**：中文站各頁確實顯示中文內容、英文站維持英文，
中英 slug 不同的消息詳細頁互打對方語系會 404（缺語系不 fallback）。
沒設 `NEXT_PUBLIC_API_BASE` 時 `verify:markup` 仍然 44 頁全過。

### ⚠ 中文是初稿

`tools/content-zh.mjs` 的繁中翻譯是機器產出的初稿，**不是客戶核可的文案**。
兩個沒有依據、刻意不編的專有名詞：**公司中文名**（保留 `NTI`）與
**董事長中文姓名**（用「鄭董事長」）。

### 產生器回報、需要人決定的兩件事

1. **3 篇消息的 SEO 標題超過 70 字元** —— 留空而不是截斷（截斷會把沒寫完的
   標題送進搜尋結果）。請在後台補一個夠短的。
2. **2 個 mockup 標籤對不到 `db/seed` 的分類** —— `Project:esg`／`Project:retail`
   是設計稿的示範標籤，已對到最接近的既有分類（其他／禮品）。
