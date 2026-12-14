# Global Market Observatory

A static financial-research site (React, TypeScript, Vite) on GitHub Pages, refreshed by GitHub Actions. No backend, no database, no credentials in the browser.

## What is real today
| Area | Status |
|---|---|
| USD/INR daily reference rate and five-year history (Frankfurter) | Implemented, data verified in the repository |
| US filings for 21 companies: 8-K, 10-Q, 10-K and their amendments (SEC EDGAR) | Implemented, data verified in the repository |
| Freshness ledger, STALE status, validation before publishing | Implemented |
| Indian index and equity prices (NSE, BSE) | Not implemented, blocked by licensing |
| Annual fundamentals and ratios from SEC XBRL company facts (10-K, US GAAP; 20-F, IFRS) | Implemented, data verified in the repository: 21 of 21 companies, six fiscal years each, with filing accession numbers |
| Company research pages and directory (statements, history charts, filings, provenance) for the 21 covered companies | Implemented. Six-year history and profiles checked on the real refresh output |
| Technology and AI ecosystem (seven layers, 56 companies and organisations, 136 role classifications, 21 relationships) | Implemented and browser-tested. Every entry names a source. 4 of 136 role classifications and 2 of 21 relationships are checked against the company's own pages, and the Ecosystem page marks which; the rest are identified but not yet checked |
| My companies: pin companies, kept in this browser only (no account), shown on Pulse, starred in the directory, a Narrative filter, a Compare preset, shareable links | Implemented and browser-tested. Shows annual 10-K figures and filings; prices and daily movement need a licensed price source |
| Indian technology companies through the SEC: Infosys, Wipro and Sify Technologies, from their Form 20-F annual reports (IFRS) and Form 6-K reports. Amounts stay in each company's presentation currency (Infosys US dollars; Wipro and Sify Indian rupees), never converted, and never drawn on a US dollar axis. A company page says when a newer annual report exists than the latest year in the SEC XBRL company facts | Implemented and verified in production for Infosys and Wipro; Sify mapping tested on real SEC data, first production refresh pending |
| Fundamentals by layer (Technology page): one strip per value-chain layer, one dot per covered company with a core role there, median from three companies up; operating margin, revenue growth, net margin or free cash flow margin; keyboard, CSV | Implemented and browser-tested |
| Earnings per share only on the share basis of the latest annual report (older years withheld after splits or bonus issues) | Implemented and tested |
| Narrative periods: latest day, 7 days, 30 days, all 120 days, ending on the latest day in the data | Implemented and browser-tested |
| US prices, market capitalisation, P/E, baskets, sector landscape | Not implemented, need a licensed price source |

Nothing synthetic ships to production. Synthetic figures exist only in development builds made with `VITE_DEMO=1`, and only those builds list the DEMO fixture generator as a source.

## Data refresh
`.github/workflows/data.yml` runs twice a day and on demand. It installs dependencies with `npm ci`, runs the tests, fetches Frankfurter and SEC EDGAR, validates everything, writes `public/data/`, commits and then starts the deploy workflow explicitly (commits made with the default token do not trigger it). A failed or invalid source keeps its last good file and is reported in `public/data/meta/status.json`, which the Methodology page shows. Data is delayed or end-of-day, never real-time.

## Setup
1. Settings, Pages, Source: GitHub Actions.
2. Settings, Secrets and variables, Actions, Variables: add `SEC_CONTACT_EMAIL` (SEC requires a contact in the User-Agent). No secrets are needed yet.
3. Actions, Refresh data, Run workflow.

## Develop
`npm ci`, `npm test`, `npm run test:browser`, `npm run dev`, `npm run build`. Add `VITE_DEMO=1` only for local development.

## Licensing
Exchange data is licensed. TrueData states that its data is for personal or internal use and that public display needs written approval from the exchanges and the vendor, with delayed data only. Until such a licence exists, Indian prices stay unavailable. Frankfurter blended rates are free to use. SEC filings are public and the SEC fair-access limit applies.

## Known limitations and roadmap
See the Methodology page for every known limitation. Still to come: more visual exploration built on the data already published, and price-based features (indices, sector performance, baskets, price comparison, Indian markets) once a licensed price source with public-display rights is connected.

## Custom domain (permanent)
The production site is https://globalmarkets.sumitsuman.com/, served from the domain root by GitHub Pages. Do not change this.
- `.github/workflows/deploy.yml` keeps `PAGES_BASE_PATH: '/'`, and `vite.config.ts` keeps reading it, so the production base is `/` and never `/Global-Market-Observatory/`.
- When merging a ZIP, do not overwrite `.github/workflows/`, `vite.config.ts`, `tsconfig.json` or `package.json` unless the change is intended. Check with `git diff --stat -- .github vite.config.ts tsconfig.json package.json`, which should print nothing for a feature update.
- `scripts/deploy-config.test.mjs` runs in `npm test`, and so in the deploy workflow before every build. It fails if the workflow or the Vite config lose the setting, or if a build with the repository name set does not produce `/assets/...` URLs and root-level `/data/*.json`.
- The same test checks that each workflow file holds its own job: `deploy.yml` is the Pages deploy (push to `main`, `npm ci`, `npm test`, `npm run build`, upload and deploy), and `data.yml` is the scheduled refresh (`npm ci` before its tests, then `gh workflow run deploy.yml`). Copying one workflow into the other file fails the tests.
- To check by hand: `PAGES_BASE_PATH=/ npm run build`, then open `dist/index.html` and confirm the script and stylesheet start with `/assets/`.

## Visualization status
| Visualization | Status |
|---|---|
| Technology value chain: seven layers, sub-industry lanes, company nodes, evidence-styled relationship lines, layer rails | Implemented and browser-tested |
| Technology page layer overview (entry point to the ecosystem) | Implemented and browser-tested |
| Industry exploration: treemap of registry coverage, with a bar list on mobile | Implemented and browser-tested |
| USD/INR chart: six time ranges, crosshair, drag to measure a period and zoom in, keyboard reading, high and low marked, CSV download | Implemented and browser-tested |
| Filings per week, stacked by form type (Pulse and Narrative, selectable by week) | Implemented and browser-tested |
| Market Intelligence timeline: one row per company or grouped by technology layer, one marker per SEC filing, selectable (markers that would overlap, such as same-day filings, are stacked so each stays selectable), also drawn on phones (tighter rows, a tick every four weeks, tap a marker to read the filing); the filing list below it shows 20 at a time | Implemented and browser-tested |
| Fundamentals map: growth against profitability for the 21 covered companies, bubble area is revenue (Technology page) | Implemented and browser-tested |
| Compare companies: up to four companies over six fiscal years, indexed revenue, margins, cash flow (fundamentals, not prices) | Implemented and browser-tested |
| Pulse opening summary: two sentences written only from the USD/INR reference rate and the SEC filings of the covered companies, with their dates | Implemented and browser-tested |
| Company headline figures: latest 10-K revenue with a six-year revenue strip, growth, operating margin, net income, free cash flow and latest filing, above the history charts; identifiers in a collapsible profile | Implemented and browser-tested |
| Cash flow composition on each company page: operating cash flow and capital expenditure as paired bars per fiscal year, free cash flow (calculated) as a marker, missing values as gaps, with a hidden data table for screen readers | Implemented and browser-tested |
| Company filing timeline: the company's own filings over the last 120 days, selecting a marker highlights the filing in the list | Implemented and browser-tested |
| Disclosure categories (Narrative): filings by category from official 8-K item numbers, each bar filters the Narrative | Implemented and browser-tested |
| Ecosystem on phones: the seven layers as a stacked figure with company counts by role, each row opens its layer; filters folded away | Implemented and browser-tested |
| Company financial history charts (revenue, net income, operating margin, free cash flow, growth): year-on-year tooltips, one selected year highlighted across every chart and the statements table | Implemented and browser-tested |
| Pulse: index performance, sector treemap, market breadth, top gainers and losers | Blocked by market-data availability |
| Comparison Lab on prices: normalized performance, drawdown and volatility | Blocked by market-data availability |
| Technology radar and custom basket performance charts | Blocked by market-data availability |

## Interaction and accessibility
| Feature | How it works |
|---|---|
| My companies | The ☆ button on a research page, in the directory or on the My companies page pins a company. The list is stored in this browser under `gmo:watchlist:v1` and other open tabs follow changes. A shared link (`#/watchlist?w=MSFT,NVDA`) is never applied without a choice: use it, add it, or replace the list. Tickers the site does not cover are named and left out. |
| Search | Ctrl or Cmd plus K, or "/", or the magnifier in the header. Searches the 21 covered companies, all ecosystem companies, the seven layers, the industries and the pages. Arrow keys move, Enter opens, Esc closes. |
| Shareable views | The state of a view is kept in the address after the #, so a copied link reopens it. Compare: `c` (up to four tickers, or `none`) and `m` (measure). Companies: `q`, `layer`, `country`, `industry`, `sort`, `dir`, `mine`. My companies: `w` (a shared list). Narrative: `co` (a ticker, or `mine` for My companies), `form`, `cat`, `week`, `f` (selected filing), `by`. USD/INR chart: `r` (1M, 3M, 6M, YTD, 1Y, 5Y, or a zoomed period such as `2026-03-02_2026-05-04`). Fundamentals map: `x`, `y`. Unknown values in a hand-edited address are ignored. |
| Downloads | CSV for the USD/INR range shown, the company directory view, the filtered filings list, the comparison, the fundamentals map, and each company statement. |
| Charts and the keyboard | The timeline, weekly bars and fundamentals map are each one Tab stop, then arrow keys move between items, Enter selects and Esc clears. On the USD/INR chart the arrow keys read values, Shift with an arrow selects a period, Enter zooms. |
| Page changes | Every page sets its own title, a skip link is the first Tab stop, a new page scrolls to the top and moves focus to the content, and an unknown address shows a 404 page. |

`npm run test:browser` builds the site with the production base path, serves it and runs the browser suite in Chromium: the My companies flows, regression checks for search, shareable views, charts, downloads, titles, the skip link, the theme and the phone menu, a layout check at seven widths (320 to 1440 px) on every route, and axe scans of 14 routes in light and dark themes at desktop and phone width, with and without pinned companies. It needs a Chromium for Playwright (`npx playwright install chromium`, or `CHROME_PATH` pointing at an installed Chrome) and is not part of `npm test`, so the deploy does not depend on it. Not tested on physical touch devices or in Safari or Firefox.

Every chart is drawn only from the data files the pipeline fetched (SEC filings, SEC XBRL fundamentals, Frankfurter FX). A company with a missing figure shows a gap or is named as not plotted; nothing is estimated. The timeline covers SEC filings only. Charts were tested with a mouse and keyboard in an emulated browser, not on a physical touch device.

Ecosystem counts and areas are registry coverage, never market size.
