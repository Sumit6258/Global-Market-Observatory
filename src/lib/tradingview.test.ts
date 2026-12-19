import { describe, expect, it } from 'vitest'
import { companySymbol, invalidSymbols, kindsOf, scriptUrl, symbolsOf, tvConfig, TV_EXCHANGES } from './tradingview'
import { HEATMAP, HOTLISTS, PULSE_OVERVIEW } from '../pages/MarketsTV'

describe('TradingView widgets', () => {
  it('only embeds symbols from exchanges TradingView offers in free widgets', () => {
    for (const w of [PULSE_OVERVIEW, HEATMAP, HOTLISTS]) expect(invalidSymbols(w)).toEqual([])
    expect(Object.keys(TV_EXCHANGES)).not.toContain('NSE')
  })
  it('refuses NSE and unknown prefixes rather than embedding them', () => {
    expect(invalidSymbols({ kind: 'symbol-overview', symbols: [{ s: 'NSE:NIFTY', d: 'NIFTY 50' }, { s: 'SP:SPX', d: 'S&P 500' }, { s: 'NASDAQ:NVDA', d: 'NVIDIA' }] })).toEqual(['NSE:NIFTY', 'SP:SPX'])
  })
  it('labels data by what TradingView publishes per exchange', () => {
    expect(kindsOf(PULSE_OVERVIEW).sort()).toEqual(['delayed', 'end-of-day', 'real-time'])
    expect(kindsOf(HEATMAP)).toEqual(['delayed'])
    expect(kindsOf({ kind: 'symbol-overview', symbols: [{ s: 'BSE:SENSEX', d: 'Sensex' }] })).toEqual(['end-of-day'])
  })
  it('names index funds as funds, never as the index itself', () => {
    const funds = PULSE_OVERVIEW.kind === 'market-overview' ? PULSE_OVERVIEW.tabs[0].symbols : []
    for (const f of funds) expect(f.d).toMatch(/fund tracking/)
    expect(symbolsOf(PULSE_OVERVIEW)).not.toContain('SP:SPX')
  })
  it('builds the documented configuration, transparent and in the site theme', () => {
    const c = tvConfig(PULSE_OVERVIEW, 'dark', 500)
    expect(c).toMatchObject({ colorTheme: 'dark', isTransparent: true, height: 500, width: '100%', locale: 'en' })
    expect((c.tabs as { symbols: unknown[] }[]).length).toBe(4)
    expect(tvConfig({ kind: 'symbol-overview', symbols: [{ s: 'NYSE:IBM', d: 'IBM' }] }, 'light', 400).symbols).toEqual([['IBM', 'NYSE:IBM|12M']])
    expect(scriptUrl(HEATMAP)).toBe('https://s3.tradingview.com/external-embedding/embed-widget-stock-heatmap.js')
  })
  it('maps a company’s US listing from its SEC profile, and nothing else', () => {
    expect(companySymbol('NVDA', ['Nasdaq'])).toBe('NASDAQ:NVDA')
    expect(companySymbol('WIT', ['NYSE'])).toBe('NYSE:WIT')
    expect(companySymbol('XYZ', ['OTC'])).toBeNull()
    expect(companySymbol('XYZ', undefined)).toBeNull()
  })
})
