import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import * as api from '@/api/client'
import { useAuth } from '@/lib/auth'
import { Badge, Hint, Modal, Notice, Pager, toast, useUnsavedGuard } from '@/components/ui'
import { invalidateOptionSource, useOptionSource } from '@/components/fields'

/**
 * 26 供應商帳號（2026-12-18）與 14 下載專區的附屬畫面。
 *
 * 帳號的做法對齊 23 管理員：帳號建立後唯讀、密碼由建立者當場指定（至少 6 碼、輸入兩次）、
 * 編輯時填了新密碼才重設、系統不寄信。差別在這裡是整頁而不是視窗——編輯頁還要放
 * 這家的專屬檔案與下載紀錄。
 */

/** 與後端 `AuthHandler.MinPasswordLength`、23 管理員的同名常數同一個值 */
const MIN_PASSWORD_LENGTH = 6
const PAGE_SIZE = 20
const LOG_PAGE_SIZE = 10

const fmtTime = (iso: string | null | undefined) => (iso ? iso.replace('T', ' ').replace('Z', '').slice(0, 16) : '—')
const dash = <span style={{ color: 'var(--grey-2)' }}>—</span>

/* ── 26 清單 ───────────────────────────────────────────── */

export function SupplierAccountListPage() {
  const { can } = useAuth()
  const nav = useNavigate()
  const canEdit = can('supplier-account.edit')
  const canDelete = can('supplier-account.delete')

  const [rows, setRows] = useState<api.SupplierAccountRow[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [keyword, setKeyword] = useState('')
  const [status, setStatus] = useState<'' | 'active' | 'inactive'>('')
  const [loading, setLoading] = useState(true)
  const [confirm, setConfirm] = useState<api.SupplierAccountRow | null>(null)

  const load = useCallback(() => {
    setLoading(true)
    api
      .listSupplierAccounts({ page, pageSize: PAGE_SIZE, keyword, status })
      .then((res) => {
        setRows(res.items)
        setTotal(res.total)
      })
      .catch((e: Error) => toast(e.message))
      .finally(() => setLoading(false))
  }, [page, keyword, status])
  useEffect(load, [load])

  async function doDelete() {
    if (!confirm) return
    try {
      await api.deleteSupplierAccount(confirm.id)
      invalidateOptionSource('supplierAccounts')
      toast('已刪除')
    } catch (e) {
      // 底下還有專屬檔案時後端回 409，訊息已寫明怎麼處理（先刪檔，或把對象改成共用）——原文顯示
      toast(e instanceof Error ? e.message : '刪除失敗，請稍後再試。')
    }
    setConfirm(null)
    load()
  }

  return (
    <>
      <div className="page-h">
        <h1>26 · 供應商帳號</h1>
        <div className="sub">前台位置：供應商專區 登入</div>
      </div>

      <Notice kind="info">
        每家供應商一組帳號，帳密由你設定並當面轉交，系統不寄信。停用＝立即無法登入；
        底下還有專屬檔案的帳號不能刪除，要保留下載紀錄請用「停用」。
        供應商專區本身開不開放，在「21 網站設定」裡切換。
      </Notice>

      <div className="card" style={{ marginTop: 14 }}>
        <div className="toolbar">
          <input
            type="search"
            placeholder="搜尋公司名稱、帳號、聯絡人"
            defaultValue={keyword}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return
              setKeyword((e.target as HTMLInputElement).value)
              setPage(1)
            }}
            onBlur={(e) => {
              if (e.target.value === keyword) return
              setKeyword(e.target.value)
              setPage(1)
            }}
          />
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as typeof status)
              setPage(1)
            }}
          >
            <option value="">全部狀態</option>
            <option value="active">啟用中</option>
            <option value="inactive">已停用</option>
          </select>
          <div className="spacer" style={{ marginLeft: 'auto' }} />
          {canEdit && (
            <button className="btn btn-primary btn-sm" onClick={() => nav('/u/supplier-account/new')}>
              ＋ 新增帳號
            </button>
          )}
        </div>

        {loading ? (
          <div className="empty">載入中…</div>
        ) : rows.length === 0 ? (
          <div className="empty">沒有符合條件的帳號。</div>
        ) : (
          <table className="list">
            <thead>
              <tr>
                <th>公司名稱</th>
                <th style={{ width: 150 }}>帳號</th>
                <th style={{ width: 100 }}>專屬檔案數</th>
                <th style={{ width: 100 }}>下載次數</th>
                <th style={{ width: 150 }}>最後下載</th>
                <th style={{ width: 150 }}>最後登入</th>
                <th style={{ width: 80 }}>啟用</th>
                <th style={{ width: canDelete ? 140 : 80 }} />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="row-title">{r.companyName}</td>
                  <td>{r.username}</td>
                  <td>{r.fileCount}</td>
                  <td>{r.downloadCount}</td>
                  <td>{fmtTime(r.lastDownloadAt)}</td>
                  <td>{fmtTime(r.lastLoginAt)}</td>
                  <td>
                    <Badge kind={r.isActive ? 'ok' : 'off'}>{r.isActive ? '啟用' : '停用'}</Badge>
                  </td>
                  <td>
                    <div className="btn-row">
                      <Link className="btn btn-sm" to={`/u/supplier-account/${r.id}`}>
                        {canEdit ? '編輯' : '檢視'}
                      </Link>
                      {canDelete && (
                        <button className="btn btn-sm btn-danger" onClick={() => setConfirm(r)}>
                          刪除
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <Pager page={page} pageSize={PAGE_SIZE} total={total} onPage={setPage} />
      </div>

      {confirm && (
        <Modal
          title="刪除供應商帳號"
          confirmLabel="確定刪除"
          confirmKind="btn-danger"
          onConfirm={doDelete}
          onCancel={() => setConfirm(null)}
        >
          「{confirm.companyName}（{confirm.username}）」會被<b>真的刪除</b>，這家的<b>下載紀錄一併刪除</b>，無法還原。
          <br />
          底下還有專屬檔案時無法刪除；只是不想讓他登入的話，請改用「停用」。
        </Modal>
      )}
    </>
  )
}

/* ── 26 編輯／新增 ─────────────────────────────────────── */

type Draft = {
  username: string
  password: string
  password2: string
  companyName: string
  contactName: string
  email: string
  note: string
  isActive: boolean
}

const BLANK: Draft = {
  username: '', password: '', password2: '', companyName: '', contactName: '', email: '', note: '', isActive: true,
}

/** 與後端同一條：不含空白、3–80 字 */
const USERNAME_RE = /^\S{3,80}$/

export function SupplierAccountEditPage() {
  const { id = '' } = useParams()
  const isNew = id === 'new'
  const nav = useNavigate()
  const { can } = useAuth()
  const canEdit = can('supplier-account.edit')

  const [draft, setDraft] = useState<Draft | null>(isNew ? { ...BLANK } : null)
  const [detail, setDetail] = useState<api.SupplierAccountDetail | null>(null)
  const [missing, setMissing] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const load = useCallback(async () => {
    if (isNew) return
    const d = await api.getSupplierAccount(id)
    if (!d) return setMissing(true)
    setDetail(d)
    setDraft({
      username: d.username,
      password: '',
      password2: '',
      companyName: d.companyName,
      contactName: d.contactName ?? '',
      email: d.email ?? '',
      note: d.note ?? '',
      isActive: d.isActive,
    })
  }, [id, isNew])
  useEffect(() => {
    void load()
  }, [load])

  useUnsavedGuard(dirty)

  if (missing) return <Notice kind="danger">找不到這個帳號。</Notice>
  if (!draft) return <div className="empty">載入中…</div>

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    setDraft({ ...draft, [key]: value })
    setDirty(true)
    setErrors(({ [key]: _gone, ...rest }) => rest)
  }

  /** 回傳「欄位 → 訊息」；空物件代表通過 */
  function validate(d: Draft): Record<string, string> {
    const e: Record<string, string> = {}
    if (isNew && !USERNAME_RE.test(d.username.trim())) e.username = '帳號 3–80 字，不可含空白。'
    if (!d.companyName.trim()) e.companyName = '公司名稱為必填。'
    else if (d.companyName.length > 200) e.companyName = '公司名稱最多 200 字。'
    if (d.contactName.length > 100) e.contactName = '聯絡人最多 100 字。'
    if (d.email.trim() && !/^[^\s@]+@[^\s@]+$/.test(d.email.trim())) e.email = 'Email 格式不正確。'
    if (d.note.length > 500) e.note = '內部備註最多 500 字。'
    // 新增一定要設密碼；編輯時留空＝這次不改密碼
    if (isNew && !d.password) e.password = '請設定密碼。'
    if (d.password) {
      if (d.password.length < MIN_PASSWORD_LENGTH) e.password = `密碼至少 ${MIN_PASSWORD_LENGTH} 碼。`
      else if (d.password !== d.password2) e.password2 = '兩次輸入的密碼不一致。'
    }
    return e
  }

  async function save() {
    if (!draft) return
    const e = validate(draft)
    setErrors(e)
    if (Object.keys(e).length) return toast(`還沒填好：${Object.values(e)[0]}`)

    setSaving(true)
    try {
      if (isNew) {
        const created = await api.createSupplierAccount({
          username: draft.username.trim(),
          password: draft.password,
          companyName: draft.companyName.trim(),
          contactName: draft.contactName.trim() || undefined,
          email: draft.email.trim() || undefined,
          note: draft.note.trim() || undefined,
          isActive: draft.isActive,
        })
        invalidateOptionSource('supplierAccounts')
        setDirty(false)
        toast('已建立，請把帳號密碼轉交給對方')
        nav(`/u/supplier-account/${created.id}`, { replace: true })
        return
      }

      // 清空欄位要送空字串，不是 null——後端把 null 當成「這次沒改」
      await api.updateSupplierAccount(id, {
        companyName: draft.companyName.trim(),
        contactName: draft.contactName.trim(),
        email: draft.email.trim(),
        note: draft.note.trim(),
        isActive: draft.isActive,
      })
      // 密碼走另一支端點，只有真的填了才送
      if (draft.password) await api.setSupplierAccountPassword(id, draft.password)
      invalidateOptionSource('supplierAccounts')
      setDirty(false)
      toast(draft.password ? '已儲存，密碼已重設' : '已儲存')
      await load()
    } catch (err) {
      toast(`${err instanceof Error ? err.message : '儲存失敗'}（尚未儲存）`)
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <div className="page-h">
        <h1>
          26 · 供應商帳號{isNew ? '　新增' : ''}
        </h1>
        <div className="sub">{isNew ? '尚未輸入公司名稱' : `${detail?.companyName ?? ''}（${draft.username}）`}</div>
      </div>

      {!canEdit && <Notice kind="info">你的角色為唯讀，以下欄位不可修改。</Notice>}

      <div className="card">
        <div className="card-h">
          <h2>帳號資料</h2>
        </div>
        <div className="card-b">
          <fieldset disabled={!canEdit} style={{ border: 0, padding: 0 }}>
            <div className="field">
              <label>
                帳號<span className="req">*</span>
              </label>
              {/* 建立後唯讀：下載紀錄要對得回同一家，改帳號等於換一個人（後端也不收） */}
              <input
                value={draft.username}
                disabled={!isNew}
                onChange={(e) => set('username', e.target.value)}
                placeholder="不限定 email 格式，3–80 字、不含空白"
              />
              {!isNew && <Hint text="帳號建立後不能修改；要換就新增一個帳號。" />}
              {errors.username && <div className="err">{errors.username}</div>}
            </div>
            <div className="field">
              <label>
                {isNew ? '密碼' : '重設密碼（留空＝不改）'}
                {isNew && <span className="req">*</span>}
              </label>
              <input
                type="password"
                autoComplete="new-password"
                value={draft.password}
                onChange={(e) => set('password', e.target.value)}
                placeholder={`至少 ${MIN_PASSWORD_LENGTH} 碼`}
              />
              {errors.password && <div className="err">{errors.password}</div>}
            </div>
            <div className="field">
              <label>
                再輸入一次{isNew && <span className="req">*</span>}
              </label>
              <input
                type="password"
                autoComplete="new-password"
                value={draft.password2}
                onChange={(e) => set('password2', e.target.value)}
              />
              {errors.password2 && <div className="err">{errors.password2}</div>}
              <Hint
                text={
                  isNew
                    ? '密碼由你設定，**系統不寄信**；建立後請把帳號密碼當面轉交給對方。供應商端目前沒有自助改密碼，忘記時回到這裡重設。'
                    : '重設密碼會**立刻生效**，對方下次要用新密碼登入——請當面轉交，系統不會寄信通知。'
                }
              />
            </div>
            <div className="field">
              <label>
                公司名稱<span className="req">*</span>
                <span className={`counter ${draft.companyName.length > 200 ? 'over' : ''}`}>{draft.companyName.length} / 200</span>
              </label>
              <input value={draft.companyName} onChange={(e) => set('companyName', e.target.value)} />
              <Hint text="清單與 14 下載專區的「對象」下拉顯示這個名稱。" />
              {errors.companyName && <div className="err">{errors.companyName}</div>}
            </div>
            <div className="field">
              <label>聯絡人</label>
              <input value={draft.contactName} maxLength={100} onChange={(e) => set('contactName', e.target.value)} />
              {errors.contactName && <div className="err">{errors.contactName}</div>}
            </div>
            <div className="field">
              <label>Email（選填）</label>
              <input value={draft.email} onChange={(e) => set('email', e.target.value)} placeholder="只供聯絡用，與登入無關" />
              {errors.email && <div className="err">{errors.email}</div>}
            </div>
            <div className="field">
              <label>
                內部備註
                <span className={`counter ${draft.note.length > 500 ? 'over' : ''}`}>{draft.note.length} / 500</span>
              </label>
              <textarea value={draft.note} onChange={(e) => set('note', e.target.value)} />
              <Hint text="只有後台看得到，供應商看不到。" />
              {errors.note && <div className="err">{errors.note}</div>}
            </div>
            <div className="field">
              <label>啟用</label>
              <label className="switch">
                <input type="checkbox" checked={draft.isActive} onChange={(e) => set('isActive', e.target.checked)} />
                <span className="track" />
                <span style={{ fontSize: 12.5 }}>{draft.isActive ? '啟用' : '停用'}</span>
              </label>
              <Hint text="停用＝立即無法登入，已登入的下一個請求就會被登出。" />
            </div>
            {!isNew && (
              <div className="field">
                <label>最後登入</label>
                <input value={fmtTime(detail?.lastLoginAt) === '—' ? '尚未登入' : fmtTime(detail?.lastLoginAt)} readOnly disabled />
              </div>
            )}
          </fieldset>
        </div>
      </div>

      {!isNew && detail && <OwnFiles files={detail.files} />}
      {!isNew && <AccountDownloadLog accountId={id} />}

      <div className="card">
        <div className="card-b btn-row">
          <button className="btn" onClick={() => nav('/u/supplier-account')}>
            返回清單
          </button>
          <span style={{ marginLeft: 'auto' }} />
          {dirty && <span style={{ fontSize: 12.5, color: 'var(--warn)' }}>有未儲存的變更</span>}
          {canEdit && (
            <button className="btn btn-primary" disabled={saving} onClick={() => void save()}>
              {saving ? '儲存中…' : isNew ? '建立帳號' : '儲存'}
            </button>
          )}
        </div>
      </div>
    </>
  )
}

/** 這家的專屬檔案（單元 14 對象＝本帳號；共用檔不列），每筆連到 14 的編輯頁 */
function OwnFiles({ files }: { files: api.SupplierAccountFile[] }) {
  const { can } = useAuth()
  const canOpen = can('supplier-download.view')
  const size = (bytes: number) =>
    bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`

  return (
    <div className="card">
      <div className="card-h">
        <h2>專屬檔案</h2>
        <span style={{ marginLeft: 'auto', fontSize: 12.5, color: 'var(--grey-2)' }}>{files.length} 筆（共用檔不列）</span>
      </div>
      {files.length === 0 ? (
        <div className="empty">這家還沒有專屬檔案。到「14 下載專區」新增檔案時，「對象」選這家即可。</div>
      ) : (
        <table className="list">
          <thead>
            <tr>
              <th>顯示名稱</th>
              <th style={{ width: 150 }}>檔案</th>
              <th style={{ width: 100 }}>下載次數</th>
              <th style={{ width: 90 }}>狀態</th>
              <th style={{ width: 80 }} />
            </tr>
          </thead>
          <tbody>
            {files.map((f) => (
              <tr key={f.id}>
                <td className="row-title">{f.name || `#${f.id}`}</td>
                <td>
                  {f.fileExt ? f.fileExt.toUpperCase() : '—'}
                  {f.fileSizeBytes > 0 && ` · ${size(f.fileSizeBytes)}`}
                </td>
                <td>{f.downloadCount}</td>
                <td>
                  <Badge kind={f.isPublished ? 'ok' : 'warn'}>{f.isPublished ? '上架中' : '草稿'}</Badge>
                </td>
                <td>
                  {canOpen && (
                    <Link className="btn btn-sm" to={`/u/supplier-download/${f.id}`}>
                      開啟
                    </Link>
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

/** 這家的下載紀錄（含共用檔），依時間倒序分頁 */
function AccountDownloadLog({ accountId }: { accountId: string }) {
  const [page, setPage] = useState(1)
  const [data, setData] = useState<api.Paged<api.SupplierAccountDownloadLog> | null>(null)

  useEffect(() => {
    api
      .listSupplierAccountDownloads(accountId, page, LOG_PAGE_SIZE)
      .then(setData)
      .catch((e: Error) => toast(e.message))
  }, [accountId, page])

  return (
    <div className="card">
      <div className="card-h">
        <h2>下載紀錄</h2>
        <span style={{ marginLeft: 'auto', fontSize: 12.5, color: 'var(--grey-2)' }}>含共用檔，新的在前</span>
      </div>
      {!data ? (
        <div className="empty">載入中…</div>
      ) : data.items.length === 0 ? (
        <div className="empty">還沒有下載紀錄。</div>
      ) : (
        <>
          <table className="list">
            <thead>
              <tr>
                <th style={{ width: 160 }}>時間</th>
                <th>檔名</th>
                <th style={{ width: 120 }}>類型</th>
                <th style={{ width: 160 }}>IP</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((l, i) => (
                <tr key={`${l.downloadedAt}-${i}`}>
                  <td>{fmtTime(l.downloadedAt)}</td>
                  <td className="row-title">{l.fileName}</td>
                  <td>
                    <Badge kind={l.shared ? 'info' : ''}>{l.shared ? '共用檔' : '專屬檔'}</Badge>
                  </td>
                  <td>{l.ip ?? dash}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pager page={page} pageSize={LOG_PAGE_SIZE} total={data.total} onPage={setPage} />
        </>
      )}
    </div>
  )
}

/* ── 14 下載專區的附屬畫面 ──────────────────────────────── */

/** 14 清單的「對象」欄：null＝全部供應商，其餘顯示公司名稱（讀 26 的帳號清單） */
export function SupplierTargetCell({ value }: { value: unknown }) {
  const options = useOptionSource('supplierAccounts')
  if (value === null || value === undefined || value === '') return <span>全部供應商</span>
  const label = options?.find((o) => o.value === String(value))?.label
  return <span>{label ?? (options ? `帳號 #${String(value)}` : '…')}</span>
}

/** 14 編輯頁：這個檔案是誰在什麼時候下載的（每次下載一筆，不論共用或專屬） */
export function SupplierDownloadLogs({ fileId }: { fileId: string }) {
  const [page, setPage] = useState(1)
  const [data, setData] = useState<api.Paged<api.SupplierFileLog> | null>(null)

  useEffect(() => {
    api
      .listSupplierDownloadLogs(fileId, page, LOG_PAGE_SIZE)
      .then(setData)
      .catch((e: Error) => toast(e.message))
  }, [fileId, page])

  return (
    <div className="card">
      <div className="card-h">
        <h2>下載紀錄</h2>
        <span style={{ marginLeft: 'auto', fontSize: 12.5, color: 'var(--grey-2)' }}>供應商從前台下載的明細，新的在前</span>
      </div>
      {!data ? (
        <div className="empty">載入中…</div>
      ) : data.items.length === 0 ? (
        <div className="empty">還沒有人下載過這個檔案。</div>
      ) : (
        <>
          <table className="list">
            <thead>
              <tr>
                <th style={{ width: 160 }}>時間</th>
                <th>公司</th>
                <th style={{ width: 160 }}>帳號</th>
                <th style={{ width: 160 }}>IP</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((l) => (
                <tr key={l.id}>
                  <td>{fmtTime(l.downloadedAt)}</td>
                  <td className="row-title">{l.companyName}</td>
                  <td>{l.username}</td>
                  <td>{l.ip ?? dash}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pager page={page} pageSize={LOG_PAGE_SIZE} total={data.total} onPage={setPage} />
        </>
      )}
    </div>
  )
}
