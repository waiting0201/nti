'use client'
import { useEffect, useState, type FormEvent } from 'react'
import { apiBase } from '@/lib/api'
import type { Locale } from '@/lib/i18n'
import { recaptchaToken, releaseRecaptcha, retainRecaptcha } from '@/lib/recaptcha'

/**
 * 供應商專區的登入表單（版面沿用 contact 的 `.form-card`／`.field`／`.form-error`）。
 *
 * 流程：瀏覽器**直接**打 API 登入（API 依呼叫端 IP 限流，經 Next 伺服器轉的話所有供應商
 * 會共用一個 IP）→ 拿到 token 後交給站內的 `/supplier-session` 換成 HttpOnly cookie
 * → 整頁重新載入，讓伺服器端的頁面改渲染登入後的內容。token 不存在 JS 可讀的地方。
 *
 * 訊息直接寫在這裡（同 behaviors/PageForm）：這些是送出後才出現的，不在 mockup 裡。
 */

/** reCAPTCHA v3 動作名稱，必須與後端 `BotCheckActions` 一字不差 */
const ACTION = 'supplier_login'

const MSG = {
  sending:  { en: 'Signing in…', zh: '登入中…' },
  required: { en: 'Please enter your username and password.', zh: '請輸入帳號與密碼。' },
  invalid:  { en: 'Incorrect username or password, or the account is unavailable.', zh: '帳號或密碼錯誤，或此帳號目前無法使用。' },
  botFailed:{ en: 'Verification failed. Please refresh the page and try again.', zh: '機器人驗證未通過，請重新整理後再試。' },
  tooMany:  { en: 'Too many attempts. Please try again later.', zh: '嘗試次數過多，請稍後再試。' },
  failed:   { en: 'Could not sign in right now. Please try again later.', zh: '目前無法登入，請稍後再試。' },
} as const

const BY_CODE: Record<string, keyof typeof MSG> = {
  AUTH_INVALID_CREDENTIALS: 'invalid',
  BOT_CHECK_FAILED: 'botFailed',
  RATE_LIMITED: 'tooMany',
  VALIDATION_REQUIRED: 'required',
}

const LABEL = {
  title:    { en: 'Supplier sign in', zh: '供應商登入' },
  username: { en: 'Username', zh: '帳號' },
  password: { en: 'Password', zh: '密碼' },
  submit:   { en: 'Sign in', zh: '登入' },
} as const

export function SupplierLogin({ locale }: { locale: Locale }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    retainRecaptcha()
    return releaseRecaptcha
  }, [])

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const username = String(form.get('username') ?? '').trim()
    const password = String(form.get('password') ?? '')
    if (!username || !password) return setError(MSG.required[locale])

    setError(null)
    setBusy(true)
    try {
      const token = await recaptchaToken(ACTION)
      const res = await fetch(`${apiBase}/auth/supplier/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept-Language': locale },
        body: JSON.stringify({ username, password, recaptchaToken: token ?? '' }),
      })
      const envelope = await res.json().catch(() => null)
      if (!res.ok || !envelope?.success) {
        return setError(MSG[BY_CODE[envelope?.code as string] ?? 'failed'][locale])
      }

      const { accessToken, expiresInMinutes } = envelope.data as { accessToken: string; expiresInMinutes: number }
      const session = await fetch('/supplier-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: accessToken, expiresInMinutes }),
      })
      if (!session.ok) return setError(MSG.failed[locale])

      // 整頁重新載入而不是 router.refresh()：換上來的區塊帶 .reveal，
      // SiteChrome 的淡入觀察器只在進頁時掛一次，refresh 後的新元素會一直是透明的
      window.location.reload()
    } catch {
      setError(MSG.failed[locale])
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="form-card reveal" style={{ maxWidth: 520 }} onSubmit={onSubmit} noValidate>
      <h2 style={{ fontSize: '1.375rem', fontWeight: 800, color: 'var(--grey)' }}>{LABEL.title[locale]}</h2>
      <label className="field">{LABEL.username[locale]}
        <input name="username" type="text" autoComplete="username" autoCapitalize="none" spellCheck={false} required />
      </label>
      <label className="field">{LABEL.password[locale]}
        <input name="password" type="password" autoComplete="current-password" required />
      </label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button type="submit" className="btn btn-solid" style={{ alignSelf: 'flex-start' }} disabled={busy}>
        {busy ? MSG.sending[locale] : LABEL.submit[locale]}
      </button>
    </form>
  )
}
