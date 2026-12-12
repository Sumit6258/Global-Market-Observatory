import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import type { Filing, FundCo } from '../data'
import { ActivityBars, CompareChart, FilingTimeline, FundamentalsMap, TimeChart } from './vizcharts'

vi.spyOn(console, 'error').mockImplementation(() => {}) // useLayoutEffect warns when rendering on the server
const count = (html: string, needle: RegExp) => (html.match(needle) ?? []).length
const chartOnly = (html: string) => html.split('<p class="keyrow">')[0]

describe('CompareChart', () => {
  const fmt = (v: number) => String(v)
  it('breaks the line at a missing year instead of joining across it', () => {
    const html = renderToStaticMarkup(<CompareChart title="t" labels={['a', 'b', 'c', 'd', 'e', 'f']} fmt={fmt} series={[{ id: 'X', name: 'X', values: [1, 2, null, 4, 5, 6], ends: [null, null, null, null, null, null] }]} />)
    expect(count(chartOnly(html), /<polyline/g)).toBe(2)
    expect(count(chartOnly(html), /class="cm"/g)).toBe(5) // five real points, none invented for the gap
  })
  it('says so when there is nothing to draw', () => {
    expect(renderToStaticMarkup(<CompareChart title="t" labels={['a']} fmt={fmt} series={[{ id: 'X', name: 'X', values: [null], ends: [null] }]} />)).toContain('No figures are available')
  })
  it('draws one line per company and gives each its own marker shape', () => {
    const s = (id: string) => ({ id, name: id, values: [1, 2, 3], ends: [null, null, null] as (string | null)[] })
    const html = renderToStaticMarkup(<CompareChart title="t" labels={['a', 'b', 'c']} fmt={fmt} series={[s('A'), s('B'), s('C'), s('D')]} />)
    expect(count(chartOnly(html), /<polyline/g)).toBe(4)
    // circle, square, triangle and diamond: four different path shapes, so lines stay distinguishable without colour
    const shapes = new Set([...chartOnly(html).matchAll(/<path d="([^"]+)" class="cm"/g)].map(m => m[1].replace(/[^A-Za-z]/g, '')))
    expect(shapes.size).toBe(4)
  })
})

describe('TimeChart', () => {
  const dates = Array.from({ length: 400 }, (_, i) => new Date(Date.UTC(2025, 0, 1 + i)).toISOString().slice(0, 10))
  const values = dates.map((_, i) => 90 + Math.sin(i / 20) * 3)
  it('offers the six ranges and describes the series for assistive technology', () => {
    const html = renderToStaticMarkup(<MemoryRouter><TimeChart dates={dates} values={values} label="USD/INR" unit="INR per USD" decimals={4} /></MemoryRouter>)
    for (const r of ['1M', '3M', '6M', 'YTD', '1Y', '5Y']) expect(html).toContain(`>${r}</button>`)
    expect(html).toContain('aria-label="USD/INR, ')
    expect(html).toContain('INR per USD')
  })
})

const f = (ticker: string, filed: string, form: string, accession: string): Filing => ({ ticker, company: ticker, accession, form, filed, accepted: `${filed}T12:00:00.000Z`, period: null, items: [], url: `https://www.sec.gov/${accession}` })
describe('filing charts', () => {
  const events = [f('AAA', '2026-11-02', '8-K', 'a1'), f('AAA', '2026-11-02', '10-Q', 'a2'), f('BBB', '2026-11-10', '10-K', 'b1'), f('BBB', '2026-11-11', '8-K/A', 'b2')]
  it('weekly bars account for every filing', () => {
    const html = renderToStaticMarkup(<ActivityBars events={events} from="2026-11-01" to="2026-11-12" />)
    const total = [...html.matchAll(/: (\d+) filings \(/g)].reduce((a, m) => a + Number(m[1]), 0)
    expect(total).toBe(events.length)
  })
  it('the timeline draws one marker per filing, hollow for amendments, and keeps same-day filings on their date', () => {
    const html = renderToStaticMarkup(<FilingTimeline events={events} visible={() => true} onSelect={() => {}} group="company" from="2026-11-01" to="2026-11-12" />)
    expect(count(html, /class="mk /g)).toBe(4)
    expect(count(html, /class="mk [^"]*\bam\b/g)).toBe(1)
    const hits = [...html.matchAll(/aria-label="AAA filed Form [^"]+"[^>]*>.*?<ellipse cx="([\d.]+)" cy="([\d.]+)" rx="([\d.]+)" ry="([\d.]+)"/g)].map(m => m.slice(1).map(Number))
    expect(hits).toHaveLength(2)
    expect(new Set(hits.map(h => h[0])).size).toBe(1) // both stay on their filing date
    expect(Math.abs(hits[0][1] - hits[1][1])).toBeGreaterThanOrEqual(hits[0][3] + hits[1][3]) // their tap targets do not overlap
  })
  it('the layer grouping never drops a company the registry cannot place', () => {
    const html = renderToStaticMarkup(<FilingTimeline events={events} visible={() => true} onSelect={() => {}} group="layer" from="2026-11-01" to="2026-11-12" />)
    expect(html).toContain('Not placed in the value chain')
    expect(count(html, /class="mk /g)).toBe(4)
  })
})

const co = (ticker: string, revenue: number, g: number | null, m: number | null): FundCo => ({ ticker, company: `${ticker} Inc`, cik: 1, fiscalYearEnd: '2026-01-31', filed: '2026-03-01', accession: ticker, metrics: { revenue }, derived: { revenueGrowth: g, operatingMargin: m }, concepts: {}, missing: [] })
describe('FundamentalsMap', () => {
  it('plots what has figures and names what does not', () => {
    const html = renderToStaticMarkup(<MemoryRouter><FundamentalsMap companies={[co('AAA', 100, 0.2, 0.3), co('BBB', 50, 0.1, 0.1), co('CCC', 70, 0.05, null)]} /></MemoryRouter>)
    expect(count(html, /class="bub/g)).toBe(2)
    expect(html).toContain('Not plotted for lack of a figure: CCC')
    expect(html).toContain('not of prices')
  })
  it('does not draw an empty chart', () => {
    expect(renderToStaticMarkup(<MemoryRouter><FundamentalsMap companies={[co('CCC', 70, null, null)]} /></MemoryRouter>)).toContain('Nothing can be plotted')
  })
})
