import { Link } from 'react-router-dom'
import { PERIODS } from '../config'
import { ago, effStatus, etTime, itemText, useData, useStatus, type FilingsFile } from '../data'
import { retDate } from '../engine'
import { Chg, Tag } from '../ui'
import { ActivityBars, TimeChart } from '../lib/vizcharts'
import { Failed, Loading } from '../lib/page'

interface FxFile { asOf: string; retrievedAt: string; dates: string[]; values: number[] }

export function Fx() {
  const { data, error, loading, reload } = useData<FxFile>('fx.json')
  const ds = useStatus()?.datasets.find(d => d.id === 'fx-usd-inr')
  if (!data) return <section><h2>USD/INR</h2>{loading ? <Loading h={420} label="Loading USD/INR chart" /> : <Failed what="The USD/INR series" error={error} onRetry={reload} />}</section>
  const v = data.values
  const L = v.length - 1
  return (
    <section id="usd-inr">
      <h2>USD/INR</h2>
      <p className="lede"><b>{v[L].toFixed(4)}</b> rupees per US dollar, <Chg r={retDate(data.dates, v, 'Today')} /></p>
      <TimeChart dates={data.dates} values={v} label="USD/INR daily reference rate" unit="INR per USD" decimals={4} />
      <p>{PERIODS.map(p => <span key={p} className="pr">{p} <Chg r={retDate(data.dates, v, p)} /></span>)}</p>
      <p className="src">Source: <Link to="/methodology/sources/frankfurter">Frankfurter</Link>, <Tag s={ds ? effStatus(ds) : 'END-OF-DAY'} />, daily reference rate as of {data.asOf}, retrieved {ago(data.retrievedAt)}. Not live.{ds?.error ? ' The latest refresh failed, so this is the last good data.' : ''} Calendar-day windows, weekends included. <Link to="/methodology/freshness/ledger">Freshness ledger</Link></p>
    </section>
  )
}

export function Changes({ limit = 8 }: { limit?: number }) {
  const { data, error, loading, reload } = useData<FilingsFile>('filings.json')
  if (!data) return loading ? <Loading h={360} label="Loading filings" /> : <Failed what="The filings" error={error} onRetry={reload} />
  return (
    <>
      <ul className="plain">
        {data.events.slice(0, limit).map(e => (
          <li key={e.url}><a href={e.url}>{e.company} filed Form {e.form}</a> <span className="mute">{etTime(e.accepted)}</span><br />{itemText(e)}</li>
        ))}
      </ul>
      <p className="src">Source: <Link to="/methodology/sources/sec-edgar">SEC EDGAR</Link>, retrieved {ago(data.retrievedAt)}. A filing’s timing is not causation. <Link to="/narrative">All filings</Link></p>
    </>
  )
}

export function Activity() {
  const { data, loading } = useData<FilingsFile>('filings.json')
  if (loading && !data) return <Loading h={190} label="Loading filing activity" />
  if (!data || !data.events.length) return null
  const to = [data.retrievedAt.slice(0, 10), ...data.events.map(e => e.filed)].sort().pop() as string
  return (
    <>
      <ActivityBars events={data.events} from={data.since} to={to} />
      <p className="note">{data.events.length} filings by the 21 companies we cover since {data.since}. <Link to="/narrative">Open the timeline</Link></p>
    </>
  )
}
