import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BASKETS, PERIODS } from '../config'
import { basket, ret } from '../engine'
import { Chg, SourceLine, Spark } from '../ui'
import Fundamentals from './Fundamentals'
import { FundMapSection } from './Compare'
import { ENTITIES, LAYERS, LAYER_LINKS } from '../data/technology-ecosystem'
import { useData, type FundFile } from '../data'
import { LAYER_MEASURES, MIN_FOR_MEDIAN, layerStrips } from '../lib/viz'
import { LayerStrips } from '../lib/vizcharts'
import { companyPath, show } from '../lib/statement'
import { useQueryParam } from '../lib/urlstate'
import { downloadText, toCsv } from '../lib/csv'
import { coverage, registryStats } from '../lib/ecosystem'
import { usePageTitle } from '../lib/page'

const NAV: [string, string][] = [['Value chain map', '/technology-ecosystem'], ['Industry exploration', '/technology-ecosystem?view=industry'], ['Company directory', '/technology-ecosystem?view=directory'], ['Company research', '/companies']]

export default function Tech() {
  const [hl, setHl] = useState<string | null>(null) // a company shared by the map and the table
  usePageTitle('Technology and AI')
  const s = registryStats()
  const cov = coverage()
  const max = Math.max(...cov.map(l => l.entities))
  return (
    <>
      <section className="first">
        <h1>Technology and AI Intelligence</h1>
        <p className="lede">An interactive exploration of how the global technology industry is structured, from chips to services. Choose a layer to see who operates in it and how the layers connect.</p>
        <nav className="subnav" aria-label="Technology sections">{NAV.map(([t, to]) => <Link key={to} to={to}>{t}</Link>)}</nav>
        <ol className="fchart" aria-label="The seven technology layers">
          {cov.map(l => (
            <li key={l.layer.n}>
              <Link to={`/technology-ecosystem?layer=${l.layer.n}`} className="fc-row">
                <span className="fc-n">{l.layer.n}</span>
                <span className="fc-main"><b>{l.layer.name}</b><span className="mute">{l.layer.summary}</span></span>
                <span className="fc-bar" aria-hidden="true"><i style={{ width: `${(l.entities / max) * 100}%` }} /></span>
                <span className="fc-count">{l.entities} companies</span>
              </Link>
              {LAYER_LINKS.filter(k => k.from === l.layer.n && k.to === l.layer.n + 1).map(k => <p key={k.to} className="rail">General dependency, not a company relationship: {k.text}</p>)}
            </li>
          ))}
        </ol>
        <p className="note">Bar length is the number of companies the registry covers in a layer. It is registry coverage, not market size. {s.entities} companies in total, and a company with several roles appears in each of its layers. {s.checkedMemberships} of {s.memberships} role classifications and {s.checkedRelations} of {s.relations} relationships are checked against a source. <Link to="/methodology/coverage/matrix">Coverage</Link></p>
      </section>

      <FundMapSection highlight={hl} onHighlight={setHl} />

      <LayerFundamentals />

      <Fundamentals hl={hl} onHl={setHl} />

      {DEMO && <section>
        <h2>Technology Performance Baskets</h2>
        <p className="lede">Custom analytical baskets, not official indices. Equal-weighted and normalised to 100, here built on DEMO series.</p>
        <div className="cols">
          {BASKETS.map(b => {
            const c = basket(b.members)
            return (
              <div key={b.id}>
                <h3>{b.name} <span className="tag demo">Custom basket</span></h3>
                {c ? (
                  <>
                    <div className="sp"><Spark v={c.series.v} /></div>
                    <p>{PERIODS.map(p => <span key={p} className="pr">{p} <Chg r={ret(c.series, p)} /></span>)}</p>
                    <p className="note">{b.members.length} constituents, coverage {(c.coverage * 100).toFixed(0)}%. <Link to={`/methodology/baskets/${b.id}`}>Methodology</Link></p>
                  </>
                ) : <p>No value is published: coverage is below the threshold.</p>}
              </div>
            )
          })}
        </div>
        <SourceLine />
      </section>}
      {!DEMO && (
        <section>
          <h2>Technology Performance Baskets</h2>
          <p className="lede">Baskets need a price history this site can calculate with, and it holds none (TradingView widgets display prices but cannot be read), so they are switched off. Their definitions are on <Link to="/methodology/baskets/method">the methodology page</Link>.</p>
        </section>
      )}
    </>
  )
}

// How the covered companies in each layer are doing, from their latest annual reports. Ratios only.
function LayerFundamentals() {
  const fu = useData<FundFile>('fundamentals.json')
  const [lm, setLm] = useQueryParam('lm')
  const navigate = useNavigate()
  const key = LAYER_MEASURES.some(([k]) => k === lm) ? lm : 'operatingMargin'
  const label = LAYER_MEASURES.find(([k]) => k === key)?.[1] ?? 'Operating margin'
  if (!fu.data) return null
  const rows = layerStrips(LAYERS, ENTITIES, fu.data.companies, key)
  const missing = [...new Set(rows.flatMap(r => r.missing))]
  const empty = rows.filter(r => !r.points.length).map(r => r.name)
  const fmt = (v: number) => show(v, 'pct')
  const csv = () => downloadText(`layer-fundamentals_${key}.csv`, toCsv([['Layer', 'Layer name', 'Ticker', 'Company', `${label} (fraction, 0.25 = 25%)`, 'Fiscal year end', 'Layer median'], ...rows.flatMap(r => r.points.map(p => [r.n, r.name, p.ticker, p.company, p.v, p.fy, r.median ?? '']))]))
  return (
    <section aria-labelledby="layer-fund-h" id="layer-fundamentals">
      <h2 id="layer-fund-h">Fundamentals by layer</h2>
      <p className="lede">How the companies we cover in each layer of the value chain are doing, from their latest annual reports.</p>
      <div className="toolbar">
        <div className="seg" role="group" aria-label="Measure">{LAYER_MEASURES.map(([k, l]) => <button key={k} aria-pressed={k === key} onClick={() => setLm(k === 'operatingMargin' ? '' : k)}>{l}</button>)}</div>
        <button className="tool" onClick={csv}>Download CSV</button>
      </div>
      <LayerStrips rows={rows} label={label} fmt={fmt} axis={v => `${Math.round(v * 100)}%`} onOpen={t => navigate(companyPath(t))} />
      <p className="note">Each dot is a covered company with a core role in the layer (from the <Link to="/technology-ecosystem">ecosystem registry</Link>), so a company with core roles in several layers appears in each. The tick is the median, shown from {MIN_FOR_MEDIAN} companies up. Each company’s latest fiscal year is used, and those years end on different dates. These are ratios, so companies reporting in rupees and dollars share the scale.{missing.length ? ` Not reported for ${label.toLowerCase()}: ${missing.join(', ')}.` : ''}{empty.length ? ` No covered company yet: ${empty.join(', ')}.` : ''} <Link to="/methodology/metrics/defs">Definitions</Link></p>
    </section>
  )
}
