import { Link } from 'react-router-dom'
import { ago, categoriesOf, effStatus, useData, useStatus, type FilingsFile, type FundFile } from '../data'
import { retDate } from '../engine'
import { Chg, Tag } from '../ui'
import { filingsWindow, leader, newestFiling } from '../lib/glance'
import { Loading, reduceMotion } from '../lib/page'
import { show } from '../lib/statement'
import { evKey } from '../lib/vizcharts'

interface FxFile { asOf: string; retrievedAt: string; dates: string[]; values: number[] }
const day = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })

function Sparkline({ values, label }: { values: number[]; label: string }) {
  const lo = Math.min(...values), span = Math.max(...values) - lo || 1
  const pts = values.map((v, i) => `${((i / (values.length - 1)) * 120).toFixed(1)},${(30 - ((v - lo) / span) * 28).toFixed(1)}`).join(' ')
  return <svg className="spark" viewBox="0 0 120 32" preserveAspectRatio="none" role="img" aria-label={label}><polyline points={pts} /></svg>
}

// Four facts from the data already on this page, each linking to where it comes from. Dates are stated, nothing is live.
export default function Glance() {
  const fx = useData<FxFile>('fx.json'), fil = useData<FilingsFile>('filings.json'), fu = useData<FundFile>('fundamentals.json')
  const fxDs = useStatus()?.datasets.find(d => d.id === 'fx-usd-inr')
  if ((fx.loading && !fx.data) || (fil.loading && !fil.data) || (fu.loading && !fu.data)) return <section><h2>At a glance</h2><Loading h={190} label="Loading summary" /></section>
  const events = fil.data?.events ?? []
  const to = fil.data ? [fil.data.retrievedAt.slice(0, 10), ...events.map(e => e.filed)].sort().pop() as string : ''
  const win = fil.data ? filingsWindow(events, to) : null
  const newest = newestFiling(events)
  const growth = fu.data ? leader(fu.data.companies, 'revenueGrowth') : null
  const margin = fu.data ? leader(fu.data.companies, 'operatingMargin') : null
  const v = fx.data?.values, d = fx.data?.dates
  const n = v ? Math.min(91, v.length) : 0
  const openChart = () => {
    const el = document.getElementById('usd-inr')
    el?.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' })
    el?.querySelector<SVGElement>('svg[role="img"]')?.focus({ preventScroll: true })
  }
  return (
    <section aria-labelledby="glance-h">
      <h2 id="glance-h">At a glance</h2>
      <ul className="glance">
        <li>
          <span className="g-l">USD/INR</span>
          {fx.data && v && d ? (
            <>
              <span className="g-v">{v[v.length - 1].toFixed(4)}</span>
              <span className="g-d">rupees per US dollar, over 1 month <span className="nw"><Chg r={retDate(d, v, '1 Month')} /></span></span>
              <Sparkline values={v.slice(-n)} label={`USD/INR over the last ${n - 1} days, from ${v[v.length - n].toFixed(2)} on ${d[d.length - n]} to ${v[v.length - 1].toFixed(2)} on ${d[d.length - 1]}`} />
              <span className="g-d"><Tag s={fxDs ? effStatus(fxDs) : 'END-OF-DAY'} /> as of {fx.data.asOf}</span>
              <button className="tool g-a" onClick={openChart}>Open the chart</button>
            </>
          ) : <span className="g-d">Not available yet.</span>}
        </li>
        <li>
          <span className="g-l">SEC filings, last 7 days</span>
          {win && fil.data ? (
            <>
              <span className="g-v">{win.total}</span>
              <span className="g-d">{win.by['8-K']} 8-K, {win.by['10-Q']} 10-Q, {win.by['10-K']} 10-K, from {day(win.from)} to {day(win.to)}</span>
              <span className="g-d">By the companies we cover. Retrieved {ago(fil.data.retrievedAt)}.</span>
              <Link className="g-a" to="/narrative">Open the timeline</Link>
            </>
          ) : <span className="g-d">Not available yet.</span>}
        </li>
        <li>
          <span className="g-l">Latest filing</span>
          {newest ? (
            <>
              <span className="g-v g-s">{newest.company}</span>
              <span className="g-d">Form {newest.form}, filed {newest.filed}. {categoriesOf(newest).join(', ')}.</span>
              <Link className="g-a" to={`/narrative?f=${encodeURIComponent(evKey(newest))}`}>Read this filing</Link>
            </>
          ) : <span className="g-d">Not available yet.</span>}
        </li>
        <li>
          <span className="g-l">Annual leaders</span>
          {growth && margin ? (
            <>
              <div><span className="g-d">Fastest revenue growth</span><br /><Link to="/companies?sort=growth&dir=desc"><b>{growth.company}</b> {show(growth.value, 'pct')}</Link></div>
              <div><span className="g-d">Highest operating margin</span><br /><Link to="/companies?sort=margin&dir=desc"><b>{margin.company}</b> {show(margin.value, 'pct')}</Link></div>
              <span className="g-d">Latest annual filings. Fiscal years end on different dates.</span>
            </>
          ) : <span className="g-d">Not available yet.</span>}
        </li>
      </ul>
    </section>
  )
}
