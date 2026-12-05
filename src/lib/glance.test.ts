import { describe, expect, it } from 'vitest'
import type { FundCo } from '../data'
import { addDays, filingsWindow, leader, newestFiling } from './glance'

const co = (ticker: string, derived: Record<string, number | null>): FundCo => ({ ticker, company: `${ticker} Inc`, cik: 1, fiscalYearEnd: '2026-01-31', filed: '2026-03-01', accession: ticker, metrics: { revenue: 1 }, derived, concepts: {}, missing: [] })

describe('dates', () => { it('moves across month and year ends', () => { expect(addDays('2026-03-01', -1)).toBe('2026-02-28'); expect(addDays('2026-01-02', -3)).toBe('2025-12-30') }) })
describe('filings in the last seven days', () => {
  const ev = [{ filed: '2026-12-02', form: '8-K' }, { filed: '2026-12-02', form: '8-K/A' }, { filed: '2026-11-26', form: '10-Q' }, { filed: '2026-11-25', form: '10-K' }, { filed: '2026-12-03', form: '8-K' }]
  it('includes both ends of the window and nothing outside it', () => {
    const w = filingsWindow(ev, '2026-12-02')
    expect(w.from).toBe('2026-11-26'); expect(w.total).toBe(3); expect(w.by).toEqual({ '8-K': 2, '10-Q': 1, '10-K': 0 })
  })
  it('counts an amendment under its parent form', () => expect(filingsWindow([{ filed: '2026-12-02', form: '10-K/A' }], '2026-12-02').by['10-K']).toBe(1))
  it('reports zero rather than inventing activity', () => expect(filingsWindow([], '2026-12-02').total).toBe(0))
})
describe('latest filing', () => {
  it('is the one accepted last', () => expect(newestFiling([{ accepted: '2026-12-01T10:00:00Z', id: 1 }, { accepted: '2026-12-02T08:00:00Z', id: 2 }, { accepted: '2026-11-30T23:00:00Z', id: 3 }])?.id).toBe(2))
  it('is nothing when there are no filings', () => expect(newestFiling([])).toBeNull())
})
describe('annual leaders', () => {
  it('picks the highest value and skips companies with no figure', () => {
    const l = leader([co('A', { g: 0.1 }), co('B', { g: null }), co('C', { g: 0.4 }), co('D', { g: -0.2 })], 'g')
    expect(l).toEqual({ ticker: 'C', company: 'C Inc', value: 0.4 })
  })
  it('can lead with a negative figure when every company is negative', () => expect(leader([co('A', { g: -0.5 }), co('B', { g: -0.1 })], 'g')?.ticker).toBe('B'))
  it('is nothing when nobody reports the figure', () => expect(leader([co('A', { g: null })], 'g')).toBeNull())
})
