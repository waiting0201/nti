/**
 * reCAPTCHA v3 的載入、取 token 與卸載（client only）。
 * 原本寫在 behaviors/PageForm.tsx，供應商登入頁也要用，所以抽出來共用；行為不變。
 * 每個要驗證的畫面掛載時 `retainRecaptcha()`、卸載時 `releaseRecaptcha()`。
 */

const SITE_KEY = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY ?? ''

declare global {
  interface Window {
    grecaptcha?: {
      ready(cb: () => void): void
      execute(siteKey: string, opts: { action: string }): Promise<string>
    }
    /** api.js 自己放的初始化旗標，卸載時得一起清掉才會重新畫出 badge。 */
    ___grecaptcha_cfg?: unknown
  }
}

/** 載入 reCAPTCHA v3 的 script（只載一次）。沒設 site key 就不載。 */
function loadRecaptcha(): void {
  if (!SITE_KEY || document.getElementById('recaptcha-v3')) return

  const script = document.createElement('script')
  script.id = 'recaptcha-v3'
  script.src = `https://www.google.com/recaptcha/api.js?render=${SITE_KEY}`
  script.async = true
  document.head.appendChild(script)
}

/** 目前掛載中的表單頁數量；StrictMode 的重掛與下面的延遲清掃都靠它判斷「真的離開了」。 */
let mountedForms = 0

/**
 * 把 reCAPTCHA 整包拆掉。
 *
 * 右下角那顆 badge 是 api.js 直接掛在 `<body>` 上的，不屬於 React 樹，所以換頁時
 * 不會跟著這個元件消失——只要訪客進過一次聯絡／報價頁，badge 就會跟著他逛完整站。
 * 只有這兩頁需要驗證，因此離開時連 script、badge、challenge 的 iframe 一起收掉。
 */
function sweepRecaptcha(): void {
  if (mountedForms > 0) return                 // 又回到表單頁了，別把新的 badge 掃掉

  document.querySelectorAll('script[src*="recaptcha"]').forEach((el) => el.remove())

  // badge 與 challenge 的 iframe 各自被包在一層 body 直屬的 div 裡，連外層一起移除
  document.querySelectorAll('.grecaptcha-badge, iframe[src*="recaptcha"]').forEach((el) => {
    const wrapper = el.closest('body > div')
    ;(wrapper ?? el).remove()
  })

  // 兩個 global 都要清，不然下次載入 api.js 會以為已經初始化過，badge 不會再出現
  delete window.grecaptcha
  delete window.___grecaptcha_cfg
}

/** 卸載時清一次，兩秒後再清一次——訪客一進來就馬上換頁時，badge 會在拆完之後才畫出來。 */
function unloadRecaptcha(): void {
  sweepRecaptcha()
  setTimeout(sweepRecaptcha, 2000)
}

/** 取 token。沒設 site key 或載入失敗時回 null——後端沒設 secret 時本來就會放行。 */
export async function recaptchaToken(action: string): Promise<string | null> {
  if (!SITE_KEY) return null

  const ready = await new Promise<boolean>((resolve) => {
    const start = Date.now()
    const tick = () => {
      if (window.grecaptcha?.execute) return resolve(true)
      if (Date.now() - start > 5000) return resolve(false)   // 載不到就別讓表單卡住
      setTimeout(tick, 100)
    }
    tick()
  })
  if (!ready) return null

  try {
    return await window.grecaptcha!.execute(SITE_KEY, { action })
  } catch {
    return null
  }
}

/** 畫面掛載時呼叫：計數加一並載入 api.js。 */
export function retainRecaptcha(): void {
  mountedForms += 1
  loadRecaptcha()
}

/** 畫面卸載時呼叫：最後一個離開時把 script 與 badge 一起收掉。 */
export function releaseRecaptcha(): void {
  mountedForms -= 1
  unloadRecaptcha()
}
