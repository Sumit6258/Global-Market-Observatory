import { useEffect, useRef, useState, type ReactNode } from 'react'
import { HashRouter, MemoryRouter, Link, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { LEDGER, brand } from './config'
import { Tag } from './ui'
import { effStatus, useStatus } from './data'
import { BackToTop, useDismiss } from './lib/page'
import Palette from './Palette'
import Pulse from './pages/Pulse'
import Tech from './pages/Tech'
import Narrative from './pages/Narrative'
import Methodology from './pages/Methodology'
import Companies from './pages/Companies'
import Ecosystem from './pages/Ecosystem'
import Company from './pages/Company'
import Compare from './pages/Compare'
import NotFound from './pages/NotFound'
import Watchlist from './pages/Watchlist'
import { useWatchlist } from './lib/watchlist'

// Hash routing keeps direct refreshes working on GitHub Pages. The single-file preview uses in-memory routing.
const R = ({ children }: { children: ReactNode }) => (import.meta.env.VITE_PREVIEW ? <MemoryRouter>{children}</MemoryRouter> : <HashRouter>{children}</HashRouter>)

// A page changes when its first part changes. Selecting a company inside the ecosystem, or a section of the Methodology, is not a new page.
const routeKey = (p: string) => { const s = p.split('/').filter(Boolean); return s[0] === 'company' ? s.slice(0, 2).join('/') : (s[0] ?? '') }
const mac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

function MyNav() {
  const { list } = useWatchlist()
  return <NavLink to="/watchlist">My companies{list.length ? <span className="count"> <span className="sr-only">(</span>{list.length}<span className="sr-only"> pinned)</span></span> : null}</NavLink>
}

function Shell({ children }: { children: ReactNode }) {
  const [dark, setDark] = useState(document.documentElement.dataset.theme === 'dark')
  const st = useStatus()
  const [open, setOpen] = useState(false)
  const [ds, setDs] = useState(false)
  const [pal, setPal] = useState(false)
  const [announce, setAnnounce] = useState('')
  const bar = useRef<HTMLDivElement>(null)
  const dsRef = useRef<HTMLDetailsElement>(null)
  const main = useRef<HTMLElement>(null)
  const first = useRef(true)
  const loc = useLocation()
  const key = routeKey(loc.pathname)
  useDismiss(bar, open, () => setOpen(false))
  useDismiss(dsRef, ds, () => setDs(false))
  // On a new page: back to the top, focus on the content, and the page title announced to screen readers.
  useEffect(() => {
    if (first.current) { first.current = false; return }
    if (key !== 'methodology') window.scrollTo(0, 0) // the Methodology scrolls to its own sections
    main.current?.focus({ preventScroll: true })
    setAnnounce(document.title)
  }, [key])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      const typing = !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPal(p => !p) }
      else if (e.key === '/' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); setPal(true) }
    }
    const show = () => setPal(true)
    window.addEventListener('keydown', onKey)
    window.addEventListener('gmo:search', show)
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('gmo:search', show) }
  }, [])
  const toggle = () => {
    const t = dark ? 'light' : 'dark'
    document.documentElement.dataset.theme = t
    try { localStorage.setItem('theme', t) } catch { /* storage unavailable */ }
    setDark(!dark)
  }
  return (
    <>
      <button className="skip" onClick={() => { const m = document.getElementById('main'); m?.focus(); m?.scrollIntoView() }}>Skip to main content</button>
      <div className="demo-bar" role="status">
        {DEMO ? 'Demo build. Every figure is a synthetic fixture, not market data. ' : 'This site’s data is end of day or older, refreshed on a schedule. TradingView panels label their own delays. '}<Link to={DEMO ? '/methodology/limitations/no-live-data' : '/methodology/freshness/ledger'}>{DEMO ? 'Why' : 'Freshness ledger'}</Link>
      </div>
      <header className="top">
        <div className="wrap bar" ref={bar}>
          <Link className="brand" to="/">{brand.name}</Link>
          <button className="menu" aria-expanded={open} aria-controls="nav" onClick={() => setOpen(!open)}>Menu</button>
          <nav id="nav" aria-label="Primary" className={open ? 'open' : ''} onClick={() => setOpen(false)}>
            <NavLink to="/" end>Pulse</NavLink>
            <NavLink to="/technology">Technology and AI</NavLink>
            <NavLink to="/technology-ecosystem">Ecosystem</NavLink>
            <NavLink to="/narrative">Narrative</NavLink>
            <NavLink to="/companies">Companies</NavLink>
            <NavLink to="/compare">Compare</NavLink>
            <MyNav />
          </nav>
          <div className="util">
            <button className="search-btn icon" onClick={() => setPal(true)} title={`Search (${mac ? '⌘K' : 'Ctrl K'})`} aria-keyshortcuts={mac ? 'Meta+K' : 'Control+K'}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M15.5 15.5L21 21" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg><span className="lbl">Search</span>
            </button>
            <Link to="/methodology">Methodology</Link>
            <details className="ds" ref={dsRef} open={ds} onToggle={e => setDs((e.target as HTMLDetailsElement).open)}>
              <summary aria-label="Data status">{DEMO ? <Tag /> : <span className="tag">DATA STATUS</span>}</summary>
              <div className="pop">
                {(st?.datasets ?? []).map(r => <div className="prow" key={r.id}><span>{r.name}{r.error ? ' (refresh failed)' : ''}</span><Tag s={effStatus(r)} /></div>)}{DEMO && LEDGER.map(r => <div className="prow" key={r.ds}><span>{r.ds}</span><Tag s={r.st} /></div>)}{!st && <p className="mute">Status not available yet.</p>}
                <Link to="/methodology/freshness/ledger" onClick={() => setDs(false)}>Open the full ledger</Link>
              </div>
            </details>
            <button className="icon" onClick={toggle} aria-pressed={dark} title="Dark theme"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" /></svg><span className="lbl">Dark theme</span></button>
          </div>
        </div>
      </header>
      <main id="main" ref={main} tabIndex={-1} className="wrap">{children}</main>
      <div className="sr-only" role="status" aria-live="polite">{announce}</div>
      <BackToTop />
      {pal && <Palette onClose={() => setPal(false)} />}
      <footer>
        <div className="wrap">
          <p><Link to="/methodology">Methodology and Data Sources</Link>, <Link to="/methodology/sources/registry">Data sources</Link>, <Link to="/methodology/freshness/ledger">Data freshness</Link>, <Link to="/methodology/baskets/method">Basket methodology</Link>, <Link to="/methodology/metrics/defs">Metric definitions</Link>, <Link to="/methodology/charts/interaction">Charts and interaction</Link>, <Link to="/methodology/limitations/register">Known limitations</Link>, <Link to="/methodology/attribution/licences">Attribution</Link></p>
          <p>This platform is for financial information and research. It is not individualized investment advice.</p>
        </div>
      </footer>
    </>
  )
}

export default function App() {
  return (
    <R>
      <Shell>
        <Routes>
          <Route path="/" element={<Pulse />} />
          <Route path="/technology" element={<Tech />} />
          <Route path="/technology-ecosystem/*" element={<Ecosystem />} />
          <Route path="/narrative" element={<Narrative />} />
          <Route path="/companies" element={<Companies />} />
          <Route path="/company/:ticker" element={<Company />} />
          <Route path="/compare" element={<Compare />} />
          <Route path="/watchlist" element={<Watchlist />} />
          <Route path="/methodology" element={<Methodology />} />
          <Route path="/methodology/:kind/:id" element={<Methodology />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Shell>
    </R>
  )
}
