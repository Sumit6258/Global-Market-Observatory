import { describe, expect, it } from 'vitest'
import { SOURCES, visibleSources } from '../config'

describe('data sources shown on the Methodology page', () => {
  it('omits the DEMO fixture generator from production builds', () => {
    const prod = visibleSources(false)
    expect(prod.map(s => s.id)).not.toContain('demo-fixtures')
    for (const s of prod) expect(`${s.name} ${s.supplies} ${s.access}`).not.toMatch(/synthetic|seeded random/i)
  })

  it('keeps every real provider in production, including the display-only TradingView widgets', () => {
    expect(visibleSources(false).map(s => s.id)).toEqual(SOURCES.filter(s => s.id !== 'demo-fixtures').map(s => s.id))
    expect(visibleSources(false).map(s => s.id)).toEqual(expect.arrayContaining(['sec-edgar', 'frankfurter', 'tradingview']))
  })

  it('lists the DEMO fixture generator in DEMO builds, where it is the source', () => {
    expect(visibleSources(true).map(s => s.id)).toContain('demo-fixtures')
  })
})
