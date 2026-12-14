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
    expect(s).toContain('9 reports with the SEC (6 current reports, 3 quarterly reports)')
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

import { categoryCounts } from './viz'
import { CashFlowChart } from './vizcharts'

describe('disclosure categories', () => {
  const cats = (e: { c: string[] }) => e.c
  it('counts each filing once per category, largest first, and drops empty categories', () => {
    const rows = categoryCounts([{ c: ['A'] }, { c: ['A', 'B'] }, { c: ['B', 'B'] }, { c: ['C'] }, { c: ['A'] }], cats, ['A', 'B', 'C', 'D'])
    expect(rows).toEqual([{ name: 'A', n: 3 }, { name: 'B', n: 2 }, { name: 'C', n: 1 }])
  })
  it('breaks ties in the documented category order', () => {
    expect(categoryCounts([{ c: ['B'] }, { c: ['A'] }], cats, ['A', 'B']).map(r => r.name)).toEqual(['A', 'B'])
  })
})

describe('cash flow chart', () => {
  const years = [
    { fye: '2021-01-31', ocf: -45e6, capex: 35e6, fcf: -80e6 },
    { fye: '2022-01-31', ocf: 110e6, capex: null, fcf: null },
    { fye: '2023-01-31', ocf: 545e6, capex: 25e6, fcf: 520e6 },
  ]
  const html = renderToStaticMarkup(<CashFlowChart years={years} company="Example" fmt={v => `${v / 1e6}M`} active="2023-01-31" />)
  it('lists every year in an accessible table, saying when a value is missing', () => {
    expect(html.match(/<tr>/g)).toHaveLength(4)
    expect(html).toContain('<div class="sr-only"><table>')
    expect(html).toContain('<th scope="row">2022-01-31</th><td>110M</td><td>not reported</td><td>not available</td>')
  })
  it('draws a missing value as a gap and keeps a negative operating cash flow below zero', () => {
    expect(html.match(/class="cf-gap"/g)).toHaveLength(1)
    expect(html.match(/class="cf-fcf"/g)).toHaveLength(2)
    expect(html).toContain('-80M')
  })
  it('labels the zero line and highlights the selected year', () => {
    expect(html).toMatch(/>0<\/text>/)
    expect(html.match(/class="cf-sel"/g)).toHaveLength(1)
  })
})

describe('Pulse summary coverage', () => {
  it('names the countries when the companies followed span more than one', () => {
    const s = pulseSummary({ fx: null, filings: { total: 1, by: { '8-K': 1, '10-Q': 0, '10-K': 0 }, to: '2026-12-05' }, newest: null, covered: 23, countries: { 'United States': 21, India: 2 } }).join(' ')
    expect(s).toContain('The 23 technology companies we follow (21 US, 2 Indian) filed 1 report with the SEC (1 current report)')
  })
})

import { periodStart } from './viz'
describe('Narrative periods', () => {
  it('end on the latest day in the data and include it', () => {
    expect(periodStart('2026-12-05', '1')).toBe('2026-12-05')
    expect(periodStart('2026-12-05', '7')).toBe('2026-11-29')
    expect(periodStart('2026-03-01', '30')).toBe('2026-01-31')
  })
  it('means the whole window when no period is chosen or the value is not valid', () => {
    for (const d of ['', '0', '-3', 'x', '2.5']) expect(periodStart('2026-12-05', d)).toBeNull()
    expect(periodStart('', '7')).toBeNull()
  })
})

import { layerStrips, median as med } from './viz'
describe('fundamentals by layer', () => {
  const layers = [{ n: 1, name: 'Chips' }, { n: 2, name: 'Infra' }, { n: 7, name: 'Robots' }]
  const entities = [
    { ticker: 'A', memberships: [{ layer: 1, part: 'core' }, { layer: 2, part: 'core' }] },
    { ticker: 'B', memberships: [{ layer: 1, part: 'core' }] },
    { ticker: 'C', memberships: [{ layer: 1, part: 'core' }, { layer: 2, part: 'enabling' }] },
    { ticker: 'D', memberships: [{ layer: 1, part: 'adjacent' }] },
    { memberships: [{ layer: 1, part: 'core' }] }, // private, no ticker
    { ticker: 'E', memberships: [{ layer: 1, part: 'core' }] },
  ]
  const co = (ticker: string, v: number | null) => ({ ticker, company: ticker, fiscalYearEnd: '2025-12-31', derived: { operatingMargin: v } })
  const companies = [co('A', 0.3), co('B', 0.1), co('C', -0.05), co('D', 0.9), co('E', null)]
  const rows = layerStrips(layers, entities, companies, 'operatingMargin')
  it('counts only core roles of covered companies, in every layer where they hold one', () => {
    expect(rows[0].points.map(p => p.ticker)).toEqual(['C', 'B', 'A'])
    expect(rows[1].points.map(p => p.ticker)).toEqual(['A'])
  })
  it('lists covered companies without the figure instead of dropping them silently', () => {
    expect(rows[0].missing).toEqual(['E'])
  })
  it('gives a median only from three companies up, and nothing for an empty layer', () => {
    expect(rows[0].median).toBe(0.1)
    expect(rows[1].median).toBeNull()
    expect(rows[2]).toMatchObject({ points: [], median: null })
  })
  it('takes the middle of an even count as the mean of the two middle values', () => {
    expect(med([4, 1, 3, 2])).toBe(2.5)
    expect(med([])).toBeNull()
  })
})
