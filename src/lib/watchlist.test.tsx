import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { WATCH_KEY, WATCH_MAX, cleanTickers, createWatchStore, merged, parseShared, parseStored, sameList, serialize, sharePath, toggled, type StorageLike } from './watchlist'
import { WatchRows } from '../pages/Watchlist'
import type { FundCo, FundFile, FilingsFile } from '../data'

const mem = (init: Record<string, string> = {}): StorageLike & { data: Record<string, string> } => ({
  data: { ...init },
  getItem(k) { return k in this.data ? this.data[k] : null },
  setItem(k, v) { this.data[k] = v },
})

describe('stored list', () => {
  it('round-trips through the versioned format', () => {
    expect(parseStored(serialize(['MSFT', 'NVDA']))).toEqual(['MSFT', 'NVDA'])
  })
  it('reads missing, corrupted, unversioned or hand-edited values as an empty list', () => {
    for (const raw of [null, '', 'not json', '["MSFT"]', '{"v":2,"tickers":["MSFT"]}', '{"v":1,"tickers":"MSFT"}', '{"v":1}']) expect(parseStored(raw)).toEqual([])
  })
  it('upper-cases, trims, de-duplicates and drops malformed entries, keeping pin order', () => {
    expect(cleanTickers([' msft', 'NVDA', 'msft', 42, null, '<script>', '', 'brk.b'])).toEqual(['MSFT', 'NVDA', 'BRK.B'])
  })
  it('caps the list', () => {
    expect(cleanTickers(Array.from({ length: WATCH_MAX + 10 }, (_, i) => `T${i}`))).toHaveLength(WATCH_MAX)
  })
})

describe('list operations', () => {
  it('toggles a ticker in and out', () => {
    expect(toggled(['MSFT'], 'NVDA')).toEqual(['MSFT', 'NVDA'])
    expect(toggled(['MSFT', 'NVDA'], 'MSFT')).toEqual(['NVDA'])
  })
  it('merges a shared list without losing or reordering what was pinned', () => {
    expect(merged(['AMD', 'MSFT'], ['MSFT', 'NVDA'])).toEqual(['AMD', 'MSFT', 'NVDA'])
  })
  it('compares lists in order', () => {
    expect(sameList(['A', 'B'], ['A', 'B'])).toBe(true)
    expect(sameList(['A', 'B'], ['B', 'A'])).toBe(false)
  })
})

describe('shared links', () => {
  it('builds a short address, and an empty list links to the page', () => {
    expect(sharePath(['MSFT', 'NVDA'])).toBe('/watchlist?w=MSFT,NVDA')
    expect(sharePath([])).toBe('/watchlist')
  })
  it('keeps only covered companies when the covered list is known', () => {
    expect(parseShared('msft,ZZZZ,nvda,MSFT', ['MSFT', 'NVDA', 'AMD'])).toEqual(['MSFT', 'NVDA'])
    expect(parseShared('', ['MSFT'])).toEqual([])
    expect(parseShared(null)).toEqual([])
  })
})

describe('watch store', () => {
  it('persists every change and notifies subscribers once per change', () => {
    const s = mem(), store = createWatchStore(() => s), seen = vi.fn()
    store.subscribe(seen)
    store.write(['MSFT'])
    store.write(['MSFT']) // no change, no notification
    store.write(['MSFT', 'NVDA'])
    expect(seen).toHaveBeenCalledTimes(2)
    expect(JSON.parse(s.data[WATCH_KEY])).toEqual({ v: 1, tickers: ['MSFT', 'NVDA'] })
    expect(store.isPersistent()).toBe(true)
  })
  it('loads what an earlier visit saved', () => {
    const store = createWatchStore(() => mem({ [WATCH_KEY]: serialize(['AMD']) }))
    expect(store.read()).toEqual(['AMD'])
  })
  it('keeps working in memory when storage is blocked, and says it is not persistent', () => {
    const blocked: StorageLike = { getItem() { throw new Error('SecurityError') }, setItem() { throw new Error('QuotaExceededError') } }
    const store = createWatchStore(() => blocked)
    expect(store.read()).toEqual([])
    store.write(['MSFT'])
    expect(store.read()).toEqual(['MSFT'])
    expect(store.isPersistent()).toBe(false)
  })
  it('works without any storage at all', () => {
    const store = createWatchStore(() => null)
    store.write(['NVDA'])
    expect(store.read()).toEqual(['NVDA'])
    expect(store.isPersistent()).toBe(false)
  })
  it('follows a change made in another tab', () => {
    const store = createWatchStore(() => mem()), seen = vi.fn()
    store.read(); store.subscribe(seen)
    store.external(serialize(['CRM']))
    expect(store.read()).toEqual(['CRM'])
    store.external(serialize(['CRM']))
    expect(seen).toHaveBeenCalledTimes(1)
    store.external(null)
    expect(store.read()).toEqual([])
  })
})

const year = (fye: string, revenue: number | null) => ({ fiscalYearEnd: fye, filed: '2026-01-01', accession: 'x', metrics: { revenue }, derived: {} })
const co = (ticker: string, company: string, history: ReturnType<typeof year>[]): FundCo => ({
  ticker, company, cik: 1, fiscalYearEnd: history[0].fiscalYearEnd, filed: '2026-01-01', accession: 'a',
  metrics: { revenue: history[0].metrics.revenue }, derived: { revenueGrowth: 0.1, operatingMargin: 0.25 }, concepts: {}, missing: [], history,
})
const fund = { retrievedAt: '', schema: [], unmapped: [], companies: [co('MSFT', 'Microsoft', [year('2026-06-30', 300e9), year('2025-06-30', null), year('2024-06-30', 200e9)])] } as FundFile
const filings: FilingsFile = { retrievedAt: '2026-12-05', since: '2026-08-07', events: [
  { ticker: 'MSFT', company: 'Microsoft', form: '8-K', filed: '2026-10-01', accepted: '2026-10-01T20:00:00Z', period: null, items: [], url: 'u1', accession: 'acc-1' },
  { ticker: 'MSFT', company: 'Microsoft', form: '10-Q', filed: '2026-10-29', accepted: '2026-10-29T20:00:00Z', period: '2026-09-30', items: [], url: 'u2', accession: 'acc-2' },
] }
const render = (tickers: string[], limit?: number) => renderToStaticMarkup(<MemoryRouter><WatchRows tickers={tickers} data={{ fund, filings }} limit={limit} /></MemoryRouter>)

describe('My companies rows', () => {
  it('shows the latest 10-K figures and the newest filing, with no price', () => {
    const html = render(['MSFT'])
    expect(html).toContain('Microsoft')
    expect(html).toContain('$300.0B')
    expect(html).toContain('FY ended 2026-06-30')
    expect(html).toContain('Form 10-Q')
    expect(html).toContain('acc-2')
    expect(html).not.toMatch(/price|share price|market cap/i)
  })
  it('draws revenue oldest to newest and leaves a missing year as a gap, not an estimate', () => {
    const html = render(['MSFT'])
    expect(html).toContain('fiscal year ended 2025-06-30 not reported')
    expect(html.match(/class="gap"/g)).toHaveLength(1)
    expect(html.indexOf('2024-06-30')).toBeLessThan(html.indexOf('2026-06-30 $300.0B'))
  })
  it('says plainly when a pinned company is no longer covered, and lets it be removed', () => {
    const html = render(['ZZZZ'])
    expect(html).toContain('no longer covered')
    expect(html).toContain('aria-pressed="false"')
  })
  it('respects the row limit used on the Pulse page', () => {
    expect(render(['MSFT', 'ZZZZ'], 1).match(/class="w-row/g)).toHaveLength(1)
  })
})
