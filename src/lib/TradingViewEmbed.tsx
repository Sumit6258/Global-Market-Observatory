import { useEffect, useRef, useState } from 'react'
import { KIND_LABEL, invalidSymbols, kindsOf, scriptUrl, tvConfig, type TVTheme, type TVWidget } from './tradingview'

const themeNow = (): TVTheme => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light')

// One TradingView widget. It loads only when it comes near the viewport, keeps its height reserved so nothing jumps,
// follows the site's light and dark theme, and says so plainly if TradingView cannot be reached. TradingView's own
// attribution link is always shown under the widget, as their free terms require.
export function TradingViewEmbed({ widget, height, label }: { widget: TVWidget; height: number; label: string }) {
  const box = useRef<HTMLDivElement>(null)
  const host = useRef<HTMLDivElement>(null)
  const [near, setNear] = useState(false)
  const [theme, setTheme] = useState<TVTheme>(themeNow)
  const [state, setState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle')
  const bad = invalidSymbols(widget)
  const key = JSON.stringify(widget)

  // Lazy load: start when the box is within 300 px of the viewport. Without IntersectionObserver, load at once.
  useEffect(() => {
    const el = box.current
    if (!el || near) return
    if (typeof IntersectionObserver === 'undefined') { setNear(true); return }
    const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { setNear(true); io.disconnect() } }, { rootMargin: '300px 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [near])

  // Follow the site theme, which is set as data-theme on the html element.
  useEffect(() => {
    const mo = new MutationObserver(() => setTheme(themeNow()))
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    return () => mo.disconnect()
  }, [])

  useEffect(() => {
    const el = host.current
    if (!near || !el || bad.length) return
    setState('loading')
    el.innerHTML = ''
    const inner = document.createElement('div')
    inner.className = 'tradingview-widget-container__widget'
    el.appendChild(inner)
    const s = document.createElement('script')
    s.src = scriptUrl(widget)
    s.async = true
    s.type = 'text/javascript'
    s.text = JSON.stringify(tvConfig(widget, theme, height))
    s.onerror = () => setState('error')
    el.appendChild(s)
    // TradingView draws an iframe once it has loaded. If none appears in 15 seconds, show the unavailable state.
    const mo = new MutationObserver(() => { if (el.querySelector('iframe')) { setState('ready'); mo.disconnect() } })
    mo.observe(el, { childList: true, subtree: true })
    const t = window.setTimeout(() => { if (!el.querySelector('iframe')) setState('error') }, 15000)
    return () => { mo.disconnect(); window.clearTimeout(t); el.innerHTML = '' }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [near, theme, key, height])

  const kinds = kindsOf(widget).map(k => KIND_LABEL[k])
  return (
    <figure className="tv" aria-label={label} data-avoid-float="">
      <div ref={box} className="tv-box" style={{ minHeight: height }}>
        <div ref={host} className="tradingview-widget-container" style={{ height }} />
        {bad.length > 0 && <p className="unavail tv-msg" role="note"><b>Not shown.</b> {bad.join(', ')} is not on an exchange that TradingView offers in free widgets.</p>}
        {state === 'error' && <p className="unavail tv-msg" role="note"><b>TradingView could not be reached.</b> This panel is drawn by TradingView, not by this site, and needs their service to be available. Nothing is shown in its place.</p>}
        {state !== 'ready' && state !== 'error' && !bad.length && <p className="tv-wait mute" aria-hidden="true">Loading TradingView…</p>}
      </div>
      <figcaption className="tv-cap">
        <span className="tradingview-widget-copyright"><a href="https://www.tradingview.com/" rel="noopener nofollow" target="_blank">Track all markets on TradingView</a></span>
        <span className="mute"> · Prices shown here are TradingView’s ({kinds.join(', ')}), drawn in their widget. This site does not store, compute or check them.</span>
      </figcaption>
    </figure>
  )
}
