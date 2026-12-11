import type { Metadata } from 'next'
import { preload } from 'react-dom'
import { T } from '@/lib/t'
import { A } from '@/components/A'
import { CertificationLogos, ClientLogos, HeroSlides, HomeNews } from '@/components/cms'
import { cmsMedia, getHome, getNews, getPage, isPlaceholderMedia } from '@/lib/api'
import { getSettingMap } from '@/lib/site-settings'
import { mediaUrl } from '@/lib/media'
import { HeroSlider } from '@/components/behaviors/HeroSlider'
import { pageMetadata, withLocale, type Locale } from '@/lib/i18n'
import '../home.css'

type Props = { params: Promise<{ locale: Locale }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params
  return pageMetadata(locale, "/", {
    title: "NTI Printing | Taiwan's Eco-Friendly Packaging & Printing Manufacturer",
    description: "NTI Printing — Taiwan’s leading sustainable packaging manufacturer: FSC CoC, G7 Master Printer and ISO 9001/14001 certified color boxes and UV printing.",
  })
}

export default async function Page({ params }: Props) {
  const { locale } = await params
  // 四支各自獨立，序列 await 等於白等 round trip。
  // page：後台「頁面文字」的覆寫（單元 15）；沒接 API 或沒改過就是 undefined，照 mockup 原文
  const [home, settings, page, news] = await Promise.all([getHome(locale), getSettingMap(locale), getPage(locale, 'home'), getNews(locale)])
  // 頁尾上方的最新消息：API 已依發佈日新到舊排序。不用 home.featuredNews——那只有後台勾「精選」的幾則
  const latest = (news ?? []).slice(0, 4)
  const l = withLocale(locale)
  const gallery = settings?.['home.gallery_image']
  // 「印刷解決方案」四張卡：標題、短述、封面與封面替代文字來自後台 02；副標照 mockup。
  // 接了 CMS 而方案已下架 → 那張卡不顯示（`shown`）；沒接 CMS（home 是 null）四張都照 mockup
  const sol = (code: string) => home?.solutions.find((s) => s.code === code)
  const shown = (code: string) => !home || Boolean(sol(code))
  // 封面還是種子的佔位路徑（檔案不存在）就沿用 mockup 那張
  const cover = (code: string, fallback: string) => {
    const path = sol(code)?.coverImagePath
    return isPlaceholderMedia(path) ? mediaUrl(fallback) : cmsMedia(path)
  }
  const coverAlt = (code: string, fallback: string) =>
    (!isPlaceholderMedia(sol(code)?.coverImagePath) && sol(code)?.coverAlt) || fallback
  // 客戶輪播的無障礙標籤跟著後台的客戶名單走；沒接 CMS 照 mockup 那六家
  const clientNames = home?.clients.map((c) => c.name)
  // 第一張 Banner 是 LCP：在 <head> 先 preload，不必等 HTML 解析到 <img> 才開始下載
  // 沒傳圖的 Banner 不上輪播；接了 API 卻一張都沒有時，整個 hero 不顯示（沒接 API 才照 mockup 那三張）
  const banners = home?.banners.filter((b) => b.imagePath)
  const lcp = banners?.[0]?.imagePath
  // 第一張有手機圖時不 preload：手機會白抓一張用不到的桌機圖（<img fetchPriority="high"> 仍會優先下載對的那張）
  if (lcp && !banners?.[0]?.imagePathMobile) preload(cmsMedia(lcp), { as: 'image', fetchPriority: 'high' })
  // 任何一張 Banner 傳了手機圖（後台 01，4:5）→ 手機上 hero 改成 4:5（home.css 的 .hero--mobile）；
  // 沒傳手機圖的那幾張沿用桌機圖、置中裁切
  const heroClass = banners?.some((b) => b.imagePathMobile) ? 'hero hero--mobile' : 'hero'
  return (
    <T locale={locale} overrides={page?.texts}>

      {/* ============ HERO ============ */}
      {(!banners || banners.length > 0) && (
      <section className={heroClass} id="hero" aria-label="Featured highlights">
        {banners?.length ? (
          <HeroSlides items={banners} locale={locale} />
        ) : (
        <>
        <A className="slide on" href={l("/green-advantage")}><img src={mediaUrl("/assets/ref-home-banner1.webp")} alt="The courage to print green? — NTI Printing" /></A>{' '}
        <A className="slide" href={l("/printing-solutions")}><img src={mediaUrl("/assets/ref-home-banner2.webp")} alt="NTI custom printed packaging solutions" /></A>{' '}
        <A className="slide" href={l("/differences")}><img src={mediaUrl("/assets/ref-home-mid2.webp")} alt="NTI printing facility — Heidelberg press line in Tainan" /></A>{' '}
        </>
        )}
        <button className="sbtn prev" aria-label="Previous slide"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4"><path d="M15 5l-7 7 7 7" /></svg></button>{' '}
        <button className="sbtn next" aria-label="Next slide"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4"><path d="M9 5l7 7-7 7" /></svg></button>
        <div className="dots"></div>
      </section>
      )}

      {/* ============ INTRO STATEMENT ============ */}
      <section className="intro">
        <div className="wrap">
          <h1 className="reveal">Taiwan&rsquo;s Sustainable Packaging &amp; Printing Leader</h1>
          <p className="h1-sub reveal">The Courage to Print Green</p>
          <p className="reveal">NTI Printing is Taiwan&rsquo;s pioneer eco-friendly printing company and sustainable packaging manufacturer, combining uncompromising digital-first quality with measurable environmental responsibility.</p>
        </div>
      </section>

      {/* ============ WHAT WE DO（服務流程，2026-10-21 改 5 步）============ */}
      <section className="whatwedo" id="what-we-do">
        <div className="wrap">
          <h2 className="sec-h reveal">What We Do</h2>
          <div className="wwd-tiles">
            <article className="wwd-item reveal" data-d="1">
              <span className="num"><i>Step</i><b>01</b></span>
              <h3>Requirements Review</h3>
              <p>Clarify the product, sales channels, quantities, packing method, lead time and destination market.</p>
            </article>
            <article className="wwd-item reveal" data-d="2">
              <span className="num"><i>Step</i><b>02</b></span>
              <h3>Materials &amp; Structure</h3>
              <p>Evaluate paper stock, box style and finishing options; structural samples are arranged as the project requires.</p>
            </article>
            <article className="wwd-item reveal" data-d="2">
              <span className="num"><i>Step</i><b>03</b></span>
              <h3>Pre-Press &amp; Proofing</h3>
              <p>Confirm dielines, artwork, color and copy; samples are signed off through the agreed approval method.</p>
            </article>
            <article className="wwd-item reveal" data-d="3">
              <span className="num"><i>Step</i><b>04</b></span>
              <h3>Printing &amp; Finishing</h3>
              <p>Printing, coating, die-cutting, gluing and other applicable processes, run to the confirmed specifications.</p>
            </article>
            <article className="wwd-item reveal" data-d="3">
              <span className="num"><i>Step</i><b>05</b></span>
              <h3>Quality &amp; Delivery</h3>
              <p>Finished goods are checked against the project inspection standards, with packing and delivery coordinated.</p>
            </article>
          </div>
        </div>
      </section>

      {/* ============ PRODUCT CARDS ============ */}
      <section className="products" id="products">
        <div className="wrap">
          <h2 className="sec-h reveal">Printing Solutions</h2>
          <div className="prod-grid">
            {shown('boxes') && (
            <article className="pcard reveal" data-d="1">
              <div className="ph"><img loading="lazy" src={cover('boxes', "/assets/hp-prod-boxes.png")} alt={coverAlt('boxes', "Paper box printing")} /></div>
              <h3>{sol('boxes')?.name || "Color Box"}</h3>
              <div className="st"><span className="ch">&rsaquo;</span> Customize package</div>
              <p>{sol('boxes')?.summary || "Multiple box-types: besides folding box, we also provide customize box structure design."}</p>
              <A href={l("/colorbox")} className="btn btn-out">More details &rsaquo;</A>
            </article>
            )}
            {shown('cardboard') && (
            <article className="pcard reveal" data-d="2">
              <div className="ph"><img loading="lazy" src={cover('cardboard', "/assets/hp-prod-cardboard.webp")} alt={coverAlt('cardboard', "Packaging paperboard printing")} /></div>
              <h3>{sol('cardboard')?.name || "Paperboard"}</h3>
              <div className="st"><span className="ch">&rsaquo;</span> Various packaging paperboards</div>
              <p>{sol('cardboard')?.summary || "Hang tags, blister cards and backcards for retail walls."}</p>
              <A href={l("/cardboard")} className="btn btn-out">More details &rsaquo;</A>
            </article>
            )}
            {shown('uv') && (
            <article className="pcard reveal" data-d="3">
              <div className="ph"><img loading="lazy" src={cover('uv', "/assets/hp-prod-uv.webp")} alt={coverAlt('uv', "UV printing")} /></div>
              <h3>{sol('uv')?.name || "UV Printing"}</h3>
              <div className="st"><span className="ch">&rsaquo;</span> Special printing</div>
              <p>{sol('uv')?.summary || "Printing on special materials, special varnish, anti-counterfeiting and more."}</p>
              <A href={l("/uv-printing")} className="btn btn-out">More details &rsaquo;</A>
            </article>
            )}
            {shown('other') && (
            <article className="pcard reveal" data-d="3">
              <div className="ph"><img loading="lazy" src={cover('other', "/assets/hp-prod-other.webp")} alt={coverAlt('other', "Other printing — hand bags, calendars, manuals")} /></div>
              <h3>{sol('other')?.name || "Other"}</h3>
              <div className="st"><span className="ch">&rsaquo;</span> Beyond the box</div>
              <p>{sol('other')?.summary || "Desk calendars, hand bags, red envelopes, mouse pads and manuals."}</p>
              <A href={l("/other-printing")} className="btn btn-out">More details &rsaquo;</A>
            </article>
            )}
          </div>
        </div>
      </section>

      {/* ============ GALLERY ============ */}
      <section className="gallery reveal">
        <img loading="lazy" src={gallery ? cmsMedia(gallery) : mediaUrl("/assets/ref-home-mid1.webp")} alt={settings?.['home.gallery_alt'] ?? "A showcase of NTI's printed packaging work"} />
      </section>

      {/* ============ WHY NTI ============ */}
      <section className="whynti" id="why-nti">
        <div className="wrap">
          <h2 className="sec-h reveal">Why global brands choose NTI?</h2>
          <div className="why-grid">
            <article className="why-item reveal" data-d="1">
              <span className="ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M2 8.6h3.2M1.2 11.8h4M2.6 15h2.4"/><path d="M7 5.6h8v10H7z"/><path d="M15 9.1h3.3l2.7 3.2v3.3h-1.3"/><circle cx="9.1" cy="17.4" r="1.9"/><circle cx="17.9" cy="17.4" r="1.9"/></svg></span>
              <h3>Direct Delivery</h3>
              <p>Straight to factories, suppliers, warehouses, or assembly plants.</p>
            </article>
            <article className="why-item reveal" data-d="2">
              <span className="ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="8.6"/><path d="M12 3.4c-2.9 3-2.9 14.2 0 17.2M12 3.4c2.9 3 2.9 14.2 0 17.2"/><path d="M3.4 12h17.2M5.2 7.2h13.6M5.2 16.8h13.6"/><circle cx="8.3" cy="8.3" r="1.15" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.15" fill="currentColor" stroke="none"/><circle cx="16.2" cy="14.6" r="1.15" fill="currentColor" stroke="none"/></svg></span>
              <h3>Simplified Coordination</h3>
              <p>One trusted partner across Taiwan and Asia.</p>
            </article>
            <article className="why-item reveal" data-d="3">
              <span className="ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><circle cx="14" cy="14" r="7"/><path d="M14 10.2V14l2.6 1.9"/><path d="M12.3 2.6h3.4v1.7h-3.4zM14 4.3V7"/><path d="M19.6 7.6 21 6.2"/><path d="M1.6 9.6h3.6M0.8 13.4h3.6M2.2 17.2h2.6"/></svg></span>
              <h3>Faster Lead Times</h3>
              <p>Shorter supply chains and quicker production cycles.</p>
            </article>
            <article className="why-item reveal" data-d="1">
              <span className="ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 19c-1-7 2-13 14-14 1 11-4 15-14 14Z"/><path d="M5.5 18.5 14 10"/></svg></span>
              <h3>Green Printing</h3>
              <p>Sustainable printing solutions and smart factory manufacturing.</p>
            </article>
            <article className="why-item reveal" data-d="2">
              <span className="ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2.8 19 5.5v6c0 5.4-3 8.6-7 10.2-4-1.6-7-4.8-7-10.2v-6Z"/><path d="m8.6 11.8 2.4 2.4 4.4-4.8"/></svg></span>
              <h3>Premium Quality</h3>
              <p>Reliable global logistics without compromising print quality.</p>
            </article>
            <article className="why-item reveal" data-d="3">
              <span className="ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="m11 17 2 2a1 1 0 1 0 3-3"/><path d="m14 14 2.5 2.5a1 1 0 1 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a1 1 0 1 1-3-3l2.81-2.81a5.79 5.79 0 0 1 7.06-.87l.47.28a2 2 0 0 0 1.42.25L21 4"/><path d="m21 3 1 11h-2"/><path d="M3 3 2 14l6.5 6.5a1 1 0 1 0 3-3"/><path d="M3 4h8"/></svg></span>
              <h3>One Trusted Partner</h3>
              <p>From design and materials to final delivery.</p>
            </article>
          </div>
        </div>
      </section>

      {/* ============ PROOF ============ */}
      {/* 接了 CMS 而首頁沒有任何上架的認證：整個區塊不顯示（不退回 mockup 的示範卡） */}
      {(!home || home.certifications.length > 0) && (
      <section className="proof" id="proof">
        <div className="wrap">
          <h2 className="sec-h tight reveal">Proof</h2>
          <p className="proof-sub reveal">Through action, not words.</p>
          {home?.certifications.length ? (
            <div className="cert-wall reveal" data-d="1">
              <CertificationLogos items={home.certifications} locale={locale} />
            </div>
          ) : home ? null : (
          <div className="cert-wall reveal" data-d="1">
            <article className="proof-card">
              <span className="proof-ic proof-ic--quality" aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8.5" r="5.5" /><path d="m9 8.5 2 2 3.5-3.5" /><path d="M8.3 13.2 6.5 21l5.5-3 5.5 3-1.8-7.8" /></svg>
              </span>
              <h3>Quality Management</h3>
              <p>G7 Master, ISO 9001, GMI</p>
              <div className="proof-logos">
                <img loading="lazy" src={mediaUrl("/assets/cert-g7.png")} alt="G7 Master Qualified Facility" />
                <img loading="lazy" src={mediaUrl("/assets/cert-iso9001.png")} alt="ISO 9001 Quality Assurance Management" />
                <img loading="lazy" src={mediaUrl("/assets/cert-gmi.png")} alt="GMI Certified Print Facility" />
              </div>
            </article>
            <article className="proof-card">
              <span className="proof-ic proof-ic--eco" aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M5 19c-1-7 2-13 14-14 1 11-4 15-14 14Z" /><path d="M5.5 18.5 14 10" /></svg>
              </span>
              <h3>Environmental Sustainability</h3>
              <p>FSC, ISO 14001, CO2 Neutral, Green Printing, Green Building (Diamond), Mineral Oil Free</p>
              <div className="proof-logos">
                <img loading="lazy" className="pad-lg" src={mediaUrl("/assets/cert-fsc.png")} alt="FSC certified" />
                <img loading="lazy" src={mediaUrl("/assets/cert-iso14001.png")} alt="ISO 14001 Environmental Management" />
                <img loading="lazy" src={mediaUrl("/assets/cert-co2neutral.png")} alt="CO2 Neutral" />
                <img loading="lazy" className="pad-md" src={mediaUrl("/assets/cert-green.png")} alt="Green Printing" />
                <img loading="lazy" src={mediaUrl("/assets/cert-greenbuilding.png")} alt="Green Building Label &mdash; Diamond grade" />
                <img loading="lazy" src={mediaUrl("/assets/cert-mof.png")} alt="Mineral Oil Free" />
              </div>
            </article>
            <article className="proof-card">
              <span className="proof-ic proof-ic--safety" aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3.5 18.5 6v5.5c0 5-2.8 8-6.5 9.5-3.7-1.5-6.5-4.5-6.5-9.5V6Z" /><path d="m9 12 2 2 4-4.5" /></svg>
              </span>
              <h3>Social Responsibility &amp; Safety</h3>
              <p>ISO 45001, Sedex, LEED Gold 2023, ESG, ESCI</p>
              <div className="proof-logos">
                <img loading="lazy" src={mediaUrl("/assets/cert-iso45001.png")} alt="ISO 45001 Occupational Health &amp; Safety" />
                <img loading="lazy" className="wide" src={mediaUrl("/assets/cert-sedex.png")} alt="Sedex Member" />
                <img loading="lazy" src={mediaUrl("/assets/cert-leed-gold.png")} alt="LEED Gold 2023" />
                <img loading="lazy" className="pad-sm" src={mediaUrl("/assets/cert-esg.png")} alt="ESG &mdash; Environmental, Social, Governance" />
                <img loading="lazy" className="lockup" src={mediaUrl("/assets/cert-esci.png")} alt="Energy Smart Communities Initiative" />
              </div>
            </article>
          </div>
          )}
        </div>
      </section>
      )}

      {/* ============ BRANDS ============ */}
      {(!home || home.clients.length > 0) && (
      <section className="brands" id="brands">
        <div className="wrap">
          <h2 className="sec-h tight reveal">Our Clients</h2>
          <p className="lead reveal">Trusted by leading domestic and international brands.</p>
          <div className="carousel reveal" data-d="1" aria-label={clientNames ? (locale === 'zh' ? `合作客戶：${clientNames.join('、')}` : `Trusted by ${clientNames.join(', ')}`) : "Trusted by Target, CVS pharmacy, Walgreens, Lowe\u2019s, Academy Sports + Outdoors, and The Home Depot"}>
            <div className="logo-track">
              {home?.clients.length ? (
                <>
                  <div className="logo-set">
                    <ClientLogos items={home.clients} />
                  </div>
                  <div className="logo-set" aria-hidden="true">
                    <ClientLogos items={home.clients} duplicate />
                  </div>
                </>
              ) : home ? null : (
              <>
              <div className="logo-set">
                <img loading="lazy" src={mediaUrl("/assets/client-target.png")} alt="Target" />
                <img loading="lazy" src={mediaUrl("/assets/client-cvs.png")} alt="CVS pharmacy" />
                <img loading="lazy" src={mediaUrl("/assets/client-walgreens.png")} alt="Walgreens" />
                <img loading="lazy" src={mediaUrl("/assets/client-lowes.png")} alt="Lowe&rsquo;s" />
                <img loading="lazy" src={mediaUrl("/assets/client-academy.png")} alt="Academy Sports + Outdoors" />
                <img loading="lazy" src={mediaUrl("/assets/client-homedepot.png")} alt="The Home Depot" />
              </div>
              <div className="logo-set" aria-hidden="true">
                <img loading="lazy" src={mediaUrl("/assets/client-target.png")} alt="" />
                <img loading="lazy" src={mediaUrl("/assets/client-cvs.png")} alt="" />
                <img loading="lazy" src={mediaUrl("/assets/client-walgreens.png")} alt="" />
                <img loading="lazy" src={mediaUrl("/assets/client-lowes.png")} alt="" />
                <img loading="lazy" src={mediaUrl("/assets/client-academy.png")} alt="" />
                <img loading="lazy" src={mediaUrl("/assets/client-homedepot.png")} alt="" />
              </div>
              </>
              )}
            </div>
          </div>
        </div>
      </section>
      )}

      {/* ============ LATEST NEWS（後台 04 依發佈日最新 4 則；接了 CMS 但沒有消息就不顯示）============ */}
      {(!home || latest.length > 0) && (
      <section className="hnews" id="latest-news">
        <div className="wrap">
          <h2 className="sec-h reveal">Latest News</h2>
          <div className="hn-list reveal">
            {home ? <HomeNews items={latest} locale={locale} /> : (
            <>
            <A href={l("/news-global-views-esg-award")} className="hn-item"><time className="hn-date">2026.06.30</time><span className="hn-title">NTI wins a 2026 Global Views ESG Award for low-carbon operations</span><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg></A>{' '}
            <A href={l("/news-firefighter-boardgame")} className="hn-item"><time className="hn-date">2026.03.13</time><span className="hn-title">NTI donates a paper-model board game promoting disaster-prevention education</span><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg></A>{' '}
            <A href={l("/news-national-sustainable-development-award")} className="hn-item"><time className="hn-date">2026.03.09</time><span className="hn-title">NTI receives the National Sustainable Development Award</span><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg></A>{' '}
            <A href={l("/news-taicca-partnership")} className="hn-item"><time className="hn-date">2025.11.13</time><span className="hn-title">NTI signs an ESG for Culture letter of intent with TAICCA</span><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg></A>
            </>
            )}
          </div>
          <p className="hn-more reveal"><A href={l("/news")} className="btn btn-out">View all news</A></p>
        </div>
      </section>
      )}

      {/* ============ FOOTER ============ */}
      <HeroSlider />
    </T>
  )
}
