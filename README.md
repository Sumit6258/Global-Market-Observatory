# Global Market Observatory

A static financial-research site (React, TypeScript, Vite) on GitHub Pages, refreshed by GitHub Actions. No backend, no database, no credentials in the browser.

## What is real today
| Area | Status |
|---|---|
| USD/INR daily reference rate and five-year history (Frankfurter) | Implemented, data verified in the repository |
| US filings for 21 companies: 8-K, 10-Q, 10-K and their amendments (SEC EDGAR) | Implemented, data verified in the repository |
| Freshness ledger, STALE status, validation before publishing | Implemented |
| Indian index and equity prices (NSE, BSE) | Not implemented, blocked by licensing |
| US annual fundamentals and ratios from SEC XBRL company facts | Implemented, tested on fixtures only, needs its first real run to verify |
| Company research pages and directory (statements, history charts, filings, provenance) | Implemented. Six-year history and profiles checked on the real refresh output; layout tested in a headless browser |
| Technology and AI ecosystem (seven-layer map, directory, breakdown, relationships, India and US structure) | Implemented and browser-tested. Every entry names a source. A few role classifications and relationships are checked against the company's own pages, and the Ecosystem panel marks which; the rest are identified but not yet checked |
| US prices, baskets, sector landscape | Not implemented, need a licensed price source |

Nothing synthetic ships to production. Synthetic figures exist only in development builds made with `VITE_DEMO=1`.

## Data refresh
`.github/workflows/data.yml` runs twice a day and on demand. It runs the tests, fetches Frankfurter and SEC EDGAR, validates everything, writes `public/data/`, commits and then starts the deploy workflow explicitly (commits made with the default token do not trigger it). A failed or invalid source keeps its last good file and is reported in `public/data/meta/status.json`, which the Methodology page shows. Data is delayed or end-of-day, never real-time.

## Setup
1. Settings, Pages, Source: GitHub Actions.
2. Settings, Secrets and variables, Actions, Variables: add `SEC_CONTACT_EMAIL` (SEC requires a contact in the User-Agent). No secrets are needed yet.
3. Actions, Refresh data, Run workflow.

## Develop
`npm ci`, `npm test`, `npm run dev`, `npm run build`. Add `VITE_DEMO=1` only for local development.

## Licensing
Exchange data is licensed. TrueData states that its data is for personal or internal use and that public display needs written approval from the exchanges and the vendor, with delayed data only. Until such a licence exists, Indian prices stay unavailable. Frankfurter blended rates are free to use. SEC filings are public and the SEC fair-access limit applies.

## Known limitations and roadmap
See the Methodology page. Next: SEC fundamentals with strict period validation, an Indian price source once licensed, and company pages.

## Visualization status
| Visualization | Status |
|---|---|
| Technology value chain: seven layers, sub-industry lanes, company nodes, evidence-styled relationship lines, layer rails | Implemented and browser-tested |
| Technology page layer overview (entry point to the ecosystem) | Implemented and browser-tested |
| Industry exploration: treemap of registry coverage, with a bar list on mobile | Implemented and browser-tested |
| USD/INR chart: six time ranges, crosshair, keyboard reading, high and low marked, range change | Implemented and browser-tested |
| Filings per week, stacked by form type (Pulse and Narrative, selectable by week) | Implemented and browser-tested |
| Market Intelligence timeline: one row per company or grouped by technology layer, one marker per SEC filing, selectable | Implemented and browser-tested |
| Fundamentals map: growth against profitability for the 21 covered companies, bubble area is revenue (Technology page) | Implemented and browser-tested |
| Compare companies: up to four companies over six fiscal years, indexed revenue, margins, cash flow (fundamentals, not prices) | Implemented and browser-tested |
| Company financial history charts (revenue, net income, operating margin, free cash flow, growth) | Implemented |
| Pulse: index performance, sector treemap, market breadth, top gainers and losers | Blocked by market-data availability |
| Comparison Lab on prices: normalized performance, drawdown and volatility | Blocked by market-data availability |
| Technology radar and custom basket performance charts | Blocked by market-data availability |

Every chart is drawn only from the data files the pipeline fetched (SEC filings, SEC XBRL fundamentals, Frankfurter FX). A company with a missing figure shows a gap or is named as not plotted; nothing is estimated. The timeline covers SEC filings only. Charts were tested with a mouse and keyboard in an emulated browser, not on a physical touch device.

Ecosystem counts and areas are registry coverage, never market size.
