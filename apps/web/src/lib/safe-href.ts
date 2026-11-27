/**
 * 後台可填的連結（認證／客戶 logo 的 linkUrl、頁尾社群連結）在這裡過一次。
 *
 * React 19 對 `javascript:` 只印警告、仍照樣輸出；後台填了 `javascript:…`
 * （或有人拿 token 直打 API）訪客一點就執行，而前台與 /admin/ 同源（2026-11-27 弱點掃描）。
 *
 * 規則：帶協定的只放行 http(s)／mailto／tel，其餘協定（javascript:、data:、vbscript:…）一律換成 `#`；
 * 不帶協定的（站內路徑、錨點、相對路徑）原樣。
 * 瀏覽器判斷協定前會去掉控制字元與空白（`java\tscript:` 照樣執行），所以先做同樣的事再判斷。
 */
const SCHEME = /^([a-z][a-z0-9+.-]*):/i
const ALLOWED = new Set(['http', 'https', 'mailto', 'tel'])

export function safeHref(href: string | null | undefined): string | undefined {
  if (href == null) return undefined
  // eslint-disable-next-line no-control-regex
  const scheme = href.replace(/[\u0000- ]/g, '').match(SCHEME)?.[1]
  return scheme && !ALLOWED.has(scheme.toLowerCase()) ? '#' : href
}
