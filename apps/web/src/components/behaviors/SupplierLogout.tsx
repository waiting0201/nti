'use client'
import { useState } from 'react'
import type { Locale } from '@/lib/i18n'

/** 登出：請站內的 `/supplier-session` 清掉 HttpOnly cookie，再重新渲染頁面（回到登入畫面）。 */
export function SupplierLogout({ locale }: { locale: Locale }) {
  const [busy, setBusy] = useState(false)

  async function logout() {
    setBusy(true)
    try {
      await fetch('/supplier-session', { method: 'DELETE' })
    } finally {
      // 整頁重新載入而不是 router.refresh()：換上來的區塊帶 .reveal，
      // SiteChrome 的淡入觀察器只在進頁時掛一次，refresh 後的新元素會一直是透明的
      window.location.reload()
      setBusy(false)
    }
  }

  return (
    <button type="button" className="btn btn-out" style={{ padding: '8px 20px', fontSize: '.9375rem' }} onClick={logout} disabled={busy}>
      {locale === 'zh' ? '登出' : 'Sign out'}
    </button>
  )
}
