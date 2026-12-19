import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BASKETS, MARKETS, PERIODS, SECTORS, brand } from '../config'
import { basket, demoSeries, localTime, ret, session } from '../engine'
import { Chg, SourceLine, Tag } from '../ui'
import { ago, useData, useStatus, type CompaniesFile, type FilingsFile, type FundFile, type FxFile } from '../data'
import { retDate as monthRet } from '../engine'
import { filingsWindow, newestFiling, pulseSummary } from '../lib/glance'
import { Activity, Changes, Fx, FxMajor } from './Live'
import Glance from './Glance'
import { usePageTitle } from '../lib/page'
import { useWatchlist } from '../lib/watchlist'
import { WatchRows, useWatchData } from './Watchlist'

type MK = 'india' | 'us'
const KEYS: MK[] = ['india', 'us']

function useNow() {
  const [n, set] = useState(new Date())
  useEffect(() => { const t = setInterval(() => set(new Date()), 30000); return () => clearInterval(t) }, [])
  return n
}

export default function Pulse() {
  usePageTitle('Pulse')
  const now = useNow()
  const st = useStatus()
  return (
    <>
      <div className="hero">
        <div>
          <p className="mute">{now.toLocaleDateString(undefined, { dateStyle: 'full' })}</p>
          <h1>{brand.tagline}</h1>
          <Summary />
        </div>
        <div className="sessions">
          {KEYS.map(k => <p key={k}><b>{MARKETS[k].name}</b>, {localTime(MARKETS[k].tz, now)}<br /><span className="mute">{session(MARKETS[k], now)}</span></p>)}
          <p className="mute">Last data refresh: {st ? ago(st.generatedAt) : 'not available yet'}. Data is delayed or end-of-day, never real-time.</p>
        </div>
      </div>

      <Glance />
      <MyCompanies />

      <Fx />
      <FxMajor />
      <section>
        <h2>What Changed?</h2>
        <Activity />
        <Changes />
      </section>
      {!DEMO && (
        <section>
          <h2>Markets</h2>
          <p className="lede">Index, sector and price panels are not shown because no licensed price source is connected yet. <Link to="/methodology/limitations/no-live-data">Why</Link> <Link to="/methodology/coverage/india">Indian market coverage</Link></p>
        </section>
      )}
      {DEMO && <PulseDemo />}

      <section>
        <h2>Sources and method</h2>
        <p>USD/INR comes from <Link to="/methodology/sources/frankfurter">Frankfurter</Link> and filings from <Link to="/methodology/sources/sec-edgar">SEC EDGAR</Link>, refreshed on a schedule by GitHub Actions. {DEMO ? 'Synthetic DEMO figures are switched on in this build.' : 'No price panels are shown because no licensed price source is connected.'} <Link to="/methodology">Open Methodology and Data Sources</Link> for the registry, the freshness ledger and known limitations.</p>
      </section>
    </>
  )
}

// The visitor's pinned companies, newest annual figures and latest filing. Hidden behind one line until something is pinned.
const PULSE_ROWS = 6
function Summary() {
  const fx = useData<FxFile>('fx.json').data, fil = useData<FilingsFile>('filings.json').data, fu = useData<FundFile>('fundamentals.json').data, pr = useData<CompaniesFile>('companies.json').data
  const events = fil?.events ?? []
  const to = fil ? [fil.retrievedAt.slice(0, 10), ...events.map(e => e.filed)].sort().pop() as string : ''
  const lines = pulseSummary({
    fx: fx && fx.values.length ? { value: fx.values[fx.values.length - 1], asOf: fx.asOf, monthChange: monthRet(fx.dates, fx.values, '1 Month') } : null,
    filings: fil ? filingsWindow(events, to) : null,
    newest: newestFiling(events),
    covered: fu?.companies.length ?? 0,
    countries: (pr?.companies ?? []).filter(p => fu?.companies.some(c => c.ticker === p.ticker)).reduce<Record<string, number>>((m, p) => { const k = p.country ?? 'Unknown'; m[k] = (m[k] ?? 0) + 1; return m }, {}),
  })
  return (
    <>
      {lines.length ? <p className="lede summary">{lines.join(' ')}</p> : <p className="lede summary mute">Loading the latest data.</p>}
      <p className="note">Stock prices, indices and sector moves are not shown: no licensed price source is connected. <Link to="/methodology/limitations/no-live-data">Why</Link></p>
    </>
  )
}

function MyCompanies() {
  const { list } = useWatchlist()
  const { data, covered } = useWatchData()
  if (!list.length) return <p className="note w-hint">Pin companies with ☆ on their research pages or in the <Link to="/companies">directory</Link> to follow their filings and annual figures here. <Link to="/watchlist">My companies</Link></p>
  return (
    <section aria-labelledby="my-h">
      <h2 id="my-h">My companies</h2>
      {covered.length ? <WatchRows tickers={list} data={data} limit={PULSE_ROWS} /> : <p className="mute">Loading your companies.</p>}
      <p className="note">{list.length > PULSE_ROWS ? `Showing ${PULSE_ROWS} of ${list.length}. ` : ''}Annual report figures (10-K or 20-F) and SEC filings, not prices. Saved in this browser only. <Link to="/watchlist">Open My companies</Link> <Link to="/narrative?co=mine">Their filings</Link></p>
    </section>
  )
}

// Development only: removed from production builds at compile time.
function PulseDemo() {
  const [mk, setMk] = useState<MK>('india')
  const [per, setPer] = useState('1 Month')
  const rows = SECTORS.map(s => ({ s, r: ret(demoSeries(`${mk}:${s}`), per) })).sort((a, b) => (b.r ?? 0) - (a.r ?? 0))
  const max = Math.max(...rows.map(x => Math.abs(x.r ?? 0)), 1e-4)
  return (
    <>
      <section>
        <h2>Global Market Pulse</h2>
        <div className="cols">
          {KEYS.map(k => (
            <div key={k}>
              <h3>{MARKETS[k].name}</h3>
              {MARKETS[k].indices.map(n => {
                const s = demoSeries(`idx:${n}`, 0.008), L = s.v.length - 1, d = s.v[L] - s.v[L - 1]
                return (
                  <div className="row" key={n}>
                    <span>{n}</span><b>{s.v[L].toFixed(2)}</b>
                    <span className={d >= 0 ? 'up' : 'dn'}>{d >= 0 ? '+' : '−'}{Math.abs(d).toFixed(2)}</span>
                    <Chg r={ret(s, 'Today')} /><Tag />
                  </div>
                )
              })}
            </div>
          ))}
        </div>
        <SourceLine />
      </section>

      <section id="landscape">
        <h2>The Market Landscape</h2>
        <div className="seg" role="group" aria-label="Market">
          {KEYS.map(k => <button key={k} aria-pressed={mk === k} onClick={() => setMk(k)}>{MARKETS[k].name}</button>)}
        </div>
        <div className="seg" role="group" aria-label="Period">
          {PERIODS.map(p => <button key={p} aria-pressed={per === p} onClick={() => setPer(p)}>{p}</button>)}
        </div>
        <ol className="bars">
          {rows.map(({ s, r }) => (
            <li key={s}>
              <span>{s}</span>
              <span className="track"><i className={r !== null && r < 0 ? 'dn' : 'up'} style={{ width: `${(Math.abs(r ?? 0) / max) * 100}%` }} /></span>
              <Chg r={r} />
            </li>
          ))}
        </ol>
        <p className="note">How this is calculated: one synthetic series per sector, ranked by {per} return using <Link to="/methodology/metrics/period-returns">the shared period definition</Link>. Coverage: no constituents, the series are synthetic.</p>
        <SourceLine />
      </section>

      <section>
        <h2>Technology and AI Focus</h2>
        <ul className="plain">
          {BASKETS.map(b => {
            const c = basket(b.members)
            return (
              <li key={b.id}>
                <Link to="/technology">{b.name}</Link> <Chg r={c ? ret(c.series, '1 Month') : null} /> <Tag />{' '}
                <span className="mute">Custom basket, not an official index. <Link to={`/methodology/baskets/${b.id}`}>How it is calculated</Link></span>
              </li>
            )
          })}
        </ul>
        <p><Link to="/technology">Explore the technology value chain</Link></p>
      </section>

    </>
  )
}
