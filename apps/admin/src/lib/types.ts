/**
 * 後台的單元定義型別。
 *
 * docs/09-cms-admin.md 的決議 1：「一個前台內容區塊 = 一個後台單元」，
 * 所以每個單元用一份宣告描述欄位與行為，清單／編輯畫面由通用元件渲染。
 * 這不是 page-builder（決議 1 明文排除）—— 欄位是寫死在程式裡的，
 * 編輯者不能自己增減欄位，只能填內容。
 */

export type Locale = 'zh' | 'en'
export const LOCALES: Locale[] = ['zh', 'en']
export const LOCALE_LABEL: Record<Locale, string> = { zh: '中文', en: 'English' }

/** 非同步選項來源的代號，對應 components/fields.tsx 的 OPTION_SOURCES */
export type OptionSource = 'supplierAccounts'

export type FieldType =
  | 'text'
  | 'textarea'
  | 'richtext'
  | 'image'
  | 'file'
  | 'select'
  | 'date'
  | 'switch'
  | 'readonly'
  | 'url'
  | 'youtube'
  | 'email-list'
  | 'embed'
  | 'number'
  /** 多選標籤晶片（單元 04 消息）；值是標籤 id 的陣列 */
  | 'tags'
  /** 多張圖＋各自的替代文字、可調順序（單元 15 的「相簿照片」）；值是 `{ imagePath, imageAlt }` 的陣列 */
  | 'gallery'

export type Field = {
  key: string
  label: string
  type: FieldType
  /** 中英各存一份（docs §5.2：右側中文／English 分頁） */
  i18n?: boolean
  required?: boolean
  /** 字數上限提示（docs §5.6 的 70／180 即時字數計） */
  max?: number
  /** 欄位旁的說明；上傳欄位一律逐字引用 docs §3 的權威文字 */
  hint?: string
  /** select 的選項；字串代表引用 category 的某個 CategoryType */
  options?: Array<{ value: string; label: string }>
  categoryType?: string
  /**
   * select 的選項來自非同步來源（見 components/fields.tsx 的 OPTION_SOURCES），例如 14 的「對象」
   * 讀 26 的帳號清單。與 `categoryType` 並列的第三種來源；`options` 寫死的優先。
   */
  optionsSource?: OptionSource
  /**
   * 這個 select 允許「空值」成為一個正式選項（存 `null`），標籤就是這串文字，排在第一個。
   * 與「尚未選擇」（`undefined`／空字串）不同——必填檢查只擋後者，所以新增時不會有預設值，
   * 一定要使用者明確選一個（14 的「全部供應商共用」就是 null，不能是沒注意到的預設）。
   */
  nullLabel?: string
  /** select 的值要以數字存（API 的外鍵是整數），而不是字串 */
  numeric?: boolean
  /**
   * 檔案欄位是私有的：沒有公開網址，已存檔的檔案不顯示連結，改給「下載」鈕走帶 JWT 的端點
   * （14 供應商下載檔）。尚未儲存的暫存檔只顯示檔名。
   */
  privateFile?: boolean
  /** 圖片欄位對應的 Alt 欄位 key（docs §3 共通規則：每個圖片欄位必附中英 Alt） */
  altKey?: string
  /**
   * 不適用 Alt 規則的圖片欄位，值為理由。§3 的通則只涵蓋「頁面上呈現的 `<img>`」——
   * meta 標籤用的圖與純裝飾性縮圖都不該有 Alt 欄位，寫上理由比靜默豁免好追。
   */
  altExempt?: string
  /** 放在編輯頁哪一側：語系中性欄位在左，文字欄位在右（docs §5.2） */
  side?: 'neutral' | 'locale'
  placeholder?: string
  /** 格式檢查：值不符時在欄位下方即時提示（後端另有同一條檢查，這裡只是讓錯誤早點浮現） */
  pattern?: { re: RegExp; message: string }
  /** 前台以哪個標題元素呈現（h1–h6），欄位前會標示；`tagNote` 是滑鼠移上去的說明（同一欄在不同頁用不同層級時寫在這） */
  tag?: HeadingTag
  tagNote?: string
}

export type HeadingTag = 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6'

export type ListColumn = {
  key: string
  label: string
  /** thumb 會渲染成縮圖、status 渲染成上下架狀態、i18n 渲染成中/英完成度 badge、menu 渲染成前台選單的中英名稱（只有 15 頁面用） */
  render?: 'text' | 'thumb' | 'status' | 'i18n' | 'date' | 'bool' | 'category' | 'menu' | 'supplier'
  width?: string
}

export type UnitGroup = '儀表板' | '首頁' | '內容' | '供應商' | '頁面／SEO' | '表單' | '系統'

export type Unit = {
  /** docs §2 的代號，同時是權限碼前綴（除非另設 permUnit） */
  code: string
  /** 權限碼前綴與 code 不同時（附屬清單沿用主單元的權限，不另開權限碼） */
  permUnit?: string
  no: string
  title: string
  group: UnitGroup
  phase: 'P4' | 'P6' | 'P8'
  /** 前台對應位置，顯示在單元頁抬頭讓編輯者知道改的是哪裡 */
  frontend?: string
  /** 給編輯者看的操作說明（docs 各單元的「操作」段） */
  note?: string
  fields: Field[]
  columns: ListColumn[]
  /** 有 SortOrder，清單可拖曳排序（docs §5.1） */
  sortable?: boolean
  /** 上架開關 + 上下架時間（docs §5.4） */
  hasStatus?: boolean
  /** SEO 欄位組（docs §5.6），僅 page／news／solution */
  hasSeo?: boolean
  /** 固定筆數，不可新增／刪除（solution 4 筆、page 29 筆） */
  fixedRows?: boolean
  /** 唯讀資料，只能改狀態（quote／contact）或全唯讀（audit） */
  readOnly?: 'status-only' | 'full'
  /** 自訂頁面（setting／category／admin／audit 不走通用清單） */
  custom?: boolean
  /** 筆數建議提示，例如 banner 建議 3–5 張 */
  countHint?: { min?: number; max?: number; message: string }
  /**
   * 清單頁多一個依「對象」篩選的下拉（14 下載專區）：全部／`sharedLabel`／來源裡的每一筆。
   * 對應 API 的 `?supplierAccountId=shared|{id}`。
   */
  targetFilter?: { source: OptionSource; sharedLabel: string }
  /** 子清單：在母體的編輯頁下方列出、從那裡新增與編輯（solution 的品項卡）。`unit` 是子清單單元的代號 */
  child?: { title: string; unit: string }
  /**
   * 這個單元是別人的子清單：不出現在側邊選單，清單網址導回母體，從母體的編輯頁進出。
   * `key` 是 API 列上指向母體的外鍵欄位（mock 一律用 `parentId`）。
   */
  parent?: { unit: string; key: string }
}

/** docs §5.4：上架開關與時間組合出的四種顯示狀態 */
/** 單元的權限碼：`perm(unit, 'edit')` → `certification.edit` */
export function perm(unit: Pick<Unit, 'code' | 'permUnit'>, action: 'view' | 'edit' | 'publish' | 'delete' | 'export'): string {
  return `${unit.permUnit ?? unit.code}.${action}`
}

export type PublishState = '草稿' | '已排程' | '上架中' | '已下架'

export function publishState(row: {
  isPublished?: boolean
  publishAt?: string | null
  unpublishAt?: string | null
}): PublishState {
  const now = Date.now()
  if (!row.isPublished) return '草稿'
  if (row.publishAt && new Date(row.publishAt).getTime() > now) return '已排程'
  if (row.unpublishAt && new Date(row.unpublishAt).getTime() < now) return '已下架'
  return '上架中'
}
