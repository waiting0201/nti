import type { Metadata } from 'next'
import { T } from '@/lib/t'
import { A } from '@/components/A'
import { JobList, PageBanner } from '@/components/cms'
import { bannerSrc, getJobs, getPage } from '@/lib/api'
import { pageMetadata, withLocale, type Locale } from '@/lib/i18n'
import { CAREERS_104_URL } from '@/lib/careers'

type Props = { params: Promise<{ locale: Locale }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params
  return pageMetadata(locale, "/careers", {
    title: "Careers — NTI Printing",
    description: "Careers at NTI Printing in Tainan, Taiwan — press operators, prepress engineers, structural designers, ESG specialists and international sales.",
  })
}

export default async function Page({ params }: Props) {
  const { locale } = await params
  // 後台「頁面文字」的覆寫（單元 15）；沒接 API 或沒改過就是 undefined，照 mockup 原文
  const page = await getPage(locale, 'careers')
  const jobs = await getJobs(locale)
  const l = withLocale(locale)
  return (
    <T locale={locale} overrides={page?.texts}>
      <PageBanner src={bannerSrc(page, "/assets/fac-tour-main.webp")} alt="Working at NTI Printing in Tainan, Taiwan" />
      <section className="section"><div className="wrap">
        <div className="crumb reveal"><A href={l("/")}>Home</A><span>&rsaquo;</span><b>Careers</b></div>
        <h1 className="sec-title reveal">Careers <span className="ti-slash">/</span> <span className="ti-alt">Join the green print team</span></h1>
        <div className="sec-sub reveal">We are building Taiwan&rsquo;s most sustainable packaging plant. That takes press operators, engineers, designers and people who ask better questions.</div>
        <div className="why-grid reveal">
          <article className="why-item"><span className="ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2.8 19 5.5v6c0 5.4-3 8.6-7 10.2-4-1.6-7-4.8-7-10.2v-6Z"/><path d="m8.6 11.8 2.4 2.4 4.4-4.8"/></svg></span><h3>Peace of mind at work</h3><p>A safe workplace</p></article>
          <article className="why-item"><span className="ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.4a4.3 4.3 0 0 1 7.5 2.4C19.5 15.4 12 20 12 20Z"/><path d="M8.2 11.6h2l1-1.8 1.6 3.4 1-1.6h2"/></svg></span><h3>Peace of mind in life</h3><p>A supportive environment</p></article>
          <article className="why-item"><span className="ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="m2.5 9 9.5-4.5L21.5 9 12 13.5Z"/><path d="M6.5 11v4.6c1.5 1.4 3.4 2.1 5.5 2.1s4-.7 5.5-2.1V11"/><path d="M21.5 9v5"/></svg></span><h3>Learning with purpose</h3><p>Talent development</p></article>
          <article className="why-item"><span className="ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><rect x="6.5" y="6.5" width="11" height="11" rx="1.6"/><rect x="9.5" y="9.5" width="5" height="5" rx=".6"/><path d="M9.5 3.5v3M14.5 3.5v3M9.5 17.5v3M14.5 17.5v3M3.5 9.5h3M3.5 14.5h3M17.5 9.5h3M17.5 14.5h3"/></svg></span><h3>Innovation in technology</h3><p>Smart manufacturing</p></article>
          <article className="why-item"><span className="ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M12 21v-9"/><path d="M12 12c0-4.4-2.8-6.6-7.5-6.5.1 4.6 2.6 6.6 7.5 6.5Z"/><path d="M12 14.5c0-3.8 2.4-5.8 6.6-5.7-.1 4-2.3 5.8-6.6 5.7Z"/></svg></span><h3>Sustainability at heart</h3><p>A green company</p></article>
          <article className="why-item"><span className="ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="m3.5 17 6-6 4 4 7-7.5"/><path d="M15 7.5h5.5V13"/></svg></span><h3>A future to grow into</h3><p>Career growth</p></article>
        </div>
        <p className="cr-close reveal">Not just a job, but a career worth building.</p>
      </div></section>
      <section className="section snug"><div className="wrap cr-split">
        <div className="cr-split-head reveal">
          <h2 className="sec-title">Why NTI</h2>
          <div className="sec-sub">Stable company &times; Safe workplace &times; Smart manufacturing &times; Sustainable future</div>
          <p className="prose mt-s">More than printing: we create lasting value for the packaging industry.</p>
        </div>
        <div className="reason-list reveal">
          <article className="reason"><span className="ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M3.5 20.5h17"/><path d="M4.5 9.5 12 4l7.5 5.5"/><path d="M6.5 10v8M10 10v8M14 10v8M17.5 10v8"/></svg></span><h3>A stable company</h3><p>Over half a century in the industry, a solid base for the long term.</p></article>
          <article className="reason"><span className="ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M3.5 20.5h17"/><path d="M13.5 20.5V8.5h6v12"/><path d="M15.8 11.5h1.4M15.8 14.5h1.4M15.8 17.5h1.4"/><path d="M7.5 20.5v-4"/><path d="M7.5 16.5c-2.4 0-3.8-1.6-3.8-3.6 0-2.4 1.9-5.4 3.8-6.4 1.9 1 3.8 4 3.8 6.4 0 2-1.4 3.6-3.8 3.6Z"/></svg></span><h3>A quality environment</h3><p>Two international green building certifications and a friendly place to work.</p></article>
          <article className="reason"><span className="ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M3 17.5h18"/><path d="M4.5 17.5v-2a7.5 7.5 0 0 1 15 0v2"/><path d="M10 8.4V5.8h4v2.6"/><path d="M8 11.5v2M16 11.5v2"/></svg></span><h3>A safe workplace</h3><p>We put occupational safety and employee health first, and keep improving working conditions.</p></article>
          <article className="reason"><span className="ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="6.4"/><path d="M12 2.8v2.8M12 18.4v2.8M21.2 12h-2.8M5.6 12H2.8M18.5 5.5l-2 2M7.5 16.5l-2 2M18.5 18.5l-2-2M7.5 7.5l-2-2"/></svg></span><h3>Technology-led manufacturing</h3><p>Automated equipment, digital printing and smart production management.</p></article>
          <article className="reason"><span className="ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M12 6.5c-1.8-1.4-4.6-2-8.5-2v13c3.9 0 6.7.6 8.5 2 1.8-1.4 4.6-2 8.5-2v-13c-3.9 0-6.7.6-8.5 2Z"/><path d="M12 6.5v13"/></svg></span><h3>Professional growth</h3><p>Build industry know-how, cross-team collaboration and problem-solving skills.</p></article>
          <article className="reason"><span className="ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="8.6"/><path d="M12 3.4c-2.9 3-2.9 14.2 0 17.2M12 3.4c2.9 3 2.9 14.2 0 17.2"/><path d="M3.4 12h17.2M5.2 7.6h13.6M5.2 16.4h13.6"/></svg></span><h3>A global outlook</h3><p>Work to international quality standards and broaden your professional horizons.</p></article>
          <article className="reason"><span className="ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 19c-1-7 2-13 14-14 1 11-4 15-14 14Z"/><path d="M5.5 18.5 14 10"/></svg></span><h3>A sustainable future</h3><p>Recognised with the National Sustainable Development Award, leading the green transition together.</p></article>
          <article className="reason"><span className="ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M12 21v-7"/><path d="M12 14 6.5 8.5M12 14l5.5-5.5"/><path d="M6 12.5V8h4.5M18 12.5V8h-4.5"/></svg></span><h3>Many paths forward</h3><p>Take part in the company’s transformation and open up new career paths.</p></article>
        </div>
      </div></section>
      <section className="section cr-future"><div className="wrap">
        <h2 className="sec-title reveal">Six areas where NTI is growing</h2>
        <div className="sec-sub reveal">Following industry trends, new technology and a sustainable future.</div>
        <div className="fut-grid reveal">
          <article className="fut-item"><span className="ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M3 20.5h18"/><path d="M4 20.5v-10l5 3v-3l5 3V5h4.5v15.5"/><path d="M7.5 17h1.5M11.5 17h1.5"/></svg></span><h3>Smart manufacturing & automation</h3><p>Automated equipment, production data, process optimisation</p></article>
          <article className="fut-item"><span className="ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M3.5 8 12 4l8.5 4v8.5L12 20.5 3.5 16.5Z"/><path d="M3.5 8 12 12l8.5-4M12 12v8.5"/></svg></span><h3>ESG & green packaging</h3><p>Low-carbon materials, carbon footprint, sustainable packaging</p></article>
          <article className="fut-item"><span className="ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M7 9V3.5h10V9"/><rect x="3.5" y="9" width="17" height="7.5" rx="1.6"/><path d="M7 14h10v6.5H7z"/></svg></span><h3>Digital printing & higher-value work</h3><p>Customisation, short runs, premium packaging</p></article>
          <article className="fut-item"><span className="ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="m11 17 2 2a1 1 0 1 0 3-3"/><path d="m14 14 2.5 2.5a1 1 0 1 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a1 1 0 1 1-3-3l2.81-2.81a5.79 5.79 0 0 1 7.06-.87l.47.28a2 2 0 0 0 1.42.25L21 4"/><path d="m21 3 1 11h-2"/><path d="M3 3 2 14l6.5 6.5a1 1 0 1 0 3-3"/><path d="M3 4h8"/></svg></span><h3>International markets & brand partnerships</h3><p>Global markets, brand clients, quality service</p></article>
          <article className="fut-item"><span className="ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><rect x="3.5" y="4.5" width="17" height="12" rx="1.6"/><path d="M8.5 20.5h7M12 16.5v4"/><path d="m7 12.5 3-3 2.5 2.5L17 7.5"/></svg></span><h3>AI & digital management</h3><p>AI applications, process optimisation, data analysis</p></article>
          <article className="fut-item"><span className="ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.6 2.7-6 6-6s6 2.4 6 6"/><path d="M15.5 4.9a3.2 3.2 0 0 1 0 6.2M17.5 14.3c2 .7 3.5 2.6 3.5 5.7"/></svg></span><h3>Professional & management development</h3><p>Technical expertise, management skills, dual career tracks</p></article>
        </div>
        <p className="fut-close reveal"><b>Grow with NTI and let your expertise shape the future.</b> <span>Technology innovation &times; Sustainable growth &times; Thriving together</span></p>
      </div></section>
      <section className="section"><div className="wrap">
        <h2 className="sec-title reveal">How we hire</h2>
        <div className="sec-sub reveal">It starts with getting to know each other, and opens a new chapter in your career.</div>
        <ol className="hire-steps reveal">
          <li className="hire-step"><div className="hire-mark"><span className="ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M13.5 3.5h-7A1.5 1.5 0 0 0 5 5v14a1.5 1.5 0 0 0 1.5 1.5h4"/><path d="M13.5 3.5 18 8v2.5"/><path d="M8 9h5M8 12.5h3"/><circle cx="16" cy="16" r="3.2"/><path d="m18.4 18.4 2.6 2.6"/></svg></span></div><span className="step">Step 1</span><h3>Application review</h3><ul><li>See our latest openings on <a href={CAREERS_104_URL} target="_blank" rel="noopener noreferrer">NTI Printing’s 104 job page</a>. Applications sent through it are reviewed first.</li><li>Reviewing applications and arranging interviews takes <b>about a week</b>. Thank you for your patience.</li></ul></li>
          <li className="hire-step"><div className="hire-mark"><span className="ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><rect x="3.5" y="5" width="17" height="15.5" rx="1.8"/><path d="M3.5 9.5h17M8 3v4M16 3v4"/><path d="m9 14.5 2 2 4-4"/></svg></span></div><span className="step">Step 2</span><h3>Interview invitation</h3><ul><li>If your background fits the role, our HR team will contact you by phone or through 104 messages to confirm your interest.</li><li>If you would like to go ahead, we will invite you to an interview as soon as we can.</li><li>Please arrive on time for your scheduled interview.</li></ul></li>
          <li className="hire-step"><div className="hire-mark"><span className="ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M4 5.5h11A1.5 1.5 0 0 1 16.5 7v6a1.5 1.5 0 0 1-1.5 1.5H9l-3.5 3v-3H4A1.5 1.5 0 0 1 2.5 13V7A1.5 1.5 0 0 1 4 5.5Z"/><path d="M19 9h.5A1.5 1.5 0 0 1 21 10.5v6a1.5 1.5 0 0 1-1.5 1.5H19v2.5L16 18h-4"/></svg></span></div><span className="step">Step 3</span><h3>The interview</h3><ul><li>Please complete a short online personality assessment the day before your interview.</li><li>We look for the right person for the right role, and value every conversation with a candidate.</li><li>Thank you for giving us the chance to get to know each other. We look forward to meeting you in person.</li></ul></li>
          <li className="hire-step"><div className="hire-mark"><span className="ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5.5" width="18" height="13" rx="1.8"/><path d="m3.5 7 8.5 6 8.5-6"/></svg></span></div><span className="step">Step 4</span><h3>Interview results</h3><ul><li>After the interview we decide based on fit for the role. Successful candidates receive an offer letter.</li><li>Before your first day, please prepare the documents listed in the offer.</li></ul></li>
        </ol>
        <p className="cr-close reveal"><b>We look forward to meeting you!</b> <span>NTI Printing welcomes talented people to join us and create more possibilities together.</span></p>
      </div></section>
      <section className="section tight"><div className="wrap">
        <div className="dtitle reveal">Open positions</div>
        {jobs?.length ? (
          <JobList items={jobs} locale={locale} />
        ) : jobs ? null : (
        <>
        <div className="faq-list wide reveal mt-s">
          <details className="faq" open><summary><span>Offset Press Operator &mdash; Tainan plant</span></summary><p>Run and maintain sheet-fed offset presses to ISO&nbsp;12647-2 colour standards. Experience on Heidelberg equipment preferred; we will train the right candidate on our colour management workflow. Shift allowance applies.</p></details>
          <details className="faq"><summary><span>Prepress / Colour Management Engineer</span></summary><p>Own CTP output, proofing and dot calibration. You will work with the Jazzy colour system and X-Rite instruments, and be the last check before a job reaches the press.</p></details>
          <details className="faq"><summary><span>Structural Packaging Designer</span></summary><p>Turn product dimensions into dielines that survive transit and recycle cleanly. CAD plus hands-on sample making on our Z&Uuml;ND cutter; close collaboration with brand-side design teams.</p></details>
          <details className="faq"><summary><span>ESG &amp; Sustainability Specialist</span></summary><p>Maintain our carbon accounting, certification evidence and customer ESG reporting. Suits someone comfortable with both a spreadsheet and a pressroom floor.</p></details>
          <details className="faq"><summary><span>International Sales Representative</span></summary><p>Develop and service accounts in Japan, the EU and North America. Business-level English required; packaging or print background an advantage.</p></details>
        </div>
        </>
        )}
        {/* 職缺清單最下方外連 104 公司頁（客戶 2026-11-05）；本頁只有中文版，英文 404 */}
        <p className="mt-m reveal"><a href={CAREERS_104_URL} target="_blank" rel="noopener noreferrer" className="tour-more">More information<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg></a></p>
        <div className="faq-cta reveal mt-l">
          <div><h3>Nothing matching your skills?</h3><p>Send us your CV anyway &mdash; we hire ahead of the posting when someone is right.</p></div>
          <A href={l("/contact")} className="btn btn-solid">Contact us</A>
        </div>
      </div></section>
    </T>
  )
}
