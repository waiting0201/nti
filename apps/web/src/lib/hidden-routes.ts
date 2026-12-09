/**
 * 暫時下架的固定頁：所有語系都回 404，sitemap 不列，頁尾也不放連結。
 *
 * - `/supplier-area`：客戶 2026-12-09（Figma #40）——供應商專區的公告／規範／下載還是示意資料，
 *   先關閉保留，資料齊備後再開。後台單元 12–14 同時從選單拿掉（apps/admin/src/units/index.ts）。
 *
 * 重新開放：從這裡移除、把頁尾那一欄加回 components/SiteFooter.tsx、後台 UNITS 加回 12–14。
 * `ROUTES` 與頁面檔留著不刪——刪了 build-pages 下次產生又會長回來。
 */
export const HIDDEN_ROUTES: readonly string[] = ['/supplier-area']
