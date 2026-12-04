import { useRef, useState } from 'react'

export interface Pt { x: string; v: number | null }
export type ChangeMode = 'pct' | 'pp'

const sgn = (v: number, d = 1) => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(d)}`
// Change on the previous year. Never computed from a missing year, and never as a percentage of a zero or negative base.
export function yearChange(pts: Pt[], i: number, mode: ChangeMode): string {
  const v = pts[i]?.v, prev = i > 0 ? pts[i - 1].v : null
  if (v === null || v === undefined) return 'Not available for this year.'
  if (prev === null || prev === undefined) return i === 0 ? 'No earlier year to compare.' : 'The previous year is not available, so no change is shown.'
  if (mode === 'pp') return `${sgn((v - prev) * 100)} percentage points on the previous year.`
  return prev > 0 ? `${sgn((v / prev - 1) * 100)}% on the previous year.` : 'No percentage change is shown because the previous year is zero or negative.'
}

// Annual observations only. A missing year is drawn as a gap labelled n/a, never filled in.
// Hover or focus a year to read it, select it to highlight the same year in every chart and in the statements table.
export function Chart({ title, points, kind, fmt, mode = 'pct', active = null, onPick }: { title: string; points: Pt[]; kind: 'bar' | 'line'; fmt: (v: number) => string; mode?: ChangeMode; active?: string | null; onPick?: (x: string | null) => void }) {
  const [hov, setHov] = useState<number | null>(null)
  const [fi, setFi] = useState<number | null>(null)
  const refs = useRef<(SVGGElement | null)[]>([])
  const nums = points.map(p => p.v).filter((v): v is number => v !== null)
  if (nums.length < 2) {
    return <figure className="chart"><figcaption>{title}</figcaption><p className="mute">A chart needs at least two validated annual observations; {nums.length ? 'only one is available' : 'none is available'}.</p></figure>
  }
  const W = 320, H = 170, top = 24, bottom = 30
  const lo = Math.min(0, ...nums), hi = Math.max(0, ...nums), span = hi - lo || 1
  const y = (v: number) => top + ((hi - v) / span) * (H - top - bottom)
  const slot = W / points.length
  const cx = (i: number) => slot * (i + 0.5)
  const segs: string[][] = [[]]
  points.forEach((p, i) => { if (p.v === null) segs.push([]); else segs[segs.length - 1].push(`${cx(i)},${y(p.v)}`) })
  const label = `${title}: ${points.map(p => `${p.x.slice(0, 7)} ${p.v === null ? 'not available' : fmt(p.v)}`).join(', ')}`
  const activeI = points.findIndex(p => p.x === active)
  const tab = Math.min(fi ?? (activeI >= 0 ? activeI : points.length - 1), points.length - 1)
  const text = (i: number) => `Year ended ${points[i].x}: ${points[i].v === null ? 'not available' : fmt(points[i].v as number)}. ${yearChange(points, i, mode)}`
  const key = (e: React.KeyboardEvent, i: number) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick?.(active === points[i].x ? null : points[i].x); return }
    if (e.key === 'Escape') { if (active) { e.preventDefault(); onPick?.(null) } return }
    const n = e.key === 'ArrowLeft' ? i - 1 : e.key === 'ArrowRight' ? i + 1 : e.key === 'Home' ? 0 : e.key === 'End' ? points.length - 1 : null
    if (n === null) return
    e.preventDefault()
    const c = Math.min(points.length - 1, Math.max(0, n)); setFi(c); refs.current[c]?.focus()
  }
  return (
    <figure className="chart">
      <figcaption>{title}</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="group" aria-label={label}>
        {points.map((p, i) => (
          <g key={p.x} ref={el => { refs.current[i] = el }} className={`slot${active === p.x ? ' on' : ''}${hov === i ? ' hv' : ''}`} role={onPick ? 'button' : undefined} tabIndex={onPick ? (i === tab ? 0 : -1) : undefined} aria-pressed={onPick ? active === p.x : undefined} aria-label={onPick ? `${title}. ${text(i)}` : undefined}
            onMouseEnter={() => setHov(i)} onMouseLeave={() => setHov(null)} onFocus={() => { setHov(i); setFi(i) }} onBlur={() => setHov(null)} onClick={() => onPick?.(active === p.x ? null : p.x)} onKeyDown={e => key(e, i)}>
            <path d={`M${slot * i},0h${slot}v${H}h${-slot}z`} className="hit" />
          </g>
        ))}
        <line x1="0" x2={W} y1={y(0)} y2={y(0)} className="axis" />
        {kind === 'bar' && points.map((p, i) => p.v === null ? null : <rect key={p.x} x={cx(i) - slot * 0.3} width={slot * 0.6} y={Math.min(y(p.v), y(0))} height={Math.max(1, Math.abs(y(p.v) - y(0)))} className={`${p.v < 0 ? 'neg' : 'pos'}${active === p.x ? ' on' : ''}`} />)}
        {kind === 'line' && segs.filter(s => s.length > 1).map((s, k) => <polyline key={k} points={s.join(' ')} className="ln" />)}
        {kind === 'line' && points.map((p, i) => p.v === null ? null : <circle key={p.x} cx={cx(i)} cy={y(p.v)} r={active === p.x ? 5 : 3} />)}
        {points.map((p, i) => p.v === null
          ? <text key={p.x} x={cx(i)} y={y(0) - 5} textAnchor="middle" className="mt">n/a</text>
          : <text key={p.x} x={cx(i)} y={p.v < 0 ? y(p.v) + 13 : y(p.v) - 6} textAnchor="middle">{fmt(p.v)}</text>)}
        {points.map(p => <text key={`x${p.x}`} x={cx(points.indexOf(p))} y={H - 6} textAnchor="middle" className="mt">{p.x.slice(0, 7)}</text>)}
      </svg>
      {hov !== null && <div className="ctip" aria-hidden="true" style={{ left: `clamp(22%, ${(cx(hov) / W) * 100}%, 78%)` }}><b>Year ended {points[hov].x}</b><br />{points[hov].v === null ? 'n/a' : fmt(points[hov].v as number)}<br /><span>{yearChange(points, hov, mode)}</span></div>}
    </figure>
  )
}
