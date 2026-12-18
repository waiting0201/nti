'use client'
import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { apiBase, hasApi } from '@/lib/api'
import { splitLocale } from '@/lib/i18n'
import { recaptchaToken, releaseRecaptcha, retainRecaptcha } from '@/lib/recaptcha'

/**
 * contact / get-a-quote 的表單送出。
 *
 * 版面與欄位都在 `mockup/`（切版鐵律），這裡只掛行為——所以整個元件不渲染任何
 * 節點，只對既有的 `#pgForm` 加監聽，`verify:markup` 因此不受影響。
 * 錯誤訊息的節點是送出失敗時才在 client 端插入的，SSR 輸出一字不變。
 *
 * **沒設 `NEXT_PUBLIC_API_BASE` 就維持原型行為**（直接顯示成功卡），與 `lib/api`
 * 的整層停用同一個判斷：公開站已經在線上，接了空後端只會讓表單看起來壞掉。
 */

/** reCAPTCHA v3 的動作名稱，必須與後端 `BotCheckActions` 一字不差。 */
const ACTION = { quote: 'quote', contact: 'contact' } as const

/**
 * 這幾句在 mockup 裡沒有英文原文（是送出失敗才會出現的訊息），
 * 所以不走 `zh.ts` 那本以 mockup 英文為 key 的字典，直接寫在這裡。
 */
const MSG = {
  sending:   { en: 'Sending…',            zh: '傳送中…' },
  botFailed: { en: 'Verification failed. Please refresh the page and try again.',
               zh: '機器人驗證未通過，請重新整理後再試。' },
  tooMany:   { en: 'Too many submissions. Please try again later.',
               zh: '提交次數過於頻繁，請稍後再試。' },
  tooLarge:  { en: 'Attachment too large or too many files (max 20 MB each, 95 MB in total, up to 5).',
               zh: '附件太大或數量過多（單檔上限 20MB、合計 95MB，最多 5 個）。' },
  badType:   { en: 'Unsupported file type. Accepted: PDF, AI, PSD, JPG, PNG, ZIP.',
               zh: '不支援的檔案格式，可接受 PDF、AI、PSD、JPG、PNG、ZIP。' },
  badZip:    { en: 'A ZIP file could not be accepted. Please do not include programs, scripts, shortcuts or other archives inside it.',
               zh: '壓縮檔無法接受：請勿在壓縮檔內放程式、腳本、捷徑或其他壓縮檔。' },
  invalid:   { en: 'Please check the highlighted fields and try again.',
               zh: '請檢查填寫的欄位後再送出一次。' },
  phone:     { en: 'Please enter your phone number.',
               zh: '請填寫電話。' },
  failed:    { en: 'Could not send right now. Please try again, or email us directly.',
               zh: '目前無法送出，請稍後再試，或直接寫信給我們。' },
} as const

/** API 的錯誤碼 → 給人看的訊息。沒對到的一律用通用訊息，不把內部代碼丟給訪客。 */
const BY_CODE: Record<string, keyof typeof MSG> = {
  BOT_CHECK_FAILED:  'botFailed',
  RATE_LIMITED:      'tooMany',
  UPLOAD_SIZE:       'tooLarge',
  UPLOAD_TYPE:       'badType',
  UPLOAD_CONTENT:    'badZip',
  VALIDATION_FAILED: 'invalid',
  VALIDATION_REQUIRED: 'invalid',
  VALIDATION_FORMAT: 'invalid',
}

/**
 * 附件規則，與後端 `UploadRules` 一致。這裡只是讓訪客**不必等上傳完**才知道被退件——
 * 真正的關卡在後端（檔頭、ZIP 內容都只有後端看得到），這裡擋不住任何刻意繞過的人。
 */
const ATTACH = {
  exts: ['.pdf', '.ai', '.psd', '.jpg', '.jpeg', '.png', '.zip'],
  maxCount: 5,
  maxBytes: 20 * 1024 * 1024,
  maxTotalBytes: 95 * 1024 * 1024,
} as const

function checkAttachments(form: HTMLFormElement): keyof typeof MSG | null {
  const input = form.querySelector('input[type="file"][name="files"]') as HTMLInputElement | null
  const files = Array.from(input?.files ?? [])
  if (files.length === 0) return null

  const ext = (name: string) => name.slice(name.lastIndexOf('.')).toLowerCase()
  if (files.some((f) => !(ATTACH.exts as readonly string[]).includes(ext(f.name)))) return 'badType'

  const total = files.reduce((sum, f) => sum + f.size, 0)
  if (files.length > ATTACH.maxCount || total > ATTACH.maxTotalBytes
      || files.some((f) => f.size > ATTACH.maxBytes || f.size === 0)) return 'tooLarge'
  return null
}

export function PageForm() {
  const { locale } = splitLocale(usePathname() ?? '/')

  useEffect(() => {
    const form = document.getElementById('pgForm') as HTMLFormElement | null
    const ok = document.getElementById('pgOk')
    const reset = document.getElementById('pgReset')
    if (!form || !ok) return

    // 有 requirement 欄位的是報價單，只有 message 的是聯絡表單
    const kind: keyof typeof ACTION = form.querySelector('[name="requirement"]') ? 'quote' : 'contact'
    const submit = form.querySelector('button[type="submit"]') as HTMLButtonElement | null
    const submitLabel = submit?.innerHTML ?? ''

    // 報價單的電話必填（客戶 2026-12-11；聯絡表單選填，抓不到就略過）。瀏覽器內建的提示跟著
    // 瀏覽器語言走、只打空白也放行，所以自己給訊息
    const phone = form.querySelector('input[name="phone"][required]') as HTMLInputElement | null
    const checkPhone = () => phone?.setCustomValidity(phone.value.trim() ? '' : MSG.phone[locale])
    checkPhone()
    phone?.addEventListener('input', checkPhone)

    retainRecaptcha()

    const say = (text: string) => {
      let box = form.querySelector('.form-error') as HTMLElement | null
      if (!box) {
        box = document.createElement('p')
        box.className = 'form-error'
        box.setAttribute('role', 'alert')
        submit?.parentElement?.insertBefore(box, submit)
      }
      box.textContent = text
    }
    const clear = () => form.querySelector('.form-error')?.remove()

    const succeed = () => {
      form.hidden = true
      ok.hidden = false
      scrollTo({ top: 0, behavior: 'smooth' })
    }

    const onSubmit = async (e: Event) => {
      e.preventDefault()
      clear()

      // 後端還沒接上時維持原型行為，不然線上的表單會變成「按了沒反應」
      if (!hasApi) return succeed()

      const attachProblem = checkAttachments(form)
      if (attachProblem) return say(MSG[attachProblem][locale])

      if (submit) {
        submit.disabled = true
        submit.textContent = MSG.sending[locale]
      }

      try {
        const body = new FormData(form)
        const token = await recaptchaToken(ACTION[kind])
        const headers: Record<string, string> = { 'Accept-Language': locale }
        if (token) {
          // 標頭讓後端在收附件之前就驗 token（FormHandler.BotTokenHeader）；
          // 本文欄位保留給沒讀標頭的舊版 API，兩者送的是同一個 token、後端只驗一次
          headers['X-Recaptcha-Token'] = token
          body.set('recaptchaToken', token)
        }

        // 沒選檔案時 FormData 仍會帶一個空的 files 欄位，後端會當成 0 個附件
        const res = await fetch(`${apiBase}/${kind === 'quote' ? 'quotes' : 'contacts'}`, {
          method: 'POST',
          body,
          headers,
        })
        const envelope = await res.json().catch(() => null)

        if (res.ok && envelope?.success) return succeed()

        say(MSG[BY_CODE[envelope?.code as string] ?? 'failed'][locale])
      } catch {
        say(MSG.failed[locale])
      } finally {
        if (submit) {
          submit.disabled = false
          submit.innerHTML = submitLabel
        }
      }
    }

    const onReset = () => {
      ok.hidden = true
      form.hidden = false
      form.reset()
      checkPhone()
      clear()
    }

    form.addEventListener('submit', onSubmit)
    reset?.addEventListener('click', onReset)
    return () => {
      form.removeEventListener('submit', onSubmit)
      phone?.removeEventListener('input', checkPhone)
      phone?.setCustomValidity('')
      reset?.removeEventListener('click', onReset)
      releaseRecaptcha()
    }
  }, [locale])

  return null
}
