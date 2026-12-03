import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CATEGORY_NAMES, ago, categoriesOf, effStatus, etTime, itemText, useData, useStatus, type Filing, type FilingsFile } from '../data'
import { weekStart } from '../lib/viz'
import { ActivityBars, FilingTimeline, evKey, useNarrow } from '../lib/vizcharts'

const FORMS = ['8-K', '8-K/A', '10-K', '10-K/A', '10-Q', '10-Q/A']

const Detail = ({ e }: { e: Filing }) => (
  <>
    <b><a href={e.url}>{e.company} ({e.ticker}) filed Form {e.form}</a></b>{e.form.endsWith('/A') ? ' (amendment)' : ''}
    <div className="mute">
      Filed {e.filed}, accepted {etTime(e.accepted)}
      {e.period ? (e.form.startsWith('8-K') ? `, event date ${e.period}` : `, period ended ${e.period}`) : ''}
      {e.cik ? `, CIK ${e.cik}` : ''}{e.accession ? `, accession ${e.accession}` : ''}. Source: SEC EDGAR.
    </div>
    <div>{itemText(e)}{` Category: ${categoriesOf(e).join(', ')}.`}</div>
  </>
)

export default function Narrative() {
  const { data, error, loading } = useData<FilingsFile>('filings.json')
  const ds = useStatus()?.datasets.find(d => d.id === 'sec-filings')
  const narrow = useNarrow()
  const [co, setCo] = useState('All')
  const [form, setForm] = useState('All')
  const [cat, setCat] = useState('All')
  const [week, setWeek] = useState<string | null>(null)
  const [pick, setPick] = useState<string | null>(null)
  const [group, setGroup] = useState<'company' | 'layer'>('company')
  const events = data?.events ?? []
  const companies = [...new Set(events.map(e => e.ticker))].sort()
  const base = events.filter(e => (co === 'All' || e.ticker === co) && (form === 'All' || e.form === form) && (cat === 'All' || categoriesOf(e).includes(cat)))
  const inWeek = (e: Filing) => !week || weekStart(e.filed) === week
  const list = base.filter(inWeek)
  const chosen = events.find(e => evKey(e) === pick)
  const to = data ? [data.retrievedAt.slice(0, 10), ...events.map(e => e.filed)].sort().pop() as string : ''
  const sel = (label: string, value: string, set: (v: string) => void, opts: string[]) => (
    <label>{label}<select value={value} onChange={e => set(e.target.value)}><option>All</option>{opts.map(o => <option key={o}>{o}</option>)}</select></label>
  )
  return (
    <section className="first">
      <h1>The Narrative</h1>
      <p className="lede">The Market Intelligence Timeline: verified events, each with its original source. Today it covers US SEC filings only. A filing’s timing is never presented as causation, and categories come only from official 8-K item numbers.</p>
      {!data ? <p className="mute">{loading ? 'Loading.' : `No filings loaded yet (${error}). They appear after the first successful data refresh.`}</p> : (
        <>
          <details className="pickco" key={narrow ? 'closed' : 'open'} open={!narrow}>
            <summary>Filters ({[co, form, cat].filter(v => v !== 'All').length ? [co, form, cat].filter(v => v !== 'All').join(', ') : 'all filings'})</summary>
            <div className="filters">
              {sel('Company', co, setCo, companies)}
              {sel('Filing type', form, setForm, FORMS)}
              {sel('Category', cat, setCat, CATEGORY_NAMES)}
            </div>
          </details>
          <p className="note">
            {list.length} of {events.length} filings since {data.since}.{ds?.note ? ` This dataset ${ds.note}.` : ''} Retrieved {ago(data.retrievedAt)} from <Link to="/methodology/sources/sec-edgar">SEC EDGAR</Link>.
            {ds && effStatus(ds) === 'STALE' ? ` Showing the last good data${ds.error ? `; the latest refresh failed (${ds.error})` : ''}.` : ''}
          </p>
          <h2>Filings per week</h2>
          <ActivityBars events={base} from={data.since} to={to} picked={week} onPick={setWeek} />
          <p className="note">{week ? <>Showing the week starting {week}. <button className="lnk" onClick={() => setWeek(null)}>Show all weeks</button></> : 'Select a week to list only its filings.'}</p>
          {!narrow && (
            <>
              <h2>Timeline</h2>
              <div className="seg" role="group" aria-label="Group rows by">
                <button aria-pressed={group === 'company'} onClick={() => setGroup('company')}>By company</button>
                <button aria-pressed={group === 'layer'} onClick={() => setGroup('layer')}>By technology layer</button>
              </div>
              <FilingTimeline events={events} visible={e => base.includes(e) && inWeek(e)} selectedKey={pick} onSelect={e => setPick(evKey(e) === pick ? null : evKey(e))} group={group} from={data.since} to={to} />
              <p className="note">{group === 'layer' ? 'Each company appears once, under its primary layer in the technology value chain. Companies the registry does not place in a layer are listed last. ' : ''}Faded markers are filings hidden by the filters above. Select a marker to read the filing.</p>
            </>
          )}
          {chosen && (
            <div className="evcard" role="region" aria-label="Selected filing">
              <Detail e={chosen} />
              <p><Link to={`/company/${chosen.ticker}`}>Open {chosen.ticker} research</Link> <button className="lnk" onClick={() => setPick(null)}>Clear selection</button></p>
            </div>
          )}
          <h2>All filings</h2>
          <ul className="plain">
            {list.map(e => <li key={evKey(e)} className={evKey(e) === pick ? 'pick' : undefined}><Detail e={e} /></li>)}
          </ul>
        </>
      )}
    </section>
  )
}
