import type { Field, Unit } from '@/lib/types'
import { SLUG_PATTERN } from '@/lib/slug'
import { HINT } from './content'

const statusColumns = [
  { key: 'status', label: '狀態', render: 'status' as const, width: '110px' },
  { key: 'i18n', label: '中/英', render: 'i18n' as const, width: '90px' },
]

/* ── 供應商 12–14 ───────────────────────────────────────── */

export const supplierNotice: Unit = {
  code: 'supplier-notice',
  no: '12',
  title: '供應商公告',
  group: '供應商',
  phase: 'P4',
  frontend: '供應商專區 公告區',
  note: '清單依公告日期倒序。',
  hasStatus: true,
  fields: [
    { key: 'categoryId', label: '分類', type: 'select', required: true, categoryType: 'SupplierNotice', side: 'neutral' },
    { key: 'noticeDate', label: '公告日期', type: 'date', required: true, side: 'neutral' },
    { key: 'title', label: '標題', type: 'text', i18n: true, required: true, side: 'locale' },
    { key: 'body', label: '內文', type: 'richtext', i18n: true, required: true, side: 'locale', hint: '前台點公告那一列會展開顯示；附件會變成內文下方的下載連結' },
    { key: 'attachment', label: '公告附件', type: 'file', hint: HINT.noticeAttachment, side: 'neutral' },
  ],
  columns: [
    { key: 'noticeDate', label: '公告日', render: 'date', width: '110px' },
    { key: 'title', label: '標題' },
    { key: 'categoryId', label: '分類', render: 'category', width: '130px' },
    ...statusColumns,
  ],
}

export const supplierSpec: Unit = {
  code: 'supplier-spec',
  no: '13',
  title: '規格與要求',
  group: '供應商',
  phase: 'P4',
  frontend: '供應商專區 規格區',
  sortable: true,
  hasStatus: true,
  fields: [
    { key: 'title', label: '標題', type: 'text', i18n: true, required: true, max: 160, side: 'locale', tag: 'h3' },
    { key: 'description', label: '說明', type: 'textarea', i18n: true, max: 600, side: 'locale' },
  ],
  columns: [{ key: 'title', label: '標題' }, ...statusColumns],
}

export const supplierDownload: Unit = {
  code: 'supplier-download',
  no: '14',
  title: '下載專區',
  group: '供應商',
  phase: 'P4',
  frontend: '供應商專區 下載區（登入後才看得到）',
  note: '檔案放在私有空間，沒有公開網址：只有「對象」選定的那一家供應商（選「全部供應商共用」則是所有供應商）登入後才看得到、下載得到。這裡的下載鈕與下載紀錄都在後台，供應商前台的下載另計入紀錄。',
  sortable: true,
  hasStatus: true,
  // 清單依對象篩選：全部／全部供應商共用／某一家（API 的 supplierAccountId=shared|{id}）
  targetFilter: { source: 'supplierAccounts', sharedLabel: '全部供應商共用' },
  fields: [
    // 對象沒有預設值：新增時一定要明確選一個，避免沒注意就變成全部共用（存 null）
    { key: 'supplierAccountId', label: '對象', type: 'select', required: true, side: 'neutral',
      optionsSource: 'supplierAccounts', nullLabel: '全部供應商共用', numeric: true,
      hint: '選某一家＝只有那一家登入後看得到；選「全部供應商共用」＝所有供應商登入後都看得到。帳號請先到「26 供應商帳號」建立' },
    { key: 'file', label: '檔案', type: 'file', required: true, privateFile: true, hint: HINT.supplierDownload, side: 'neutral' },
    { key: 'fileMeta', label: '檔案類型／大小', type: 'readonly', side: 'neutral', hint: '上傳時自動帶入，前台顯示 PDF｜2.4 MB' },
    { key: 'displayName', label: '顯示名稱', type: 'text', i18n: true, required: true, side: 'locale', placeholder: 'Supplier Handbook 2026 (EN)' },
    { key: 'downloadCount', label: '下載次數', type: 'readonly', side: 'neutral' },
  ],
  columns: [
    { key: 'displayName', label: '顯示名稱' },
    { key: 'supplierAccountId', label: '對象', render: 'supplier', width: '160px' },
    { key: 'fileMeta', label: '檔案', width: '150px' },
    { key: 'downloadCount', label: '下載次數', width: '100px' },
    ...statusColumns,
  ],
}

/**
 * 26 供應商帳號（2026-12-18）：做法對齊 23 管理員——自訂畫面（pages/supplier.tsx），
 * 帳密由 NTI 當場轉交、系統不寄信。權限 `supplier-account.*` 暫定只給超級管理員。
 * 編輯頁另列這家的專屬檔案與下載紀錄。
 */
export const supplierAccount: Unit = {
  code: 'supplier-account',
  no: '26',
  title: '供應商帳號',
  group: '供應商',
  phase: 'P4',
  frontend: '供應商專區 登入',
  note: '每家供應商一組帳號。帳號建立後不能改；停用＝立即無法登入。底下還有專屬檔案的帳號不能刪除，要保留紀錄就用「停用」。',
  custom: true,
  fields: [],
  columns: [],
}

/* ── 頁面／SEO 15–16 ────────────────────────────────────── */

export const page: Unit = {
  code: 'page',
  no: '15',
  title: '頁面設定與 SEO',
  group: '頁面／SEO',
  phase: 'P4',
  frontend: '全站 29 筆固定頁',
  note: '29 筆固定頁，不可新增；刪除只給超管，刪掉之後前台那一頁就沒有 SEO 設定可用。「頁面內容」欄位只出現在少數可自行編輯內文的頁面（隱私權與法律聲明、預留的綠色 CSR）；「頁面影片」在中英分頁各自設定，只出現在有影片的頁面（關於我們中英各一支；工廠導覽只有中文）；「相簿照片」只出現在工廠導覽的英文分頁；「頂部橫幅」只出現在頂部有大圖的 20 頁；「中段橫幅 1～4」只出現在頁面中段有大圖的 11 頁，張數依該頁而定。開放的固定頁在中英分頁裡另有「頁面文字」，欄位就是前台目前的字，可逐段直接修改。',

  fixedRows: true,
  hasSeo: true,
  fields: [
    { key: 'path', label: '頁面／路徑', type: 'readonly', side: 'neutral' },
    { key: 'isIndexable', label: '允許索引', type: 'switch', side: 'neutral', hint: '關閉 → 這一頁不讓搜尋引擎收錄' },
    // 分語系，只在有影片的頁面與語系分頁出現（後端 PageVideoPages：關於我們中英、工廠導覽只有中文）。
    // 存的是影片 ID，與 05 Green Vlog 同一種欄位
    { key: 'youtubeId', label: '頁面影片', type: 'youtube', i18n: true, side: 'locale', hint: '貼上 YouTube 影片網址即可；留空則顯示預設的公司影片｜中英文各自設定' },
    // 只在頂部有橫幅大圖的 21 頁出現（後端 PageBannerPages）。替代文字不另開欄位：它在「頁面文字」裡
    { key: 'banner', label: '頂部橫幅', type: 'image', side: 'neutral', hint: '建議 **2400×450px**（16:3）｜JPG／WebP｜≤300KB｜前台裁成 16:3（手機 2:1），主體請放中間｜替代文字請到下方「頁面文字」修改',
      altExempt: '替代文字在「頁面文字」裡逐語系修改，不另開欄位' },
    // 頁面中段的大圖，依頁面由上而下；只顯示該頁有的張數（後端 PageMidBannerPages，11 頁、最多 4 張；Projects 那張 2026-11-16 起改為「相簿照片」可放多張）
    ...[1, 2, 3, 4].map((n): Field => ({
      key: `midBanner${n}`, label: `中段橫幅 ${n}`, type: 'image', side: 'neutral',
      hint: `建議 **2400×830px**（約 3:1）｜JPG／WebP｜≤300KB｜前台不裁切，依原圖比例整張顯示｜頁面由上而下第 ${n} 張｜清空則前台不顯示這張｜替代文字請到下方「頁面文字」修改`,
      altExempt: '替代文字在「頁面文字」裡逐語系修改，不另開欄位',
    })),
    { key: 'body', label: '頁面內容', type: 'richtext', i18n: true, side: 'locale', hint: '只有少數可自行編輯內文的頁面才有這個欄位' },
    // 只在有相簿的頁面與語系出現（後端 PageGalleryPages：工廠導覽、Projects，各中英一組）。
    // 工廠導覽是縮圖＋燈箱（中文版排在影片下方）；Projects 是產業圖示下方的橫幅，依序整張顯示、不輪播
    // 值存在列的頂層 gallery[lang]，每張自帶替代文字，所以不另開 Alt 欄位
    { key: 'gallery', label: '相簿照片', type: 'gallery', i18n: true, side: 'locale',
      hint: '可一次選多張，依順序排列；每張都要填替代文字｜一張都沒有時前台不顯示這一區｜**工廠導覽**：建議長邊 1600px 的橫式照｜JPG／WebP｜≤500KB｜前台一排四張縮圖（裁成 4:3，主體請放中間），點了開燈箱看原圖｜**Projects**（產業圖示下方的橫幅）：建議 2400×830px（約 3:1）｜JPG／WebP｜≤300KB｜前台不裁切，依原圖比例由上而下整張顯示，不輪播',
      altExempt: '每張照片自帶替代文字（同一個欄位裡逐張填）' },
  ],
  columns: [
    { key: 'path', label: '路徑', width: '220px' },
    { key: 'menuLabel', label: '前台名稱', render: 'menu', width: '220px' },
    { key: 'seoTitle', label: 'SEO Title' },
    { key: 'isIndexable', label: '索引', render: 'bool', width: '80px' },
    { key: 'i18n', label: '中/英', render: 'i18n', width: '90px' },
  ],
}

export const redirect: Unit = {
  code: 'redirect',
  no: '16',
  title: '舊網址轉址',
  group: '頁面／SEO',
  phase: 'P8',
  frontend: '全站網址轉址',
  note: '支援 CSV 匯入匯出（舊站 46 頁 + 80 篇文章的對照表）。儲存時會擋下轉過去又再轉一次、或繞回自己的設定。只對「網站上已經不存在的網址」生效：目前還在的頁面不能用這裡轉走。',
  fields: [
    { key: 'fromPath', label: '舊網址', type: 'text', required: true, side: 'neutral', placeholder: '/old-page', hint: '不可重複，一律小寫' },
    { key: 'toPath', label: '轉到新網址', type: 'text', required: true, side: 'neutral', placeholder: '/en/news' },
    {
      key: 'statusCode',
      label: '轉址方式',
      type: 'select',
      required: true,
      side: 'neutral',
      options: [
        { value: '301', label: '永久轉址（建議）' },
        { value: '302', label: '暫時轉址' },
        { value: '308', label: '永久轉址（表單頁專用）' },
      ],
    },
    { key: 'isEnabled', label: '啟用', type: 'switch', side: 'neutral' },
    { key: 'hitCount', label: '已轉址次數', type: 'readonly', side: 'neutral' },
  ],
  columns: [
    { key: 'fromPath', label: '舊網址' },
    { key: 'toPath', label: '轉到新網址' },
    { key: 'statusCode', label: '轉址方式', width: '100px' },
    { key: 'hitCount', label: '轉址次數', width: '90px' },
    { key: 'isEnabled', label: '啟用', render: 'bool', width: '80px' },
  ],
}

/* ── 表單 17–18 ─────────────────────────────────────────── */

const QUOTE_STATUS = [
  { value: 'New', label: '待處理' },
  { value: 'InProgress', label: '處理中' },
  { value: 'Quoted', label: '已報價' },
  { value: 'Closed', label: '已結案' },
  { value: 'Spam', label: '垃圾訊息' },
]

export const quote: Unit = {
  code: 'quote',
  no: '17',
  title: '報價需求',
  group: '表單',
  phase: 'P6',
  frontend: '索取報價',
  note: '唯讀資料 + 可改狀態，不可編輯客戶填寫內容。附件下載與刪除限超級管理員，且系統不做病毒掃描。刪除是真刪，附件檔案一併移除。',

  readOnly: 'status-only',
  fields: [
    { key: 'status', label: '狀態', type: 'select', required: true, options: QUOTE_STATUS, side: 'neutral' },
    { key: 'assignee', label: '承辦人', type: 'text', side: 'neutral' },
    { key: 'internalNote', label: '內部備註', type: 'textarea', side: 'neutral' },
    { key: 'replied', label: '標記已回覆', type: 'switch', side: 'neutral' },
  ],
  columns: [
    { key: 'quoteNo', label: '報價單號', width: '140px' },
    { key: 'company', label: '公司' },
    { key: 'contactName', label: '聯絡人', width: '120px' },
    { key: 'productType', label: '產品類型', width: '140px' },
    { key: 'status', label: '狀態', width: '110px' },
    { key: 'submittedAt', label: '送出時間', render: 'date', width: '120px' },
  ],
}

export const contact: Unit = {
  code: 'contact',
  no: '18',
  title: '聯絡訊息',
  group: '表單',
  phase: 'P6',
  frontend: '聯絡我們',
  note: '唯讀資料 + 可改狀態，不可編輯客戶填寫內容。刪除限超級管理員，且是真刪。',

  readOnly: 'status-only',
  fields: [
    {
      key: 'status',
      label: '狀態',
      type: 'select',
      required: true,
      side: 'neutral',
      options: [
        { value: 'New', label: '待處理' },
        { value: 'Replied', label: '已回覆' },
        { value: 'Closed', label: '已結案' },
        { value: 'Spam', label: '垃圾訊息' },
      ],
    },
    { key: 'assignee', label: '承辦人', type: 'text', side: 'neutral' },
    { key: 'internalNote', label: '內部備註', type: 'textarea', side: 'neutral' },
  ],
  columns: [
    { key: 'name', label: '姓名', width: '120px' },
    { key: 'email', label: 'Email' },
    { key: 'company', label: '公司', width: '160px' },
    { key: 'status', label: '狀態', width: '110px' },
    { key: 'submittedAt', label: '送出時間', render: 'date', width: '120px' },
  ],
}

/* ── 系統 21–24（皆為自訂畫面） ─────────────────────────── */

export const setting: Unit = {
  code: 'setting',
  no: '21',
  title: '網站設定',
  group: '系統',
  phase: 'P4',
  frontend: '全站頁首／頁尾／聯絡資訊',
  note: '單頁表單，設定項目固定，不能自行新增。',
  custom: true,
  fields: [],
  columns: [],
}

export const category: Unit = {
  code: 'category',
  no: '22',
  title: '分類管理',
  group: '系統',
  phase: 'P4',
  note: '已被引用的分類不可刪除，只能停用；刪除前顯示引用筆數。沒有引用的分類是真刪，刪掉後代號可以重新使用。',

  custom: true,
  fields: [],
  columns: [],
}

/**
 * 25 消息標籤。
 *
 * 舊站有 100 個 `/tag/*` 封存頁，依內容遷移的決策 D4「全部保留標籤體系並逐一 301 對應」，
 * 標籤在新站是有前台封存頁（`/{語系}/news/tag/{slug}`）的正式體系。
 * 種子先收斂成 17 個有內容支撐的主題，舊網址逐條 301 過來。
 */
export const tag: Unit = {
  code: 'tag',
  no: '25',
  title: '消息標籤',
  group: '系統',
  phase: 'P8',
  frontend: '消息標籤頁 + 消息詳細頁的標籤列',
  note: '網址代稱會直接出現在網址上，一律小寫英數與連字號（例：green-printing），且中英共用。仍有消息掛著的標籤不可刪除，只能停用；沒有已上架消息的標籤，前台不會出現。',
  sortable: true,
  fields: [
    { key: 'slug', label: '網址代稱 Slug', type: 'text', required: true, side: 'neutral',
      placeholder: 'green-printing', hint: '小寫英數與連字號；中英共用同一個，改動等於改前台網址', pattern: SLUG_PATTERN },
    { key: 'name', label: '標籤名稱', type: 'text', i18n: true, required: true, max: 80, side: 'locale' },
    { key: 'isActive', label: '啟用', type: 'switch', side: 'neutral', hint: '關閉 → 前台的標籤頁與標籤列都不顯示' },
    { key: 'usageCount', label: '已掛消息數', type: 'readonly', side: 'neutral' },
  ],
  columns: [
    { key: 'name', label: '名稱' },
    { key: 'slug', label: '網址代稱', width: '200px' },
    { key: 'usageCount', label: '消息數', width: '90px' },
    { key: 'isActive', label: '啟用', render: 'bool', width: '80px' },
    { key: 'i18n', label: '中/英', render: 'i18n', width: '90px' },
  ],
}

export const admin: Unit = {
  code: 'admin',
  no: '23',
  title: '管理員與角色',
  group: '系統',
  phase: 'P4',
  note: '不可停用或降級自己；系統至少保留一名啟用中的超級管理員。',
  custom: true,
  fields: [],
  columns: [],
}

export const audit: Unit = {
  code: 'audit',
  no: '24',
  title: '信件紀錄',
  group: '系統',
  phase: 'P4',
  note: '唯讀。寄信結果與失敗原因，失敗的可重寄。',
  custom: true,
  readOnly: 'full',
  fields: [],
  columns: [],
}
