/**
 * Content-Security-Policy（2026-11-27 弱點掃描）。由 src/middleware.ts 對每個頁面請求產生。
 *
 * 為什麼要 nonce：前台與後台 /admin/ 同源，前台任何一個 XSS 都直接打到後台。
 * CSP 是富文本清洗、連結過濾之外的最後一道防線——就算有東西漏進頁面，沒帶 nonce 的
 * script（含 `<img onerror>` 這類 inline handler）瀏覽器一律不執行。
 *
 * 前台：`'nonce-…' 'strict-dynamic'`。Next 從請求標頭的 CSP 讀出 nonce，自動加到自己的 script；
 * layout 的兩支 inline script 由 layout 帶上。'strict-dynamic' 讓帶 nonce 的 script 動態載入的
 * reCAPTCHA 也能執行，不必列主機白名單。
 * 頁面在正式環境本來就逐請求渲染（lib/api.ts 一律 no-store），改用 nonce 沒有增加成本。
 *
 * 供應商專區的登入頁（behaviors/SupplierLogin）與 get-a-quote 同一條路：reCAPTCHA 由帶 nonce 的 bundle
 * 動態載入（strict-dynamic），登入請求直接打 API（connect-src 的 API_ORIGIN），不需另開來源。
 *
 * 後台：Vite 打包的靜態 SPA，沒有 inline script，也拿不到 nonce——用不需要 nonce 的主機白名單。
 *
 * ⚠ 新增外部服務（嵌入、追蹤碼、字型…）時要在這裡補來源，否則會被瀏覽器擋掉，
 *   症狀是 console 出現 "Refused to load …"，而不是任何錯誤頁。
 */

const API_ORIGIN = (() => {
  try {
    return process.env.NEXT_PUBLIC_API_BASE ? new URL(process.env.NEXT_PUBLIC_API_BASE).origin : ''
  } catch {
    return ''
  }
})()

const DEV = process.env.NODE_ENV !== 'production'

const RECAPTCHA_SCRIPT = 'https://www.google.com/recaptcha/ https://www.gstatic.com/recaptcha/'
const FRAMES = "'self' https://www.youtube.com https://www.youtube-nocookie.com https://www.google.com https://recaptcha.google.com"

function join(directives: Record<string, string>) {
  return Object.entries(directives)
    .map(([k, v]) => `${k} ${v}`.trim())
    .join('; ')
}

const common = {
  'default-src': "'self'",
  // mockup 大量使用 style 屬性；style 注入的風險遠低於 script，維持 unsafe-inline
  'style-src': "'self' 'unsafe-inline' https://fonts.googleapis.com",
  'font-src': "'self' data: https://fonts.gstatic.com",
  // 媒體走 Blob（NEXT_PUBLIC_MEDIA_BASE）、YouTube 縮圖；圖片不會執行程式，放寬到 https:
  // API 的 /files/media 代理也要列：正式環境是 https 本來就涵蓋，本機 API 是 http 會被擋
  'img-src': `'self' data: blob: https: ${API_ORIGIN}`.trim(),
  'media-src': `'self' blob: https: ${API_ORIGIN}`.trim(),
  'connect-src': `'self' ${API_ORIGIN} https://www.google.com${DEV ? ' ws: http://localhost:*' : ''}`,
  'frame-src': FRAMES,
  'frame-ancestors': "'self'",
  'base-uri': "'self'",
  'object-src': "'none'",
  'form-action': "'self'",
}

/** 前台頁面（SSR，有 nonce） */
export function siteCsp(nonce: string): string {
  return join({
    ...common,
    // https: 只給不支援 strict-dynamic 的舊瀏覽器當退路；支援的瀏覽器會忽略它
    'script-src': `'self' 'nonce-${nonce}' 'strict-dynamic' https:${DEV ? " 'unsafe-eval'" : ''}`,
  })
}

/** 後台 SPA（靜態 index.html，沒有 nonce） */
export function adminCsp(): string {
  return join({
    ...common,
    'script-src': `'self' ${RECAPTCHA_SCRIPT}${DEV ? " 'unsafe-eval'" : ''}`,
  })
}

export function createNonce(): string {
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  return btoa(String.fromCharCode(...bytes))
}
