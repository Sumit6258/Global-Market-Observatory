// currency: the presentation currency of the revenue figure. Growth and margin are ratios, so they compare across currencies.
export interface Row { ticker: string; company: string; industry: string; layer: string; fy: string | null; revenue: number | null; growth: number | null; margin: number | null; currency?: string }
export type SortKey = 'company' | 'ticker' | 'layer' | 'fy' | 'revenue' | 'growth' | 'margin'
export const SORT_KEYS: SortKey[] = ['company', 'ticker', 'layer', 'fy', 'revenue', 'growth', 'margin']
export const isNumericKey = (k: SortKey) => k === 'revenue' || k === 'growth' || k === 'margin'

// A company with no figure goes to the bottom in both directions, so a gap is never ranked as a zero.
export function sortRows(rows: Row[], key: SortKey, dir: 'asc' | 'desc'): Row[] {
  const mul = dir === 'asc' ? 1 : -1
  const missing = (v: unknown) => v === null || v === undefined || v === ''
  return [...rows].sort((a, b) => {
    const x = a[key], y = b[key]
    if (missing(x) || missing(y)) return missing(x) && missing(y) ? a.company.localeCompare(b.company) : missing(x) ? 1 : -1
    // Amounts in different currencies are never ranked against each other: US dollar figures first, then each other currency.
    if (key === 'revenue') { const ca = a.currency ?? 'USD', cb = b.currency ?? 'USD'; if (ca !== cb) return ca === 'USD' ? -1 : cb === 'USD' ? 1 : ca.localeCompare(cb) }
    const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y))
    return c * mul || a.company.localeCompare(b.company)
  })
}
// Bar length as a share of the largest absolute value, capped at 100.
export const barPct = (v: number | null, max: number) => (v === null || !(max > 0) ? 0 : Math.min(100, (Math.abs(v) / max) * 100))
export const nextDir = (current: SortKey, dir: 'asc' | 'desc', clicked: SortKey): 'asc' | 'desc' =>
  clicked === current ? (dir === 'asc' ? 'desc' : 'asc') : isNumericKey(clicked) ? 'desc' : 'asc'
