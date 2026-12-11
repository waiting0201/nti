import type { Metadata } from 'next'
import { T } from '@/lib/t'
import { getPage } from '@/lib/api'
import { A } from '@/components/A'
import { PageForm } from '@/components/behaviors/PageForm'
import { getSettingMap } from '@/lib/site-settings'
import { pageMetadata, withLocale, type Locale } from '@/lib/i18n'

type Props = { params: Promise<{ locale: Locale }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params
  return pageMetadata(locale, "/get-a-quote", {
    title: "Get a Quote — NTI Printing",
    description: "Tell us what your packaging must do. A packaging engineer, not a bot, replies within one business day with production routes and rough numbers.",
  })
}

export default async function Page({ params }: Props) {
  const { locale } = await params
  // 後台「頁面文字」的覆寫（單元 15）；沒接 API 或沒改過就是 undefined，照 mockup 原文
  const page = await getPage(locale, "get-a-quote")
  const email = (await getSettingMap(locale))?.['company.email'] ?? 'service@nti-printing.com'
  const l = withLocale(locale)
  return (
    <T locale={locale} overrides={page?.texts}>
      <section className="section"><div className="wrap form-grid">
        <div className="form-side">
          <div className="crumb reveal"><A href={l("/")}>Home</A><span>&rsaquo;</span><b>Get a Quote</b></div>
          <h1 className="sec-title reveal">Get a Quote</h1>
          <p className="prose reveal mt-s">Tell us what the package must do. A packaging engineer &mdash; not a bot &mdash; replies within one business day with routes and rough numbers.</p>
          <div className="fsteps reveal">
            <div className="fstep"><b>1</b>Send the brief &mdash; dieline optional</div>
            <div className="fstep"><b>2</b>We propose structure, material &amp; process</div>
            <div className="fstep"><b>3</b>A formal quote within one business day</div>
          </div>
          {/* 業務聯絡信箱（客戶 2026-12）：讀網站設定的 company.email，沒接 API 時用 mockup 的值 */}
          <p className="fsales reveal">Sales contact<br /><a href={`mailto:${email}`}>{email}</a></p>
        </div>
        <div>
          <div className="form-success" id="pgOk" hidden>
            <span className="ok"><svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6"><path d="m5 13 4 4L19 7" /></svg></span>
            <h3>Request received</h3>
            <p>Thank you &mdash; our team will reply within one business day. A copy of your request has been sent to your email.</p>
            <button id="pgReset" type="button">Submit another request</button>
          </div>
          <form className="form-card reveal" id="pgForm">
            <div>
              <div className="flegend">1 &middot; Contact</div>
              <div className="f2col">
                <label className="field">Full name *<input required name="fullName" type="text" placeholder="Jane Chen" /></label>{' '}
                <label className="field">Company *<input required name="company" type="text" placeholder="Brand Co., Ltd." /></label>{' '}
                <label className="field">Email *<input required name="email" type="email" placeholder="jane@brand.com" /></label>{' '}
                <label className="field">Phone *<input required name="phone" type="tel" placeholder="+886 &hellip;" /></label>
              </div>
            </div>
            <div>
              <div className="flegend">2 &middot; Project</div>
              <div className="f2col">
                <label className="field">Quantity *<input required name="quantity" type="text" placeholder="e.g. 10,000" /></label>
              </div>
            </div>
            <div>
              <div className="flegend">3 &middot; Details</div>
              <label className="field">Describe the requirement *<textarea required name="requirement" rows={5} placeholder="What must this package do? Food contact, export market, shelf finish, compliance&hellip;"></textarea></label>
              <div className="fupload"><b>Attach files</b> &mdash; dieline, artwork or reference photos (PDF/AI/PSD/JPG/PNG/ZIP, &le; 20 MB each, up to 5 files)<input type="file" name="files" multiple accept=".pdf,.ai,.psd,.jpg,.jpeg,.png,.zip" /></div>
            </div>
            <div className="ffoot">
              <label className="fcheck"><input required name="consent" type="checkbox" /><span>I agree to the processing of my data per the <A href={l("/privacy-legal")}>Privacy &amp; Legal</A> policy.</span></label>{' '}
              <button type="submit" className="btn btn-solid">Submit request <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4"><path d="M5 12h14M13 6l6 6-6 6" /></svg></button>
            </div>
          </form>
        </div>
      </div></section>
      <PageForm />
    </T>
  )
}
