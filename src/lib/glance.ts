import type { FundCo } from '../data'
import { formGroup, GROUP_WORDS } from './viz'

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

const longDay = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })

// The opening summary on the Pulse page, written only from published data: the USD/INR reference rate and SEC filings.
// It says nothing about prices or markets it has no data for. A missing input drops its sentence.
export function pulseSummary(i: {
  fx?: { value: number; asOf: string; monthChange: number | null } | null
  filings?: { total: number; by: Record<'8-K' | '10-Q' | '10-K', number>; to: string } | null
  newest?: { company: string; form: string; filed: string } | null
  covered: number
  // How many of the covered companies are in each country, for example { 'United States': 21, India: 2 }.
  countries?: Record<string, number>
}): string[] {
  const out: string[] = []
  if (i.fx) {
    const c = i.fx.monthChange
    const move = c === null ? '' : Math.abs(c) < 0.00005 ? ', unchanged over the past month' : `, ${c > 0 ? 'up' : 'down'} ${Math.abs(c * 100).toFixed(2)}% over the past month`
    out.push(`The US dollar was worth ${i.fx.value.toFixed(2)} Indian rupees on the ${longDay(i.fx.asOf)} reference rate${move}.`)
  }
  if (i.filings && i.covered > 0) {
    const f = i.filings
    const parts = (['8-K', '10-Q', '10-K'] as const).filter(k => f.by[k] > 0).map(k => `${f.by[k]} ${GROUP_WORDS[k][f.by[k] === 1 ? 0 : 1]}`)
    const what = f.total === 0 ? 'filed nothing with the SEC' : `filed ${f.total} ${f.total === 1 ? 'report' : 'reports'} with the SEC (${parts.join(', ')})`
    const where = Object.entries(i.countries ?? {}).filter(([, n]) => n > 0)
    const who = where.length > 1 ? `The ${i.covered} technology companies we follow (${where.map(([c, n]) => `${n} ${c === 'United States' ? 'US' : c === 'India' ? 'Indian' : `from ${c}`}`).join(', ')})` : `The ${i.covered} ${where[0]?.[0] === 'India' ? 'Indian' : 'US'} technology companies we follow`
    out.push(`${who} ${what} in the seven days to ${longDay(f.to)}${i.newest ? `; the most recent is ${i.newest.company}'s Form ${i.newest.form} on ${longDay(i.newest.filed)}` : ''}.`)
  }
  return out
}
