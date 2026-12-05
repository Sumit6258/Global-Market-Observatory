import type { FundCo } from '../data'
import { formGroup } from './viz'

const DAY = 864e5
export const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10)

// Filings in the last `days` calendar days up to and including `to`, counted by form. An amendment counts under its parent form.
export function filingsWindow(events: { filed: string; form: string }[], to: string, days = 7) {
  const from = addDays(to, -(days - 1))
  const inside = events.filter(e => e.filed >= from && e.filed <= to)
  const by = { '8-K': 0, '10-Q': 0, '10-K': 0 }
  for (const e of inside) by[formGroup(e.form)]++
  return { from, to, total: inside.length, by }
}
export const newestFiling = <T extends { accepted: string }>(events: T[]): T | null => events.reduce<T | null>((b, e) => (!b || e.accepted > b.accepted ? e : b), null)

// The highest value among companies that report the figure. A company with no figure is never treated as zero.
export function leader(companies: FundCo[], key: string) {
  let best: { ticker: string; company: string; value: number } | null = null
  for (const c of companies) {
    const v = c.derived[key] ?? c.metrics[key] ?? null
    if (v === null) continue
    if (!best || v > best.value) best = { ticker: c.ticker, company: c.company, value: v }
  }
  return best
}
