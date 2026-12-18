import type { ListQuery, ListResult, PageTextRow, Row } from './types'
import { SEED } from './seed.generated'
import { MANUAL_SEED, SETTING_VALUES } from './seed.manual'
import { ROLE_LABEL, ROLE_PERMISSIONS, type RoleCode } from '@/lib/permissions'
import type {
  AdminAccount, AdminDraft, AdminPatch, AdminRole,
  Paged, SupplierAccountDetail, SupplierAccountDownloadLog, SupplierAccountDraft, SupplierAccountOption,
  SupplierAccountPatch, SupplierAccountQuery, SupplierAccountRow, SupplierFileLog, BackupJob,
} from './client.api'

/**
 * 後台資料存取層。
 *
 * 目前是本機 mock（資料存在 localStorage，重整不會消失，可以真的操作給客戶看）。
 * 後端 `/api/v1/admin/*` 上線後，這個檔案是**唯一**要換掉的地方 ——
 * 上層的清單／編輯畫面只認下面這組函式簽章，不知道資料從哪來。
 *
 * 真實實作會是：帶 JWT 呼叫 Azure Functions，回應為 docs/10 的 ApiResponse 信封。
 */

const STORE_KEY = 'nti-admin-store-v1'
const SEED_KEY = STORE_KEY + ':seed'

type Store = Record<string, Row[]>

/**
 * 種子指紋。
 *
 * 整份資料存在 localStorage，於是**換了種子對已經開過後台的瀏覽器是看不見的**——
 * 舊的那份會一直贏。實際踩到的例子：舊網址轉址從 7 筆示意資料換成舊站真正的 227 條，
 * 但開過後台的人畫面上還是那 7 筆，看起來像匯入失敗。
 *
 * 指紋只在種子內容真的變了才會變，所以客戶在 demo 上的編輯不會每次進來就被洗掉；
 * 種子一變則整份重來——這份資料是我們產的，以新的為準才對。
 */
const SEED_FINGERPRINT = (() => {
  const src = JSON.stringify([SEED, MANUAL_SEED, SETTING_VALUES])
  let h = 0x811c9dc5
  for (let i = 0; i < src.length; i++) {
    h ^= src.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(36)
})()

/** 這次載入是不是因為種子換了而重來（重來就要把新指紋寫回去，否則下次又洗一次） */
let reseeded = false

function seedStore(): Store {
  reseeded = true
  return structuredClone({ ...SEED, ...MANUAL_SEED, __settings: [] }) as Store
}

function load(): Store {
  try {
    const raw = localStorage.getItem(STORE_KEY)
    if (raw && localStorage.getItem(SEED_KEY) === SEED_FINGERPRINT) return JSON.parse(raw) as Store
  } catch {
    // localStorage 不可用（無痕視窗等）時退回記憶體
  }
  return seedStore()
}

let store: Store = load()
let settings: Record<string, string | { zh: string; en: string }> = loadSettings()
if (reseeded) persist()

function loadSettings() {
  try {
    const raw = localStorage.getItem(STORE_KEY + ':settings')
    if (raw && !reseeded) return JSON.parse(raw)
  } catch {
    /* 同上 */
  }
  return structuredClone(SETTING_VALUES)
}

function persist() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(store))
    localStorage.setItem(STORE_KEY + ':settings', JSON.stringify(settings))
    localStorage.setItem(SEED_KEY, SEED_FINGERPRINT)
  } catch {
    /* 存不進去就只留在記憶體，不影響操作 */
  }
}

/** 把資料還原成初始種子（示範用，正式站不會有這顆按鈕） */
export function resetStore() {
  store = seedStore()
  settings = structuredClone(SETTING_VALUES)
  pageTexts = {}
  try { localStorage.removeItem(PAGE_TEXTS_KEY) } catch { /* 同上 */ }
  persist()
}

const delay = () => new Promise((r) => setTimeout(r, 80))

function table(unit: string): Row[] {
  if (!store[unit]) store[unit] = []
  return store[unit]
}

function matches(row: Row, q: ListQuery): boolean {
  if (row.isDeleted) return false
  if (q.categoryId && row.categoryId !== q.categoryId) return false
  if (q.supplierAccountId) {
    const target = row.supplierAccountId
    if (q.supplierAccountId === 'shared' ? target != null : String(target ?? '') !== q.supplierAccountId) return false
  }
  if (q.status && q.status !== 'all') {
    if (q.status === 'published' && !row.isPublished) return false
    if (q.status === 'draft' && row.isPublished) return false
    if (q.status !== 'published' && q.status !== 'draft' && row.status !== q.status) return false
  }
  if (q.keyword) {
    const hay = JSON.stringify(row).toLowerCase()
    if (!hay.includes(q.keyword.toLowerCase())) return false
  }
  return true
}

export async function list(unit: string, q: ListQuery = {}): Promise<ListResult> {
  await delay()
  const all = table(unit)
    .filter((r) => matches(r, q))
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
  const page = q.page ?? 1
  const size = q.pageSize ?? 20
  return { rows: all.slice((page - 1) * size, page * size), total: all.length }
}

/** 不分頁、不篩選的整份資料（拖曳排序與儀表板統計用） */
export async function listAll(unit: string): Promise<Row[]> {
  await delay()
  return table(unit)
    .filter((r) => !r.isDeleted)
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
}

export async function get(unit: string, id: string): Promise<Row | undefined> {
  await delay()
  return table(unit).find((r) => r.id === id)
}

export async function save(unit: string, row: Row): Promise<Row> {
  await delay()
  const rows = table(unit)
  const i = rows.findIndex((r) => r.id === row.id)
  if (i >= 0) rows[i] = row
  else rows.push({ ...row, sortOrder: typeof row.sortOrder === 'number' ? row.sortOrder : (rows.length + 1) * 10 })
  persist()
  return row
}

export async function create(unit: string, row: Omit<Row, 'id'>): Promise<Row> {
  await delay()
  const rows = table(unit)
  const id = String(Date.now())
  // 呼叫端有給排序就用（分類管理的表單會填）；沒給才排到最後，與後端的預設行為一致
  const created: Row = { ...row, id, sortOrder: typeof row.sortOrder === 'number' ? row.sortOrder : (rows.length + 1) * 10 }
  rows.push(created)
  persist()
  return created
}

/**
 * docs §5.7：**真的刪掉**，不是標記。與真 API 一致（後端的 DELETE 是 DELETE），
 * 示範模式若只標 isDeleted，同一個 slug／代號就再也建不回來，
 * 而客戶在示範站上看到的正是那個行為。
 */
export async function remove(unit: string, ids: string[]): Promise<void> {
  await delay()
  const rows = table(unit)
  // 子清單（目前只有方案的品項卡）跟著母體走，對應後端 FK 的 ON DELETE CASCADE
  for (let i = rows.length - 1; i >= 0; i--)
    if (ids.includes(rows[i].id) || (rows[i].parentId && ids.includes(rows[i].parentId!))) rows.splice(i, 1)
  persist()
}

export async function setPublished(unit: string, ids: string[], published: boolean): Promise<void> {
  await delay()
  for (const r of table(unit)) if (ids.includes(r.id)) r.isPublished = published
  persist()
}

export async function reorder(unit: string, orderedIds: string[]): Promise<void> {
  await delay()
  const rows = table(unit)
  orderedIds.forEach((id, i) => {
    const row = rows.find((r) => r.id === id)
    if (row) row.sortOrder = (i + 1) * 10
  })
  persist()
}

/** 子清單（目前只有 solution 的品項卡）以 parentId 過濾同一張表 */
export async function listChildren(unit: string, parentId: string): Promise<Row[]> {
  await delay()
  return table(unit)
    .filter((r) => !r.isDeleted && r.parentId === parentId)
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
}

export async function getSettings() {
  await delay()
  return settings
}

export async function saveSettings(next: typeof settings) {
  await delay()
  settings = next
  persist()
}

/**
 * 15 page 的「頁面文字」。mock 另存一格 localStorage；和內容種子無關，所以換種子不必洗掉它
 * （resetStore 才清）。
 */
const PAGE_TEXTS_KEY = STORE_KEY + ':pageTexts'
let pageTexts: Record<string, PageTextRow[]> = (() => {
  try {
    return JSON.parse(localStorage.getItem(PAGE_TEXTS_KEY) ?? '{}') as Record<string, PageTextRow[]>
  } catch {
    return {}
  }
})()

export async function getPageTexts(pageKey: string): Promise<PageTextRow[]> {
  await delay()
  return structuredClone(pageTexts[pageKey] ?? [])
}

export async function savePageTexts(pageKey: string, items: PageTextRow[]): Promise<void> {
  await delay()
  const rows = (pageTexts[pageKey] ?? []).filter(
    (r) => !items.some((i) => i.lang === r.lang && i.sourceText === r.sourceText),
  )
  for (const i of items) if (i.value.trim()) rows.push({ ...i, value: i.value.trim() })
  pageTexts = { ...pageTexts, [pageKey]: rows }
  try {
    localStorage.setItem(PAGE_TEXTS_KEY, JSON.stringify(pageTexts))
  } catch {
    /* 存不進去就只留在記憶體 */
  }
}

/** docs §5.7：刪除前顯示前台影響 —— 這裡算的是引用這個分類的內容筆數 */
/** 下載報價附件——mock 沒有實際檔案，讓畫面走到同一條錯誤處理。 */
export async function downloadQuoteAttachment(_quoteId: string, _attachmentId: string, name: string): Promise<void> {
  throw new Error(`展示模式沒有「${name}」這個檔案，正式上線後才會真的下載。`)
}

/** 匯出報價 CSV——mock 不產檔，同樣走錯誤處理提示尚未接 API。 */
export async function exportQuotesCsv(): Promise<void> {
  throw new Error('展示模式不產生檔案，匯出功能要正式上線後才能使用。')
}

/** 匯出 301 對照 CSV——同上。 */
export async function exportRedirectsCsv(): Promise<void> {
  throw new Error('展示模式不產生檔案，匯出功能要正式上線後才能使用。')
}

/** 匯入 301 對照 CSV——mock 不寫入，避免讓人以為示範資料真的收下了那份檔案。 */
export async function importRedirectsCsv(_file: File): Promise<{ created: number; updated: number; skipped: number }> {
  throw new Error('展示模式不會寫入資料，匯入功能要正式上線後才能使用。')
}

export function categoryUsage(categoryId: string): number {
  let n = 0
  for (const rows of Object.values(store)) {
    for (const r of rows) if (!r.isDeleted && r.categoryId === categoryId) n++
  }
  return n
}

// ── 23 admin：管理員帳號與角色 ────────────────────────────────────────────
/**
 * 與 `client.api.ts` 同一組簽章。示範模式不存密碼——
 * 新增與重設密碼都只把帳號那一列改一改，密碼本身丟掉。
 */
/** 角色 Id 與 db/seed/100_role.sql 的三列一致（1 超管／2 編輯／3 檢視）。 */
const ROLE_IDS: RoleCode[] = ['SuperAdmin', 'Editor', 'Viewer']
const roleIdOf = (code: string) => ROLE_IDS.indexOf(code as RoleCode) + 1
const roleCodeOf = (id: number) => ROLE_IDS[id - 1] ?? 'Viewer'

/** 種子裡的一列（`role` 是角色代號）→ 與真 API 一致的形狀。 */
function toAccount(row: Row): AdminAccount {
  return {
    id: row.id,
    username: String(row.username ?? ''),
    email: (row.email as string | undefined) ?? null,
    displayName: String(row.displayName ?? ''),
    roleId: roleIdOf(String(row.role ?? 'Viewer')),
    roleCode: String(row.role ?? 'Viewer'),
    isActive: row.isActive !== false,
    lastLoginAt: (row.lastLoginAt as string | undefined) ?? null,
    mustChangePassword: row.mustChangePassword === true,
  }
}

export async function listAdmins(keyword = ''): Promise<AdminAccount[]> {
  await delay()
  const k = keyword.trim().toLowerCase()
  return table('adminUser')
    .filter((r) => !r.isDeleted)
    .filter((r) => !k || JSON.stringify(r).toLowerCase().includes(k))
    .map(toAccount)
}

export async function listRoles(): Promise<AdminRole[]> {
  await delay()
  return ROLE_IDS.map((code, i) => ({
    id: i + 1,
    code,
    name: ROLE_LABEL[code],
    isSystem: true,
    permissions: [...ROLE_PERMISSIONS[code]],
  }))
}

export async function createAdmin(draft: AdminDraft): Promise<{ id: string }> {
  await delay()
  const rows = table('adminUser')

  if (rows.some((r) => !r.isDeleted && r.username === draft.username))
    throw new Error('此帳號已存在。')

  rows.push({
    id: String(Date.now()),
    username: draft.username,
    email: draft.email || undefined,
    displayName: draft.displayName,
    role: roleCodeOf(draft.roleId),
    isActive: true,
    lastLoginAt: null,
    mustChangePassword: false,
  })
  persist()

  return { id: rows[rows.length - 1].id }
}

export async function setAdminPassword(id: string, _password: string): Promise<void> {
  await delay()
  const row = table('adminUser').find((r) => r.id === id)
  if (!row) throw new Error('查無此帳號。')
  row.mustChangePassword = false
  persist()
}

export async function updateAdmin(id: string, patch: AdminPatch): Promise<void> {
  await delay()
  const row = table('adminUser').find((r) => r.id === id)
  if (!row) throw new Error('查無此帳號。')

  if (patch.displayName !== undefined) row.displayName = patch.displayName
  if (patch.email !== undefined) row.email = patch.email || undefined
  if (patch.roleId !== undefined) row.role = roleCodeOf(patch.roleId)
  if (patch.isActive !== undefined) row.isActive = patch.isActive
  persist()
}

export async function deleteAdmin(id: string): Promise<void> {
  await delay()
  const rows = table('adminUser')
  const i = rows.findIndex((r) => r.id === id)
  if (i < 0) throw new Error('查無此帳號。')
  // 與真 API 一致：管理員是真刪，不是軟刪——軟刪會讓帳號名被永久佔住
  rows.splice(i, 1)
  persist()
}

// ── 26 supplier-account：供應商帳號 ───────────────────────────────────────
/**
 * 與 `client.api.ts` 同一組簽章。示範模式不存密碼；專屬檔案與下載次數直接由
 * 14 下載專區的種子推算，下載紀錄一律是空的（沒有真的下載行為）。
 */
const accountTable = () => table('supplierAccount')

function ownFiles(accountId: string): Row[] {
  return table('supplier-download').filter((r) => !r.isDeleted && r.supplierAccountId != null && String(r.supplierAccountId) === accountId)
}

function toSupplierRow(r: Row): SupplierAccountRow {
  const files = ownFiles(r.id)
  return {
    id: r.id,
    username: String(r.username ?? ''),
    companyName: String(r.companyName ?? ''),
    contactName: (r.contactName as string | undefined) || null,
    email: (r.email as string | undefined) || null,
    isActive: r.isActive !== false,
    lastLoginAt: (r.lastLoginAt as string | undefined) ?? null,
    fileCount: files.length,
    downloadCount: files.reduce((n, f) => n + Number(f.downloadCount ?? 0), 0),
    lastDownloadAt: null,
  }
}

export async function listSupplierAccounts(q: SupplierAccountQuery = {}): Promise<Paged<SupplierAccountRow>> {
  await delay()
  const k = (q.keyword ?? '').trim().toLowerCase()
  const all = accountTable()
    .filter((r) => !k || JSON.stringify(r).toLowerCase().includes(k))
    .filter((r) => !q.status || (q.status === 'active') === (r.isActive !== false))
    .map(toSupplierRow)
  const page = q.page ?? 1
  const size = q.pageSize ?? 20
  return { items: all.slice((page - 1) * size, page * size), total: all.length }
}

export async function getSupplierAccount(id: string): Promise<SupplierAccountDetail | undefined> {
  await delay()
  const r = accountTable().find((x) => x.id === id)
  if (!r) return undefined
  const { fileCount: _f, downloadCount: _d, lastDownloadAt: _l, ...base } = toSupplierRow(r)
  return {
    ...base,
    note: (r.note as string | undefined) || null,
    files: ownFiles(id).map((f) => ({
      id: f.id,
      name: String(f.i18n?.zh?.displayName ?? f.id),
      fileExt: String(f.fileMeta ?? '').split(/[｜·]/)[0].trim(),
      fileSizeBytes: 0,
      downloadCount: Number(f.downloadCount ?? 0),
      isPublished: f.isPublished === true,
    })),
  }
}

export async function createSupplierAccount(draft: SupplierAccountDraft): Promise<{ id: string }> {
  await delay()
  const rows = accountTable()
  if (rows.some((r) => String(r.username).toLowerCase() === draft.username.toLowerCase())) throw new Error('此帳號已存在。')
  const id = String(Date.now())
  rows.push({
    id,
    username: draft.username,
    companyName: draft.companyName,
    contactName: draft.contactName || undefined,
    email: draft.email || undefined,
    note: draft.note || undefined,
    isActive: draft.isActive,
    lastLoginAt: null,
  })
  persist()
  return { id }
}

export async function updateSupplierAccount(id: string, patch: SupplierAccountPatch): Promise<void> {
  await delay()
  const row = accountTable().find((r) => r.id === id)
  if (!row) throw new Error('查無此帳號。')
  if (patch.companyName !== undefined) row.companyName = patch.companyName
  if (patch.contactName !== undefined) row.contactName = patch.contactName || undefined
  if (patch.email !== undefined) row.email = patch.email || undefined
  if (patch.note !== undefined) row.note = patch.note || undefined
  if (patch.isActive !== undefined) row.isActive = patch.isActive
  persist()
}

export async function setSupplierAccountPassword(id: string, _password: string): Promise<void> {
  await delay()
  if (!accountTable().some((r) => r.id === id)) throw new Error('查無此帳號。')
}

export async function deleteSupplierAccount(id: string): Promise<void> {
  await delay()
  const rows = accountTable()
  const i = rows.findIndex((r) => r.id === id)
  if (i < 0) throw new Error('查無此帳號。')
  // 與後端一致：還有專屬檔案就擋下，訊息寫明怎麼處理
  if (ownFiles(id).length > 0) throw new Error('這個帳號底下還有專屬檔案，請先刪除檔案，或把檔案的對象改成「全部供應商共用」。')
  rows.splice(i, 1)
  persist()
}

export async function listSupplierAccountDownloads(_id: string, _page = 1, _pageSize = 10): Promise<Paged<SupplierAccountDownloadLog>> {
  await delay()
  return { items: [], total: 0 }
}

export async function getSupplierAccountOptions(): Promise<SupplierAccountOption[]> {
  await delay()
  return accountTable().map((r) => ({
    id: r.id,
    companyName: String(r.companyName ?? ''),
    username: String(r.username ?? ''),
    isActive: r.isActive !== false,
  }))
}

export async function listSupplierDownloadLogs(_id: string, _page = 1, _pageSize = 10): Promise<Paged<SupplierFileLog>> {
  await delay()
  return { items: [], total: 0 }
}

/** 私有檔案沒有公開網址，展示模式也沒有實際檔案——走同一條錯誤處理。 */
export async function downloadSupplierFile(_id: string): Promise<void> {
  throw new Error('展示模式沒有實際檔案，正式上線後才能從後台下載。')
}

/** 資料備份：展示模式沒有資料庫可備份，清單永遠是空的，按下去直接說明。 */
export async function listBackups(): Promise<BackupJob[]> {
  await delay()
  return []
}

export async function createBackup(): Promise<BackupJob> {
  throw new Error('展示模式沒有資料庫可備份，正式上線後才能使用。')
}

export async function downloadBackup(_id: string): Promise<void> {
  throw new Error('展示模式沒有備份檔案。')
}
