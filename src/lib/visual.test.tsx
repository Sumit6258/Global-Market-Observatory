import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Chg } from '../ui'
import { LIST_PAGE, visibleCount } from './viz'
import { pulseSummary } from './glance'

describe('change display', () => {
  it('shows a zero change as unchanged, without an arrow or a market colour', () => {
    for (const r of [0, 0.00001, -0.00004]) {
      const html = renderToStaticMarkup(<Chg r={r} />)
      expect(html).toContain('unchanged')
      expect(html).not.toMatch(/▲|▼|class="up"|class="dn"/)
    }
  })
  it('keeps the arrows for real moves', () => {
    expect(renderToStaticMarkup(<Chg r={0.0123} />)).toMatch(/class="up".*▲.*\+1\.23%/)
    expect(renderToStaticMarkup(<Chg r={-0.0175} />)).toMatch(/class="dn".*▼.*−1\.75%/)
    expect(renderToStaticMarkup(<Chg r={null} />)).toContain('n/a')
  })
})

describe('long lists render a page at a time', () => {
  it('starts with one page and never shows more rows than exist', () => {
    expect(visibleCount(102, LIST_PAGE)).toBe(20)
    expect(visibleCount(7, LIST_PAGE)).toBe(7)
    expect(visibleCount(102, 40)).toBe(40)
    expect(visibleCount(102, 500)).toBe(102)
  })
  it('extends to a selected row beyond the current page', () => {
    expect(visibleCount(102, 20, 57)).toBe(58)
    expect(visibleCount(102, 20, 5)).toBe(20)
    expect(visibleCount(102, 20, -1)).toBe(20)
  })
})

describe('Pulse summary', () => {
  const filings = { total: 9, by: { '8-K': 6, '10-Q': 3, '10-K': 0 }, to: '2026-12-05' }
  it('is written only from the rate and the filings, with dates and counts from the data', () => {
    const s = pulseSummary({ fx: { value: 92.8, asOf: '2026-12-06', monthChange: -0.0175 }, filings, newest: { company: 'Amazon', form: '8-K', filed: '2026-12-04' }, covered: 21 }).join(' ')
    expect(s).toContain('92.80 Indian rupees')
    expect(s).toContain('6 Dec 2026')
    expect(s).toContain('down 1.75% over the past month')
    expect(s).toContain('21 US technology companies')
    expect(s).toContain('9 reports with the SEC (6 8-K, 3 10-Q)')
    expect(s).toContain("Amazon's Form 8-K on 4 Dec 2026")
    expect(s).not.toMatch(/stock|index|price|rall|surge|plunge/i)
  })
  it('says unchanged rather than up for a zero move, and handles a quiet week', () => {
    const s = pulseSummary({ fx: { value: 92.8, asOf: '2026-12-06', monthChange: 0 }, filings: { ...filings, total: 0, by: { '8-K': 0, '10-Q': 0, '10-K': 0 } }, newest: null, covered: 21 }).join(' ')
    expect(s).toContain('unchanged over the past month')
    expect(s).toContain('filed nothing with the SEC')
  })
  it('drops a sentence when its data is missing instead of guessing', () => {
    expect(pulseSummary({ fx: null, filings: null, newest: null, covered: 0 })).toEqual([])
    expect(pulseSummary({ fx: { value: 90, asOf: '2026-12-06', monthChange: null }, filings: null, covered: 0 })).toEqual(['The US dollar was worth 90.00 Indian rupees on the 6 Dec 2026 reference rate.'])
  })
})
