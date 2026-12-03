import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ago, useData, type FundFile } from '../data'
import { alignByOrdinal, indexTo100, metricOf } from '../lib/viz'
import { CompareChart, FundamentalsMap, useNarrow, type CSeries } from '../lib/vizcharts'
import { show, yearsOf } from '../lib/statement'

const usd = (v: number) => show(v, 'usd'), pct = (v: number) => show(v, 'pct')
const METRICS: { id: string; key: string; label: string; fmt: (v: number) => string; indexed?: boolean; note: string }[] = [
  { id: 'revenue-index', key: 'revenue', label: 'Revenue, indexed to 100', fmt: v => v.toFixed(0), indexed: true, note: 'Each company’s earliest year shown is set to 100, so growth can be compared across companies of very different size.' },
  { id: 'revenue', key: 'revenue', label: 'Revenue', fmt: usd, note: 'Total revenue as reported in each annual filing.' },
  { id: 'netIncome', key: 'netIncome', label: 'Net income', fmt: usd, note: 'Net income as reported. A negative figure is a net loss.' },
  { id: 'freeCashFlow', key: 'freeCashFlow', label: 'Free cash flow', fmt: usd, note: 'Operating cash flow minus capital expenditure, calculated here. Companies define it in different ways.' },
  { id: 'revenueGrowth', key: 'revenueGrowth', label: 'Revenue growth', fmt: pct, note: 'Change in revenue from the previous fiscal year.' },
  { id: 'grossMargin', key: 'grossMargin', label: 'Gross margin', fmt: pct, note: 'Gross profit divided by revenue. Some companies do not report gross profit, and those show a gap.' },
  { id: 'operatingMargin', key: 'operatingMargin', label: 'Operating margin', fmt: pct, note: 'Operating income divided by revenue.' },
  { id: 'netMargin', key: 'netMargin', label: 'Net profit margin', fmt: pct, note: 'Net income divided by revenue.' },
  { id: 'fcfMargin', key: 'fcfMargin', label: 'Free cash flow margin', fmt: pct, note: 'Free cash flow divided by revenue.' },
]
const PRESETS: [string, string[]][] = [
  ['Cloud platforms', ['MSFT', 'AMZN', 'GOOGL', 'ORCL']],
  ['AI chips', ['NVDA', 'AMD', 'INTC', 'AVGO']],
  ['Enterprise software', ['CRM', 'NOW', 'ADBE', 'ORCL']],
  ['Data and security', ['SNOW', 'DDOG', 'CRWD', 'MDB']],
]
const LABELS = ['FY −5', 'FY −4', 'FY −3', 'FY −2', 'FY −1', 'Latest FY']

export default function Compare() {
  const { data, error, loading } = useData<FundFile>('fundamentals.json')
  const [sel, setSel] = useState<string[]>(['MSFT', 'GOOGL', 'AMZN'])
  const [mid, setMid] = useState('revenue-index')
  const m = METRICS.find(x => x.id === mid)!
  const narrow = useNarrow(700)
  const cos = data?.companies ?? []
  const picked = sel.map(t => cos.find(c => c.ticker === t)).filter((c): c is NonNullable<typeof c> => !!c)
  const series: CSeries[] = useMemo(() => picked.map(c => {
    const ys = alignByOrdinal(yearsOf(c), LABELS.length)
    const raw = ys.map(y => metricOf(y, m.key))
    return { id: c.ticker, name: c.ticker, full: `${c.ticker}, ${c.company}`, values: m.indexed ? indexTo100(raw) : raw, ends: ys.map(y => y?.fiscalYearEnd ?? null) }
  }), [picked.map(c => c.ticker).join(), mid, data]) // eslint-disable-line react-hooks/exhaustive-deps
  const toggle = (t: string) => setSel(s => (s.includes(t) ? s.filter(x => x !== t) : s.length < 4 ? [...s, t] : s))
  return (
    <section className="first">
      <h1>Compare companies</h1>
      <p className="lede">Compare up to four companies over their last six fiscal years, using figures from their annual SEC filings. This compares reported results, not share prices.</p>
      {!data ? <p className="mute">{loading ? 'Loading.' : `Fundamentals are not available yet (${error}). They appear after the first successful data refresh.`}</p> : (
        <>
          <div className="seg" role="group" aria-label="Presets">{PRESETS.map(([n, t]) => <button key={n} onClick={() => setSel(t.filter(x => cos.some(c => c.ticker === x)))}>{n}</button>)}</div>
          <details className="pickco" key={narrow ? 'closed' : 'open'} open={!narrow}>
            <summary>Choose companies ({sel.length} of 4: {sel.join(', ') || 'none'})</summary>
            <div className="seg" role="group" aria-label="Choose up to four companies">
              {cos.map(c => <button key={c.ticker} aria-pressed={sel.includes(c.ticker)} disabled={!sel.includes(c.ticker) && sel.length >= 4} title={c.company} onClick={() => toggle(c.ticker)}>{c.ticker}</button>)}
            </div>
            <p className="note">Select a company again to remove it.</p>
          </details>
          <div className="filters one"><label>Measure<select value={mid} onChange={e => setMid(e.target.value)}>{METRICS.map(x => <option key={x.id} value={x.id}>{x.label}</option>)}</select></label></div>
          {picked.length === 0 ? <p className="mute">Select at least one company.</p> : (
            <>
              <h2>{m.label}</h2>
              <CompareChart series={series} labels={LABELS} fmt={m.fmt} title={`${m.label} for ${picked.map(c => c.company).join(', ')}`} />
              <p className="note">{m.note} Fiscal years are lined up by order, not by calendar date, because companies end their years in different months. The actual year end is shown when you hover or focus the chart and in the table below. Source: <Link to="/methodology/sources/sec-edgar">SEC EDGAR</Link> annual filings, retrieved {ago(data.retrievedAt)}.</p>
              <h3>The figures</h3>
              <div className="tbl"><table>
                <thead><tr><th scope="col">Fiscal year</th>{picked.map(c => <th key={c.ticker} scope="col"><Link to={`/company/${c.ticker}`}>{c.ticker}</Link></th>)}</tr></thead>
                <tbody>{LABELS.map((l, i) => (
                  <tr key={l}><th scope="row">{l}</th>{series.map(s => <td key={s.id}>{s.values[i] === null ? 'n/a' : m.fmt(s.values[i] as number)}{s.ends[i] ? <span className="mute fy">({s.ends[i]})</span> : null}</td>)}</tr>
                ))}</tbody>
              </table></div>
            </>
          )}
        </>
      )}
    </section>
  )
}

export function FundMapSection() {
  const { data, error, loading } = useData<FundFile>('fundamentals.json')
  return (
    <section id="fundamentals-map">
      <h2>Fundamentals map</h2>
      <p className="lede">Where the 21 companies we cover sit on growth and profitability, from their latest annual filings. <Link to="/compare">Compare companies over time</Link></p>
      {!data ? <p className="mute">{loading ? 'Loading.' : `Not available yet (${error}).`}</p> : <FundamentalsMap companies={data.companies} />}
    </section>
  )
}
