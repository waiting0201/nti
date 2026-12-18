import { cache } from 'react'
import { unstable_rethrow } from 'next/navigation'

import type { Locale } from './i18n'
import { mediaUrl } from './media'

/**
 * 前台的 API 存取層。
 *
 * **沒設 `NEXT_PUBLIC_API_BASE` 就整層停用**，頁面各自渲染原本寫死的 mockup 內容。
 * 這不是暫時的權宜：客戶的內容與中文文案都還沒進 CMS，而公開站已經部署在
 * SWA 上；接了空的資料庫只會讓整站變空白。設了才會改吃 CMS。
 *
 * 這也讓 `verify:markup`（版面驗收閘）在預設建置下仍然成立——
 * 它比對的是 `</header>` 到 `<footer>` 之間的實際輸出，沒有 API 時那段完全沒變。
 */
export const apiBase = (process.env.NEXT_PUBLIC_API_BASE ?? '').replace(/\/$/, '')

export const hasApi = apiBase.length > 0

/**
 * **這一層完全不快取**（2026-09-11）。
 *
 * 原本是 `next: { revalidate: 300, tags: ['cms'] }` 的 ISR，加上後台存檔時打
 * `/api/revalidate` 立刻作廢那個 tag。決定拿掉是因為要的是「後台一存檔、前台重整就是新的」，
 * 而 tag 作廢做不到那個保證的最後一哩：ISR 快取是**每個執行個體各自持有**的，
 * SWA 一旦擴出第二個執行個體，通知只清得到接到請求的那一台，其餘仍等 300 秒——
 * 症狀是「有時候更新有時候沒有」，比穩定慢 5 分鐘還難查。
 *
 * 代價是每一個訪客的每一頁都會打一次 API、進一次 Azure SQL Basic。
 * 流量長起來之後要加快取的話，加在這裡（`next: { revalidate }`），
 * 並且要連同「多執行個體下怎麼作廢」一起解決，不是把舊的 webhook 接回來就好。
 */

type Envelope<T> = { success: boolean; code: string | null; data: T; message: string }

/**
 * 打一支端點。
 *
 * **失敗一律回 null，不拋例外**：API 掛掉時公開站應該退回寫死的內容繼續服務，
 * 而不是整頁 500。錯誤會記在伺服器日誌裡。
 *
 * `unstable_rethrow` 擋的是**誤判**：Next 用丟例外的方式表達控制流——
 * 「這頁用了 no-store，不能預先產生成靜態」的 `DynamicServerError`、
 * `notFound()`、`redirect()` 都會經過這個 catch。沒有它的話，build 期間每一支端點
 * 都會記一行 `[api] ... 取用失敗 DynamicServerError`，而那看起來完全像 API 掛了。
 *
 * （頁面的新鮮度不靠它：2026-09-11 兩種寫法都實測過，no-store 的頁面在
 * 執行期都是每個請求重新渲染。它修的是日誌，不是行為。）
 */
async function fetchApi<T>(path: string): Promise<T | null> {
  if (!hasApi) return null

  try {
    const res = await fetch(`${apiBase}${path}`, { cache: 'no-store' })
    if (!res.ok) {
      console.error(`[api] ${path} → HTTP ${res.status}`)
      return null
    }

    const envelope = (await res.json()) as Envelope<T>
    return envelope.success ? envelope.data : null
  } catch (error) {
    unstable_rethrow(error)
    console.error(`[api] ${path} 取用失敗`, error)
    return null
  }
}

const q = (locale: Locale, extra = '') => `?lang=${locale}${extra}`

// ── SEO（固定頁）──────────────────────────────────────────────────────────
export type Seo = {
  slug: string
  seoTitle: string | null
  seoDescription: string | null
  canonicalUrl: string | null
  ogTitle: string | null
  ogDescription: string | null
  ogImagePath: string | null
  hreflang: Record<string, string>
}

export type PageSeo = {
  pageKey: string
  isIndexable: boolean
  bodyHtml: string | null
  /** 頁面影片的 YouTube 影片 ID（後台單元 15，分語系）。關於我們中英都可能有值；工廠導覽只有中文 */
  youtubeId: string | null
  /** 頂部橫幅圖路徑（後台單元 15）。只有頂部有大圖的 20 頁會有值 */
  bannerImagePath: string | null
  /** 中段橫幅圖路徑（後台單元 15「中段橫幅 1～4」），依頁面由上而下；沒有中段圖的頁是空陣列 */
  midBannerImagePaths: (string | null)[]
  /** 該語系的相簿照片（後台單元 15「相簿照片」），依排序。目前只有工廠導覽的英文會有；空陣列 → 那一區不顯示 */
  galleryImages: { imagePath: string; imageAlt: string }[]
  seo: Seo
  /** 頁面文字覆寫（後台單元 15「頁面文字」）：英文原文 → 該語系的字。只有開放的頁面會有內容 */
  texts: Record<string, string>
}

/**
 * `cache()`：同一個請求裡 `generateMetadata`（SEO）與頁面本體（文字覆寫、內文）
 * 都要這一頁的資料，包起來只打一次 API。它只在單一請求內有效，不是跨請求的快取。
 */
export const getPage = cache((locale: Locale, pageKey: string) =>
  fetchApi<PageSeo>(`/pages/${pageKey}${q(locale)}`))

// ── 內容 ──────────────────────────────────────────────────────────────────
export type HomeContent = {
  banners: Banner[]
  solutions: SolutionCard[]
  certifications: Certification[]
  clients: ClientLogo[]
  featuredNews: NewsCard[]
}

export type Banner = {
  id: number
  imagePath: string
  imagePathMobile: string | null
  mediaType: string
  videoPath: string | null
  linkUrl: string | null
  openInNewTab: boolean
  imageAlt: string
  /** 疊在圖上的網頁文字（2026-12-09 起，Figma #2）；null＝不疊字 */
  title?: string | null
  caption?: string | null
}

export type SolutionCard = {
  id: number
  code: string
  coverImagePath: string
  name: string
  h1: string
  summary: string | null
  coverAlt: string
  slug: string
}

export type SolutionDetail = SolutionCard & {
  introHtml: string | null
  seo: Seo
  items: { id: number; imagePath: string; name: string; description: string | null; imageAlt: string }[]
}

export type NewsCard = {
  id: number
  categoryCode: string
  categoryName: string
  publishDate: string
  coverImagePath: string
  isFeaturedHome: boolean
  title: string
  summary: string | null
  coverAlt: string
  slug: string
}

/**
 * 消息標籤（後台單元 25）。`slug` 不分語系、`name` 分語系，
 * 所以 `/zh/news/tag/esg` 與 `/en/news/tag/esg` 是同一個 slug、不同的顯示名。
 */
export type Tag = {
  id: number
  slug: string
  name: string
  /** 只有標籤清單／單筆端點有值；消息詳細頁帶出來的標籤不算篇數 */
  newsCount: number
}

export type NewsDetail = Omit<NewsCard, 'isFeaturedHome'> & {
  bodyHtml: string
  tags: Tag[]
  seo: Seo
}

export type Project = {
  id: number
  categoryCode: string
  categoryName: string
  imagePath: string
  videoUrl: string | null
  statValue: string | null
  title: string
  summary: string | null
  statLabel: string | null
  imageAlt: string
}

export type Vlog = {
  id: number
  categoryName: string
  youtubeId: string
  thumbOverridePath: string | null
  isMainFeature: boolean
  title: string
  description: string | null
}

export type Faq = {
  id: number
  categoryId: number | null
  categoryCode: string | null
  categoryName: string | null
  question: string
  answerHtml: string
}

/** 產業趨勢清單的一張卡（2026-11-16 起清單不含內文，內文在詳細頁） */
export type Trend = {
  id: number
  title: string
  summary: string | null
  slug: string
  /** 清單卡片封面（2026-12-09 起）；API 已用社群分享圖補位，兩者皆空為 null */
  coverImagePath?: string | null
}

/** `/printing-trends/{slug}` 詳細頁 */
export type TrendDetail = { id: number; title: string; summary: string | null; bodyHtml: string; seo: Seo }

export type Certification = {
  id: number
  categoryCode: string | null
  categoryName: string | null
  /** 認證頁的區塊（2026-11-11 起）；null＝沿用 category（首頁 Proof 分組） */
  pageCategoryCode?: string | null
  pageCategoryName?: string | null
  logoPath: string
  linkUrl: string | null
  showOnHome: boolean
  /** 列在認證頁「管理系統與環境認證」清單（2026-10-22 起） */
  showInDetailList: boolean
  name: string
  /** 首頁 Proof 牆用的簡稱（2026-10-21 起）；空的用 name */
  shortName: string | null
  description: string | null
  logoAlt: string
  /** 證號與日期（2026-09-24 起）；都可空，DATE 欄位回 `YYYY-MM-DD` */
  certificateNo: string | null
  certifiedDate: string | null
  lastAuditDate: string | null
}

/**
 * 認證頁的文字清單（單元 08b）。區塊＝認證分類（與首頁 Proof 分組共用，2026-11-09 起）：後端已依
 * 區塊排序→項目排序排好，sectionTitle 是區塊在該語系的名稱（＝前台大標）；
 * 停用或刪除的區塊，底下的項目不會回傳。
 */
export type CertificationListItem = {
  id: number
  categoryId: number
  sectionCode: string
  sectionTitle: string
  title: string
  description: string | null
  /** 獲獎記錄依年份分組（2026-12-09 起，Figma #22–23）；其他區塊不使用 */
  year?: number | null
  linkUrl?: string | null
}

/** 碳效率頁的績效表（單元 08 附屬清單，2026-11-05 起）：指標／期間／結果都是該語系的字 */
export type PerformanceMetric = { id: number; indicator: string; period: string; result: string }

/** ESG 頁的「南台彩藝永續目標」表（單元 08 附屬清單，2026-11-05 起）：目標／時程都是該語系的字 */
export type SustainabilityGoal = { id: number; goal: string; timeline: string }

export type ClientLogo = { id: number; name: string; logoPath: string; linkUrl: string | null }

export type FacilityItem = {
  id: number
  categoryCode: string
  categoryName: string
  imagePath: string
  name: string
  description: string | null
  imageAlt: string
}

export type Job = { id: number; title: string; location: string | null; descriptionHtml: string }

export type SupplierNotice = {
  id: number
  categoryName: string
  noticeDate: string
  attachmentPath: string | null
  title: string
  bodyHtml: string | null
}

export type SupplierSpec = { id: number; title: string; description: string }

/**
 * 供應商下載檔。**沒有檔案路徑**——檔案一律走站內的 `/supplier-download/{id}`（帶 cookie 的代理），
 * 後端只認供應商的 token，別家的檔案問了就是 404。
 * `shared`：true＝全部供應商共用，false＝只給目前登入的這一家。
 */
export type SupplierDownload = {
  id: number
  fileExt: string
  fileSizeBytes: number
  downloadCount: number
  sortOrder: number
  name: string
  shared: boolean
}

export type SupplierMe = { id: number; username: string; companyName: string }

export type Category = { id: number; categoryType: string; code: string; name: string }

export type SiteSetting = { settingKey: string; groupName: string; valueType: string; value: string | null }

export const getHome           = (l: Locale) => fetchApi<HomeContent>(`/content/home${q(l)}`)
// `cache()`：layout（頁首選單的方案名稱）與頁面本體（方案頁、Solutions 輪播）同一個請求都要這份清單
export const getSolutions      = cache((l: Locale) => fetchApi<SolutionCard[]>(`/solutions${q(l)}`))
export const getSolution       = (l: Locale, slug: string) => fetchApi<SolutionDetail>(`/solutions/${slug}${q(l)}`)

/**
 * 以固定代號取方案（`boxes`／`cardboard`／`uv`／`other`）。
 *
 * 前台的四個方案頁是照代號來的，但 API 的詳細頁吃 slug——
 * slug 是可翻譯欄位（中英可不同），代號才是穩定的。先查清單再取詳細，
 * 所以這四頁每次渲染會打兩支端點——沒有快取之後那是兩趟真的網路往返。
 *
 * 回傳三種，呼叫端要分開處理（2026-11-13 稽核 C：以前兩種「沒有」混在一起，後台把方案下架，
 * 前台卻退回 mockup 寫死的那一頁）：
 * - 物件：已上架的方案
 * - `false`：接上了 CMS，但這個方案已下架（或不存在）→ 方案頁 404、首頁卡片與選單項目不顯示
 * - `null`：沒接 API 或這次取用失敗 → 照 mockup 寫死的內容
 *
 * `cache()`：`generateMetadata`（SEO）與頁面本體都要它，同一個請求內只打一輪。
 */
export const getSolutionByCode = cache(async (locale: Locale, code: string): Promise<SolutionDetail | false | null> => {
  const list = await getSolutions(locale)
  if (!list) return null
  const match = list.find((s) => s.code === code)
  if (!match) return false
  return await getSolution(locale, match.slug)
})

/**
 * 種子給方案封面的佔位路徑（`solutions/_placeholder.webp`，檔案並不存在）。
 * 還是這個值就當成沒有封面，沿用 mockup 的圖——不能把一張 404 的圖送上首頁或 og:image。
 */
export const isPlaceholderMedia = (path: string | null | undefined) => !path || path.includes('_placeholder')
export const getProjects       = (l: Locale) => fetchApi<Project[]>(`/projects${q(l)}`)
export const getNews           = (l: Locale) => fetchApi<NewsCard[]>(`/news${q(l)}`)
export const getNewsItem       = (l: Locale, slug: string) => fetchApi<NewsDetail>(`/news/${slug}${q(l)}`)
/** 已上架消息改過 slug 時，舊 slug 的新網址（後台自動建的 301）；沒搬過回 null */
export const getNewsMoved      = (l: Locale, slug: string) => fetchApi<{ toPath: string }>(`/news/${slug}/moved${q(l)}`)

// ── 標籤（單元 25）──────────────────────────────────────────────────────────
// 後端只回「有已上架消息」的標籤，所以清單與封存頁都不會出現空標籤（見 TagReadService）
export const getTags           = (l: Locale) => fetchApi<Tag[]>(`/tags${q(l)}`)
// 這兩支 `generateMetadata`（description 要用篇數與最新標題）與頁面本體都要，`cache()` 讓同一請求只打一輪
export const getTag            = cache((l: Locale, slug: string) => fetchApi<Tag>(`/tags/${slug}${q(l)}`))
export const getNewsByTag      = cache((l: Locale, slug: string) =>
  fetchApi<NewsCard[]>(`/news${q(l, `&tag=${encodeURIComponent(slug)}`)}`))
export const getVlogs          = (l: Locale) => fetchApi<Vlog[]>(`/green-vlog${q(l)}`)
export const getFaqs           = (l: Locale) => fetchApi<Faq[]>(`/faq${q(l)}`)
export const getTrends         = (l: Locale) => fetchApi<Trend[]>(`/industry-trends${q(l)}`)
// generateMetadata 與頁面本體都要，cache() 讓同一請求只打一次
export const getTrend          = cache((l: Locale, slug: string) =>
  fetchApi<TrendDetail>(`/industry-trends/${encodeURIComponent(slug)}${q(l)}`))
/** 已上架趨勢改過 slug 時，舊 slug 的新網址（後台自動建的 301）；沒搬過回 null */
export const getTrendMoved     = (l: Locale, slug: string) =>
  fetchApi<{ toPath: string }>(`/industry-trends/${encodeURIComponent(slug)}/moved${q(l)}`)
export const getCertifications = (l: Locale) => fetchApi<Certification[]>(`/certifications${q(l)}`)
export const getCertificationItems = (l: Locale) =>
  fetchApi<CertificationListItem[]>(`/certification-items${q(l)}`)
export const getPerformanceMetrics = (l: Locale) =>
  fetchApi<PerformanceMetric[]>(`/performance-metrics${q(l)}`)
export const getSustainabilityGoals = (l: Locale) =>
  fetchApi<SustainabilityGoal[]>(`/sustainability-goals${q(l)}`)
export const getClients        = (l: Locale) => fetchApi<ClientLogo[]>('/clients')
export const getJobs           = (l: Locale) => fetchApi<Job[]>(`/careers${q(l)}`)

export const getFacility = (l: Locale, group?: string) =>
  fetchApi<FacilityItem[]>(`/facility${q(l, group ? `&group=${group}` : '')}`)

/**
 * 供應商專區（登入制）：這幾支都要帶供應商的 Bearer token，**一律不快取**。
 * 回 `unauthorized`＝token 過期／帳號停用／密碼被重設／專區被關閉（後端不區分），
 * 呼叫端當作「沒登入」處理；`null`＝API 其他失敗。
 */
export type SupplierResult<T> = { data: T } | 'unauthorized' | null

async function fetchSupplier<T>(path: string, token: string): Promise<SupplierResult<T>> {
  if (!hasApi) return null
  try {
    const res = await fetch(`${apiBase}${path}`, {
      cache: 'no-store',
      headers: { Authorization: `Bearer ${token}` },
    })
    if (res.status === 401) return 'unauthorized'
    if (!res.ok) {
      console.error(`[api] ${path} → HTTP ${res.status}`)
      return null
    }
    const envelope = (await res.json()) as Envelope<T>
    return envelope.success ? { data: envelope.data } : null
  } catch (error) {
    unstable_rethrow(error)
    console.error(`[api] ${path} 取用失敗`, error)
    return null
  }
}

export const getSupplierMe        = (token: string) => fetchSupplier<SupplierMe>('/supplier/me', token)
export const getSupplierNotices   = (l: Locale, token: string) =>
  fetchSupplier<SupplierNotice[]>(`/supplier/notices${q(l)}`, token)
export const getSupplierSpecs     = (l: Locale, token: string) =>
  fetchSupplier<SupplierSpec[]>(`/supplier/specs${q(l)}`, token)
export const getSupplierDownloads = (l: Locale, token: string) =>
  fetchSupplier<SupplierDownload[]>(`/supplier/downloads${q(l)}`, token)

export const getCategories = (l: Locale, type: string) =>
  fetchApi<Category[]>(`/categories${q(l, `&type=${type}`)}`)

// `cache()`：頁尾、聯絡頁、layout 的結構化資料同一個請求都要網站設定，只打一次
/** 29 筆固定頁的索引開關（後台 15「允許索引」），給 sitemap 用：關掉索引的頁不該列在 sitemap */
export const getPageIndexability = () => fetchApi<{ pageKey: string; isIndexable: boolean }[]>('/pages')

export const getSiteSettings = cache((l: Locale) =>
  fetchApi<SiteSetting[]>(`/site-settings${q(l)}`))

/**
 * CMS 上傳的圖片存的是 Blob 相對路徑，而 media 容器是 private——
 * 一律走後端的代理路由取檔（`/files/media/*`）。
 *
 * 例外是 `assets/...`：**種子內容**（`db/content/`）引用的是 mockup 的素材，
 * 那批檔案在公開的 `assets` 容器（`tools/upload-assets.sh` 上傳），不在 media 裡。
 * 照代理路由送會 404——media 容器只裝後台上傳的檔案。改走 `mediaUrl()` 直連公開容器，
 * 順便省下把 62MB 素材逐張穿過 Function 的流量與延遲。
 *
 * 客戶日後在後台換圖，新檔會存成 `2026/09/{guid}.webp`，自然落回下面的代理分支。
 */
export function cmsMedia(path: string | null | undefined): string {
  if (!path) return ''
  if (/^(https?:)?\/\//.test(path)) return path

  const rel = path.replace(/^\/+/, '')
  if (rel.startsWith('assets/')) return mediaUrl('/' + rel)

  return `${apiBase}/files/media/${rel}`
}

/**
 * 頂部橫幅（後台單元 15 的「頂部橫幅」）→ `<img src>`；回 `null` 表示整個區塊不顯示（`PageBanner`）。
 *
 * - 沒接 API（或這次取用失敗，`page` 是 null）：回 `fallback`——mockup 寫死的那張（素材路徑，走 `mediaUrl`）。
 *   資料庫的預設值就是那張的 `assets/...`，經 `cmsMedia` 解出來與 fallback 逐字相同，`verify:markup` 不受影響。
 * - 接了 API 但後台沒傳圖：回 `null`，區塊隱藏，不再拿 mockup 的圖頂替。
 */
export function bannerSrc(page: PageSeo | null | undefined, fallback: string): string | null {
  if (!page) return mediaUrl(fallback)
  return cmsMedia(page.bannerImagePath) || null
}

/**
 * 頁面中段第 `n` 張橫幅（後台單元 15 的「中段橫幅 n」，從 1 起算）→ `<img src>`；規則與 `bannerSrc` 相同：
 * 沒接 API 回 mockup 那張，接了 API 但後台清空了回 `null`，那個區塊不顯示（`PageMidBanner`）。
 */
export function midBannerSrc(page: PageSeo | null | undefined, n: number, fallback: string): string | null {
  if (!page) return mediaUrl(fallback)
  return cmsMedia(page.midBannerImagePaths?.[n - 1]) || null
}
