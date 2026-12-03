import { describe, expect, it } from 'vitest'
import type { FundCo, FundYear } from '../data'
import { alignByOrdinal, bubblePoints, indexTo100, layerGroups, metricOf, nearestIndex, niceTicks, rangeIndices, rangeStart, weekBuckets, weekStart } from './viz'

const days = Array.from({ length: 800 }, (_, i) => new Date(Date.UTC(2024, 0, 1 + i)).toISOString().slice(0, 10))

describe('time ranges', () => {
  const last = days[days.length - 1]
  it('counts back from the last observation', () => {
    expect(rangeStart('2026-03-31', '1M')).toBe('2026-03-03')
    expect(rangeStart('2026-11-29', 'YTD')).toBe('2025-12-31')
    expect(rangeStart('2026-11-29', '1Y')).toBe('2025-11-29')
    expect(rangeStart('2026-11-29', '5Y')).toBe('2021-11-29')
    expect(last).toBe('2026-03-10')
  })
  it('starts at the last observation on or before the start date', () => {
    const idx = rangeIndices(days, '1M')
    expect(days[idx[0]] <= rangeStart(last, '1M')).toBe(true)
    expect(days[idx[1]] > rangeStart(last, '1M')).toBe(true)
    expect(idx[idx.length - 1]).toBe(days.length - 1)
  })
  it('returns everything when history is shorter than the range', () => expect(rangeIndices(days.slice(-10), '1Y')).toHaveLength(10))
  it('handles empty input', () => expect(rangeIndices([], '1Y')).toEqual([]))
  it('finds the nearest observation', () => {
    const xs = [0, 10, 20, 40]
    expect([nearestIndex(xs, -5), nearestIndex(xs, 4), nearestIndex(xs, 6), nearestIndex(xs, 31), nearestIndex(xs, 99)]).toEqual([0, 0, 1, 3, 3])
  })
})

describe('axis helpers', () => {
  it('builds round ticks that cover the data', () => {
    const t = niceTicks(93.2, 96.7, 4)
    expect(t.lo).toBeLessThanOrEqual(93.2); expect(t.hi).toBeGreaterThanOrEqual(96.7)
    expect(t.ticks.length).toBeGreaterThanOrEqual(3)
  })
  it('copes with a flat series', () => { const t = niceTicks(5, 5); expect(t.hi).toBeGreaterThan(t.lo) })
  it('indexes a series to 100 and keeps gaps', () => expect(indexTo100([null, 50, 75, null, 100])).toEqual([null, 100, 150, null, 200]))
  it('returns only gaps when there is no usable base', () => expect(indexTo100([null, 0, null])).toEqual([null, null, null]))
})

describe('filing activity', () => {
  it('uses Monday-based weeks', () => { expect(weekStart('2026-11-25')).toBe('2026-11-23'); expect(weekStart('2026-11-23')).toBe('2026-11-23'); expect(weekStart('2026-11-29')).toBe('2026-11-23') })
  it('counts filings per week by form group, including empty weeks and amendments', () => {
    const b = weekBuckets([{ filed: '2026-11-24', form: '8-K' }, { filed: '2026-11-25', form: '8-K/A' }, { filed: '2026-11-12', form: '10-Q' }, { filed: '2026-11-13', form: '10-K/A' }], '2026-11-10', '2026-11-26')
    expect(b.map(x => x.week)).toEqual(['2026-11-09', '2026-11-16', '2026-11-23'])
    expect(b.map(x => x.total)).toEqual([2, 0, 2])
    expect(b[2]['8-K']).toBe(2); expect(b[0]['10-Q']).toBe(1); expect(b[0]['10-K']).toBe(1)
  })
})

const co = (ticker: string, revenue: number | null, derived: Record<string, number | null>, metrics: Record<string, number | null> = {}): FundCo =>
  ({ ticker, company: ticker, cik: 1, fiscalYearEnd: '2026-01-31', filed: '2026-03-01', accession: 'A-1', metrics: { revenue, ...metrics }, derived, concepts: {}, missing: [] })

describe('fundamentals map', () => {
  it('plots only companies with every figure and says why the rest are left out', () => {
    const { plotted, skipped } = bubblePoints([co('A', 100, { revenueGrowth: 0.2, operatingMargin: 0.3 }), co('B', 50, { revenueGrowth: null, operatingMargin: 0.1 }), co('C', 50, { revenueGrowth: 0.1, operatingMargin: null }), co('D', null, { revenueGrowth: 0.1, operatingMargin: 0.1 })], 'revenueGrowth', 'operatingMargin')
    expect(plotted.map(p => p.ticker)).toEqual(['A'])
    expect(skipped).toEqual([{ ticker: 'B', reason: 'no revenueGrowth' }, { ticker: 'C', reason: 'no operatingMargin' }, { ticker: 'D', reason: 'no revenue' }])
  })
  it('does not treat a zero or negative figure as missing', () => expect(bubblePoints([co('Z', 10, { revenueGrowth: 0, operatingMargin: -0.2 })], 'revenueGrowth', 'operatingMargin').plotted).toHaveLength(1))
})

describe('comparison alignment', () => {
  it('aligns fiscal years by order, oldest first, padded with gaps', () => {
    expect(alignByOrdinal([3, 2, 1], 5)).toEqual([null, null, 1, 2, 3])
    expect(alignByOrdinal([6, 5, 4, 3, 2, 1], 4)).toEqual([3, 4, 5, 6])
  })
  it('reads derived figures before reported ones and keeps gaps', () => {
    const y = { fiscalYearEnd: '2026-01-31', filed: 'x', accession: 'a', metrics: { revenue: 10, netIncome: null }, derived: { operatingMargin: 0.2 } } as FundYear
    expect(metricOf(y, 'operatingMargin')).toBe(0.2); expect(metricOf(y, 'revenue')).toBe(10); expect(metricOf(y, 'netIncome')).toBeNull(); expect(metricOf(null, 'revenue')).toBeNull()
  })
})

describe('layer grouping', () => {
  const layers = [{ n: 1, name: 'Chips' }, { n: 2, name: 'Cloud' }, { n: 3, name: 'Empty' }]
  const of: Record<string, number> = { A: 1, B: 2, C: 1 }
  it('puts every company in exactly one group, in layer order', () => {
    const g = layerGroups(['A', 'B', 'C'], t => of[t] ?? 0, layers)
    expect(g.map(x => x.head)).toEqual(['1. Chips', '2. Cloud'])
    expect(g.flatMap(x => x.tickers).sort()).toEqual(['A', 'B', 'C'])
  })
  it('lists a company with no layer last instead of dropping its filings', () => {
    const g = layerGroups(['A', 'Z'], t => of[t] ?? 0, layers)
    expect(g[g.length - 1]).toEqual({ head: 'Not placed in the value chain', tickers: ['Z'] })
    expect(g.flatMap(x => x.tickers).sort()).toEqual(['A', 'Z'])
  })
})
