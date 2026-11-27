/**
 * 與 `/api/v1` 溝通的底層。
 *
 * 所有回應都是 docs/10 §5 的統一信封 `{ success, code, data, message, errors }`——
 * **前端一律以 `code` 分支，不比對 `message` 字串**（訊息是給人看的，會改）。
 */

/** 沒設定就走本機 mock（見 client.ts）。正式部署由 CI 帶入。 */
export const API_BASE = (import.meta.env.VITE_API_BASE ?? '').replace(/\/$/, '')

export const hasApi = API_BASE.length > 0

const TOKEN_KEY = 'nti-admin-token'

/**
 * token 存 **sessionStorage**，不是 localStorage（2026-11-27 弱點掃描）。
 *
 * 後台與公開站同源（/admin/ 掛在同一個網域），localStorage 是整個來源共用的——
 * 公開站任何一頁只要出現一個 XSS，就能讀走所有管理員的 token。
 * sessionStorage 綁在「分頁」上：前台頁面（另一個分頁）的腳本讀不到後台分頁的 token。
 * 代價是開新分頁、關掉瀏覽器要重新登入，這對後台是可接受、也比較安全的行為。
 *
 * 沒改用 HttpOnly cookie：API 在 azurewebsites.net、網站在客戶網域，cookie 會是第三方 cookie，
 * Safari 已封鎖、Chrome 也在收緊，登入會直接失效。
 */
const store: Storage | null = (() => {
  try {
    return window.sessionStorage
  } catch {
    return null
  }
})()

// 舊版存在 localStorage 的 token 一律清掉，不讓它繼續留在同源可讀的地方
try {
  localStorage.removeItem(TOKEN_KEY)
} catch {
  /* 無痕視窗 */
}

export type Session = {
  accessToken: string
  displayName: string
  /** 登入帳號，不限定 email 格式 */
  username: string
  /** 通知信箱，選填（可能沒有） */
  email?: string
  roleCode: string
  permissions: string[]
  mustChangePassword: boolean
}

export function loadSession(): Session | null {
  try {
    const raw = store?.getItem(TOKEN_KEY)
    return raw ? (JSON.parse(raw) as Session) : null
  } catch {
    return null
  }
}

export function saveSession(session: Session | null) {
  try {
    if (session) store?.setItem(TOKEN_KEY, JSON.stringify(session))
    else store?.removeItem(TOKEN_KEY)
  } catch {
    /* 無痕視窗存不進去；當次操作仍可用，重整才要重登 */
  }
}

/** API 回錯時丟這個，畫面可以直接看 `code` 決定怎麼提示。 */
export class ApiError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status: number,
    readonly errors: string[] = [],
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

type RequestOptions = {
  method?: string
  body?: unknown
  /** multipart 上傳用；有值時不設 Content-Type，交給瀏覽器帶 boundary */
  form?: FormData
  /** 登入端點不帶 token */
  anonymous?: boolean
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, form, anonymous } = options
  const headers: Record<string, string> = {}

  if (!anonymous) {
    const session = loadSession()
    if (session) headers.Authorization = `Bearer ${session.accessToken}`
  }
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: form ?? (body === undefined ? undefined : JSON.stringify(body)),
  })

  // 檔案下載（CSV／附件）不是信封，直接把 Response 交回去
  const contentType = res.headers.get('content-type') ?? ''
  if (!contentType.includes('application/json')) {
    if (!res.ok) throw new ApiError('INTERNAL', `HTTP ${res.status}`, res.status)
    return res as unknown as T
  }

  const envelope = await res.json()

  if (!res.ok || envelope.success === false) {
    // token 過期或無效就清掉，讓畫面回到登入頁——留著只會讓每一次操作都失敗
    if (res.status === 401) saveSession(null)

    throw new ApiError(
      envelope.code ?? 'INTERNAL',
      envelope.message ?? `HTTP ${res.status}`,
      res.status,
      envelope.errors ?? [],
    )
  }

  return envelope.data as T
}

export const api = {
  get:    <T>(path: string) => request<T>(path),
  post:   <T>(path: string, body?: unknown) => request<T>(path, { method: 'POST', body }),
  put:    <T>(path: string, body?: unknown) => request<T>(path, { method: 'PUT', body }),
  patch:  <T>(path: string, body?: unknown) => request<T>(path, { method: 'PATCH', body }),
  delete: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
  upload: <T>(path: string, form: FormData) => request<T>(path, { method: 'POST', form }),
}
