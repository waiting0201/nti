import type { Metadata } from 'next'
import { cookies } from 'next/headers'
import { T, tr } from '@/lib/t'
import { A } from '@/components/A'
import { SupplierDownloads, SupplierNotices, SupplierSpecs } from '@/components/cms'
import { SupplierLogin } from '@/components/behaviors/SupplierLogin'
import { SupplierLogout } from '@/components/behaviors/SupplierLogout'
import { getPage, getSupplierDownloads, getSupplierMe, getSupplierNotices, getSupplierSpecs } from '@/lib/api'
import type { SupplierResult } from '@/lib/api'
import { SUPPLIER_COOKIE } from '@/lib/supplier-area'
import { pageMetadata, withLocale, type Locale } from '@/lib/i18n'

type Props = { params: Promise<{ locale: Locale }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params
  const meta = await pageMetadata(locale, "/supplier-area", {
    title: "Supplier Area — NTI Printing",
    description: "Supplier area for NTI Printing — paper grammage and moisture tolerances, FSC documentation, low-VOC and food-contact requirements, labeling and lead times.",
  })
  // 登入制的頁面沒有可收錄的內容（不管有沒有登入），也不列在 sitemap
  return { ...meta, robots: { index: false, follow: false } }
}

export default async function Page({ params }: Props) {
  const { locale } = await params
  // 後台「頁面文字」的覆寫（單元 15）；沒接 API 或沒改過就是 undefined，照 mockup 原文
  const page = await getPage(locale, 'supplier-area')
  const l = withLocale(locale)

  // 登入狀態：cookie 裡的 token 向後端驗一次（/supplier/me）。沒有 cookie、token 過期、帳號停用、
  // 密碼被重設、API 失敗，都當作沒登入，顯示登入表單
  const token = (await cookies()).get(SUPPLIER_COOKIE)?.value
  const me = token ? await getSupplierMe(token) : null
  const supplier = me && me !== 'unauthorized' ? me.data : null

  // 登入後的三份內容都要帶 token；任何一份失敗就當作空的（不退回 mockup 的示範內容）
  const list = <D,>(r: SupplierResult<D[]> | null): D[] => (r && r !== 'unauthorized' ? r.data : [])
  const [notices, specs, downloads] = supplier && token
    ? await Promise.all([
        getSupplierNotices(locale, token).then(list),
        getSupplierSpecs(locale, token).then(list),
        getSupplierDownloads(locale, token).then(list),
      ])
    : [[], [], []]

  const shared = downloads.filter((d) => d.shared)
  const own = downloads.filter((d) => !d.shared)

  return (
    <T locale={locale} overrides={page?.texts}>
      <section className="section"><div className="wrap">
        <div className="crumb reveal"><A href={l("/")}>Home</A><span>&rsaquo;</span><b>Supplier Area</b></div>
        <h1 className="sec-title reveal">Supplier Area</h1>
        <div className="sec-sub reveal">Announcements, specifications and downloadable documents for NTI Printing&rsquo;s supply partners.</div>
        {!supplier ? (
          <div>
            <SupplierLogin locale={locale} />
            <p className="dl-note reveal" style={{ color: 'var(--grey-2)', maxWidth: 520 }}>
              Supplier accounts are issued by NTI Printing.{' '}
              <A href={l('/contact')} className="tour-more">Contact NTI to request access</A>
            </p>
          </div>
        ) : (
        <>
        <div className="reveal" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 16, marginBottom: 32 }}>
          <span style={{ fontWeight: 700, color: 'var(--grey)' }}>{tr(locale, 'Signed in as')} {supplier.companyName}</span>
          <SupplierLogout locale={locale} />
        </div>
        <div className="sa-grid">
          <div className="reveal">
            <h2 className="sa-h">Supplier Announcements</h2>
            <SupplierNotices items={notices} locale={locale} />
            <h2 className="sa-h mt">Specifications &amp; Requirements</h2>
            <SupplierSpecs items={specs} />
          </div>
          <div className="dl-panel reveal" data-d="1">
            <h2><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#8FB954" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" /></svg>Download Area</h2>
            {shared.length > 0 && own.length > 0 ? (
              <>
                <h3 className="dl-note" style={{ marginTop: 20, marginBottom: 8 }}>{tr(locale, 'Shared documents')}</h3>
                <SupplierDownloads items={shared} locale={locale} />
                <h3 className="dl-note" style={{ marginTop: 24, marginBottom: 8 }}>
                  {locale === 'zh' ? `${supplier.companyName} 專屬文件` : `Documents for ${supplier.companyName}`}
                </h3>
                <SupplierDownloads items={own} locale={locale} />
              </>
            ) : downloads.length > 0 ? (
              <SupplierDownloads items={downloads} locale={locale} />
            ) : null}
          </div>
        </div>
        </>
        )}
      </div></section>
    </T>
  )
}
