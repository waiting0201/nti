import type { Unit } from '@/lib/types'

/** docs/09-cms-admin.md §3 的權威提示文字，逐字引用（** ** 為粗體標記，渲染成 <strong>） */
export const HINT = {
  bannerDesktop: '建議 **2400×900px**（16:6）｜JPG／WebP｜≤500KB',
  bannerMobile: '建議 **1080×1350px**（4:5）｜JPG／WebP｜≤300KB｜未上傳則沿用桌機圖',
  homeGallery: '建議 **2400×1000px**（12:5）｜JPG／WebP｜≤500KB',
  solutionCover:
    '建議 **1160×940px**（約 5:4）｜JPG／WebP｜≤300KB｜同時用於首頁 Printing Solutions 卡片',
  solutionItem: '建議 **1280×960px**（4:3）｜JPG／WebP｜≤300KB',
  projectImage: '建議 **1160×940px**（約 5:4）｜JPG／WebP｜≤300KB',
  newsCover: '建議 **1800×1200px**（3:2）｜JPG／WebP｜≤400KB',
  newsInline: '建議寬度 **1800px**（3:2 最佳）｜JPG／WebP｜≤400KB',
  certLogo: '建議 **600×600px 去背 PNG 或 SVG**｜主體置中滿版、四周留白請先裁掉｜≤100KB',
  clientLogo: '建議 **短邊 ≥300px 去背 PNG 或 SVG**｜≤100KB',
  facilityPhoto: '建議 **1200×1200px**（1:1）｜JPG／WebP｜≤300KB',
  vlogThumb: '建議 **1280×720px**（16:9）｜未上傳將自動取 YouTube 官方縮圖',
  ogImage: '建議 **1200×630px**（1.91:1）｜JPG／PNG｜≤300KB｜未上傳則沿用封面圖',
  trendCover: '建議 **1200×630px**（1.91:1）｜JPG／WebP｜≤300KB｜未上傳則沿用社群分享圖',
  noticeAttachment: 'PDF｜≤20MB',
  supplierDownload: 'PDF／XLSX／DOCX／ZIP｜≤20MB｜檔案類型與大小由系統自動帶入前台｜檔案為私有，沒有公開網址，只有「對象」選定的供應商登入後才下載得到',
} as const

/** 每個圖片欄位必附的中英 Alt（docs §3 共通規則） */
const alt = (key: string, label = '圖片替代文字') =>
  ({ key, label, type: 'text', i18n: true, required: true, side: 'locale' }) as const

const statusColumns = [
  { key: 'status', label: '狀態', render: 'status' as const, width: '110px' },
  { key: 'i18n', label: '中/英', render: 'i18n' as const, width: '90px' },
]

export const homeBanner: Unit = {
  code: 'home-banner',
  no: '01',
  title: '首頁 Banner',
  group: '首頁',
  phase: 'P4',
  frontend: '首頁 主視覺輪播',
  note: '新增／編輯／拖曳排序／上下架／刪除。建議 3–5 張。',
  sortable: true,
  hasStatus: true,
  countHint: { max: 6, message: '目前超過 6 張，輪播過長會拖慢首頁載入，建議保持 3–5 張。' },
  fields: [
    { key: 'imageDesktop', label: '桌機圖', type: 'image', required: true, hint: HINT.bannerDesktop, altKey: 'alt', side: 'neutral' },
    { key: 'imageMobile', label: '手機圖', type: 'image', hint: HINT.bannerMobile, altKey: 'alt', side: 'neutral' },
    alt('alt'),
    { key: 'title', label: '疊字標題', type: 'text', i18n: true, max: 60, side: 'locale',
      hint: '以網頁文字疊在圖片左下角（不是做在圖上），手機也清楚；留空則不疊字。圖片本身已有文字時請留空' },
    { key: 'caption', label: '疊字說明', type: 'text', i18n: true, max: 120, side: 'locale', hint: '標題下方的一行小字，可留空' },
    { key: 'linkUrl', label: '連結網址', type: 'url', side: 'neutral', placeholder: '/printing-solutions 或 https://…', hint: '站內頁面路徑（/printing-solutions）或完整的外部網址' },
    { key: 'newWindow', label: '另開視窗', type: 'switch', side: 'neutral' },
  ],
  columns: [
    { key: 'imageDesktop', label: '桌機圖', render: 'thumb', width: '120px' },
    { key: 'alt', label: '替代文字' },
    { key: 'linkUrl', label: '連結' },
    ...statusColumns,
  ],
}

export const solution: Unit = {
  code: 'solution',
  no: '02',
  title: '解決方案 Solutions',
  group: '內容',
  phase: 'P4',
  frontend: '解決方案列表、四個方案頁、首頁「印刷解決方案」四張卡',
  note: '固定 4 筆，不可新增（新增方案屬改版範圍）；下架的方案，前台的方案頁、選單項目、首頁卡片與 Solutions 頁的分頁都不顯示；刪除只給超管，且已有報價引用的方案刪不掉。品項卡為子清單，可自由增刪。',

  fixedRows: true,
  sortable: true,
  hasStatus: true,
  hasSeo: true,
  fields: [
    { key: 'code', label: '代號 Code', type: 'readonly', side: 'neutral', hint: 'boxes／cardboard／uv／other' },
    { key: 'cover', label: '方案封面', type: 'image', required: true, hint: HINT.solutionCover, altKey: 'coverAlt', side: 'neutral' },
    alt('coverAlt', '封面替代文字'),
    { key: 'name', label: '方案名稱', type: 'text', i18n: true, required: true, side: 'locale', hint: '頁首選單與首頁方案卡的標題',
      tag: 'h3', tagNote: '首頁方案卡的標題是 <h3>（選單裡是一般文字）' },
    { key: 'h1', label: '頁面標題 H1', type: 'text', i18n: true, required: true, side: 'locale', tag: 'h1' },
    { key: 'summary', label: '短述', type: 'textarea', i18n: true, max: 300, side: 'locale', hint: '首頁／列表卡片用' },
    { key: 'intro', label: '方案導言', type: 'richtext', i18n: true, side: 'locale', hint: '方案頁開頭段落' },
  ],
  columns: [
    { key: 'cover', label: '封面', render: 'thumb', width: '120px' },
    { key: 'code', label: '代號', width: '110px' },
    { key: 'name', label: '方案名稱' },
    ...statusColumns,
  ],
  child: { title: '品項卡', unit: 'solution-item' },
}

/**
 * 02 的子清單：方案頁的品項卡。從方案的編輯頁下方新增／編輯，不在側邊選單出現。
 * 權限沿用 solution.*；後端掛在 `/admin/solution/item`，無上下架時間窗，只有開關。
 */
export const solutionItem: Unit = {
  code: 'solution-item',
  permUnit: 'solution',
  parent: { unit: 'solution', key: 'solutionId' },
  no: '02',
  title: '方案品項卡',
  group: '內容',
  phase: 'P4',
  frontend: '方案頁的品項卡（圖片、名稱、說明）',
  sortable: true,
  hasStatus: true,
  fields: [
    { key: 'image', label: '品項圖', type: 'image', required: true, hint: HINT.solutionItem, altKey: 'alt', side: 'neutral' },
    alt('alt'),
    { key: 'name', label: '名稱', type: 'text', i18n: true, required: true, side: 'locale', tag: 'h3' },
    { key: 'description', label: '說明', type: 'textarea', i18n: true, max: 400, side: 'locale' },
  ],
  columns: [
    { key: 'image', label: '品項圖', render: 'thumb', width: '110px' },
    { key: 'name', label: '名稱' },
    { key: 'status', label: '狀態', render: 'status', width: '110px' },
  ],
}

export const project: Unit = {
  code: 'project',
  no: '03',
  title: '案例實績 Projects',
  group: '內容',
  phase: 'P4',
  frontend: '實績案例 案例卡（可依分類篩選）',
  note: '目前前台的 Projects 頁依 2026-10 的決定不顯示「案例分享」，這裡的內容暫時不會出現在網站上；之後要恢復顯示需另行調整前台。',
  sortable: true,
  hasStatus: true,
  fields: [
    { key: 'categoryId', label: '分類', type: 'select', required: true, categoryType: 'Project', side: 'neutral' },
    { key: 'image', label: '案例圖', type: 'image', required: true, hint: HINT.projectImage, altKey: 'alt', side: 'neutral' },
    alt('alt'),
    { key: 'title', label: '標題', type: 'text', i18n: true, required: true, side: 'locale', tag: 'h3' },
    { key: 'description', label: '說明', type: 'textarea', i18n: true, max: 400, side: 'locale' },
    { key: 'videoUrl', label: '影片連結', type: 'url', side: 'neutral', hint: '有值才顯示播放圖示' },
    { key: 'statValue', label: '數據值', type: 'text', side: 'neutral', placeholder: '-32%', hint: '與「數據說明」需同時填或同時空' },
    { key: 'statLabel', label: '數據說明', type: 'text', i18n: true, side: 'locale', placeholder: 'carbon / unit' },
  ],
  columns: [
    { key: 'image', label: '案例圖', render: 'thumb', width: '120px' },
    { key: 'title', label: '標題' },
    { key: 'categoryId', label: '分類', render: 'category', width: '130px' },
    ...statusColumns,
  ],
}

export const news: Unit = {
  code: 'news',
  no: '04',
  title: '最新消息 News',
  group: '內容',
  phase: 'P4',
  frontend: '最新消息 列表與詳細頁',
  hasStatus: true,
  hasSeo: true,
  fields: [
    { key: 'categoryId', label: '分類', type: 'select', required: true, categoryType: 'News', side: 'neutral' },
    { key: 'publishDate', label: '發佈日期', type: 'date', required: true, side: 'neutral', hint: '前台顯示用（2026.03.13）' },
    { key: 'cover', label: '封面圖', type: 'image', required: true, hint: HINT.newsCover, altKey: 'coverAlt', side: 'neutral' },
    alt('coverAlt', '封面替代文字'),
    { key: 'title', label: '標題', type: 'text', i18n: true, required: true, max: 250, side: 'locale', hint: '同時作為前台的頁面大標',
      tag: 'h1', tagNote: '詳細頁的大標是 <h1>；消息列表裡最新那篇（大卡）是 <h2>、其餘是 <h3>' },
    { key: 'summary', label: '摘要', type: 'textarea', i18n: true, required: true, max: 500, side: 'locale', hint: '列表卡片 + 詳細頁導言' },
    { key: 'body', label: '內文', type: 'richtext', i18n: true, required: true, side: 'locale', hint: `內文插圖${HINT.newsInline}` },
    { key: 'featured', label: '精選（置頂）', type: 'switch', side: 'neutral', hint: '開啟後排在最新消息列表的最前面；排第一的那篇就是列表上方的大卡' },
    // 標籤不分語系（slug 共用、名稱才分中英），所以是 neutral 側的欄位。
    // 標籤本身在單元 25 維護，這裡只挑既有的。
    { key: 'tags', label: '標籤', type: 'tags', side: 'neutral',
      hint: '決定這篇會出現在哪些標籤頁；建議 2–4 個' },
    // OG 分享圖由 SEO 欄位組提供（docs §5.6），不在此重複定義
  ],
  columns: [
    { key: 'cover', label: '縮圖', render: 'thumb', width: '110px' },
    { key: 'title', label: '標題' },
    { key: 'categoryId', label: '分類', render: 'category', width: '130px' },
    { key: 'publishDate', label: '發佈日', render: 'date', width: '110px' },
    ...statusColumns,
  ],
}

export const vlog: Unit = {
  code: 'vlog',
  no: '05',
  title: 'Green Vlog',
  group: '內容',
  phase: 'P4',
  frontend: '永續影音',
  sortable: true,
  hasStatus: true,
  fields: [
    { key: 'youtubeId', label: 'YouTube 影片網址', type: 'youtube', required: true, side: 'neutral', hint: '貼上完整網址即可，系統會自動辨識並顯示縮圖預覽' },
    { key: 'categoryId', label: '分類', type: 'select', required: true, categoryType: 'Vlog', side: 'neutral' },
    // 縮圖在前台是裝飾性圖片（alt=""），緊鄰著影片標題；補 Alt 會讓螢幕閱讀器把標題唸兩遍。
    // VlogI18n 也沒有對應的欄，原本的 thumbAlt 欄位填了存不進去（2026-09-08 移除）。
    { key: 'thumbOverride', label: '縮圖覆蓋', type: 'image', hint: HINT.vlogThumb, side: 'neutral',
      altExempt: '縮圖緊鄰影片標題，前台以 alt="" 呈現' },
    { key: 'title', label: '標題', type: 'text', i18n: true, required: true, side: 'locale', tag: 'h3' },
    { key: 'description', label: '說明', type: 'textarea', i18n: true, side: 'locale', hint: '主打影片的說明顯示在播放器下方；其餘影片的說明在點開播放時顯示（建議兩行以內）' },
    { key: 'isHero', label: '設為頁面主打影片', type: 'switch', side: 'neutral', hint: '全站僅一支；開啟新的會自動關閉舊的' },
  ],
  columns: [
    { key: 'youtubeId', label: '影片', render: 'thumb', width: '120px' },
    { key: 'title', label: '標題' },
    { key: 'isHero', label: '主打', render: 'bool', width: '80px' },
    ...statusColumns,
  ],
}

export const faq: Unit = {
  code: 'faq',
  no: '06',
  title: 'FAQ',
  group: '內容',
  phase: 'P4',
  frontend: '常見問題',
  note: '答案請避免使用表格 —— 前台的問答是折疊式區塊，表格在手機上會排不下。',
  sortable: true,
  hasStatus: true,
  fields: [
    { key: 'categoryId', label: '分類', type: 'select', categoryType: 'Faq', side: 'neutral' },
    { key: 'question', label: '問題', type: 'text', i18n: true, required: true, max: 300, side: 'locale' },
    { key: 'answer', label: '答案', type: 'richtext', i18n: true, required: true, side: 'locale' },
  ],
  columns: [
    { key: 'question', label: '問題' },
    { key: 'categoryId', label: '分類', render: 'category', width: '150px' },
    ...statusColumns,
  ],
}

export const trend: Unit = {
  code: 'trend',
  no: '07',
  title: '產業趨勢 Industry Trends',
  group: '內容',
  phase: 'P4',
  frontend: '產業趨勢 清單（封面＋標題）與詳細頁（/printing-trends/網址代稱）',
  sortable: true,
  hasStatus: true,
  hasSeo: true,
  fields: [
    { key: 'title', label: '標題', type: 'text', i18n: true, required: true, max: 200, side: 'locale', hint: '同時作為詳細頁的大標',
      tag: 'h1', tagNote: '詳細頁的大標是 <h1>；清單卡片上是 <h3>' },
    { key: 'cover', label: '封面圖', type: 'image', hint: HINT.trendCover, side: 'neutral',
      altExempt: '清單卡片以標題作為連結文字，封面為裝飾性圖片' },
    { key: 'summary', label: '摘要', type: 'textarea', i18n: true, required: true, max: 500, side: 'locale', hint: '詳細頁導言（清單卡片只顯示封面與標題）' },
    { key: 'body', label: '內文', type: 'richtext', i18n: true, required: true, side: 'locale', hint: '詳細頁的正文（導言之下）' },
  ],
  columns: [{ key: 'title', label: '標題' }, ...statusColumns],
}

export const certification: Unit = {
  code: 'certification',
  no: '08',
  title: '認證・夥伴・獎項',
  group: '內容',
  phase: 'P4',
  frontend: '首頁 Proof 牆（依分組成卡）、我們的認證頁（依認證頁區塊，排在該區塊文字清單下方）',
  note: '現有 logo 素材解析度偏低，上線前需向客戶索取向量原檔。',
  sortable: true,
  hasStatus: true,
  fields: [
    { key: 'categoryId', label: '分組', type: 'select', required: true, categoryType: 'Certification', side: 'neutral',
      hint: '首頁 Proof 牆一個分組一張卡，卡片標題就是分組名稱。分組在「分類管理 › 認證分類」維護，與 08b 認證頁清單的區塊共用' },
    { key: 'pageCategoryId', label: '認證頁區塊', type: 'select', categoryType: 'Certification', side: 'neutral',
      hint: '「我們的認證」頁上，這個 logo 排在哪一個區塊的文字清單下方（區塊＝08b 的區塊）。空白就沿用上面的分組' },
    { key: 'logo', label: 'Logo', type: 'image', required: true, hint: HINT.certLogo, altKey: 'alt', side: 'neutral' },
    { ...alt('alt', 'Logo 替代文字'), max: 200 },
    // 字數上限＝DB 欄寬（CertificationI18n），超過會被 API 擋下
    { key: 'name', label: '名稱', type: 'text', i18n: true, required: true, max: 120, side: 'locale' },
    { key: 'shortName', label: '簡稱', type: 'text', i18n: true, max: 60, side: 'locale', placeholder: 'ISO 9001',
      hint: '首頁 Proof 牆 logo 上方那行用簡稱串起來；空白就用名稱' },
    { key: 'description', label: '說明', type: 'textarea', i18n: true, max: 1000, side: 'locale' },
    { key: 'linkUrl', label: '連結網址', type: 'url', max: 300, side: 'neutral' },
    { key: 'certificateNo', label: '證號', type: 'text', max: 100, side: 'neutral', placeholder: 'FSC-C123456',
      hint: '證號與日期有填就顯示在「我們的認證」頁的 logo 下方，並寫進結構化資料——AI 搜尋只引用有具體數字的文字' },
    { key: 'certifiedDate', label: '取得日期', type: 'date', side: 'neutral' },
    { key: 'lastAuditDate', label: '最近稽核日期', type: 'date', side: 'neutral' },
    { key: 'showOnHome', label: '顯示於首頁 Proof 牆', type: 'switch', side: 'neutral', hint: '預設開' },
  ],
  columns: [
    { key: 'logo', label: 'Logo', render: 'thumb', width: '110px' },
    { key: 'name', label: '名稱' },
    { key: 'categoryId', label: '分組', render: 'category', width: '130px' },
    { key: 'showOnHome', label: '首頁', render: 'bool', width: '70px' },
    ...statusColumns,
  ],
}

/**
 * 08 的附屬清單：認證頁 logo 牆下方的文字清單（管理系統、品質資格、紙材、廠房、標章、獎項、夥伴…）。
 * 沒有 logo、不上 logo 牆與首頁 Proof 牆，所以不放進認證單元。權限沿用 certification.*。
 * 區塊＝認證分類（2026-11-09 起，與 08 的首頁 Proof 分組同一套）：名稱就是前台大標，在「分類管理 › 認證分類」維護。
 */
export const certificationItem: Unit = {
  code: 'certification-item',
  permUnit: 'certification',
  no: '08b',
  title: '認證頁清單項目',
  group: '內容',
  phase: 'P4',
  frontend: '我們的認證頁，依區塊分組：區塊大標 → 這份清單 → 08 選了這個區塊的 logo（區塊順序與大標見「分類管理 › 認證分類」）',
  note: '選好區塊再新增項目，同一區塊依排序顯示、筆數不限；某區塊沒有任何上架項目時整個區塊不顯示。區塊的大標、先後順序與新增區塊，請到「分類管理 › 認證分類」（與 08 首頁 Proof 分組共用）。',
  sortable: true,
  hasStatus: true,
  fields: [
    { key: 'categoryId', label: '區塊', type: 'select', required: true, categoryType: 'Certification', side: 'neutral',
      hint: '與 08 的首頁 Proof 分組是同一套「認證分類」，名稱就是前台的區塊大標' },
    { key: 'title', label: '標題', type: 'text', i18n: true, required: true, max: 200, side: 'locale', placeholder: 'Smart Building Award' },
    { key: 'description', label: '說明', type: 'textarea', i18n: true, max: 400, side: 'locale' },
    { key: 'year', label: '年份', type: 'number', side: 'neutral', placeholder: '2026',
      hint: '「獲獎記錄」區塊依年份分組成手風琴，預設展開最新一年；其他區塊不使用' },
    { key: 'linkUrl', label: '連結網址', type: 'url', i18n: true, side: 'locale', placeholder: '/news/… 或 https://…',
      hint: '填了標題可點，連到對應的消息文章；中英文的文章網址不同，各填各的（站內路徑或完整外部網址）' },
  ],
  columns: [
    { key: 'title', label: '標題' },
    { key: 'year', label: '年份', width: '80px' },
    { key: 'categoryId', label: '區塊', render: 'category', width: '160px' },
    ...statusColumns,
  ],
}

/**
 * 08 的附屬清單：碳效率頁「水資源」下方的績效表（指標／期間／結果）。
 * 跟認證同屬 ESG 揭露，權限沿用 certification.*，不另開權限碼。
 */
export const performanceMetric: Unit = {
  code: 'performance-metric',
  permUnit: 'certification',
  no: '08c',
  title: '碳效率績效表',
  group: '內容',
  phase: 'P4',
  frontend: '碳效率頁（/green-carbon）「水資源」段落下方的績效表',
  note: '一筆＝表格的一列，依排序由上而下顯示、筆數不限；下架的列不顯示，全部下架時整張表（含標題）不顯示。表格標題「績效指標」與表頭「指標／期間／結果」請到「頁面設定與 SEO」的碳效率頁「頁面文字」修改。',
  sortable: true,
  hasStatus: true,
  fields: [
    { key: 'indicator', label: '指標', type: 'text', i18n: true, required: true, max: 100, side: 'locale', placeholder: '溫室氣體總排放' },
    { key: 'period', label: '期間', type: 'text', i18n: true, required: true, max: 50, side: 'locale', placeholder: '2024 年',
      hint: '例：2024 年、2026 / 2030、現況、2026 年起' },
    { key: 'result', label: '結果', type: 'text', i18n: true, required: true, max: 200, side: 'locale', placeholder: '2,141 公噸 CO₂e（直接 314、能源間接 1,827）' },
  ],
  columns: [
    { key: 'indicator', label: '指標' },
    { key: 'period', label: '期間', width: '140px' },
    { key: 'result', label: '結果' },
    ...statusColumns,
  ],
}

/**
 * 08 的附屬清單：ESG 頁「企業社會責任」上方的「南台彩藝永續目標」表（目標／時程）。
 * 權限沿用 certification.*，不另開權限碼。
 */
export const sustainabilityGoal: Unit = {
  code: 'sustainability-goal',
  permUnit: 'certification',
  no: '08d',
  title: '永續目標表',
  group: '內容',
  phase: 'P4',
  frontend: 'ESG 與永續目標頁（/green-esg）「企業社會責任」上方的「南台彩藝永續目標」表',
  note: '一筆＝表格的一列，依排序由上而下顯示、筆數不限；下架的列不顯示，全部下架時整張表（含標題）不顯示。表格標題「南台彩藝永續目標」與表頭「目標／時程」請到「頁面設定與 SEO」的 ESG 頁「頁面文字」修改。',
  sortable: true,
  hasStatus: true,
  fields: [
    { key: 'goal', label: '目標', type: 'text', i18n: true, required: true, max: 100, side: 'locale', placeholder: 'ISO 50001 能源管理' },
    { key: 'timeline', label: '時程', type: 'text', i18n: true, required: true, max: 50, side: 'locale', placeholder: '預計 2026',
      hint: '例：2030、預計 2026、2026 年申請、申請中' },
  ],
  columns: [
    { key: 'goal', label: '目標' },
    { key: 'timeline', label: '時程', width: '160px' },
    ...statusColumns,
  ],
}

export const client: Unit = {
  code: 'client',
  no: '09',
  title: '客戶 Logo',
  group: '內容',
  phase: 'P4',
  frontend: '首頁「我們的客戶」輪播',
  note: '名稱同時作為圖片的替代文字（品牌名不翻譯）。前台為輪播，建議 ≥6 筆。',
  sortable: true,
  hasStatus: true,
  countHint: { min: 6, message: '客戶輪播建議至少 6 筆，數量太少輪播會顯得空。' },
  fields: [
    { key: 'name', label: '名稱', type: 'text', required: true, side: 'neutral', hint: '同時作為圖片的替代文字，品牌名不翻譯' },
    { key: 'logo', label: 'Logo', type: 'image', required: true, hint: HINT.clientLogo, side: 'neutral',
      altExempt: '客戶 logo 以品牌名稱作為 alt（docs/09 單元 09）' },
    { key: 'linkUrl', label: '連結', type: 'url', side: 'neutral', hint: '有填的話，首頁輪播上的這個 logo 可以點，另開視窗到這個網址' },
  ],
  columns: [
    { key: 'logo', label: 'Logo', render: 'thumb', width: '110px' },
    { key: 'name', label: '名稱' },
    { key: 'status', label: '狀態', render: 'status', width: '110px' },
  ],
}

export const facility: Unit = {
  code: 'facility',
  no: '10',
  title: '設備與廠房',
  group: '內容',
  phase: 'P4',
  frontend: '設備與廠房 四個子頁（製版／環保印刷／後加工／品管）的設備卡',
  note: '子頁的導言與流程敘述文字為固定文案，後台只管設備卡。工廠導覽頁英文版的輪播照在「15 頁面設定與 SEO」該頁的英文分頁上傳。',
  sortable: true,
  hasStatus: true,
  fields: [
    { key: 'categoryId', label: '所屬子頁', type: 'select', required: true, categoryType: 'Facility', side: 'neutral' },
    { key: 'image', label: '設備照', type: 'image', required: true, hint: HINT.facilityPhoto, altKey: 'alt', side: 'neutral' },
    alt('alt', '設備照替代文字'),
    { key: 'name', label: '設備名稱', type: 'text', i18n: true, required: true, side: 'locale', tag: 'h3' },
    { key: 'description', label: '說明', type: 'textarea', i18n: true, max: 600, side: 'locale' },
  ],
  columns: [
    { key: 'image', label: '設備照', render: 'thumb', width: '110px' },
    { key: 'name', label: '設備名稱' },
    { key: 'categoryId', label: '所屬子頁', render: 'category', width: '150px' },
    ...statusColumns,
  ],
}

export const job: Unit = {
  code: 'job',
  no: '11',
  title: '職缺 Careers',
  group: '內容',
  phase: 'P4',
  frontend: '人才招募 職缺清單',
  note: '人才招募頁的「Why NTI」六條福利為固定文案。',
  sortable: true,
  hasStatus: true,
  fields: [
    { key: 'title', label: '職稱', type: 'text', i18n: true, required: true, max: 160, side: 'locale' },
    { key: 'location', label: '地點', type: 'text', i18n: true, side: 'locale', hint: '會接在職稱後面顯示（例：印前工程師 —— 台南廠）；職稱裡已經寫了同樣的地點就不重複' },
    { key: 'body', label: '說明', type: 'richtext', i18n: true, required: true, side: 'locale' },
  ],
  columns: [
    { key: 'title', label: '職稱' },
    { key: 'location', label: '地點', width: '160px' },
    ...statusColumns,
  ],
}
