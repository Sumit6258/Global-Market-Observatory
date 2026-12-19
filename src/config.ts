export const brand = { name: 'Global Market Observatory', tagline: 'Markets are moving. Understand what is behind them.' }
export const REVIEWED = '2026-12-07'
export const MIN_COVERAGE = 0.8

export type Status = 'LIVE' | 'DELAYED' | 'END-OF-DAY' | 'HISTORICAL' | 'STALE' | 'UNAVAILABLE' | 'DEMO'
export const STATUS_RULES: Record<Status, string> = {
  LIVE: 'Reserved for a provider that explicitly guarantees real-time access under a licence that permits public display, with the observation inside its documented freshness limit. No source qualifies today.',
  DELAYED: 'The provider documents or reports a delay. The delay is shown whenever it is known.',
  'END-OF-DAY': 'The official close of the most recently completed session.',
  HISTORICAL: 'Series data covering completed sessions.',
  STALE: 'The last refresh failed or the data is older than its freshness limit. The last good observation stays visible with its original timestamp.',
  UNAVAILABLE: 'No valid observation exists.',
  DEMO: 'A synthetic development fixture. It is not market data.',
}

export type Market = { name: string; tz: string; open: [number, number]; pre?: number; after?: number; indices: string[] }
// Session hours are minutes after local midnight.
export const MARKETS: Record<'india' | 'us', Market> = {
  india: { name: 'India', tz: 'Asia/Kolkata', open: [555, 930], indices: ['NIFTY 50', 'SENSEX', 'NIFTY NEXT 50', 'NIFTY 500', 'NIFTY IT', 'NIFTY BANK', 'NIFTY MIDCAP 100'] },
  us: { name: 'United States', tz: 'America/New_York', open: [570, 960], pre: 240, after: 1200, indices: ['S&P 500', 'NASDAQ Composite', 'NASDAQ 100', 'Dow Jones Industrial Average', 'Russell 2000', 'Philadelphia Semiconductor (SOX)'] },
}
export const SECTORS = ['Technology', 'Banking', 'Financial services', 'Healthcare', 'Pharmaceuticals', 'Energy', 'Consumer goods', 'Industrial manufacturing', 'Automotive', 'Telecommunications', 'Real estate', 'Utilities']
export const PERIODS = ['Today', '1 Week', '1 Month', '3 Months', '6 Months', 'YTD', '1 Year']
export const WINDOWS: Record<string, number> = { Today: 1, '1 Week': 5, '1 Month': 21, '3 Months': 63, '6 Months': 126, '1 Year': 252 }
export const STALE_AFTER: Record<string, { basis: 'asOf' | 'retrievedAt'; hours: number }> = {
  'fx-usd-inr': { basis: 'asOf', hours: 72 },
  'fx-major': { basis: 'asOf', hours: 72 },
  'sec-filings': { basis: 'retrievedAt', hours: 36 },
  'sec-fundamentals': { basis: 'retrievedAt', hours: 72 },
}
export const INDIA_COVERAGE = [
  ...['NIFTY 50', 'NIFTY NEXT 50', 'NIFTY 500', 'NIFTY BANK', 'NIFTY IT', 'NIFTY MIDCAP 100'].map(n => ({ n, x: 'NSE', t: 'Index' })),
  { n: 'SENSEX', x: 'BSE', t: 'Index' },
  ...['Reliance Industries', 'TCS', 'Infosys', 'HDFC Bank', 'ICICI Bank', 'Bharti Airtel', 'Larsen & Toubro', 'ITC', 'State Bank of India', 'Mahindra & Mahindra'].map(n => ({ n, x: 'NSE', t: 'Equity' })),
]

export const SOURCES = [
  { id: 'demo-fixtures', name: 'DEMO fixture generator', supplies: 'Synthetic series behind every figure in this build', access: 'Bundled with the app (seeded random walk)', delay: 'Not market data', creds: 'None', terms: 'Not applicable (synthetic)', redistribution: 'Not applicable', reviewed: 'Not applicable', issues: 'Must never be presented as market data. Removed from production once live providers exist.', features: 'Nothing on the live site, development builds only (VITE_DEMO=1)' },
  { id: 'market-data', name: 'Indian exchange data (NSE, BSE) through an authorised vendor', supplies: 'Index and equity prices, volume, history', access: 'Not connected', delay: 'Unknown', creds: 'Vendor credentials would be needed, kept in GitHub Actions Secrets', terms: 'Vendor terms (TrueData reviewed): personal or internal use only. Public display needs written approval from the exchanges and the vendor, and public platforms may show delayed data only', redistribution: 'Blocked until licensed', reviewed: '2026-11-07', issues: 'Licensing, not code, is the blocker', features: 'None' },
  { id: 'sec-edgar', name: 'SEC EDGAR (US filings)', supplies: 'Filing index for the companies covered (8-K, 10-Q and 10-K for US companies; 6-K and 20-F for Infosys, Wipro and Sify, which file with the SEC as foreign private issuers; amendments included) with links to the original documents, annual XBRL company facts for fundamentals (US GAAP or IFRS), and company profiles (exchange, SEC industry code, website)', access: 'GitHub Actions snapshot twice a day, data.sec.gov JSON', delay: 'Filings appear as published, then up to one refresh cycle later', creds: 'None. A descriptive User-Agent with a contact email is required', terms: 'SEC fair-access policy, at most 10 requests per second', redistribution: 'Public filings, links to originals kept', reviewed: '2026-11-07', issues: 'US companies only', features: 'The Narrative, What Changed, US fundamentals, company pages' },
  { id: 'frankfurter', name: 'Frankfurter (blended central-bank reference rates)', supplies: 'USD/INR daily rate and five-year history; the US dollar against the euro, pound sterling, yen, yuan, rupee and Canadian dollar, two years', access: 'GitHub Actions snapshot twice a day, api.frankfurter.dev v2', delay: 'Daily rates, not intraday', creds: 'None', terms: 'Free to use. Blended rates are the provider’s own calculation', redistribution: 'Permitted for blended rates', reviewed: '2026-12-15', issues: 'Daily rates only, and recent decimals can shift as data is revised', features: 'USD/INR panel and currency movements on Pulse' },
]
// The DEMO fixture generator only exists in builds made with VITE_DEMO=1, so production never lists it as a source.
export const visibleSources = (demo: boolean) => SOURCES.filter(s => demo || s.id !== 'demo-fixtures')

export const LEDGER: { ds: string; src: string; st: Status }[] = [
  { ds: 'India indices', src: 'demo-fixtures', st: 'DEMO' },
  { ds: 'US indices', src: 'demo-fixtures', st: 'DEMO' },
  { ds: 'Sector series', src: 'demo-fixtures', st: 'DEMO' },
  { ds: 'Basket constituents', src: 'demo-fixtures', st: 'DEMO' },
  { ds: 'Events and news', src: 'events', st: 'UNAVAILABLE' },
  { ds: 'Foreign exchange', src: 'fx', st: 'UNAVAILABLE' },
  { ds: 'Holiday calendars', src: 'none', st: 'UNAVAILABLE' },
]

export const BASKETS = [
  { id: 'india-it', name: 'India IT Basket', ccy: 'INR', market: 'NSE listings (draft assumption)', version: '0.1', criteria: 'Draft. Listed Indian IT services, engineering-services and IT-software companies named in the product brief.', members: ['TCS', 'Infosys', 'HCL Technologies', 'Wipro', 'Tech Mahindra', 'LTIMindtree', 'Persistent Systems', 'Coforge', 'Mphasis', 'KPIT Technologies', 'Tata Elxsi', 'L&T Technology Services', 'Cyient', 'Zensar Technologies', 'Oracle Financial Services Software'] },
  { id: 'us-software', name: 'US Software Basket', ccy: 'USD', market: 'NYSE and NASDAQ listings', version: '0.1', criteria: 'Draft. US-listed software and cloud-software companies named in the product brief.', members: ['Microsoft', 'Oracle', 'Adobe', 'Salesforce', 'ServiceNow', 'Palantir', 'Snowflake', 'Datadog', 'Cloudflare', 'CrowdStrike', 'MongoDB'] },
  { id: 'semiconductor', name: 'Semiconductor Basket', ccy: 'USD', market: 'NASDAQ listings', version: '0.1', criteria: 'Draft. US-listed semiconductor companies named in the product brief.', members: ['NVIDIA', 'AMD', 'Intel', 'Broadcom'] },
]

export const METRICS = [
  { id: 'year-change', name: 'What changed in the latest annual report', formula: 'Amounts: latest ÷ prior − 1, only when the prior year is positive. Margins: latest − prior, in percentage points. Debt-to-equity: latest − prior', note: 'Compares the two latest fiscal years on file, and only when they are consecutive (11 to 13 months apart). An item missing in either year is left out. A swing from profit to loss is named. These are reported figures; a change says nothing about its cause or about any market reaction.' },
  { id: 'currency-change', name: 'Currency change against the US dollar', formula: 'Change = rate at start ÷ latest rate − 1, where rates are units of the currency per US dollar', note: 'Positive means the currency strengthened against the dollar. The start is the last published rate on or before the start of the period (1 month, 3 months, 6 months, year to date, 1 year); nothing is interpolated.' },
  { id: 'period-returns', name: 'Period returns', formula: 'R = P_end / P_start − 1', note: `Windows in trading sessions: ${Object.entries(WINDOWS).map(([k, v]) => `${k} = ${v}`).join(', ')}. YTD anchors to the last session of the previous calendar year. Not computed when the series is shorter than the window. Every period label in the product uses this one definition, except that series with weekend observations (USD/INR) use calendar windows: the last observation on or before the target date.` },
  { id: 'basket-level', name: 'Equal-weighted basket level', formula: 'L_t = L_(t−1) × (1 + mean of constituent returns at t), with L_0 = 100', note: `Rebalanced daily to equal weight. A value is published only when at least ${MIN_COVERAGE * 100}% of constituents have data.` },
  { id: 'contribution', name: 'Constituent contribution', formula: 'c_i = r_i / n', note: 'Shown in each basket’s latest calculation. Contributions sum to the basket return for the day.' },
  { id: 'session-status', name: 'Session status', formula: 'Local weekday and time in the exchange timezone, compared with the configured session hours', note: 'Holiday calendars are not loaded, so every open state says that holidays are not verified.' },
  { id: 'staleness', name: 'Stale status', formula: 'STALE when the last refresh failed or the data is older than its limit', note: `Limits: ${Object.entries(STALE_AFTER).map(([k, v]) => `${k} ${v.hours} h since ${v.basis === 'asOf' ? 'the observation date' : 'the last successful retrieval'}`).join('; ')}. The last good data stays visible with its original timestamp.` },
  { id: 'data-age', name: 'Data age', formula: 'age = now − exchange as-of time', note: 'Never measured from retrieval time. Date-only observations count from the start of that day (UTC), so age is never understated. Computed in your browser.' },
]

export const LIMITATIONS = [
  { id: 'no-live-data', text: 'No licensed price source is connected, so index, sector, market-breadth, mover, basket and share-price panels are hidden on the live site, and Compare says share-price comparison is unavailable. Builds made with VITE_DEMO=1 show synthetic figures for development only.', affects: 'Price panels', status: 'Blocked by licensing' },
  { id: 'price-licensing', text: 'Showing index or share prices publicly needs a licence that permits external display on a website, not only an API that returns them. Reviewed 15 December 2026: NSE Indices requires a licence or paid subscription to use its index data, and NSE Data & Analytics licenses end-of-day data per display medium (website and app are charged separately); BSE sells redistribution licences for delayed data on open websites and apps, and from 1 January 2027 licenses international clients directly instead of through Deutsche Börse; S&P Dow Jones Indices licenses its index values (S&P 500, Dow Jones Industrial Average) for display, with CME Group as its licensing agent for most real-time data; Nasdaq requires prior approval and a direct licence for any redistribution of its index data, including end-of-day and historical values. US share prices come from exchanges or vendors under their own display terms. Scraping an exchange website or an unlicensed API is not used. To unblock: the owner signs a display licence (or a vendor agreement that explicitly includes public website display of delayed or end-of-day data), stores the key as a GitHub Actions secret, and the refresh job writes static JSON; no key is ever sent to the browser.', affects: 'Global Market Pulse indices, sectors and breadth; share-price comparison; technology baskets', status: 'Blocked by licensing' },
  { id: 'static-realtime', text: 'A no-credential static site cannot guarantee real-time data. Labels reflect what each provider actually delivers.', affects: 'All market data', status: 'Permanent' },
  { id: 'holidays', text: 'Exchange holiday calendars are not loaded, so session status cannot detect holidays.', affects: 'Session status', status: 'Temporary' },
  { id: 'classification', text: 'Ecosystem classifications and relationships are project judgements. Every entry names a source, but only a few have been checked against it so far (the Ecosystem page marks which), uncertain memberships are flagged, and basket membership is a draft.', affects: 'Technology and AI, baskets', status: 'Temporary' },
  { id: 'baskets', text: 'Baskets with membership chosen today carry survivorship and hindsight bias when back-tested. They are not official indices.', affects: 'Baskets', status: 'Permanent' },
  { id: 'fx', text: 'FX comes from daily reference rates, so there is no intraday or live FX. Cross-currency comparison is not built yet.', affects: 'Comparisons', status: 'Temporary' },
  { id: 'events', text: 'Events are US SEC filings only. Indian filings, news and economic events are not covered, and a filing’s timing is never presented as causation.', affects: 'The Narrative', status: 'Temporary' },
  { id: 'india-prices', text: 'Indian index and equity prices are not available. Authorised NSE and BSE vendors licence data for personal or internal use, and public display needs written approval from the exchanges and the vendor. Nothing is shown rather than anything estimated.', affects: 'Indian market panels', status: 'Blocked by licensing' },
  { id: 'india-sec', text: 'Indian coverage is limited to Indian technology companies that file with the SEC (Infosys, Wipro and Sify Technologies), through their Form 20-F annual reports in IFRS and Form 6-K reports. Wipro and Sify present their accounts in Indian rupees and are shown in rupees, never converted; their amounts are not drawn on US dollar charts. Their latest 20-F, for the year ended 31 March 2026, is not in the SEC XBRL company facts this site reads, so the latest year shown is the year ended 31 March 2025, and each company page says so. Items without an IFRS concept of the same meaning (for example long-term debt, SG&A) are shown as n/a. Exchange prices on NSE and BSE are not covered.', affects: 'Indian companies', status: 'Temporary' },
  { id: 'fundamentals', text: 'Fundamentals are annual figures only, from 10-K (US GAAP) and 20-F (IFRS) reports. Earnings per share is shown only for the years restated in the latest annual report, because stock splits and bonus issues change the share basis of earlier years. There are no quarterly or trailing-twelve-month values, total debt is shown as reported long-term debt (noncurrent), and ratios use year-end balances. They are filings, not a price feed.', affects: 'US fundamentals', status: 'Temporary' },
  { id: 'company-pages', text: 'Company pages show annual statements, up to six consecutive fiscal years, and the last year of filings. A business description needs a verified text source that the SEC data in use does not provide, so none is shown. There are no prices, P/E ratios or market capitalisation until a licensed price source exists.', affects: 'Company pages', status: 'Temporary' },
  { id: 'registry-coverage', text: 'Ecosystem counts, bar lengths and treemap areas are registry coverage: how many role memberships and unique companies the project has reviewed. They are not market size, revenue, valuation or capability, and a company with several roles appears in each of its categories.', affects: 'Ecosystem visualizations', status: 'Permanent' },
  { id: 'watchlist', text: 'My companies is kept only in this browser (localStorage). There is no account, it is not synced between devices or browsers, and clearing site data removes it. It shows annual filings and fundamentals; prices and daily movement need a licensed price source.', affects: 'My companies', status: 'Permanent' },
  { id: 'advice', text: 'This platform provides financial information and research, not individualized investment advice.', affects: 'Everything', status: 'Permanent' },
]
