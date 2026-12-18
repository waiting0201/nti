import { useEffect, useMemo, useState } from 'react'
import * as api from '@/api/client'
import type { Row } from '@/api/types'
import { SETTING_GROUPS, EMAIL_LOG } from '@/api/seed.manual'
import { LOCALE_LABEL, LOCALES, type Locale } from '@/lib/types'
import { Badge, Hint, Modal, Notice, toast } from '@/components/ui'
import { FieldInput, invalidateCategories } from '@/components/fields'
import { useAuth, ROLE_LABEL, type RoleCode } from '@/lib/auth'
import { ROLE_PERMISSIONS, permissionRowCount, CONTENT_UNITS } from '@/lib/permissions'
import { countPending, resolvePendingUploads } from '@/lib/pending-uploads'
import { ApiError } from '@/api/http'

/* ── 21 網站設定 ───────────────────────────────────────── */

export function SettingPage() {
  const { can } = useAuth()
  const canEdit = can('setting.edit')
  const [values, setValues] = useState<Record<string, string | { zh: string; en: string }>>({})
  const [loadError, setLoadError] = useState('')
  const [loaded, setLoaded] = useState(false)
  const [locale, setLocale] = useState<Locale>('zh')
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)

  /**
   * 讀取失敗要說出來。
   *
   * 原本是 `void api.getSettings().then(setValues)`——讀取失敗時 `values` 就停在 `{}`，
   * 十五個欄位一起空白，畫面上沒有任何異狀。於是「資料庫裡沒有值」與「根本沒讀到」
   * 長得一模一樣，看畫面的人分不出來，回報只能說「網站設定是空的」。
   */
  useEffect(() => {
    api
      .getSettings()
      .then(setValues)
      .catch((err) => setLoadError(err instanceof Error ? err.message : '讀取失敗'))
      .finally(() => setLoaded(true))
  }, [])

  /** 讀到了、但所有 key 都沒有值——資料庫還沒匯入，不是這一頁壞了 */
  const allEmpty =
    loaded &&
    !loadError &&
    Object.values(values).every((v) => (typeof v === 'string' ? !v : !v.zh && !v.en))

  const set = (key: string, v: string, i18n?: boolean) => {
    setValues((prev) => {
      if (!i18n) return { ...prev, [key]: v }
      const cur = prev[key]
      const obj = typeof cur === 'object' ? { ...cur } : { zh: '', en: '' }
      obj[locale] = v
      return { ...prev, [key]: obj }
    })
    setDirty(true)
  }

  const pendingCount = countPending(values)

  const read = (key: string, i18n?: boolean) => {
    const v = values[key]
    if (i18n) return typeof v === 'object' ? (v[locale] ?? '') : ''
    return typeof v === 'string' ? v : ''
  }

  return (
    <>
      <div className="page-h">
        <h1>21 · 網站設定</h1>
        <div className="sub">設定項目固定，不能自行新增。</div>
      </div>

      {loadError && (
        <Notice kind="danger">
          讀不到設定。下面的欄位空白是因為沒讀到資料，不是因為還沒填：{loadError}
        </Notice>
      )}
      {allEmpty && (
        <Notice kind="info">
          所有設定在資料庫裡都還沒有值。值不是在這一頁編出來的——mockup 已經有的那些由
          <code>db/content/220_site_setting.sql</code> 匯入，其餘等客戶提供後在這裡填。
        </Notice>
      )}

      <div className="locale-tabs">
        {LOCALES.map((l) => (
          <button key={l} className={locale === l ? 'active' : ''} onClick={() => setLocale(l)}>
            {LOCALE_LABEL[l]}
          </button>
        ))}
        <span className="fill" style={{ fontSize: 12, color: 'var(--grey-2)' }}>
          分頁只影響有多語標記的欄位（公司名稱、地址、營業時間、圖片 Alt）
        </span>
      </div>

      {SETTING_GROUPS.map((g) => (
        <div className="card" key={g.title}>
          <div className="card-h">
            <h2>{g.title}</h2>
          </div>
          <div className="card-b">
            <fieldset disabled={!canEdit} style={{ border: 0 }}>
              {g.fields.map((f) => (
                <FieldInput
                  key={f.key}
                  field={{
                    key: f.key,
                    label: f.label + (f.i18n ? `（${LOCALE_LABEL[locale]}）` : ''),
                    // bool 設定存字串 'true'／'false'，畫面上是開關
                    type: f.type === 'bool' ? 'switch' : f.type,
                    hint: f.hint,
                    i18n: f.i18n,
                  }}
                  value={f.type === 'bool' ? read(f.key) === 'true' : read(f.key, f.i18n)}
                  onChange={(v) => set(f.key, f.type === 'bool' ? (v ? 'true' : 'false') : String(v ?? ''), f.i18n)}
                />
              ))}
            </fieldset>
          </div>
        </div>
      ))}

      <div className="card">
        <div className="card-b btn-row">
          {dirty && (
            <span style={{ fontSize: 12.5, color: 'var(--warn)' }}>
              {pendingCount > 0 ? `有未儲存的變更，含 ${pendingCount} 個待上傳的檔案` : '有未儲存的變更'}
            </span>
          )}
          <span style={{ marginLeft: 'auto' }} />
          <button
            className="btn btn-primary"
            disabled={!canEdit || !dirty || saving}
            onClick={async () => {
              // 圖片欄位是選檔當下暫存、按這裡才真的送出（見 lib/pending-uploads）
              const next = structuredClone(values)
              // 寫入跟上傳一樣要接住錯誤：漏接的話後端擋下來時畫面毫無反應，
              // 操作者會以為設定存好了（見 EditPage 的同一段）
              let phase: 'upload' | 'write' = 'upload'
              setSaving(true)
              try {
                await resolvePendingUploads('setting', next)
                phase = 'write'
                await api.saveSettings(next)
                setValues(next)
                setDirty(false)
                toast('設定已儲存')
              } catch (err) {
                const code = err instanceof ApiError ? err.code : 'INTERNAL'
                toast(
                  phase === 'write' ? `${(err as Error).message}（設定尚未儲存）`
                  : code === 'UPLOAD_TYPE' ? '檔案格式不符，設定尚未儲存。'
                  : code === 'UPLOAD_SIZE' ? '檔案太大，設定尚未儲存。'
                  : `圖片上傳失敗，設定尚未儲存：${(err as Error).message}`,
                )
              } finally {
                setSaving(false)
              }
            }}
          >
            {saving ? '儲存中…' : '儲存設定'}
          </button>
        </div>
      </div>

      {/* 含個資與密碼雜湊，只給 setting.edit（種子裡只有超管）；後端權限表同一條 */}
      {canEdit && <BackupCard />}
    </>
  )
}

/* ── 21 網站設定：資料備份 ───────────────────────────────── */

const BACKUP_STATUS: Record<api.BackupJob['status'], [string, string]> = {
  queued: ['warn', '排隊中'],
  running: ['info', '產生中'],
  done: ['ok', '完成'],
  failed: ['danger', '失敗'],
}

/** 後端存 UTC，畫面一律顯示台北時間 */
const fmtTaipei = (iso: string | null | undefined) =>
  iso
    ? new Date(iso).toLocaleString('zh-TW', {
        timeZone: 'Asia/Taipei', hour12: false,
        year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
      })
    : '—'

const fmtBytes = (n: number | null | undefined) =>
  n == null ? '—'
  : n >= 1024 ** 3 ? `${(n / 1024 ** 3).toFixed(2)} GB`
  : n >= 1024 ** 2 ? `${(n / 1024 ** 2).toFixed(1)} MB`
  : `${Math.max(1, Math.round(n / 1024))} KB`

/**
 * 資料庫每張表轉 JSON ＋ Blob 三個容器的檔案，打包成一個 zip（後端 BackupService）。
 *
 * 按下去只是排隊：後端每分鐘撿一次，產生完之後這裡才出現「下載」。有排隊或產生中的工作時
 * 每 3 秒重抓一次清單，其餘時間不輪詢。只保留最近 5 份，更舊的由後端自動刪除。
 */
function BackupCard() {
  const [jobs, setJobs] = useState<api.BackupJob[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [downloading, setDownloading] = useState('')

  const load = () =>
    api
      .listBackups()
      .then(setJobs)
      .catch((err: Error) => {
        setJobs((prev) => prev ?? [])
        toast(`讀不到備份清單：${err.message}`)
      })

  useEffect(() => {
    void load()
  }, [])

  const active = jobs?.some((j) => j.status === 'queued' || j.status === 'running') ?? false

  useEffect(() => {
    if (!active) return
    const timer = window.setInterval(() => void load(), 3000)
    return () => window.clearInterval(timer)
  }, [active])

  return (
    <div className="card">
      <div className="card-h">
        <h2>資料備份</h2>
        <span style={{ marginLeft: 'auto', fontSize: 12.5, color: 'var(--grey-2)' }}>保留最近 5 份</span>
      </div>
      <div className="card-b">
        <Notice kind="info">
          把資料庫所有資料表（JSON）與上傳過的檔案（圖片、報價附件、供應商檔案）打包成一個 zip。
          按下「建立備份」後約一分鐘內開始產生，完成後即可下載；下載連結 15 分鐘內有效，過期再按一次就好，檔案不受影響。
        </Notice>
        <Notice kind="danger">
          備份檔內含客戶個資（報價、聯絡表單）與帳號密碼雜湊，請存放在安全的地方，不要轉寄或上傳到公開空間。
        </Notice>
        <div className="btn-row" style={{ marginTop: 12 }}>
          <button
            className="btn btn-primary"
            disabled={busy || active}
            onClick={async () => {
              setBusy(true)
              try {
                const job = await api.createBackup()
                setJobs((prev) => [job, ...(prev ?? [])])
                toast('已開始產生備份，完成後會出現下載按鈕')
              } catch (err) {
                toast((err as Error).message)
                void load()
              } finally {
                setBusy(false)
              }
            }}
          >
            {active ? '備份產生中…' : busy ? '送出中…' : '建立備份'}
          </button>
        </div>
      </div>
      {!jobs ? (
        <div className="empty">載入中…</div>
      ) : jobs.length === 0 ? (
        <div className="empty">還沒有備份。</div>
      ) : (
        <table className="list">
          <thead>
            <tr>
              <th style={{ width: 150 }}>建立時間</th>
              <th style={{ width: 90 }}>狀態</th>
              <th>內容</th>
              <th style={{ width: 100 }}>大小</th>
              <th style={{ width: 120 }}>建立者</th>
              <th style={{ width: 90 }} />
            </tr>
          </thead>
          <tbody>
            {jobs.map((j) => (
              <tr key={j.id}>
                <td>{fmtTaipei(j.createdAt)}</td>
                <td>
                  <Badge kind={BACKUP_STATUS[j.status][0]}>{BACKUP_STATUS[j.status][1]}</Badge>
                </td>
                <td>
                  {j.status === 'done'
                    ? `${j.tableCount} 張表 ${j.rowCount?.toLocaleString()} 筆、${j.fileCount?.toLocaleString()} 個檔案`
                    : j.status === 'failed'
                      ? <span style={{ color: 'var(--danger)' }}>{j.error ?? '產生失敗'}</span>
                      : j.status === 'running' ? '正在打包，資料量大時需要幾分鐘…' : '等待開始（約一分鐘內）'}
                </td>
                <td>{fmtBytes(j.sizeBytes)}</td>
                <td>{j.createdByName ?? '—'}</td>
                <td>
                  {j.status === 'done' && (
                    <button
                      className="btn btn-sm"
                      disabled={downloading === j.id}
                      onClick={async () => {
                        setDownloading(j.id)
                        try {
                          await api.downloadBackup(j.id)
                        } catch (err) {
                          toast((err as Error).message)
                        } finally {
                          setDownloading('')
                        }
                      }}
                    >
                      {downloading === j.id ? '取得中…' : '下載'}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}

/* ── 22 分類管理 ───────────────────────────────────────── */

const CATEGORY_TYPES: Array<[string, string]> = [
  ['News', '最新消息'],
  ['Project', '案例實績'],
  ['Vlog', 'Green Vlog'],
  ['Faq', 'FAQ'],
  // 08 的 logo 與 08b 的文字清單共用（2026-11-09）：首頁 Proof 牆的分卡＝認證頁的區塊
  ['Certification', '認證分類'],
  ['Facility', '設備與廠房'],
  ['SupplierNotice', '供應商公告'],
  ['Industry', '產業別'],
  // 後端的值域是 QuoteMaterial（Api/Common/Constants.cs 的 CategoryTypes），不是 Material——
  // 原本寫成 Material，這個分頁永遠是空的
  ['QuoteMaterial', '報價材質'],
]

/**
 * 新增了也不會出現在前台的型別：它們的前台出口是寫死的，不是讀分類清單。
 * 這幾種只開放改名稱／排序／啟用，不給新增——建出來的分類沒有地方可以顯示，
 * 只會讓人以為前台壞了。
 */
const FIXED_CATEGORY_TYPES: Record<string, string> = {
  Facility: '「設備與廠房」的分類對應四個固定子頁（印前／環保印刷／印後／品質），新增的分類前台沒有頁面可以顯示，所以不開放新增；名稱、排序與啟用可以改。',
  Industry: '報價表單的「產業別」選項目前寫在前台頁面裡，新增的分類不會出現在表單上，所以不開放新增（要加選項屬改版範圍）。',
  QuoteMaterial: '報價表單的「材質」選項目前寫在前台頁面裡，新增的分類不會出現在表單上，所以不開放新增（要加選項屬改版範圍）。',
}

/** 只提示、不擋新增：名稱容易和別的下拉選單混淆的型別 */
const CATEGORY_TYPE_NOTES: Record<string, string> = {
  Certification:
    '同一套分類用在兩個地方：首頁 Proof 牆（08 有 logo 的認證，一個分類一張卡）與認證頁下方的清單（08b 文字項目，一個分類一個區塊）。名稱就是卡片標題與區塊大標，排序決定先後（認證頁的中段橫幅固定在第 2 個區塊之後）。某個分類在那個地方沒有內容就不顯示——例如「獲獎紀錄」沒有 logo，就只出現在認證頁。停用＝兩邊都隱藏。',
}

/** 代號：小寫英數與連字號，與種子一致（esg、pre-press、food-beverage…）；欄位是 ASCII 40 */
const CATEGORY_CODE_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const CATEGORY_NAME_MAX = 80

type CategoryDraft = {
  id: string | null
  code: string
  zh: string
  en: string
  sortOrder: string
  isActive: boolean
}

export function CategoryPage() {
  const { can } = useAuth()
  const canEdit = can('category.edit')
  const canDelete = can('category.delete')

  const [type, setType] = useState('News')
  const [rows, setRows] = useState<Row[]>([])
  const [confirm, setConfirm] = useState<Row | null>(null)
  const [draft, setDraft] = useState<CategoryDraft | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const load = () => void api.listAll('category').then(setRows)
  useEffect(load, [])

  /** 異動後：重抓本頁，也讓內容單元的分類下拉選單一起更新 */
  const reload = () => {
    load()
    invalidateCategories()
  }

  const shown = rows.filter((r) => r.categoryType === type)
  const typeLabel = CATEGORY_TYPES.find(([code]) => code === type)?.[1] ?? type
  const fixedNote = FIXED_CATEGORY_TYPES[type]
  const typeNote = CATEGORY_TYPE_NOTES[type]

  const openNew = () => {
    const maxSort = shown.reduce((m, r) => Math.max(m, Number(r.sortOrder ?? 0)), 0)
    setError('')
    setDraft({ id: null, code: '', zh: '', en: '', sortOrder: String(maxSort + 10), isActive: true })
  }

  const openEdit = (c: Row) => {
    setError('')
    setDraft({
      id: c.id,
      code: String(c.code ?? ''),
      zh: String(c.i18n?.zh?.name ?? ''),
      en: String(c.i18n?.en?.name ?? ''),
      sortOrder: String(c.sortOrder ?? 0),
      isActive: c.isActive !== false,
    })
  }

  /** 前端先擋一輪，訊息講得出是哪一欄；後端仍會再驗（同型別代號重複回 409） */
  const validate = (d: CategoryDraft): string => {
    if (!d.id) {
      if (!d.code) return '請填代號。'
      if (d.code.length > 40) return '代號最多 40 字元。'
      if (!CATEGORY_CODE_PATTERN.test(d.code)) return '代號只能用小寫英文、數字與連字號（例：green-printing）。'
      if (shown.some((r) => r.code === d.code)) return `「${typeLabel}」已經有代號 ${d.code} 的分類。`
    }
    if (!d.zh.trim() || !d.en.trim()) return '中文與英文名稱都要填——前台兩個語系各顯示自己的名稱。'
    if (d.zh.trim().length > CATEGORY_NAME_MAX || d.en.trim().length > CATEGORY_NAME_MAX)
      return `名稱最多 ${CATEGORY_NAME_MAX} 字。`
    if (!/^\d+$/.test(d.sortOrder.trim())) return '排序請填 0 以上的整數。'
    return ''
  }

  const submit = async () => {
    if (!draft || saving) return
    const message = validate(draft)
    if (message) {
      setError(message)
      return
    }
    const payload = {
      categoryType: type,
      code: draft.code,
      sortOrder: Number(draft.sortOrder),
      isActive: draft.isActive,
      i18n: { zh: { name: draft.zh.trim() }, en: { name: draft.en.trim() } },
    }
    setSaving(true)
    try {
      if (draft.id) {
        const original = rows.find((r) => r.id === draft.id)
        await api.save('category', { ...original, ...payload, id: draft.id } as Row)
        toast('分類已更新')
      } else {
        await api.create('category', payload as Omit<Row, 'id'>)
        toast('分類已新增')
      }
      setDraft(null)
      reload()
    } catch (err) {
      setError(err instanceof ApiError || err instanceof Error ? err.message : '儲存失敗，請稍後再試。')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <div className="page-h">
        <h1>22 · 分類管理</h1>
        <div className="sub">已被引用的分類不可刪除，只能停用。九種分類共 {rows.length} 筆。</div>
      </div>

      <div className="locale-tabs" style={{ flexWrap: 'wrap' }}>
        {CATEGORY_TYPES.map(([code, label]) => (
          <button key={code} className={type === code ? 'active' : ''} onClick={() => setType(code)}>
            {label}
          </button>
        ))}
      </div>

      {fixedNote && <Notice kind="info">{fixedNote}</Notice>}
      {typeNote && <Notice kind="info">{typeNote}</Notice>}

      <div className="card">
        <div className="card-h">
          <h2>{typeLabel}</h2>
          <span style={{ marginLeft: 'auto' }} />
          {canEdit && !fixedNote && (
            <button className="btn btn-primary btn-sm" onClick={openNew}>
              ＋ 新增分類
            </button>
          )}
        </div>
        <table className="list">
          <thead>
            <tr>
              <th style={{ width: 160 }}>代號 Code</th>
              <th>中文名稱</th>
              <th>English</th>
              <th style={{ width: 90 }}>排序</th>
              <th style={{ width: 100 }}>引用筆數</th>
              <th style={{ width: 90 }}>啟用</th>
              <th style={{ width: 150 }} />
            </tr>
          </thead>
          <tbody>
            {shown.length === 0 && (
              <tr>
                <td colSpan={7} className="empty">
                  這一類還沒有分類。
                </td>
              </tr>
            )}
            {shown.map((c) => {
              const usage = api.categoryUsage(c.id)
              return (
                <tr key={c.id}>
                  <td>
                    <code style={{ fontSize: 12 }}>{String(c.code)}</code>
                  </td>
                  <td className="row-title">{String(c.i18n?.zh?.name ?? '')}</td>
                  <td>{String(c.i18n?.en?.name ?? '')}</td>
                  <td>{String(c.sortOrder ?? '')}</td>
                  <td>{usage}</td>
                  <td>
                    <Badge kind={c.isActive === false ? 'off' : 'ok'}>{c.isActive === false ? '停用' : '啟用'}</Badge>
                  </td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    <button className="btn btn-sm" onClick={() => openEdit(c)}>
                      {canEdit ? '編輯' : '檢視'}
                    </button>{' '}
                    <button
                      className="btn btn-sm btn-danger"
                      // 停用是改欄位（category.edit），刪除是刪除（category.delete）——
                      // 兩顆按鈕長在同一個位置，權限也要各認各的
                      disabled={usage > 0 ? !canEdit || c.isActive === false : !canDelete}
                      onClick={() => setConfirm(c)}
                    >
                      {usage > 0 ? '停用' : '刪除'}
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {draft && (
        <Modal
          title={draft.id ? `編輯分類 · ${draft.code}` : `新增分類 · ${typeLabel}`}
          confirmLabel={saving ? '儲存中…' : draft.id ? '儲存' : '建立'}
          onCancel={() => setDraft(null)}
          onConfirm={canEdit ? submit : undefined}
        >
          <fieldset disabled={!canEdit || saving} style={{ border: 0, padding: 0 }}>
            <div className="field">
              <label>
                代號 Code{!draft.id && <span className="req">*</span>}
              </label>
              {/* 代號建立後唯讀：下游內容表用（型別, 代號）綁著，後端也不收修改 */}
              <input
                value={draft.code}
                disabled={draft.id !== null}
                maxLength={40}
                onChange={(e) => setDraft({ ...draft, code: e.target.value.trim().toLowerCase() })}
                placeholder="green-printing"
              />
              <div className="hint">
                {draft.id
                  ? '代號建立後不可修改。'
                  : '小寫英文、數字與連字號；同一類不可重複，建立後不可修改。前台不會顯示代號。'}
              </div>
            </div>
            <div className="field">
              <label>
                中文名稱<span className="req">*</span>
              </label>
              <input
                value={draft.zh}
                maxLength={CATEGORY_NAME_MAX}
                onChange={(e) => setDraft({ ...draft, zh: e.target.value })}
              />
            </div>
            <div className="field">
              <label>
                English<span className="req">*</span>
              </label>
              <input
                value={draft.en}
                maxLength={CATEGORY_NAME_MAX}
                onChange={(e) => setDraft({ ...draft, en: e.target.value })}
              />
            </div>
            <div className="field">
              <label>排序</label>
              <input
                type="number"
                min={0}
                step={10}
                value={draft.sortOrder}
                onChange={(e) => setDraft({ ...draft, sortOrder: e.target.value })}
              />
              <div className="hint">數字小的排前面，影響下拉選單與前台分組的順序。</div>
            </div>
            <div className="field">
              <label>啟用</label>
              <label className="switch">
                <input
                  type="checkbox"
                  checked={draft.isActive}
                  onChange={(e) => setDraft({ ...draft, isActive: e.target.checked })}
                />
                <span className="track" />
                <span style={{ fontSize: 12.5 }}>{draft.isActive ? '啟用' : '停用'}</span>
              </label>
              <div className="hint">停用後不會出現在新增內容的下拉選單，既有內容不受影響。</div>
            </div>
          </fieldset>
          {error && <Notice>{error}</Notice>}
        </Modal>
      )}

      {confirm && (
        <Modal
          title={api.categoryUsage(confirm.id) > 0 ? '停用分類' : '刪除分類'}
          confirmKind="btn-danger"
          confirmLabel={api.categoryUsage(confirm.id) > 0 ? '停用' : '刪除'}
          onCancel={() => setConfirm(null)}
          onConfirm={async () => {
            const usage = api.categoryUsage(confirm.id)
            try {
              if (usage > 0) await api.save('category', { ...confirm, isActive: false })
              else await api.remove('category', [confirm.id])
              toast(usage > 0 ? '分類已停用' : '分類已刪除')
            } catch (err) {
              toast(err instanceof Error ? err.message : '操作失敗，請稍後再試。')
            }
            setConfirm(null)
            reload()
          }}
        >
          {api.categoryUsage(confirm.id) > 0 ? (
            <>
              「{String(confirm.i18n?.zh?.name)}」目前有 <b>{api.categoryUsage(confirm.id)}</b> 筆內容引用，不能刪除。
              停用後不會再出現在新增內容的下拉選單，既有內容不受影響。
            </>
          ) : (
            <>
              沒有任何內容引用「{String(confirm.i18n?.zh?.name)}」，可以安全刪除。
              <br />
              <b>這是真的刪除，無法還原</b>；要再用同一個代號得重新建立一筆。
            </>
          )}
        </Modal>
      )}
    </>
  )
}

/* ── 23 管理員與角色 ───────────────────────────────────── */

const MATRIX_ROWS: Array<{ label: string; codes: string[] }> = [
  { label: '內容單元 01–14 檢視', codes: CONTENT_UNITS.map((u) => `${u}.view`) },
  { label: '內容單元 01–14 新增／編輯／排序', codes: CONTENT_UNITS.map((u) => `${u}.edit`) },
  { label: '內容單元 01–14 上下架', codes: CONTENT_UNITS.map((u) => `${u}.publish`) },
  { label: '內容單元 01–14 刪除', codes: CONTENT_UNITS.map((u) => `${u}.delete`) },
  { label: '15 頁面 SEO', codes: ['page.edit'] },
  { label: '15 頁面：刪除', codes: ['page.delete'] },
  { label: '17 報價 ／ 18 聯絡：檢視・改狀態', codes: ['quote.edit', 'contact.edit'] },
  { label: '17 報價：附件下載・匯出 CSV', codes: ['quote.download', 'quote.export'] },
  { label: '17 報價 ／ 18 聯絡：刪除', codes: ['quote.delete', 'contact.delete'] },
  { label: '21 網站設定 ／ 22 分類', codes: ['setting.edit', 'category.edit'] },

  { label: '23 管理員與角色', codes: ['admin.edit'] },
  { label: '24 信件紀錄', codes: ['audit.view'] },
  { label: '26 供應商帳號（含下載紀錄）', codes: ['supplier-account.edit'] },
]

type Draft = {
  id: string | null
  username: string
  displayName: string
  email: string
  roleId: number
  isActive: boolean
  /** 新增時是必填的初始密碼；編輯時留空＝不改密碼。 */
  password: string
  password2: string
}

const NEW_DRAFT: Draft = {
  id: null, username: '', displayName: '', email: '', roleId: 2, isActive: true, password: '', password2: '',
}

/** 與後端 `AuthHandler.MinPasswordLength`、Login.tsx 的 `MIN_PASSWORD_LENGTH` 同一個值。 */
const MIN_PASSWORD_LENGTH = 6

export function AdminUsersPage() {
  const { can, session } = useAuth()
  const canEdit = can('admin.edit')
  const canDelete = can('admin.delete')

  const [users, setUsers] = useState<api.AdminAccount[]>([])
  const [roles, setRoles] = useState<api.AdminRole[]>([])
  const [loading, setLoading] = useState(true)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [confirm, setConfirm] = useState<api.AdminAccount | null>(null)
  const counts = useMemo(permissionRowCount, [])

  const load = () => {
    setLoading(true)
    void Promise.all([api.listAdmins(), api.listRoles()])
      .then(([u, r]) => {
        setUsers(u)
        setRoles(r)
      })
      .catch((e: Error) => toast(e.message))
      .finally(() => setLoading(false))
  }
  useEffect(load, [])

  const roleName = (code: string) => ROLE_LABEL[code as RoleCode] ?? code
  const isSelf = (u: api.AdminAccount) => u.username === session?.username

  /** 停用／刪除自己都會把自己鎖在外面，後端也會擋（回 409）；這裡先不給按。 */
  const lastSuperAdmin = (u: api.AdminAccount) =>
    u.roleCode === 'SuperAdmin' &&
    users.filter((x) => x.roleCode === 'SuperAdmin' && x.isActive).length <= 1

  async function submit() {
    if (!draft) return
    const username = draft.username.trim()
    const displayName = draft.displayName.trim()

    if (!displayName) return toast('顯示名稱為必填。')
    if (!draft.id && username.length < 3) return toast('帳號至少 3 個字。')

    // 新增一定要設密碼；編輯時留空代表這次不改密碼
    const password = draft.password
    if (!draft.id && !password) return toast('請設定密碼。')
    if (password) {
      if (password.length < MIN_PASSWORD_LENGTH) return toast(`密碼至少 ${MIN_PASSWORD_LENGTH} 碼。`)
      if (password !== draft.password2) return toast('兩次輸入的密碼不一致。')
    }

    try {
      if (draft.id) {
        await api.updateAdmin(draft.id, {
          // 清空信箱要送空字串，不是 null——後端把 null 當成「這次沒改」，
          // 送 null 會讓「把信箱刪掉」這個動作靜靜地沒有生效
          displayName,
          email: draft.email.trim(),
          roleId: draft.roleId,
          isActive: draft.isActive,
        })
        // 密碼走另一支端點，只有真的填了才送
        if (password) await api.setAdminPassword(draft.id, password)
        toast(password ? '已更新，密碼已重設' : '已更新')
      } else {
        await api.createAdmin({
          username,
          displayName,
          email: draft.email.trim() || undefined,
          roleId: draft.roleId,
          password,
        })
        toast('已建立，請把帳號密碼轉交給對方')
      }
      setDraft(null)
      load()
    } catch (e) {
      toast((e as Error).message)
    }
  }

  return (
    <>
      <div className="page-h">
        <h1>23 · 管理員與角色</h1>
        <div className="sub">不可停用或降級自己；系統至少保留一名啟用中的超級管理員。</div>
      </div>

      <div className="card">
        <div className="card-h">
          <h2>管理員</h2>
          <span style={{ marginLeft: 'auto' }} />
          {canEdit && (
            <button className="btn btn-primary btn-sm" onClick={() => setDraft({ ...NEW_DRAFT })}>
              ＋ 新增管理員
            </button>
          )}
        </div>
        {loading ? (
          <div className="empty">載入中…</div>
        ) : (
          <table className="list">
            <thead>
              <tr>
                <th style={{ width: 180 }}>帳號</th>
                <th>通知信箱</th>
                <th style={{ width: 160 }}>顯示名稱</th>
                <th style={{ width: 130 }}>角色</th>
                <th style={{ width: 90 }}>啟用</th>
                <th style={{ width: 180 }}>最後登入</th>
                <th style={{ width: 150 }} />
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="row-title">{u.username}</td>
                  <td>{u.email ?? <span style={{ color: 'var(--grey-2)' }}>—</span>}</td>
                  <td>{u.displayName}</td>
                  <td>{roleName(u.roleCode)}</td>
                  <td>
                    <Badge kind={u.isActive ? 'ok' : 'off'}>{u.isActive ? '啟用' : '停用'}</Badge>
                  </td>
                  <td>{u.lastLoginAt ? u.lastLoginAt.replace('T', ' ').replace('Z', '').slice(0, 16) : '—'}</td>
                  <td className="btn-row">
                    <button
                      className="btn btn-sm"
                      onClick={() =>
                        setDraft({
                          id: u.id,
                          username: u.username,
                          displayName: u.displayName,
                          email: u.email ?? '',
                          roleId: u.roleId,
                          isActive: u.isActive,
                          password: '',
                          password2: '',
                        })
                      }
                    >
                      {canEdit ? '編輯' : '檢視'}
                    </button>
                    <button
                      className="btn btn-sm btn-danger"
                      disabled={!canDelete || isSelf(u) || lastSuperAdmin(u)}
                      title={
                        isSelf(u)
                          ? '不能刪除自己的帳號'
                          : lastSuperAdmin(u)
                            ? '至少要保留一位可用的超級管理員'
                            : ''
                      }
                      onClick={() => setConfirm(u)}
                    >
                      刪除
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <div className="card-b">
          <Notice kind="info">
            帳號不限定 email 格式；密碼由建立者當場設定並轉交，系統不寄啟用信或密碼重設信。
            忘記密碼時，在編輯視窗直接重設一組新的。通知信箱只用來收系統通知，與登入無關。
            登入失敗不鎖定帳號（那會讓人被惡意鎖在外面），連續嘗試登入由登入頁的機器人驗證擋下。
          </Notice>
        </div>
      </div>

      <div className="card">
        <div className="card-h">
          <h2>權限矩陣</h2>
          <span style={{ marginLeft: 'auto', fontSize: 12, color: 'var(--grey-2)' }}>
            展開後共 {counts.total} 列（超級管理員 {counts.SuperAdmin}／內容編輯 {counts.Editor}／檢視者 {counts.Viewer}）
          </span>
        </div>
        <div className="card-b">
          <table className="matrix">
            <thead>
              <tr>
                <th>動作</th>
                <th style={{ width: 110 }}>超級管理員</th>
                <th style={{ width: 110 }}>內容編輯</th>
                <th style={{ width: 110 }}>檢視者</th>
              </tr>
            </thead>
            <tbody>
              {MATRIX_ROWS.map((r) => (
                <tr key={r.label}>
                  <td>{r.label}</td>
                  {(['SuperAdmin', 'Editor', 'Viewer'] as RoleCode[]).map((role) => {
                    const all = r.codes.every((c) => ROLE_PERMISSIONS[role].has(c))
                    const some = r.codes.some((c) => ROLE_PERMISSIONS[role].has(c))
                    return (
                      <td key={role} className="c">
                        {all ? '✓' : some ? '部分' : '—'}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          <Hint text="**這張表是權限的依據**：✓ 代表整組動作都可以，「部分」代表只開放其中幾項。要調整請聯絡系統維護人員。" />
        </div>
      </div>

      {draft && (
        <Modal
          title={draft.id ? `編輯管理員 · ${draft.username}` : '新增管理員'}
          confirmLabel={draft.id ? '儲存' : '建立'}
          onCancel={() => setDraft(null)}
          onConfirm={canEdit ? submit : undefined}
        >
          <fieldset disabled={!canEdit} style={{ border: 0, padding: 0 }}>
            <div className="field">
              <label>
                帳號<span className="req">*</span>
              </label>
              {/* 帳號建立後唯讀：改帳號等於換一個人，稽核紀錄會對不上（後端也不收） */}
              <input
                value={draft.username}
                disabled={draft.id !== null}
                onChange={(e) => setDraft({ ...draft, username: e.target.value })}
                placeholder="不限定 email 格式，3–80 字、不含空白"
              />
            </div>
            <div className="field">
              <label>
                顯示名稱<span className="req">*</span>
              </label>
              <input value={draft.displayName} onChange={(e) => setDraft({ ...draft, displayName: e.target.value })} />
            </div>
            <div className="field">
              <label>通知信箱（選填）</label>
              <input
                value={draft.email}
                onChange={(e) => setDraft({ ...draft, email: e.target.value })}
                placeholder="只用來收系統通知，與登入無關"
              />
            </div>
            <div className="field">
              <label>
                {draft.id ? '重設密碼（留空＝不改）' : '密碼'}
                {!draft.id && <span className="req">*</span>}
              </label>
              <input
                type="password"
                autoComplete="new-password"
                value={draft.password}
                onChange={(e) => setDraft({ ...draft, password: e.target.value })}
                placeholder={`至少 ${MIN_PASSWORD_LENGTH} 碼`}
              />
            </div>
            <div className="field">
              <label>
                再輸入一次
                {!draft.id && <span className="req">*</span>}
              </label>
              <input
                type="password"
                autoComplete="new-password"
                value={draft.password2}
                onChange={(e) => setDraft({ ...draft, password2: e.target.value })}
              />
            </div>
            <div className="field">
              <label>角色</label>
              <select value={draft.roleId} onChange={(e) => setDraft({ ...draft, roleId: Number(e.target.value) })}>
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {roleName(r.code)}
                  </option>
                ))}
              </select>
            </div>
            {draft.id && (
              <div className="field">
                <label>啟用</label>
                {/* 停用自己等於把自己鎖在外面，後端也會回 409 */}
                <label className="switch">
                  <input
                    type="checkbox"
                    checked={draft.isActive}
                    disabled={draft.username === session?.username}
                    onChange={(e) => setDraft({ ...draft, isActive: e.target.checked })}
                  />
                  <span className="track" />
                  <span style={{ fontSize: 12.5 }}>{draft.isActive ? '啟用' : '停用'}</span>
                </label>
              </div>
            )}
          </fieldset>
          <Hint
            text={
              draft.id
                ? '重設密碼會**立刻生效**，對方下次要用新密碼登入——請當面轉交，系統不會寄信通知。'
                : '密碼由你設定，**不寄啟用信**；建立後請把帳號密碼當面轉交，對方可自行到後台改。'
            }
          />
        </Modal>
      )}

      {confirm && (
        <Modal
          title="刪除管理員"
          confirmKind="btn-danger"
          confirmLabel="確定刪除"
          onCancel={() => setConfirm(null)}
          onConfirm={async () => {
            try {
              await api.deleteAdmin(confirm.id)
              toast('已刪除')
            } catch (e) {
              toast((e as Error).message)
            }
            setConfirm(null)
            load()
          }}
        >
          「{confirm.displayName}（{confirm.username}）」會被<b>真的刪除</b>，之後同一個帳號名可以重新建立。
          此人建立或修改過的內容不受影響，只是不再對得回一個帳號。
        </Modal>
      )}

    </>
  )
}

/* ── 24 信件紀錄 ───────────────────────────────────────── */

export function AuditPage() {
  const { can } = useAuth()

  return (
    <>
      <div className="page-h">
        <h1>24 · 信件紀錄</h1>
        <div className="sub">唯讀。寄信結果與失敗原因，失敗的可重寄。</div>
      </div>

      <div className="card">
        <table className="list">
          <thead>
            <tr>
              <th style={{ width: 170 }}>時間</th>
              <th style={{ width: 240 }}>收件者</th>
              <th>主旨</th>
              <th style={{ width: 80 }}>狀態</th>
              <th style={{ width: 300 }}>失敗原因</th>
              <th style={{ width: 80 }} />
            </tr>
          </thead>
          <tbody>
            {EMAIL_LOG.map((e) => (
              <tr key={e.id}>
                <td>{e.at.replace('T', ' ').replace('Z', '')}</td>
                <td>{e.to}</td>
                <td className="row-title">{e.subject}</td>
                <td>
                  <Badge kind={e.status === '成功' ? 'ok' : 'danger'}>{e.status}</Badge>
                </td>
                <td className="diff">{e.error || '—'}</td>
                <td>
                  {e.status === '失敗' && (
                    <button
                      className="btn btn-sm"
                      disabled={!can('audit.resend')}
                      title={can('audit.resend') ? '' : '需要 audit.resend 權限'}
                      onClick={() => toast('已重新寄送')}
                    >
                      重寄
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
