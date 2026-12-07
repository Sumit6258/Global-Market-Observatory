import { Link, useLocation } from 'react-router-dom'
import { usePageTitle } from '../lib/page'

const LINKS: [string, string, string][] = [
  ['/', 'Pulse', 'USD/INR and the latest SEC filings'],
  ['/technology', 'Technology and AI', 'The seven layers and a fundamentals map'],
  ['/technology-ecosystem', 'Ecosystem', 'Who operates where in the value chain'],
  ['/narrative', 'Narrative', 'A timeline of SEC filings'],
  ['/companies', 'Companies', 'Research pages for the US and Indian companies we cover'],
  ['/compare', 'Compare', 'Up to four companies over six fiscal years'],
  ['/methodology', 'Methodology', 'Sources, freshness and known limitations'],
]

export default function NotFound() {
  const { pathname } = useLocation()
  usePageTitle('Page not found')
  return (
    <section className="first">
      <h1>Page not found</h1>
      <p className="lede">There is no page at <code>{pathname}</code>. The address may be mistyped or out of date.</p>
      <p><button className="tool" onClick={() => window.dispatchEvent(new Event('gmo:search'))}>Search the site</button></p>
      <ul className="plain">{LINKS.map(([to, t, d]) => <li key={to}><Link to={to}>{t}</Link> <span className="mute">{d}</span></li>)}</ul>
    </section>
  )
}
