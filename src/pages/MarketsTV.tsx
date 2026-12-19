import { Link } from 'react-router-dom'
import { TradingViewEmbed } from '../lib/TradingViewEmbed'
import { companySymbol, type TVWidget } from '../lib/tradingview'

// Market prices on Pulse. Every symbol is on an exchange TradingView offers in free widgets, and each tab says whether
// its prices are delayed, end of day or real time, as TradingView publishes it for that exchange.
export const PULSE_OVERVIEW: TVWidget = {
  kind: 'market-overview',
  tabs: [
    { title: 'Index funds, US (delayed)', symbols: [{ s: 'AMEX:SPY', d: 'SPY, a fund tracking the S&P 500' }, { s: 'NASDAQ:QQQ', d: 'QQQ, a fund tracking the Nasdaq-100' }, { s: 'AMEX:DIA', d: 'DIA, a fund tracking the Dow Jones Industrial Average' }] },
    { title: 'US technology (delayed)', symbols: [{ s: 'NASDAQ:NVDA', d: 'NVIDIA' }, { s: 'NASDAQ:MSFT', d: 'Microsoft' }, { s: 'NASDAQ:AAPL', d: 'Apple' }, { s: 'NASDAQ:GOOGL', d: 'Alphabet' }, { s: 'NASDAQ:AMZN', d: 'Amazon' }, { s: 'NASDAQ:META', d: 'Meta' }] },
    { title: 'India, BSE (end of day)', symbols: [{ s: 'BSE:SENSEX', d: 'BSE Sensex' }, { s: 'BSE:TCS', d: 'TCS' }, { s: 'BSE:INFY', d: 'Infosys' }, { s: 'BSE:HCLTECH', d: 'HCLTech' }, { s: 'BSE:WIPRO', d: 'Wipro' }] },
    { title: 'Forex (real time)', symbols: [{ s: 'OANDA:EURUSD', d: 'EUR/USD' }, { s: 'OANDA:GBPUSD', d: 'GBP/USD' }, { s: 'OANDA:USDJPY', d: 'USD/JPY' }, { s: 'OANDA:USDCNH', d: 'USD/CNH (offshore yuan)' }, { s: 'OANDA:USDCAD', d: 'USD/CAD' }] },
  ],
}
export const HEATMAP: TVWidget = { kind: 'stock-heatmap' }
export const HOTLISTS: TVWidget = { kind: 'hotlists' }

export function PulseMarkets() {
  return (
    <section id="markets" aria-labelledby="mk-h">
      <h2 id="mk-h">Markets</h2>
      <p className="lede">Prices from TradingView’s free widgets. US prices are delayed, BSE prices are end of day and forex is real time, as TradingView states for each exchange. NIFTY 50 and other NSE prices are not available in these widgets, and the S&P 500, Nasdaq-100 and Dow Jones appear only through funds that track them. <Link to="/methodology/limitations/market-widgets">What these panels can and cannot do</Link></p>
      <TradingViewEmbed widget={PULSE_OVERVIEW} height={520} label="Market overview from TradingView: index funds, US technology stocks, BSE and forex" />
      <div className="tv-grid">
        <div>
          <h3>S&P 500 by sector (delayed)</h3>
          <TradingViewEmbed widget={HEATMAP} height={460} label="Stock heatmap of S&P 500 companies by sector, from TradingView" />
        </div>
        <div>
          <h3>US gainers and losers (delayed)</h3>
          <TradingViewEmbed widget={HOTLISTS} height={460} label="Most active, gainers and losers among US stocks, from TradingView" />
        </div>
      </div>
    </section>
  )
}

// A covered company's share price, from its US listing in the SEC profile. Annual figures on the page are ours; this chart is TradingView's.
export function CompanyPrice({ ticker, name, exchanges }: { ticker: string; name: string; exchanges?: string[] }) {
  const s = companySymbol(ticker, exchanges)
  if (!s) return null
  return (
    <section id="price" aria-labelledby="price-h">
      <h2 id="price-h">Share price</h2>
      <p className="note">Delayed {s.startsWith('NASDAQ') ? 'Nasdaq' : 'NYSE'} prices for {s} from a TradingView widget. They are not used anywhere else on this page: every other figure comes from SEC filings.</p>
      <TradingViewEmbed widget={{ kind: 'symbol-overview', symbols: [{ s, d: name }] }} height={420} label={`${name} share price from TradingView`} />
    </section>
  )
}

// Share prices of the companies being compared, one tab each. Kept apart from the annual fundamentals above.
export function ComparePrices({ items }: { items: { ticker: string; name: string; exchanges?: string[] }[] }) {
  const symbols = items.map(i => ({ s: companySymbol(i.ticker, i.exchanges), d: i.name })).filter((x): x is { s: string; d: string } => !!x.s)
  if (!symbols.length) return null
  return <TradingViewEmbed widget={{ kind: 'symbol-overview', symbols }} height={440} label="Share prices of the compared companies from TradingView" />
}
