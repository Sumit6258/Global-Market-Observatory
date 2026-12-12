import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CATEGORY_NAMES, ago, categoriesOf, effStatus, etTime, itemText, useData, useStatus, type Filing, type FilingsFile } from '../data'
import { weekBuckets, weekStart, FORM_ORDER, PERIODS, periodStart } from '../lib/viz'
import { ActivityBars, CategoryBars, FilingTimeline, evKey, useNarrow } from '../lib/vizcharts'
import { LIST_PAGE, categoryCounts, visibleCount } from '../lib/viz'
import { downloadText, toCsv } from '../lib/csv'
import { CopyLink, Failed, Loading, usePageTitle } from '../lib/page'
import { useQueryParam, useSetParams } from '../lib/urlstate'
import { useWatchlist } from '../lib/watchlist'


const Detail = ({ e }: { e: Filing }) => (
  <>
    <b><a href={e.url}>{e.company} ({e.ticker}) filed Form {e.form}</a></b>{e.form.endsWith('/A') ? ' (amendment)' : ''}
    <div className="mute">
      Filed {e.filed}, accepted {etTime(e.accepted)}
      {e.period ? (e.form.startsWith('8-K') ? `, event date ${e.period}` : e.form.startsWith('6-K') ? `, report date ${e.period}` : `, period ended ${e.period}`) : ''}
      {e.cik ? `, CIK ${e.cik}` : ''}{e.accession ? `, accession ${e.accession}` : ''}. Source: SEC EDGAR.
    </div>
    <div>{itemText(e)}{` Category: ${categoriesOf(e).join(', ')}.`}</div>
  </>
)

export default function Narrative() {
  usePageTitle('Narrative')
  const { data, error, loading, reload } = useData<FilingsFile>('filings.json')
  const ds = useStatus()?.datasets.find(d => d.id === 'sec-filings')
  const narrow = useNarrow()
  // Every filter lives in the address, so a filtered view can be shared or reopened.
  const [coQ, setCo] = useQueryParam('co', 'All')
  const [formQ, setForm] = useQueryParam('form', 'All')
  const [catQ, setCat] = useQueryParam('cat', 'All')
  const [weekQ, setWeek] = useQueryParam('week')
  const [daysQ, setDays] = useQueryParam('days')
  const [pickQ, setPick] = useQueryParam('f')
  const [byQ, setBy] = useQueryParam('by', 'company')
  const setParams = useSetParams()
  const { list: mine } = useWatchlist()
  const events = data?.events ?? []
  const companies = [...new Set(events.map(e => e.ticker))].sort()
  // co=mine filters to the pinned companies. With nothing pinned it shows everything and says so.
  const mineOn = coQ === 'mine' && mine.length > 0
  // Only forms that occur in the data are offered.
  const FORMS = FORM_ORDER.filter(f => events.some(e => e.form === f))
  const co = mineOn ? 'mine' : companies.includes(coQ) ? coQ : 'All', form = FORMS.includes(formQ) ? formQ : 'All', cat = CATEGORY_NAMES.includes(catQ) ? catQ : 'All'
  const group: 'company' | 'layer' = byQ === 'layer' ? 'layer' : 'company'
  const to = data ? [data.retrievedAt.slice(0, 10), ...events.map(e => e.filed)].sort().pop() as string : ''
  const week = data && weekBuckets([], data.since, to).some(b => b.week === weekQ) ? weekQ : null
  const days = PERIODS.some(r => r[0] === daysQ) ? daysQ : '', from = periodStart(to, days)
  const inRange = (e: Filing) => !from || e.filed >= from
  const base = events.filter(e => inRange(e) && (co === 'All' || (co === 'mine' ? mine.includes(e.ticker) : e.ticker === co)) && (form === 'All' || e.form === form) && (cat === 'All' || categoriesOf(e).includes(cat)))
  const inWeek = (e: Filing) => !week || weekStart(e.filed) === week
  const list = base.filter(inWeek)
  // The category bars ignore the category filter itself, so every category stays visible and selectable.
  const forCats = events.filter(e => inRange(e) && (co === 'All' || (co === 'mine' ? mine.includes(e.ticker) : e.ticker === co)) && (form === 'All' || e.form === form) && inWeek(e))
  // The list renders a page at a time. Changing any filter starts again from the first page.
  const sig = `${co}|${form}|${cat}|${week}|${days}`
  const [page, setPage] = useState({ sig, n: LIST_PAGE })
  const shown = page.sig === sig ? page.n : LIST_PAGE
  const setShown = (n: number) => setPage({ sig, n })
  const upTo = visibleCount(list.length, shown, list.findIndex(e => evKey(e) === pickQ))
  const chosen = events.find(e => evKey(e) === pickQ)
  const active = co !== 'All' || form !== 'All' || cat !== 'All' || !!week
  const reset = () => setParams({ co: null, form: null, cat: null, week: null })
  const exportCsv = () => downloadText(`sec-filings-${to}.csv`, toCsv([
    ['Ticker', 'Company', 'Form', 'Filed', 'Accepted (UTC)', 'Period', '8-K items', 'Category', 'Accession', 'SEC link'],
    ...list.map(e => [e.ticker, e.company, e.form, e.filed, e.accepted, e.period, e.items.join(' '), categoriesOf(e).join('; '), e.accession, e.url]),
  ]))
  const sel = (label: string, value: string, set: (v: string) => void, opts: string[]) => (
    <label>{label}<select value={value} onChange={e => set(e.target.value)}><option>All</option>{opts.map(o => <option key={o}>{o}</option>)}</select></label>
  )
  return (
    <section className="first">
      <h1>The Narrative</h1>
      <p className="lede">The Market Intelligence Timeline: verified events, each with its original source. Today it covers US SEC filings only. A filing’s timing is never presented as causation, and categories come only from official 8-K item numbers.</p>
      {!data ? (loading ? <Loading h={420} label="Loading filings" /> : <Failed what="The filings" error={error} onRetry={reload} />) : (
        <>
          <details className="pickco" key={narrow ? 'closed' : 'open'} open={!narrow}>
            <summary>Filters ({[co === 'mine' ? 'My companies' : co, form, cat].filter(v => v !== 'All').length ? [co === 'mine' ? 'My companies' : co, form, cat].filter(v => v !== 'All').join(', ') : 'all filings'})</summary>
            <div className="filters">
              <label>Company<select value={co} onChange={e => setCo(e.target.value)}><option>All</option>{mine.length > 0 && <option value="mine">My companies ({mine.length})</option>}{companies.map(o => <option key={o}>{o}</option>)}</select></label>
              {sel('Filing type', form, setForm, FORMS)}
              {sel('Category', cat, setCat, CATEGORY_NAMES)}
            </div>
          </details>
          {coQ === 'mine' && !mine.length && <p className="note" role="status">No companies are pinned in this browser, so every filing is shown. <Link to="/watchlist">Pin companies</Link></p>}
          <div className="toolbar">
            {active && <button className="tool" onClick={reset}>Reset filters</button>}
            <button className="tool" onClick={exportCsv}>Download CSV ({list.length})</button>
            <CopyLink />
          </div>
          <p className="note" role="status">
            {list.length} of {events.length} filings since {data.since}.{ds?.note ? ` This dataset ${ds.note}.` : ''} Retrieved {ago(data.retrievedAt)} from <Link to="/methodology/sources/sec-edgar">SEC EDGAR</Link>.
            {ds && effStatus(ds) === 'STALE' ? ` Showing the last good data${ds.error ? `; the latest refresh failed (${ds.error})` : ''}.` : ''}
          </p>
          <h2>Filings per week</h2>
          <div className="seg" role="group" aria-label="Period">
            {PERIODS.map(([v, l]) => <button key={l} aria-pressed={days === v} onClick={() => setDays(v)}>{l}</button>)}
          </div>
          <p className="note" role="status">{from ? `${base.length} ${base.length === 1 ? 'filing' : 'filings'} from ${from === to ? to : `${from} to ${to}`}. Periods end on ${to}, the latest day in the data, not today’s date.` : `Every filing in the last 120 days, up to ${to}.`}</p>
          <ActivityBars events={base} from={data.since} to={to} picked={week} onPick={w => setWeek(w ?? '')} />
          <p className="note">{week ? <>Showing the week starting {week}. <button className="lnk" onClick={() => setWeek('')}>Show all weeks</button></> : 'Select a week to list only its filings.'}</p>
          <h2>What they disclosed</h2>
          <p className="note">Filings by category over the same period and filters, using only the item numbers each 8-K reports. 10-K, 20-F and 10-Q are periodic reports; a 6-K has no item numbers, so it has a category of its own. A filing that reports items from two categories counts in both. Select a category to list only its filings.</p>
          <CategoryBars rows={categoryCounts(forCats, categoriesOf, CATEGORY_NAMES)} total={forCats.length} active={cat} onPick={setCat} />

          {(
            <>
              <h2>Timeline</h2>
              <div className="seg" role="group" aria-label="Group rows by">
                <button aria-pressed={group === 'company'} onClick={() => setBy('company')}>By company</button>
                <button aria-pressed={group === 'layer'} onClick={() => setBy('layer')}>By technology layer</button>
              </div>
              <FilingTimeline events={events} visible={e => base.includes(e) && inWeek(e)} selectedKey={chosen ? evKey(chosen) : null} onSelect={e => { const k = evKey(e); setPick(k === pickQ ? '' : k); if (narrow && k !== pickQ) setTimeout(() => document.getElementById('picked-filing')?.scrollIntoView({ block: 'nearest' }), 50) }} group={group} from={data.since} to={to} />
              <p className="note">{group === 'layer' ? 'Each company appears once, under its primary layer in the technology value chain. Companies the registry does not place in a layer are listed last. ' : ''}Faded markers are filings hidden by the filters above. Select a marker to read the filing. With the keyboard, use the arrow keys to move between filings and Enter to select one.</p>
            </>
          )}
          {chosen && (
            <div className="evcard" id="picked-filing" role="region" aria-label="Selected filing">
              <Detail e={chosen} />
              <p><Link to={`/company/${chosen.ticker}`}>Open {chosen.ticker} research</Link> <button className="lnk" onClick={() => setPick('')}>Clear selection</button></p>
            </div>
          )}
          <h2>All filings</h2>
          <p className="note" role="status">{list.length > upTo ? `Showing ${upTo} of ${list.length} filings, newest first.` : `${list.length} ${list.length === 1 ? 'filing' : 'filings'}, newest first.`}</p>
          <ul className="plain">
            {list.slice(0, upTo).map(e => <li key={evKey(e)} className={evKey(e) === pickQ ? 'pick' : undefined}><Detail e={e} /></li>)}
          </ul>
          {list.length > upTo && (
            <div className="toolbar">
              <button className="tool" onClick={() => setShown(upTo + LIST_PAGE)}>Show {Math.min(LIST_PAGE, list.length - upTo)} more</button>
              <button className="tool" onClick={() => setShown(list.length)}>Show all {list.length}</button>
            </div>
          )}
          {!list.length && <p>No filing matches these filters. <button className="tool" onClick={reset}>Reset filters</button></p>}
        </>
      )}
    </section>
  )
}
