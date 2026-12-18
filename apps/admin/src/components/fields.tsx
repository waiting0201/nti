import { useEffect, useRef, useState } from 'react'
import type { Field, HeadingTag, Locale, OptionSource } from '@/lib/types'
import { Hint } from './ui'
import { assetUrl } from '@/lib/asset'
import * as api from '@/api/client'
import type { Row } from '@/api/types'
import {
  DOCUMENT_EXTENSIONS,
  DOCUMENT_MAX_BYTES,
  IMAGE_EXTENSIONS,
  IMAGE_MAX_BYTES,
  discardPending,
  isPending,
  stagePending,
} from '@/lib/pending-uploads'

/* ── 分類快取（給 select 型欄位用） ───────────────────── */
let categoryCache: Row[] | null = null
const listeners = new Set<() => void>()

/**
 * 分類管理新增／改名／停用之後呼叫：清掉快取並讓目前掛著的下拉選單重抓。
 * 不清的話，在同一個分頁裡切到內容單元，看到的還是改之前的分類清單。
 */
export function invalidateCategories() {
  categoryCache = null
  api.listAll('category').then((rows) => {
    categoryCache = rows
    listeners.forEach((l) => l())
  })
}

/**
 * 某類的分類清單，預設只回啟用中的（可以拿去掛新內容的）。
 * `keep`：停用的也要留著——傳 id 時只留那一筆（編輯舊內容時，它目前掛著的分類），
 * 傳 `true` 時全部留著（清單頁的篩選，要能找出掛在停用分類下的內容）。
 * 不留的話，下拉選單會因為選中值不在選項裡而顯示「請選擇」，必填就存不了檔。
 */
export function useCategories(type?: string, keep?: string | true) {
  const [, force] = useState(0)
  useEffect(() => {
    if (categoryCache) return
    const fn = () => force((n) => n + 1)
    listeners.add(fn)
    api.listAll('category').then((rows) => {
      categoryCache = rows
      listeners.forEach((l) => l())
    })
    return () => {
      listeners.delete(fn)
    }
  }, [])
  const all = categoryCache ?? []
  if (!type) return all
  return all.filter(
    (c) => c.categoryType === type && (c.isActive !== false || keep === true || (keep !== undefined && String(c.id) === keep)),
  )
}

/** 下拉選項的顯示名稱：停用的加註，提醒不要再拿它掛新內容 */
export function categoryOptionLabel(c: Row): string {
  const name = String(c.i18n?.zh?.name ?? c.id)
  return c.isActive === false ? `${name}（已停用）` : name
}

/* ── 非同步選項來源（給 select 的 optionsSource 與清單篩選用） ──────────── */

type SelectOption = { value: string; label: string }

/**
 * 選項來源登記表。新增來源：在 `OptionSource` 加代號、這裡補一個載入函式。
 * 與分類快取同一個模式：模組內快取＋監聽者，資料被改動時呼叫 `invalidateOptionSource` 讓畫面重抓。
 */
const OPTION_SOURCES: Record<OptionSource, () => Promise<SelectOption[]>> = {
  // 14 的「對象」：停用的帳號仍列出（檔案可能還掛著它），加註提醒不要再拿來掛新檔
  supplierAccounts: async () =>
    (await api.getSupplierAccountOptions()).map((a) => ({
      value: a.id,
      label: a.isActive ? a.companyName : `${a.companyName}（已停用）`,
    })),
}

const optionCache = new Map<OptionSource, SelectOption[]>()
const optionListeners = new Set<() => void>()

/** 來源的資料被改動（例：26 新增／改名／刪除帳號）之後呼叫，掛著的下拉選單會重抓。 */
export function invalidateOptionSource(source: OptionSource) {
  optionCache.delete(source)
  void OPTION_SOURCES[source]().then((opts) => {
    optionCache.set(source, opts)
    optionListeners.forEach((l) => l())
  })
}

/** 載入中或讀取失敗回 `null`（呼叫端要區分「還沒到」與「真的沒有」）。 */
export function useOptionSource(source: OptionSource | undefined): SelectOption[] | null {
  const [, force] = useState(0)
  useEffect(() => {
    if (!source) return
    const fn = () => force((n) => n + 1)
    optionListeners.add(fn)
    // 每次掛載都重抓一次：別的畫面可能剛改過資料，而且筆數很少
    void OPTION_SOURCES[source]()
      .then((opts) => {
        optionCache.set(source, opts)
        fn()
      })
      .catch(() => {
        /* 讀取失敗：維持舊快取或 null，下拉只剩固定選項 */
      })
    return () => {
      optionListeners.delete(fn)
    }
  }, [source])
  return source ? (optionCache.get(source) ?? null) : null
}

/** `nullLabel` 選項在 select 裡的值（真正存進資料的是 `null`） */
const NULL_OPTION = '__null__'

/* ── 標籤快取（給 tags 型欄位用；與分類同一個模式）─────── */
let tagCache: Row[] | null = null
const tagListeners = new Set<() => void>()

/**
 * 全部標籤（含停用的）。停用的標籤前台不顯示，但既有消息可能還掛著，
 * 編輯畫面要看得到才知道自己掛了什麼——只是不會出現在可新增的清單裡。
 */
export function useTags() {
  const [, force] = useState(0)
  useEffect(() => {
    if (tagCache) return
    const fn = () => force((n) => n + 1)
    tagListeners.add(fn)
    api.listAll('tag').then((rows) => {
      tagCache = rows
      tagListeners.forEach((l) => l())
    })
    return () => {
      tagListeners.delete(fn)
    }
  }, [])
  return tagCache ?? []
}

export function categoryName(id: unknown, locale: Locale = 'zh'): string {
  if (typeof id !== 'string') return ''
  const c = (categoryCache ?? []).find((x) => x.id === id)
  return c?.i18n?.[locale]?.name ?? id.split(':')[1] ?? ''
}

/* ── 富文本 ───────────────────────────────────────────── */

/**
 * docs §5.5 的白名單：p h2 h3 h4 strong em ul ol li a blockquote img figure figcaption br。
 * 禁止 script／iframe／style 與行內 style；貼上時清除樣式。
 * 前端這層是為了讓編輯者當下就看到結果，**伺服器端仍應二次 sanitize**（不信任前端）。
 *
 * 輸出一定是「一串區塊」：最外層只會是 p／h2／h3／h4／ul／ol／blockquote／figure。
 * 這是 H2／H3／段落能逐段套用的前提——2026-11-16 以前瀏覽器按 Enter 產生的 <div>
 * 不在白名單、被拆掉只留文字，結果整篇黏成一段，按 H3／引言就套到全文。
 */
const ALLOWED = new Set(['P', 'H2', 'H3', 'H4', 'STRONG', 'B', 'EM', 'I', 'UL', 'OL', 'LI', 'A', 'BLOCKQUOTE', 'IMG', 'FIGURE', 'FIGCAPTION', 'BR'])
/** 最外層允許的區塊；其餘（文字、粗體、連結、圖片…）會被收進 <p> */
const BLOCKS = new Set(['P', 'H2', 'H3', 'H4', 'UL', 'OL', 'BLOCKQUOTE', 'FIGURE'])
/** 連同內容整個丟掉（貼上 Word／網頁時會帶進來） */
const DROP = new Set(['SCRIPT', 'STYLE', 'META', 'LINK', 'TITLE', 'HEAD', 'NOSCRIPT', 'TEMPLATE', 'IFRAME', 'OBJECT', 'EMBED', 'SVG', 'XML', 'BUTTON', 'INPUT', 'SELECT', 'TEXTAREA'])
/** 換成白名單裡的對應標籤：H1 是頁面標題專用（一頁一個），內文的 H1 降為 H2 */
const RENAME: Record<string, string> = { H1: 'H2', H5: 'H4', H6: 'H4' }
/** 區塊容器：裡面還有區塊就拆掉，只有文字就變成一個段落 */
const CONTAINERS = new Set(['DIV', 'SECTION', 'ARTICLE', 'HEADER', 'FOOTER', 'MAIN', 'ASIDE', 'TR', 'DD', 'DT'])
const SAFE_HREF = /^(https?:|mailto:|tel:|\/|#)/i
const SAFE_SRC = /^(https?:|\/)/i

const hasBlock = (el: Element) => [...el.querySelectorAll('*')].some((d) => BLOCKS.has(d.tagName) || CONTAINERS.has(d.tagName))
const isBlank = (el: Element) => !el.textContent?.trim() && !el.querySelector('img')

function retag(el: Element, tag: string) {
  const next = el.ownerDocument.createElement(tag)
  next.append(...Array.from(el.childNodes))
  el.replaceWith(next)
  return next
}

export function sanitizeHtml(html: string): string {
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html')
  const root = doc.body.firstElementChild!

  // 註解（Word 的 <!--[if ...]-->）整個拿掉
  const comments = doc.createTreeWalker(root, NodeFilter.SHOW_COMMENT)
  const dead: Node[] = []
  while (comments.nextNode()) dead.push(comments.currentNode)
  dead.forEach((n) => n.parentNode?.removeChild(n))

  const walk = (node: Element) => {
    for (let child of [...node.children]) {
      const tag = child.tagName.toUpperCase()
      if (DROP.has(tag) || tag.includes(':')) {
        // o:p 之類 Office 命名空間標籤：只有空白就丟，有字就留字
        if (tag.includes(':') && child.textContent?.trim()) child.replaceWith(...Array.from(child.childNodes))
        else child.remove()
        continue
      }
      walk(child)
      // Google 文件會用 <b style="font-weight:normal"> 包住整份內容，不能當粗體
      if ((tag === 'B' || tag === 'STRONG') && /font-weight\s*:\s*(normal|[1-4]00)/i.test(child.getAttribute('style') ?? '')) {
        child.replaceWith(...Array.from(child.childNodes))
        continue
      }
      if (RENAME[tag]) child = retag(child, RENAME[tag])
      else if (CONTAINERS.has(tag)) {
        if (hasBlock(child)) {
          child.replaceWith(...Array.from(child.childNodes))
          continue
        }
        child = retag(child, 'P')
      } else if (!ALLOWED.has(child.tagName)) {
        // 不在白名單：保留文字內容，拿掉標籤本身
        child.replaceWith(...Array.from(child.childNodes))
        continue
      }
      for (const attr of [...child.attributes]) {
        const keep =
          (child.tagName === 'A' && ((attr.name === 'href' && SAFE_HREF.test(attr.value.trim())) || attr.name === 'target' || attr.name === 'rel')) ||
          (child.tagName === 'IMG' && ((attr.name === 'src' && SAFE_SRC.test(attr.value.trim())) || attr.name === 'alt'))
        if (!keep) child.removeAttribute(attr.name)
      }
    }
  }
  walk(root)

  // 最外層：連續的行內內容（文字、粗體、連結、圖片）收進同一個 <p>；空的段落／標題丟掉
  let para: Element | null = null
  for (const node of [...root.childNodes]) {
    const el = node.nodeType === Node.ELEMENT_NODE ? (node as Element) : null
    if (el && BLOCKS.has(el.tagName)) {
      para = null
      if (el.tagName !== 'FIGURE' && isBlank(el)) el.remove()
      continue
    }
    if (el?.tagName === 'BR') {
      // 區塊之間殘留的換行：結束目前段落
      para = null
      el.remove()
      continue
    }
    if (!el && !node.textContent?.trim() && !para) {
      node.parentNode?.removeChild(node)
      continue
    }
    if (!para) {
      para = doc.createElement('p')
      root.insertBefore(para, node)
    }
    para.appendChild(node)
  }
  for (const p of [...root.querySelectorAll(':scope > p')]) if (isBlank(p)) p.remove()

  return root.innerHTML
}

const escapeAttr = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const escapeText = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

function RichText({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  /** 最後一次送出去的值：外部 value 等於它就是自己剛改的，不要重設 DOM（否則游標會跳回開頭） */
  const emitted = useRef<string | null>(null)

  useEffect(() => {
    const el = ref.current
    if (!el || value === emitted.current) return
    // 外部載入的內容（含舊的、已經黏成一段的資料）先整理成一段一段的區塊再放進編輯區
    const clean = sanitizeHtml(value)
    el.innerHTML = clean
    emitted.current = value
  }, [value])

  const emit = () => {
    if (!ref.current) return
    const clean = sanitizeHtml(ref.current.innerHTML)
    emitted.current = clean
    onChange(clean)
  }
  const exec = (cmd: string, arg?: string) => {
    ref.current?.focus()
    document.execCommand(cmd, false, arg)
    emit()
  }
  /** 按 Enter 產生 <p> 而不是 <div>；空白編輯區先放一個段落，讓第一行也是獨立的一段 */
  const onFocus = () => {
    document.execCommand('defaultParagraphSeparator', false, 'p')
    const el = ref.current
    if (el && !el.textContent?.trim() && !el.querySelector('img')) {
      el.innerHTML = '<p><br></p>'
      const range = document.createRange()
      range.setStart(el.firstChild!, 0)
      range.collapse(true)
      const sel = window.getSelection()
      sel?.removeAllRanges()
      sel?.addRange(range)
    }
  }
  /** 工具列按鈕不搶焦點：選取範圍留在編輯區，按鈕才會套用到游標所在的那一段 */
  const keepFocus = (e: { preventDefault(): void }) => e.preventDefault()

  return (
    <div className="richtext">
      <div className="rt-bar" onMouseDown={keepFocus}>
        <button type="button" onClick={() => exec('formatBlock', 'h2')} title="大標 H2（文章的章節標題）">H2</button>
        <button type="button" onClick={() => exec('formatBlock', 'h3')} title="中標 H3">H3</button>
        <button type="button" onClick={() => exec('formatBlock', 'h4')} title="小標 H4">H4</button>
        <button type="button" onClick={() => exec('formatBlock', 'p')} title="段落">段落</button>
        <button type="button" onClick={() => exec('bold')} title="粗體"><b>B</b></button>
        <button type="button" onClick={() => exec('italic')} title="斜體"><i>I</i></button>
        <button type="button" onClick={() => exec('insertUnorderedList')} title="項目清單">• 清單</button>
        <button type="button" onClick={() => exec('insertOrderedList')} title="編號清單">1. 清單</button>
        <button type="button" onClick={() => exec('formatBlock', 'blockquote')} title="引言">引言</button>
        <button
          type="button"
          title="連結"
          onClick={() => {
            const url = prompt('連結網址')
            if (url) exec('createLink', url)
          }}
        >
          連結
        </button>
        <button
          type="button"
          title="插入圖片"
          onClick={() => {
            const url = prompt('圖片網址（正式站由上傳產生）')
            if (!url) return
            // execCommand('insertImage') 不能帶 alt，改插入整段 <img>；值要跳脫，免得 alt 裡的引號破壞標籤
            const alt = prompt('圖片替代文字 alt（描述圖片內容，供 SEO 與螢幕閱讀器使用）') ?? ''
            exec('insertHTML', `<img src="${escapeAttr(url)}" alt="${escapeAttr(alt.trim())}">`)
          }}
        >
          圖片
        </button>
        <span className="rt-tip">游標放在哪一段，按鈕就只套用到那一段；按 Enter 分段</span>
      </div>
      <div
        ref={ref}
        className="rt-body"
        contentEditable
        suppressContentEditableWarning
        onFocus={onFocus}
        onInput={emit}
        onBlur={emit}
        onClick={(e) => {
          // 點內文裡的圖片可以改 alt（舊內容插入時沒填 alt 的，也從這裡補）
          const img = e.target as HTMLElement
          if (img.tagName !== 'IMG') return
          const alt = prompt('圖片替代文字 alt', img.getAttribute('alt') ?? '')
          if (alt === null) return
          img.setAttribute('alt', alt.trim())
          emit()
        }}
        onPaste={(e) => {
          // 貼上 Word／網頁內容：清除樣式，但保留標題、段落、粗體、清單、連結的結構（docs §5.5）
          e.preventDefault()
          const html = e.clipboardData.getData('text/html')
          const text = e.clipboardData.getData('text/plain')
          const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
          if (html.trim()) {
            const clean = sanitizeHtml(html)
            // 只有一段的貼上（例如一句話）當成行內文字，不另起一段
            const single = /^<p>((?:(?!<\/?p>)[\s\S])*)<\/p>$/.exec(clean)
            document.execCommand('insertHTML', false, single ? single[1] : clean)
          } else if (lines.length > 1) {
            // 純文字：一行一段
            document.execCommand('insertHTML', false, lines.map((l) => `<p>${escapeText(l)}</p>`).join(''))
          } else {
            document.execCommand('insertText', false, text)
          }
          emit()
        }}
      />
    </div>
  )
}

/* ── 上傳 ─────────────────────────────────────────────── */

/**
 * 圖片／檔案欄位。
 *
 * **選好檔案不會馬上送出**：只收進 `pending-uploads` 的暫存區、拿一個 `blob:` URL
 * 當欄位值做本機預覽，真正的上傳在按下儲存時由 `resolvePendingUploads()` 一併處理
 * （理由見該模組的註解）。所以這裡不碰網路，只做選檔與本機檢查。
 */
function Uploader({
  field,
  value,
  onChange,
  onDownload,
}: {
  field: Field
  value: string
  onChange: (v: string) => void
  onDownload?: () => Promise<void>
}) {
  const [downloading, setDownloading] = useState(false)
  const isImage = field.type === 'image'
  const [warn, setWarn] = useState('')
  /** 暫存檔的值是 `blob:…/{uuid}`，切不出原始檔名——選檔時記下來給下面顯示用。 */
  const [pickedName, setPickedName] = useState('')

  // 私有檔案（供應商下載檔）存的是容器裡的雜湊檔名，對人沒有意義——已存檔的不顯示它
  const savedPrivate = Boolean(field.privateFile && value && !isPending(value))
  const fileName = isPending(value) ? pickedName : savedPrivate ? '已上傳的檔案' : value.split('/').pop() ?? ''

  const download = async () => {
    if (!onDownload) return
    setDownloading(true)
    try {
      await onDownload()
    } catch (err) {
      setWarn(err instanceof Error ? err.message : '下載失敗，請稍後再試。')
    } finally {
      setDownloading(false)
    }
  }

  // 兩種欄位的白名單與上限都不同，對應後端的兩個端點（upload／upload-file）
  const extensions = isImage ? IMAGE_EXTENSIONS : DOCUMENT_EXTENSIONS
  const maxBytes = isImage ? IMAGE_MAX_BYTES : DOCUMENT_MAX_BYTES

  const pick = () => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = extensions.join(',')
    input.onchange = () => {
      const file = input.files?.[0]
      if (!file) return

      // 上傳延到儲存才發生，格式與大小就得在這裡先擋——
      // 否則使用者填完整張表單、按了儲存才被退，前面的工都白做。
      const ext = file.name.slice(file.name.lastIndexOf('.')).toLowerCase()
      if (!extensions.includes(ext)) {
        return setWarn(`不支援的格式：${ext || file.name}。可接受 ${extensions.join('、')}。`)
      }
      if (file.size > maxBytes) {
        return setWarn(
          `檔案 ${(file.size / 1024 / 1024).toFixed(1)} MB，超過 ${maxBytes / 1024 / 1024}MB 上限。`,
        )
      }

      discardPending(value) // 改選別的檔案時，把上一個沒送出的釋放掉
      const preview = stagePending(file, isImage ? 'image' : 'file')
      setPickedName(file.name)
      onChange(preview)

      if (isImage) {
        // docs §3：超過建議尺寸不擋、只提醒
        const img = new Image()
        img.onload = () => setWarn(`已選擇 ${img.naturalWidth}×${img.naturalHeight}，按下儲存後才會上傳`)
        img.src = preview
      } else {
        setWarn(`已選擇 ${file.name}（${(file.size / 1024 / 1024).toFixed(1)} MB），按下儲存後才會上傳`)
      }
    }
    input.click()
  }

  /**
   * 必填欄位不給清空，只能「更換」——標成必填卻按得下移除，等於畫面自己違背自己的規則，
   * 而且存檔沒有任何一層會攔（存檔時的必填檢查是後來補的第二道，不是這裡的替代品）。
   * 還沒送出的暫存檔例外：那是使用者剛選錯檔，放棄選擇不會讓任何已存在的內容變空。
   */
  const canRemove = !field.required || isPending(value)

  const remove = () => {
    // 已經存過的檔案，按下儲存就會從系統刪掉（留著的話它仍取得自原本的網址）——
    // 那是不可復原的，所以在這裡先講。還沒送出的暫存檔沒有這回事，安靜清掉就好。
    const staged = isPending(value)

    discardPending(value)
    onChange('')
    setPickedName('')
    setWarn(staged ? '' : '按下儲存後，這個檔案會從系統刪除，無法復原')
  }

  return (
    <>
      <div className="uploader">
        {isImage ? (
          value ? (
            <img src={assetUrl(value)} alt="" />
          ) : (
            <div className="meta">尚未上傳</div>
          )
        ) : (
          <div className="meta">{value ? fileName : '尚未上傳檔案'}</div>
        )}
        <div style={{ minWidth: 0 }}>
          <div className="btn-row">
            <button type="button" className="btn btn-sm" onClick={pick}>
              {value ? '更換' : '上傳'}
            </button>
            {savedPrivate && onDownload && (
              <button type="button" className="btn btn-sm" disabled={downloading} onClick={() => void download()}>
                {downloading ? '下載中…' : '下載'}
              </button>
            )}
            {value && canRemove && (
              <button type="button" className="btn btn-sm btn-danger" onClick={remove}>
                移除
              </button>
            )}
          </div>
          {isImage && value && <div className="meta" style={{ marginTop: 6 }}>{fileName}</div>}
        </div>
      </div>
      {field.hint && <Hint text={field.hint} />}
      {warn && <div className="hint">{warn}</div>}
    </>
  )
}

/* ── 多圖欄位（15 頁面的「相簿照片」） ───────────────────── */

export type GalleryItem = { imagePath: string; imageAlt: string }

/** 與後端 PageGalleryPages.MaxImages 一致 */
const GALLERY_MAX = 20

/**
 * 多張圖＋各自的替代文字，可調順序。上傳規則與單張的 `Uploader` 相同：
 * 選檔只進暫存區，按下儲存才一併送出；拿掉已存過的圖，存檔後會從系統刪除。
 */
function GalleryField({
  value,
  onChange,
}: {
  value: unknown
  onChange: (v: GalleryItem[]) => void
}) {
  const items: GalleryItem[] = Array.isArray(value) ? (value as GalleryItem[]) : []
  const [warn, setWarn] = useState('')

  const pick = () => {
    const input = document.createElement('input')
    input.type = 'file'
    input.multiple = true
    input.accept = IMAGE_EXTENSIONS.join(',')
    input.onchange = () => {
      const files = [...(input.files ?? [])]
      const skipped: string[] = []
      const added: GalleryItem[] = []
      for (const file of files) {
        const ext = file.name.slice(file.name.lastIndexOf('.')).toLowerCase()
        if (!IMAGE_EXTENSIONS.includes(ext)) skipped.push(`${file.name}（格式不支援）`)
        else if (file.size > IMAGE_MAX_BYTES) skipped.push(`${file.name}（超過 ${IMAGE_MAX_BYTES / 1024 / 1024}MB）`)
        else if (items.length + added.length >= GALLERY_MAX) skipped.push(`${file.name}（最多 ${GALLERY_MAX} 張）`)
        else added.push({ imagePath: stagePending(file, 'image'), imageAlt: '' })
      }
      if (added.length) onChange([...items, ...added])
      setWarn(
        [added.length ? `已加入 ${added.length} 張，請填替代文字，按下儲存後才會上傳` : '', skipped.length ? `略過：${skipped.join('、')}` : '']
          .filter(Boolean)
          .join('｜'),
      )
    }
    input.click()
  }

  const move = (i: number, d: -1 | 1) => {
    const next = [...items]
    ;[next[i], next[i + d]] = [next[i + d], next[i]]
    onChange(next)
  }

  const remove = (i: number) => {
    const staged = isPending(items[i].imagePath)
    discardPending(items[i].imagePath)
    onChange(items.filter((_, j) => j !== i))
    setWarn(staged ? '' : '按下儲存後，拿掉的照片會從系統刪除，無法復原')
  }

  const setAlt = (i: number, alt: string) => onChange(items.map((x, j) => (j === i ? { ...x, imageAlt: alt } : x)))

  return (
    <>
      <div className="gallery">
        {items.length === 0 && <div className="meta">尚未上傳照片——前台這一區不會顯示</div>}
        {items.map((it, i) => (
          <div className="gallery-item" key={it.imagePath}>
            <img src={assetUrl(it.imagePath)} alt="" />
            <div className="gallery-body">
              <input
                value={it.imageAlt}
                maxLength={200}
                placeholder="替代文字（必填），例如 NTI factory floor"
                onChange={(e) => setAlt(i, e.target.value)}
                className={it.imageAlt.trim() ? undefined : 'invalid'}
              />
              <div className="btn-row">
                <span className="meta">第 {i + 1} 張</span>
                <button type="button" className="btn btn-sm" disabled={i === 0} onClick={() => move(i, -1)} aria-label="往前">↑</button>
                <button type="button" className="btn btn-sm" disabled={i === items.length - 1} onClick={() => move(i, 1)} aria-label="往後">↓</button>
                <button type="button" className="btn btn-sm btn-danger" onClick={() => remove(i)}>移除</button>
              </div>
            </div>
          </div>
        ))}
        <div className="btn-row">
          <button type="button" className="btn btn-sm" onClick={pick} disabled={items.length >= GALLERY_MAX}>
            上傳照片（可多選）
          </button>
          <span className="meta">{items.length} / {GALLERY_MAX} 張</span>
        </div>
      </div>
      {/* 欄位說明由外層 FieldInput 統一印（只有 image／file 例外），這裡再印一次就會出現兩串 */}
      {warn && <div className="hint">{warn}</div>}
    </>
  )
}

/* ── 單一欄位 ─────────────────────────────────────────── */

export function FieldInput({
  field,
  value,
  onChange,
  error,
  onDownload,
}: {
  field: Field
  value: unknown
  onChange: (v: unknown) => void
  error?: string
  /** 私有檔案欄位（`privateFile`）已存檔時的下載動作；沒給（新增中）就只顯示檔名 */
  onDownload?: () => Promise<void>
}) {
  const str = typeof value === 'string' ? value : value == null ? '' : String(value)
  const categories = useCategories(field.categoryType, str || undefined)
  const sourceOptions = useOptionSource(field.optionsSource)
  const over = field.max ? str.length > field.max : false

  const label = (
    <label>
      {field.label}
      {field.required && <span className="req">*</span>}
      {field.max && (
        <span className={`counter ${over ? 'over' : ''}`}>
          {str.length} / {field.max}
        </span>
      )}
    </label>
  )

  const body = () => {
    switch (field.type) {
      case 'readonly':
        return <input value={str} readOnly disabled />
      case 'textarea':
        return <textarea value={str} onChange={(e) => onChange(e.target.value)} placeholder={field.placeholder} />
      case 'embed':
        return <textarea value={str} onChange={(e) => onChange(e.target.value)} style={{ fontFamily: 'ui-monospace, monospace', fontSize: 12 }} />
      case 'email-list':
        return <input value={str} onChange={(e) => onChange(e.target.value)} placeholder="a@example.com, b@example.com" />
      case 'richtext':
        return <RichText value={str} onChange={onChange} />
      case 'image':
      case 'file':
        return <Uploader field={field} value={str} onChange={onChange} onDownload={onDownload} />
      case 'switch':
        return (
          <label className="switch">
            <input type="checkbox" checked={Boolean(value)} onChange={(e) => onChange(e.target.checked)} />
            <span className="track" />
            <span style={{ fontSize: 12.5 }}>{value ? '開啟' : '關閉'}</span>
          </label>
        )
      case 'select': {
        const options =
          field.options ??
          (field.optionsSource ? (sourceOptions ?? []) : categories.map((c) => ({ value: c.id, label: categoryOptionLabel(c) })))
        // null 是正式選項（nullLabel）；undefined／空字串才是「尚未選擇」
        const current = field.nullLabel && value === null ? NULL_OPTION : str
        return (
          <select
            value={current}
            onChange={(e) => {
              const v = e.target.value
              if (v === NULL_OPTION) onChange(null)
              else onChange(field.numeric && v !== '' ? Number(v) : v)
            }}
          >
            <option value="">請選擇</option>
            {field.nullLabel && <option value={NULL_OPTION}>{field.nullLabel}</option>}
            {options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        )
      }
      case 'tags':
        return <TagPicker value={value} onChange={onChange} />
      case 'gallery':
        return <GalleryField value={value} onChange={onChange} />
      case 'date':
        return <input type="date" value={str} onChange={(e) => onChange(e.target.value)} />
      case 'number':
        return <input type="number" value={str} onChange={(e) => onChange(e.target.value)} />
      case 'youtube':
        return (
          <>
            <input
              value={str}
              onChange={(e) => onChange(extractYoutubeId(e.target.value))}
              placeholder="https://www.youtube.com/watch?v=… 或直接貼 ID"
            />
            {str && (
              <div className="uploader" style={{ marginTop: 8 }}>
                <img src={`https://img.youtube.com/vi/${str}/hqdefault.jpg`} alt="" />
                <div className="meta">影片 ID：{str}</div>
              </div>
            )}
          </>
        )
      default:
        return <input value={str} onChange={(e) => onChange(e.target.value)} placeholder={field.placeholder} />
    }
  }

  return (
    <div className="field">
      {label}
      {field.tag ? (
        <div className="htag-row">
          <HeadingTagBadge tag={field.tag} note={field.tagNote} />
          {body()}
        </div>
      ) : (
        body()
      )}
      {field.hint && field.type !== 'image' && field.type !== 'file' && <Hint text={field.hint} />}
      {over && <div className="err">超過建議長度 {field.max} 字，搜尋結果可能被截斷。</div>}
      {field.pattern && str && !field.pattern.re.test(str) && <div className="err">{field.pattern.message}</div>}
      {error && <div className="err">{error}</div>}
    </div>
  )
}

/** 欄位前的「H1」「H3」小標：這格的字在前台是哪個標題元素 */
export function HeadingTagBadge({ tag, note }: { tag: HeadingTag; note?: string }) {
  return (
    <span className="htag" title={note ?? `前台以 <${tag}> 標題呈現`}>
      {tag.toUpperCase()}
    </span>
  )
}

/** 貼完整網址時自動抽出 ID（docs 單元 05） */
export function extractYoutubeId(input: string): string {
  const m =
    // 與後端 AdminSettingHandler.YoutubeId 同一條規則
    /(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/|vi?\/)|youtu\.be\/)([\w-]{6,20})/.exec(input) ??
    /^([\w-]{6,})$/.exec(input.trim())
  return m ? m[1] : input.trim()
}

/**
 * 標籤多選（單元 04 消息的「標籤」欄位）。
 *
 * 值是標籤 id 的陣列。用勾選晶片而不是 `<select multiple>`：後者在 macOS 上要按住
 * ⌘ 才能複選，客戶那邊的編輯不會知道，實測會變成「每點一個就取消上一個」。
 *
 * 停用中的標籤只有在這篇已經掛著時才出現（灰底），避免編輯把新消息掛到
 * 前台看不見的標籤上——那會做出一個永遠 404 的封存頁連結。
 */
function TagPicker({ value, onChange }: { value: unknown; onChange: (v: unknown) => void }) {
  const tags = useTags()
  const selected = Array.isArray(value) ? value.map(String) : []

  const visible = tags.filter((t) => t.isActive !== false || selected.includes(t.id))

  if (tags.length === 0) {
    return <Hint text="尚未建立任何標籤。請先到「25 · 消息標籤」新增。" />
  }

  const toggle = (id: string) => {
    onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id])
  }

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
      {visible.map((t) => {
        const on = selected.includes(t.id)
        const off = t.isActive === false
        return (
          <button
            key={t.id}
            type="button"
            className={`btn btn-sm${on ? ' btn-primary' : ''}`}
            title={off ? '此標籤已停用，前台不會顯示' : `/news/tag/${String(t.slug ?? '')}`}
            style={off ? { opacity: 0.55 } : undefined}
            onClick={() => toggle(t.id)}
          >
            {on ? '✓ ' : ''}
            {String(t.i18n?.zh?.name ?? t.slug ?? t.id)}
            {off ? '（停用）' : ''}
          </button>
        )
      })}
    </div>
  )
}
