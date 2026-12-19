// TradingView's free embeddable widgets, used only where a market-price display is needed.
// The widgets are hosted by TradingView and draw TradingView's data inside their own frame. This site never reads,
// stores or computes anything from them, and none of their figures reach our JSON files or our charts.
//
// Symbols are limited to exchanges that TradingView lists for free widget use (widget-docs/markets, checked 2026-12-19):
//   NASDAQ, NYSE and NYSE Arca (AMEX prefix): delayed stocks, via Cboe One
//   BSE: end-of-day stocks, indices and futures
//   OANDA: real-time forex
// NSE is not on that list, so NIFTY 50 and NSE listings are not shown. TradingView lists no S&P, Dow Jones or Nasdaq
// index provider for widgets, so those indices appear only through exchange-traded funds that track them, labelled as funds.

export type TVTheme = 'light' | 'dark'
export type DataKind = 'delayed' | 'end-of-day' | 'real-time'
export interface TVSymbol { s: string; d: string }

// Exchange prefix to the data type TradingView publishes for it in widgets.
export const TV_EXCHANGES: Record<string, { name: string; kind: DataKind }> = {
  NASDAQ: { name: 'Nasdaq', kind: 'delayed' },
  NYSE: { name: 'NYSE', kind: 'delayed' },
  AMEX: { name: 'NYSE Arca', kind: 'delayed' },
  BSE: { name: 'BSE (Bombay Stock Exchange)', kind: 'end-of-day' },
  OANDA: { name: 'OANDA', kind: 'real-time' },
}
export const KIND_LABEL: Record<DataKind, string> = { delayed: 'delayed', 'end-of-day': 'end of day', 'real-time': 'real time' }

export const exchangeOf = (s: string) => s.split(':')[0]
export const kindOf = (s: string): DataKind | null => TV_EXCHANGES[exchangeOf(s)]?.kind ?? null

export type TVWidget =
  | { kind: 'market-overview'; tabs: { title: string; symbols: TVSymbol[] }[] }
  | { kind: 'symbol-overview'; symbols: TVSymbol[] }
  | { kind: 'stock-heatmap' }
  | { kind: 'hotlists' }

// Symbols a widget will show. Heatmap and hotlists draw US stocks chosen by TradingView, so their exchange is fixed.
export function symbolsOf(w: TVWidget): string[] {
  if (w.kind === 'market-overview') return w.tabs.flatMap(t => t.symbols.map(x => x.s))
  if (w.kind === 'symbol-overview') return w.symbols.map(x => x.s)
  return []
}

// Every symbol must come from an exchange TradingView lists for free widgets; anything else is refused before it is embedded.
export function invalidSymbols(w: TVWidget): string[] {
  return symbolsOf(w).filter(s => !/^[A-Z_]+:[A-Z0-9.]+$/.test(s) || !TV_EXCHANGES[exchangeOf(s)])
}

// The data types a widget carries, for the label beside it. Heatmap and hotlists show US stocks (delayed).
export function kindsOf(w: TVWidget): DataKind[] {
  if (w.kind === 'stock-heatmap' || w.kind === 'hotlists') return ['delayed']
  return [...new Set(symbolsOf(w).map(kindOf).filter((k): k is DataKind => !!k))]
}

export const scriptUrl = (w: TVWidget) => `https://s3.tradingview.com/external-embedding/embed-widget-${w.kind}.js`

// The configuration TradingView's embed script reads. Only documented options are used.
export function tvConfig(w: TVWidget, theme: TVTheme, height: number): Record<string, unknown> {
  const base = { colorTheme: theme, isTransparent: true, locale: 'en', width: '100%', height }
  switch (w.kind) {
    case 'market-overview':
      return { ...base, dateRange: '12M', showChart: true, showSymbolLogo: false, showFloatingTooltip: true, largeChartUrl: '', tabs: w.tabs.map(t => ({ title: t.title, originalTitle: t.title, symbols: t.symbols })) }
    case 'symbol-overview':
      return { ...base, symbols: w.symbols.map(x => [x.d, `${x.s}|12M`]), chartOnly: false, autosize: false, showVolume: false, hideDateRanges: false, scalePosition: 'right', scaleMode: 'Normal', valuesTracking: '1', changeMode: 'price-and-percent', chartType: 'area', lineWidth: 2, dateRanges: ['1m|30', '3m|60', '12m|1D', '60m|1W', 'all|1M'] }
    case 'stock-heatmap':
      return { ...base, exchanges: [], dataSource: 'SPX500', grouping: 'sector', blockSize: 'market_cap_basic', blockColor: 'change', symbolUrl: '', hasTopBar: false, isDataSetEnabled: false, isZoomEnabled: true, hasSymbolTooltip: true, isMonoSize: false }
    case 'hotlists':
      return { ...base, dateRange: '12M', exchange: 'US', showChart: true, showSymbolLogo: false, showFloatingTooltip: false, largeChartUrl: '' }
  }
}

// A covered company's US listing as a TradingView symbol, from its SEC profile. Only Nasdaq and NYSE listings qualify.
export function companySymbol(ticker: string, exchanges: string[] | undefined): string | null {
  const ex = (exchanges ?? []).find(e => e === 'Nasdaq' || e === 'NYSE')
  if (!ex || !/^[A-Z.]+$/.test(ticker)) return null
  return `${ex === 'Nasdaq' ? 'NASDAQ' : 'NYSE'}:${ticker.replace('.', '')}`
}
