/**
 * 供應商專區（登入制，由後台「網站設定」的 `supplier.enabled` 開關控制）。
 *
 * 這支同時被 middleware（Edge runtime）、route handler 與 server component 引用，
 * 所以**不能引 `lib/api.ts`**（它帶著 react 的 cache()）。
 *
 * 規則只有一條：**問不到就是關閉**。沒設 `NEXT_PUBLIC_API_BASE`、API 掛了、逾時、
 * 值不是 "true" 都算關——寧可 404 也不要把登入頁露出去。這也讓 `verify:markup`
 * （沒有 API）看到的永遠是 404。
 */

/** 供應商登入後的 session cookie（HttpOnly；內容是後端簽的 JWT） */
export const SUPPLIER_COOKIE = 'nti_supplier'

/** 後台網站設定的 key，值為 "true" 才算開放 */
export const SUPPLIER_TOGGLE_KEY = 'supplier.enabled'

const API_BASE = (process.env.NEXT_PUBLIC_API_BASE ?? '').replace(/\/$/, '')

/** 從已讀到的網站設定 map（頁尾用）判斷是否開放 */
export function supplierEnabled(settings: Record<string, string> | null | undefined): boolean {
  return settings?.[SUPPLIER_TOGGLE_KEY] === 'true'
}

/** 直接問 API（middleware 用）。任何失敗都回 false */
export async function isSupplierAreaOpen(): Promise<boolean> {
  if (!API_BASE) return false
  try {
    const res = await fetch(`${API_BASE}/site-settings?lang=en`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(1500),
    })
    if (!res.ok) return false
    const body = (await res.json()) as {
      success: boolean
      data: { settingKey: string; value: string | null }[] | null
    }
    if (!body.success || !Array.isArray(body.data)) return false
    return body.data.some((s) => s.settingKey === SUPPLIER_TOGGLE_KEY && s.value === 'true')
  } catch {
    return false
  }
}
