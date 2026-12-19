import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useData, type CompaniesFile, type FundFile, type Profile, currencyOf } from '../data'
import { ENTITIES, LAYERS } from '../data/technology-ecosystem'
import { companyPath, filterCompanies, show, CURRENCY_NAME } from '../lib/statement'
import { SORT_KEYS, barPct, isNumericKey, nextDir, sortRows, type Row, type SortKey } from '../lib/directory'
import { downloadText, toCsv } from '../lib/csv'
import { CopyLink, Failed, Loading, usePageTitle } from '../lib/page'
import { useQueryParam, useSetParams, useTextParam } from '../lib/urlstate'
import { useWatchlist } from '../lib/watchlist'
import { PinButton } from '../lib/pin'

const COLS: [SortKey, string][] = [['company', 'Company'], ['ticker', 'Ticker'], ['layer', 'Technology layer'], ['fy', 'Latest fiscal year'], ['revenue', 'Revenue'], ['growth', 'Revenue growth'], ['margin', 'Operating margin']]
const layerOf = (ticker: string) => { const e = ENTITIES.find(x => x.research === ticker); return e ? (LAYERS.find(l => l.n === e.memberships[0].layer)?.name ?? '') : '' }

export default function Companies() {
  usePageTitle('Companies')
  const prof = useData<CompaniesFile>('companies.json')
  const fund = useData<FundFile>('fundamentals.json')
  const [q, setQ] = useTextParam('q')
  const setParams = useSetParams()
  const [country, setCountry] = useQueryParam('country', 'All')
  const [industry, setIndustry] = useQueryParam('industry', 'All')
  const [layer, setLayer] = useQueryParam('layer', 'All')
  const [sortQ] = useQueryParam('sort', 'company')
  const [dirQ] = useQueryParam('dir', 'asc')
  const [picked, setPicked] = useState<string[]>([])
  const [mineQ, setMine] = useQueryParam('mine')
  const { list: mine } = useWatchlist()
  const mineOn = mineQ === '1'
  const sort: SortKey = (SORT_KEYS as string[]).includes(sortQ) ? (sortQ as SortKey) : 'company'
  const dir = dirQ === 'desc' ? 'desc' : 'asc'
  // Before the first profile refresh, the directory falls back to the fundamentals list.
  const list: Profile[] = prof.data?.companies ?? fund.data?.companies.map(c => ({ ticker: c.ticker, company: c.company, cik: c.cik, name: c.company, exchanges: [], industry: null, sic: null, website: null, fiscalYearEnd: null, country: null, state: null })) ?? []
  const opts = (k: 'country' | 'industry') => [...new Set(list.map(c => c[k]).filter((x): x is string => !!x))].sort()
  const all: Row[] = list.map(c => {
    const f = fund.data?.companies.find(x => x.ticker === c.ticker)
    return { ticker: c.ticker, company: c.company, industry: c.industry ?? '', layer: layerOf(c.ticker), fy: f?.fiscalYearEnd ?? null, revenue: f?.metrics.revenue ?? null, currency: currencyOf(f), growth: f?.derived.revenueGrowth ?? null, margin: f?.derived.operatingMargin ?? null }
  })
  const keep = new Set(filterCompanies(list, q, country, industry).map(c => c.ticker))
  const rows = sortRows(all.filter(r => keep.has(r.ticker) && (layer === 'All' || r.layer === layer) && (!mineOn || mine.includes(r.ticker))), sort, dir)
  const maxRev = Math.max(0, ...all.filter(r => (r.currency ?? 'USD') === 'USD').map(r => r.revenue ?? 0))
  const otherCur = all.filter(r => r.revenue !== null && (r.currency ?? 'USD') !== 'USD'), maxMar = Math.max(0, ...all.map(r => Math.abs(r.margin ?? 0)))
  const layers = [...new Set(all.map(r => r.layer).filter(Boolean))].sort()
  const filtered = !!(q || country !== 'All' || industry !== 'All' || layer !== 'All' || mineOn)
  const clear = () => { setQ(''); setParams({ q: null, country: null, industry: null, layer: null, mine: null }) }
  const toggle = (t: string) => setPicked(p => (p.includes(t) ? p.filter(x => x !== t) : p.length < 4 ? [...p, t] : p))
  const exportCsv = () => downloadText(`companies-${new Date().toISOString().slice(0, 10)}.csv`, toCsv([
    ['Company', 'Ticker', 'Industry (SEC SIC)', 'Technology layer', 'Latest fiscal year end', 'Revenue (USD)', 'Revenue growth', 'Operating margin'],
    ...rows.map(r => [r.company, r.ticker, r.industry, r.layer, r.fy, r.revenue, r.growth, r.margin]),
  ]))
  const sel = (label: string, value: string, set: (v: string) => void, options: string[]) => (
    <label>{label}<select value={value} onChange={e => set(e.target.value)}><option>All</option>{options.map(o => <option key={o}>{o}</option>)}</select></label>
  )
  const waiting = !list.length && (prof.loading || fund.loading)
  return (
    <section className="first">
      <nav aria-label="Breadcrumb" className="crumbs"><Link to="/technology">Technology and AI</Link> / Companies</nav>
      <h1>Companies</h1>
      <p className="lede">Research pages built from SEC filings: annual statements, history, and corporate disclosures. Each company page also shows a delayed share-price chart from TradingView, kept apart from the filing data.</p>
      {waiting ? <Loading h={420} label="Loading companies" /> : !list.length ? <Failed what="The company directory" error={prof.error ?? fund.error} onRetry={() => { prof.reload(); fund.reload() }} /> : (
        <>
          <div className="filters">
            <label>Search<input type="search" value={q} placeholder="Name or ticker" onChange={e => setQ(e.target.value)} /></label>
            {sel('Technology layer', layer, setLayer, layers)}
            {sel('Country', country, setCountry, opts('country'))}
            {sel('Industry', industry, setIndustry, opts('industry'))}
            <div className="fbtn"><span aria-hidden="true">&nbsp;</span><button aria-pressed={mineOn} onClick={() => setMine(mineOn ? '' : '1')}><span aria-hidden="true">★ </span>My companies only{mine.length ? ` (${mine.length})` : ''}</button></div>
          </div>
          <div className="toolbar">
            <span className="note" role="status">{rows.length} of {list.length} companies, sorted by {COLS.find(c => c[0] === sort)?.[1].toLowerCase()} {dir === 'asc' ? (isNumericKey(sort) ? 'smallest first' : 'A to Z') : (isNumericKey(sort) ? 'largest first' : 'Z to A')}.</span>
            {filtered && <button className="tool" onClick={clear}>Clear filters</button>}
            <button className="tool" onClick={exportCsv}>Download CSV</button>
            <CopyLink />
          </div>
          <div className="tbl" tabIndex={0} role="region" aria-label="Companies">
            <table className="dir">
              <caption className="sr-only">Companies. Each column heading is a button that sorts the table.</caption>
              <thead>
                <tr>
                  <th scope="col"><span className="sr-only">Pinned to My companies</span></th>
                  <th scope="col"><span className="sr-only">Compare</span></th>
                  {COLS.map(([k, label]) => (
                    <th key={k} scope="col" aria-sort={sort === k ? (dir === 'asc' ? 'ascending' : 'descending') : 'none'} className={isNumericKey(k) ? 'dnum' : undefined}>
                      <button className="sortbtn" onClick={() => { const d = nextDir(sort, dir, k); setParams({ sort: k === 'company' ? null : k, dir: d === 'asc' ? null : d }) }}>{label}<span aria-hidden="true" className="arrow">{sort === k ? (dir === 'asc' ? '▲' : '▼') : '↕'}</span></button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map(r => (
                  <tr key={r.ticker} className={picked.includes(r.ticker) ? 'pick' : undefined}>
                    <td className="pincell"><PinButton ticker={r.ticker} name={r.company} compact /></td>
                    <td><label className="cb"><input type="checkbox" aria-label={`Compare ${r.company}`} checked={picked.includes(r.ticker)} disabled={!picked.includes(r.ticker) && picked.length >= 4} onChange={() => toggle(r.ticker)} /></label></td>
                    <th scope="row"><Link to={companyPath(r.ticker)}>{r.company}</Link></th>
                    <td>{r.ticker}</td>
                    <td>{r.layer || <span className="mute">Not placed</span>}</td>
                    <td className="nw">{r.fy ?? 'n/a'}</td>
                    <td className="dnum"><span className="dval">{show(r.revenue, 'usd', r.currency)}</span><span className="dbar" aria-hidden="true">{(r.currency ?? 'USD') === 'USD' && <i style={{ width: `${barPct(r.revenue, maxRev)}%` }} />}</span></td>
                    <td className="dnum"><span className={r.growth === null ? 'mute' : r.growth >= 0 ? 'up' : 'dn'}>{show(r.growth, 'pct')}</span></td>
                    <td className="dnum"><span className="dval">{show(r.margin, 'pct')}</span><span className="dbar dv" aria-hidden="true">{r.margin !== null && <i className={r.margin < 0 ? 'dn' : 'up'} style={{ width: `${barPct(r.margin, maxMar) / 2}%` }} />}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {otherCur.length > 0 && <p className="note">{otherCur.map(r => r.company).join(' and ')} {otherCur.length === 1 ? 'reports' : 'report'} in {[...new Set(otherCur.map(r => CURRENCY_NAME[r.currency ?? ''] ?? r.currency))].join(' and ')}. Revenue is shown in the reporting currency, without a bar, and sorts after the US dollar figures: amounts in different currencies are not compared. Growth and margin are ratios and compare directly.</p>}
          {!rows.length && (mineOn && !mine.length ? <p>No companies are pinned yet. Use ☆ in the first column to pin one. <button className="tool" onClick={() => setMine('')}>Show all companies</button></p> : <p>No company matches. <button className="tool" onClick={clear}>Clear filters</button></p>)}
          <p className="note">Revenue is from the latest annual report (10-K, or 20-F for the Indian companies). Bars are drawn to scale against the {all.filter(r => (r.currency ?? 'USD') === 'USD').length} companies reporting in US dollars, and a company with no figure shows n/a and no bar. Technology layer is the company’s primary layer in the <Link to="/technology-ecosystem">ecosystem registry</Link>.</p>
          {picked.length > 0 && (
            <div className="cmpbar" role="region" aria-label="Comparison selection">
              <span><b>{picked.length}</b> selected: {picked.join(', ')}</span>
              <Link className="go" to={`/compare?c=${picked.join(',')}`}>Compare {picked.length === 1 ? 'in detail' : `these ${picked.length}`}</Link>
              <button className="tool" onClick={() => setPicked([])}>Clear</button>
            </div>
          )}
        </>
      )}
    </section>
  )
}
