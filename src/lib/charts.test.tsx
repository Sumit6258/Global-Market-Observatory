import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Chart, yearChange } from './charts'

const fmt = (v: number) => `$${v}`

describe('financial history chart', () => {
  it('refuses to draw a chart from a single observation', () => {
    const html = renderToStaticMarkup(<Chart title="Revenue" points={[{ x: '2025-12-31', v: 10 }, { x: '2024-12-31', v: null }]} kind="bar" fmt={fmt} />)
    expect(html).toContain('at least two validated annual observations')
    expect(html).not.toContain('<svg')
  })
  it('leaves a missing year as an n/a gap instead of filling it', () => {
    const html = renderToStaticMarkup(<Chart title="Revenue" points={[{ x: '2023-12-31', v: 5 }, { x: '2024-12-31', v: null }, { x: '2025-12-31', v: 8 }]} kind="bar" fmt={fmt} />)
    expect(html.match(/class="(pos|neg)/g)).toHaveLength(2)
    expect(html.match(/>n\/a</g)).toHaveLength(1)
    expect(html).toContain('2024-12 not available')
  })
  it('draws no line across a gap', () => {
    const html = renderToStaticMarkup(<Chart title="Margin" points={[{ x: '2022-12-31', v: 1 }, { x: '2023-12-31', v: null }, { x: '2024-12-31', v: 2 }, { x: '2025-12-31', v: 3 }]} kind="line" fmt={fmt} />)
    expect(html.match(/<polyline/g)).toHaveLength(1)
  })
})

describe('year-on-year change', () => {
  const pts = [{ x: '2022', v: 100 }, { x: '2023', v: 150 }, { x: '2024', v: null }, { x: '2025', v: 120 }, { x: '2026', v: -5 }]
  it('reports growth on the previous year', () => expect(yearChange(pts, 1, 'pct')).toBe('+50.0% on the previous year.'))
  it('says so for the first year and for a missing year, instead of inventing a comparison', () => {
    expect(yearChange(pts, 0, 'pct')).toBe('No earlier year to compare.')
    expect(yearChange(pts, 2, 'pct')).toBe('Not available for this year.')
    expect(yearChange(pts, 3, 'pct')).toContain('previous year is not available')
  })
  it('never shows a percentage change from a zero or negative base', () => {
    expect(yearChange([{ x: 'a', v: -10 }, { x: 'b', v: 5 }], 1, 'pct')).toContain('zero or negative')
    expect(yearChange([{ x: 'a', v: 0 }, { x: 'b', v: 5 }], 1, 'pct')).toContain('zero or negative')
  })
  it('reports margins as percentage points', () => expect(yearChange([{ x: 'a', v: 0.2 }, { x: 'b', v: 0.25 }], 1, 'pp')).toBe('+5.0 percentage points on the previous year.'))
  it('makes every year a labelled button only when it can be selected', () => {
    const html = renderToStaticMarkup(<Chart title="Revenue" points={[{ x: '2024-12-31', v: 5 }, { x: '2025-12-31', v: 8 }]} kind="bar" fmt={fmt} onPick={() => {}} active="2025-12-31" />)
    expect(html.match(/role="button"/g)).toHaveLength(2)
    expect(html).toContain('aria-pressed="true"')
    expect(html).toContain('+60.0% on the previous year.')
    expect(html.match(/tabindex="0"/g)).toHaveLength(1)
    expect(renderToStaticMarkup(<Chart title="Revenue" points={[{ x: '2024-12-31', v: 5 }, { x: '2025-12-31', v: 8 }]} kind="bar" fmt={fmt} />)).not.toContain('role="button"')
  })
})
