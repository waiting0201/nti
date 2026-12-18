/**
 * 暫時下架的固定頁：所有語系都回 404，sitemap 不列，頁尾也不放連結。
 *
 * 目前是空的。機制保留給之後「整頁暫時關閉」的需求（middleware 的 `HIDDEN_ROUTES` 檢查、
 * sitemap 的略過都還在）。
 *
 * `/supplier-area` 曾在這裡（客戶 2026-12-09，Figma #40），2026-12-18 改成登入制、
 * 由後台「網站設定」的 `supplier.enabled` 開關控制，見 lib/supplier-area.ts。
 * 它不在這份靜態清單，而是 middleware 逐請求問開關；關閉時一樣回 404。
 * 它**永遠不進 sitemap**（登入後才有內容），見 app/sitemap.ts 的 LOGIN_ONLY_ROUTES。
 *
 * `ROUTES` 與頁面檔留著不刪——刪了 build-pages 下次產生又會長回來。
 */
export const HIDDEN_ROUTES: readonly string[] = []
