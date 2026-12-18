import { NextResponse, type NextRequest } from 'next/server'
import { apiBase } from '@/lib/api'
import { SUPPLIER_COOKIE } from '@/lib/supplier-area'

/**
 * 供應商 session cookie：登入成功後瀏覽器把 token 交給這裡，換成 HttpOnly cookie；登出則清掉。
 *
 * - **登入本身不經過這裡**：瀏覽器直接打 API 的 `/auth/supplier/login`，因為 API 依呼叫端 IP
 *   限流，經 Next 伺服器代轉的話所有供應商會共用同一個 IP。
 * - 路徑刻意不放 `/api/*`：Azure Static Web Apps 把 `/api` 保留給連結的後端（見 src/middleware.ts）。
 * - 專區關閉時 middleware 已經回 404，這裡不重複判斷。
 */

export const dynamic = 'force-dynamic'

const noStore = { 'Cache-Control': 'private, no-store' }

/** 只收同源的呼叫（Origin 有帶的話必須與本站同一個 host），擋掉別站拿自己的 token 灌進訪客的瀏覽器 */
function sameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get('origin')
  if (!origin) return true
  try {
    return new URL(origin).host === (req.headers.get('x-forwarded-host') ?? req.headers.get('host'))
  } catch {
    return false
  }
}

/** 取 JWT 的 exp（秒）。只是用來決定 cookie 存活多久，真正的驗證是後端的事 */
function jwtExpiry(token: string): number | null {
  try {
    const payload = JSON.parse(Buffer.from(token.split('.')[1] ?? '', 'base64url').toString('utf8'))
    return typeof payload.exp === 'number' ? payload.exp : null
  } catch {
    return null
  }
}

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return NextResponse.json({ success: false }, { status: 403, headers: noStore })

  const body = (await req.json().catch(() => null)) as { token?: unknown; expiresInMinutes?: unknown } | null
  const token = typeof body?.token === 'string' ? body.token : ''
  if (!token || token.length > 4096 || !apiBase) {
    return NextResponse.json({ success: false }, { status: 400, headers: noStore })
  }

  // 先向後端確認這顆 token 真的有效，不收任意字串
  let me: Response
  try {
    me = await fetch(`${apiBase}/supplier/me`, {
      cache: 'no-store',
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(5000),
    })
  } catch {
    return NextResponse.json({ success: false }, { status: 502, headers: noStore })
  }
  if (!me.ok) return NextResponse.json({ success: false }, { status: 401, headers: noStore })

  // 存活時間：以 token 自己的 exp 為準，讀不到才用登入回應的 expiresInMinutes（上限一天）
  const exp = jwtExpiry(token)
  const fromBody = typeof body?.expiresInMinutes === 'number' ? body.expiresInMinutes * 60 : 3600
  const maxAge = Math.max(60, Math.min(86400, exp ? exp - Math.floor(Date.now() / 1000) : fromBody))

  const res = NextResponse.json({ success: true }, { headers: noStore })
  res.cookies.set(SUPPLIER_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge,
  })
  return res
}

export async function DELETE(req: NextRequest) {
  if (!sameOrigin(req)) return NextResponse.json({ success: false }, { status: 403, headers: noStore })

  const res = NextResponse.json({ success: true }, { headers: noStore })
  res.cookies.set(SUPPLIER_COOKIE, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  })
  return res
}
