import { useEffect, useState, type RefObject } from 'react'

export const SITE = 'Global Market Observatory'
// Every page names itself, so browser tabs, history and screen readers say where you are.
export function usePageTitle(title?: string | null) {
  useEffect(() => { document.title = title ? `${title} · ${SITE}` : SITE }, [title])
}

// Close a popover on Escape or on a click outside it.
export function useDismiss(ref: RefObject<HTMLElement | null>, active: boolean, onDismiss: () => void) {
  useEffect(() => {
    if (!active) return
    const click = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) onDismiss() }
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onDismiss() }
    document.addEventListener('mousedown', click)
    document.addEventListener('keydown', key)
    return () => { document.removeEventListener('mousedown', click); document.removeEventListener('keydown', key) }
  }, [ref, active, onDismiss])
}

export const reduceMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

export function BackToTop() {
  const [show, setShow] = useState(false)
  useEffect(() => {
    // On phones the button steps aside while a chart with tappable marks (data-avoid-float) sits under its corner.
    const covered = () => window.innerWidth <= 760 && [...document.querySelectorAll('[data-avoid-float]')].some(el => { const r = el.getBoundingClientRect(); return r.bottom > window.innerHeight - 150 && r.top < window.innerHeight - 40 })
    const on = () => setShow(window.scrollY > 900 && !covered())
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  if (!show) return null
  return <button className="totop" aria-label="Back to top" onClick={() => window.scrollTo({ top: 0, behavior: reduceMotion() ? 'auto' : 'smooth' })}>↑ Top</button>
}

// Copies the address of the current view. State lives in the address, so the link reopens the same view.
export function CopyLink({ label = 'Copy link to this view', url: given }: { label?: string; url?: string }) {
  const [msg, setMsg] = useState('')
  const done = (m: string) => { setMsg(m); setTimeout(() => setMsg(''), 3500) }
  const copy = async () => {
    const url = given ?? window.location.href
    try { await navigator.clipboard.writeText(url); done('Link copied.'); return } catch { /* fall back below */ }
    try {
      const t = document.createElement('textarea')
      t.value = url; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.opacity = '0'
      document.body.appendChild(t); t.select()
      const ok = document.execCommand('copy'); t.remove()
      done(ok ? 'Link copied.' : 'Could not copy. Copy the address from the browser bar.')
    } catch { done('Could not copy. Copy the address from the browser bar.') }
  }
  return <span className="copylink"><button className="tool" onClick={copy}>{label}</button><span className="ok" role="status" aria-live="polite">{msg}</span></span>
}

// A placeholder that keeps the space a chart will fill, so the page does not jump when data arrives.
export function Loading({ h = 240, label = 'Loading' }: { h?: number; label?: string }) {
  return <div className="skel" style={{ height: h }} role="status"><span className="sr-only">{label}</span></div>
}
export function Failed({ what, error, onRetry }: { what: string; error?: string; onRetry?: () => void }) {
  return <p className="mute" role="alert">{what} could not be loaded{error ? ` (${error})` : ''}. It appears after the next successful data refresh. {onRetry && <button className="tool" onClick={onRetry}>Try again</button>}</p>
}

// Jump links for a long page, kept in view while scrolling. Buttons rather than #links, because the address after # is the route.
export function SectionNav({ items }: { items: [string, string][] }) {
  const [on, setOn] = useState(items[0]?.[0])
  const ids = items.map(i => i[0]).join()
  useEffect(() => {
    const list = ids.split(',')
    const upd = () => { let cur = list[0]; for (const id of list) { const el = document.getElementById(id); if (el && el.getBoundingClientRect().top <= 120) cur = id } setOn(cur) }
    upd()
    window.addEventListener('scroll', upd, { passive: true })
    window.addEventListener('resize', upd)
    return () => { window.removeEventListener('scroll', upd); window.removeEventListener('resize', upd) }
  }, [ids])
  const go = (id: string) => { document.getElementById(id)?.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' }); setOn(id) }
  return (
    <nav className="secnav" aria-label="On this page">
      <div className="secnav-in">{items.map(([id, l]) => <button key={id} aria-current={on === id ? 'location' : undefined} onClick={() => go(id)}>{l}</button>)}</div>
    </nav>
  )
}
