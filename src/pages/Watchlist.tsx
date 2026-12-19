import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useData, type CompaniesFile, type FilingsFile, type FundCo, type Filing, type FundFile } from '../data'
import { companyPath, seriesOf, shortMoney, show, yearsOf } from '../lib/statement'
import { currencyOf } from '../data'
import { newestFiling } from '../lib/glance'
import { evKey } from '../lib/vizcharts'
import { CopyLink, Failed, Loading, usePageTitle } from '../lib/page'
import { useQueryParam, useSetParams } from '../lib/urlstate'
import { PinButton } from '../lib/pin'
import { norm } from '../lib/search'
import { parseShared, sameList, sharePath, useWatchlist } from '../lib/watchlist'

const day = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })

// Annual revenue as small bars, oldest to newest, scaled to the company's own largest year. A missing year is a gap.
export function RevenueStrip({ c, big = false }: { c: FundCo; big?: boolean }) {
  const pts = seriesOf(yearsOf(c), 'revenue', 'metrics')
  const max = Math.max(0, ...pts.map(p => p.v ?? 0))
  if (!pts.length || !(max > 0)) return <span className="mute">No revenue history</span>
  const w = 14, gap = 4, H = 34
  const label = `${c.company} annual revenue, oldest to newest: ${pts.map(p => `fiscal year ended ${p.x} ${p.v === null ? 'not reported' : shortMoney(p.v, currencyOf(c))}`).join('; ')}.`
  return (
    <svg className={big ? 'revstrip big' : 'revstrip'} viewBox={`0 0 ${pts.length * (w + gap) - gap} ${H}`} role="img" aria-label={label} preserveAspectRatio="xMinYMax meet">
      {pts.map((p, i) => {
        const h = p.v === null || p.v <= 0 ? 0 : Math.max(2, (p.v / max) * H)
        return h ? <rect key={p.x} x={i * (w + gap)} y={H - h} width={w} height={h} className={i === pts.length - 1 ? 'last' : undefined} /> : <rect key={p.x} x={i * (w + gap)} y={H - 1} width={w} height={1} className="gap" />
      })}
    </svg>
  )
}

export interface WatchData { fund?: FundFile; filings?: FilingsFile; profiles?: CompaniesFile }

// One line per pinned company: what it reported in its latest annual report and what it filed last. No prices.
export function WatchRows({ tickers, data, limit }: { tickers: string[]; data: WatchData; limit?: number }) {
  const shown = limit ? tickers.slice(0, limit) : tickers
  return (
    <ol className="watch" aria-label="My companies">
      {shown.map(t => {
        const c = data.fund?.companies.find(x => x.ticker === t)
        const p = data.profiles?.companies.find(x => x.ticker === t)
        const name = c?.company ?? p?.company ?? t
        if (!c && !p) {
          return (
            <li key={t} className="w-row w-gone">
              <span className="w-name"><b>{t}</b><span className="mute">This company is no longer covered here, so there is nothing to show.</span></span>
              <PinButton ticker={t} name={t} compact />
            </li>
          )
        }
        const last: Filing | null = newestFiling((data.filings?.events ?? []).filter(e => e.ticker === t))
        const g = c?.derived.revenueGrowth ?? null, m = c?.derived.operatingMargin ?? null
        return (
          <li key={t} className="w-row">
            <span className="w-name"><Link to={companyPath(t)}>{name}</Link> <span className="tk">{t}</span></span>
            <span className="w-strip">{c ? <RevenueStrip c={c} /> : <span className="mute">No annual figures</span>}</span>
            <span className="w-fig"><span className="w-l">Revenue{c ? `, FY ended ${c.fiscalYearEnd}` : ''}</span><b>{c?.metrics.revenue != null ? shortMoney(c.metrics.revenue, currencyOf(c)) : 'n/a'}</b><span className={g === null ? 'mute' : g > 0 ? 'up' : g < 0 ? 'dn' : 'mute'}>{g === null ? 'growth n/a' : `${show(g, 'pct')} on the prior year`}</span></span>
            <span className="w-fig"><span className="w-l">Operating margin</span><b>{show(m, 'pct')}</b></span>
            <span className="w-fig w-file"><span className="w-l">Latest filing</span>{last ? <Link to={`/narrative?f=${encodeURIComponent(evKey(last))}`}>Form {last.form}, {day(last.filed)}</Link> : <span className="mute">None in the last 120 days</span>}</span>
            <PinButton ticker={t} name={name} compact />
          </li>
        )
      })}
    </ol>
  )
}

export function useWatchData() {
  const fund = useData<FundFile>('fundamentals.json'), filings = useData<FilingsFile>('filings.json'), profiles = useData<CompaniesFile>('companies.json')
  const data: WatchData = { fund: fund.data, filings: filings.data, profiles: profiles.data }
  const covered = [...new Set([...(fund.data?.companies.map(c => c.ticker) ?? []), ...(profiles.data?.companies.map(c => c.ticker) ?? [])])]
  return { data, covered, loading: (fund.loading && !fund.data) || (profiles.loading && !profiles.data), error: fund.error ?? profiles.error, reload: () => { fund.reload(); filings.reload(); profiles.reload() } }
}

// "21 US and 2 Indian companies", from the company profiles, so the wording follows the data.
function coverage(data: WatchData) {
  const by = new Map<string, number>()
  for (const p of data.profiles?.companies ?? []) by.set(p.country ?? 'other', (by.get(p.country ?? 'other') ?? 0) + 1)
  const words = [...by].map(([c, n]) => `${n} ${c === 'United States' ? 'US' : c === 'India' ? 'Indian' : 'other'}`)
  return words.length ? `Research pages cover ${words.join(' and ')} companies for now.` : ''
}

const absolute = (path: string) => `${window.location.origin}${window.location.pathname}#${path}`

export default function Watchlist() {
  usePageTitle('My companies')
  const { list, replace, add, persistent } = useWatchlist()
  const { data, covered, loading, error, reload } = useWatchData()
  const [w] = useQueryParam('w')
  const setParams = useSetParams()
  const [q, setQ] = useState('')
  const [confirm, setConfirm] = useState(false)
  const shared = covered.length ? parseShared(w, covered) : []
  const ignored = parseShared(w).filter(t => covered.length && !covered.includes(t))
  const dismiss = () => setParams({ w: null })
  const fresh = shared.filter(t => !list.includes(t))
  const names = (ts: string[]) => ts.map(t => data.fund?.companies.find(c => c.ticker === t)?.company ?? data.profiles?.companies.find(c => c.ticker === t)?.company ?? t).join(', ')
  const all = (data.profiles?.companies ?? data.fund?.companies ?? []).map(c => ({ ticker: c.ticker, company: c.company })).sort((a, b) => a.company.localeCompare(b.company))
  const found = q ? all.filter(c => norm(`${c.company} ${c.ticker}`).includes(norm(q))) : all
  const cmp = list.filter(t => data.fund?.companies.some(c => c.ticker === t)).slice(0, 4)
  return (
    <section className="first">
      <h1>My companies</h1>
      <p className="lede">The companies you pin, with their latest annual figures and filings. The list is kept in this browser only. There is no account and nothing is sent anywhere.</p>

      {w && covered.length > 0 && (
        <div className="evcard shared" role="region" aria-label="Shared list">
          {shared.length ? (
            <>
              <p><b>This link shares {shared.length} {shared.length === 1 ? 'company' : 'companies'}:</b> {names(shared)}.</p>
              {sameList(shared, list) || !fresh.length ? <p>All of them are already in My companies.</p> : null}
              <div className="toolbar">
                {!list.length ? <button className="tool" onClick={() => { replace(shared); dismiss() }}>Use this list</button> : fresh.length > 0 && (
                  <>
                    <button className="tool" onClick={() => { add(shared); dismiss() }}>Add {fresh.length} to my list</button>
                    <button className="tool" onClick={() => { replace(shared); dismiss() }}>Replace my list</button>
                  </>
                )}
                <button className="tool" onClick={dismiss}>Dismiss</button>
              </div>
            </>
          ) : <p>This link does not name any company covered here. <button className="tool" onClick={dismiss}>Dismiss</button></p>}
          {ignored.length > 0 && <p className="note">Not covered by this site, so left out: {ignored.join(', ')}.</p>}
        </div>
      )}

      {!persistent && <p className="note" role="alert">This browser is not letting the site save data, so the list lasts only until this tab is closed.</p>}

      {loading ? <Loading h={260} label="Loading My companies" /> : !covered.length ? <Failed what="Company data" error={error} onRetry={reload} /> : list.length ? (
        <>
          <div className="toolbar">
            <span className="note" role="status">{list.length} pinned. Figures are from each company’s latest annual report (10-K or 20-F); no prices, because this site calculates nothing from prices.</span>
            {cmp.length > 0 && <Link className="tool" to={`/compare?c=${cmp.join(',')}`}>{cmp.length === 1 ? 'Open in Compare' : `Compare ${list.length > 4 ? 'the first four' : 'them'}`}</Link>}
            <Link className="tool" to="/narrative?co=mine">Their filings in the Narrative</Link>
            <CopyLink label="Copy a link to share this list" url={absolute(sharePath(list))} />
            {!confirm ? <button className="tool" onClick={() => setConfirm(true)}>Clear all</button> : (
              <span className="confirm" role="group" aria-label="Confirm clearing">Remove all {list.length}? <button className="tool" onClick={() => { replace([]); setConfirm(false) }}>Yes, clear</button> <button className="tool" onClick={() => setConfirm(false)}>Cancel</button></span>
            )}
          </div>
          <WatchRows tickers={list} data={data} />
        </>
      ) : (
        <div className="w-empty">
          <p><b>No companies pinned yet.</b></p>
          <p>Pin a company with the ☆ button in the list below, on any company research page, or in the <Link to="/companies">company directory</Link>. Pinned companies appear here and on the Pulse page, and can be used as a filter in the Narrative and as a set in Compare.</p>
        </div>
      )}

      {covered.length > 0 && (
        <section aria-labelledby="w-add">
          <h2 id="w-add">Add companies</h2>
          <div className="filters"><label>Find a company<input type="search" value={q} placeholder="Name or ticker" onChange={e => setQ(e.target.value)} /></label></div>
          <p className="note" role="status">{found.length} of {all.length} covered companies{q ? ` match “${q}”` : ''}. {coverage(data)}</p>
          <ul className="addlist">
            {found.map(c => <li key={c.ticker}><Link to={companyPath(c.ticker)}>{c.company}</Link> <span className="tk">{c.ticker}</span><PinButton ticker={c.ticker} name={c.company} /></li>)}
          </ul>
          <p className="note">Watchlist prices and daily movement are not shown: this site holds no prices to calculate them from. Each company page has a delayed TradingView price chart. <Link to="/methodology/limitations/watchlist">About My companies</Link></p>
        </section>
      )}
    </section>
  )
}
