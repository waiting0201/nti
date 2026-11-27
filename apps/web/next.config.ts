import type { NextConfig } from 'next'

/**
 * ⚠️ 部署目標是 Azure Static Web Apps **Free** 方案的 Next.js hybrid。
 * 這裡每一項設定都對應一條該平台的硬限制，改動前先讀 docs/07-deployment.md。
 */
const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,

  /**
   * metadata 一律放在 <head>，不串流（2026-11-27）。
   * Next 15.2 起，動態頁對「非 HTML 受限爬蟲」的 UA 會先送頁面、再把 <title>／meta 串流到
   * body 尾端的 hidden div 補上。CMS 頁在正式環境本來就逐請求渲染，所以線上一直是這樣；
   * CSP 改用 nonce 後連本機也變成動態，驗收閘才看見多出的 <template id="B:…">。
   * SEO 檢核工具、社群預覽與不跑 JS 的爬蟲都只讀 <head>，所以對所有 UA 都走「受限爬蟲」路徑。
   */
  htmlLimitedBots: /.*/,

  // SWA Free 單一環境上限 250MB。standalone 是必須，不是最佳化選項。
  // 產物由 scripts/pack-standalone.mjs 收尾（見 package.json 的 postbuild）。
  output: 'standalone',

  /**
   * ⚠️ **不要**把 `outputFileTracingRoot` 釘在這個 app 上。
   *
   * 那樣產物確實會變平坦（`.next/standalone/server.js`），但 pnpm 的相依都躺在
   * workspace 根的 `.pnpm` store 裡 —— tracing 根縮小之後那些檔案在範圍外，
   * Next 只會留下**指向 standalone 之外的符號連結**。體積看起來大幅下降像是
   * 優化，其實是空的，SWA 打包時會以 `Could not find file .../node_modules/react`
   * 失敗。
   *
   * 正確做法是保留 repo 根當 tracing 根（相依會真的被複製進來），
   * 再由 postbuild 把巢狀的那兩層壓平。
   */

  // mockup 的 <img> 一律原樣輸出，不走 next/image，確保版面與 mockup 逐像素一致。
  // 這同時避開 SWA managed backend 的圖片優化——那會讓每個位元組都計入
  // Free 方案的 100GB/月頻寬，超額不能加購，直接中斷服務。
  images: { unoptimized: true },

  // 後台（public/admin）的 SPA fallback 在 src/middleware.ts —— 那裡才擋得住
  // /[locale]/* 動態路由的碰撞，原因見該檔註解。

  /**
   * 安全標頭（2026-11-27 弱點掃描前一個都沒有）。前台與後台 /admin/ 同源，
   * 這組同時套到兩者：
   * - frame-ancestors／X-Frame-Options：後台不能被別站用 iframe 套住做點擊劫持
   * - nosniff：上傳檔與 API 代理回的檔案不讓瀏覽器猜型別
   * - HSTS：不加 includeSubDomains／preload——客戶網域的其他子網域是否全為 HTTPS 我們無法保證
   * - CSP 的 script-src 尚未加：layout 有 inline script（字型、首屏 reveal）與 JSON-LD，
   *   要先改成 nonce 才能上，否則整站行為會壞
   */
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Content-Security-Policy', value: "frame-ancestors 'self'; base-uri 'self'; object-src 'none'" },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()' },
        ],
      },
    ]
  },
}

export default nextConfig
