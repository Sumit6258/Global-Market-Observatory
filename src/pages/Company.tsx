import { useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Chart } from '../lib/charts'
import { STATEMENTS, uniq, edgarCompanyUrl, filingUrl, fiscalYearEndLabel, seriesOf, shortMoney, show, statementRows, CURRENCY_NAME, yearsOf, type Statement } from '../lib/statement'
import { ago, categoriesOf, effStatus, etTime, itemText, useData, useStatus, type CompaniesFile, type FilingsFile, type FundFile } from '../data'
import { Tag } from '../ui'
import { downloadText, toCsv } from '../lib/csv'
import { Loading, SectionNav, usePageTitle } from '../lib/page'
import { changesOf, metricOf } from '../lib/viz'
import { CompanyPrice } from './MarketsTV'
import { ENTITIES } from '../data/technology-ecosystem'
import { category } from '../lib/ecosystem'
import { PinButton } from '../lib/pin'
import { RevenueStrip } from './Watchlist'
import { FORM_ORDER } from '../lib/viz'
import { currencyOf } from '../data'
import { newestFiling } from '../lib/glance'
import { CashFlowChart, ChangeCards, FilingTimeline, evKey } from '../lib/vizcharts'

const href = (w: string) => (/^https?:\/\//i.test(w) ? w : `https://${w}`)
const pct = (v: number) => show(v, 'pct')

export default function Company() {
  const T = (useParams().ticker ?? '').toUpperCase()
  const fund = useData<FundFile>('fundamentals.json')
  const prof = useData<CompaniesFile>('companies.json')
  const fil = useData<FilingsFile>('filings.json')
  const st = useStatus()
  const [tab, setTab] = useState<Statement>('Income statement')
  const [flt, setFlt] = useState('All')
  const [year, setYear] = useState<string | null>(null)
  const [picked, setPicked] = useState<string | null>(null)
  const co = fund.data?.companies.find(c => c.ticker === T)
  const pr = prof.data?.companies.find(c => c.ticker === T)
  const waiting = fund.loading || prof.loading
  usePageTitle(co || pr ? `${co?.company ?? pr?.company} (${T})` : waiting ? T : 'Company not found')
  if (!co && !pr) {
    return (
      <section className="first">
        <h1>{waiting ? T || 'Loading' : 'Company not found'}</h1>
        {waiting ? <Loading h={320} label="Loading company" /> : <p>There is no data for {T || 'this company'}. <Link to="/companies">Browse the company directory</Link>, or <button className="lnk" onClick={() => window.dispatchEvent(new Event('gmo:search'))}>search the site</button>. Company data appears after the first successful refresh.</p>}
      </section>
    )
  }
  const name = co?.company ?? pr?.company ?? T
  const cur = currencyOf(co), money = (v: number) => shortMoney(v, cur)
  // A newer annual report than the latest fiscal year in the XBRL company facts: say so rather than present the older year as current.
  const newer = co && pr?.latestAnnual && pr.latestAnnual.period > co.fiscalYearEnd ? pr.latestAnnual : null
  const cik = co?.cik ?? pr?.cik
  const ys = co ? yearsOf(co) : []
  const rows = co && fund.data ? statementRows(fund.data.schema, ys, tab) : []
  const own = (fil.data?.events ?? []).filter(e => e.ticker === T)
  // The filter offers the forms this company actually filed, so a 20-F filer is not offered 10-K.
  const FILTERS = ['All', ...FORM_ORDER.filter(f => !f.endsWith('/A') && own.some(e => e.form === f)), ...(own.some(e => e.form.endsWith('/A')) ? ['Amendments'] : [])]
  const events = (fil.data?.events ?? []).filter(e => e.ticker === T && (flt === 'All' || (flt === 'Amendments' ? e.form.endsWith('/A') : e.form === flt)))
  const ds = st?.datasets.find(d => d.id === 'sec-fundamentals')
  const eco = ENTITIES.find(x => x.research === T)
  const facts: [string, ReactNode][] = [
    ['Ticker', T], ['SEC registrant name', pr?.name ?? 'Not provided'], ['CIK', cik ?? 'Not provided'],
    ['Exchange', uniq(pr?.exchanges ?? []).join(', ') || 'Not provided'],
    ['Country', pr?.country ?? 'Not provided'],
    ['Financial reporting', co ? `Annual reports on Form ${co.annualForm ?? '10-K'}, ${co.standard ?? 'US GAAP'}, in ${CURRENCY_NAME[cur] ?? cur}${co.annualForm === '20-F' ? ' (a foreign private issuer)' : ''}` : 'No annual figures on file'],
    ['Industry (SEC SIC)', pr?.industry ? `${pr.industry}${pr.sic ? `, SIC ${pr.sic}` : ''}` : 'Not provided'],
    ['Fiscal year end', fiscalYearEndLabel(pr?.fiscalYearEnd) ?? 'Not provided'],
    ['Website', pr?.website ? <a href={href(pr.website)} rel="noopener noreferrer">{pr.website}</a> : 'Not provided by the SEC data'],
    ['Technology ecosystem', eco ? <><Link to={`/technology-ecosystem/${eco.id}`}>Open in the ecosystem map</Link>: {eco.memberships.map(m => category(m.cat)?.name).join(', ')}</> : 'Not in the ecosystem registry'],
    ['Business description', 'Not shown. The SEC data in use has no verified description text.'],
  ]
  const chart = (title: string, key: string, from: 'metrics' | 'derived', kind: 'bar' | 'line', fmt: (v: number) => string, mode: 'pct' | 'pp' = 'pct') =>
    <Chart title={title} points={seriesOf(ys, key, from)} kind={kind} fmt={fmt} mode={mode} active={year} onPick={setYear} />
  const yr = year ? ys.find(y => y.fiscalYearEnd === year) : undefined
  const stmtCsv = () => downloadText(`${T}-${tab.toLowerCase().replace(/\s+/g, '-')}.csv`, toCsv([[`Item (amounts in ${cur})`, ...ys.map(y => `FY ended ${y.fiscalYearEnd}`)], ...rows.map(r => [r.label, ...r.cells])]))
  return (
    <>
      <section className="first" id="overview">
        <nav aria-label="Breadcrumb" className="crumbs"><Link to="/technology">Technology and AI</Link> / <Link to="/companies">Companies</Link> / {name}</nav>
        <div className="titlerow"><h1>{name} <span className="mute">({T})</span></h1><PinButton ticker={T} name={name} /></div>
        {co && (() => {
          const g = co.derived.revenueGrowth ?? null, last = newestFiling((fil.data?.events ?? []).filter(e => e.ticker === T))
          const fig = (label: ReactNode, v: ReactNode) => <div><dt>{label}</dt><dd>{v}</dd></div>
          return (
            <div className="cohead" role="group" aria-label={`Latest annual figures, fiscal year ended ${co.fiscalYearEnd}`}>
              <div className="ch-main">
                <span className="w-l">Revenue, fiscal year ended {co.fiscalYearEnd}{cur !== 'USD' ? `, in ${CURRENCY_NAME[cur] ?? cur}` : ''}</span>
                <b className="ch-big">{co.metrics.revenue != null ? money(co.metrics.revenue) : 'n/a'}</b>
                <span className={g === null ? 'mute' : g > 0 ? 'up' : g < 0 ? 'dn' : 'flat'}>{g === null ? 'Growth not available' : `${show(g, 'pct')} on the prior year`}</span>
                <RevenueStrip c={co} big />
                <span className="note">Revenue for each fiscal year on file, oldest to newest.</span>
              </div>
              <dl className="ch-figs">
                {fig('Operating margin', show(co.derived.operatingMargin ?? null, 'pct'))}
                {fig('Net income', co.metrics.netIncome != null ? money(co.metrics.netIncome) : 'n/a')}
                {fig(<>Free cash flow <Link className="mute" to="/methodology/metrics/defs">(calculated)</Link></>, co.derived.freeCashFlow != null ? money(co.derived.freeCashFlow) : 'n/a')}
                {fig('Latest filing', last ? <Link to={`/narrative?f=${encodeURIComponent(evKey(last))}`}>Form {last.form}, {last.filed}</Link> : `None since ${fil.data?.since ?? 'the start of the window'}`)}
              </dl>
              <p className="note ch-src">From the {co.annualForm ?? '10-K'} filed {co.filed}, <a href={filingUrl(co.cik, co.accession)}>original filing</a>{co.standard === 'IFRS' ? ', prepared under IFRS' : ''}{cur !== 'USD' ? `, in ${CURRENCY_NAME[cur] ?? cur}, not converted` : ''}. Annual reported figures, not prices.</p>
              {newer && <p className="note ch-src newer" role="note">A newer annual report exists: the {newer.form} for the fiscal year ended {newer.period}, filed {newer.filed}. Its figures are not in the SEC’s XBRL company facts that this site reads, so the latest year shown here is {co.fiscalYearEnd}. <a href={filingUrl(co.cik, newer.accession)}>Read the {newer.form}</a></p>}
            </div>
          )
        })()}
        <p><Link className="tool" to={`/compare?c=${T}`}>Compare {T} with other companies</Link></p>
        <details className="profile" open={!co}>
          <summary>Company profile and identifiers</summary>
          <dl className="facts">{facts.map(([k, v]) => <div className="fact" key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        </details>
      </section>
      <SectionNav items={[['overview', 'Overview'], ...(co ? [['history', 'Financial history'] as [string, string]] : []), ['statements', 'Financial statements'], ['disclosures', 'Corporate disclosures'], ['provenance', 'Data provenance']]} />

      {co && (
        <section id="history">
          {(() => {
            const ch = changesOf(ys)
            return ch ? (
              <div className="whatchanged">
                <h2>What changed in the latest annual report</h2>
                <p className="note">Fiscal year ended {ch.cur.fiscalYearEnd} against the year before, from the {co.annualForm ?? '10-K'} <a href={filingUrl(co.cik, ch.cur.accession)}>filed {ch.cur.filed}</a>{cur !== 'USD' ? `, in ${CURRENCY_NAME[cur] ?? cur}` : ''}. These are reported annual figures, and a change says nothing about why it happened or how markets reacted. Select a card to highlight that year in the charts below.</p>
                <ChangeCards rows={ch.rows} prevEnd={ch.prev.fiscalYearEnd} curEnd={ch.cur.fiscalYearEnd} money={money} onOpen={() => setYear(ch.cur.fiscalYearEnd)} />
              </div>
            ) : null
          })()}
          <h2>Financial history</h2>
          <p className="note">Validated annual observations only, oldest to newest, up to six consecutive fiscal years. Hover or focus a year to read it, or select a year to highlight it in every chart and in the statements table.</p>
          <div className="seg" role="group" aria-label="Fiscal year to highlight">
            {[...ys].reverse().map(y => <button key={y.fiscalYearEnd} aria-pressed={year === y.fiscalYearEnd} onClick={() => setYear(year === y.fiscalYearEnd ? null : y.fiscalYearEnd)}>{new Date(`${y.fiscalYearEnd}T00:00:00Z`).toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' })}</button>)}
          </div>
          {yr && (
            <div className="evcard" role="region" aria-label="Selected fiscal year">
              <b>Fiscal year ended {yr.fiscalYearEnd}</b> <span className="mute">{co.annualForm ?? '10-K'} filed {yr.filed}, <a href={filingUrl(co.cik, yr.accession)}>original filing</a></span>
              <dl className="yrfacts">{([['Revenue', 'revenue', 'usd'], ['Net income', 'netIncome', 'usd'], ['Operating margin', 'operatingMargin', 'pct'], ['Free cash flow', 'freeCashFlow', 'usd'], ['Revenue growth', 'revenueGrowth', 'pct']] as [string, string, string][]).map(([l, k, kd]) => <div key={k}><dt>{l}</dt><dd>{show(metricOf(yr, k), kd, cur)}</dd></div>)}</dl>
              <button className="lnk nopad" onClick={() => setYear(null)}>Clear selection</button>
            </div>
          )}
          <div className="charts">
            {chart('Revenue', 'revenue', 'metrics', 'bar', money)}
            {chart('Net income', 'netIncome', 'metrics', 'bar', money)}
            {chart('Operating margin', 'operatingMargin', 'derived', 'line', pct, 'pp')}
            {chart('Free cash flow', 'freeCashFlow', 'derived', 'bar', money)}
            {chart('Revenue growth', 'revenueGrowth', 'derived', 'line', pct, 'pp')}
          </div>
          <h3>Balance sheet and returns</h3>
          <div className="charts">
            {chart('Total assets', 'totalAssets', 'metrics', 'bar', money)}
            {chart('Capital expenditure', 'capex', 'metrics', 'bar', money)}
            {chart('Return on equity', 'roe', 'derived', 'line', pct, 'pp')}
            {chart('Debt-to-equity', 'debtToEquity', 'derived', 'line', (v: number) => `${v.toFixed(2)}×`)}
          </div>
          <h3>Where operating cash went</h3>
          <CashFlowChart company={name} fmt={money} active={year} years={seriesOf(ys, 'operatingCashFlow', 'metrics').map(p => {
            const h = ys.find(x => x.fiscalYearEnd === p.x)
            return { fye: p.x, ocf: h?.metrics.operatingCashFlow ?? null, capex: h?.metrics.capex ?? null, fcf: h?.derived.freeCashFlow ?? null }
          })} />
          <p className="note">Free cash flow here is operating cash flow minus capital expenditure, calculated the same way for every company. Some companies, Amazon among them, publish their own free cash flow measures defined differently. <Link to="/methodology/metrics/defs">Definitions</Link></p>
        </section>
      )}

      {pr && <CompanyPrice ticker={T} name={co?.company ?? pr.company} exchanges={pr.exchanges} />}

      <section id="statements">
        <h2>Financial statements</h2>
        {!co || !fund.data ? <p className="mute">Annual statements are not available yet. They appear after the first successful fundamentals refresh.</p> : (
          <>
            <p className="lede">Annual figures from the {co?.annualForm ?? '10-K'}, in {CURRENCY_NAME[cur] ?? cur}{co?.standard === 'IFRS' ? ', prepared under IFRS' : ''}. These are filings, not real-time data. n/a means the company does not report the item for that year under a concept with the same meaning.{ys.some(y => y.withheld?.length) ? ' Earnings per share is shown only for the years restated in the latest annual report, because stock splits and bonus issues change the share basis of earlier years.' : ''}</p>
            <div className="seg" role="group" aria-label="Statement">{STATEMENTS.map(s => <button key={s} aria-pressed={tab === s} onClick={() => setTab(s)}>{s}</button>)}</div>
            <div className="tbl stmt" tabIndex={0} role="region" aria-label="Financial statements">
              <table>
                <caption>{name}, {tab.toLowerCase()}, annual</caption>
                <thead><tr><th>Item</th>{ys.map(y => <th key={y.fiscalYearEnd} className={y.fiscalYearEnd === year ? 'cur' : undefined} aria-current={y.fiscalYearEnd === year ? 'true' : undefined}>FY ended {y.fiscalYearEnd}<br /><a href={filingUrl(co.cik, y.accession)}>{co?.annualForm ?? '10-K'} filed {y.filed}</a></th>)}</tr></thead>
                <tbody>{rows.map(r => <tr key={r.key}><th scope="row">{r.label}{r.note ? <span className="mute"> (calculated)</span> : ''}</th>{r.cells.map((v, i) => <td key={i} className={ys[i].fiscalYearEnd === year ? 'cur' : undefined}>{show(v, r.kind, cur)}</td>)}</tr>)}</tbody>
              </table>
            </div>
            <div className="toolbar"><button className="tool" onClick={stmtCsv}>Download this statement as CSV</button></div>
            {rows.some(r => r.note) && <ul className="note">{rows.filter(r => r.note).map(r => <li key={r.key}>{r.label}: {r.note}</li>)}</ul>}
          </>
        )}
      </section>

      <section id="disclosures">
        <h2>Corporate disclosures</h2>
        <div className="seg" role="group" aria-label="Filing type">{FILTERS.map(x => <button key={x} aria-pressed={flt === x} onClick={() => setFlt(x)}>{x}</button>)}</div>
        {!fil.data ? (fil.loading ? <Loading h={200} label="Loading filings" /> : <p className="mute">Filings are not available yet.</p>) : (
          <>
            {fil.data && (fil.data.events.some(e => e.ticker === T)) && (
              <FilingTimeline events={fil.data.events.filter(e => e.ticker === T)} visible={e => events.includes(e)} selectedKey={picked} group="company" from={fil.data.since} to={[fil.data.retrievedAt.slice(0, 10), ...fil.data.events.map(e => e.filed)].sort().pop() as string}
                onSelect={e => { const k = evKey(e); setPicked(k === picked ? null : k); if (k !== picked) setTimeout(() => document.getElementById(`fl-${k}`)?.scrollIntoView({ block: 'nearest' }), 50) }} />
            )}
            <p className="note">{events.length} filings since {fil.data?.since ?? 'the start of the window'}, the start of the year the refresh keeps. {cik ? <a href={edgarCompanyUrl(cik)}>All filings on SEC EDGAR</a> : null}</p>
            <ul className="plain">
              {events.map(e => (
                <li key={e.accession ?? e.url} id={`fl-${evKey(e)}`} className={picked === evKey(e) ? 'pick' : undefined}>
                  <b><a href={e.url}>Form {e.form}{e.form.endsWith('/A') ? ' (amendment)' : ''}</a></b>
                  <div className="mute">Filed {e.filed}, accepted {etTime(e.accepted)}{e.accession ? `, accession ${e.accession}` : ''}. Source: SEC EDGAR.</div>
                  <div>{itemText(e)} Category: {categoriesOf(e).join(', ')}.</div>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <section id="provenance">
        <h2>Data provenance</h2>
        <dl className="facts">
          {([
            ['Financial data provider', <>SEC EDGAR: XBRL company facts and submissions. <Link to="/methodology/sources/sec-edgar">Source entry</Link></>],
            ['Latest reported fiscal year', co ? <>FY ended {ys[0].fiscalYearEnd}, {co.annualForm ?? '10-K'} filed {ys[0].filed}, <a href={filingUrl(co.cik, ys[0].accession)}>original filing</a></> : 'Not available yet'],
            ['Last successful retrieval', `Statements ${ago(fund.data?.retrievedAt)}, profile ${ago(prof.data?.retrievedAt)}, filings ${ago(fil.data?.retrievedAt)}`],
            ['Data status', ds ? <><Tag s={effStatus(ds)} /> {ds.error ? `The latest refresh failed (${ds.error}); this is the last good data.` : ''} <Link to="/methodology/freshness/ledger">Freshness ledger</Link></> : 'Status not available yet'],
          ] as [string, ReactNode][]).map(([k, v]) => <div className="fact" key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
        </dl>
        <p><b>Known limitations.</b> <Link to="/methodology/limitations/company-pages">Read all</Link></p>
        <ul>
          <li>Annual statements only, so they are not current. There are no quarterly or trailing-twelve-month figures.</li>
          <li>An item a company does not report shows n/a. Nothing is estimated.</li>
          <li>Free cash flow is operating cash flow minus gross capital expenditure and can differ from the company’s own measure.</li>
          <li>The share price is TradingView’s, in their widget, and is delayed. No P/E ratio or market capitalisation, because this site does not calculate with prices.</li>
        </ul>
      </section>
    </>
  )
}
