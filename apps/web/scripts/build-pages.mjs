/**
 * 一次性 codegen：把 mockup/*.html 的頁面主體（</header> 到 <footer> 之間）
 * 機械式轉成 src/app/[locale]/<slug>/page.tsx。
 *
 * 目的是「版面一模一樣」——不重寫結構、不換 class、不動文案，
 * 只做 HTML→JSX 的語法轉換與連結／素材路徑的重寫。
 * 重跑會覆蓋既有頁面；之後若改為手動維護頁面內容，請停用本腳本。
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const mockupDir = path.resolve(root, '../../mockup')
const appDir = path.join(root, 'src/app/[locale]')

/** HTML 屬性 → JSX 屬性 */
const ATTR_MAP = {
  class: 'className',
  for: 'htmlFor',
  tabindex: 'tabIndex',
  colspan: 'colSpan',
  rowspan: 'rowSpan',
  maxlength: 'maxLength',
  minlength: 'minLength',
  readonly: 'readOnly',
  novalidate: 'noValidate',
  autocomplete: 'autoComplete',
  autofocus: 'autoFocus',
  allowfullscreen: 'allowFullScreen',
  referrerpolicy: 'referrerPolicy',
  frameborder: 'frameBorder',
  srcset: 'srcSet',
  playsinline: 'playsInline',
  autoplay: 'autoPlay',
  crossorigin: 'crossOrigin',
  enctype: 'encType',
  usemap: 'useMap',
  contenteditable: 'contentEditable',
  spellcheck: 'spellCheck',
  // SVG
  'stroke-width': 'strokeWidth',
  'stroke-linecap': 'strokeLinecap',
  'stroke-linejoin': 'strokeLinejoin',
  'stroke-dasharray': 'strokeDasharray',
  'stroke-dashoffset': 'strokeDashoffset',
  'stroke-opacity': 'strokeOpacity',
  'fill-rule': 'fillRule',
  'fill-opacity': 'fillOpacity',
  'clip-rule': 'clipRule',
  'clip-path': 'clipPath',
  'stop-color': 'stopColor',
  'stop-opacity': 'stopOpacity',
  'text-anchor': 'textAnchor',
  'font-family': 'fontFamily',
  'font-size': 'fontSize',
  'font-weight': 'fontWeight',
  viewbox: 'viewBox',
  preserveaspectratio: 'preserveAspectRatio',
}

/** React 型別要求數值的屬性 */
const NUMERIC = new Set(['rows', 'cols', 'size', 'span', 'start', 'maxLength', 'minLength', 'tabIndex', 'colSpan', 'rowSpan'])

const VOID = new Set([
  'img', 'br', 'hr', 'input', 'meta', 'link', 'source', 'area',
  'base', 'col', 'embed', 'param', 'track', 'wbr',
])

/** 行內元素：兩個行內標籤間的換行空白，HTML 會收斂成一個空格，JSX 卻整段吃掉 */
const INLINE = new Set([
  'a', 'span', 'b', 'i', 'em', 'strong', 'small', 'sub', 'sup', 'u', 's',
  'svg', 'img', 'button', 'label', 'input', 'select', 'textarea', 'code', 'abbr', 'time', 'br',
])

/** mockup 相對連結 → 站內路由（不含語系前綴） */
function toRoute(href) {
  const m = /^([\w-]+)\.html(#.*)?$/.exec(href)
  if (!m) return null
  const [, name, hash = ''] = m
  return name === 'index' ? (hash ? '/' + hash : '/') : `/${name}${hash}`
}

function styleToObject(css) {
  const props = css
    .split(';')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((decl) => {
      const i = decl.indexOf(':')
      const rawName = decl.slice(0, i).trim()
      const value = decl.slice(i + 1).trim()
      const name = rawName.startsWith('--')
        ? `'${rawName}'`
        : rawName.replace(/-([a-z])/g, (_, c) => c.toUpperCase())
      return `${name}: ${JSON.stringify(value)}`
    })
  return `{{ ${props.join(', ')} }}`
}

function parseAttrs(str) {
  const out = []
  const re = /([:@a-zA-Z_][\w:.\-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g
  let m
  while ((m = re.exec(str))) {
    const value = m[2] !== undefined ? m[2] : m[3] !== undefined ? m[3] : m[4]
    out.push([m[1], value])
  }
  return out
}

function convertTag(tagName, attrStr, selfClosing, ctx) {
  const parts = []
  for (const [rawName, value] of parseAttrs(attrStr)) {
    const lower = rawName.toLowerCase()
    const name =
      ATTR_MAP[lower] ??
      (lower.startsWith('data-') || lower.startsWith('aria-') ? lower : rawName)

    if (value === undefined) {
      parts.push(name) // 布林屬性：hidden / open / required …
      continue
    }
    if (name === 'style') {
      parts.push('style=' + styleToObject(value))
      continue
    }
    if (name === 'href') {
      const route = toRoute(value)
      if (route !== null) {
        ctx.usesLocale = true
        parts.push('href={l(' + JSON.stringify(route) + ')}')
      } else if (value.startsWith('assets/')) {
        ctx.usesMedia = true
        parts.push('href={mediaUrl(' + JSON.stringify('/' + value) + ')}')
      } else {
        parts.push('href=' + JSON.stringify(value))
      }
      continue
    }
    if (name === 'src' || name === 'data-img') {
      // 素材一律走 mediaUrl：正式站指向 Blob，本機未設 base 時原樣輸出 /assets/...
      if (value.startsWith('assets/')) {
        ctx.usesMedia = true
        parts.push(name + '={mediaUrl(' + JSON.stringify('/' + value) + ')}')
      } else {
        parts.push(name + '="' + value + '"')
      }
      continue
    }
    if (NUMERIC.has(name) && /^\d+$/.test(value)) {
      parts.push(name + '={' + value + '}')
      continue
    }
    parts.push(name + '="' + value + '"')
  }

  const jsxName = tagName === 'a' ? 'A' : tagName
  if (jsxName === 'A') ctx.usesA = true
  const close = VOID.has(tagName) || selfClosing ? ' />' : '>'
  return '<' + jsxName + (parts.length ? ' ' + parts.join(' ') : '') + close
}

/** 把一段 HTML 轉成 JSX（保留原始換行與縮排） */
function htmlToJsx(html, ctx) {
  html = html.replace(/<!--([\s\S]*?)-->/g, (_, c) => '{/*' + c.replace(/\*\//g, '*\\/') + '*/}')

  const tokens = []
  const tagRe = /<(\/?)([a-zA-Z][\w-]*)((?:"[^"]*"|'[^']*'|[^>"'])*?)(\/?)>/g
  let last = 0
  let m
  while ((m = tagRe.exec(html))) {
    if (m.index > last) tokens.push({ type: 'text', value: html.slice(last, m.index) })
    tokens.push({
      type: 'tag',
      closing: m[1] === '/',
      name: m[2],
      attrs: m[3],
      selfClosing: m[4] === '/',
    })
    last = m.index + m[0].length
  }
  if (last < html.length) tokens.push({ type: 'text', value: html.slice(last) })

  const SPACE = "{' '}"
  const out = []
  tokens.forEach((t, i) => {
    if (t.type === 'tag') {
      out.push(
        t.closing
          ? '</' + (t.name === 'a' ? 'A' : t.name) + '>'
          : convertTag(t.name, t.attrs, t.selfClosing, ctx),
      )
      return
    }
    if (/^\s*$/.test(t.value) && t.value.includes('\n')) {
      const prev = tokens[i - 1]
      const next = tokens[i + 1]
      const side = (tok, closing) =>
        tok && tok.type === 'tag' && tok.closing === closing && INLINE.has(tok.name)
      if (side(prev, true) && side(next, false)) {
        out.push(SPACE + t.value)
        return
      }
    }
    out.push(t.value)
  })
  return out.join('')
}

/** 每頁需要的行為元件（對照 mockup 各頁 inline script） */
const BEHAVIORS = {
  index: [['HeroSlider', '@/components/behaviors/HeroSlider']],
  facility: [['FacilityExplorer', '@/components/behaviors/FacilityExplorer']],
  'printing-solutions': [['ProductShowcase', '@/components/behaviors/ProductShowcase']],
  faq: [['FaqFilter', '@/components/behaviors/FaqFilter']],
  'printing-projects': [['ProjectFilter', '@/components/behaviors/ProjectFilter']],
  contact: [['PageForm', '@/components/behaviors/PageForm']],
  'get-a-quote': [['PageForm', '@/components/behaviors/PageForm']],
}

const HEAD_ENTITIES = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'",
  mdash: '—', ndash: '–', nbsp: ' ', hellip: '…',
  rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“',
  trade: '™', reg: '®', copy: '©', times: '×',
}

const decodeEntities = (s) =>
  s === undefined
    ? undefined
    : s
        .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
        .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
        .replace(/&([a-zA-Z][a-zA-Z0-9]*);/g, (m, name) => HEAD_ENTITIES[name] ?? m)

function extract(html) {
  const headEnd = html.indexOf('</header>') + '</header>'.length
  const footStart = html.indexOf('<footer')
  if (headEnd < 9 || footStart < 0) throw new Error('找不到 header/footer 邊界')
  // <head> 的文字進的是 JS 字串（metadata），不是 JSX，所以實體要在這裡解掉——
  // 留著 &amp; 會被 React 再跳脫一次，標題就變成 "…Packaging &amp;amp; Printing…"
  const title = decodeEntities(/<title>([\s\S]*?)<\/title>/.exec(html)?.[1].trim() ?? '')
  const desc = decodeEntities(/<meta\s+name="description"\s+content="([\s\S]*?)"\s*\/?>/.exec(html)?.[1].trim())
  return {
    title,
    desc,
    body: html.slice(headEnd, footStart).replace(/^\n/, '').replace(/\s+$/, ''),
  }
}

/**
 * 已改為手動維護的頁面：它們在寫死的 mockup 內容之外，另外接了 CMS
 * （`{cms?.length ? <元件/> : 原本內容}`；contact 接的是網站設定，形式相同）。
 * 重跑本腳本會把那些接線洗掉，
 * 所以一律跳過——檔頭那句「之後若改為手動維護頁面內容，請停用本腳本」
 * 就是指這件事，只是現在是逐頁停用而不是整支停用。
 *
 * 要重新從 mockup 產生某一頁，先把它從這份清單移除，產完再手動接回 CMS。
 */
/**
 * 會在瀏覽器端用寫死的清單重畫文字的行為元件：要把後台「頁面文字」的覆寫傳進去，
 * 否則覆寫只在剛載入時看得到，一互動就變回原文（2026-11-13 稽核 A8）。
 */
const OVERRIDE_AWARE = new Set(['FacilityExplorer'])

const HAND_MAINTAINED = new Set([
  'index',                  // Hero／認證牆／客戶 logo
  'news',                   // 消息列表
  'printing-projects',      // 案例格線
  'blog',                   // 影片
  'faq',                    // 問答與分組
  'printing-trends',        // 趨勢清單（卡片連到 /printing-trends/{slug}）
  'careers',                // 職缺
  'about-certifications',   // 認證牆
  'contact',                // 公司資訊（網站設定 21，非內容單元）
  'get-a-quote',            // 業務信箱（網站設定 company.email）
  'supplier-area',          // 公告／規範／下載
  'facility-pre-press', 'facility-eco-printing', 'facility-post-press', 'facility-quality',
  'colorbox', 'cardboard', 'uv-printing', 'other-printing',   // 品項卡＋h1／副標／介紹
  'printing-solutions',     // Products 輪播吃 02 品項卡（2026-11-11）
  'privacy-legal',          // 後台內文（HasRichBody）
  'green-carbon',           // 績效表（08c）
  'green-esg',              // 永續目標表（08d）
  'differences', 'about-difference', 'about-benefits', 'facility-tour',   // 頁面文字覆寫（about-certifications 已在上面）
])

/**
 * 路徑 → pageKey（`lib/pages.ts` 的 PAGE_KEY_BY_PATH，直接從原始檔抽，免得兩份對照表漂移）。
 * 有 pageKey 的頁一律接上後台「頁面文字」的覆寫：`getPage` 取 `texts` 傳進 `<T overrides>`。
 * 接線寫在產生器裡，重跑本腳本不會把它洗掉。沒有 pageKey 的頁（12 篇示範消息）照舊。
 */
const PAGE_KEYS = Object.fromEntries(
  [...readFileSync(path.join(root, 'src/lib/pages.ts'), 'utf8')
    .matchAll(/^\s*'(\/[^']*)':\s*'([^']+)',/gm)].map((m) => [m[1], m[2]]),
)

const files = readdirSync(mockupDir).filter((f) => f.endsWith('.html')).sort()
let count = 0
let skipped = 0
for (const file of files) {
  const slug = file.replace(/\.html$/, '')

  if (HAND_MAINTAINED.has(slug)) {
    skipped++
    continue
  }
  const isHome = slug === 'index'
  const routePath = isHome ? '/' : '/' + slug
  const { title, desc, body } = extract(readFileSync(path.join(mockupDir, file), 'utf8'))

  const ctx = { usesA: false, usesLocale: false, usesMedia: false }
  const pageKey = PAGE_KEYS[routePath]
  let jsx = htmlToJsx(body, ctx)
    .split('\n')
    .map((line) => (line.trim() ? '      ' + line : line))
    .join('\n')

  // 頂部橫幅接後台（單元 15「頂部橫幅」，後端 PageBannerPages）：只換緊接 header 的那一張，
  // 頁中段的 .fac-banner 在下面另外接。沒接 API 時 bannerSrc 回的就是原本的 mediaUrl(...)；
  // 接了 API 但後台沒傳圖，PageBanner 整個區塊不渲染
  const bannerRe = /<section className="fac-banner"><img src=\{mediaUrl\(("[^"]+")\)\} alt=("[^"]*") \/><\/section>/
  const usesBanner = Boolean(pageKey) && /^\s*<section className="fac-banner"><img src=\{mediaUrl\(/.test(jsx)
  if (usesBanner) {
    jsx = jsx.replace(bannerRe, '<PageBanner src={bannerSrc(page, $1)} alt=$2 />')
    ctx.usesMedia = jsx.includes('mediaUrl(')
  }

  // 中段橫幅接後台（單元 15「中段橫幅 1～4」，後端 PageMidBannerPages）：頁中段的 .fac-banner.reveal
  // 依出現順序編號。張數要與後端一致，對不上時後台的種子產生器（build-seed.mjs）會直接報錯。
  // 外框不一定是 <section class="fac-banner reveal">：printing-solutions 是 <div class="fac-banner reveal mt-m">、
  // .fullbleed.tour-photo 是 facility 的工廠導覽照（2026-12-11 已移除）的外框，原樣帶進 as／className
  let midCount = 0
  if (pageKey) {
    jsx = jsx.replace(
      /<(section|div) className="((?:fac-banner|fullbleed tour-photo) reveal[^"]*)"><img src=\{mediaUrl\(("[^"]+")\)\} alt=("[^"]*")((?: [\w-]+="[^"]*")*) \/><\/\1>/g,
      (_, tag, cls, src, alt, rest) =>
        `<PageMidBanner src={midBannerSrc(page, ${++midCount}, ${src})} alt=${alt}${rest}` +
        `${tag === 'div' ? ' as="div"' : ''}${cls === 'fac-banner reveal' ? '' : ` className="${cls}"`} />`,
    )
    ctx.usesMedia = jsx.includes('mediaUrl(')
  }
  const usesMid = midCount > 0

  const behaviors = BEHAVIORS[slug] ?? []
  const imports = [
    "import type { Metadata } from 'next'",
    "import { T } from '@/lib/t'",
    ...(pageKey ? [`import { ${usesBanner ? 'bannerSrc, ' : ''}getPage${usesMid ? ', midBannerSrc' : ''} } from '@/lib/api'`] : []),
    ...(usesBanner || usesMid
      ? [`import { ${[usesBanner && 'PageBanner', usesMid && 'PageMidBanner'].filter(Boolean).join(', ')} } from '@/components/cms'`]
      : []),
    ...(ctx.usesA ? ["import { A } from '@/components/A'"] : []),
    ...(ctx.usesMedia ? ["import { mediaUrl } from '@/lib/media'"] : []),
    ...behaviors.map(([name, from]) => `import { ${name} } from '${from}'`),
    ctx.usesLocale
      ? "import { pageMetadata, withLocale, type Locale } from '@/lib/i18n'"
      : "import { pageMetadata, type Locale } from '@/lib/i18n'",
    ...(isHome ? ["import '../home.css'"] : []),
  ].join('\n')

  const metaLiteral = [
    'title: ' + JSON.stringify(title),
    ...(desc ? ['description: ' + JSON.stringify(desc)] : []),
  ].join(',\n    ')

  const pageLine = pageKey
    ? '  // 後台「頁面文字」的覆寫（單元 15）；沒接 API 或沒改過就是 undefined，照 mockup 原文\n'
      + `  const page = await getPage(locale, ${JSON.stringify(pageKey)})\n`
    : ''
  const tOpen = pageKey ? '<T locale={locale} overrides={page?.texts}>' : '<T locale={locale}>'
  const localeLine = ctx.usesLocale ? '  const l = withLocale(locale)\n' : ''
  const behaviorTags = behaviors.length
    ? behaviors.map(([name]) => '      <' + name + (OVERRIDE_AWARE.has(name) && pageKey ? ' overrides={page?.texts}' : '') + ' />').join('\n') + '\n'
    : ''

  const src = `${imports}

type Props = { params: Promise<{ locale: Locale }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params
  return pageMetadata(locale, ${JSON.stringify(routePath)}, {
    ${metaLiteral},
  })
}

export default async function Page({ params }: Props) {
  const { locale } = await params
${pageLine}${localeLine}  return (
    ${tOpen}
${jsx}
${behaviorTags}    </T>
  )
}
`

  const dir = isHome ? appDir : path.join(appDir, slug)
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
  writeFileSync(path.join(dir, 'page.tsx'), src)
  count++
}
console.log(`已產生 ${count} 個頁面 → ${appDir}` + `，跳過 ${skipped} 頁（已接 CMS，見 HAND_MAINTAINED）`)

/* ────────────────────────────────────────────────────────────────────────────
 * 衍生資料：路由表與麵包屑
 *
 * 這兩份也是「從 mockup 機械式產生」，不是手寫清單——sitemap 與 BreadcrumbList
 * 結構化資料都吃它們。跟頁面不同的是**連 HAND_MAINTAINED 的 16 頁也要收**：
 * 那些頁面只是內容改為手動維護，路由與麵包屑仍然來自 mockup。
 * ──────────────────────────────────────────────────────────────────────────── */

/** mockup 的相對連結 → 正式站路由（不含語系前綴） */
const hrefToRoute = (href) => {
  const name = href.replace(/\.html$/, '')
  return name === 'index' ? '/' : '/' + name
}

/**
 * 讀 zh.ts 的字典，麵包屑的中文標籤直接在產生時查好，執行期不必再翻譯。
 *
 * 字典裡有整行的 `//` 註解與空行（分段用），JSON 不吃，所以先剝掉再 parse。
 * 只剝**整行就是註解**的那種：`//` 也會出現在值裡（網址），不能無差別砍。
 */
function loadZh() {
  const src = readFileSync(path.join(root, 'src/lib/zh.ts'), 'utf8')
  const body = src
    .slice(src.indexOf('= {') + 2, src.lastIndexOf('}') + 1)
    .split('\n')
    .filter((line) => line.trim() && !line.trim().startsWith('//'))
    .join('\n')
  try {
    return JSON.parse(body.replace(/,(\s*})$/, '$1'))
  } catch (e) {
    throw new Error(`zh.ts 不是單純的物件字面值，無法解析：${e.message}`)
  }
}

const ZH = loadZh()
const routes = []
const crumbs = []

for (const file of files) {
  const slug = file.replace(/\.html$/, '')
  routes.push(slug === 'index' ? '/' : '/' + slug)

  const html = readFileSync(path.join(mockupDir, file), 'utf8')
  const m = /<div class="crumb[^"]*"[^>]*>([\s\S]*?)<\/div>/.exec(html)
  if (!m) continue // 沒有可見麵包屑的頁面就不發 BreadcrumbList（結構化資料要對得上畫面）

  const trail = []
  const itemRe = /<a href="([^"]+)"[^>]*>([\s\S]*?)<\/a>|<b>([\s\S]*?)<\/b>/g
  let item
  while ((item = itemRe.exec(m[1]))) {
    const en = decodeEntities((item[2] ?? item[3]).replace(/<[^>]+>/g, '').trim())
    trail.push({ en, zh: ZH[en] ?? en, ...(item[1] ? { path: hrefToRoute(item[1]) } : {}) })
  }
  crumbs.push([slug === 'index' ? '/' : '/' + slug, trail])
}

writeFileSync(
  path.join(root, 'src/lib/routes.ts'),
  `/**
 * 公開站的全部靜態路由（不含語系前綴），由 scripts/build-pages.mjs 從 mockup 產生。
 * sitemap.ts 吃這份——手寫清單遲早會跟 mockup 脫節。
 */
export const ROUTES: readonly string[] = [
${routes.map((r) => `  ${JSON.stringify(r)},`).join('\n')}
]
`,
)

writeFileSync(
  path.join(root, 'src/lib/breadcrumbs.ts'),
  `/**
 * 各頁的麵包屑，由 scripts/build-pages.mjs 從 mockup 的 \`.crumb\` 產生。
 *
 * 只收**畫面上真的有麵包屑**的頁面（${crumbs.length}／${routes.length} 頁）——BreadcrumbList
 * 結構化資料必須對得上可見內容，替沒有麵包屑的頁面憑空生一條是違反 Google 規範的。
 * 中文在產生時就查好 zh.ts（查不到落回英文），執行期不需要字典。
 */
export type Crumb = { en: string; zh: string; path?: string }

export const BREADCRUMBS: Record<string, Crumb[]> = {
${crumbs
  .map(
    ([route, trail]) =>
      `  ${JSON.stringify(route)}: [\n` +
      trail.map((c) => `    ${JSON.stringify(c)},`).join('\n') +
      `\n  ],`,
  )
  .join('\n')}
}
`,
)
console.log(`已產生 src/lib/routes.ts（${routes.length} 條路由）與 src/lib/breadcrumbs.ts（${crumbs.length} 頁有麵包屑）`)
