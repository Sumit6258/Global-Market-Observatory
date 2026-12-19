import type { FundCo, FundYear } from '../data'

export type Range = '1M' | '3M' | '6M' | 'YTD' | '1Y' | '5Y'
export const RANGES: Range[] = ['1M', '3M', '6M', 'YTD', '1Y', '5Y']
const iso = (d: Date) => d.toISOString().slice(0, 10)

// First date of a range, counted back from the last observation.
export function rangeStart(last: string, r: Range): string {
  const d = new Date(`${last}T00:00:00Z`)
  if (r === 'YTD') return `${d.getUTCFullYear() - 1}-12-31`
  if (r === '1M') d.setUTCMonth(d.getUTCMonth() - 1)
  else if (r === '3M') d.setUTCMonth(d.getUTCMonth() - 3)
  else if (r === '6M') d.setUTCMonth(d.getUTCMonth() - 6)
  else if (r === '1Y') d.setUTCFullYear(d.getUTCFullYear() - 1)
  else d.setUTCFullYear(d.getUTCFullYear() - 5)
  return iso(d)
}
// Indices from the last observation on or before the start date through the end.
export function rangeIndices(dates: string[], r: Range): number[] {
  if (!dates.length) return []
  const start = rangeStart(dates[dates.length - 1], r)
  let from = 0
  for (let i = dates.length - 1; i >= 0; i--) if (dates[i] <= start) { from = i; break }
  return dates.map((_, i) => i).slice(from)
}

export function nearestIndex(xs: number[], x: number): number {
  let lo = 0, hi = xs.length - 1
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (xs[mid] < x) lo = mid; else hi = mid }
  return Math.abs(xs[lo] - x) <= Math.abs(xs[hi] - x) ? lo : hi
}

export function niceTicks(min: number, max: number, count = 4) {
  if (!(max > min)) { const p = Math.abs(min) || 1; min -= p * 0.05; max += p * 0.05 }
  const raw = (max - min) / count
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = ([1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= raw) ?? 10 * mag)
  const lo = Math.floor(min / step + 1e-9) * step, hi = Math.ceil(max / step - 1e-9) * step
  const ticks: number[] = []
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Math.round(v / step) * step)
  return { ticks, lo: ticks[0], hi: ticks[ticks.length - 1] }
}

// First non-zero value becomes 100. Missing values stay missing.
export function indexTo100(values: (number | null)[]): (number | null)[] {
  const base = values.find(v => v !== null && v !== 0)
  return base == null ? values.map(() => null) : values.map(v => (v === null ? null : (v / base) * 100))
}

export const weekStart = (d: string) => { const t = new Date(`${d}T00:00:00Z`); t.setUTCDate(t.getUTCDate() - ((t.getUTCDay() + 6) % 7)); return iso(t) }
// Forms grouped by what they are. Foreign private issuers (Infosys, Wipro) file 6-K current reports and 20-F annual reports.
export const formGroup = (form: string): '8-K' | '10-Q' | '10-K' => (form.startsWith('8-K') || form.startsWith('6-K') ? '8-K' : form.startsWith('10-K') || form.startsWith('20-F') ? '10-K' : '10-Q')
export const GROUP_NAME = { '8-K': '8-K or 6-K', '10-Q': '10-Q', '10-K': '10-K or 20-F' } as const
export const GROUP_WORDS = { '8-K': ['current report', 'current reports'], '10-Q': ['quarterly report', 'quarterly reports'], '10-K': ['annual report', 'annual reports'] } as const
export const FORM_ORDER = ['8-K', '8-K/A', '6-K', '6-K/A', '10-Q', '10-Q/A', '10-K', '10-K/A', '20-F', '20-F/A']

// Consecutive Monday-based weeks from `from` to `to`, including weeks with no filings.
export function weekBuckets(events: { filed: string; form: string }[], from: string, to: string) {
  const out: { week: string; '8-K': number; '10-Q': number; '10-K': number; total: number }[] = []
  const last = weekStart(to)
  for (let w = weekStart(from); w <= last; ) {
    out.push({ week: w, '8-K': 0, '10-Q': 0, '10-K': 0, total: 0 })
    const d = new Date(`${w}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + 7); w = iso(d)
  }
  for (const e of events) { const b = out.find(x => x.week === weekStart(e.filed)); if (b) { b[formGroup(e.form)]++; b.total++ } }
  return out
}

export interface Bubble { ticker: string; company: string; x: number; y: number; revenue: number; fy: string; currency: string }
// Only companies with every needed figure are plotted. The rest are listed with the reason, never filled in.
export function bubblePoints(companies: FundCo[], xKey: string, yKey: string) {
  const val = (c: FundCo, k: string) => c.derived[k] ?? c.metrics[k] ?? null
  const plotted: Bubble[] = [], skipped: { ticker: string; reason: string }[] = []
  for (const c of companies) {
    const x = val(c, xKey), y = val(c, yKey), rev = c.metrics.revenue
    if (x == null || y == null) skipped.push({ ticker: c.ticker, reason: x == null ? `no ${xKey}` : `no ${yKey}` })
    else if (rev == null || rev <= 0) skipped.push({ ticker: c.ticker, reason: 'no revenue' })
    else plotted.push({ ticker: c.ticker, company: c.company, x, y, revenue: rev, fy: c.fiscalYearEnd, currency: c.currency ?? 'USD' })
  }
  return { plotted, skipped }
}

// Fiscal years are aligned by order, not by calendar date. Input is latest first, output oldest first, padded with gaps.
export function alignByOrdinal<T>(years: T[], n: number): (T | null)[] {
  const out: (T | null)[] = [...years].reverse().slice(-n)
  while (out.length < n) out.unshift(null)
  return out
}
export const metricOf = (y: FundYear | null, key: string): number | null => (y ? (y.derived[key] ?? y.metrics[key] ?? null) : null)

// Every ticker lands in exactly one group. Companies the registry does not place in a layer are listed last, never dropped.
export function layerGroups(tickers: string[], layerOf: (t: string) => number, layers: { n: number; name: string }[]) {
  const groups = layers.map(l => ({ head: `${l.n}. ${l.name}`, tickers: tickers.filter(t => layerOf(t) === l.n) })).filter(g => g.tickers.length)
  const rest = tickers.filter(t => !layers.some(l => l.n === layerOf(t)))
  return rest.length ? [...groups, { head: 'Not placed in the value chain', tickers: rest }] : groups
}

// A zoomed view is kept in the address as from_to. Returns the span of observations it covers, or null if it is not usable.
const CUSTOM = /^(\d{4}-\d{2}-\d{2})_(\d{4}-\d{2}-\d{2})$/
export function customSpan(dates: string[], raw: string): [number, number] | null {
  const m = CUSTOM.exec(raw)
  if (!m || !dates.length) return null
  const a = dates.findIndex(d => d >= m[1])
  let b = -1
  for (let i = dates.length - 1; i >= 0; i--) if (dates[i] <= m[2]) { b = i; break }
  return a >= 0 && b - a >= 2 ? [a, b] : null
}
export function measure(dates: string[], values: number[], i0: number, i1: number) {
  const [a, b] = i0 <= i1 ? [i0, i1] : [i1, i0]
  return { from: dates[a], to: dates[b], v0: values[a], v1: values[b], change: values[b] / values[a] - 1, diff: values[b] - values[a], days: Math.round((Date.parse(dates[b]) - Date.parse(dates[a])) / 864e5) }
}

export type Dir = 'left' | 'right' | 'up' | 'down'
export interface Spot { id: string; x: number; y: number; row?: string }
// Arrow-key movement between marks on a chart.
// With rows (a timeline): left and right stay in the row and go to the next mark in time; up and down first step through marks
// stacked on the same day, then go to the nearest other row, landing on the mark closest in time.
// Without rows (a scatter plot): the nearest mark in that direction wins. Returns null when there is nothing further that way.
export function nextInDirection(pts: Spot[], from: string, dir: Dir, byRow = false): string | null {
  const cur = pts.find(p => p.id === from)
  if (!cur) return pts[0]?.id ?? null
  const horiz = dir === 'left' || dir === 'right', sign = dir === 'right' || dir === 'down' ? 1 : -1
  const primary = (p: Spot) => (horiz ? p.x - cur.x : p.y - cur.y) * sign
  const dx = (p: Spot) => Math.abs(p.x - cur.x), dy = (p: Spot) => Math.abs(p.y - cur.y)
  const ahead = pts.filter(p => p.id !== from && primary(p) > 0.5)
  const best = (list: Spot[], score: (p: Spot) => number) => (list.length ? list.reduce((b, p) => (score(p) < score(b) ? p : b)).id : null)
  if (!byRow) return best(ahead, p => (horiz ? primary(p) + 2 * dy(p) : primary(p) + 2 * dx(p)))
  if (horiz) return best(ahead.filter(p => p.row === cur.row), p => primary(p) + 0.01 * dy(p))
  const stack = ahead.filter(p => p.row === cur.row && dx(p) <= 1)
  if (stack.length) return best(stack, primary)
  const others = ahead.filter(p => p.row !== cur.row)
  if (!others.length) return null
  const nearestRow = others.reduce((b, p) => (primary(p) < primary(b) ? p : b)).row
  return best(others.filter(p => p.row === nearestRow), dx)
}

// How many rows of a long list to render: a page at a time, but always far enough to include the selected row.
export const LIST_PAGE = 20
export function visibleCount(total: number, shown: number, selectedIndex = -1) {
  const n = Math.max(LIST_PAGE, shown)
  return Math.min(total, selectedIndex >= n ? selectedIndex + 1 : n)
}

// Filings per disclosure category, largest first. A filing reporting items from two categories counts in both.
export function categoryCounts<T>(events: T[], categoriesOf: (e: T) => string[], order: string[]): { name: string; n: number }[] {
  const n = new Map(order.map(c => [c, 0]))
  for (const e of events) for (const c of new Set(categoriesOf(e))) n.set(c, (n.get(c) ?? 0) + 1)
  return [...n].map(([name, v]) => ({ name, n: v })).filter(x => x.n > 0).sort((a, b) => b.n - a.n || order.indexOf(a.name) - order.indexOf(b.name))
}

// Narrative periods end on the latest date in the data, not on the visitor's clock, because filings arrive with each refresh.
export const PERIODS = [['1', 'Latest day'], ['7', 'Last 7 days'], ['30', 'Last 30 days'], ['90', 'Last 90 days'], ['', 'All filings']] as const
export const isDay = (s: string | null | undefined): s is string => !!s && /^\d{4}-\d\d-\d\d$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`))
export function periodStart(to: string, days: string): string | null {
  const n = Number(days)
  if (!to || !Number.isInteger(n) || n < 1) return null
  return new Date(Date.parse(`${to}T00:00:00Z`) - (n - 1) * 864e5).toISOString().slice(0, 10)
}

// Fundamentals by technology layer. A company counts in every layer where the registry gives it a core role, and only ratios are
// used, so companies reporting in different currencies sit on one scale. The median is shown only with at least MIN_FOR_MEDIAN
// companies; fewer are drawn as dots without a summary. Each company's latest fiscal year is used, and those years end on different dates.
export const LAYER_MEASURES = [['operatingMargin', 'Operating margin'], ['revenueGrowth', 'Revenue growth'], ['netMargin', 'Net profit margin'], ['fcfMargin', 'Free cash flow margin']] as const
export const MIN_FOR_MEDIAN = 3
export interface LayerPoint { ticker: string; company: string; v: number; fy: string }
export interface LayerRow { n: number; name: string; points: LayerPoint[]; missing: string[]; median: number | null }
export function median(xs: number[]): number | null {
  if (!xs.length) return null
  const s = [...xs].sort((a, b) => a - b), m = s.length >> 1
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}
export function layerStrips(
  layers: { n: number; name: string }[],
  entities: { ticker?: string; memberships: { layer: number; part: string }[] }[],
  companies: { ticker: string; company: string; fiscalYearEnd: string; derived: Record<string, number | null> }[],
  key: string,
): LayerRow[] {
  return layers.map(l => {
    const tickers = [...new Set(entities.filter(e => e.ticker && e.memberships.some(m => m.layer === l.n && m.part === 'core')).map(e => e.ticker as string))]
    const cos = tickers.map(t => companies.find(c => c.ticker === t)).filter((c): c is (typeof companies)[number] => !!c)
    const points = cos.filter(c => c.derived[key] != null && Number.isFinite(c.derived[key])).map(c => ({ ticker: c.ticker, company: c.company, v: c.derived[key] as number, fy: c.fiscalYearEnd })).sort((a, b) => a.v - b.v)
    const missing = cos.filter(c => c.derived[key] == null).map(c => c.company)
    return { n: l.n, name: l.name, points, missing, median: points.length >= MIN_FOR_MEDIAN ? median(points.map(p => p.v)) : null }
  })
}

// What changed between the two latest fiscal years on file. Only consecutive years (11 to 13 months apart) are compared, a
// percentage change is never taken from a zero or negative base, margins change in percentage points, and nothing is filled in.
export type ChangeKind = 'pct' | 'pp' | 'x'
export interface YearChangeRow { key: string; label: string; kind: 'money' | 'pct' | 'ratio'; prev: number; cur: number; change: number | null; changeKind: ChangeKind | null; flip: 'to-loss' | 'to-profit' | null }
export const CHANGE_ITEMS: [string, string, 'money' | 'pct' | 'ratio'][] = [
  ['revenue', 'Revenue', 'money'], ['operatingMargin', 'Operating margin', 'pct'], ['netIncome', 'Net income', 'money'],
  ['operatingCashFlow', 'Operating cash flow', 'money'], ['capex', 'Capital expenditure', 'money'], ['freeCashFlow', 'Free cash flow', 'money'],
  ['netMargin', 'Net profit margin', 'pct'], ['debtToEquity', 'Debt-to-equity', 'ratio'], ['cash', 'Cash and equivalents', 'money'],
]
export function consecutive(prevEnd: string, curEnd: string) {
  const d = (Date.parse(`${curEnd}T00:00:00Z`) - Date.parse(`${prevEnd}T00:00:00Z`)) / 864e5
  return d >= 330 && d <= 400
}
export function changesOf(ys: FundYear[]): { cur: FundYear; prev: FundYear; rows: YearChangeRow[] } | null {
  const [cur, prev] = ys
  if (!cur || !prev || !consecutive(prev.fiscalYearEnd, cur.fiscalYearEnd)) return null
  const rows: YearChangeRow[] = []
  for (const [key, label, kind] of CHANGE_ITEMS) {
    const a = metricOf(prev, key), b = metricOf(cur, key)
    if (a === null || b === null) continue
    let change: number | null = null, changeKind: ChangeKind | null = null
    if (kind === 'pct') { change = b - a; changeKind = 'pp' }
    else if (kind === 'ratio') { change = b - a; changeKind = 'x' }
    else if (a > 0) { change = b / a - 1; changeKind = 'pct' }
    const flip = key === 'netIncome' ? (a >= 0 && b < 0 ? 'to-loss' : a < 0 && b >= 0 ? 'to-profit' : null) : null
    rows.push({ key, label, kind, prev: a, cur: b, change, changeKind, flip })
  }
  return rows.length ? { cur, prev, rows } : null
}

// Currency movements. Rates are units of a currency per US dollar, so a currency's own change against the dollar is the
// inverse: start rate ÷ latest rate − 1. Positive means the currency strengthened. The start is the last observation on
// or before the period's target date, the same rule as the USD/INR panel; no value is interpolated.
export const FX_PERIODS = ['1 Month', '3 Months', '6 Months', 'YTD', '1 Year'] as const
export function periodStartIndex(dates: string[], p: string): number | null {
  const last = dates.length - 1
  if (last < 1) return null
  const end = new Date(`${dates[last]}T00:00:00Z`)
  const back = (months: number) => { const t = new Date(end); t.setUTCMonth(t.getUTCMonth() - months); return t.toISOString().slice(0, 10) }
  const target = ({ '1 Month': back(1), '3 Months': back(3), '6 Months': back(6), '1 Year': back(12), YTD: `${end.getUTCFullYear() - 1}-12-31` } as Record<string, string>)[p]
  if (!target || dates[0] > target) return null
  for (let i = last; i >= 0; i--) if (dates[i] <= target) return i
  return null
}
export const currencyChange = (startRate: number, latestRate: number) => startRate / latestRate - 1
