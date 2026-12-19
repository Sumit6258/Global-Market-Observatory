import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ENTITIES, LAYERS } from '../data/technology-ecosystem'
import type { Filing, FundCo } from '../data'
import type { PolicyEvent } from '../data/policy-events'
import { RANGES, bubblePoints, customSpan, formGroup, layerGroups, measure, nearestIndex, nextInDirection, niceTicks, rangeIndices, weekBuckets, type Dir, type Range, type Spot, type YearChangeRow, GROUP_NAME, type LayerRow } from './viz'
import { downloadText, toCsv } from './csv'
import { CopyLink } from './page'
import { useQueryParam } from './urlstate'
import { show } from './statement'

// Charts are drawn at the real pixel width of their container, so text stays readable on a phone.
export function useWidth() {
  const ref = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(640)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const set = () => setW(Math.max(280, Math.floor(el.getBoundingClientRect().width)))
    set()
    const ro = new ResizeObserver(set)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, w] as const
}
export function useNarrow(px = 900) {
  const q = `(max-width: ${px}px)`
  const [m, set] = useState(() => matchMedia(q).matches)
  useEffect(() => { const mq = matchMedia(q); const on = () => set(mq.matches); mq.addEventListener('change', on); return () => mq.removeEventListener('change', on) }, [q])
  return m
}
const dfmt = (t: number, long: boolean) => new Date(t).toLocaleDateString('en-GB', long ? { month: 'short', year: 'numeric', timeZone: 'UTC' } : { day: 'numeric', month: 'short', timeZone: 'UTC' })
const full = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })

const signed = (v: number, d = 2) => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(d)}`
const ARROWS: Record<string, Dir> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' }

export function TimeChart({ dates, values, label, unit, decimals = 2 }: { dates: string[]; values: number[]; label: string; unit: string; decimals?: number }) {
  const [box, w] = useWidth()
  const hint = useId()
  // The range, including a zoomed period, is kept in the address: r=6M or r=2026-03-02_2026-05-04.
  const [rq, setRq] = useQueryParam('r', '1Y')
  const [hover, setHover] = useState<number | null>(null)
  const [sel, setSel] = useState<[number, number] | null>(null)
  const drag = useRef<number | null>(null)
  const span = useMemo(() => customSpan(dates, rq), [dates, rq])
  const range: Range = (RANGES as string[]).includes(rq) ? (rq as Range) : '1Y'
  const idx = useMemo(() => (span ? dates.map((_, i) => i).slice(span[0], span[1] + 1) : rangeIndices(dates, range)), [dates, range, span])
  const h = w < 520 ? 240 : 320
  const m = { l: 58, r: 14, t: 14, b: 28 }
  const pw = w - m.l - m.r, ph = h - m.t - m.b
  if (!idx.length) return null
  const xs = idx.map(i => Date.parse(`${dates[i]}T00:00:00Z`)), ys = idx.map(i => values[i])
  const t0 = xs[0], t1 = xs[xs.length - 1], last = ys.length - 1
  const { ticks, lo, hi } = niceTicks(Math.min(...ys), Math.max(...ys), 4)
  const X = (t: number) => m.l + (t1 === t0 ? 0 : ((t - t0) / (t1 - t0)) * pw)
  const Y = (v: number) => m.t + ((hi - v) / (hi - lo)) * ph
  const line = ys.map((v, k) => `${k ? 'L' : 'M'}${X(xs[k]).toFixed(1)},${Y(v).toFixed(1)}`).join('')
  const cur = Math.min(hover ?? last, last)
  const hiI = ys.indexOf(Math.max(...ys)), loI = ys.indexOf(Math.min(...ys))
  const long = t1 - t0 > 400 * 864e5
  const xt = [0, 1, 2, 3, 4].map(k => t0 + ((t1 - t0) * k) / 4)
  const selOk = !!sel && sel[0] <= last && sel[1] <= last && sel[0] !== sel[1]
  const sa = selOk ? Math.min(sel![0], sel![1]) : 0, sb = selOk ? Math.max(sel![0], sel![1]) : 0
  const mz = selOk ? measure(dates, values, idx[sa], idx[sb]) : null
  const at = (e: React.PointerEvent<SVGRectElement>) => { const r = e.currentTarget.getBoundingClientRect(); return nearestIndex(xs, t0 + ((e.clientX - r.left) / r.width) * (t1 - t0)) }
  const down = (e: React.PointerEvent<SVGRectElement>) => { const k = at(e); drag.current = k; setSel([k, k]); setHover(k); try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* not capturable */ } }
  const move = (e: React.PointerEvent<SVGRectElement>) => { const k = at(e); setHover(k); if (drag.current !== null) setSel([drag.current, k]) }
  const up = (e: React.PointerEvent<SVGRectElement>) => { if (drag.current === null) return; const a = drag.current; drag.current = null; const k = at(e); setSel(Math.abs(k - a) < 2 ? null : [a, k]) }
  const pick = (r: Range) => { setRq(r); setSel(null); setHover(null) }
  const zoomIn = () => { if (!mz) return; setRq(`${mz.from}_${mz.to}`); setSel(null); setHover(null) }
  const key = (e: React.KeyboardEvent) => {
    const go = (n: number) => { const c = Math.min(last, Math.max(0, n)); setHover(c); return c }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { const c = go(cur + (e.key === 'ArrowLeft' ? -1 : 1)); if (e.shiftKey) setSel(s => [s && s[0] <= last ? s[0] : cur, c]) }
    else if (e.key === 'Home') go(0); else if (e.key === 'End') go(last)
    else if (e.key === 'Enter') { if (!selOk) return; zoomIn() }
    else if (e.key === 'Escape') { if (sel) setSel(null); else setHover(null) }
    else return
    e.preventDefault()
  }
  const exportCsv = () => downloadText(`usd-inr_${dates[idx[0]]}_to_${dates[idx[last]]}.csv`, toCsv([['Date', `${label} (${unit})`], ...idx.map(i => [dates[i], values[i]])]))
  const tx = X(xs[cur]), flip = tx > w - 170
  return (
    <div className="tchart" ref={box}>
      <div className="seg" role="group" aria-label="Time range">{RANGES.map(r => <button key={r} aria-pressed={!span && range === r} onClick={() => pick(r)}>{r}</button>)}</div>
      {span && <span className="zoomed">Zoomed to {full(dates[idx[0]])} to {full(dates[idx[last]])} <button className="tool" onClick={() => pick('1Y')}>Reset zoom</button></span>}
      <svg width={w} height={h} role="img" tabIndex={0} aria-describedby={hint} aria-label={`${label}, ${dates[idx[0]]} to ${dates[idx[last]]}. Use the arrow keys to read values.`} onKeyDown={key} onBlur={() => setHover(null)}>
        {ticks.map(t => <g key={t}><line x1={m.l} x2={w - m.r} y1={Y(t)} y2={Y(t)} className="grid" /><text x={m.l - 8} y={Y(t) + 4} textAnchor="end" className="ax">{t.toFixed(decimals > 2 ? 1 : decimals)}</text></g>)}
        {xt.map((t, k) => <text key={k} x={Math.min(Math.max(X(t), m.l + 18), w - m.r - 18)} y={h - 8} textAnchor="middle" className="ax">{dfmt(t, long)}</text>)}
        {selOk && <rect x={X(xs[sa])} y={m.t} width={Math.max(1, X(xs[sb]) - X(xs[sa]))} height={ph} className="selband" />}
        <path d={`${line}L${X(t1)},${m.t + ph}L${X(t0)},${m.t + ph}Z`} className="area" />
        <path d={line} className="ln" />
        <circle cx={X(xs[hiI])} cy={Y(ys[hiI])} r="3.5" className="dotx" /><circle cx={X(xs[loI])} cy={Y(ys[loI])} r="3.5" className="dotx" />
        {selOk && [sa, sb].map(k => <circle key={k} cx={X(xs[k])} cy={Y(ys[k])} r="4.5" className="dot" />)}
        {hover !== null && !(drag.current !== null) && <g><line x1={tx} x2={tx} y1={m.t} y2={m.t + ph} className="cross" /><circle cx={tx} cy={Y(ys[cur])} r="5" className="dot" />
          <g transform={`translate(${flip ? tx - 156 : tx + 10},${m.t + 6})`}><rect width="146" height="40" className="tip" /><text x="8" y="16" className="tipt">{full(dates[idx[cur]])}</text><text x="8" y="33" className="tipv">{ys[cur].toFixed(decimals)} {unit}</text></g></g>}
        <rect x={m.l} y={m.t} width={pw} height={ph} fill="transparent" style={{ touchAction: 'pan-y', cursor: 'crosshair', userSelect: 'none' }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { drag.current = null }} onPointerLeave={() => { if (drag.current === null) setHover(null) }} />
      </svg>
      {mz ? (
        <p className="readout" role="status" aria-live="polite">Selected {full(mz.from)} to {full(mz.to)}: {mz.v0.toFixed(decimals)} to {mz.v1.toFixed(decimals)} {unit}, {signed(mz.change * 100)}% ({signed(mz.diff, decimals)} {unit}) over {mz.days} days.</p>
      ) : (
        <p className="readout" role="status" aria-live="polite">{full(dates[idx[cur]])}: {ys[cur].toFixed(decimals)} {unit}. Range {dates[idx[0]]} to {dates[idx[last]]}: {((ys[last] / ys[0] - 1) * 100).toFixed(2)}% change, high {ys[hiI].toFixed(decimals)} ({full(dates[idx[hiI]])}), low {ys[loI].toFixed(decimals)} ({full(dates[idx[loI]])}).</p>
      )}
      <div className="toolbar">
        {selOk && <><button className="tool" onClick={zoomIn}>Zoom to selection</button><button className="tool" onClick={() => setSel(null)}>Clear selection</button></>}
        <button className="tool" onClick={exportCsv}>Download CSV</button>
        <CopyLink />
      </div>
      <p className="note" id={hint}>Drag across the chart to measure a period, then zoom in. With the keyboard, the arrow keys read values, Shift with an arrow selects a period, Enter zooms and Escape clears.</p>
    </div>
  )
}

export function ActivityBars({ events, from, to, picked, onPick }: { events: { filed: string; form: string }[]; from: string; to: string; picked?: string | null; onPick?: (week: string | null) => void }) {
  const [box, w] = useWidth()
  const [fi, setFi] = useState<number | null>(null)
  const refs = useRef<(SVGGElement | null)[]>([])
  const weeks = weekBuckets(events, from, to)
  const max = Math.max(1, ...weeks.map(b => b.total))
  const h = 150, m = { l: 26, r: 6, t: 10, b: 24 }
  const bw = (w - m.l - m.r) / weeks.length, ph = h - m.t - m.b
  const Y = (n: number) => m.t + ph - (n / max) * ph
  const tab = Math.min(fi ?? weeks.length - 1, weeks.length - 1)
  const toggle = (week: string) => onPick?.(picked === week ? null : week)
  // One tab stop for all the bars. The arrow keys move between weeks.
  const kb = (e: React.KeyboardEvent, i: number) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(weeks[i].week); return }
    const n = e.key === 'ArrowLeft' ? i - 1 : e.key === 'ArrowRight' ? i + 1 : e.key === 'Home' ? 0 : e.key === 'End' ? weeks.length - 1 : null
    if (n === null) return
    e.preventDefault()
    const c = Math.min(weeks.length - 1, Math.max(0, n)); setFi(c); refs.current[c]?.focus()
  }
  return (
    <div className="abars" ref={box}>
      <svg width={w} height={h} role="group" aria-label="Filings per week, stacked by form type">
        {[0, max].map(t => <g key={t}><line x1={m.l} x2={w - m.r} y1={Y(t)} y2={Y(t)} className="grid" /><text x={m.l - 6} y={Y(t) + 4} textAnchor="end" className="ax">{t}</text></g>)}
        {weeks.map((b, i) => {
          let acc = 0
          return (
            <g key={b.week} ref={el => { refs.current[i] = el }} className={`wk${picked === b.week ? ' on' : ''}`} role={onPick ? 'button' : undefined} tabIndex={onPick ? (i === tab ? 0 : -1) : undefined} aria-pressed={onPick ? picked === b.week : undefined}
              aria-label={`Week of ${full(b.week)}: ${b.total} filings (${b['8-K']} ${GROUP_NAME['8-K']}, ${b['10-Q']} ${GROUP_NAME['10-Q']}, ${b['10-K']} ${GROUP_NAME['10-K']})`}
              onClick={() => toggle(b.week)} onFocus={() => setFi(i)} onKeyDown={e => kb(e, i)}>
              <title>{`Week of ${full(b.week)}: ${b.total} filings`}</title>
              <rect x={m.l + i * bw} y={m.t} width={bw} height={ph} className="hit" />
              {(['8-K', '10-Q', '10-K'] as const).map(k => { const y0 = Y(acc + b[k]); const hh = (b[k] / max) * ph; acc += b[k]; return b[k] ? <rect key={k} x={m.l + i * bw + bw * 0.15} y={y0} width={bw * 0.7} height={hh} className={`f${k.replace('-', '')}`} /> : null })}
            </g>
          )
        })}
        {weeks.map((b, i) => (i % Math.ceil(weeks.length / 5) === 0 ? <text key={b.week} x={m.l + i * bw + bw / 2} y={h - 6} textAnchor="middle" className="ax">{dfmt(Date.parse(`${b.week}T00:00:00Z`), false)}</text> : null))}
      </svg>
      <p className="keyrow"><span><i className="sw f8K" /> {GROUP_NAME['8-K']}</span><span><i className="sw f10Q" /> {GROUP_NAME['10-Q']}</span><span><i className="sw f10K" /> {GROUP_NAME['10-K']}</span><span className="mute">Amendments count with their form. Bars show filings per week.{onPick ? ' Tab into the bars, then use the left and right arrow keys.' : ''}</span></p>
    </div>
  )
}

const evKey = (e: Filing) => e.accession ?? e.url
export { evKey }

export function FilingTimeline({ events, visible, selectedKey, onSelect, group, from, to }: { events: Filing[]; visible: (e: Filing) => boolean; selectedKey?: string | null; onSelect: (e: Filing) => void; group: 'company' | 'layer'; from: string; to: string }) {
  const [box, w] = useWidth()
  const svgRef = useRef<SVGSVGElement>(null)
  const [focusId, setFocusId] = useState<string | null>(null)
  const [info, setInfo] = useState('')
  const tickers = [...new Set(events.map(e => e.ticker))].sort()
  const layerOf = (t: string) => ENTITIES.find(x => x.research === t)?.memberships[0].layer ?? 0
  const groups = group === 'layer' ? layerGroups(tickers, layerOf, LAYERS) : [{ head: '', tickers }]
  // Phones get a tighter label column and rows.
  const tight = w < 600
  const L = tight ? 58 : 66, R = tight ? 8 : 12, T = 26, RH = tight ? 28 : 30, HH = 22
  const t0 = Date.parse(`${from}T00:00:00Z`), t1 = Date.parse(`${to}T00:00:00Z`) + 864e5
  const X = (t: number) => L + ((t - t0) / (t1 - t0)) * (w - L - R)
  const weeksT: number[] = []
  // Ticks fall on whole weeks, spaced so labels stay about 52 px apart whatever the window length and screen width.
  const stepDays = Math.max(7, Math.ceil((((t1 - t0) / 864e5) * 52) / Math.max(1, w - L - R) / 7) * 7)
  for (let t = t0; t <= t1; t += stepDays * 864e5) weeksT.push(t)
  // Each filing keeps its exact date. Within a company's row, a filing takes the first lane in which it sits at least
  // MIN px after the previous marker; same-day filings therefore get lanes of their own. A row grows only when it needs
  // more lanes than fit, so markers never overlap and every one can be selected with a pointer, even over a long window.
  const MIN = 10, LANE = 10
  const laneOf = new Map<Filing, number>(), lanes = new Map<string, number>()
  for (const t of tickers) {
    const inRow = events.filter(e => e.ticker === t).map(e => ({ e, cx: X(Date.parse(`${e.filed}T12:00:00Z`)) })).sort((a, b) => a.cx - b.cx || a.e.accepted.localeCompare(b.e.accepted))
    const last: number[] = []
    for (const { e, cx } of inRow) {
      let k = last.findIndex(x => cx - x >= MIN)
      if (k < 0) { k = last.length; last.push(cx) } else last[k] = cx
      laneOf.set(e, k)
    }
    lanes.set(t, Math.max(1, last.length))
  }
  const rowH = (t: string) => Math.max(RH, (lanes.get(t) ?? 1) * LANE + 10)
  let y = T
  const rows: { ticker?: string; head?: string; y: number; h: number }[] = []
  for (const g of groups) { if (g.head) { rows.push({ head: g.head, y, h: HH }); y += HH } for (const t of g.tickers) { const rh = rowH(t); rows.push({ ticker: t, y, h: rh }); y += rh } }
  const h = y + 8
  const marks = events.flatMap(e => {
    const row = rows.find(r => r.ticker === e.ticker)
    if (!row) return []
    const n = lanes.get(e.ticker) ?? 1, k = laneOf.get(e) ?? 0
    return [{ e, key: evKey(e), cx: X(Date.parse(`${e.filed}T12:00:00Z`)), cy: row.y + row.h / 2 + (k - (n - 1) / 2) * LANE, lane: k, ry: n > 1 ? LANE / 2 : 11, label: `${e.company} filed Form ${e.form} on ${full(e.filed)}` }]
  })
  // A tap target is as wide as half the gap to the nearest marker in the same lane (at most 11 px), so targets never overlap.
  const rx = new Map(marks.map(m => [m.key, Math.max(MIN / 2, Math.min(11, ...marks.filter(o => o !== m && o.e.ticker === m.e.ticker && o.lane === m.lane).map(o => Math.abs(o.cx - m.cx) / 2)))]))
  const spots: Spot[] = marks.map(m => ({ id: m.key, x: m.cx, y: m.cy, row: m.e.ticker }))
  const first = [...marks].sort((a, b) => a.cy - b.cy || a.cx - b.cx)[0]?.key
  const tabId = marks.some(m => m.key === focusId) ? focusId : marks.some(m => m.key === selectedKey) ? selectedKey : first
  const go = (id: string) => { setFocusId(id); svgRef.current?.querySelector<SVGGElement>(`[data-id="${CSS.escape(id)}"]`)?.focus() }
  // One tab stop for the whole timeline. Arrow keys move between filings, Home and End jump to the ends of a row.
  const kb = (ev: React.KeyboardEvent, m: (typeof marks)[number]) => {
    if (ev.key in ARROWS) { ev.preventDefault(); const n = nextInDirection(spots, m.key, ARROWS[ev.key], true); if (n) go(n) }
    else if (ev.key === 'Home' || ev.key === 'End') { ev.preventDefault(); const row = marks.filter(x => x.e.ticker === m.e.ticker).sort((a, b) => a.cx - b.cx); go((ev.key === 'Home' ? row[0] : row[row.length - 1]).key) }
    else if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); onSelect(m.e) }
    else if (ev.key === 'Escape' && selectedKey === m.key) { ev.preventDefault(); onSelect(m.e) }
  }
  return (
    <div className="timeline" ref={box} data-avoid-float="">
      <svg ref={svgRef} width={w} height={h} role="group" aria-label="Filing timeline: one row per company, one marker per filing. Use the arrow keys to move between filings.">
        {weeksT.map(t => <g key={t}><line x1={X(t)} x2={X(t)} y1={T - 6} y2={h - 6} className="grid" /><text x={X(t)} y={14} textAnchor="middle" className="ax">{dfmt(t, false)}</text></g>)}
        {rows.map((r, i) => r.head ? <text key={i} x={4} y={r.y + 15} className="lh">{r.head}</text> : <g key={i}><line x1={L} x2={w - R} y1={r.y + r.h / 2} y2={r.y + r.h / 2} className="row" /><text x={L - 8} y={r.y + r.h / 2 + 4} textAnchor="end" className="tk">{r.ticker}</text></g>)}
        {marks.map(mk => {
          const { e, cx, cy, ry } = mk
          const g = formGroup(e.form), amend = e.form.endsWith('/A'), on = mk.key === selectedKey
          const cls = `mk ${g === '8-K' ? 'k8' : g === '10-Q' ? 'kq' : 'kk'}${amend ? ' am' : ''}${visible(e) ? '' : ' dim'}${on ? ' sel' : ''}`
          return (
            <g key={mk.key} data-id={mk.key} className={cls} role="button" tabIndex={mk.key === tabId ? 0 : -1} aria-label={mk.label} aria-pressed={on}
              onClick={() => { setFocusId(mk.key); onSelect(e) }} onFocus={() => { setFocusId(mk.key); setInfo(mk.label) }} onBlur={() => setInfo('')} onKeyDown={ev => kb(ev, mk)}>
              <title>{mk.label}</title>
              <ellipse cx={cx} cy={cy} rx={rx.get(mk.key) ?? 11} ry={ry} className="hit" />
              {g === '8-K' ? <circle cx={cx} cy={cy} r="4.6" className="shape" /> : g === '10-Q' ? <rect x={cx - 4.4} y={cy - 4.4} width="8.8" height="8.8" className="shape" /> : <path d={`M${cx},${cy - 7}L${cx + 7},${cy}L${cx},${cy + 7}L${cx - 7},${cy}Z`} className="shape" />}
              {on && <circle cx={cx} cy={cy} r="10" className="ring" />}
            </g>
          )
        })}
      </svg>
      <p className="focusline" aria-hidden="true">{info || (tight ? 'Tap a marker to read the filing.' : 'Tab into the timeline, then use the arrow keys to move between filings.')}</p>
      <p className="keyrow"><span><svg width="14" height="14"><circle cx="7" cy="7" r="4.6" className="shape k8" /></svg> {GROUP_NAME['8-K']} current report</span><span><svg width="14" height="14"><rect x="2.6" y="2.6" width="8.8" height="8.8" className="shape kq" /></svg> 10-Q quarterly</span><span><svg width="16" height="16"><path d="M8 1L15 8L8 15L1 8Z" className="shape kk" /></svg> {GROUP_NAME['10-K']} annual</span><span><svg width="14" height="14"><circle cx="7" cy="7" r="4.6" className="shape k8 am" /></svg> hollow means an amendment</span></p>
    </div>
  )
}

const MET: [string, string][] = [['revenueGrowth', 'Revenue growth'], ['operatingMargin', 'Operating margin'], ['grossMargin', 'Gross margin'], ['netMargin', 'Net profit margin'], ['fcfMargin', 'Free cash flow margin'], ['roe', 'Return on equity']]

export function FundamentalsMap({ companies, highlight = null, onHighlight }: { companies: FundCo[]; highlight?: string | null; onHighlight?: (t: string | null) => void }) {
  const [box, w] = useWidth()
  const nav = useNavigate()
  const svgRef = useRef<SVGSVGElement>(null)
  // The two measures live in the address, so a view can be shared or reopened.
  const [xq, setX] = useQueryParam('x', 'revenueGrowth')
  const [yq, setY] = useQueryParam('y', 'operatingMargin')
  const xk = MET.some(k => k[0] === xq) ? xq : 'revenueGrowth', yk = MET.some(k => k[0] === yq) ? yq : 'operatingMargin'
  // The company under the pointer or focus on the map, or the one a table row asks to show. Either way the other view follows.
  const [hovL, setHovL] = useState<string | null>(null)
  const hov = hovL ?? highlight
  const setHov = (t: string | null) => { setHovL(t); onHighlight?.(t) }
  const [focusT, setFocusT] = useState<string | null>(null)
  const { plotted, skipped } = useMemo(() => bubblePoints(companies, xk, yk), [companies, xk, yk])
  const h = w < 520 ? 320 : 400, m = { l: 56, r: 18, t: 14, b: 40 }
  if (!plotted.length) return <p className="mute">Nothing can be plotted for this pair of measures.</p>
  const xd = niceTicks(Math.min(0, ...plotted.map(p => p.x)), Math.max(0, ...plotted.map(p => p.x)), 5)
  const yd = niceTicks(Math.min(0, ...plotted.map(p => p.y)), Math.max(0, ...plotted.map(p => p.y)), 5)
  const X = (v: number) => m.l + ((v - xd.lo) / (xd.hi - xd.lo)) * (w - m.l - m.r)
  const Y = (v: number) => m.t + ((yd.hi - v) / (yd.hi - yd.lo)) * (h - m.t - m.b)
  // Bubble area follows revenue in US dollars. A company reporting in another currency gets a small fixed-size dashed bubble:
  // its revenue is not on the same scale, and it is never converted.
  const usdRev = plotted.filter(p => p.currency === 'USD').map(p => p.revenue)
  const maxRev = Math.max(1, ...usdRev), rMax = w < 520 ? 17 : 27
  const bubbles = [...plotted].sort((a, b) => (a.currency === 'USD' ? 0 : 1) - (b.currency === 'USD' ? 0 : 1) || b.revenue - a.revenue).map(p => ({ ...p, cx: X(p.x), cy: Y(p.y), r: p.currency === 'USD' ? Math.max(4, Math.sqrt(p.revenue / maxRev) * rMax) : 6 }))
  const other = plotted.filter(p => p.currency !== 'USD')
  // Labels go on their own layer above every bubble. Each tries right, left, above, then below, and is skipped if all four would collide.
  const placed: { l: number; t: number; r: number; b: number }[] = []
  const labels = new Map<string, { x: number; y: number; a: 'start' | 'end' | 'middle' }>()
  for (const b of bubbles) {
    const wd = b.ticker.length * 6.6 + 2
    for (const c of [{ x: b.cx + b.r + 3, y: b.cy + 4, a: 'start' as const }, { x: b.cx - b.r - 3, y: b.cy + 4, a: 'end' as const }, { x: b.cx, y: b.cy - b.r - 4, a: 'middle' as const }, { x: b.cx, y: b.cy + b.r + 13, a: 'middle' as const }, { x: b.cx + b.r * 0.72 + 2, y: b.cy - b.r * 0.72 - 3, a: 'start' as const }, { x: b.cx + b.r * 0.72 + 2, y: b.cy + b.r * 0.72 + 12, a: 'start' as const }, { x: b.cx - b.r * 0.72 - 2, y: b.cy - b.r * 0.72 - 3, a: 'end' as const }, { x: b.cx - b.r * 0.72 - 2, y: b.cy + b.r * 0.72 + 12, a: 'end' as const }]) {
      const l = c.a === 'start' ? c.x : c.a === 'end' ? c.x - wd : c.x - wd / 2, q = { l, t: c.y - 11, r: l + wd, b: c.y + 2 }
      const inside = q.l >= m.l && q.r <= w - 2 && q.t >= m.t - 4 && q.b <= h - m.b + 2
      const onBubble = bubbles.some(o => { const dx = Math.max(q.l - o.cx, 0, o.cx - q.r), dy = Math.max(q.t - o.cy, 0, o.cy - q.b); return o !== b && Math.hypot(dx, dy) < o.r + 1 })
      if (inside && !onBubble && !placed.some(p => q.l < p.r && p.l < q.r && q.t < p.b && p.t < q.b)) { placed.push(q); labels.set(b.ticker, c); break }
    }
  }
  const name = (k: string) => MET.find(x => x[0] === k)?.[1] ?? k
  const tick = (ticks: number[]) => (v: number) => `${v < 0 ? '−' : ''}${Math.abs(v * 100).toFixed(ticks.every(t => Number.isInteger(Math.round(t * 1e6) / 1e4)) ? 0 : 1)}%`
  const fx = tick(xd.ticks), fy = tick(yd.ticks)
  const hv = bubbles.find(b => b.ticker === hov)
  const spots: Spot[] = bubbles.map(b => ({ id: b.ticker, x: b.cx, y: b.cy }))
  const tabT = bubbles.some(b => b.ticker === focusT) ? focusT : bubbles[0].ticker
  const go = (t: string) => { setFocusT(t); svgRef.current?.querySelector<SVGGElement>(`[data-t="${t}"]`)?.focus() }
  // One tab stop for the whole map. Arrow keys move to the nearest bubble in that direction.
  const kb = (e: React.KeyboardEvent, t: string) => {
    if (e.key in ARROWS) { e.preventDefault(); const n = nextInDirection(spots, t, ARROWS[e.key]); if (n) go(n) }
    else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); const s = [...spots].sort((a, b) => a.x - b.x); go((e.key === 'Home' ? s[0] : s[s.length - 1]).id) }
    else if (e.key === 'Enter') nav(`/company/${t}`)
  }
  const exportCsv = () => downloadText(`fundamentals-map_${xk}_vs_${yk}.csv`, toCsv([
    ['Ticker', 'Company', `${name(xk)} (fraction, 0.25 = 25%)`, `${name(yk)} (fraction, 0.25 = 25%)`, 'Revenue', 'Revenue currency', 'Fiscal year end'],
    ...plotted.map(p => [p.ticker, p.company, p.x, p.y, p.revenue, p.currency, p.fy]),
  ]))
  const sel = (label: string, v: string, on: (s: string) => void) => <label>{label}<select value={v} onChange={e => on(e.target.value)}>{MET.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
  return (
    <div className="fmap" ref={box}>
      <div className="filters">{sel('Horizontal axis', xk, setX)}{sel('Vertical axis', yk, setY)}</div>
      <svg ref={svgRef} width={w} height={h} role="group" aria-label={`Fundamentals map: ${name(xk)} against ${name(yk)}, one bubble per company, sized by annual revenue. Use the arrow keys to move between companies.`}>
        {xd.ticks.map(t => <g key={`x${t}`}><line x1={X(t)} x2={X(t)} y1={m.t} y2={h - m.b} className={t === 0 ? 'zero' : 'grid'} /><text x={X(t)} y={h - m.b + 15} textAnchor="middle" className="ax">{fx(t)}</text></g>)}
        {yd.ticks.map(t => <g key={`y${t}`}><line x1={m.l} x2={w - m.r} y1={Y(t)} y2={Y(t)} className={t === 0 ? 'zero' : 'grid'} /><text x={m.l - 6} y={Y(t) + 4} textAnchor="end" className="ax">{fy(t)}</text></g>)}
        <text x={(m.l + w - m.r) / 2} y={h - 4} textAnchor="middle" className="axt">{name(xk)}</text>
        <text transform={`translate(13,${(m.t + h - m.b) / 2}) rotate(-90)`} textAnchor="middle" className="axt">{name(yk)}</text>
        {bubbles.map(b => (
          <g key={b.ticker} data-t={b.ticker} className={`bub${hov === b.ticker ? ' on' : ''}`} role="link" tabIndex={b.ticker === tabT ? 0 : -1} aria-label={`${b.company}: ${name(xk)} ${show(b.x, 'pct')}, ${name(yk)} ${show(b.y, 'pct')}, revenue ${show(b.revenue, 'usd', b.currency)}${b.currency !== 'USD' ? ', in its own currency, so the bubble is not sized by it' : ''}. Open company research.`}
            onMouseEnter={() => setHov(b.ticker)} onMouseLeave={() => setHov(null)} onFocus={() => { setHov(b.ticker); setFocusT(b.ticker) }} onBlur={() => setHov(null)}
            onClick={() => nav(`/company/${b.ticker}`)} onKeyDown={e => kb(e, b.ticker)}>
            <circle cx={b.cx} cy={b.cy} r={b.r} className={b.currency === 'USD' ? 'b' : 'b nc'} />
          </g>
        ))}
        {hv && <circle cx={hv.cx} cy={hv.cy} r={hv.r} className="b top" pointerEvents="none" />}
        {bubbles.map(b => { const l = labels.get(b.ticker) ?? (hov === b.ticker ? { x: b.cx + b.r + 3, y: b.cy + 4, a: 'start' as const } : null); return l ? <text key={b.ticker} x={l.x} y={l.y} textAnchor={l.a} className="bl">{b.ticker}</text> : null })}
        {hv && <g transform={`translate(${Math.min(hv.cx + 12, w - 190)},${Math.max(hv.cy - 52, 6)})`} pointerEvents="none"><rect width="178" height="72" className="tip" /><text x="8" y="16" className="tipt">{hv.company}</text><text x="8" y="32" className="tipv">{name(xk)} {show(hv.x, 'pct')}</text><text x="8" y="47" className="tipv">{name(yk)} {show(hv.y, 'pct')}</text><text x="8" y="63" className="tipv">Revenue {show(hv.revenue, 'usd', hv.currency)}</text></g>}
      </svg>
      <div className="toolbar"><button className="tool" onClick={exportCsv}>Download CSV</button><CopyLink /></div>
      <p className="note">Each bubble is one company, with area in proportion to annual revenue. Figures are from each company’s latest annual report (10-K, or 20-F for Indian companies), and fiscal years end on different dates.{other.length ? ` ${other.map(p => p.company).join(' and ')} ${other.length === 1 ? 'reports' : 'report'} in another currency, so ${other.length === 1 ? 'its bubble has' : 'their bubbles have'} a fixed size and a dashed outline instead of a size set by revenue.` : ''} This is a view of filings, not of prices. Select a bubble to open its research page, or Tab to the map and use the arrow keys.{skipped.length ? ` Not plotted for lack of a figure: ${skipped.map(s => s.ticker).join(', ')}.` : ''}</p>
    </div>
  )
}

export interface CSeries { id: string; name: string; full?: string; values: (number | null)[]; ends: (string | null)[] }
const SHAPES = (x: number, y: number, k: number) => [`M${x - 4.5},${y}a4.5,4.5 0 1,0 9,0a4.5,4.5 0 1,0 -9,0`, `M${x - 4},${y - 4}h8v8h-8z`, `M${x},${y - 5.5}l5.5,10h-11z`, `M${x},${y - 6}l6,6l-6,6l-6,-6z`][k % 4]

export function CompareChart({ series, labels, fmt, title }: { series: CSeries[]; labels: string[]; fmt: (v: number) => string; title: string }) {
  const [box, w] = useWidth()
  const [hover, setHover] = useState<number | null>(null)
  const n = labels.length
  const h = w < 520 ? 280 : 340, m = { l: 62, r: 16, t: 14, b: 30 }
  const all = series.flatMap(s => s.values).filter((v): v is number => v !== null)
  if (!all.length) return <p className="mute">No figures are available for this selection.</p>
  const { ticks, lo, hi } = niceTicks(Math.min(...all), Math.max(...all), 4)
  const X = (i: number) => m.l + ((w - m.l - m.r) * (i + 0.5)) / n
  const Y = (v: number) => m.t + ((hi - v) / (hi - lo)) * (h - m.t - m.b)
  const cur = hover
  const move = (e: React.PointerEvent<SVGRectElement>) => { const r = e.currentTarget.getBoundingClientRect(); setHover(Math.min(n - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * n)))) }
  const key = (e: React.KeyboardEvent) => { const c = hover ?? n - 1; if (e.key === 'ArrowLeft') setHover(Math.max(0, c - 1)); else if (e.key === 'ArrowRight') setHover(Math.min(n - 1, c + 1)); else if (e.key === 'Escape') setHover(null); else return; e.preventDefault() }
  return (
    <div className="cchart" ref={box}>
      <svg width={w} height={h} role="img" tabIndex={0} aria-label={`${title}. Use the arrow keys to read each fiscal year.`} onKeyDown={key} onBlur={() => setHover(null)}>
        {ticks.map(t => <g key={t}><line x1={m.l} x2={w - m.r} y1={Y(t)} y2={Y(t)} className={t === 0 ? 'zero' : 'grid'} /><text x={m.l - 8} y={Y(t) + 4} textAnchor="end" className="ax">{fmt(t)}</text></g>)}
        {labels.map((l, i) => <text key={l} x={X(i)} y={h - 8} textAnchor="middle" className="ax">{l}</text>)}
        {cur !== null && <line x1={X(cur)} x2={X(cur)} y1={m.t} y2={h - m.b} className="cross" />}
        {series.map((s, k) => {
          const segs: string[][] = [[]]
          s.values.forEach((v, i) => { if (v === null) segs.push([]); else segs[segs.length - 1].push(`${X(i)},${Y(v)}`) })
          return (
            <g key={s.id} className={`cs cs${k}`}>
              {segs.filter(g => g.length > 1).map((g, j) => <polyline key={j} points={g.join(' ')} className="cl" />)}
              {s.values.map((v, i) => (v === null ? null : <path key={i} d={SHAPES(X(i), Y(v), k)} className="cm" />))}
            </g>
          )
        })}
        {cur !== null && (() => { const x = X(cur), flip = x > w - 200; return (
          <g transform={`translate(${flip ? x - 194 : x + 10},${m.t + 4})`} pointerEvents="none"><rect width="184" height={22 + series.length * 16} className="tip" /><text x="8" y="15" className="tipt">{labels[cur]}</text>
            {series.map((s, k) => <text key={s.id} x="8" y={31 + k * 16} className={`tipv cs cs${k}`}>{s.name}: {s.values[cur] === null ? 'n/a' : fmt(s.values[cur] as number)}{s.ends[cur] ? ` (${s.ends[cur]})` : ''}</text>)}</g>) })()}
        <rect x={m.l} y={m.t} width={w - m.l - m.r} height={h - m.t - m.b} fill="transparent" style={{ touchAction: 'pan-y' }} onPointerMove={move} onPointerDown={move} onPointerLeave={() => setHover(null)} />
      </svg>
      <p className="keyrow">{series.map((s, k) => <span key={s.id} className={`cs cs${k}`}><svg width="20" height="14" aria-hidden="true"><line x1="0" x2="20" y1="7" y2="7" className="cl" /><path d={SHAPES(10, 7, k)} className="cm" /></svg> {s.full ?? s.name}</span>)}</p>
    </div>
  )
}

// Disclosure categories as ranked bars. Each bar is a button that filters the Narrative to that category.
export function CategoryBars({ rows, total, active, onPick }: { rows: { name: string; n: number }[]; total: number; active: string; onPick: (name: string) => void }) {
  const max = Math.max(1, ...rows.map(r => r.n))
  if (!rows.length) return <p className="mute">No filings match these filters.</p>
  return (
    <ul className="catbars" aria-label="Filings by disclosure category">
      {rows.map(r => (
        <li key={r.name}>
          <button aria-pressed={active === r.name} onClick={() => onPick(active === r.name ? 'All' : r.name)}>
            <span className="cb-name">{r.name}</span>
            <span className="cb-bar" aria-hidden="true"><i style={{ width: `${(r.n / max) * 100}%` }} /></span>
            <span className="cb-n">{r.n}<span className="sr-only"> of {total} filings</span></span>
          </button>
        </li>
      ))}
    </ul>
  )
}

// Where operating cash went, per fiscal year: operating cash flow and capital expenditure as paired bars, and free cash flow
// (their difference, calculated) as a marker. Values come straight from the annual report (10-K or 20-F) observations; a missing value is a gap.
export interface CashYear { fye: string; ocf: number | null; capex: number | null; fcf: number | null }
export function CashFlowChart({ years, fmt, active, company }: { years: CashYear[]; fmt: (v: number) => string; active?: string | null; company: string }) {
  const [ref, w] = useWidth()
  const H = 250, L = 64, R = 10, T = 18, B = 30
  const vals = years.flatMap(y => [y.ocf, y.capex === null ? null : -y.capex, y.fcf]).filter((v): v is number => v !== null)
  if (!years.length || !vals.length) return <p className="mute">No cash flow figures on file.</p>
  const lo = Math.min(0, ...vals), hi = Math.max(0, ...vals)
  const y = (v: number) => T + ((hi - v) / (hi - lo || 1)) * (H - T - B)
  const slot = (w - L - R) / years.length, bw = Math.min(26, slot / 3.2)
  const lab = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' })
  const ticks = [hi, 0, lo].filter((v, i, a) => a.indexOf(v) === i)
  const bar = (x: number, v: number | null, cls: string) => v === null ? <rect x={x} y={y(0) - 1} width={bw} height={2} className="cf-gap" /> : <rect x={x} y={Math.min(y(0), y(v))} width={bw} height={Math.max(1, Math.abs(y(v) - y(0)))} className={cls} />
  return (
    <div ref={ref} className="cashflow">
      <svg width={w} height={H} viewBox={`0 0 ${w} ${H}`} role="img" aria-label={`${company}: operating cash flow, capital expenditure and free cash flow by fiscal year, oldest to newest. Details in the table that follows.`}>
        {ticks.map(t => <g key={t}><line x1={L} x2={w - R} y1={y(t)} y2={y(t)} className="grid" /><text x={L - 8} y={y(t) + 4} textAnchor="end" className="tk">{t === 0 ? '0' : fmt(t)}</text></g>)}
        <line x1={L} x2={w - R} y1={y(0)} y2={y(0)} className="zero" />
        {years.map((yr, i) => {
          const cx = L + slot * i + slot / 2
          return (
            <g key={yr.fye} className={active === yr.fye ? 'on' : undefined}>
              {active === yr.fye && <rect x={cx - slot / 2 + 2} y={T - 10} width={slot - 4} height={H - T - B + 12} className="cf-sel" />}
              {bar(cx - bw - 1, yr.ocf, 'cf-ocf')}
              {bar(cx + 1, yr.capex === null ? null : -yr.capex, 'cf-capex')}
              {yr.fcf !== null && <><line x1={cx - bw - 5} x2={cx + bw + 5} y1={y(yr.fcf)} y2={y(yr.fcf)} className="cf-fcf" /><circle cx={cx} cy={y(yr.fcf)} r={3.5} className="cf-fcfdot" /></>}
              <text x={cx} y={H - 10} textAnchor="middle" className="tk">{slot < 70 ? `’${yr.fye.slice(2, 4)}` : lab(yr.fye)}</text>
              <title>{`Fiscal year ended ${yr.fye}. Operating cash flow ${yr.ocf === null ? 'not reported' : fmt(yr.ocf)}; capital expenditure ${yr.capex === null ? 'not reported' : fmt(yr.capex)}; free cash flow ${yr.fcf === null ? 'not available' : fmt(yr.fcf)}.`}</title>
            </g>
          )
        })}
      </svg>
      <div className="keyrow" aria-hidden="true"><span><i className="sw cf-ocf" /> Operating cash flow</span><span><i className="sw cf-capex" /> Capital expenditure, drawn below zero as cash spent</span><span><i className="sw cf-fcfk" /> Free cash flow (calculated: the first minus the second)</span></div>
      {/* A table ignores width: 1px, so the hidden table sits in a hidden box rather than carrying the class itself. */}
      <div className="sr-only"><table>
        <caption>{company} cash flow by fiscal year</caption>
        <thead><tr><th scope="col">Fiscal year ended</th><th scope="col">Operating cash flow</th><th scope="col">Capital expenditure</th><th scope="col">Free cash flow</th></tr></thead>
        <tbody>{years.map(yr => <tr key={yr.fye}><th scope="row">{yr.fye}</th><td>{yr.ocf === null ? 'not reported' : fmt(yr.ocf)}</td><td>{yr.capex === null ? 'not reported' : fmt(yr.capex)}</td><td>{yr.fcf === null ? 'not available' : fmt(yr.fcf)}</td></tr>)}</tbody>
      </table></div>
    </div>
  )
}

// Fundamentals by layer: one strip per technology layer, one dot per covered company with a core role there, the median as a tick
// where a layer has enough companies. Dots close together are stacked so each stays selectable.
export function LayerStrips({ rows, label, fmt, axis, onOpen }: { rows: LayerRow[]; label: string; fmt: (v: number) => string; axis: (v: number) => string; onOpen: (ticker: string) => void }) {
  const [ref, w] = useWidth()
  const narrow = w < 640
  // Phones: a layer name too long for the width wraps onto a second line; every row gets the height of the longest name.
  const wrap = (t: string) => { const max = Math.max(18, Math.floor(w / 7.8)), out: string[] = []; for (const word of t.split(' ')) { const last = out[out.length - 1]; if (last && (last + ' ' + word).length <= max) out[out.length - 1] = last + ' ' + word; else out.push(word) } return out }
  const names = rows.map(r => (narrow ? wrap(`${r.n}. ${r.name}`) : [`${r.n}. ${r.name}`]))
  const lines = Math.max(1, ...names.map(n => n.length))
  const L = narrow ? 10 : 250, R = narrow ? 10 : 84, T = 30, LAB = narrow ? 22 + lines * 16 : 0, RH = narrow ? LAB + 46 : 46
  const vals = rows.flatMap(r => r.points.map(p => p.v))
  const { ticks, lo, hi } = niceTicks(Math.min(0, ...vals), Math.max(0, ...vals), narrow ? 4 : 6)
  const X = (v: number) => L + ((v - lo) / (hi - lo || 1)) * (w - L - R)
  const H = T + rows.length * RH + 8
  const dots = rows.flatMap((r, i) => {
    const base = T + i * RH + LAB + (RH - LAB) / 2
    const placed = r.points.map(p => ({ ...p, row: r.n, cx: X(p.v) }))
    const out: (typeof placed[number] & { cy: number; id: string })[] = []
    for (let a = 0; a < placed.length;) {
      let b = a + 1
      while (b < placed.length && placed[b].cx - placed[b - 1].cx < 11) b++
      const n = b - a, gap = Math.min(11, (RH - LAB - 10) / Math.max(1, n - 1))
      for (let k = a; k < b; k++) out.push({ ...placed[k], cy: base + (k - a - (n - 1) / 2) * (n > 1 ? gap : 0), id: `${r.n}:${placed[k].ticker}` })
      a = b
    }
    return out
  })
  const [focusId, setFocusId] = useState<string | null>(null)
  const [hv, setHv] = useState<string | null>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  const spots: Spot[] = dots.map(d => ({ id: d.id, x: d.cx, y: d.cy, row: String(d.row) }))
  const tabId = dots.some(d => d.id === focusId) ? focusId : dots[0]?.id
  const go = (id: string) => { setFocusId(id); svgRef.current?.querySelector<SVGGElement>(`[data-id="${CSS.escape(id)}"]`)?.focus() }
  const kb = (e: React.KeyboardEvent, d: (typeof dots)[number]) => {
    if (e.key in ARROWS) { e.preventDefault(); const n = nextInDirection(spots, d.id, ARROWS[e.key], true); if (n) go(n) }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(d.ticker) }
  }
  const shown = dots.find(d => d.id === (hv ?? focusId))
  return (
    <div ref={ref} className="lstrips" data-avoid-float="">
      <svg ref={svgRef} width={w} height={H} viewBox={`0 0 ${w} ${H}`} role="group" aria-label={`${label} by technology layer, one dot per covered company with a core role in the layer. Use the arrow keys to move between companies and Enter to open one. The same figures are in the table that follows.`}>
        {ticks.map(t => <g key={t}>{narrow ? rows.map((r, i) => <line key={r.n} x1={X(t)} x2={X(t)} y1={T + i * RH + LAB + 2} y2={T + (i + 1) * RH - 4} className={t === 0 ? 'zero' : 'grid'} />) : <line x1={X(t)} x2={X(t)} y1={T - 8} y2={H - 6} className={t === 0 ? 'zero' : 'grid'} />}<text x={Math.min(Math.max(X(t), L + 16), w - R - 16)} y={T - 14} textAnchor="middle" className="ax">{axis(t)}</text></g>)}
        {rows.map((r, i) => {
          const y0 = T + i * RH
          return (
            <g key={r.n} className="ls-row">
              <line x1={narrow ? L : 0} x2={w} y1={y0 + RH} y2={y0 + RH} className="ls-sep" />
              <text x={0} y={narrow ? y0 + 16 : y0 + RH / 2 + 4} className="ls-name">{names[i].map((t, k) => <tspan key={k} x={0} dy={k ? 16 : 0}>{t}</tspan>)}</text>
              {narrow && <text x={0} y={y0 + 17 + names[i].length * 16} className="ls-sub">{r.points.length ? `${r.points.length} ${r.points.length === 1 ? 'company' : 'companies'}, ${r.median !== null ? `median ${fmt(r.median)}` : 'too few for a median'}` : 'No covered company'}</text>}
              {!narrow && <text x={0} y={y0 + RH / 2 + 19} className="ls-sub">{r.points.length ? `${r.points.length} ${r.points.length === 1 ? 'company' : 'companies'}` : 'No covered company'}</text>}
              {r.median !== null && <g className="ls-med"><line x1={X(r.median)} x2={X(r.median)} y1={y0 + LAB + 6} y2={y0 + RH - 6} />{!narrow && <><text x={w - R + 8} y={y0 + RH / 2 + 4}>{fmt(r.median)}</text><text x={w - R + 8} y={y0 + RH / 2 + 18} className="ls-sub">median</text></>}</g>}
              {r.median === null && r.points.length > 0 && !narrow && <text x={w - R + 8} y={y0 + RH / 2 + 4} className="ls-sub">too few for</text>}
              {r.median === null && r.points.length > 0 && !narrow && <text x={w - R + 8} y={y0 + RH / 2 + 18} className="ls-sub">a median</text>}
            </g>
          )
        })}
        {dots.map(d => (
          <g key={d.id} data-id={d.id} className={`ls-dot${shown?.id === d.id ? ' on' : ''}`} role="link" tabIndex={d.id === tabId ? 0 : -1}
            aria-label={`${d.company}, layer ${d.row}: ${label.toLowerCase()} ${fmt(d.v)}, fiscal year ended ${d.fy}. Open company research.`}
            onClick={() => onOpen(d.ticker)} onKeyDown={e => kb(e, d)} onFocus={() => setFocusId(d.id)} onMouseEnter={() => setHv(d.id)} onMouseLeave={() => setHv(null)}>
            <ellipse cx={d.cx} cy={d.cy} rx="8" ry="6" className="hit" />
            <circle cx={d.cx} cy={d.cy} r="4.8" className="dt" />
          </g>
        ))}
        {shown && (() => { const right = shown.cx > w - 200; return (
          <g className="tip" transform={`translate(${right ? shown.cx - 186 : shown.cx + 10},${Math.max(4, shown.cy - 52)})`} aria-hidden="true">
            <rect width="176" height="44" rx="3" />
            <text x="8" y="17" className="tipt">{shown.company} ({shown.ticker})</text>
            <text x="8" y="34" className="tipv">{fmt(shown.v)}, FY ended {shown.fy}</text>
          </g>) })()}
      </svg>
      <div className="sr-only"><table>
        <caption>{label} by technology layer</caption>
        <thead><tr><th scope="col">Layer</th><th scope="col">Median</th><th scope="col">Companies</th></tr></thead>
        <tbody>{rows.map(r => <tr key={r.n}><th scope="row">{r.n}. {r.name}</th><td>{r.median === null ? (r.points.length ? 'too few companies for a median' : 'no covered company') : fmt(r.median)}</td><td>{r.points.map(p => `${p.company} ${fmt(p.v)}`).join('; ') || 'none'}</td></tr>)}</tbody>
      </table></div>
    </div>
  )
}

// Spending, leverage and cash are not good or bad in themselves, so their changes are not coloured as gains or losses.
const NEUTRAL = ['capex', 'debtToEquity', 'cash']
// What changed between the two latest fiscal years. Each card draws the two years as bars from a shared zero line, so the
// size of a change is read from the bars and never exaggerated by a cropped axis. Selecting a card opens the full history.
export function ChangeCards({ rows, prevEnd, curEnd, money, onOpen }: { rows: YearChangeRow[]; prevEnd: string; curEnd: string; money: (v: number) => string; onOpen?: (key: string) => void }) {
  const val = (r: YearChangeRow, v: number) => (r.kind === 'money' ? money(v) : r.kind === 'pct' ? show(v, 'pct') : `${v.toFixed(2)}×`)
  const sgn = (v: number, d = 1) => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(d)}`
  const chg = (r: YearChangeRow) => r.change === null ? 'No percentage change: the earlier year is zero or negative.'
    : r.changeKind === 'pp' ? `${sgn(r.change * 100)} percentage points` : r.changeKind === 'x' ? `${sgn(r.change, 2)}× ` : `${sgn(r.change * 100)}%`
  const yr = (d: string) => `FY ${d.slice(0, 4)}`
  return (
    <ul className="chcards" data-avoid-float="" aria-label={`Changes from the fiscal year ended ${prevEnd} to the year ended ${curEnd}`}>
      {rows.map(r => {
        const W = 96, H = 52, lo = Math.min(0, r.prev, r.cur), hi = Math.max(0, r.prev, r.cur), span = hi - lo || 1
        const y = (v: number) => 4 + ((hi - v) / span) * (H - 8), z = y(0)
        const bar = (v: number, x: number, cls: string) => <rect className={cls} x={x} width={30} y={Math.min(y(v), z)} height={Math.max(1, Math.abs(y(v) - z))} />
        const dir = r.change === null ? 'flat' : r.change > 0 ? 'up' : r.change < 0 ? 'dn' : 'flat'
        const body = (
          <>
            <span className="cc-l">{r.label}</span>
            <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} aria-hidden="true">
              {bar(r.prev, 8, 'pv')}{bar(r.cur, 52, r.cur < 0 ? 'cu neg' : 'cu')}
              <line x1={0} x2={W} y1={z} y2={z} className="zero" />
            </svg>
            <span className="cc-v"><span className="mute">{yr(prevEnd)} {val(r, r.prev)}</span><b>{yr(curEnd)} {val(r, r.cur)}</b></span>
            <span className={`cc-c ${NEUTRAL.includes(r.key) ? 'flat' : dir}`}>{chg(r)}{r.flip === 'to-loss' ? ', turned to a net loss' : r.flip === 'to-profit' ? ', returned to a profit' : ''}</span>
          </>
        )
        return <li key={r.key}>{onOpen ? <button className="cc" onClick={() => onOpen(r.key)} aria-label={`${r.label}: ${val(r, r.prev)} in the year ended ${prevEnd}, ${val(r, r.cur)} in the year ended ${curEnd}, ${chg(r)}${r.flip === 'to-loss' ? ', turned to a net loss' : r.flip === 'to-profit' ? ', returned to a profit' : ''}`}>{body}</button> : <div className="cc">{body}</div>}</li>
      })}
    </ul>
  )
}

// Central-bank decisions on the same calendar as the filings. Each marker is a link to the bank's own statement. The strip
// places events in time only: it draws no line between a decision and any filing, and implies no effect of one on the other.
export function PolicyStrip({ events, from, to }: { events: PolicyEvent[]; from: string; to: string }) {
  const [box, w] = useWidth()
  const lanes = [...new Set(events.map(e => e.country))]
  const L = w < 520 ? 92 : 150, R = 16, RH = 40, top = 8
  const t0 = Date.parse(`${from}T00:00:00Z`), t1 = Math.max(t0 + 864e5, Date.parse(`${to}T00:00:00Z`))
  const X = (d: string) => L + ((Date.parse(`${d}T00:00:00Z`) - t0) / (t1 - t0)) * (w - L - R)
  const H = top + lanes.length * RH + 24
  const nt = w < 520 ? 2 : 4
  const ticks = Array.from({ length: nt }, (_, k) => new Date(t0 + ((t1 - t0) * k) / (nt - 1)).toISOString().slice(0, 10))
  const fmt = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: t1 - t0 > 300 * 864e5 ? 'numeric' : undefined, timeZone: 'UTC' })
  return (
    <div ref={box} className="pstrip" data-avoid-float="">
      {w > 0 && lanes.length > 0 && (
        <svg width={w} height={H} role="group" aria-label={`Central-bank decisions from ${from} to ${to}`}>
          {lanes.map((c, i) => {
            const y = top + i * RH + RH / 2
            return (
              <g key={c}>
                <text x={0} y={y + 4} className="ps-l">{c === 'United States' ? (w < 520 ? 'US Fed' : 'US Federal Reserve') : (w < 520 ? 'RBI' : 'Reserve Bank of India')}</text>
                <line x1={L} x2={w - R} y1={y} y2={y} className="ps-axis" />
                {events.filter(e => e.country === c).map(e => (
                  <a key={e.url} href={e.url} aria-label={`${e.title}, published ${e.date}, on the central bank’s website`}>
                    <title>{`${e.title}, published ${e.date}`}</title>
                    <circle cx={X(e.date)} cy={y} r={14} className="ps-hit" />
                    <rect x={X(e.date) - 6} y={y - 6} width={12} height={12} transform={`rotate(45 ${X(e.date)} ${y})`} className={`ps-m ${c === 'India' ? 'in' : 'us'}`} />
                  </a>
                ))}
              </g>
            )
          })}
          {ticks.map((d, k) => <text key={d} x={Math.min(w - R, Math.max(L, X(d)))} y={H - 6} textAnchor={k === 0 ? 'start' : k === nt - 1 ? 'end' : 'middle'} className="ps-t">{fmt(d)}</text>)}
        </svg>
      )}
    </div>
  )
}
