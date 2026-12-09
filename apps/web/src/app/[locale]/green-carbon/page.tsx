import type { Metadata } from 'next'
import { T, tr } from '@/lib/t'
import { bannerSrc, getPage, getPerformanceMetrics, midBannerSrc } from '@/lib/api'
import { DataTable, PageBanner, PageMidBanner } from '@/components/cms'
import { A } from '@/components/A'
import { pageMetadata, withLocale, type Locale } from '@/lib/i18n'

type Props = { params: Promise<{ locale: Locale }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params
  return pageMetadata(locale, "/green-carbon", {
    title: "Carbon Efficiency — NTI Printing",
    description: "Carbon efficiency at NTI: design, plate-making, printing and finishing in house, cutting transport and measuring carbon footprint across every print cycle.",
  })
}

export default async function Page({ params }: Props) {
  const { locale } = await params
  // 後台「頁面文字」的覆寫（單元 15）；沒接 API 或沒改過就是 undefined，照 mockup 原文
  const page = await getPage(locale, "green-carbon")
  // 「水資源」下方的績效表（單元 08 附屬清單）。沒接 API 是 null → 照 mockup 原文；
  // 有接 API 但 0 筆 → 整塊不輸出（客戶下架全部＝不要這塊）
  const metrics = await getPerformanceMetrics(locale)
  const head = ["Indicator", "Period", "Result"].map((h) => tr(locale, h, page?.texts))
  const l = withLocale(locale)
  return (
    <T locale={locale} overrides={page?.texts}>
      <PageBanner src={bannerSrc(page, "/assets/ref-green-mid3.webp")} alt="Recovered paper and print waste sorted for recycling" />
      <section className="section subhead"><div className="wrap">
        <div className="crumb reveal"><A href={l("/")}>Home</A><span>&rsaquo;</span><A href={l("/green-advantage")}>Sustainability</A><span>&rsaquo;</span><b>Carbon Efficiency</b></div>
        <h1 className="sec-title reveal">Carbon Efficiency</h1>
        <div className="sec-sub reveal">Measured, tracked and reduced across every printing cycle</div>
        <nav className="pr-tabs reveal" aria-label="Section pages">
          <A href={l("/green-our-advantage")}>Our Green Advantages</A>{' '}
          <A href={l("/green-carbon")} className="active">Carbon Efficiency</A>{' '}
          <A href={l("/green-materials")}>ECO Materials</A>{' '}
          <A href={l("/green-esg")}>ESG &amp; Future Goals</A>
        </nav>
      </div></section>
      <section className="section tight"><div className="wrap">
        <div className="ga-block reveal">
          <h2 className="ga-h">Carbon Efficiency</h2>
          <p className="prose">NTI Printing is committed to measurable carbon neutral printing and low carbon packaging production in Taiwan. We track our carbon footprint across printing cycles, invest in energy-efficient machines and adopt digital workflows that cut waste. Through the 4&nbsp;Rs &mdash; Reduce, Reuse, Recover, Recycle &mdash; we lower raw-material use and emissions while maintaining premium print standards.</p>
        </div>
      </div></section>
      <PageMidBanner src={midBannerSrc(page, 1, "/assets/ref-green-mid4.webp")} alt="CO2-neutral Heidelberg Speedmaster press line" />
      <section className="section tight"><div className="wrap reveal">
        <div className="dtitle">One-stop process, lower carbon</div>
        <p className="prose wide">Design, pre-press, plate-making, printing, coating, die-cutting, folding/gluing and quality control all happen in house. That removes rounds of communication and, more to the point, removes transport between suppliers &mdash; the single largest avoidable emission in conventional packaging production.</p>
        <div className="flist mt-s"><p className="fi"><b>Design</b>Structure design works for function first and to cut paper wastage &mdash; the cheapest carbon to remove is the material never used.</p><p className="fi"><b>Pre-Press</b>Computer-to-plate replaces traditional plate-making, reducing heavy metals and sewage while improving plate quality.</p><p className="fi"><b>Printing</b>Energy-efficient presses plus an ink pre-release system reduce waste ink, solvent and paper at make-ready.</p><p className="fi"><b>The 4&nbsp;Rs</b>Reduce, Reuse, Recover, Recycle &mdash; applied across materials, tooling, solvent and offcuts.</p></div>
      </div></section>
      <section className="section tight"><div className="wrap reveal">
        <div className="dtitle">Water &amp; solvent</div>
        <p className="prose wide">Waste-oil recovery and wastewater recycling systems run to international environmental standards. Treated water leaves at a COD value of 100&ndash;250&nbsp;mg/L and pH&nbsp;7&ndash;7.8; recovered solvent is separated and reused rather than discarded.</p>
      </div></section>
      {/* 第 2 張中段橫幅：「水資源」與績效表之間（2026-12-09 Figma #39） */}
      <PageMidBanner src={midBannerSrc(page, 2, "/assets/ref-green-mid1.webp")} alt="Low-VOC eco-inks used on NTI's presses" />
      {metrics?.length !== 0 && (
      <section className="section tight"><div className="wrap reveal">
        <div className="dtitle">Performance Indicators</div>
        {metrics ? <DataTable head={head} rows={metrics.map((m) => ({ id: m.id, cells: [m.indicator, m.period, m.result] }))} /> : (
        <table className="mtable">
          <thead><tr><th scope="col">Indicator</th><th scope="col">Period</th><th scope="col">Result</th></tr></thead>
          <tbody>
            <tr><td>Total GHG emissions</td><td>2024</td><td>2,141 tCO&#8322;e (Scope&nbsp;1: 314; Scope&nbsp;2: 1,827)</td></tr>
            <tr><td>Renewable energy target</td><td>2026 / 2030</td><td>RE24 / RE60</td></tr>
            <tr><td>Rooftop solar PV</td><td>Current</td><td>591.26 kWp</td></tr>
            <tr><td>Affordable green power</td><td>From 2026</td><td>205,000 kWh / year awarded</td></tr>
          </tbody>
        </table>
        )}
      </div></section>
      )}
      <section className="section tight"><div className="wrap reveal">
        <p className="prose">Want this applied to your packaging? Send us the brief and we will come back with a spec and a quote.</p>
        <p className="mt-m"><A href={l("/get-a-quote")} className="btn btn-solid">Get a Quote</A></p>
        <p className="mt-m reveal"><A href={l("/green-materials")} className="blink">Next: ECO Materials</A></p>
      </div></section>
    </T>
  )
}
