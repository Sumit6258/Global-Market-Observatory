# Global Market Observatory

A static financial-research site (React, TypeScript, Vite) on GitHub Pages, refreshed by GitHub Actions. No backend, no database, no credentials in the browser.

## What is real today
"Live" means checked on https://globalmarkets.sumitsuman.com/ on 19 December 2026 (deployed commit `122c6e2`, data refreshed the same day). "This release" means implemented and passing every automated check, live once this release is deployed.

| Area | Status |
|---|---|
| Coverage: 24 companies (21 US, plus Infosys, Wipro and Sify Technologies from India), all with filings, profiles and annual fundamentals | Live |
| SEC filings for the 24 companies over the last 365 days (8-K, 10-Q, 10-K, 6-K, 20-F and amendments), refreshed twice a day | Live |
| Annual fundamentals and ratios from SEC XBRL company facts (10-K, US GAAP; 20-F, IFRS), up to six fiscal years, each company in its own currency; rupee amounts never converted | Live |
| USD/INR daily reference rate, five years, and the US dollar against six currencies over two years (Frankfurter, end of day) | Live |
| Freshness ledger, STALE status, validation before publishing | Live |
| Company pages: overview, financial history, what changed in the latest annual report, balance sheet and returns, cash flow, statements, filings, provenance | Live |
| Compare: 14 annual measures, presets including Indian companies on the SEC | Live |
| Technology ecosystem: seven layers, 57 companies and organisations, 142 role classifications, 21 relationships; fundamentals map and fundamentals by layer | Live |
| Market Intelligence Timeline: company, country, filing type, category, period and date-range filters; Federal Reserve and RBI decisions linked to the banks' statements | Live |
| My companies: pins kept in this browser, directory stars, Pulse panel, Narrative filter, Compare preset, shareable links | Live |
| Registry evidence: 141 of 142 roles and 20 of 21 relationships checked against an official source (filing, annual report, company documentation), each with document, section, note and date. Unverified: Tesla's Optimus role (in development) and Applied Materials supplying TSMC (no official source names it). Relationships without a check are drawn as hypotheses | This release (the live site shows 104 roles and 2 relationships) |
| Market prices from TradingView's free widgets: index-tracking funds, US technology stocks and an S&P 500 sector heatmap and gainers and losers (delayed), BSE Sensex and BSE stocks (end of day), forex (real time); a share-price chart on every company page and in Compare | This release |
| GitHub Actions on Node 24 action runtimes (checkout v5, setup-node v5, upload-pages-artifact v5, deploy-pages v5), build on Node 22 | This release |
| NSE prices, NIFTY indices, real-time stock prices, price-based baskets and valuation ratios | Not available at no cost (see Licensing) |
| Quarterly statements | Deferred: fourth quarters would have to be derived from annual minus nine-month figures, which this project does not do |

Nothing synthetic ships to production. Synthetic figures exist only in development builds made with `VITE_DEMO=1`, and only those builds list the DEMO fixture generator as a source.

## Data refresh
`.github/workflows/data.yml` runs twice a day and on demand. It installs dependencies with `npm ci`, runs the tests, fetches Frankfurter and SEC EDGAR, validates everything, writes `public/data/`, commits and then starts the deploy workflow explicitly (commits made with the default token do not trigger it). A failed or invalid source keeps its last good file and is reported in `public/data/meta/status.json`, which the Methodology page shows. Data is delayed or end-of-day, never real-time.

## Setup
1. Settings, Pages, Source: GitHub Actions.
2. Settings, Secrets and variables, Actions, Variables: add `SEC_CONTACT_EMAIL` (SEC requires a contact in the User-Agent). No secrets are needed yet.
3. Actions, Refresh data, Run workflow.

## Develop
`npm ci`, then `npm run lint` (strict TypeScript checks and a syntax check of the Node scripts), `npm test` (Node tests for the pipeline, Vitest for the app), `npm run test:browser`, `npm run dev`, `npm run build`. Add `VITE_DEMO=1` only for local development.

## Licensing and cost
The site runs at no recurring cost: GitHub Pages, GitHub Actions and free data only. No paid data plan or exchange licence is used.

- SEC EDGAR filings and XBRL facts are public; the SEC fair-access limit applies.
- Frankfurter reference rates are free to use.
- Federal Reserve and RBI statements are linked, not copied.
- TradingView widgets are free for websites with TradingView's branding and attribution, which stay on every widget. They draw TradingView's own data inside its frame; this site cannot read, store or calculate with it, and TradingView offers no export or API. Per TradingView's widget documentation, US stocks are delayed, BSE data is end of day and OANDA forex is real time; NSE is not offered and no S&P, Dow Jones or Nasdaq index provider is listed, so those indices appear only through funds that track them.
- The Government Open Data Licence India allows reuse of qualifying government datasets with attribution; it does not cover exchange prices, and no dataset under it is used yet.
- Licensed NSE, BSE, S&P Dow Jones and Nasdaq data would cost money, so real-time prices, NSE data and price calculations stay unavailable.

## Known limitations and roadmap
See the Methodology page for every known limitation. Not planned while the project stays free: price calculations of our own (baskets, own index levels, valuation ratios, price analytics), NSE data and real-time stock prices.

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
| Fundamentals map: growth against profitability for the 24 covered companies, bubble area is revenue (Technology page) | Implemented and browser-tested |
| Compare companies: up to four companies over six fiscal years, indexed revenue, margins, cash flow (fundamentals, not prices) | Implemented and browser-tested |
| Pulse opening summary: two sentences written only from the USD/INR reference rate and the SEC filings of the covered companies, with their dates | Implemented and browser-tested |
| Company headline figures: latest 10-K revenue with a six-year revenue strip, growth, operating margin, net income, free cash flow and latest filing, above the history charts; identifiers in a collapsible profile | Implemented and browser-tested |
| Cash flow composition on each company page: operating cash flow and capital expenditure as paired bars per fiscal year, free cash flow (calculated) as a marker, missing values as gaps, with a hidden data table for screen readers | Implemented and browser-tested |
| Company filing timeline: the company's own filings over the filing window (one year from the first refresh after this release), selecting a marker highlights the filing in the list | Implemented and browser-tested |
| Disclosure categories (Narrative): filings by category from official 8-K item numbers, each bar filters the Narrative | Implemented and browser-tested |
| Ecosystem on phones: the seven layers as a stacked figure with company counts by role, each row opens its layer; filters folded away | Implemented and browser-tested |
| Company financial history charts (revenue, net income, operating margin, free cash flow, growth): year-on-year tooltips, one selected year highlighted across every chart and the statements table | Implemented and browser-tested |
| Currency movements (Pulse): six currencies against the dollar, sparkline and shared-scale change bar per currency, five periods in the address, keyboard reading of any day | Live |
| What changed in the latest annual report (company pages): paired bars from a shared zero line, percentage points for margins | Live |
| Central-bank decisions strip (Narrative): one lane per country, each marker links to the statement | Live |
| Pulse markets from TradingView: market overview tabs, S&P 500 sector heatmap, US gainers and losers, each labelled delayed, end of day or real time; lazy-loaded, themed, attribution kept, an unreachable state when TradingView is down | This release |
| Own market breadth, index levels and price analytics | Not available at no cost |
| Share prices in Compare and on company pages: TradingView chart, one tab per company, kept apart from the annual fundamentals | This release |
| Comparison Lab on prices: normalised performance, drawdown and volatility computed by this site | Not available at no cost |
| Technology radar and custom basket performance charts | Not available at no cost |

## Interaction and accessibility
| Feature | How it works |
|---|---|
| My companies | The ☆ button on a research page, in the directory or on the My companies page pins a company. The list is stored in this browser under `gmo:watchlist:v1` and other open tabs follow changes. A shared link (`#/watchlist?w=MSFT,NVDA`) is never applied without a choice: use it, add it, or replace the list. Tickers the site does not cover are named and left out. |
| Search | Ctrl or Cmd plus K, or "/", or the magnifier in the header. Searches the 24 covered companies, all ecosystem companies, the seven layers, the industries and the pages. Arrow keys move, Enter opens, Esc closes. |
| Shareable views | The state of a view is kept in the address after the #, so a copied link reopens it. Compare: `c` (up to four tickers, or `none`) and `m` (measure). Companies: `q`, `layer`, `country`, `industry`, `sort`, `dir`, `mine`. My companies: `w` (a shared list). Narrative: `co` (a ticker, or `mine` for My companies), `form`, `cat`, `week`, `f` (selected filing), `by`. USD/INR chart: `r` (1M, 3M, 6M, YTD, 1Y, 5Y, or a zoomed period such as `2026-03-02_2026-05-04`). Fundamentals map: `x`, `y`. Unknown values in a hand-edited address are ignored. |
| Downloads | CSV for the USD/INR range shown, the company directory view, the filtered filings list, the comparison, the fundamentals map, and each company statement. |
| Charts and the keyboard | The timeline, weekly bars and fundamentals map are each one Tab stop, then arrow keys move between items, Enter selects and Esc clears. On the USD/INR chart the arrow keys read values, Shift with an arrow selects a period, Enter zooms. |
| Page changes | Every page sets its own title, a skip link is the first Tab stop, a new page scrolls to the top and moves focus to the content, and an unknown address shows a 404 page. |

`npm run test:browser` builds the site with the production base path, serves it and runs the browser suite in Chromium: the My companies flows, regression checks for search, shareable views, charts, downloads, titles, the skip link, the theme and the phone menu, checks for every release feature, a check that the production bundle contains no synthetic data generator, a layout check at nine widths (320, 360, 375, 390, 430, 768, 1024, 1280 and 1440 px) on every route, and axe scans of every route in light and dark themes at 1440 and 390 px and in the light theme at 768 px, with and without pinned companies. Checks that need data the pipeline has not produced yet are reported as skipped, never as passed. TradingView is never contacted during tests: its requests are refused, which tests the unreachable state, lazy loading, reserved height and attribution, but not the widgets' content. It needs a Chromium for Playwright (`npx playwright install chromium`, or `CHROME_PATH` pointing at an installed Chrome) and is not part of `npm test`, so the deploy does not depend on it. Not tested on physical touch devices or in Safari or Firefox.

Every chart is drawn only from the data files the pipeline fetched (SEC filings, SEC XBRL fundamentals, Frankfurter rates) or from the evidence registries in `src/data` (ecosystem roles and central-bank decisions, each with an official source). A company with a missing figure shows a gap or is named as not plotted; nothing is estimated. Charts were tested with a mouse and keyboard in an emulated browser, not on a physical touch device.

Ecosystem counts and areas are registry coverage, never market size.
