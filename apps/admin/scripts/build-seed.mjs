/**
 * 產生後台 mock 的種子資料 → src/api/seed.generated.ts
 *
 * 兩個來源，都是專案裡既有的權威檔案，不憑空捏內容：
 *   db/seed/*.sql   分類、29 筆固定頁、4 筆方案 —— 與正式資料庫種子同一份
 *   mockup/*.html   新聞、案例、FAQ、認證、客戶、設備、職缺… —— 客戶定案的實際內容
 *   db/content/210_legacy_redirects.csv  舊站 301 對照 —— 與前台 middleware 同一份
 *
 * 目的是讓後台一打開就是「這個站真正的內容」，客戶驗收時看得懂自己在改什麼。
 * 之後接上 /api/v1/admin/* 就不再需要這份種子。
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const repo = path.resolve(root, '../..')
const mockup = path.join(repo, 'mockup')
const dbSeed = path.join(repo, 'db/seed')
const dbContent = path.join(repo, 'db/content')

const read = (p) => readFileSync(p, 'utf8')
const readMockup = (f) => read(path.join(mockup, f))

/** HTML 實體 → 文字（種子資料存純文字，顯示時再交給 React escape） */
const ENT = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
  mdash: '—', ndash: '–', hellip: '…', rsquo: '’', lsquo: '‘',
  rdquo: '”', ldquo: '“', times: '×', middot: '·', trade: '™',
  reg: '®', copy: '©', Uuml: 'Ü', uuml: 'ü', le: '≤', ge: '≥',
  rsaquo: '›', laquo: '«', raquo: '»',
}
const decode = (s) =>
  s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&([a-zA-Z][a-zA-Z0-9]*);/g, (m, n) => ENT[n] ?? m)
const text = (s) => decode(String(s).replace(/<[^>]*>/g, '')).replace(/\s+/g, ' ').trim()
const asset = (src) => '/' + String(src).replace(/^assets\//, 'assets/')

/* ── db/seed：分類 ─────────────────────────────────────── */
/* 停用的分類（與 db/seed/120_category.sql 檔尾的 UPDATE、後端 SeedData 的 IsActive 一致） */
const INACTIVE_CATEGORIES = new Set(['Facility:tour'])

function categories() {
  const sql = read(path.join(dbSeed, '120_category.sql'))
  const re = /\('(\w+)','([\w-]+)',\s*(\d+),\s*N'([^']*)',\s*N'([^']*)'\)/g
  const rows = []
  let m
  while ((m = re.exec(sql))) {
    rows.push({
      id: `${m[1]}:${m[2]}`,
      categoryType: m[1],
      code: m[2],
      sortOrder: +m[3],
      isActive: !INACTIVE_CATEGORIES.has(`${m[1]}:${m[2]}`),
      i18n: { zh: { name: m[4] }, en: { name: m[5] } },
    })
  }
  // 認證頁清單的區塊（08b）＝認證分類：不在 db/seed，由 EF migration 建立（全新建庫時代號為 section-*），
  // 名稱＝前台目前顯示的大標（mockup 原文／zh.ts）
  for (const [code, sortOrder, en, zh] of CERT_SECTIONS)
    rows.push({ id: `Certification:section-${code}`, categoryType: 'Certification', code: `section-${code}`, sortOrder: 100 + sortOrder, isActive: true, i18n: { zh: { name: zh }, en: { name: en } } })
  return rows
}

const CERT_SECTIONS = [
  ['management', 10, 'Management Systems', '管理系統'],
  ['quality', 20, 'Colour & Print Quality Qualifications', '色彩與印刷品質資格'],
  ['material', 30, 'Paper & Inks', '紙材與油墨'],
  ['building', 40, 'Green Buildings', '廠房建築'],
  ['membership', 50, 'Memberships & Own Marks', '會員與自有標章'],
  ['award', 60, 'Awards', '獲獎肯定'],
  ['partner', 70, 'Partnerships', '合作夥伴'],
]

/* 有影片的固定頁 → [mockup 檔, 有影片的語系]（與後端 Api/Common/Constants.cs 的 PageVideoPages 一致）。
   影片分語系（PageI18n.YoutubeId）：工廠導覽只有中文版是影片，英文版是相簿——mockup（英文）
   因此已經沒有那支影片，改取關於我們的（兩頁的預設影片本來就是同一支，見前台 page.tsx 的 fallback）。
   正式資料庫的值由 EF migration PageVideo／PageVideoI18n 帶入；這裡只給 demo 用。 */
const VIDEO_PAGES = { 'about-hub': ['differences.html', ['zh', 'en']], 'facility-tour': ['differences.html', ['zh']] }

function pageVideo(pageKey) {
  const [file, langs] = VIDEO_PAGES[pageKey] ?? []
  if (!file) return {}
  const m = /<div class="video-frame[^"]*">\s*<iframe\b[^>]*?\ssrc="https:\/\/www\.youtube\.com\/embed\/([\w-]+)"/.exec(readMockup(file))
  if (!m) throw new Error(`抽不出 ${file} 的影片——mockup 的版面改了，請改 pageVideo() 的規則`)
  return { hasVideo: true, videoLangs: langs, youtubeIdByLang: Object.fromEntries(langs.map((l) => [l, m[1]])) }
}

/* 有相簿照片的固定頁 → [mockup 檔, 語系]（與後端 Api/Common/Constants.cs 的 PageGalleryPages 一致）。
   目前只有工廠導覽；mockup（英文）裡就是那個相簿（#tourGallery 的 .tg-item）。
   中文版（2026-11-13 起，影片下方）用同一批照片，替代文字換成 GALLERY_ALTS_ZH（順序與 mockup 一致）。
   正式資料庫的值由 EF migration PageGallery 與 db/content/330、380 帶入；這裡只給 demo 用。 */
// pageKey → [mockup 檔, 語系, 相簿所在的那一段（第一個擷取群組）]
const GALLERY_PAGES = {
  'facility-tour': ['facility-tour.html', ['zh', 'en'], /<div class="tour-gallery[^"]*" id="tourGallery">([\s\S]*?)<\/div>/],
  // 產業圖示下方的橫幅（2026-11-16 起可放多張，原本是中段橫幅的一格）
  projects: ['printing-projects.html', ['zh', 'en'], /<div class="indgrid[\s\S]*?<\/div>\s*<\/div>\s*((?:<div class="fac-banner[^"]*">[\s\S]*?<\/div>\s*)+)/],
}
const GALLERY_ALTS_ZH = {
  projects: ['NTI 包裝印刷作品集'],
  'facility-tour': [
    'NTI 總部大樓外觀', 'NTI 總部大樓夜景', '一樓大廳', '一樓大廳接待區', '一樓會議室', '二樓員工餐廳',
    '二樓辦公室', '二樓茶水間', '四樓作業室', '二樓印後加工區', '一樓裁紙區', '生產線上的平版印刷機',
  ],
}

function pageGallery(pageKey) {
  const [file, langs, frameRe] = GALLERY_PAGES[pageKey] ?? []
  if (!file) return {}
  const frame = frameRe.exec(readMockup(file))?.[1]
  if (!frame) throw new Error(`抽不出 ${file} 的相簿——mockup 的版面改了，請改 pageGallery() 的規則`)
  const items = [...frame.matchAll(/<img\b[^>]*?\ssrc="(assets\/[^"]+)"[^>]*?\salt="([^"]*)"/g)]
    .map((m) => ({ imagePath: asset(m[1]), imageAlt: decode(m[2]) }))
  const zhAlts = GALLERY_ALTS_ZH[pageKey] ?? []
  const byLang = {
    en: items,
    zh: items.map((it, i) => ({ ...it, imageAlt: zhAlts[i] ?? it.imageAlt })),
  }
  return { galleryLangs: langs, gallery: Object.fromEntries(langs.map((lang) => [lang, byLang[lang]])) }
}

/* 頂部有橫幅大圖的固定頁 → mockup 檔（與後端 Api/Common/Constants.cs 的 PageBannerPages 一致）。
   正式資料庫的值由 EF migration PageBanner 帶入；這裡只給 demo 用，值一樣取自 mockup。 */
const BANNER_PAGES = {
  'about-hub': 'differences.html', 'about-difference': 'about-difference.html',
  'about-benefits': 'about-benefits.html', 'about-certifications': 'about-certifications.html',
  facility: 'facility.html', 'facility-pre-press': 'facility-pre-press.html',
  'facility-eco-printing': 'facility-eco-printing.html', 'facility-post-press': 'facility-post-press.html',
  'facility-quality': 'facility-quality.html', 'facility-tour': 'facility-tour.html',
  solutions: 'printing-solutions.html', 'sustainability-hub': 'green-advantage.html',
  'green-our-advantage': 'green-our-advantage.html', 'green-carbon': 'green-carbon.html',
  'green-materials': 'green-materials.html', 'green-esg': 'green-esg.html',
  insights: 'insights.html', 'news-list': 'news.html',
  'industry-trends': 'printing-trends.html', careers: 'careers.html',
  projects: 'printing-projects.html',
}

function pageBanner(pageKey) {
  const file = BANNER_PAGES[pageKey]
  if (!file) return {}
  const m = /<\/header>\s*(?:<!--[\s\S]*?-->\s*)*<section class="fac-banner">\s*<img\b[^>]*?\ssrc="(assets\/[^"]+)"/.exec(readMockup(file))
  if (!m) throw new Error(`抽不出 ${file} 的頂部橫幅——mockup 的版面改了，請改 pageBanner() 的規則`)
  return { hasBanner: true, banner: asset(m[1]) }
}

/* 頁面中段有橫幅大圖的固定頁 → [mockup 檔, 張數]（與後端 PageMidBannerPages 一致）。
   正式資料庫的值由 EF migration PageMidBanner 帶入；這裡只給 demo 用，值一樣取自 mockup。
   中段那幾張是 `.fac-banner.reveal`（頂部那張沒有 reveal）（2026-12-11 前還有 facility 的 `.fullbleed.tour-photo.reveal`，該區塊已移除），
   外框可能是 section 或 div，依頁面由上而下對到 midBanner1～4（規則與 apps/web/scripts/build-pages.mjs 相同）。 */
const MID_BANNER_PAGES = {
  'about-hub': ['differences.html', 3], 'about-difference': ['about-difference.html', 1],
  'about-benefits': ['about-benefits.html', 1], 'about-certifications': ['about-certifications.html', 1],
  solutions: ['printing-solutions.html', 1],
  'facility-tour': ['facility-tour.html', 2], 'sustainability-hub': ['green-advantage.html', 4],
  'green-our-advantage': ['green-our-advantage.html', 2], 'green-carbon': ['green-carbon.html', 2],
  'green-materials': ['green-materials.html', 2], 'green-esg': ['green-esg.html', 2],
  // projects 那張 2026-11-16 起改為相簿（GALLERY_PAGES），可放多張
}

function pageMidBanners(pageKey) {
  const [file, count] = MID_BANNER_PAGES[pageKey] ?? []
  if (!file) return {}
  const srcs = [...readMockup(file).matchAll(/<(?:section|div) class="(?:fac-banner|fullbleed tour-photo) reveal[^"]*">\s*<img\b[^>]*?\ssrc="(assets\/[^"]+)"/g)].map((m) => m[1])
  if (srcs.length !== count) throw new Error(`${file} 的中段橫幅是 ${srcs.length} 張，MID_BANNER_PAGES 寫 ${count} 張——兩邊（與後端 PageMidBannerPages）要一起改`)
  return { midBannerCount: count, ...Object.fromEntries(srcs.map((src, i) => [`midBanner${i + 1}`, asset(src)])) }
}

/* ── db/seed：29 筆固定頁 ──────────────────────────────── */
function pages() {
  const sql = read(path.join(dbSeed, '140_page.sql'))
  const re = /\(\s*(\d+),'([\w-]+)',\s*N'([^']*)',\s*(\d),(\d),N'([^']*)'\)/g
  const rows = []
  let m
  while ((m = re.exec(sql))) {
    const { youtubeIdByLang, ...video } = pageVideo(m[2])
    rows.push({
      id: m[1],
      pageKey: m[2],
      path: m[3],
      hasRichBody: m[4] === '1',
      isIndexable: m[5] === '1',
      ...video,
      ...pageGallery(m[2]),
      ...pageBanner(m[2]),
      ...pageMidBanners(m[2]),
      sortOrder: +m[1],
      i18n: {
        zh: { slug: m[6], seoTitle: '', metaDescription: '', ...(youtubeIdByLang?.zh && { youtubeId: youtubeIdByLang.zh }) },
        en: { slug: m[6], seoTitle: '', metaDescription: '', ...(youtubeIdByLang?.en && { youtubeId: youtubeIdByLang.en }) },
      },
    })
  }
  return rows
}

/* ── db/seed + mockup：4 筆方案與其品項卡 ──────────────── */
function solutions() {
  const sql = read(path.join(dbSeed, '150_solution.sql'))
  const flat = sql.replace(/\s+/g, ' ')
  const re =
    /\((\d+),'([\w-]+)',\s*(\d+),\s*N'([^']*)',\s*N'([^']*)',\s*N'([^']*)',\s*N'([^']*)',\s*N'([^']*)',\s*N'([^']*)',\s*N'([^']*)'\)/g
  const rows = []
  let m
  while ((m = re.exec(flat))) {
    rows.push({
      id: m[1],
      code: m[2],
      sortOrder: +m[3],
      isPublished: true,
      cover: `/assets/prod-${m[2] === 'boxes' ? 'box-gluing' : m[2] === 'cardboard' ? 'card-hangtag' : m[2] === 'uv' ? 'uv-print' : 'other-bag'}.jpg`,
      i18n: {
        zh: { slug: m[4], name: m[5], h1: m[7], coverAlt: m[9], seoTitle: m[7], metaDescription: '' },
        en: { slug: m[4], name: m[6], h1: m[8], coverAlt: m[10], seoTitle: m[8], metaDescription: '' },
      },
    })
  }

  // 品項卡：mockup/printing-solutions.html 的 SETS 常數
  const js = readMockup('printing-solutions.html')
  const items = []
  const setRe = /(\w+):\{apps:'([^']*)',items:\[([\s\S]*?)\]\}/g
  let s
  while ((s = setRe.exec(js))) {
    const solutionCode = s[1]
    const itemRe = /\{src:'([^']*)',name:'([^']*)',cap:'([^']*)'\}/g
    let i
    let order = 0
    while ((i = itemRe.exec(s[3]))) {
      order += 10
      items.push({
        id: `${solutionCode}-${order}`,
        parentId: rows.find((r) => r.code === solutionCode)?.id ?? solutionCode,
        sortOrder: order,
        isPublished: true,
        image: asset(i[1]),
        i18n: {
          zh: { name: decode(i[2]), description: decode(i[3]), alt: decode(i[2]) },
          en: { name: decode(i[2]), description: decode(i[3]), alt: decode(i[2]) },
        },
      })
    }
  }
  return { rows, items }
}

/* ── mockup：首頁 Banner ───────────────────────────────── */
function homeBanners() {
  const html = readMockup('index.html')
  const hero = html.slice(html.indexOf('<section class="hero"'), html.indexOf('</section>', html.indexOf('<section class="hero"')))
  const re = /<a class="slide[^"]*" href="([^"]+)"><img src="([^"]+)" alt="([^"]*)"/g
  const rows = []
  let m
  let order = 0
  while ((m = re.exec(hero))) {
    order += 10
    rows.push({
      id: String(order),
      sortOrder: order,
      isPublished: true,
      imageDesktop: asset(m[2]),
      imageMobile: '',
      linkUrl: '/' + m[1].replace(/\.html$/, '').replace(/^index$/, ''),
      newWindow: false,
      i18n: { zh: { alt: decode(m[3]) }, en: { alt: decode(m[3]) } },
    })
  }
  return rows
}

/* ── mockup：最新消息（首篇 + 卡片） ───────────────────── */
function news() {
  const html = readMockup('news.html')
  const rows = []
  const push = (href, img, cat, date, title, summary, order) => {
    rows.push({
      id: href.replace(/\.html$/, ''),
      sortOrder: order,
      isPublished: true,
      categoryId: `News:${catCode(cat)}`,
      publishDate: date.replace(/\./g, '-'),
      cover: asset(img),
      featured: order === 10,
      i18n: {
        zh: { title: decode(title), summary: decode(summary), body: detailBody(href) || `<p>${decode(summary)}</p>`, coverAlt: decode(title), slug: href.replace(/^news-|\.html$/g, ''), seoTitle: decode(title), metaDescription: decode(summary).slice(0, 160) },
        en: { title: decode(title), summary: decode(summary), body: detailBody(href) || `<p>${decode(summary)}</p>`, coverAlt: decode(title), slug: href.replace(/^news-|\.html$/g, ''), seoTitle: decode(title), metaDescription: decode(summary).slice(0, 160) },
      },
    })
  }

  // 首篇大卡。2026-12-09（Figma #34）起大卡不再有摘要 <p>：改取內頁標題下的副標（.sec-sub），
  // 拿掉的那段摘要就是它，產出與拿掉前相同；沒有副標才退回內頁第一段（同小卡）。
  // 抽不到就丟例外——以前 <p> 是必要的，拿掉後這篇被靜默漏掉（news 12 → 11 筆）
  const feat = /<a href="([^"]+)" class="news-feature[^"]*"[\s\S]*?<img src="([^"]+)"[\s\S]*?<span class="cat">([^<]*)<\/span><span class="date">([^<]*)<\/span><\/span>\s*<h2>([\s\S]*?)<\/h2>(?:\s*<p>([\s\S]*?)<\/p>)?/.exec(html)
  if (!feat && html.includes('class="news-feature')) throw new Error('抽不出 news.html 的首篇大卡——mockup 的版面改了，請改 news() 的規則')
  let order = 0
  if (feat) {
    order += 10
    push(feat[1], feat[2], text(feat[3]), text(feat[4]), text(feat[5]), feat[6] ? text(feat[6]) : detailDeck(feat[1]) || detailLead(feat[1]), order)
  }
  const cardRe =
    /<a href="([^"]+)" class="ncard[^"]*"[^>]*>\s*<div class="nc-img"><img src="([^"]+)"[\s\S]*?<span class="cat">([^<]*)<\/span><span class="date">([^<]*)<\/span><\/span>\s*<h3>([\s\S]*?)<\/h3>(?:\s*<p>([\s\S]*?)<\/p>)?/g
  let m
  while ((m = cardRe.exec(html))) {
    order += 10
    push(m[1], m[2], text(m[3]), text(m[4]), text(m[5]), m[6] ? text(m[6]) : detailLead(m[1]), order)
  }
  return rows
}

/** 內頁 H1 下的副標（.sec-sub）——首篇大卡的摘要原文 */
function detailDeck(href) {
  try {
    const m = /<div class="sec-sub[^"]*">([\s\S]*?)<\/div>/.exec(readMockup(href))
    return m ? text(m[1]) : ''
  } catch {
    return ''
  }
}

/** 卡片沒有摘要欄，取該篇內頁的第一段導言當摘要 */
function detailLead(href) {
  try {
    const detail = readMockup(href)
    const paras = [...detail.matchAll(/<p class="prose[^"]*">([\s\S]*?)<\/p>/g)].map((x) => text(x[1]))
    return paras[0] ?? ''
  } catch {
    return ''
  }
}

/** 內頁全部段落 → 內文 HTML */
function detailBody(href) {
  try {
    const detail = readMockup(href)
    const paras = [...detail.matchAll(/<p class="prose[^"]*">([\s\S]*?)<\/p>/g)].map((x) => text(x[1]))
    return paras.map((t) => `<p>${t}</p>`).join('')
  } catch {
    return ''
  }
}

const NEWS_CAT = { ESG: 'esg', Awards: 'awards', Partnership: 'partnership', Sustainability: 'sustainability', Events: 'event', Event: 'event' }
const catCode = (label) => NEWS_CAT[label] ?? 'esg'

/* ── mockup：案例實績 ──────────────────────────────────── */
function projects() {
  const html = readMockup('printing-projects.html')
  const re =
    /<article class="pj-card[^"]*" data-tag="([^"]*)">\s*<div class="pj-img"><img src="([^"]+)"[\s\S]*?<h3>([\s\S]*?)<\/h3>\s*<p>([\s\S]*?)<\/p>(?:\s*<div class="pj-stat"><b>([^<]*)<\/b><span>([^<]*)<\/span>)?/g
  const rows = []
  let m
  let order = 0
  while ((m = re.exec(html))) {
    order += 10
    const tag = text(m[1])
    rows.push({
      id: String(order),
      sortOrder: order,
      isPublished: true,
      categoryId: `Project:${tag.toLowerCase()}`,
      image: asset(m[2]),
      videoUrl: '',
      statValue: m[5] ? text(m[5]) : '',
      i18n: {
        zh: { title: text(m[3]), description: text(m[4]), alt: text(m[3]), statLabel: m[6] ? text(m[6]) : '' },
        en: { title: text(m[3]), description: text(m[4]), alt: text(m[3]), statLabel: m[6] ? text(m[6]) : '' },
      },
    })
  }
  return rows
}

/* ── mockup：details.faq 結構（FAQ 與職缺共用） ─────────── */
function detailsList(file, keys) {
  const html = readMockup(file)
  const re = /<details class="faq"[^>]*?(?:data-c="([^"]*)")?[^>]*>\s*<summary><span>([\s\S]*?)<\/span><\/summary>\s*<p>([\s\S]*?)<\/p>/g
  const rows = []
  let m
  let order = 0
  while ((m = re.exec(html))) {
    order += 10
    const zh = { [keys.title]: text(m[2]), [keys.body]: `<p>${text(m[3])}</p>` }
    rows.push({
      id: String(order),
      sortOrder: order,
      isPublished: true,
      ...(m[1] ? { categoryId: `${keys.categoryType}:${m[1].toLowerCase()}` } : {}),
      i18n: { zh: { ...zh }, en: { ...zh } },
    })
  }
  return rows
}

/* ── mockup：產業趨勢 ──────────────────────────────────── */
/*
 * 2026-11-16 起分清單頁與詳細頁（/printing-trends/{slug}）：
 *   - mockup 每段的導言段落 → 摘要（清單卡片＋詳細頁導言）
 *   - 段落下的三點 → 內文（<ul>）
 * mockup 沒有網址代稱與 SEO 文案，這裡補一份初稿（後台 SEO 欄位組必填）。
 * 中文在 tools/content-zh.mjs（以 sortOrder 為 key）。
 */
const TREND_SEO = {
  10: { slug: 'regulation-sets-the-pace',
        seoTitle: 'Packaging Regulation Is Setting the Pace | NTI Printing',
        metaDescription: 'EU, Japan and North American packaging rules are converging on recyclability, recycled content and disclosure — design choices are now compliance choices.' },
  20: { slug: 'mono-material-packaging',
        seoTitle: 'Mono-Material Replaces the Composite Pack | NTI Printing',
        metaDescription: 'One board, one coating, one waste stream: how printing and finishing deliver shelf impact without plastic lamination.' },
  30: { slug: 'carbon-data-line-item',
        seoTitle: 'Carbon Data Becomes a Line Item | NTI Printing',
        metaDescription: 'Scope 3 reporting turns the printed carton into a data point. Brands need a per-order carbon figure measured against an audited baseline.' },
  40: { slug: 'shorter-runs-more-versions',
        seoTitle: 'Shorter Print Runs, More Versions | NTI Printing',
        metaDescription: 'Regional, seasonal and campaign variants keep shrinking run lengths — favouring digital and variable-data printing alongside offset.' },
  50: { slug: 'traceability-plate-to-pallet',
        seoTitle: 'Packaging Traceability from Plate to Pallet | NTI Printing',
        metaDescription: 'Batch traceability, low-migration inks and inspection records are moving from food and pharma into mainstream retail packaging.' },
}

function trends() {
  const html = readMockup('printing-trends.html')
  const re = /<div class="dtitle[^"]*">([\s\S]*?)<\/div>\s*<p class="prose[^"]*">([\s\S]*?)<\/p>\s*<div class="flist[^"]*">([\s\S]*?)<\/div>/g
  const rows = []
  let m
  let order = 0
  while ((m = re.exec(html))) {
    order += 10
    const seo = TREND_SEO[order]
    if (!seo) throw new Error(`printing-trends.html 第 ${order / 10} 段沒有對應的 TREND_SEO`)
    const points = [...m[3].matchAll(/<p class="fi">([\s\S]*?)<\/p>/g)].map((x) => `<li>${text(x[1])}</li>`)
    const t = {
      title: text(m[1]),
      summary: text(m[2]),
      body: `<ul>${points.join('')}</ul>`,
      ...seo,
    }
    rows.push({ id: String(order), sortOrder: order, isPublished: true, i18n: { zh: { ...t }, en: { ...t } } })
  }
  if (rows.length !== Object.keys(TREND_SEO).length) throw new Error(`產業趨勢只解析到 ${rows.length} 段`)
  return rows
}

/* ── mockup：認證牆 ────────────────────────────────────── */
function certifications() {
  const html = readMockup('index.html')
  const proof = html.indexOf('id="proof"')
  const wall = html.slice(proof, html.indexOf('</section>', proof))
  const re = /<img[^>]*src="([^"]+)"[^>]*alt="([^"]*)"/g
  const rows = []
  let m
  let order = 0
  while ((m = re.exec(wall))) {
    order += 10
    const name = decode(m[2]) || path.basename(m[1]).replace(/^cert-|\.\w+$/g, '')
    rows.push({
      id: String(order),
      sortOrder: order,
      isPublished: true,
      categoryId: 'Certification:certification',
      logo: asset(m[1]),
      linkUrl: '',
      showOnHome: true,
      i18n: { zh: { name, alt: name, description: '' }, en: { name, alt: name, description: '' } },
    })
  }
  return rows
}

/* ── mockup：客戶 Logo（輪播為求無縫會重複一次，只取第一組） ── */
function clients() {
  const html = readMockup('index.html')
  const first = html.indexOf('class="logo-set"', html.indexOf('id="brands"'))
  const set = html.slice(first, html.indexOf('</div>', first))
  const re = /<img[^>]*src="([^"]+)"[^>]*alt="([^"]*)"/g
  const rows = []
  let m
  let order = 0
  while ((m = re.exec(set))) {
    order += 10
    rows.push({
      id: String(order),
      sortOrder: order,
      isPublished: true,
      name: decode(m[2]) || path.basename(m[1]).replace(/^client-|\.\w+$/g, ''),
      logo: asset(m[1]),
      linkUrl: '',
    })
  }
  return rows
}

/* ── mockup：設備卡（facility.html 的 SETS 常數） ───────── */
function facilities() {
  const js = readMockup('facility.html')
  // tour 那組不收：工廠導覽的照片 2026-10-25 起在單元 15 該頁的英文分頁（PageGalleryImage），「參觀」分類已停用
  const catByKey = { pre: 'pre-press', eco: 'eco-printing', post: 'post-press', qc: 'quality' }
  const rows = []
  const setRe = /(pre|eco|post|qc):\[([\s\S]*?)\]/g
  let s
  let order = 0
  while ((s = setRe.exec(js))) {
    const itemRe = /\{src:'([^']*)',cap:'([^']*)'(?:,fit:'[^']*')?\}/g
    let i
    while ((i = itemRe.exec(s[2]))) {
      order += 10
      const name = decode(i[2])
      rows.push({
        id: String(order),
        sortOrder: order,
        isPublished: true,
        categoryId: `Facility:${catByKey[s[1]]}`,
        image: asset(i[1]),
        i18n: { zh: { name, alt: name, description: '' }, en: { name, alt: name, description: '' } },
      })
    }
  }
  return rows
}

/* ── mockup：Green Vlog ────────────────────────────────── */
function vlogs() {
  const html = readMockup('blog.html')
  const rows = []
  let order = 0
  const add = (id, title, ep, isHero) => {
    order += 10
    const cat = /low.?carbon/i.test(ep) ? 'low-carbon' : /award/i.test(ep) ? 'awards' : 'sustainability'
    rows.push({
      id,
      sortOrder: order,
      isPublished: true,
      youtubeId: id,
      categoryId: `Vlog:${cat}`,
      thumbOverride: '',
      isHero,
      i18n: { zh: { title, description: ep }, en: { title, description: ep } },
    })
  }
  // 頁面主打影片（iframe，title 屬性即標題）
  const hero = /youtube\.com\/embed\/([\w-]+)"\s+title="([^"]*)"/.exec(html)
  if (hero) add(hero[1], text(hero[2]), 'Sustainability', true)
  const cardRe = /<a class="vl-card[^"]*" href="https:\/\/www\.youtube\.com\/watch\?v=([\w-]+)"[\s\S]*?<span class="vl-ep">([^<]*)<\/span><h3>([\s\S]*?)<\/h3>/g
  let m
  while ((m = cardRe.exec(html))) add(m[1], text(m[3]), text(m[2]), false)
  return rows
}

/* ── mockup：供應商公告與規格 ─────────────────────────── */
function supplierNotices() {
  const html = readMockup('supplier-area.html')
  const re = /<span class="nd">([^<]*)<\/span><span class="nt">([^<]*)<\/span><span class="ns">([^<]*)<\/span>/g
  const rows = []
  let m
  let order = 0
  while ((m = re.exec(html))) {
    order += 10
    const title = text(m[3])
    rows.push({
      id: String(order),
      sortOrder: order,
      isPublished: true,
      noticeDate: text(m[1]).replace(/\./g, '-'),
      categoryId: `SupplierNotice:${(text(m[2]) || 'policy').toLowerCase()}`,
      attachment: '',
      i18n: { zh: { title, body: `<p>${title}</p>` }, en: { title, body: `<p>${title}</p>` } },
    })
  }
  return rows
}

function supplierSpecs() {
  const html = readMockup('supplier-area.html')
  const start = html.indexOf('class="spec-grid"')
  const chunk = html.slice(start, html.indexOf('<footer'))
  const re = /<div class="spec"><h3>([\s\S]*?)<\/h3><p>([\s\S]*?)<\/p>/g
  const rows = []
  let m
  let order = 0
  while ((m = re.exec(chunk))) {
    order += 10
    const title = text(m[1])
    const desc = text(m[2])
    rows.push({ id: String(order), sortOrder: order, isPublished: true, i18n: { zh: { title, description: desc }, en: { title, description: desc } } })
  }
  return rows
}

/* ── 組裝輸出 ─────────────────────────────────────────── */
const sol = solutions()
const seed = {
  category: categories(),
  page: pages(),
  solution: sol.rows,
  'solution-item': sol.items,
  'home-banner': homeBanners(),
  news: news(),
  project: projects(),
  faq: detailsList('faq.html', { title: 'question', body: 'answer', categoryType: 'Faq' }),
  job: detailsList('careers.html', { title: 'title', body: 'body', categoryType: '' }).map((r) => {
    const { categoryId, ...rest } = r
    void categoryId
    return { ...rest, i18n: { zh: { ...r.i18n.zh, location: '台南廠' }, en: { ...r.i18n.en, location: 'Tainan plant' } } }
  }),
  trend: trends(),
  certification: certifications(),
  client: clients(),
  facility: facilities(),
  vlog: vlogs(),
  'supplier-notice': supplierNotices(),
  'supplier-spec': supplierSpecs(),
  redirect: redirects(),
}

/* ── db/content：舊站 301 對照 ──────────────────────────────
   來源是 tools/build-redirect-sql.mjs 由前台 middleware 的對照表產的 CSV。
   後台這一頁客戶要做的事就是核對舊網址有沒有對到正確的新頁面，所以放真的資料；
   已轉址次數一律 0——正式站還沒上線，編出來的數字會被當成真的看。 */
function redirects() {
  const csv = read(path.join(dbContent, '210_legacy_redirects.csv')).trim().split('\n')
  return csv.slice(1).map((line, i) => {
    const [fromPath, toPath, statusCode] = line.split(',')
    return { id: String(i + 1), fromPath, toPath, statusCode, isEnabled: true, hitCount: 0 }
  })
}

/* ── mockup + zh.ts：21 網站設定的**值** ────────────────────
   key 與型別的權威在 Api/Data/Seed/SeedData.cs（種子只建 key，值留 NULL）；
   這裡產的是那些固定 key 的值，來源一律是 mockup 與前台的中文字典，不在這支腳本裡編。

   同一份輸出也是 db/content/220_site_setting.sql 的來源
   （node tools/build-settings-sql.mjs），所以客戶在 demo 上看到的設定，
   和匯進資料庫的設定是同一份——這正是 key 對不上那次的教訓：同一組事實只寫一遍。

   抽不到就丟例外、不留空值：空值在後台長得像「客戶還沒填」，
   會把「mockup 版面改了、規則要跟著改」偽裝成正常狀態。 */
function settings() {
  const contact = readMockup('contact.html')
  const home = readMockup('index.html')

  const pick = (re, src, what) => {
    const m = re.exec(src)
    if (!m) throw new Error(`抽不出網站設定的「${what}」——mockup 的版面改了，請改 settings() 的規則，不要手填值`)
    return m
  }

  const name = text(pick(/<div class="fbot">\s*<span>\s*(?:&copy;|©)\s*\d{4}\s+([^<]+?)\s*<\/span>/, home, '公司名稱')[1])
  const address = text(pick(/<h3>Tainan Plant[^<]*<\/h3>\s*<p>([\s\S]*?)<\/p>/, contact, '公司地址')[1])
  // 營業時間只取第一行；<br /> 後面那句「Factory visits by appointment」是參觀規則，不是時間
  const hours = text(pick(/<h3>Business Hours<\/h3>\s*<p>([\s\S]*?)<br/, contact, '營業時間')[1])
  const phone = text(pick(/<a href="tel:[^"]*">([^<]+)<\/a>/, contact, '電話')[1])
  const mail = pick(/<a href="mailto:([^"]+)"/, contact, 'Email')[1]
  // 只存地圖網址，不存整段 <iframe>：那段要進頁面就得走 dangerouslySetInnerHTML，
  // 等於讓後台可以注入任意 HTML。前台自己組 iframe（title／loading 等屬性寫在程式裡）。
  const map = pick(/<div class="map-frame">\s*<iframe src="([^"]+)"/, contact, 'Google 地圖網址')[1]
  const gallery = pick(/<section class="gallery[^"]*">\s*<img\b[^>]*?\ssrc="([^"]+)"[^>]*?\salt="([^"]*)"/, home, '首頁形象圖帶')
  // 結構化資料是公司身分的權威（出處寫在 lib/jsonld.ts 的註解）：中文法定名與粉專網址讀那份
  const jsonld = read(path.join(repo, 'apps/web/src/lib/jsonld.ts'))
  // sameAs 是函式（後台有設定就讀設定，沒接 API 時用寫死的那份），粉專網址取它的預設清單
  const facebook = pick(/function sameAs\b[\s\S]*?return\s*\['(https:\/\/[^']*facebook\.com\/[^']+)'/, jsonld, 'Facebook 粉專網址')[1]
  const legalName = pick(/legalName:\s*'([^']+)'/, jsonld, '公司中文法定名')[1]

  return {
    'company.name': { zh: legalName, en: name },
    'company.address': i18n(address),
    'company.hours': i18n(hours),
    'company.phone': phone,
    // 傳真、YouTube、LinkedIn、密件副本：mockup 沒有（footer 的社群是 href="#"），客戶也還沒給。
    // 留空是有意義的狀態——後台的提示寫「留空則前台不顯示該圖示」，編一個假值反而會上線。
    'company.fax': '',
    'company.email': mail,
    'company.map_embed': map,
    // Facebook 例外：結構化資料的 sameAs 早就帶著這個網址（取自客戶現有官網）。
    // 那份說「有粉專」、footer 卻一個圖示都不顯示，是同一組事實在兩處講反話。
    'social.facebook': facebook,
    'social.instagram': '',
    'social.youtube': '',
    'social.linkedin': '',
    'home.gallery_image': asset(gallery[1]),
    'home.gallery_alt': i18n(decode(gallery[2])),
    // 表單通知信的收件者：reference/現有網站盤點與內容遷移.md D1 決議正式站寄
    // service@nti-printing.com，與聯絡頁公布的信箱同一個。測試站要改寄別處是在後台改，
    // 不是在這裡分環境——這張表本來就歸 CMS 管。
    'mail.quote_notify_to': mail,
    'mail.contact_notify_to': mail,
    'mail.bcc': '',
    // 供應商專區開關（2026-12-18）：預設關閉，客戶在後台開。空字串＝關，
    // 所以 220_site_setting.sql 不會寫這一列（不覆蓋資料庫裡已開啟的值）。
    'supplier.enabled': '',
  }
}

/** 前台的中文字典（apps/web/src/lib/zh.ts）：查得到就用，查不到落回英文——與前台同一條規則。 */
const ZH_DICT = (() => {
  const src = read(path.join(repo, 'apps/web/src/lib/zh.ts'))
  const obj = src.slice(src.indexOf('{', src.indexOf('export const ZH')), src.lastIndexOf('}') + 1)
  return new Function('return ' + obj)()
})()

const i18n = (en) => ({ zh: ZH_DICT[en] ?? en, en })

const counts = Object.entries(seed).map(([k, v]) => `${k}=${v.length}`).join('  ')
mkdirSync(path.join(root, 'src/api'), { recursive: true })
writeFileSync(
  path.join(root, 'src/api/seed.generated.ts'),
  `/* 由 scripts/build-seed.mjs 自 db/seed/*.sql 與 mockup/*.html 產生 —— 請勿手改。
   重新產生：npm run seed
   筆數：${counts} */
import type { Row } from './types'

export const SEED: Record<string, Row[]> = ${JSON.stringify(seed, null, 2)} as unknown as Record<string, Row[]>
`,
)
console.log('已產生 src/api/seed.generated.ts')
console.log(counts)

/* 設定的值另存一支：seed.generated.ts 的型別是 Record<string, Row[]>，
   而設定是 key-value；tools/build-content-sql.mjs 又是直接把那支當 JSON 解析的，
   多塞一個 export 會讓它取到錯的結尾。 */
const settingValues = settings()
writeFileSync(
  path.join(root, 'src/api/settings.generated.ts'),
  `/* 由 scripts/build-seed.mjs 自 mockup/*.html 與 apps/web/src/lib/zh.ts 產生 —— 請勿手改。
   重新產生：npm run seed

   固定 ${Object.keys(settingValues).length} 個 key 的值。key 與多語旗標的權威在 Api/Data/Seed/SeedData.cs，
   scripts/check-units.mjs 會比對兩邊；空字串代表「mockup 沒有、客戶還沒給」。

   同一份值也是 db/content/220_site_setting.sql 的來源
   （node tools/build-settings-sql.mjs），demo 看到的設定與匯進資料庫的是同一份。 */

export const SETTING_VALUES: Record<string, string | { zh: string; en: string }> = ${JSON.stringify(settingValues, null, 2)}
`,
)
const blank = Object.entries(settingValues).filter(([, v]) => v === '').map(([k]) => k)
console.log(`已產生 src/api/settings.generated.ts（${Object.keys(settingValues).length} 個 key，其中 ${blank.length} 個留空待客戶提供：${blank.join('、')}）`)
