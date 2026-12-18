import { NextResponse, type NextRequest } from 'next/server'
import { apiBase } from '@/lib/api'
import { isLocale, localePath, PREFIXLESS_LOCALE } from '@/lib/i18n'
import { SUPPLIER_COOKIE } from '@/lib/supplier-area'

/**
 * 供應商下載代理：帶著 cookie 裡的 token 向 API 取檔，原樣串流回瀏覽器。
 *
 * 檔案不經由公開網址，也不由瀏覽器直連 API（token 在 HttpOnly cookie，頁面 JS 拿不到）；
 * 下載次數由後端在這支端點記錄。沒登入或 token 失效就回專區頁（登入畫面）。
 * 路徑不放 `/api/*` 的原因見 supplier-session/route.ts。
 */

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const lang = req.nextUrl.searchParams.get('lang') ?? ''
  const back = () => {
    const to = req.nextUrl.clone()
    to.pathname = localePath(isLocale(lang) ? lang : PREFIXLESS_LOCALE, '/supplier-area')
    to.search = ''
    return NextResponse.redirect(to, 303)
  }

  const token = req.cookies.get(SUPPLIER_COOKIE)?.value
  if (!token || !apiBase) return back()
  if (!/^\d{1,10}$/.test(id)) return new NextResponse('Not Found', { status: 404 })

  let upstream: Response
  try {
    upstream = await fetch(`${apiBase}/supplier/downloads/${id}/file`, {
      cache: 'no-store',
      headers: { Authorization: `Bearer ${token}` },
    })
  } catch {
    return new NextResponse('Bad Gateway', { status: 502 })
  }

  if (upstream.status === 401) return back()
  if (upstream.status === 404) return new NextResponse('Not Found', { status: 404 })
  if (!upstream.ok || !upstream.body) return new NextResponse('Bad Gateway', { status: 502 })

  const headers = new Headers({ 'Cache-Control': 'private, no-store' })
  for (const name of ['content-type', 'content-disposition', 'content-length']) {
    const v = upstream.headers.get(name)
    if (v) headers.set(name, v)
  }
  return new NextResponse(upstream.body, { status: 200, headers })
}
