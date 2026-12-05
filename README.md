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

## Custom domain (permanent)
The production site is https://globalmarkets.sumitsuman.com/, served from the domain root by GitHub Pages. Do not change this.
- `.github/workflows/deploy.yml` keeps `PAGES_BASE_PATH: '/'`, and `vite.config.ts` keeps reading it, so the production base is `/` and never `/Global-Market-Observatory/`.
- When merging a ZIP, do not overwrite `.github/workflows/`, `vite.config.ts`, `tsconfig.json` or `package.json` unless the change is intended. Check with `git diff --stat -- .github vite.config.ts tsconfig.json package.json`, which should print nothing for a feature update.
- `scripts/deploy-config.test.mjs` runs in `npm test`, and so in the deploy workflow before every build. It fails if the workflow or the Vite config lose the setting, or if a build with the repository name set does not produce `/assets/...` URLs and root-level `/data/*.json`.
- To check by hand: `PAGES_BASE_PATH=/ npm run build`, then open `dist/index.html` and confirm the script and stylesheet start with `/assets/`.

## Visualization status
| Visualization | Status |
|---|---|
| Technology value chain: seven layers, sub-industry lanes, company nodes, evidence-styled relationship lines, layer rails | Implemented and browser-tested |
| Technology page layer overview (entry point to the ecosystem) | Implemented and browser-tested |
| Industry exploration: treemap of registry coverage, with a bar list on mobile | Implemented and browser-tested |
| USD/INR chart: six time ranges, crosshair, drag to measure a period and zoom in, keyboard reading, high and low marked, CSV download | Implemented and browser-tested |
| Filings per week, stacked by form type (Pulse and Narrative, selectable by week) | Implemented and browser-tested |
| Market Intelligence timeline: one row per company or grouped by technology layer, one marker per SEC filing, selectable | Implemented and browser-tested |
| Fundamentals map: growth against profitability for the 21 covered companies, bubble area is revenue (Technology page) | Implemented and browser-tested |
| Compare companies: up to four companies over six fiscal years, indexed revenue, margins, cash flow (fundamentals, not prices) | Implemented and browser-tested |
| Company financial history charts (revenue, net income, operating margin, free cash flow, growth): year-on-year tooltips, one selected year highlighted across every chart and the statements table | Implemented and browser-tested |
| Pulse: index performance, sector treemap, market breadth, top gainers and losers | Blocked by market-data availability |
| Comparison Lab on prices: normalized performance, drawdown and volatility | Blocked by market-data availability |
| Technology radar and custom basket performance charts | Blocked by market-data availability |

## Interaction and accessibility
| Feature | How it works |
|---|---|
| Search | Ctrl or Cmd plus K, or "/", or the magnifier in the header. Searches the 21 covered companies, all ecosystem companies, the seven layers, the industries and the pages. Arrow keys move, Enter opens, Esc closes. |
| Shareable views | The state of a view is kept in the address after the #, so a copied link reopens it. Compare: `c` (up to four tickers, or `none`) and `m` (measure). Companies: `q`, `layer`, `country`, `industry`, `sort`, `dir`. Narrative: `co`, `form`, `cat`, `week`, `f` (selected filing), `by`. USD/INR chart: `r` (1M, 3M, 6M, YTD, 1Y, 5Y, or a zoomed period such as `2026-03-02_2026-05-04`). Fundamentals map: `x`, `y`. Unknown values in a hand-edited address are ignored. |
| Downloads | CSV for the USD/INR range shown, the company directory view, the filtered filings list, the comparison, the fundamentals map, and each company statement. |
| Charts and the keyboard | The timeline, weekly bars and fundamentals map are each one Tab stop, then arrow keys move between items, Enter selects and Esc clears. On the USD/INR chart the arrow keys read values, Shift with an arrow selects a period, Enter zooms. |
| Page changes | Every page sets its own title, a skip link is the first Tab stop, a new page scrolls to the top and moves focus to the content, and an unknown address shows a 404 page. |

Tested in an automated browser (Chromium) with 98 interaction checks, an axe scan of 11 routes at desktop and phone width with no violations, and layout checks at seven widths. Not tested on physical touch devices or in Safari or Firefox.

Every chart is drawn only from the data files the pipeline fetched (SEC filings, SEC XBRL fundamentals, Frankfurter FX). A company with a missing figure shows a gap or is named as not plotted; nothing is estimated. The timeline covers SEC filings only. Charts were tested with a mouse and keyboard in an emulated browser, not on a physical touch device.

Ecosystem counts and areas are registry coverage, never market size.
