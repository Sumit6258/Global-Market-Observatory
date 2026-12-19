import { useState } from 'react'
import { Link } from 'react-router-dom'
import { PERIODS } from '../config'
import { ago, effStatus, etTime, itemText, useData, useStatus, type FilingsFile, type FxFile, type FxMajorFile } from '../data'
import { retDate } from '../engine'
import { Chg, Tag } from '../ui'
import { show } from '../lib/statement'
import { ActivityBars, TimeChart } from '../lib/vizcharts'
import { Failed, Loading } from '../lib/page'
import { FX_PERIODS, currencyChange, periodStartIndex } from '../lib/viz'
import { useQueryParam } from '../lib/urlstate'


export function Fx() {
  const { data, error, loading, reload } = useData<FxFile>('fx.json')
  const ds = useStatus()?.datasets.find(d => d.id === 'fx-usd-inr')
  if (!data) return <section><h2>USD/INR</h2>{loading ? <Loading h={420} label="Loading USD/INR chart" /> : <Failed what="The USD/INR series" error={error} onRetry={reload} />}</section>
  const v = data.values
  const L = v.length - 1
  return (
    <section id="usd-inr">
      <h2>USD/INR</h2>
      <p className="lede"><b>{v[L].toFixed(4)}</b> rupees per US dollar, <Chg r={retDate(data.dates, v, 'Today')} /></p>
      <TimeChart dates={data.dates} values={v} label="USD/INR daily reference rate" unit="INR per USD" decimals={4} />
      <p>{PERIODS.map(p => <span key={p} className="pr">{p} <Chg r={retDate(data.dates, v, p)} /></span>)}</p>
      <p className="src">Source: <Link to="/methodology/sources/frankfurter">Frankfurter</Link>, <Tag s={ds ? effStatus(ds) : 'END-OF-DAY'} />, daily reference rate as of {data.asOf}, retrieved {ago(data.retrievedAt)}. Not live.{ds?.error ? ' The latest refresh failed, so this is the last good data.' : ''} Calendar-day windows, weekends included. <Link to="/methodology/freshness/ledger">Freshness ledger</Link></p>
    </section>
  )
}

export function Changes({ limit = 8 }: { limit?: number }) {
  const { data, error, loading, reload } = useData<FilingsFile>('filings.json')
  if (!data) return loading ? <Loading h={360} label="Loading filings" /> : <Failed what="The filings" error={error} onRetry={reload} />
  return (
    <>
      <ul className="plain">
        {data.events.slice(0, limit).map(e => (
          <li key={e.url}><a href={e.url}>{e.company} filed Form {e.form}</a> <span className="mute">{etTime(e.accepted)}</span><br />{itemText(e)}</li>
        ))}
      </ul>
      <p className="src">Source: <Link to="/methodology/sources/sec-edgar">SEC EDGAR</Link>, retrieved {ago(data.retrievedAt)}. A filing’s timing is not causation. <Link to="/narrative">All filings</Link></p>
    </>
  )
}

export function Activity() {
  const { data, loading } = useData<FilingsFile>('filings.json')
  if (loading && !data) return <Loading h={190} label="Loading filing activity" />
  if (!data || !data.events.length) return null
  const to = [data.retrievedAt.slice(0, 10), ...data.events.map(e => e.filed)].sort().pop() as string
  return (
    <>
      <ActivityBars events={data.events} from={data.since} to={to} />
      <p className="note">{data.events.length} filings by the companies we cover since {data.since}. <Link to="/narrative">Open the timeline</Link></p>
    </>
  )
}

const FX_NAME: Record<string, string> = { EUR: 'Euro', GBP: 'Pound sterling', JPY: 'Japanese yen', CNY: 'Chinese yuan', INR: 'Indian rupee', CAD: 'Canadian dollar' }
const dp = (v: number) => (v >= 20 ? 2 : 4)
// Six currencies against the US dollar over a chosen period. Each row is a sparkline of the period and a bar of the currency's own
// change, drawn on one scale. Hover or use the arrow keys on a row to read any day; nothing is interpolated between observations.
export function FxMajor() {
  const { data, error, loading, reload } = useData<FxMajorFile>('fx-major.json')
  const ds = useStatus()?.datasets.find(d => d.id === 'fx-major')
  const [pq, setP] = useQueryParam('fxp', '3 Months')
  const p = (FX_PERIODS as readonly string[]).includes(pq) ? pq : '3 Months'
  const [cur, setCur] = useState<{ q: string; i: number } | null>(null)
  if (!data) {
    // Before the first refresh that publishes this dataset there is no file; say so instead of showing an error.
    if (loading) return <section id="currencies"><h2>Currency movements</h2><Loading h={300} label="Loading currency movements" /></section>
    return <section id="currencies"><h2>Currency movements</h2>{ds ? <Failed what="The currency series" error={error} onRetry={reload} /> : <p className="unavail" role="note"><b>Not published yet.</b> Six currencies against the US dollar appear after the next scheduled data refresh.</p>}</section>
  }
  const rows = data.series.map(s => {
    const a = periodStartIndex(s.dates, p), L = s.dates.length - 1
    return { ...s, a, L, chg: a === null ? null : currencyChange(s.values[a], s.values[L]) }
  })
  const max = Math.max(1e-4, ...rows.map(r => Math.abs(r.chg ?? 0)))
  const read = (r: typeof rows[number], i: number) => `${FX_NAME[r.quote] ?? r.quote} on ${r.dates[i]}: ${r.values[i].toFixed(dp(r.values[i]))} per US dollar`
  const W = 160, H = 34
  return (
    <section id="currencies" aria-labelledby="fx-h">
      <h2 id="fx-h">Currency movements</h2>
      <p className="lede">How six currencies moved against the US dollar. A bar to the right means the currency strengthened.</p>
      <div className="seg" role="group" aria-label="Currency period">{FX_PERIODS.map(x => <button key={x} aria-pressed={p === x} onClick={() => { setP(x === '3 Months' ? '' : x); setCur(null) }}>{x}</button>)}</div>
      <ul className="fxrows" data-avoid-float="">
        {rows.map(r => {
          if (r.a === null) return <li key={r.quote} className="fxrow"><span className="fx-n"><b>{r.quote}</b> {FX_NAME[r.quote]}</span><span className="mute">Not enough history for this period.</span></li>
          const idx = Array.from({ length: r.L - r.a + 1 }, (_, k) => r.a! + k), vs = idx.map(i => r.values[i])
          const lo = Math.min(...vs), hi = Math.max(...vs), sp = hi - lo || 1
          // The sparkline is drawn inverted: fewer units per dollar (a stronger currency) is higher, matching the bar.
          const X = (k: number) => (k / Math.max(1, idx.length - 1)) * W, Y = (v: number) => 3 + ((v - lo) / sp) * (H - 6)
          const pts = vs.map((v, k) => `${X(k).toFixed(1)},${Y(v).toFixed(1)}`).join(' ')
          const at = cur?.q === r.quote ? cur.i : null
          const pos = (e: React.PointerEvent<SVGSVGElement>) => { const b = e.currentTarget.getBoundingClientRect(); const k = Math.round(((e.clientX - b.left) / b.width) * (idx.length - 1)); setCur({ q: r.quote, i: Math.max(0, Math.min(idx.length - 1, k)) }) }
          const key = (e: React.KeyboardEvent) => {
            const k = at ?? idx.length - 1
            const n = e.key === 'ArrowLeft' ? k - 1 : e.key === 'ArrowRight' ? k + 1 : e.key === 'Home' ? 0 : e.key === 'End' ? idx.length - 1 : null
            if (n === null) { if (e.key === 'Escape') setCur(null); return }
            e.preventDefault(); setCur({ q: r.quote, i: Math.max(0, Math.min(idx.length - 1, n)) })
          }
          const w = (Math.abs(r.chg!) / max) * 50
          return (
            <li key={r.quote} className="fxrow">
              <span className="fx-n"><b>{r.quote}</b> {FX_NAME[r.quote]}</span>
              <svg className="fx-sp" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" tabIndex={0} role="img" aria-label={`${FX_NAME[r.quote]} against the US dollar, ${r.dates[r.a]} to ${r.dates[r.L]}. Use the arrow keys to read a day.`} onPointerMove={pos} onPointerDown={pos} onPointerLeave={() => setCur(null)} onKeyDown={key} onBlur={() => setCur(null)}>
                <polyline points={pts} vectorEffect="non-scaling-stroke" />
                {at !== null && <line x1={X(at)} x2={X(at)} y1={0} y2={H} className="fx-cur" vectorEffect="non-scaling-stroke" />}
              </svg>
              <span className="fx-bar" aria-hidden="true"><i className={r.chg! >= 0 ? 'up' : 'dn'} style={{ width: `${w}%`, [r.chg! >= 0 ? 'left' : 'right']: '50%' }} /></span>
              <span className={`fx-c ${r.chg! > 0 ? 'up' : r.chg! < 0 ? 'dn' : 'flat'}`}>{show(r.chg, 'pct')}</span>
              <span className="fx-r mute" aria-live={at !== null ? 'polite' : undefined}>{at !== null ? read(r, idx[at]) : `${r.values[r.L].toFixed(dp(r.values[r.L]))} per US dollar, ${r.dates[r.L]}`}</span>
            </li>
          )
        })}
      </ul>
      <p className="note">Change is the currency’s own move against the dollar from the last rate on or before the start of the period to the latest rate: start rate ÷ latest rate − 1. Each sparkline is scaled to its own range, so compare their shapes and use the bars, which share one scale, for size.</p>
      <p className="src">Source: <Link to="/methodology/sources/frankfurter">Frankfurter</Link>, <Tag s={ds ? effStatus(ds) : 'END-OF-DAY'} />, daily reference rates as of {data.asOf}, retrieved {ago(data.retrievedAt)}. Not live.{ds?.error ? ' The latest refresh failed, so this is the last good data.' : ''}</p>
    </section>
  )
}
