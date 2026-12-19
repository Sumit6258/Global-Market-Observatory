import { describe, expect, it } from 'vitest'
import type { FundCo, FundYear } from '../data'
import { alignByOrdinal, bubblePoints, customSpan, indexTo100, layerGroups, measure, metricOf, nextInDirection, nearestIndex, niceTicks, rangeIndices, rangeStart, weekBuckets, weekStart, changesOf, periodStartIndex, currencyChange } from './viz'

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

describe('zoomed ranges kept in the address', () => {
  const d = ['2026-01-01', '2026-01-02', '2026-01-05', '2026-01-06', '2026-01-07', '2026-01-08']
  it('maps a from_to range onto the observations inside it', () => { expect(customSpan(d, '2026-01-02_2026-01-07')).toEqual([1, 4]) })
  it('snaps to the nearest observation when the dates fall on a weekend', () => { expect(customSpan(d, '2026-01-03_2026-01-08')).toEqual([2, 5]) })
  it('rejects ranges that are malformed, empty or too short to draw', () => {
    for (const bad of ['1Y', '', '2026-01-02', '2026-01-07_2026-01-02', '2027-01-01_2027-02-01', '2026-01-05_2026-01-06']) expect(customSpan(d, bad), bad).toBeNull()
  })
})
describe('measuring a period', () => {
  it('reports the change in either direction of selection', () => {
    const a = measure(['2026-01-01', '2026-01-11'], [100, 110], 0, 1), b = measure(['2026-01-01', '2026-01-11'], [100, 110], 1, 0)
    expect(a).toEqual(b); expect(a.change).toBeCloseTo(0.1); expect(a.diff).toBeCloseTo(10); expect(a.days).toBe(10)
  })
})
describe('arrow-key movement', () => {
  // rows of marks, like the filing timeline; a2b is a second filing on the same day as a2
  const pts = [{ id: 'a1', x: 10, y: 0, row: 'a' }, { id: 'a2', x: 60, y: 0, row: 'a' }, { id: 'a2b', x: 60, y: 8, row: 'a' }, { id: 'a3', x: 200, y: 0, row: 'a' }, { id: 'b1', x: 12, y: 30, row: 'b' }, { id: 'b2', x: 130, y: 30, row: 'b' }, { id: 'c1', x: 70, y: 60, row: 'c' }]
  it('moves along a row to the next mark in time, never into another row', () => {
    expect(nextInDirection(pts, 'a1', 'right', true)).toBe('a2')
    expect(nextInDirection(pts, 'a2', 'right', true)).toBe('a3')
    expect(nextInDirection(pts, 'a3', 'left', true)).toBe('a2')
    expect(nextInDirection(pts, 'b1', 'right', true)).toBe('b2')
  })
  it('goes down and up to the nearest row, landing on the mark closest in time', () => {
    expect(nextInDirection(pts, 'a1', 'down', true)).toBe('b1')
    expect(nextInDirection(pts, 'a3', 'down', true)).toBe('b2')
    expect(nextInDirection(pts, 'b2', 'down', true)).toBe('c1')
    expect(nextInDirection(pts, 'c1', 'up', true)).toBe('b1')
  })
  it('steps through filings stacked on the same day before leaving the row', () => {
    expect(nextInDirection(pts, 'a2', 'down', true)).toBe('a2b')
    expect(nextInDirection(pts, 'a2b', 'up', true)).toBe('a2')
    expect(nextInDirection(pts, 'a2b', 'down', true)).toBe('b1')
  })
  it('stops at the edge instead of wrapping', () => { expect(nextInDirection(pts, 'a3', 'right', true)).toBeNull(); expect(nextInDirection(pts, 'a1', 'up', true)).toBeNull(); expect(nextInDirection(pts, 'c1', 'down', true)).toBeNull() })
  it('picks the nearest in a free layout such as a scatter plot', () => {
    const s = [{ id: 'p', x: 0, y: 0 }, { id: 'near', x: 20, y: 5 }, { id: 'far', x: 90, y: 0 }, { id: 'up', x: 3, y: -40 }]
    expect(nextInDirection(s, 'p', 'right')).toBe('near'); expect(nextInDirection(s, 'p', 'up')).toBe('up'); expect(nextInDirection(s, 'near', 'left')).toBe('p')
  })
  it('falls back to the first mark if the current one is unknown', () => { expect(nextInDirection(pts, 'missing', 'right', true)).toBe('a1') })
})

describe('what changed between the two latest fiscal years', () => {
  // Sify Technologies, 20-F for fiscal 2025 (INR): figures as reported in the filing.
  const y = (fiscalYearEnd: string, metrics: Record<string, number | null>, derived: Record<string, number | null>) => ({ fiscalYearEnd, filed: '2025-06-09', accession: 'a', metrics, derived })
  const fy25 = y('2025-03-31', { revenue: 39885580000, netIncome: -784958000, capex: 11093921000, operatingCashFlow: 8647075000, cash: 4997210000 }, { operatingMargin: 2256791000 / 39885580000, freeCashFlow: -2446846000, debtToEquity: null })
  const fy24 = y('2024-03-31', { revenue: 35633922000, netIncome: 168939000, capex: 11121455000, operatingCashFlow: 5934065000, cash: 4105489000 }, { operatingMargin: 2399411000 / 35633922000, freeCashFlow: -5187390000, debtToEquity: null })
  const ch = changesOf([fy25, fy24])!
  const row = (k: string) => ch.rows.find(r => r.key === k)!
  it('takes revenue growth from the two reported years', () => expect(row('revenue').change).toBeCloseTo(39885580000 / 35633922000 - 1, 10))
  it('reports margin changes in percentage points', () => {
    expect(row('operatingMargin').changeKind).toBe('pp')
    expect(row('operatingMargin').change! * 100).toBeCloseTo(-1.075, 2)
  })
  it('flags a swing from profit to loss', () => expect(row('netIncome').flip).toBe('to-loss'))
  it('never takes a percentage of a negative base', () => {
    expect(row('freeCashFlow').prev).toBeLessThan(0)
    expect(row('freeCashFlow').change).toBeNull()
  })
  it('leaves out an item missing in either year', () => expect(ch.rows.some(r => r.key === 'debtToEquity')).toBe(false))
  it('compares only consecutive fiscal years', () => {
    expect(changesOf([fy25, { ...fy24, fiscalYearEnd: '2023-03-31' }])).toBeNull()
    expect(changesOf([fy25])).toBeNull()
  })
})

describe('currency movements', () => {
  const dates = ['2025-12-31', '2026-01-02', '2026-11-14', '2026-12-14', '2026-12-15']
  it('starts a period at the last observation on or before its target date', () => {
    expect(periodStartIndex(dates, '1 Month')).toBe(2)
    expect(periodStartIndex(dates, 'YTD')).toBe(0)
    expect(periodStartIndex(dates, '1 Year')).toBeNull()
  })
  it('reports the currency’s own change against the dollar', () => {
    // 88 rupees per dollar falling to 80 means the rupee strengthened by 10%.
    expect(currencyChange(88, 80)).toBeCloseTo(0.1, 12)
    expect(currencyChange(80, 88)).toBeCloseTo(-0.0909, 4)
  })
})
