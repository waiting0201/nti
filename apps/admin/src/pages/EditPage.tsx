import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import * as api from '@/api/client'
import { ApiError } from '@/api/http'
import type { Row } from '@/api/types'
import { SEO_FIELDS, UNIT_BY_CODE, unitFields } from '@/units'
import { LOCALE_LABEL, LOCALES, perm, publishState, type Field, type Locale, type Unit } from '@/lib/types'
import { useAuth } from '@/lib/auth'
import { Badge, Modal, Notice, toast, useUnsavedGuard } from '@/components/ui'
import { FieldInput, type GalleryItem } from '@/components/fields'
import { blockingReasons, isComplete, missingIn, missingNeutral } from '@/lib/completeness'
import { RecordView } from './RecordView'
import { hasPageTexts, PageTextFields, type PageTextsHandle } from './PageTexts'
import { countPending, pendingFile, resolvePendingUploads } from '@/lib/pending-uploads'
import { Cell } from './ListPage'
import { SupplierDownloadLogs } from './supplier'

export function EditPage() {
  const { code = '', id = '' } = useParams()
  const unit = UNIT_BY_CODE.get(code)
  const { can } = useAuth()
  const nav = useNavigate()
  /** 子清單新增時的母體 id（`?parent=`），由母體編輯頁的「新增」帶過來 */
  const [search] = useSearchParams()

  const [row, setRow] = useState<Row | null>(null)
  const [dirty, setDirty] = useState(false)
  const [locale, setLocale] = useState<Locale>('zh')
  const [blocked, setBlocked] = useState<string[] | null>(null)
  /** 存檔時擋下來的必填欄位：key → 顯示在該欄位下方的訊息 */
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [children, setChildren] = useState<Row[]>([])
  const [saving, setSaving] = useState(false)
  /** 15 page 的「頁面文字」：獨立的 API，但跟著同一顆「儲存」送出 */
  const pageTexts = useRef<PageTextsHandle>(null)
  const [pageTextChanges, setPageTextChanges] = useState(0)

  const isNew = id === 'new'

  const load = useCallback(async () => {
    if (!unit) return
    if (isNew) {
      const blank: Row = { id: '', isPublished: false, i18n: { zh: {}, en: {} } }
      const parentId = search.get('parent')
      if (unit.parent && parentId) {
        // 排在同一個母體的最後面：API 的 SortOrder 預設 0，不給的話新的一筆會跑到第一個
        const siblings = await api.listChildren(unit.code, parentId)
        blank.parentId = parentId
        blank[unit.parent.key] = Number(parentId)
        blank.sortOrder = Math.max(0, ...siblings.map((r) => r.sortOrder ?? 0)) + 10
      }
      setRow(blank)
      return
    }
    const r = await api.get(unit.code, id)
    setRow(r ? structuredClone(r) : null)
    if (unit.child) setChildren(await api.listChildren(unit.child.unit, id))
  }, [unit, id, isNew, search])

  useEffect(() => {
    void load()
  }, [load])

  const unsaved = dirty || pageTextChanges > 0
  useUnsavedGuard(unsaved)

  const fields = useMemo(() => (unit ? unitFields(unit) : []), [unit])

  if (!unit) return <Notice kind="danger">找不到這個單元。</Notice>
  if (!row) return <div className="empty">載入中…</div>

  /** 子清單的母體編輯頁；新增或編輯完都回到那裡，而不是一個不存在的清單頁 */
  const parentId = unit.parent ? String(row[unit.parent.key] ?? row.parentId ?? '') : ''
  const backTo = unit.parent ? `/u/${unit.parent.unit}/${parentId}` : `/u/${unit.code}`
  if (unit.parent && !parentId) return <Notice kind="danger">請從所屬項目的編輯頁新增。</Notice>

  const canEdit = can(perm(unit, 'edit'))
  const canPublish = can(perm(unit, 'publish'))

  /** 動過的欄位就把它的錯誤訊息收掉——留著會變成「我已經填了它還在紅」。 */
  const clearError = (key: string) =>
    setFieldErrors((prev) => (key in prev ? Object.fromEntries(Object.entries(prev).filter(([k]) => k !== key)) : prev))

  const setNeutral = (key: string, v: unknown) => {
    setRow({ ...row, [key]: v })
    setDirty(true)
    clearError(key)
  }
  const setLocalised = (key: string, v: unknown) => {
    const i18n = { ...(row.i18n ?? { zh: {}, en: {} }) }
    i18n[locale] = { ...i18n[locale], [key]: String(v ?? '') }
    setRow({ ...row, i18n })
    setDirty(true)
    clearError(key)
  }

  const pendingCount = countPending(row)

  const neutralFields = fields.filter((f) => f.side !== 'locale' && !f.i18n)
  const localeFields = fields.filter((f) => f.i18n)
  // 分頁內的順序：內容欄位 → 頁面文字 → SEO
  const seoFields = localeFields.filter((f) => SEO_KEYS.has(f.key))
  const contentFields = localeFields.filter((f) => !SEO_KEYS.has(f.key))
  const showPageTexts = unit.code === 'page' && !isNew && hasPageTexts(pageKeyOf(row))

  // page 單元：只有 HasRichBody = 1 的頁面才顯示「頁面內容」欄位（docs §15），
  // 「頁面影片」分語系，只在有影片的頁面與語系才顯示（後端回 videoLangs；工廠導覽只有中文），
  // 「相簿照片」同理（後端回 galleryLangs；目前只有工廠導覽，中英各一組），頂部有大圖的（hasBanner）才顯示「頂部橫幅」，
  // 「中段橫幅 N」只顯示該頁有的那幾張（後端回 midBannerCount）
  const midSlot = (f: Field) => Number(/^midBanner(\d)$/.exec(f.key)?.[1] ?? 0)
  const showField = (f: Field) =>
    !(unit.code === 'page' && f.key === 'body' && row.hasRichBody !== true) &&
    !(unit.code === 'page' && f.key === 'youtubeId' && !(row.videoLangs as string[] | undefined)?.includes(locale)) &&
    !(f.type === 'gallery' && !(row.galleryLangs as string[] | undefined)?.includes(locale)) &&
    !(unit.code === 'page' && f.key === 'banner' && row.hasBanner !== true) &&
    !(unit.code === 'page' && midSlot(f) > Number(row.midBannerCount ?? 0))

  const save = async (publish?: boolean) => {
    const next: Row = structuredClone(row)

    // 必填的語系中性欄位（圖片、分類、日期）空著就不存。上架時的 blockingReasons
    // 擋不住這種情況：已經上架的那一筆按的是「儲存」，根本不會經過上架檢查。
    const missing = missingNeutral(unit, next)
    if (missing.length) {
      setFieldErrors(Object.fromEntries(missing.map((f) => [f.key, '必填，不能空著'])))
      toast(`還沒填：${missing.map((f) => f.label).join('、')}`)
      return
    }

    // 必填的文字欄位：§5.3 的草稿寬容是「可以先只填一種語系」，不是「兩種都空著」。
    // 這條對**沒有上下架流程的單元**尤其要緊——15 頁面 SEO 與 25 標籤永遠不會經過
    // 下面的 blockingReasons，沒有這關就等於整個單元的必填從來沒有人擋。
    const missingZh = missingIn(unit, next, 'zh')
    const missingEn = missingIn(unit, next, 'en')
    if (missingZh.length && missingEn.length) {
      // 標在使用者正在看的那個分頁上：兩邊都缺的時候，把他丟去另一個分頁看紅字沒有意義
      const showing = locale === 'en' ? missingEn : missingZh
      setFieldErrors(Object.fromEntries(showing.map((f) => [f.key, '必填，不能空著'])))
      toast(`${LOCALE_LABEL[locale]}還沒填：${showing.map((f) => f.label).join('、')}（中英至少要完整填一種）`)
      return
    }

    // 相簿照片每張都要有替代文字（後端也會擋，這裡先講清楚是哪一張）
    for (const f of fields.filter((x) => x.type === 'gallery')) {
      for (const [lang, items] of Object.entries((next[f.key] ?? {}) as Record<string, GalleryItem[]>)) {
        const i = items.findIndex((x) => !x.imageAlt?.trim())
        if (i >= 0) {
          toast(`${LOCALE_LABEL[lang as Locale]}「${f.label}」第 ${i + 1} 張還沒填替代文字`)
          return
        }
      }
    }

    setFieldErrors({})

    if (publish !== undefined) {
      if (publish) {
        const reasons = blockingReasons(unit, next)
        if (reasons.length) {
          setBlocked(reasons)
          return
        }
      }
      next.isPublished = publish
    }

    // 圖片／檔案是選檔當下暫存、這裡才真的送出（見 lib/pending-uploads）。
    // 上傳失敗就整筆中止：欄位還指著本機的 blob URL，存進 DB 會變成永遠讀不到的圖。
    //
    // 寫入這段也要接住錯誤：後端擋下來（必填、重複的 slug、權限）時如果讓它自己
    // 往外炸，整個 app 沒有 ErrorBoundary 也沒有 unhandledrejection，畫面會是
    // **按了完全沒反應**——看起來跟「驗證沒作用」一模一樣。
    // 14 供應商下載檔：上傳端點只回路徑，前台顯示的「PDF｜2.4 MB」要由這裡帶上副檔名與大小
    // （後端沒有這兩欄就寫不進去）。必須在上傳換掉暫存值之前取，之後就找不到 File 了
    if (unit.code === 'supplier-download') {
      const picked = pendingFile(next.file)
      if (picked) {
        next.fileExt = picked.name.slice(picked.name.lastIndexOf('.') + 1).toUpperCase()
        next.fileSizeBytes = picked.size
      }
    }

    let phase: 'upload' | 'write' = 'upload'
    setSaving(true)
    try {
      // 子清單的圖片上傳到母體的端點（`/admin/solution/upload`；後端的子清單路徑下沒有上傳）
      await resolvePendingUploads(unit.parent?.unit ?? unit.code, next)
      phase = 'write'

      if (isNew) {
        const created = await api.create(unit.code, next)
        setDirty(false)
        toast('已新增')
        nav(unit.parent ? backTo : `/u/${unit.code}/${created.id}`, { replace: true })
        return
      }
      await api.save(unit.code, next)
      setRow(next)
      setDirty(false)
      await pageTexts.current?.save()
      toast(publish === true ? '已上架' : publish === false ? '已下架' : '已儲存')
    } catch (err) {
      // 檔案已經上傳成功、只是寫入被擋下：畫面要改指向上傳後的路徑，
      // 否則暫存檔已被丟掉，重按儲存會把本機的 blob 網址原封不動送進 DB
      if (phase === 'write') setRow(next)
      toast(phase === 'upload' ? uploadFailed(err) : writeFailed(err))
    } finally {
      setSaving(false)
    }
  }

  // 相簿照片存在列的頂層 `gallery[lang]`（i18n 的值都是字串，放不進陣列），畫面上一樣放在語系分頁
  const renderLocaleField = (f: Field) => f.type === 'gallery' ? (
    <FieldInput
      key={f.key}
      field={f}
      value={(row[f.key] as Record<string, unknown> | undefined)?.[locale] ?? []}
      error={fieldErrors[f.key]}
      onChange={(v) => setNeutral(f.key, { ...((row[f.key] as Record<string, unknown>) ?? {}), [locale]: v })}
    />
  ) : (
    <FieldInput
      key={f.key}
      field={f}
      value={row.i18n?.[locale]?.[f.key] ?? ''}
      error={fieldErrors[f.key]}
      onChange={(v) => setLocalised(f.key, v)}
    />
  )

  const copyToEnglish = () => {
    const i18n = { ...(row.i18n ?? { zh: {}, en: {} }) }
    i18n.en = { ...i18n.en }
    for (const f of localeFields) {
      const v = i18n.zh?.[f.key]
      if (v && !i18n.en[f.key]) i18n.en[f.key] = v
    }
    setRow({ ...row, i18n })
    setDirty(true)
    toast('已把中文尚未翻譯的欄位複製到 English')
  }

  const title = String(
    row.i18n?.zh?.title ??
      row.i18n?.zh?.name ??
      row.i18n?.zh?.question ??
      row.i18n?.zh?.displayName ??
      row.quoteNo ??
      row.orderNo ??
      row.path ??
      row.name ??
      row.email ??
      '',
  )

  return (
    <>
      <div className="page-h">
        <h1>
          {unit.no} · {unit.title}
          {isNew ? '　新增' : ''}
        </h1>
        <div className="sub">
          {title || (isNew ? '尚未輸入標題' : `#${row.id}`)}
          {unit.hasStatus && !isNew && <>　<Badge kind={publishState(row) === '上架中' ? 'ok' : 'off'}>{publishState(row)}</Badge></>}
        </div>
      </div>

      {!canEdit && <Notice kind="info">你的角色為唯讀，以下欄位不可修改。</Notice>}

      {unit.readOnly === 'status-only' ? (
        <RecordView unit={unit} row={row} onChange={setNeutral} canEdit={canEdit} />
      ) : (
        <div className="edit-grid">
          {/* 左：中文／English 分頁的文字欄位 */}
          <div className="card">
            <div className="card-b">
              <div className="locale-tabs">
                {LOCALES.map((l) => (
                  <button key={l} className={locale === l ? 'active' : ''} onClick={() => setLocale(l)}>
                    {LOCALE_LABEL[l]}
                    {'　'}
                    <Badge kind={isComplete(unit, row, l) ? 'ok' : 'warn'}>{isComplete(unit, row, l) ? '完整' : '待補'}</Badge>
                  </button>
                ))}
                <span className="fill">
                  {canEdit && locale === 'en' && (
                    <button type="button" className="btn btn-sm" onClick={copyToEnglish}>
                      複製中文到英文
                    </button>
                  )}
                </span>
              </div>
              <fieldset disabled={!canEdit} style={{ border: 0 }}>
                {contentFields.filter(showField).map(renderLocaleField)}
              </fieldset>

              {/* 15 page：開放的頁面另有「頁面文字」（逐段改字，獨立的 API、同一顆儲存） */}
              {showPageTexts && (
                <PageTextFields
                  pageKey={pageKeyOf(row)}
                  locale={locale}
                  canEdit={canEdit}
                  handle={pageTexts}
                  onChangesCount={setPageTextChanges}
                />
              )}

              {seoFields.length > 0 && (
                <fieldset disabled={!canEdit} style={{ border: 0 }}>
                  {showPageTexts && <div className="ptext-section-h" style={{ marginTop: 22 }}>SEO 設定</div>}
                  {seoFields.filter(showField).map(renderLocaleField)}
                </fieldset>
              )}
            </div>
          </div>

          {/* 右：語系中性欄位（圖片、日期、分類、狀態） */}
          <div>
            <div className="card">
              <div className="card-h">
                <h2>基本設定</h2>
              </div>
              <div className="card-b">
                <fieldset disabled={!canEdit} style={{ border: 0 }}>
                  {neutralFields.filter(showField).map((f) => (
                    <FieldInput
                      key={f.key}
                      field={f}
                      value={row[f.key]}
                      error={fieldErrors[f.key]}
                      onChange={(v) => setNeutral(f.key, v)}
                      // 私有檔案（14 供應商下載檔）沒有公開網址：已存檔的走帶 JWT 的端點下載。
                      // 新增中的紀錄還沒有 id，只顯示檔名
                      onDownload={f.privateFile && !isNew ? () => api.downloadSupplierFile(row.id) : undefined}
                    />
                  ))}
                </fieldset>
              </div>
            </div>

            {unit.hasStatus && <StatusCard row={row} onChange={setNeutral} canEdit={canPublish} />}
          </div>
        </div>
      )}

      {unit.code === 'supplier-download' && !isNew && row.id && <SupplierDownloadLogs fileId={row.id} />}

      {unit.child && !isNew && (
        <ChildList
          title={unit.child.title}
          unit={UNIT_BY_CODE.get(unit.child.unit)!}
          parentId={row.id}
          rows={children}
          onChanged={async () => setChildren(await api.listChildren(unit.child!.unit, row.id))}
        />
      )}

      <div className="card">
        <div className="card-b btn-row">
          <button className="btn" onClick={() => nav(backTo)}>
            {unit.parent ? `返回${UNIT_BY_CODE.get(unit.parent.unit)?.title ?? ''}` : '返回清單'}
          </button>
          <span style={{ marginLeft: 'auto' }} />
          {unsaved && (
            <span style={{ fontSize: 12.5, color: 'var(--warn)' }}>
              有未儲存的變更
              {pendingCount > 0 && `，含 ${pendingCount} 個待上傳的檔案`}
              {pageTextChanges > 0 && `，含頁面文字 ${pageTextChanges} 處`}
            </span>
          )}
          {canEdit && unit.hasStatus && (
            <button className="btn" disabled={saving} onClick={() => save()}>
              {saving ? '儲存中…' : '儲存'}
            </button>
          )}
          {canPublish && unit.hasStatus && (
            <>
              {row.isPublished ? (
                <button className="btn" disabled={saving} onClick={() => save(false)}>
                  下架
                </button>
              ) : (
                <button className="btn btn-primary" disabled={saving} onClick={() => save(true)}>
                  {saving ? '儲存中…' : '儲存並上架'}
                </button>
              )}
            </>
          )}
          {canEdit && !unit.hasStatus && (
            <button className="btn btn-primary" disabled={saving} onClick={() => save()}>
              {saving ? '儲存中…' : '儲存'}
            </button>
          )}
        </div>
      </div>

      {blocked && (
        <Modal title="兩種語系都填完才能上架" onCancel={() => setBlocked(null)}>
          <p style={{ marginBottom: 10 }}>上架後前台中英文頁面都會出現這筆內容，缺一邊會破版。還缺這些必填欄位：</p>
          {blocked.map((r) => (
            <div key={r} className="notice" style={{ marginBottom: 6 }}>
              {r}
            </div>
          ))}
          <p style={{ marginTop: 10, color: 'var(--grey-2)' }}>
            想先上中文再補翻譯，可用「複製中文到英文」暫時填滿，之後再修。
          </p>
        </Modal>
      )}
    </>
  )
}

const SEO_KEYS = new Set(SEO_FIELDS.map((f) => f.key))

/** page 單元的列：接 API 時 id 就是 pageKey，mock 的 id 是流水號、pageKey 另存 */
const pageKeyOf = (row: Row) => String(row.pageKey ?? row.id)

/** 上傳失敗。附檔還在暫存區、什麼都沒進 DB，所以一定要講「尚未儲存」。 */
function uploadFailed(err: unknown): string {
  const code = err instanceof ApiError ? err.code : 'INTERNAL'
  return code === 'UPLOAD_TYPE' ? '檔案格式不符，尚未儲存。請確認副檔名與檔案實際內容一致。'
    : code === 'UPLOAD_SIZE' ? '檔案太大，尚未儲存。'
    : `檔案上傳失敗，尚未儲存：${(err as Error).message}`
}

/**
 * 寫入失敗。後端信封的 `message` 本來就是給人看的中文，直接轉述；
 * 只有 401／403 要換句話說——「未授權」對操作者沒有任何可行動的資訊。
 */
function writeFailed(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 401) return '登入已逾期，尚未儲存。請重新登入後再存一次。'
    if (err.status === 403) return '你的角色沒有這項權限，尚未儲存。'
    return `${err.message}（尚未儲存）`
  }
  return `儲存失敗，尚未儲存：${(err as Error).message}`
}

/** docs §5.4：上架開關 + 上架時間 + 下架時間 */
function StatusCard({ row, onChange, canEdit }: { row: Row; onChange: (k: string, v: unknown) => void; canEdit: boolean }) {
  const toLocal = (v: unknown) => (typeof v === 'string' && v ? v.slice(0, 16) : '')
  return (
    <div className="card">
      <div className="card-h">
        <h2>上下架</h2>
        <span style={{ marginLeft: 'auto' }}>
          <Badge kind={publishState(row) === '上架中' ? 'ok' : 'off'}>{publishState(row)}</Badge>
        </span>
      </div>
      <div className="card-b">
        <fieldset disabled={!canEdit} style={{ border: 0 }}>
          <div className="field">
            <label>上架</label>
            <label className="switch">
              <input type="checkbox" checked={Boolean(row.isPublished)} onChange={(e) => onChange('isPublished', e.target.checked)} />
              <span className="track" />
              <span style={{ fontSize: 12.5 }}>{row.isPublished ? '已開啟' : '未開啟'}</span>
            </label>
          </div>
          <div className="field">
            <label>上架時間</label>
            <input type="datetime-local" value={toLocal(row.publishAt)} onChange={(e) => onChange('publishAt', e.target.value)} />
            <div className="hint">留空代表立即生效。時間請以台北時間填寫。</div>
          </div>
          <div className="field">
            <label>下架時間</label>
            <input type="datetime-local" value={toLocal(row.unpublishAt)} onChange={(e) => onChange('unpublishAt', e.target.value)} />
            <div className="hint">留空代表不自動下架。</div>
          </div>
        </fieldset>
        <div className="hint">儲存後前台會自動更新。</div>
      </div>
    </div>
  )
}

/**
 * 子清單（目前只有 solution 的品項卡）：在母體的編輯頁下方新增、編輯、拖曳排序、刪除。
 * 編輯走通用編輯頁（`/u/solution-item/{id}`），存完回到這一頁。
 */
function ChildList({ title, unit, parentId, rows, onChanged }: {
  title: string
  unit: Unit
  parentId: string
  rows: Row[]
  onChanged: () => Promise<void>
}) {
  const { can } = useAuth()
  const canEdit = can(perm(unit, 'edit'))
  const canDelete = can(perm(unit, 'delete'))
  const [dragId, setDragId] = useState<string | null>(null)
  const [dropId, setDropId] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)

  const onDrop = async (targetId: string) => {
    if (!dragId || dragId === targetId) return
    const ids = rows.map((r) => r.id)
    ids.splice(ids.indexOf(targetId), 0, ...ids.splice(ids.indexOf(dragId), 1))
    setDragId(null)
    setDropId(null)
    try {
      await api.reorder(unit.code, ids)
      toast('排序已儲存')
    } catch (err) {
      toast(writeFailed(err))
    }
    await onChanged()
  }

  const doDelete = async () => {
    try {
      await api.remove(unit.code, [confirmDelete!])
      toast('已刪除 1 筆')
    } catch (err) {
      toast(writeFailed(err))
    }
    setConfirmDelete(null)
    await onChanged()
  }

  return (
    <div className="card">
      <div className="card-h">
        <h2>{title}</h2>
        <span style={{ marginLeft: 'auto', fontSize: 12.5, color: 'var(--grey-2)' }}>
          {rows.length} 筆{unit.sortable && canEdit && rows.length > 1 && '，可直接拖曳列首排序'}
        </span>
        {canEdit && (
          <Link className="btn btn-sm btn-primary" style={{ marginLeft: 12 }} to={`/u/${unit.code}/new?parent=${parentId}`}>
            新增{title}
          </Link>
        )}
      </div>
      {rows.length === 0 ? (
        <div className="empty">尚無項目。</div>
      ) : (
        <table className="list">
          <thead>
            <tr>
              {unit.sortable && <th style={{ width: 34 }} />}
              {unit.columns.map((c) => (
                <th key={c.key} style={c.width ? { width: c.width } : undefined}>
                  {c.label}
                </th>
              ))}
              <th style={{ width: canDelete ? 140 : 80 }} />
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr
                key={r.id}
                className={`${dragId === r.id ? 'dragging' : ''} ${dropId === r.id ? 'drop-target' : ''}`}
                draggable={unit.sortable && canEdit}
                onDragStart={() => setDragId(r.id)}
                onDragOver={(e) => {
                  e.preventDefault()
                  setDropId(r.id)
                }}
                onDragEnd={() => {
                  setDragId(null)
                  setDropId(null)
                }}
                onDrop={() => onDrop(r.id)}
              >
                {unit.sortable && (
                  <td className="drag-handle" title="拖曳排序">
                    ⠿
                  </td>
                )}
                {unit.columns.map((c) => (
                  <td key={c.key}>
                    <Cell unit={unit} row={r} colKey={c.key} render={c.render} />
                  </td>
                ))}
                <td>
                  <div className="btn-row">
                    <Link className="btn btn-sm" to={`/u/${unit.code}/${r.id}`}>
                      {canEdit ? '編輯' : '檢視'}
                    </Link>
                    {canDelete && (
                      <button className="btn btn-sm btn-danger" onClick={() => setConfirmDelete(r.id)}>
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

      {confirmDelete && (
        <Modal
          title={`刪除這張${title}`}
          confirmLabel="確定刪除"
          confirmKind="btn-danger"
          onConfirm={doDelete}
          onCancel={() => setConfirmDelete(null)}
        >
          刪除後會立刻從前台消失。
          <br />
          <b>這是真的刪除，資料不會留在資料庫，無法還原</b>（中英文字與圖片一併刪除）。
        </Modal>
      )}
    </div>
  )
}
