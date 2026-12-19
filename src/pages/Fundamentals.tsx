import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ago, useData, type FundCo, type FundFile, currencyOf } from '../data'
import { CURRENCY_NAME, companyPath, show } from '../lib/statement'
import { Failed, Loading } from '../lib/page'

const val = (c: FundCo, k: string) => c.derived[k] ?? c.metrics[k] ?? null
const COLS: [string, string][] = [['revenue', 'Revenue'], ['revenueGrowth', 'Revenue growth'], ['operatingMargin', 'Operating margin'], ['netIncome', 'Net income'], ['freeCashFlow', 'Free cash flow'], ['longTermDebt', 'Long-term debt']]

export default function Fundamentals({ hl = null, onHl }: { hl?: string | null; onHl?: (t: string | null) => void }) {
  const { data, error, loading, reload } = useData<FundFile>('fundamentals.json')
  const [t, setT] = useState('')
  if (!data) return <section><h2>Company fundamentals</h2>{loading ? <Loading h={420} label="Loading fundamentals" /> : <Failed what="The fundamentals table" error={error} onRetry={reload} />}</section>
  const kind = (k: string) => data.schema.find(x => x.key === k)?.kind ?? 'usd'
  const sel = data.companies.find(c => c.ticker === t) ?? data.companies[0]
  const groups = [...new Set(data.schema.map(x => x.group))]
  const other = data.companies.filter(c => currencyOf(c) !== 'USD').map(c => c.company)
  return (
    <section>
      <h2>Company fundamentals</h2>
      <p className="lede">Annual figures from each company’s latest annual report: a 10-K under US GAAP, or a 20-F under IFRS for the Indian companies. Each company is shown in its own reporting currency{other.length ? `, so ${other.join(' and ')} ${other.length === 1 ? 'is' : 'are'} in ${[...new Set(data.companies.filter(c => currencyOf(c) !== 'USD').map(c => CURRENCY_NAME[currencyOf(c)] ?? currencyOf(c)))].join(' and ')} and not converted` : ''}. These are SEC filings, not a price feed. n/a means the filing does not report the item or it could not be calculated.</p>
      <div className="tbl" tabIndex={0} role="region" aria-label="Company fundamentals">
        <table>
          <thead><tr><th>Company</th><th>Report</th><th>Fiscal year ended</th>{COLS.map(([k, l]) => <th key={k}>{l}</th>)}<th>Annual report filed</th></tr></thead>
          <tbody>
            {data.companies.map(c => (
              <tr key={c.ticker} className={hl === c.ticker ? 'hl' : undefined} onMouseEnter={() => onHl?.(c.ticker)} onMouseLeave={() => onHl?.(null)} onFocus={() => onHl?.(c.ticker)} onBlur={() => onHl?.(null)}>
                <td><Link to={companyPath(c.ticker)}>{c.company}</Link> ({c.ticker})</td><td className="nw">{c.annualForm ?? '10-K'}, {currencyOf(c)}</td><td>{c.fiscalYearEnd}</td>
                {COLS.map(([k]) => <td key={k}>{show(val(c, k), kind(k), currencyOf(c))}</td>)}
                <td className="nw"><a href={`https://www.sec.gov/Archives/edgar/data/${c.cik}/${c.accession.replace(/-/g, '')}/${c.accession}-index.htm`}>{c.filed}</a></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="filters">
        <label>Company detail<select value={sel.ticker} onChange={e => setT(e.target.value)}>{data.companies.map(c => <option key={c.ticker} value={c.ticker}>{c.company} ({c.ticker})</option>)}</select></label>
      </div>
      {groups.map(g => (
        <div className="tbl" tabIndex={0} role="region" aria-label={`${sel.company}, ${g.toLowerCase()}`} key={g}>
          <table>
            <caption>{sel.company}, {g.toLowerCase()}, fiscal year ended {sel.fiscalYearEnd}</caption>
            <tbody>{data.schema.filter(x => x.group === g).map(x => <tr key={x.key}><th>{x.label}</th><td>{show(val(sel, x.key), x.kind, currencyOf(sel))}</td><td className="mute">{x.formula ?? `XBRL ${sel.concepts[x.key] ?? 'not reported'}`}</td></tr>)}</tbody>
          </table>
        </div>
      ))}
      <p className="src">
        Source: <Link to="/methodology/sources/sec-edgar">SEC EDGAR XBRL company facts</Link>, retrieved {ago(data.retrievedAt)}. Formulas and period rules are on <Link to="/methodology/fundamentals/defs">the methodology page</Link>. Annual only, with no quarterly or trailing-twelve-month values.
        {data.unmapped.length ? ` No annual revenue found for ${data.unmapped.join(', ')}.` : ''}
      </p>
    </section>
  )
}
