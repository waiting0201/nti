import type { Field, Unit } from '@/lib/types'
import { permissionRowCount } from '@/lib/permissions'
import { SLUG_PATTERN } from '@/lib/slug'
import { HINT } from './content'
import * as content from './content'
import * as rest from './rest'

/**
 * SEO 欄位組（docs/09-cms-admin.md §5.6）—— page／news／solution／trend 四個單元有。
 * Slug 只有新聞與產業趨勢真的會上網址（`/news/{slug}`、`/printing-trends/{slug}`），
 * 已上架的內容改 slug 時後端自動建 301。
 * 固定頁與方案的網址寫死在前台路由，slug 在後台不顯示（見 unitFields）。
 */
export const SEO_FIELDS: Field[] = [
  { key: 'slug', label: '網址代稱 Slug', type: 'text', i18n: true, required: true, side: 'locale',
    hint: '會出現在網址上（最新消息是 /news/這一段，產業趨勢是 /printing-trends/這一段）；小寫英數與連字號，中英可不同。已上架後修改，舊網址會自動 301 到新網址',
    pattern: SLUG_PATTERN },
  { key: 'seoTitle', label: 'SEO 標題', type: 'text', i18n: true, required: true, max: 70, side: 'locale' },
  { key: 'metaDescription', label: '搜尋摘要 Meta Description', type: 'textarea', i18n: true, required: true, max: 180, side: 'locale' },
  { key: 'canonical', label: '指定標準網址 Canonical', type: 'url', i18n: true, side: 'locale', 
    hint: '告訴 Google「這一頁的正本在哪個網址」。**一般請留空**，系統會自動用本頁網址。只有兩篇內容幾乎一樣時才填，填「要保留的那一篇」的完整網址（含 https://）；**填錯可能讓本頁從搜尋結果消失**' },
  { key: 'ogTitle', label: '社群分享標題', type: 'text', i18n: true, side: 'locale', hint: '分享到 Facebook／LINE 時顯示；留空則沿用 SEO 標題' },
  { key: 'ogDescription', label: '社群分享描述', type: 'textarea', i18n: true, side: 'locale', hint: '留空則沿用搜尋摘要' },
  // OG 圖是 meta 標籤（og:image），不是頁面上的 <img>，沒有替代文字要顯示的位置。
  // 原本有一個 ogImageAlt 欄位，但 *I18n 側表從來就沒有對應的欄，填了也存不進去（2026-09-08 移除）。
  { key: 'ogImage', label: '社群分享圖', type: 'image', side: 'neutral', hint: HINT.ogImage,
    altExempt: 'OG 圖是 meta 標籤，不在頁面上呈現' },
]

/** 後台單元，順序即側邊選單順序（docs §2；19 會員／20 訂單已移出範圍）。有 `parent` 的子清單不進選單 */
export const UNITS: Unit[] = [
  content.homeBanner,
  content.solution,
  content.solutionItem,
  content.project,
  content.news,
  content.vlog,
  content.faq,
  content.trend,
  content.certification,
  content.certificationItem,
  content.performanceMetric,
  content.sustainabilityGoal,
  content.client,
  content.facility,
  content.job,
  // 12–14 供應商專區：2026-12-09 起前台暫時下架（Figma #40，apps/web/src/lib/hidden-routes.ts），
  // 選單一併拿掉；資料、權限種子與單元宣告（rest.ts）都保留，重新開放時把這三行加回來即可。
  // rest.supplierNotice,
  // rest.supplierSpec,
  // rest.supplierDownload,
  rest.page,
  rest.redirect,
  rest.quote,
  rest.contact,
  rest.setting,
  rest.category,
  rest.tag,
  rest.admin,
  rest.audit,
]

export const UNIT_BY_CODE = new Map(UNITS.map((u) => [u.code, u]))

const FIXED_URL_UNITS = new Set(['page', 'solution'])

/** 單元的完整欄位清單（含 SEO 欄位組） */
export function unitFields(unit: Unit): Field[] {
  if (!unit.hasSeo) return unit.fields
  // 固定頁與方案的網址寫死在前台路由（以 pageKey／code 取資料），slug 改了也不會換網址，
  // 擺出來只會讓人以為能改網址——直接不顯示。存檔時整筆資料原樣回送，DB 裡的值不受影響。
  const seo = FIXED_URL_UNITS.has(unit.code) ? SEO_FIELDS.filter((f) => f.key !== 'slug') : SEO_FIELDS
  return [...unit.fields, ...seo]
}

/**
 * 開發期自我檢查，對應 docs §8 DoD 的兩條：
 *  - 每個圖片欄位都有中英 Alt
 *  - 每個上傳欄位旁都顯示 §3 的建議尺寸提示文字
 * 設定寫錯時在 console 直接指出，不會靜靜漏掉。
 */
export function validateUnits(): string[] {
  const problems: string[] = []

  // 權限矩陣展開後應與 db/seed/110_role_permission.sql 的 173 列一致；
  // 對不上代表前後端對權限的認知已岔開，要先修正再往下做。
  const perm = permissionRowCount()
  if (perm.SuperAdmin !== 84 || perm.Editor !== 68 || perm.Viewer !== 21) {
    problems.push(
      `權限矩陣與 db/seed/110_role_permission.sql 不一致：` +
        `SuperAdmin ${perm.SuperAdmin}（應 84）／Editor ${perm.Editor}（應 68）／Viewer ${perm.Viewer}（應 21）`,
    )
  }

  for (const unit of UNITS) {
    const fields = unitFields(unit)
    const keys = new Set(fields.map((f) => f.key))
    for (const f of fields) {
      if ((f.type === 'image' || f.type === 'file') && !f.hint) {
        problems.push(`${unit.code}.${f.key}：上傳欄位缺少建議尺寸提示（docs §3）`)
      }
      if (f.type === 'image') {
        // 豁免的圖片欄位在宣告處寫明理由（Field.altExempt）：客戶 logo 以「名稱」作為 alt、
        // OG 圖是 meta 標籤、vlog 縮圖是裝飾性圖片。其餘一律要有中英 Alt。
        if (!f.altExempt) {
          if (!f.altKey) problems.push(`${unit.code}.${f.key}：圖片欄位未指定 altKey`)
          else if (!keys.has(f.altKey)) problems.push(`${unit.code}.${f.key}：altKey「${f.altKey}」找不到對應欄位`)
          else {
            const altField = fields.find((x) => x.key === f.altKey)!
            if (!altField.i18n) problems.push(`${unit.code}.${f.altKey}：Alt 欄位必須中英各一份`)
          }
        }
      }
    }
  }
  return problems
}
