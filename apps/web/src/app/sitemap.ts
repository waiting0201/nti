import type { MetadataRoute } from 'next'
import { getNews, getPageIndexability, getTrends, hasApi } from '@/lib/api'
import { PAGE_KEY_BY_PATH } from '@/lib/pages'
import { localeUrl as url, locales, type Locale } from '@/lib/i18n'
import { ROUTES } from '@/lib/routes'
import { ZH_ONLY_ROUTES } from '@/lib/careers'
import { HIDDEN_ROUTES } from '@/lib/hidden-routes'

/** 登入後才有內容的頁：就算後台開放了也不列（供應商專區，見 lib/supplier-area.ts） */
const LOGIN_ONLY_ROUTES: readonly string[] = ['/supplier-area']

/**
 * sitemap.xml
 *
 * 每個網址一列、兩個語系各一列，並用 `alternates.languages` 帶出 hreflang——
 * 與各頁 `<head>` 的 hreflang 同一組值（`lib/i18n.ts` 的 `pageMetadata`），
 * 兩邊不一致的話 Google 會兩邊都不信。
 *
 * - 靜態路由來自 `lib/routes.ts`（由 mockup 產生，44 條）
 * - CMS 的消息詳細頁與產業趨勢詳細頁在有設 `NEXT_PUBLIC_API_BASE` 時一併展開；沒設就只有靜態路由
 * - 標籤封存頁不列（noindex）
 *   （`/news/{slug}` 那條路由此時本來就會 404，列進來只會製造無效網址）
 *
 * 刻意不寫 `changeFrequency` 與 `priority`：Google 明說兩者一律忽略，
 * 留著只會讓人以為改了有效果。`lastModified` 只給真的有日期的消息。
 *
 * ⚠ 網址前綴吃 `NEXT_PUBLIC_SITE_URL`，是 build 當下內嵌的。上線當天翻
 * `SITE_URL` 與 `ALLOW_INDEXING` 兩個 variable 之後要重新 build 才會生效（STATUS §七）。
 */
const langKey = (locale: Locale) => (locale === 'zh' ? 'zh-Hant' : 'en')

/** 一條路由的雙語 hreflang（含 x-default，與 `<head>` 一致指向英文） */
const languages = (path: string) => ({
  ...Object.fromEntries(locales.map((l) => [langKey(l), url(l, path)])),
  'x-default': url('en', path),
})

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = []

  // 後台 15 把「允許索引」關掉的固定頁：頁面帶 noindex，sitemap 也不列——
  // 兩邊講反話的話 Search Console 會報衝突（與下面標籤頁不列是同一個理由）。沒接 API 時全列
  const noindex = new Set((await getPageIndexability())?.filter((p) => !p.isIndexable).map((p) => p.pageKey))

  for (const path of ROUTES) {
    if (noindex.has(PAGE_KEY_BY_PATH[path])) continue
    if (HIDDEN_ROUTES.includes(path)) continue // 暫時下架的頁（lib/hidden-routes.ts）
    if (LOGIN_ONLY_ROUTES.includes(path)) continue // 登入制：頁面也是 noindex，與 sitemap 一致
    // 接了 CMS 時，mockup 的 12 篇示範消息會 301 到 `/news/{slug}`（見 middleware）——轉址的來源不該列在 sitemap
    if (hasApi && path.startsWith('/news-')) continue
    if (ZH_ONLY_ROUTES.includes(path)) {
      // 只有中文版的頁（lib/careers.ts）：只列中文、hreflang 只帶自己
      entries.push({ url: url('zh', path), alternates: { languages: { [langKey('zh')]: url('zh', path) } } })
      continue
    }
    for (const locale of locales) {
      entries.push({ url: url(locale, path), alternates: { languages: languages(path) } })
    }
  }

  /*
   * CMS 消息：slug 是可翻譯欄位，中英可能不同，所以逐語系取自己的清單，
   * 再用 Id 把同一篇的兩個語系配對起來（清單端點沒有 hreflang 欄位，只有詳細頁有）。
   * 缺語系不 fallback（docs/08 §2.5）——只有英文的消息就只列英文那一條，
   * 也不會被硬塞一個指向 /zh 的 hreflang。
   */
  const news = Object.fromEntries(
    await Promise.all(locales.map(async (l) => [l, (await getNews(l)) ?? []] as const)),
  ) as Record<Locale, Awaited<ReturnType<typeof getNews>> & object>

  const slugById = new Map<number, Partial<Record<Locale, string>>>()
  for (const locale of locales) {
    for (const item of news[locale]) {
      slugById.set(item.id, { ...slugById.get(item.id), [locale]: item.slug })
    }
  }

  for (const locale of locales) {
    for (const item of news[locale]) {
      const siblings = slugById.get(item.id) ?? {}
      const languages = Object.fromEntries(
        locales
          .filter((l) => siblings[l])
          .map((l) => [langKey(l), url(l, `/news/${siblings[l]}`)]),
      )
      entries.push({
        url: url(locale, `/news/${item.slug}`),
        lastModified: new Date(item.publishDate),
        alternates: {
          languages: siblings.en ? { ...languages, 'x-default': url('en', `/news/${siblings.en}`) } : languages,
        },
      })
    }
  }

  /*
   * CMS 產業趨勢詳細頁（2026-11-16 起）：與消息同一套配對方式。沒有日期欄位，不給 lastModified。
   */
  const trends = Object.fromEntries(
    await Promise.all(locales.map(async (l) => [l, (await getTrends(l)) ?? []] as const)),
  ) as Record<Locale, Awaited<ReturnType<typeof getTrends>> & object>

  const trendSlugById = new Map<number, Partial<Record<Locale, string>>>()
  for (const locale of locales) {
    for (const item of trends[locale]) {
      trendSlugById.set(item.id, { ...trendSlugById.get(item.id), [locale]: item.slug })
    }
  }

  for (const locale of locales) {
    for (const item of trends[locale]) {
      const siblings = trendSlugById.get(item.id) ?? {}
      const languages = Object.fromEntries(
        locales
          .filter((l) => siblings[l])
          .map((l) => [langKey(l), url(l, `/printing-trends/${siblings[l]}`)]),
      )
      entries.push({
        url: url(locale, `/printing-trends/${item.slug}`),
        alternates: {
          languages: siblings.en ? { ...languages, 'x-default': url('en', `/printing-trends/${siblings.en}`) } : languages,
        },
      })
    }
  }

  /*
   * 標籤封存頁**不列**：那些頁是 `noindex, follow`（見 `news/tag/[slug]/page.tsx`），
   * sitemap 列 noindex 的網址等於同時說「請收錄」與「別收錄」，Search Console 會報衝突。
   */

  return entries
}
