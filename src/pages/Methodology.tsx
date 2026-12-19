import { useEffect, useRef } from 'react'
import { usePageTitle } from '../lib/page'
import { Link, useParams } from 'react-router-dom'
import { BASKETS, INDIA_COVERAGE, LEDGER, LIMITATIONS, MARKETS, METRICS, MIN_COVERAGE, REVIEWED, STATUS_RULES, visibleSources, type Status } from '../config'
import { basket, hm, pct } from '../engine'
import { Tag } from '../ui'
import { registryStats } from '../lib/ecosystem'
import { ago, effStatus, useData, useStatus, type FundFile } from '../data'

const repo = import.meta.env.VITE_REPO as string | undefined
const TOC: [string, string, string][] = [
  ['guide', 'status', 'How to read this platform'], ['sources', 'registry', 'Data sources'], ['freshness', 'ledger', 'Data freshness'],
  ['baskets', 'method', 'Basket methodology'], ['metrics', 'defs', 'Metric definitions'], ['fundamentals', 'defs', 'Fundamentals definitions'], ['charts', 'interaction', 'Charts and interaction'], ['coverage', 'matrix', 'Classification and coverage'], ['coverage', 'india', 'Indian market coverage'],
  ['limitations', 'register', 'Known limitations'], ['policy', 'corrections', 'Policy and corrections'], ['attribution', 'licences', 'Attribution'],
]

export default function Methodology() {
  usePageTitle('Methodology and data sources')
  const { kind, id } = useParams()
  const st = useStatus()
  const fund = useData<FundFile>('fundamentals.json').data
  const target = kind && id ? `${kind}-${id}` : ''
  const arrivedAt = useRef(0)
  const toTarget = () => { if (target) document.getElementById(target)?.scrollIntoView(); else window.scrollTo(0, 0) }
  useEffect(() => { arrivedAt.current = performance.now(); toTarget() }, [target]) // eslint-disable-line react-hooks/exhaustive-deps
  // Tables above a section fill in when their data arrives and push it down, so settle on it again for a moment after arriving.
  useEffect(() => { if (target && performance.now() - arrivedAt.current < 2500) toTarget() }, [!!fund, !!st]) // eslint-disable-line react-hooks/exhaustive-deps
  const cl = (k: string) => 'entry' + (target === k ? ' hl' : '')
  const eco = registryStats()
  const issue = repo ? `https://github.com/${repo}/issues/new?title=${encodeURIComponent('Data or methodology issue: ')}` : undefined

  return (
    <div className="meth">
      <nav className="toc" aria-label="On this page">
        <p className="mute">On this page</p>
        {TOC.map(([k, i, t]) => <div key={k}><Link to={`/methodology/${k}/${i}`}>{t}</Link></div>)}
      </nav>
      <article>
        <h1>Methodology and Data Sources</h1>
        <p className="lede">Where each number comes from, how old it is, how custom baskets are calculated, and what is missing. Last reviewed {REVIEWED}. The tables below are generated from the configuration the application runs on.</p>

        <section id="guide-status" className={cl('guide-status')}>
          <h2>How to read this platform</h2>
          <div className="tbl" tabIndex={0} role="region" aria-label="Status labels"><table><thead><tr><th>Status label</th><th>Assignment rule</th></tr></thead>
            <tbody>{Object.entries(STATUS_RULES).filter(([s]) => DEMO || s !== 'DEMO').map(([s, r]) => <tr key={s}><td><Tag s={s as Status} /></td><td>{r}</td></tr>)}</tbody></table></div>
          <p>Each dataset stores its as-of time (when the observation was valid) and its retrieval time (when GitHub Actions fetched it). The provider’s own publication time is not captured. Age is measured from the as-of time.</p>
          <p>A basket is a custom analytical index built by this platform. It is not an official exchange index and is always labelled as such. Analytical statements are either a confirmed fact, a market observation or an interpretation, and event timing is never presented as causation.</p>
        </section>

        <section id="sources-registry" className={cl('sources-registry')}>
          <h2>Data sources</h2>
          <div className="tbl" tabIndex={0} role="region" aria-label="Data sources"><table>
            <thead><tr><th>Source</th><th>Supplies</th><th>Access</th><th>Delay</th><th>Credentials</th><th>Terms</th><th>Redistribution</th><th>Terms reviewed</th><th>Known issues</th><th>Used by</th></tr></thead>
            <tbody>{visibleSources(DEMO).map(s => (
              <tr key={s.id} id={`sources-${s.id}`} className={cl(`sources-${s.id}`)}>
                <td>{s.name}</td><td>{s.supplies}</td><td>{s.access}</td><td>{s.delay}</td><td>{s.creds}</td><td>{s.terms}</td><td>{s.redistribution}</td><td>{s.reviewed}</td><td>{s.issues}</td><td>{s.features}</td>
              </tr>))}</tbody></table></div>
          <p className="note">A provider whose terms have not been reviewed is listed as such and is never omitted. No provider may require credentials.</p>
        </section>

        <section id="freshness-ledger" className={cl('freshness-ledger')}>
          <h2>Data freshness</h2>
          <div className="tbl" tabIndex={0} role="region" aria-label="Data freshness"><table>
            <thead><tr><th>Dataset</th><th>Provider</th><th>Status</th><th>As-of</th><th>Retrieved</th><th>Age</th><th>Records</th><th>Last result</th></tr></thead>
            <tbody>{(st?.datasets ?? []).map(r => <tr key={r.id}><td>{r.name}{r.note ? `, ${r.note}` : ''}</td><td><Link to={`/methodology/sources/${r.source}`}>{r.source}</Link></td><td><Tag s={effStatus(r)} /></td><td>{r.asOf ?? 'none'}</td><td>{r.retrievedAt ?? 'none'}</td><td>{ago(r.asOf)}</td><td>{r.records}</td><td>{r.error ? `Failed ${r.failedAt}: ${r.error}. Showing the last good data.` : 'Succeeded'}</td></tr>)}{DEMO && LEDGER.map(r => <tr key={r.ds}><td>{r.ds}</td><td>{r.src}</td><td><Tag s={r.st} /></td><td>none</td><td>none</td><td>n/a</td><td>0</td><td>Synthetic</td></tr>)}{!st && <tr><td colSpan={8}>The status file has not been generated yet. Run the Refresh data workflow once.</td></tr>}</tbody></table></div>
          <p><b>Snapshot pipeline.</b> The Refresh data workflow runs twice a day. Scheduled runs can be delayed, skipped or paused, so the real last run is shown: {st ? <>{st.runUrl ? <a href={st.runUrl}>run</a> : 'run'} generated {st.generatedAt}, {ago(st.generatedAt)}.</> : 'not available yet.'} <b>Provider health.</b> A failed refresh keeps the last good file, and the table above reports the error.</p>
          <p><b>Market calendar.</b> Session hours in use: {Object.values(MARKETS).map(m => `${m.name} ${hm(m.open[0])} to ${hm(m.open[1])} (${m.tz})${m.pre !== undefined ? `, pre-market from ${hm(m.pre)}, after-hours until ${hm(m.after ?? 0)}` : ''}`).join('; ')}. Holiday calendars are not loaded.</p>
        </section>

        <section id="baskets-method" className={cl('baskets-method')}>
          <h2>Basket methodology</h2>
          {BASKETS.map(b => {
            const c = DEMO ? basket(b.members) : null
            const day = c ? c.last.reduce((a, x) => a + x.c, 0) : null
            const facts: [string, string][] = [
              ['Identity', `Custom analytical basket, not an official index. Methodology version ${b.version} (draft).`],
              ['Constituents', `${b.members.length} companies, ${b.market}, ${b.ccy}. Equal weight of ${(100 / b.members.length).toFixed(2)}% each. Last reconstitution: none.`],
              ['Inclusion criteria', b.criteria],
              ['Weighting', 'Equal-weighted, rebalanced daily. Market-cap weighting is not implemented because no market-cap source is connected.'],
              ['Return type', DEMO ? 'Price return on synthetic DEMO series. No corporate-action adjustments.' : 'Not computed. This site holds no price history: prices appear only in TradingView widgets it cannot read.'],
              ['Rebalancing', 'Daily to equal weight. The reconstitution schedule and rules for delistings, mergers and ticker changes are not yet defined.'],
              ['Missing securities', `A value is published only when at least ${MIN_COVERAGE * 100}% of constituents have data.`],
              ['Currency', `${b.ccy} only. No conversion is offered.`],
              ['Calendar alignment', 'Single market, so not applicable.'],
              ['Benchmark', 'Not yet selected.'],
              ['Normalization', 'Base value 100 at the first date of the series.'],
              ['Latest calculation', DEMO ? 'Shown below with synthetic DEMO data.' : 'Not shown. This site holds no price history, and nothing is estimated.'],
              ['Back-test disclosure', 'History here is synthetic. With real history, membership chosen today carries survivorship and hindsight bias.'],
            ]
            return (
              <div key={b.id} id={`baskets-${b.id}`} className={cl(`baskets-${b.id}`)}>
                <h3>{b.name}</h3>
                <div className="tbl" tabIndex={0} role="region" aria-label={`${b.name}, definition`}><table><tbody>{facts.map(([k, v]) => <tr key={k}><th>{k}</th><td>{v}</td></tr>)}</tbody></table></div>
                {c && (
                  <div className="tbl" tabIndex={0} role="region" aria-label={`${b.name}, latest calculation`}><table>
                    <caption>Latest calculation, DEMO data</caption>
                    <thead><tr><th>Constituent</th><th>Return</th><th>Contribution</th></tr></thead>
                    <tbody>{c.last.map(x => <tr key={x.n}><td>{x.n}</td><td>{pct(x.r)}</td><td>{pct(x.c)}</td></tr>)}
                      <tr><th>Basket</th><td></td><th>{pct(day)}</th></tr></tbody></table></div>
                )}
              </div>
            )
          })}
        </section>

        <section id="metrics-defs" className={cl('metrics-defs')}>
          <h2>Metric definitions</h2>
          {METRICS.map(m => (
            <div key={m.id} id={`metrics-${m.id}`} className={cl(`metrics-${m.id}`)}>
              <h3>{m.name}</h3><p><code>{m.formula}</code></p><p>{m.note}</p>
            </div>))}
        </section>

        <section id="fundamentals-defs" className={cl('fundamentals-defs')}>
          <h2>Fundamentals definitions</h2>
          <p>Annual figures only, from 10-K filings (US GAAP) and, for Infosys, Wipro and Sify, 20-F filings (IFRS) in SEC XBRL company facts. IFRS items are mapped only to concepts with the same meaning; the rest are n/a. Amounts are in the currency the annual report is presented in, detected from the facts (the unit in which the latest report tags the most years of revenue, so a one-year US dollar convenience translation is not used) and checked against the expected currency; Wipro is in Indian rupees and nothing is converted. Earnings per share is kept only for the years tagged in the same filing as the latest year, because older years can be on a different share basis after a split or bonus issue. A flow item must cover a full year (350 to 380 days) and a balance item must be a point in time. Periods are identified by their dates, because the fy and fp fields in company facts describe the filing, not the fact. Every metric for a company comes from the same fiscal year as its revenue, and an item missing for that year is shown as n/a instead of being taken from an older year. When a year is restated, the latest filing wins. Values are absolute amounts in the presentation currency (EPS per share in the same currency). Derived indicators use year-end balances, not averages, are calculated only when their inputs exist, and are dropped when the result is implausible. Total debt is not derived: long-term debt is the reported noncurrent amount only. Where a company does not report NetIncomeLoss, ProfitLoss (consolidated, including noncontrolling interests) is used, and the concept actually used is shown in the company detail. Company pages show up to six consecutive fiscal years, and a gap in the revenue series ends the history. Free cash flow subtracts gross capital expenditure, so it can differ from a company’s own measure: Amazon, for example, subtracts proceeds and incentives and reports a different figure.</p>
          {fund ? (
            <div className="tbl" tabIndex={0} role="region" aria-label="Fundamentals definitions"><table>
              <thead><tr><th>Group</th><th>Metric</th><th>XBRL concepts in priority order, or formula</th></tr></thead>
              <tbody>{fund.schema.map(x => <tr key={x.key}><td>{x.group}</td><td>{x.label}</td><td>{x.concepts ? x.concepts.join(', ') : x.formula}</td></tr>)}</tbody>
            </table></div>
          ) : <p className="mute">The definitions load with the first successful fundamentals refresh.</p>}
        </section>

        <section id="charts-interaction" className={cl('charts-interaction')}>
          <h2>Charts and interaction</h2>
          <p>Every chart is drawn only from the data files the pipeline fetched. A missing figure is a gap, or is named as not plotted. Nothing is estimated. Market prices appear only in TradingView’s widgets, which this site does not read or compute with.</p>
          <div className="tbl" tabIndex={0} role="region" aria-label="Chart data sources">
            <table>
              <thead><tr><th>Chart</th><th>Data</th><th>Kind</th></tr></thead>
              <tbody>
                <tr><td>USD/INR chart and tile</td><td>Frankfurter daily reference rate, every calendar day, about five years</td><td>End-of-day</td></tr>
                <tr><td>Currency movements (Pulse)</td><td>Frankfurter daily reference rates for the euro, pound sterling, yen, yuan, rupee and Canadian dollar against the US dollar, two years</td><td>End-of-day</td></tr>
                <tr><td>Market prices (Pulse, company pages, Compare)</td><td>TradingView free widgets, drawn by TradingView in its own frame; nothing is stored or computed here</td><td>US stocks delayed, BSE end of day, forex real time, as TradingView states</td></tr>
                <tr><td>Filings per week, timeline, filings tiles</td><td>SEC EDGAR filings (8-K, 10-Q, 10-K, 6-K, 20-F and amendments) by the covered companies, last 365 days</td><td>Official filings</td></tr>
                <tr><td>Fundamentals map, Compare, company charts, directory, annual leaders</td><td>Annual figures from 10-K (US GAAP) and 20-F (IFRS) reports in SEC XBRL company facts, up to six consecutive fiscal years, each company in its own reporting currency; fundamentals by layer uses only ratios, the latest year of each company with a core role in the layer (from the registry), and a median from three companies up</td><td>Annual filings, not prices</td></tr>
              </tbody>
            </table>
          </div>
          <h3>How the figures are worked out</h3>
          <ul>
            <li><b>Measuring a period.</b> On the USD/INR chart the change is the end value divided by the start value, minus one, between the two observations you choose. The difference in rupees and the number of calendar days are shown with it. A zoomed period is kept in the address.</li>
            <li><b>Indexed revenue.</b> In Compare, a company’s earliest year shown is set to 100, and each later year is its revenue divided by that first year, times 100. A gap stays a gap.</li>
            <li><b>Fiscal years are lined up by order,</b> from five years before the latest to the latest, not by calendar date, because companies end their years in different months. The actual year end is shown in each tooltip and table.</li>
            <li><b>Change on the previous year.</b> Revenue, income and cash flow show a percentage change. Margins and growth rates show the change in percentage points. No change is shown when either year is missing, and no percentage is worked out from a zero or negative year.</li>
            <li><b>Fundamentals map.</b> Bubble area is proportional to latest annual revenue. A company missing a figure on either axis is listed under the chart, not plotted.</li>
            <li><b>Filings per week.</b> Weeks start on Monday. An amendment counts under its parent form.</li>
            <li><b>At a glance.</b> The filings tile counts filings in the seven calendar days up to the latest data date. The annual leaders are the highest latest-year revenue growth and operating margin among companies that report the figure. Fiscal years end on different dates.</li>
          </ul>
          <h3>Sharing and downloads</h3>
          <p>The state of a view is kept in the address after the #. Compare uses <code>c</code> and <code>m</code>. Companies uses <code>q</code>, <code>layer</code>, <code>country</code>, <code>industry</code>, <code>sort</code> and <code>dir</code>. Narrative uses <code>co</code>, <code>form</code>, <code>cat</code>, <code>week</code>, <code>f</code> and <code>by</code>. The USD/INR chart uses <code>r</code>, and the fundamentals map uses <code>x</code> and <code>y</code>. A value that is not recognised is ignored.</p>
          <p>CSV downloads are UTF-8 and comma-separated, with one header row. Ratios and margins are fractions, so 0.25 means 25%. Each file holds exactly what the view shows at that moment. Credits and licences are under <Link to="/methodology/attribution/licences">Attribution</Link>.</p>
          <h3>Keyboard and assistive technology</h3>
          <p>Search opens with Ctrl or Cmd plus K, or with the / key. The timeline, the weekly bars and the fundamentals map are each one Tab stop, and the arrow keys move between items. On the USD/INR chart the arrow keys read values, Shift with an arrow selects a period, Enter zooms and Escape clears. Every page sets its own title, and a skip link is the first Tab stop.</p>
        </section>

        <section id="coverage-matrix" className={cl('coverage-matrix')}>
          <h2>Classification and coverage</h2>
          <p>The technology ecosystem registry (<code>src/data/technology-ecosystem.ts</code>) holds {eco.entities} entities ({eco.us} US and {eco.india} Indian public companies, {eco.otherPublic} other public companies and {eco.priv} private organisations), {eco.memberships} layer memberships and {eco.relations} relationships. Every entity and relationship names a source. {eco.checkedMemberships} of {eco.memberships} role classifications (across {eco.checkedEntities} entities) and {eco.checkedRelations} of {eco.relations} relationships are checked against a page that states the claim, and {eco.uncertain} memberships are still flagged as uncertain. Classification is a project judgement, and a relationship is never inferred from a shared category. Ticker and exchange are shown only for the {eco.entities - eco.noResearch} companies in the SEC pipeline; the other {eco.noResearch} have no research page.</p>
        </section>

        <section id="coverage-india" className={cl('coverage-india')}>
          <h2>Indian market coverage</h2>
          <p>Indian prices appear only through TradingView’s free widgets, which offer BSE data at end of day and no NSE data. So SENSEX and a few BSE-listed technology companies are shown on Pulse, and NIFTY indices are not. Nothing is stored or estimated. USD/INR is foreign-exchange data from Frankfurter, not exchange data.</p>
          <div className="tbl" tabIndex={0} role="region" aria-label="Indian market coverage"><table>
            <thead><tr><th>Instrument</th><th>Exchange</th><th>Type</th><th>Data source</th><th>Latest observation</th><th>Status</th></tr></thead>
            <tbody>{INDIA_COVERAGE.map(i => <tr key={i.n}><td>{i.n}</td><td>{i.x}</td><td>{i.t}</td><td>{i.src}</td><td>{i.st === 'END OF DAY' ? 'Previous close, in the widget' : 'None'}</td><td><span className="tag">{i.st}</span></td></tr>)}</tbody>
          </table></div>
        </section>

        <section id="limitations-register" className={cl('limitations-register')}>
          <h2>Known limitations</h2>
          <div className="tbl" tabIndex={0} role="region" aria-label="Known limitations"><table><thead><tr><th>Limitation</th><th>Affects</th><th>Status</th></tr></thead>
            <tbody>{LIMITATIONS.map(l => <tr key={l.id} id={`limitations-${l.id}`} className={cl(`limitations-${l.id}`)}><td>{l.text}</td><td>{l.affects}</td><td>{l.status}</td></tr>)}</tbody></table></div>
        </section>

        <section id="policy-corrections" className={cl('policy-corrections')}>
          <h2>Policy and corrections</h2>
          <p><b>Event policy.</b> An event is listed only with a headline, company or industry, event date, publication timestamp, named source, factual description and the original URL. No unsourced summaries and no causal claims.</p>
          <p><b>Change log.</b> 2026-12-19: Registry evidence completed where official sources exist: 141 of 142 roles and 20 of 21 relationships checked, with document, section and date; relationships without a check are drawn as unverified hypotheses; LTIMindtree renamed LTM. Market prices from TradingView’s free widgets on Pulse, company pages and Compare, labelled delayed, end of day or real time as TradingView states, never stored or computed with. No paid data at all. GitHub Actions moved to Node 24 action runtimes, build on Node 22. 2026-12-15: 63 more ecosystem roles checked against each company’s latest 10-K or 20-F, with the section named; Cisco’s AI security role moved from adjacent to core on the evidence of its 10-K. A year of filings instead of 120 days, with country and custom date-range filters on the timeline. What changed in the latest annual report, and balance-sheet and returns charts, on company pages. Cash flow, capital expenditure and balance-sheet measures, an Indian companies preset and a separate share-price section in Compare. Currency movements for six currencies against the US dollar on Pulse. Price licensing findings recorded. 2026-12-14: Sify Technologies added (Form 20-F, IFRS, Indian rupees), with every ecosystem role checked against its 2026 20-F; fundamentals by layer on the Technology page. 2026-12-12: annual-report labels name the actual form (20-F for Infosys and Wipro, not 10-K); filing timeline markers that land on the same spot are stacked so each one can be selected. 2026-12-07 (Indian coverage): Infosys and Wipro added from their SEC 20-F and 6-K filings, amounts kept in each company’s presentation currency, a notice when a newer annual report is not yet in the XBRL company facts, earnings per share limited to the latest share basis, and Narrative periods. 2026-12-07 (later): cash flow composition and a filing timeline on company pages, disclosure categories in the Narrative, the value chain as a stacked figure on phones. 2026-12-07: the Pulse page opens with a summary written from the published rate and filings; company pages lead with their latest annual figures; the filing timeline is drawn on phones; a zero change is shown as unchanged rather than as a rise; 10-K filings have their own colour. 2026-12-06: My companies, a list of pinned companies kept only in this browser, used on the Pulse page, in the directory, as a Narrative filter and as a Compare preset; the DEMO fixture generator is no longer listed as a source in production builds. 2026-11-13: Technology and AI ecosystem (seven layers, 57 sub-industries, company registry with evidence status, relationships, directory, breakdown and an India and US comparison). 2026-11-12: company research pages with annual statements, history charts, filings and a company directory, plus multi-year fundamentals history and company profiles from SEC submissions. 2026-11-11: annual US fundamentals from SEC XBRL company facts, with statements and derived indicators. 2026-11-10: audit fixes, calendar-based USD/INR returns, STALE status, validated refreshes, filing amendments and 8-K categories, synthetic basket calculation removed from production, Indian coverage report. 2026-11-07: real data pipeline (Frankfurter FX and SEC EDGAR filings) and the live freshness ledger. 2026-11-06: first build with synthetic DEMO data.</p>
          <p><b>Corrections.</b> {issue ? <a href={issue}>Report a data or methodology issue</a> : 'The issue link appears once the site is built in GitHub Actions.'}</p>
        </section>

        <section id="attribution-licences" className={cl('attribution-licences')}>
          <h2>Attribution</h2>
          <p>Built with React and React Router, both MIT licensed. Fonts are system fonts. Data: exchange rates from Frankfurter (blended central-bank reference rates) and filings from SEC EDGAR. No third-party logos are used. Disclaimer: this platform is for financial information and research and is not individualized investment advice.</p>
        </section>
      </article>
    </div>
  )
}
