import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { ago, useData, type CompaniesFile, type FundFile, currencyOf } from '../data'
import { ComparePrices } from './MarketsTV'
import { alignByOrdinal, indexTo100, metricOf } from '../lib/viz'
import { CompareChart, FundamentalsMap, useNarrow, type CSeries } from '../lib/vizcharts'
import { show, yearsOf, CURRENCY_NAME } from '../lib/statement'
import { downloadText, toCsv } from '../lib/csv'
import { CopyLink, Failed, Loading, usePageTitle } from '../lib/page'
import { parseList, useQueryParam } from '../lib/urlstate'
import { useWatchlist } from '../lib/watchlist'

const usd = (v: number) => show(v, 'usd'), pct = (v: number) => show(v, 'pct')
const METRICS: { id: string; key: string; label: string; unit: string; fmt: (v: number) => string; indexed?: boolean; note: string }[] = [
  { id: 'revenue-index', unit: 'index, first year shown = 100', key: 'revenue', label: 'Revenue, indexed to 100', fmt: v => v.toFixed(0), indexed: true, note: 'Each company’s earliest year shown is set to 100, so growth can be compared across companies of very different size.' },
  { id: 'revenue', unit: 'USD', key: 'revenue', label: 'Revenue', fmt: usd, note: 'Total revenue as reported in each annual filing.' },
  { id: 'netIncome', unit: 'USD', key: 'netIncome', label: 'Net income', fmt: usd, note: 'Net income as reported. A negative figure is a net loss.' },
  { id: 'freeCashFlow', unit: 'USD', key: 'freeCashFlow', label: 'Free cash flow', fmt: usd, note: 'Operating cash flow minus capital expenditure, calculated here. Companies define it in different ways.' },
  { id: 'revenueGrowth', unit: 'fraction, 0.25 = 25%', key: 'revenueGrowth', label: 'Revenue growth', fmt: pct, note: 'Change in revenue from the previous fiscal year.' },
  { id: 'grossMargin', unit: 'fraction, 0.25 = 25%', key: 'grossMargin', label: 'Gross margin', fmt: pct, note: 'Gross profit divided by revenue. Some companies do not report gross profit, and those show a gap.' },
  { id: 'operatingMargin', unit: 'fraction, 0.25 = 25%', key: 'operatingMargin', label: 'Operating margin', fmt: pct, note: 'Operating income divided by revenue.' },
  { id: 'netMargin', unit: 'fraction, 0.25 = 25%', key: 'netMargin', label: 'Net profit margin', fmt: pct, note: 'Net income divided by revenue.' },
  { id: 'fcfMargin', unit: 'fraction, 0.25 = 25%', key: 'fcfMargin', label: 'Free cash flow margin', fmt: pct, note: 'Free cash flow divided by revenue.' },
  { id: 'operatingCashFlow', unit: 'USD', key: 'operatingCashFlow', label: 'Operating cash flow', fmt: usd, note: 'Net cash from operating activities as reported in the cash flow statement.' },
  { id: 'capex', unit: 'USD', key: 'capex', label: 'Capital expenditure', fmt: usd, note: 'Cash paid for property, plant and equipment as reported in the cash flow statement, shown as a positive amount.' },
  { id: 'roe', unit: 'fraction, 0.25 = 25%', key: 'roe', label: 'Return on equity', fmt: pct, note: 'Net income divided by equity at the fiscal year end, only when equity is positive.' },
  { id: 'roa', unit: 'fraction, 0.25 = 25%', key: 'roa', label: 'Return on assets', fmt: pct, note: 'Net income divided by total assets at the fiscal year end.' },
  { id: 'debtToEquity', unit: 'ratio, 0.50 = 0.5 times', key: 'debtToEquity', label: 'Debt-to-equity', fmt: v => `${v.toFixed(2)}×`, note: 'Long-term debt (noncurrent) divided by equity at the fiscal year end, only when equity is positive. Companies whose filings do not tag noncurrent long-term debt show a gap.' },
]
// The measure list is grouped so that the selector reads as income, cash and balance sheet rather than one long list.
const GROUPS: [string, string[]][] = [
  ['Growth and size', ['revenue-index', 'revenue', 'revenueGrowth', 'netIncome']],
  ['Margins', ['grossMargin', 'operatingMargin', 'netMargin', 'fcfMargin']],
  ['Cash flow', ['operatingCashFlow', 'capex', 'freeCashFlow']],
  ['Balance sheet', ['roe', 'roa', 'debtToEquity']],
]
const PRESETS: [string, string[]][] = [
  ['Cloud platforms', ['MSFT', 'AMZN', 'GOOGL', 'ORCL']],
  ['AI chips', ['NVDA', 'AMD', 'INTC', 'AVGO']],
  ['Enterprise software', ['CRM', 'NOW', 'ADBE', 'ORCL']],
  ['Data and security', ['SNOW', 'DDOG', 'CRWD', 'MDB']],
  ['Indian companies on the SEC', ['INFY', 'WIT', 'SIFY']],
]
const LABELS = ['FY −5', 'FY −4', 'FY −3', 'FY −2', 'FY −1', 'Latest FY']

export default function Compare() {
  usePageTitle('Compare companies')
  const { data, error, loading, reload } = useData<FundFile>('fundamentals.json')
  const prof = useData<CompaniesFile>('companies.json').data
  // The companies and the measure live in the address, so a comparison can be shared or reopened.
  const [cRaw, setC] = useQueryParam('c', 'MSFT,GOOGL,AMZN')
  const [midRaw, setMid] = useQueryParam('m', 'revenue-index')
  const mid = METRICS.some(x => x.id === midRaw) ? midRaw : 'revenue-index'
  const m = METRICS.find(x => x.id === mid)!
  const narrow = useNarrow(700)
  const cos = data?.companies ?? []
  const sel = parseList(cRaw, cos.length ? cos.map(c => c.ticker) : undefined, 4)
  const setSel = (l: string[]) => setC(l.length ? l.join(',') : 'none')
  const picked = sel.map(t => cos.find(c => c.ticker === t)).filter((c): c is NonNullable<typeof c> => !!c)
  const series: CSeries[] = useMemo(() => picked.map(c => {
    const ys = alignByOrdinal(yearsOf(c), LABELS.length)
    const raw = ys.map(y => metricOf(y, m.key))
    return { id: c.ticker, name: c.ticker, full: `${c.ticker}, ${c.company}`, values: m.indexed ? indexTo100(raw) : raw, ends: ys.map(y => y?.fiscalYearEnd ?? null) }
  }), [picked.map(c => c.ticker).join(), mid, data]) // eslint-disable-line react-hooks/exhaustive-deps
  // Amounts in different currencies never share an axis. A money measure draws the companies that report in the first selected
  // company's currency and names the rest; ratios and indexed series are unit-free, so they include everyone.
  const isMoney = m.unit === 'USD' && !m.indexed
  const chartCur = currencyOf(picked[0])
  const curOf = (t: string) => currencyOf(picked.find(c => c.ticker === t))
  const drawn = isMoney ? series.filter(s => curOf(s.id) === chartCur) : series
  const apart = isMoney ? picked.filter(c => currencyOf(c) !== chartCur) : []
  const fmtFor = (t: string) => (v: number) => (isMoney ? show(v, 'usd', curOf(t)) : m.fmt(v))
  const exportCsv = () => downloadText(`compare-${m.id}-${sel.join('-')}.csv`, toCsv([
    ['Fiscal year (aligned by order, not by date)', ...series.flatMap(s => [`${s.id} ${m.label} (${isMoney ? curOf(s.id) : m.unit})`, `${s.id} fiscal year end`])],
    ...LABELS.map((l, i) => [l, ...series.flatMap(s => [s.values[i], s.ends[i]])]),
  ]))
  const mine = useWatchlist().list.filter(t => cos.some(c => c.ticker === t))
  const toggle = (t: string) => setSel(sel.includes(t) ? sel.filter(x => x !== t) : sel.length < 4 ? [...sel, t] : sel)
  return (
    <section className="first">
      <h1>Compare companies</h1>
      <p className="lede">Compare up to four companies over their last six fiscal years, using figures from their annual SEC filings. This compares reported results, not share prices.</p>
      {!data ? (loading ? <Loading h={420} label="Loading fundamentals" /> : <Failed what="The fundamentals" error={error} onRetry={reload} />) : (
        <>
          <div className="seg" role="group" aria-label="Presets">
            {mine.length > 0 && <button className="mine" onClick={() => setSel(mine.slice(0, 4))}><span aria-hidden="true">★ </span>My companies</button>}
            {PRESETS.map(([n, t]) => <button key={n} onClick={() => setSel(t.filter(x => cos.some(c => c.ticker === x)))}>{n}</button>)}
          </div>
          {mine.length > 4 && <p className="note">The My companies preset uses the first four of your {mine.length} pinned companies.</p>}
          {!mine.length && <p className="note">Pin companies to add a My companies preset here. <Link to="/watchlist">My companies</Link></p>}
          <details className="pickco" key={narrow ? 'closed' : 'open'} open={!narrow}>
            <summary>Choose companies ({sel.length} of 4: {sel.join(', ') || 'none'})</summary>
            <div className="seg" role="group" aria-label="Choose up to four companies">
              {cos.map(c => <button key={c.ticker} aria-pressed={sel.includes(c.ticker)} disabled={!sel.includes(c.ticker) && sel.length >= 4} title={c.company} onClick={() => toggle(c.ticker)}>{c.ticker}</button>)}
            </div>
            <p className="note">Select a company again to remove it.</p>
          </details>
          <div className="filters one"><label>Measure<select value={mid} onChange={e => setMid(e.target.value)}>{GROUPS.map(([g, ids]) => <optgroup key={g} label={g}>{ids.map(id => METRICS.find(x => x.id === id)!).map(x => <option key={x.id} value={x.id}>{x.label}</option>)}</optgroup>)}</select></label></div>
          {picked.length === 0 ? <p className="mute">Select at least one company.</p> : (
            <>
              <h2>{m.label}</h2>
              <CompareChart series={drawn} labels={LABELS} fmt={isMoney ? (v: number) => show(v, 'usd', chartCur) : m.fmt} title={`${m.label}${isMoney ? ` in ${CURRENCY_NAME[chartCur] ?? chartCur}` : ''} for ${picked.filter(c => drawn.some(s => s.id === c.ticker)).map(c => c.company).join(', ')}`} />
              {apart.length > 0 && <p className="note" role="note">{apart.map(c => c.company).join(' and ')} {apart.length === 1 ? 'reports' : 'report'} in {[...new Set(apart.map(c => CURRENCY_NAME[currencyOf(c)] ?? currencyOf(c)))].join(' and ')}, so {apart.length === 1 ? 'it is' : 'they are'} not drawn on this {CURRENCY_NAME[chartCur] ?? chartCur} chart; {apart.length === 1 ? 'its' : 'their'} figures are in the table in {apart.length === 1 ? 'its' : 'their'} own currency. Revenue indexed to 100, growth and margins compare across currencies.</p>}
              <p className="note">{m.note} Fiscal years are lined up by order, not by calendar date, because companies end their years in different months. The actual year end is shown when you hover or focus the chart and in the table below. Source: <Link to="/methodology/sources/sec-edgar">SEC EDGAR</Link> annual filings, retrieved {ago(data.retrievedAt)}.</p>
              <div className="toolbar"><button className="tool" onClick={exportCsv}>Download CSV</button><CopyLink /></div>
              <h3>The figures</h3>
              <div className="tbl" tabIndex={0} role="region" aria-label="Comparison figures"><table>
                <thead><tr><th scope="col">Fiscal year</th>{picked.map(c => <th key={c.ticker} scope="col"><Link to={`/company/${c.ticker}`}>{c.ticker}</Link></th>)}</tr></thead>
                <tbody>{LABELS.map((l, i) => (
                  <tr key={l}><th scope="row">{l}</th>{series.map(s => <td key={s.id}>{s.values[i] === null ? 'n/a' : fmtFor(s.id)(s.values[i] as number)}{s.ends[i] ? <span className="mute fy">({s.ends[i]})</span> : null}</td>)}</tr>
                ))}</tbody>
              </table></div>
            </>
          )}
          <h2>Share-price performance</h2>
          <p className="note">Delayed prices for the same companies from a TradingView widget, one tab each. They are TradingView’s figures, drawn in their widget, so they cannot be lined up with the annual results above or used in any calculation here.</p>
          <ComparePrices items={sel.map(t => ({ ticker: t, name: cos.find(c => c.ticker === t)?.company ?? t, exchanges: prof?.companies.find(p => p.ticker === t)?.exchanges }))} />
        </>
      )}
    </section>
  )
}

export function FundMapSection({ highlight, onHighlight }: { highlight?: string | null; onHighlight?: (t: string | null) => void }) {
  const { data, error, loading, reload } = useData<FundFile>('fundamentals.json')
  return (
    <section id="fundamentals-map">
      <h2>Fundamentals map</h2>
      <p className="lede">Where the {data?.companies.length ?? ''} companies we cover sit on growth and profitability, from their latest annual filings. <Link to="/compare">Compare companies over time</Link></p>
      {!data ? (loading ? <Loading h={400} label="Loading fundamentals map" /> : <Failed what="The fundamentals map" error={error} onRetry={reload} />) : <FundamentalsMap companies={data.companies} highlight={highlight} onHighlight={onHighlight} />}
    </section>
  )
}
