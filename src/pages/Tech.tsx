import { useState } from 'react'
import { Link } from 'react-router-dom'
import { BASKETS, PERIODS } from '../config'
import { basket, ret } from '../engine'
import { Chg, SourceLine, Spark, Tag } from '../ui'
import Fundamentals from './Fundamentals'
import { FundMapSection } from './Compare'
import { LAYER_LINKS } from '../data/technology-ecosystem'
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
          <p className="lede">Baskets need real price history, so they are switched off until a licensed price source is connected. Their definitions are on <Link to="/methodology/baskets/method">the methodology page</Link>.</p>
        </section>
      )}
    </>
  )
}
