// Browser regression suite: builds the site as production does (base "/"), serves it, and drives it in Chromium.
// Run with `npm run test:browser`. Not part of `npm test`, so deploys do not depend on a browser being installed.
// Needs a Chromium for Playwright: `npx playwright install chromium`, or set CHROME_PATH to an installed Chrome.
import { spawn, spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const root = fileURLToPath(new URL('../../', import.meta.url))
const require = createRequire(import.meta.url)
const AXE = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8')
const PORT = Number(process.env.PORT ?? 4319)
const BASE = `http://localhost:${PORT}/#`
const KEY = 'gmo:watchlist:v1'
const WIDTHS = [320, 360, 375, 390, 430, 768, 1024, 1280, 1440]
const ROUTES = ['/', '/technology', '/technology?lm=revenueGrowth', '/technology-ecosystem', '/technology-ecosystem/sify', '/narrative', '/companies', '/company/NVDA', '/compare', '/compare?c=INFY,WIT,SIFY&m=capex', '/company/SIFY', '/narrative?ctry=India&from=2026-10-01', '/watchlist', '/methodology', '/methodology/sources/registry', '/no-such-page']

const results = []
async function check(name, fn) {
  try { await fn(); results.push([true, name]); console.log(`ok   ${name}`) } catch (e) { results.push([false, name, e.message]); console.log(`FAIL ${name}\n     ${String(e.message).split('\n')[0]}`) }
}
const expect = (cond, msg) => { if (!cond) throw new Error(msg) }

if (!process.env.SKIP_BUILD) {
  const b = spawnSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build'], { cwd: root, env: { ...process.env, PAGES_BASE_PATH: '/', SINGLE: '' }, stdio: 'inherit' })
  if (b.status !== 0) process.exit(b.status ?? 1)
}
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort'], { cwd: root, stdio: 'ignore' })
const stop = () => server.kill()
process.on('exit', stop)
for (let i = 0; i < 50; i++) { try { if ((await fetch(`http://localhost:${PORT}/`)).ok) break } catch { /* not up yet */ } await new Promise(r => setTimeout(r, 200)) }

let browser
try { browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox'] }) } catch (e) {
  console.error(`Could not start Chromium (${e.message.split('\n')[0]}). Run: npx playwright install chromium, or set CHROME_PATH.`); stop(); process.exit(1)
}

async function fresh({ width = 1440, height = 900, storage = {}, blockStorage = false, theme } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, acceptDownloads: true })
  await ctx.addInitScript(([s, block, th]) => {
    if (block) { Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError') } }); return }
    if (!sessionStorage.getItem('__seeded')) { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); if (th) localStorage.setItem('theme', th); sessionStorage.setItem('__seeded', '1') }
  }, [storage, blockStorage, theme])
  // Tests never contact TradingView: its widget requests are refused, which exercises the "could not be reached" state.
  await ctx.route(/tradingview\.com/, r => r.abort())
  const page = await ctx.newPage()
  const errors = []
  page.on('console', m => { if (m.type() === 'error' && !/tradingview\.com/.test(m.location().url)) errors.push(`${m.text()} ${m.location().url}`) })
  page.on('pageerror', e => errors.push(e.message))
  return { ctx, page, errors }
}
const go = async (page, route) => { await page.goto(BASE + route); await page.waitForLoadState('networkidle'); await page.waitForTimeout(250) }
const stored = page => page.evaluate(k => { const r = localStorage.getItem(k); return r ? JSON.parse(r).tickers : null }, KEY)
const pinBtn = (page, name) => page.getByRole('button', { name: `Pin ${name}`, exact: true })
const seed = tickers => ({ [KEY]: JSON.stringify({ v: 1, tickers }) })

// ---------- My companies (Step 11) ----------
{
  const { ctx, page, errors } = await fresh()
  await check('watchlist: empty state explains how to pin and the nav shows no count', async () => {
    await go(page, '/watchlist')
    expect(await page.getByText('No companies pinned yet.').isVisible(), 'empty state missing')
    expect((await page.locator('nav[aria-label=Primary] a', { hasText: 'My companies' }).innerText()).trim() === 'My companies', 'nav count shown for an empty list')
  })
  await check('watchlist: Pulse shows a one-line hint and no section when nothing is pinned', async () => {
    await go(page, '/')
    expect(await page.locator('.w-hint').isVisible(), 'hint missing')
    expect(await page.locator('#my-h').count() === 0, 'section shown with an empty list')
  })
  await check('watchlist: pin from a company page, with aria-pressed and a status message', async () => {
    await go(page, '/company/NVDA')
    const b = pinBtn(page, 'NVIDIA')
    expect(await b.getAttribute('aria-pressed') === 'false', 'not unpinned at start')
    await b.click()
    expect(await b.getAttribute('aria-pressed') === 'true', 'aria-pressed did not change')
    expect((await page.locator('.pinwrap [role=status]').first().innerText()).includes('NVIDIA added'), 'no status message')
    expect(JSON.stringify(await stored(page)) === '["NVDA"]', 'not saved to localStorage')
  })
  await check('watchlist: the nav shows the pinned count', async () => {
    expect((await page.locator('nav[aria-label=Primary] a', { hasText: 'My companies' }).innerText()).includes('1'), 'count missing')
  })
  await check('watchlist: the pin survives a reload', async () => {
    await page.reload(); await page.waitForLoadState('networkidle')
    expect(await pinBtn(page, 'NVIDIA').getAttribute('aria-pressed') === 'true', 'lost on reload')
  })
  await check('watchlist: directory star column pins a company and shows its state', async () => {
    await go(page, '/companies')
    const nv = page.locator('tr', { has: page.getByRole('link', { name: 'NVIDIA', exact: true }) }).getByRole('button', { name: 'Pin NVIDIA' })
    expect(await nv.getAttribute('aria-pressed') === 'true', 'NVIDIA star not filled')
    await page.locator('tr', { has: page.getByRole('link', { name: 'Microsoft', exact: true }) }).getByRole('button', { name: 'Pin Microsoft' }).click()
    expect(JSON.stringify(await stored(page)) === '["NVDA","MSFT"]', `stored ${JSON.stringify(await stored(page))}`)
  })
  await check('watchlist: "My companies only" filters the directory and is kept in the address', async () => {
    await page.getByRole('button', { name: /My companies only/ }).click()
    await page.waitForTimeout(200)
    expect(await page.locator('table.dir tbody tr').count() === 2, `rows ${await page.locator('table.dir tbody tr').count()}`)
    expect(page.url().includes('mine=1'), 'not in the address')
    await page.getByRole('button', { name: /My companies only/ }).click()
    await page.waitForTimeout(200)
    const all = JSON.parse(readFileSync(`${root}dist/data/companies.json`, 'utf8')).companies.length
    expect(await page.locator('table.dir tbody tr').count() === all, `filter did not clear: ${await page.locator('table.dir tbody tr').count()} of ${all}`)
  })
  await check('watchlist: Pulse lists pinned companies with 10-K figures and a latest filing, no prices', async () => {
    await go(page, '/')
    const rows = page.locator('#my-h ~ ol.watch > li')
    expect(await rows.count() === 2, `rows ${await rows.count()}`)
    const t = await page.locator('#my-h').locator('..').innerText()
    expect(/NVIDIA/.test(t) && /Microsoft/.test(t) && /FY ended/i.test(t) && /Latest filing/i.test(t), 'content missing')
    expect(!/share price|market cap/i.test(t), 'mentions prices as data')
    expect(await page.locator('#my-h ~ ol.watch svg.revstrip').count() === 2, 'revenue strips missing')
  })
  await check('watchlist: Narrative offers My companies as a filter and keeps only their filings', async () => {
    await go(page, '/narrative')
    await page.locator('select').first().selectOption('mine')
    await page.waitForTimeout(250)
    expect(page.url().includes('co=mine'), 'not in the address')
    const items = await page.locator('h2:has-text("All filings") ~ ul.plain > li').allInnerTexts()
    expect(items.length > 0 && items.every(t => /\((NVDA|MSFT)\)/.test(t)), 'other companies listed')
  })
  await check('watchlist: Compare preset uses the pinned companies in pin order', async () => {
    await go(page, '/compare')
    await page.getByRole('button', { name: 'My companies' }).click()
    await page.waitForTimeout(250)
    expect(decodeURIComponent(page.url()).includes('c=NVDA,MSFT'), page.url())
  })
  await check('watchlist: search finds the My companies page', async () => {
    await go(page, '/')
    await page.keyboard.press('Control+k')
    await page.keyboard.type('pinned')
    expect(await page.getByRole('dialog').getByText('My companies').first().isVisible(), 'not found')
    await page.keyboard.press('Enter'); await page.waitForTimeout(250)
    expect(page.url().endsWith('#/watchlist'), page.url())
  })
  await check('watchlist: the share link names the pinned tickers', async () => {
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
    await page.getByRole('button', { name: 'Copy a link to share this list' }).click()
    const clip = await page.evaluate(() => navigator.clipboard.readText())
    expect(clip.endsWith('#/watchlist?w=NVDA,MSFT'), clip)
  })
  await check('watchlist: unpin with the keyboard from My companies', async () => {
    const b = page.locator('ol.watch').getByRole('button', { name: 'Pin Microsoft' })
    await b.focus(); await page.keyboard.press('Space'); await page.waitForTimeout(150)
    expect(JSON.stringify(await stored(page)) === '["NVDA"]', JSON.stringify(await stored(page)))
  })
  await check('watchlist: Clear all asks first, and Cancel keeps the list', async () => {
    await page.getByRole('button', { name: 'Clear all' }).click()
    await page.getByRole('button', { name: 'Cancel' }).click()
    expect((await stored(page)).length === 1, 'cancel cleared')
    await page.getByRole('button', { name: 'Clear all' }).click()
    await page.getByRole('button', { name: 'Yes, clear' }).click()
    expect((await stored(page)).length === 0 && await page.getByText('No companies pinned yet.').isVisible(), 'not cleared')
  })
  await check('watchlist: no console errors during the flow', async () => { expect(!errors.length, errors.join(' | ')) })
  await ctx.close()
}
await check('watchlist: a shared link fills an empty list only after "Use this list", and drops unknown tickers', async () => {
  const { ctx, page } = await fresh()
  await go(page, '/watchlist?w=AMD,ZZZZ,crm')
  expect(await page.getByText('This link shares 2 companies').isVisible(), 'banner missing')
  expect(await page.getByText('left out: ZZZZ').isVisible(), 'ignored ticker not reported')
  expect(await stored(page) === null, 'saved before consent')
  await page.getByRole('button', { name: 'Use this list' }).click()
  expect(JSON.stringify(await stored(page)) === '["AMD","CRM"]', JSON.stringify(await stored(page)))
  expect(!page.url().includes('w='), 'shared parameter not removed')
  await ctx.close()
})
await check('watchlist: a shared link can be added to or replace an existing list, never silently', async () => {
  const { ctx, page } = await fresh({ storage: seed(['MSFT']) })
  await go(page, '/watchlist?w=AMD,MSFT')
  await page.getByRole('button', { name: 'Add 1 to my list' }).click()
  expect(JSON.stringify(await stored(page)) === '["MSFT","AMD"]', JSON.stringify(await stored(page)))
  await go(page, '/watchlist?w=CRM')
  await page.getByRole('button', { name: 'Replace my list' }).click()
  expect(JSON.stringify(await stored(page)) === '["CRM"]', JSON.stringify(await stored(page)))
  await ctx.close()
})
await check('watchlist: a corrupted stored value is treated as empty, not a crash', async () => {
  const { ctx, page, errors } = await fresh({ storage: { [KEY]: '{oops' } })
  await go(page, '/watchlist')
  expect(await page.getByText('No companies pinned yet.').isVisible() && !errors.length, errors.join(' | '))
  await ctx.close()
})
await check('watchlist: a pinned ticker that is no longer covered is named and removable', async () => {
  const { ctx, page } = await fresh({ storage: seed(['ZZZZ', 'MSFT']) })
  await go(page, '/watchlist')
  expect(await page.getByText('no longer covered').isVisible(), 'not named')
  await page.getByRole('button', { name: 'Pin ZZZZ' }).click()
  expect(JSON.stringify(await stored(page)) === '["MSFT"]', JSON.stringify(await stored(page)))
  await ctx.close()
})
await check('watchlist: blocked storage still works for the visit and says the list will not be kept', async () => {
  const { ctx, page, errors } = await fresh({ blockStorage: true })
  await go(page, '/company/AMD')
  await pinBtn(page, 'AMD').click()
  await page.getByRole('link', { name: /My companies/ }).first().click(); await page.waitForTimeout(250)
  expect(await page.getByRole('alert').filter({ hasText: 'not letting the site save' }).isVisible(), 'no warning')
  expect(await page.locator('ol.watch > li').count() === 1, 'pin lost within the visit')
  expect(!errors.length, errors.join(' | '))
  await ctx.close()
})
await check('watchlist: a change in one tab appears in another tab', async () => {
  const { ctx, page } = await fresh()
  const other = await ctx.newPage()
  await go(page, '/watchlist'); await go(other, '/company/CRM')
  await pinBtn(other, 'Salesforce').click(); await page.waitForTimeout(300)
  expect(await page.locator('ol.watch > li').count() === 1, 'other tab did not update')
  await ctx.close()
})
await check('watchlist: Narrative with co=mine and nothing pinned shows everything and says why', async () => {
  const { ctx, page } = await fresh()
  await go(page, '/narrative?co=mine')
  expect(await page.getByText('No companies are pinned in this browser').isVisible(), 'no explanation')
  const note = await page.locator('h2:has-text("All filings") + p.note').innerText()
  expect(Number(/of (\d+) filings/.exec(note)?.[1] ?? 0) > 50, note)
  await ctx.close()
})

// ---------- Regression: Steps 8 to 10 ----------
{
  const { ctx, page, errors } = await fresh()
  await check('regression: every page sets its own title', async () => {
    const want = { '/': 'Pulse', '/technology': 'Technology', '/narrative': 'Narrative', '/companies': 'Companies', '/compare': 'Compare', '/watchlist': 'My companies', '/methodology': 'Methodology', '/no-such-page': 'not found' }
    for (const [r, t] of Object.entries(want)) { await go(page, r); const title = await page.title(); expect(title.toLowerCase().includes(t.toLowerCase()), `${r}: ${title}`) }
  })
  await check('regression: unknown address shows the 404 page', async () => {
    await go(page, '/no-such-page')
    expect(/not found/i.test(await page.locator('main').innerText()), 'no 404 text')
  })
  await check('regression: the skip link is the first Tab stop', async () => {
    await page.goto(`http://localhost:${PORT}/`); await page.waitForLoadState('networkidle') // a full load, not a route change
    await page.keyboard.press('Tab')
    expect((await page.evaluate(() => document.activeElement?.textContent)) === 'Skip to main content', 'skip link not first')
  })
  await check('regression: "/" opens search, Escape closes it', async () => {
    await go(page, '/')
    await page.keyboard.press('/')
    expect(await page.getByRole('dialog').isVisible(), 'not opened')
    await page.keyboard.press('Escape')
    expect(await page.getByRole('dialog').count() === 0, 'not closed')
  })
  await check('regression: search opens a company with the arrow keys and Enter', async () => {
    await page.keyboard.press('Control+k'); await page.keyboard.type('nvda'); await page.keyboard.press('Enter'); await page.waitForTimeout(300)
    expect(page.url().endsWith('#/company/NVDA'), page.url())
  })
  await check('regression: USD/INR range buttons change the view and the address', async () => {
    await go(page, '/')
    await page.getByRole('group', { name: 'Time range' }).getByRole('button', { name: '3M' }).click(); await page.waitForTimeout(200)
    expect(page.url().includes('r=3M'), page.url())
    expect(await page.getByRole('group', { name: 'Time range' }).getByRole('button', { name: '3M' }).getAttribute('aria-pressed') === 'true', 'not pressed')
  })
  await check('regression: USD/INR chart reads values with the arrow keys', async () => {
    const svg = page.locator('#usd-inr svg[role=img]')
    await svg.focus(); await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(100)
    expect(/rupees|INR/.test(await page.locator('#usd-inr .readout').first().innerText()), 'no readout')
  })
  await check('regression: USD/INR CSV download', async () => {
    const [d] = await Promise.all([page.waitForEvent('download'), page.locator('#usd-inr').getByRole('button', { name: 'Download CSV' }).click()])
    expect(/^usd-inr_.*\.csv$/.test(d.suggestedFilename()), d.suggestedFilename())
  })
  await check('regression: weekly filings bars select a week with the keyboard', async () => {
    await go(page, '/narrative')
    const first = page.locator('svg[aria-label^="Filings per week"] g[role=button][tabindex="0"]')
    await first.focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(200)
    expect(page.url().includes('week='), page.url())
  })
  await check('regression: the filing timeline selects a filing and shows its source', async () => {
    await go(page, '/narrative')
    await page.locator('svg[aria-label^="Filing timeline"] g[role=button]').first().click(); await page.waitForTimeout(200)
    expect(await page.getByRole('region', { name: 'Selected filing' }).isVisible() && page.url().includes('f='), 'no selection')
  })
  await check('regression: the directory sorts by a column and keeps it in the address', async () => {
    await go(page, '/companies')
    await page.getByRole('button', { name: /^Revenue/ }).first().click(); await page.waitForTimeout(200)
    expect(page.url().includes('sort=revenue'), page.url())
    expect((await page.locator('table.dir tbody tr th a').first().innerText()).length > 0, 'no rows')
  })
  await check('regression: Compare restores companies and measure from the address', async () => {
    await go(page, '/compare?c=NVDA,AMD&m=operatingMargin')
    expect(await page.locator('h2', { hasText: 'Operating margin' }).isVisible(), 'measure not restored')
    expect((await page.locator('table th a').allInnerTexts()).join() === 'NVDA,AMD', 'companies not restored')
  })
  await check('regression: fundamentals map bubbles open research pages', async () => {
    await go(page, '/technology')
    await page.locator('g.bub[data-t="NVDA"]').click(); await page.waitForTimeout(300)
    expect(page.url().endsWith('#/company/NVDA'), page.url())
  })
  await check('regression: company history charts highlight a selected year', async () => {
    await go(page, '/company/MSFT')
    const btns = page.locator('button', { hasText: /^[A-Z][a-z]{2} \d{4}$/ })
    expect(await btns.count() >= 2, 'no year buttons')
    await btns.first().click()
    expect(await btns.first().getAttribute('aria-pressed') === 'true', 'year not selected')
  })
  await check('regression: the theme toggle persists', async () => {
    await go(page, '/')
    await page.getByRole('button', { name: 'Dark theme' }).click()
    await page.reload(); await page.waitForLoadState('networkidle')
    expect(await page.evaluate(() => document.documentElement.dataset.theme) === 'dark', 'not dark after reload')
    await page.getByRole('button', { name: 'Dark theme' }).click()
  })
  await check('regression: no console errors across the pages', async () => { expect(!errors.length, errors.join(' | ')) })
  await ctx.close()
}
await check('regression: the phone menu opens and navigates', async () => {
  const { ctx, page } = await fresh({ width: 390, height: 844 })
  await go(page, '/')
  await page.getByRole('button', { name: 'Menu' }).click()
  await page.locator('nav#nav').getByRole('link', { name: /My companies/ }).click(); await page.waitForTimeout(200)
  expect(page.url().endsWith('#/watchlist'), page.url())
  await ctx.close()
})

// ---------- Visual fixes (phase after Step 11) ----------
await check('visual: the favicon is served', async () => {
  const html = await (await fetch(`http://localhost:${PORT}/`)).text()
  const href = /<link rel="icon"[^>]*href="([^"]+)"/.exec(html)?.[1] ?? ''
  expect(/^\/assets\/favicon-[\w-]+\.svg$/.test(href), `icon link ${href || 'missing'}`)
  const r = await fetch(`http://localhost:${PORT}${href}`)
  expect(r.ok && (r.headers.get('content-type') ?? '').includes('svg'), `status ${r.status}`)
})
{
  const { ctx, page, errors } = await fresh()
  await check('visual: ecosystem legend swatches keep their size and the legend does not overlap', async () => {
    await go(page, '/technology-ecosystem')
    const sizes = await page.$$eval('.eco-legend svg', els => els.map(e => `${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`))
    expect(sizes.length >= 4 && sizes.every(x => x === '38x10'), sizes.join(' '))
    const boxes = await page.$$eval('.eco-legend > span', els => els.map(e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom] }))
    const hit = boxes.some((a, i) => boxes.some((b, j) => i < j && a[0] < b[2] - 1 && b[0] < a[2] - 1 && a[1] < b[3] - 1 && b[1] < a[3] - 1))
    expect(!hit && boxes.every(b => b[3] - b[1] < 40), 'legend items overlap or are too tall')
  })
  await check('visual: 8-K, 10-Q and 10-K bars have three different colours', async () => {
    await go(page, '/narrative')
    const fills = await page.evaluate(() => ['f8K', 'f10Q', 'f10K'].map(c => { const el = document.querySelector(`i.sw.${c}`); return el ? getComputedStyle(el).backgroundColor : '' }))
    expect(fills.every(Boolean) && new Set(fills).size === 3, fills.join(' / '))
  })
  await check('visual: the filing list shows 20 at a time, with Show more and Show all', async () => {
    await go(page, '/narrative')
    const items = page.locator('h2:has-text("All filings") ~ ul.plain > li')
    expect(await items.count() === 20, `rows ${await items.count()}`)
    await page.getByRole('button', { name: /^Show 20 more$/ }).click()
    expect(await items.count() === 40, `rows ${await items.count()}`)
    await page.getByRole('button', { name: /^Show all \d+$/ }).click()
    expect(await items.count() > 90, `rows ${await items.count()}`)
  })
  await check('visual: a selected filing beyond the first page is still listed', async () => {
    await go(page, '/narrative')
    const keys = await page.$$eval('svg[aria-label^="Filing timeline"] g[role=button]', els => els.map(e => e.getAttribute('data-id')))
    const oldest = keys[keys.length - 1]
    await go(page, `/narrative?f=${encodeURIComponent(oldest)}`)
    expect(await page.locator('h2:has-text("All filings") ~ ul.plain > li.pick').count() === 1, 'selected filing not in the list')
  })
  await check('visual: Pulse opens with a summary written from the data', async () => {
    await go(page, '/')
    const t = await page.locator('.hero .summary').innerText()
    expect(/Indian rupees/.test(t) && /with the SEC/.test(t) && /\d+ (US )?technology companies/.test(t), t)
  })
  await check('visual: a company page leads with its latest annual figures, then charts, then tables', async () => {
    await go(page, '/company/MSFT')
    expect(await page.getByRole('group', { name: /Latest annual figures/ }).isVisible(), 'headline figures missing')
    expect(/\$[\d.]+B/.test(await page.locator('.ch-big').innerText()), 'no revenue figure')
    expect(await page.locator('details.profile').getAttribute('open') === null, 'profile not collapsed')
    const order = await page.$$eval('main section[id]', els => els.map(e => e.id))
    expect(order.indexOf('history') < order.indexOf('statements'), order.join(','))
    await page.getByText('Company profile and identifiers').click()
    expect(await page.locator('details.profile dt', { hasText: 'CIK' }).isVisible(), 'profile does not open')
  })
  await check('visual: no console errors on these pages, favicon included', async () => { expect(!errors.length, errors.join(' | ')) })
  await ctx.close()
}
await check('visual: the phone header fits brand and Menu on one row and the tools on one more', async () => {
  const { ctx, page } = await fresh({ width: 390, height: 844 })
  await go(page, '/')
  const r = await page.evaluate(() => { const q = s => document.querySelector(s).getBoundingClientRect(); return { brand: q('.brand').top, menu: q('.menu').top, util: q('.util').height, header: q('header.top').height } })
  expect(Math.abs(r.brand - r.menu) < 14 && r.util < 56 && r.header < 130, JSON.stringify(r))
  expect(await page.getByRole('button', { name: 'Search' }).isVisible() && await page.getByRole('button', { name: 'Dark theme' }).isVisible(), 'icon buttons lost their names')
  await ctx.close()
})
await check('visual: the filing timeline is drawn on phones and a tap shows the filing', async () => {
  const { ctx, page } = await fresh({ width: 390, height: 844 })
  await go(page, '/narrative')
  const marks = page.locator('svg[aria-label^="Filing timeline"] g[role=button]')
  expect(await marks.count() > 50, `markers ${await marks.count()}`)
  const sw = await page.evaluate(() => document.documentElement.scrollWidth)
  expect(sw <= 391, `page is ${sw}px wide`)
  await marks.first().click()
  await page.getByRole('region', { name: 'Selected filing' }).waitFor({ timeout: 3000 }).catch(() => {})
  expect(await page.getByRole('region', { name: 'Selected filing' }).isVisible(), 'no filing shown')
  await ctx.close()
})

// ---------- Phase 13: structure on phones, disclosures, cash flow ----------
await check('p13: the Pulse at-a-glance tiles are fully on the first screen at 1440x900', async () => {
  const { ctx, page } = await fresh({ width: 1440, height: 900 })
  await page.goto(`http://localhost:${PORT}/`); await page.waitForLoadState('networkidle'); await page.waitForTimeout(400)
  const b = await page.evaluate(() => Math.max(...[...(document.getElementById('glance-h')?.closest('section')?.children ?? [])].map(c => c.getBoundingClientRect().bottom), 9999 * (document.getElementById('glance-h') ? 0 : 1)))
  await ctx.close()
  expect(b <= 900, `tiles end at ${Math.round(b)}px`)
})
{
  const { ctx, page, errors } = await fresh()
  await check('p13: disclosure category bars filter the Narrative and stay selectable', async () => {
    await go(page, '/narrative')
    const bars = page.getByRole('list', { name: 'Filings by disclosure category' }).getByRole('button')
    expect(await bars.count() >= 4, `bars ${await bars.count()}`)
    await page.getByRole('button', { name: /^Leadership changes/ }).click(); await page.waitForTimeout(250)
    expect(decodeURIComponent(page.url().replace(/\+/g, ' ')).includes('cat=Leadership changes'), page.url())
    expect(await page.getByRole('button', { name: /^Leadership changes/ }).getAttribute('aria-pressed') === 'true', 'not pressed')
    const items = await page.locator('h2:has-text("All filings") ~ ul.plain > li').allInnerTexts()
    expect(items.length > 0 && items.every(t => /Leadership changes/.test(t)), 'other categories listed')
    expect(await bars.count() >= 4, 'other categories disappeared')
    await page.getByRole('button', { name: /^Leadership changes/ }).click(); await page.waitForTimeout(250)
    expect(!page.url().includes('cat='), 'filter not cleared')
  })
  await check('p13: a company page shows its cash flow by year, with a table for screen readers', async () => {
    await go(page, '/company/AMZN')
    expect(await page.getByRole('img', { name: /operating cash flow, capital expenditure and free cash flow/ }).isVisible(), 'chart missing')
    expect(await page.locator('.cashflow table tbody tr').count() === 6, 'table rows')
    expect(/Amazon among them/.test(await page.locator('#history').innerText()), 'definition note missing')
  })
  await check('p13: selecting a year highlights it in the cash flow chart too', async () => {
    await page.locator('#history .seg button').first().click(); await page.waitForTimeout(200)
    expect(await page.locator('.cashflow .cf-sel').count() === 1, 'no highlight')
  })
  await check('p13: a company filing timeline selects the matching filing in the list', async () => {
    await go(page, '/company/AMZN')
    const marks = page.locator('#disclosures svg[aria-label^="Filing timeline"] g[role=button]')
    expect(await marks.count() >= 3, `markers ${await marks.count()}`)
    const id = await marks.first().getAttribute('data-id')
    await marks.first().click(); await page.waitForTimeout(200)
    expect(await page.locator(`#disclosures li.pick`).count() === 1 && (await page.locator('#disclosures li.pick').getAttribute('id')) === `fl-${id}`, 'list not highlighted')
  })
  await check('p13: no console errors', async () => { expect(!errors.length, errors.join(' | ')) })
  await ctx.close()
}
await check('p13: on phones the ecosystem opens with the value-chain stack, filters folded', async () => {
  const { ctx, page } = await fresh({ width: 390, height: 844 })
  await go(page, '/technology-ecosystem')
  const rows = page.getByRole('group', { name: /seven layers/ }).getByRole('button')
  expect(await rows.count() === 7, `rows ${await rows.count()}`)
  const stack = await page.$$eval('.vstack .vs-c', els => els.map(e => e.textContent).join())
  const acc = await page.$$eval('h2.acc-h button .mute', els => els.map(e => e.textContent).join())
  expect(stack === acc, `${stack} vs ${acc}`)
  expect(await page.locator('details.pickco').getAttribute('open') === null, 'filters not folded')
  const top = await page.locator('.vstack').evaluate(e => e.getBoundingClientRect().top)
  expect(top < 844, `stack starts at ${Math.round(top)}px`)
  await rows.nth(4).click(); await page.waitForTimeout(500)
  expect(await page.locator('#acc-h-5 button').getAttribute('aria-expanded') === 'true', 'layer 5 not opened')
  await ctx.close()
})
await check('p13: on phones the Top button steps aside over the filing timeline', async () => {
  const { ctx, page } = await fresh({ width: 390, height: 844 })
  await go(page, '/narrative')
  await page.evaluate(() => { const t = document.querySelector('.timeline'); window.scrollTo(0, t.getBoundingClientRect().top + window.scrollY + t.offsetHeight - 700) })
  await page.waitForTimeout(300)
  const overTimeline = await page.evaluate(() => { const r = document.querySelector('.timeline').getBoundingClientRect(); return window.scrollY > 900 && r.bottom > innerHeight - 150 && r.top < innerHeight - 40 })
  expect(overTimeline, 'setup: the timeline is not under the corner')
  expect(await page.locator('.totop').count() === 0, 'Top button shown over the timeline')
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await page.waitForTimeout(300)
  expect(await page.locator('.totop').count() === 1, 'Top button missing away from the timeline')
  await ctx.close()
})

// ---------- Phase 14: Indian companies through the SEC, currencies, Narrative periods ----------
const hasIndia = JSON.parse(readFileSync(`${root}dist/data/fundamentals.json`, 'utf8')).companies.some(c => c.ticker === 'WIT')
const india = async (name, fn) => hasIndia ? check(name, fn) : (results.push([true, `${name} (skipped: no Indian data yet, run Refresh data)`]), console.log(`skip ${name} (no Indian data yet: run the Refresh data workflow)`))
{
  const { ctx, page, errors } = await fresh()
  await india('p14: Infosys reads as a 20-F IFRS filer in US dollars and points to its newer annual report', async () => {
    await go(page, '/company/INFY')
    expect(/^\$[\d.]+B$/.test(await page.locator('.ch-big').innerText()), await page.locator('.ch-big').innerText())
    expect(await page.locator('.note.newer').isVisible(), 'no notice of the newer 20-F')
    expect(/20-F for the fiscal year ended 2026-03-31/.test(await page.locator('.note.newer').innerText()), 'notice text')
    await page.getByText('Company profile and identifiers').click()
    expect(/Form 20-F, IFRS, in US dollars/.test(await page.locator('details.profile').innerText()), 'reporting fact')
    const opts = await page.locator('#disclosures .seg button').allInnerTexts()
    expect(!opts.includes('10-K') && opts.includes('6-K'), opts.join(','))
  })
  await india('p14: Wipro is shown in Indian rupees, never converted, with EPS only on the current share basis', async () => {
    await go(page, '/company/WIT')
    expect((await page.locator('.ch-big').innerText()).startsWith('₹'), 'not in rupees')
    expect(/in Indian rupees/.test(await page.locator('.cohead').innerText()), 'currency label')
    expect(/in Indian rupees, prepared under IFRS/.test(await page.locator('#statements').innerText()), 'statement lede')
    expect(/bonus issues change the share basis/.test(await page.locator('#statements').innerText()), 'EPS note')
    expect(!(await page.locator('main').innerText()).includes('$'), 'a dollar sign on a rupee page')
  })
  await india('p14: a 20-F filer page never calls its annual report a 10-K', async () => {
    for (const t of ['INFY', 'WIT']) {
      await go(page, `/company/${t}`)
      await page.getByText('Company profile and identifiers').click()
      const text = await page.locator('main').innerText()
      expect(!/10-K/.test(text.replace(/10-K or 20-F/g, '')), `${t}: ${(/.{40}10-K.{20}/.exec(text.replace(/10-K or 20-F/g, '')) ?? [''])[0]}`)
      expect(/20-F filed/.test(text), `${t}: no 20-F label`)
    }
  })
  await india('p14: the directory ranks dollar revenue only, and explains where Wipro goes', async () => {
    await go(page, '/companies?sort=revenue&dir=desc')
    const cur = Object.fromEntries(JSON.parse(readFileSync(`${root}dist/data/fundamentals.json`, 'utf8')).companies.map(c => [c.company, c.currency ?? 'USD']))
    const rows = await page.$$eval('table.dir tbody tr', trs => trs.map(t => t.querySelector('th a')?.textContent))
    const firstOther = rows.findIndex(n => cur[n] && cur[n] !== 'USD'), lastUsd = rows.map(n => cur[n]).lastIndexOf('USD')
    expect(firstOther > lastUsd && rows.indexOf('Wipro') >= firstOther, `first non-dollar row ${firstOther}, last dollar row ${lastUsd}`)
    const bar = await page.locator('tr', { has: page.getByRole('link', { name: 'Wipro', exact: true }) }).locator('td.dnum').first().locator('.dbar i').count()
    expect(bar === 0, 'Wipro has a revenue bar')
    expect(await page.getByText(/Wipro( and [A-Za-z ]+)? reports? in Indian rupees/).isVisible(), 'no note')
  })
  await india('p14: Compare never draws rupees and dollars on one axis, but compares ratios', async () => {
    await go(page, '/compare?c=MSFT,WIT&m=revenue')
    expect(await page.getByRole('note').filter({ hasText: 'Wipro reports in Indian rupees' }).isVisible(), 'no exclusion note')
    expect(/₹/.test(await page.locator('table').innerText()) && /\$/.test(await page.locator('table').innerText()), 'table currencies')
    await go(page, '/compare?c=MSFT,WIT&m=operatingMargin')
    expect(await page.getByRole('note').filter({ hasText: 'not drawn' }).count() === 0, 'ratio excluded')
  })
  await india('p14: the fundamentals map gives Wipro a fixed dashed bubble', async () => {
    await go(page, '/technology')
    expect(await page.locator('g.bub[data-t="WIT"] circle.nc').count() === 1, 'no dashed bubble')
    expect(/Wipro( and [A-Za-z ]+)? reports? in another currency/.test(await page.locator('#fundamentals-map').innerText()), 'no note')
  })
  await india('p14: 6-K filings get their own category and the summary names both countries', async () => {
    await go(page, '/narrative')
    expect(await page.getByRole('button', { name: /^Foreign issuer reports \(6-K\)/ }).isVisible(), 'no 6-K category')
    await go(page, '/')
    expect(/\(21 US, \d Indian\)/.test(await page.locator('.hero .summary').innerText()), await page.locator('.hero .summary').innerText())
  })
  await india('p14: the ecosystem links Infosys to its research page, and search finds Wipro', async () => {
    await go(page, '/technology-ecosystem/infosys')
    expect(await page.getByRole('link', { name: 'Open Infosys company research' }).count() >= 1, 'no research link')
    await page.keyboard.press('Control+k'); await page.keyboard.type('wipro'); await page.keyboard.press('Enter'); await page.waitForTimeout(300)
    expect(page.url().endsWith('#/company/WIT'), page.url())
  })
  await check('p14: Narrative periods filter every view and end on the latest day in the data', async () => {
    await go(page, '/narrative')
    await page.getByRole('group', { name: 'Period' }).getByRole('button', { name: 'Last 7 days' }).click(); await page.waitForTimeout(250)
    expect(page.url().includes('days=7'), page.url())
    const note = await page.locator('.range + p.note').innerText()
    const m = /from (\d{4}-\d\d-\d\d) to (\d{4}-\d\d-\d\d)/.exec(note)
    expect(m && /not today’s date/.test(note), note)
    const dates = await page.$$eval('h2:has-text("All filings") ~ ul.plain > li', lis => lis.map(li => /\d{4}-\d\d-\d\d/.exec(li.textContent)?.[0]))
    expect(dates.every(d => d >= m[1] && d <= m[2]), `outside: ${dates.filter(d => d < m[1]).join(',')}`)
    await page.getByRole('group', { name: 'Period' }).getByRole('button', { name: 'All filings' }).click(); await page.waitForTimeout(250)
    expect(!page.url().includes('days='), 'period not cleared')
  })
  await check('p14: every filing timeline marker can be reached with a pointer, same-day filings included', async () => {
    const blocked = []
    for (const [w, r] of [[1440, '/narrative'], [390, '/narrative'], [1440, '/company/NVDA']]) {
      await page.setViewportSize({ width: w, height: 900 }); await go(page, r)
      blocked.push(...await page.$$eval('svg[aria-label^="Filing timeline"] g[role=button]', gs => gs.map(g => {
        const s = g.querySelector('.shape'); const b = s.getBoundingClientRect(); const x = b.left + b.width / 2, y = b.top + b.height / 2
        g.scrollIntoView({ block: 'center' }); const b2 = s.getBoundingClientRect()
        return g.contains(document.elementFromPoint(b2.left + b2.width / 2, b2.top + b2.height / 2)) ? null : `${g.getAttribute('aria-label')} at ${Math.round(x)},${Math.round(y)}`
      }).filter(Boolean)).then(v => v.map(x => `${w}px ${r}: ${x}`)))
    }
    await page.setViewportSize({ width: 1440, height: 900 })
    expect(!blocked.length, blocked.slice(0, 3).join(' | '))
  })
  await check('release: timeline date labels never overlap, over the full one-year window', async () => {
    const bad = []
    for (const w of [320, 390, 1440]) {
      await page.setViewportSize({ width: w, height: 900 }); await go(page, '/narrative')
      const o = await page.$$eval('svg[aria-label^="Filing timeline"] text.ax', ts => { const bs = ts.map(t => t.getBoundingClientRect()); let n = 0; for (let i = 1; i < bs.length; i++) if (bs[i].left < bs[i - 1].right) n++; return n })
      if (o) bad.push(`${w}px: ${o} overlapping labels`)
    }
    await page.setViewportSize({ width: 1440, height: 900 })
    expect(!bad.length, bad.join(' | '))
  })
  await check('p14: no console errors', async () => { expect(!errors.length, errors.join(' | ')) })
  await ctx.close()
}

// ---------- Phase 15: Sify, fundamentals by layer ----------
const hasSify = JSON.parse(readFileSync(`${root}dist/data/fundamentals.json`, 'utf8')).companies.some(c => c.ticker === 'SIFY')
const sify = async (name, fn) => hasSify ? check(name, fn) : (results.push([true, `${name} (skipped: no Sify data yet, run Refresh data)`]), console.log(`skip ${name} (no Sify data yet: run the Refresh data workflow)`))
{
  const { ctx, page, errors } = await fresh()
  await sify('p15: Sify reads in Indian rupees as a 20-F filer, with its newer annual report pointed out', async () => {
    await go(page, '/company/SIFY')
    expect((await page.locator('.ch-big').innerText()).startsWith('₹'), 'not in rupees')
    expect(/20-F for the fiscal year ended 2026-03-31/.test(await page.locator('.note.newer').innerText()), 'no newer report notice')
    expect(!(await page.locator('main').innerText()).includes('$'), 'a dollar sign on a rupee page')
  })
  await check('p15: every Sify role in the ecosystem is checked against its 20-F, with the source linked', async () => {
    await go(page, '/technology-ecosystem/sify')
    const panel = page.locator('main')
    expect(await panel.getByText('Every role above is checked against a source.').isVisible(), 'not all roles checked')
    expect(await panel.locator('a[href*="sify-20260331.htm"]').count() >= 6, 'source links missing')
  })
  await check('p15: fundamentals by layer draws seven layers, a median only from three companies, and switches measure', async () => {
    await go(page, '/technology')
    const names = await page.$$eval('.ls-name', ts => ts.map(t => t.textContent))
    expect(names.length === 7, names.join(' | '))
    const tbl = await page.$$eval('.lstrips table tbody tr', trs => trs.map(tr => [...tr.querySelectorAll('td')].map(td => td.textContent)))
    for (const [med, cos] of tbl) { const n = cos === 'none' ? 0 : cos.split('; ').length; expect(n >= 3 ? /%$/.test(med) : !/%$/.test(med), `median shown for ${n} companies: ${med}`) }
    expect(/no covered company/.test(tbl[6][0]), 'robotics should have no covered company')
    await page.getByRole('group', { name: 'Measure' }).getByRole('button', { name: 'Revenue growth' }).click(); await page.waitForTimeout(250)
    expect(page.url().includes('lm=revenueGrowth') && /Revenue growth by technology layer/.test(await page.locator('.lstrips svg').getAttribute('aria-label')), page.url())
  })
  await check('p15: a layer dot opens company research with the keyboard, and arrows move between dots', async () => {
    await go(page, '/technology')
    const first = page.locator('.ls-dot[tabindex="0"]')
    await first.focus(); const a = await first.getAttribute('data-id')
    await page.keyboard.press('ArrowRight'); const b = await page.evaluate(() => document.activeElement?.getAttribute('data-id'))
    expect(b && b !== a && b.split(':')[0] === a.split(':')[0], `${a} -> ${b}`)
    await page.keyboard.press('ArrowDown'); const c = await page.evaluate(() => document.activeElement?.getAttribute('data-id'))
    expect(c && c.split(':')[0] !== b.split(':')[0], `${b} -> ${c}`)
    await page.keyboard.press('Enter'); await page.waitForTimeout(300)
    expect(page.url().endsWith(`#/company/${c.split(':')[1]}`), page.url())
  })
  await check('p15: every layer dot can be reached with a pointer, desktop and phone', async () => {
    const blocked = []
    for (const w of [1440, 390, 320]) {
      await page.setViewportSize({ width: w, height: 900 }); await go(page, '/technology')
      blocked.push(...await page.$$eval('.ls-dot', gs => gs.map(g => { g.scrollIntoView({ block: 'center' }); const b = g.querySelector('.dt').getBoundingClientRect(); return g.contains(document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)) ? null : g.getAttribute('data-id') }).filter(Boolean)).then(v => v.map(x => `${w}px ${x}`)))
    }
    await page.setViewportSize({ width: 1440, height: 900 })
    expect(!blocked.length, blocked.slice(0, 4).join(' | '))
  })
  await check('p15: the layer CSV downloads', async () => {
    await go(page, '/technology')
    const [d] = await Promise.all([page.waitForEvent('download'), page.locator('#layer-fundamentals').getByRole('button', { name: 'Download CSV' }).click()])
    expect(d.suggestedFilename() === 'layer-fundamentals_operatingMargin.csv', d.suggestedFilename())
  })
  await check('p15: no console errors', async () => { expect(!errors.length, errors.join(' | ')) })
  await ctx.close()
}

// ---------- Release: filing intelligence, company changes, Compare measures, currencies, registry evidence ----------
const hasFx = (() => { try { return JSON.parse(readFileSync(`${root}dist/data/fx-major.json`, 'utf8')).series.length === 6 } catch { return false } })()
const fx = async (name, fn) => hasFx ? check(name, fn) : (results.push([true, `${name} (skipped: no currency data yet, run Refresh data)`]), console.log(`skip ${name} (no currency data yet: run the Refresh data workflow)`))
{
  const { ctx, page, errors } = await fresh()
  await check('release: the production bundle carries no synthetic data generator and no page shows a DEMO figure', async () => {
    const { readdirSync } = await import('node:fs')
    const js = readdirSync(`${root}dist/assets`).filter(f => f.endsWith('.js')).map(f => readFileSync(`${root}dist/assets/${f}`, 'utf8')).join('\n')
    // The DEMO random walk, x *= 1 + (r() - 0.5) * 2 * vol, survives minification as "-.5)*2*". It must be compiled out.
    expect(!/-\.5\)\*2\*/.test(js), 'the DEMO random-walk generator is in the production bundle')
    expect(!js.includes('Synthetic DEMO series'), 'DEMO chart labels are in the production bundle')
    const shown = []
    for (const r of ['/', '/technology', '/methodology', '/methodology/sources/registry']) { await go(page, r); if (await page.locator('.tag.demo, [aria-label*="Synthetic"]').count()) shown.push(r) }
    expect(!shown.length, `DEMO content on ${shown.join(', ')}`)
  })
  await check('release: the Technology fundamentals table names each company’s report and currency, and no longer says US only', async () => {
    await go(page, '/technology')
    const main = await page.locator('main').innerText()
    expect(!main.includes('US company fundamentals'), 'old US-only heading')
    expect(await page.getByRole('heading', { name: 'Company fundamentals' }).isVisible(), 'no heading')
    const wit = await page.locator('tr', { has: page.locator('a[href="#/company/WIT"]') }).first().innerText()
    expect(/20-F, INR/.test(wit), `Wipro row: ${wit.slice(0, 80)}`)
  })
  await check('release: the directory note counts the US dollar companies from the data', async () => {
    await go(page, '/companies')
    const note = await page.locator('main').innerText()
    const n = Number(/against the (\d+) companies reporting in US dollars/.exec(note)?.[1])
    const usd = JSON.parse(readFileSync(`${root}dist/data/fundamentals.json`, 'utf8')).companies.filter(c => (c.currency ?? 'USD') === 'USD').length
    expect(n === usd, `note says ${n}, data has ${usd}`)
    expect(!note.includes('latest annual 10-K figure'), 'old 10-K-only wording')
  })
  await check('release: the timeline filters by country and by a custom date range, and a preset clears the range', async () => {
    await go(page, '/narrative')
    const country = page.getByLabel('Country')
    await country.selectOption('India'); await page.waitForTimeout(250)
    expect(page.url().includes('ctry=India'), 'country not in the address')
    const tickers = await page.locator('ul.plain li b a').evaluateAll(as => as.map(a => /\(([A-Z]+)\)/.exec(a.textContent)?.[1]))
    const india = JSON.parse(readFileSync(`${root}dist/data/companies.json`, 'utf8')).companies.filter(c => c.country === 'India').map(c => c.ticker)
    expect(tickers.length > 0 && tickers.every(t => india.includes(t)), `non-Indian filings listed: ${tickers.filter(t => !india.includes(t))}`)
    const since = JSON.parse(readFileSync(`${root}dist/data/filings.json`, 'utf8')).since
    await page.getByRole('group', { name: 'Custom date range' }).getByLabel('From').fill(since); await page.waitForTimeout(250)
    expect(page.url().includes(`from=${since}`), 'range not in the address')
    expect(await page.getByRole('button', { name: 'All filings' }).getAttribute('aria-pressed') === 'false', 'preset still pressed with a custom range')
    await page.getByRole('button', { name: 'Last 30 days' }).click(); await page.waitForTimeout(250)
    expect(!page.url().includes('from='), 'preset did not clear the range')
  })
  await check('release: central-bank decisions link only to the banks’ own statements and follow the country filter', async () => {
    await go(page, '/narrative')
    const hrefs = await page.locator('.pstrip a').evaluateAll(as => as.map(a => a.getAttribute('href')))
    expect(hrefs.length > 0, 'no decision markers')
    expect(hrefs.every(h => /^https:\/\/www\.(federalreserve\.gov|rbi\.org\.in)\//.test(h)), `unexpected source: ${hrefs.find(h => !/federalreserve|rbi/.test(h))}`)
    await go(page, '/narrative?ctry=India')
    const after = await page.locator('.pstrip a').evaluateAll(as => as.map(a => a.getAttribute('href')))
    expect(after.length > 0 && after.every(h => h.includes('rbi.org.in')), 'India filter still shows other banks')
  })
  await check('release: what changed draws paired bars and a card highlights the latest year in the charts', async () => {
    await go(page, '/company/MSFT')
    const cards = page.locator('.chcards button.cc')
    expect(await cards.count() >= 6, `only ${await cards.count()} change cards`)
    expect(/percentage points/.test(await page.locator('.chcards').innerText()), 'margins not in percentage points')
    await cards.first().click(); await page.waitForTimeout(200)
    expect(await page.getByRole('region', { name: 'Selected fiscal year' }).isVisible(), 'year not highlighted')
    expect(await page.getByRole('heading', { name: 'Balance sheet and returns' }).isVisible(), 'no balance sheet charts')
  })
  await check('release: Compare offers cash-flow and balance-sheet measures and keeps share prices separate', async () => {
    await go(page, '/compare?c=INFY,WIT,SIFY&m=capex')
    const opts = await page.getByLabel('Measure').locator('option').allInnerTexts()
    for (const o of ['Capital expenditure', 'Operating cash flow', 'Return on equity', 'Debt-to-equity']) expect(opts.includes(o), `no ${o}`)
    expect(/report in Indian rupees/.test(await page.locator('main').innerText()), 'rupee companies not set apart on a money measure')
    expect(await page.getByRole('heading', { name: 'Share-price performance' }).isVisible(), 'no share-price section')
    expect(await page.locator('figure.tv a[href="https://www.tradingview.com/"]').count() === 1, 'share prices are not a TradingView widget with its attribution')
  })
  await check('release: most registry roles of covered companies cite their 10-K or 20-F with a section', async () => {
    await go(page, '/technology-ecosystem/nvidia')
    expect(await page.locator('main a[href*="nvda-20260125.htm"]').count() >= 1, 'no 10-K link on NVIDIA')
    const text = await page.locator('main').innerText()
    const m = /(\d+) of (\d+) role classifications/.exec(text)
    expect(m && Number(m[1]) >= 70, `only ${m?.[1]} roles checked`)
  })
  await fx('release: currency movements draw six currencies, switch period in the address and read a day by keyboard', async () => {
    await go(page, '/')
    const rows = page.locator('#currencies .fxrow')
    expect(await rows.count() === 6, `rows: ${await rows.count()}`)
    await page.locator('#currencies').getByRole('button', { name: '1 Year' }).click(); await page.waitForTimeout(200)
    expect(page.url().includes('fxp=1+Year') || page.url().includes('fxp=1%20Year'), `period not in the address: ${page.url()}`)
    const sp = page.locator('#currencies .fx-sp').first()
    await sp.focus(); await page.keyboard.press('Home'); await page.waitForTimeout(100)
    expect(/ on \d{4}-\d\d-\d\d: /.test(await page.locator('#currencies .fx-r').first().innerText()), 'keyboard readout missing')
  })
  await check('widgets: Pulse markets load TradingView only near the viewport, keep their height and attribution, and say so when TradingView is unreachable', async () => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await go(page, '/')
    const figs = page.locator('#markets figure.tv')
    expect(await figs.count() === 3, `widgets: ${await figs.count()}`)
    expect(await page.locator('#markets script[src*="embed-widget-market-overview"]').count() === 0, 'the widget loaded before it came near the viewport')
    expect(await page.locator('#markets a[href="https://www.tradingview.com/"]').count() === 3, 'TradingView attribution missing')
    const before = await page.locator('#markets .tv-box').first().evaluate(e => e.getBoundingClientRect().height)
    await page.locator('#markets').scrollIntoViewIfNeeded(); await page.waitForTimeout(600)
    expect(await page.locator('#markets script[src*="embed-widget-market-overview"]').count() === 1, 'the widget did not load in view')
    expect(await page.locator('#markets').getByText('TradingView could not be reached').first().isVisible(), 'no unreachable state')
    const after = await page.locator('#markets .tv-box').first().evaluate(e => e.getBoundingClientRect().height)
    expect(before >= 500 && Math.abs(after - before) < 1, `height moved from ${before} to ${after}`)
    expect(/delayed/.test(await page.locator('#markets figcaption').first().innerText()), 'data type not labelled')
  })
  await check('widgets: each company page has its delayed share price, and only symbols from supported exchanges are embedded', async () => {
    await go(page, '/company/WIT')
    await page.locator('#price').scrollIntoViewIfNeeded(); await page.waitForTimeout(500)
    const cfg = await page.locator('#price script[src*="embed-widget-symbol-overview"]').evaluate(e => JSON.parse(e.textContent))
    expect(JSON.stringify(cfg.symbols) === JSON.stringify([['Wipro', 'NYSE:WIT|12M']]), `symbols: ${JSON.stringify(cfg.symbols)}`)
    expect(cfg.isTransparent === true && ['light', 'dark'].includes(cfg.colorTheme), 'widget not themed')
    await go(page, '/')
    await page.locator('#markets').scrollIntoViewIfNeeded(); await page.waitForTimeout(500)
    const all = await page.locator('#markets script[src*="embed-widget"]').evaluateAll(es => es.map(e => e.textContent).join(' '))
    expect(!/NSE:/.test(all), 'an NSE symbol was embedded')
  })
  await check('release: no console errors', async () => { expect(!errors.length, errors.join(' | ')) })
  await ctx.close()
}

// ---------- Layout at nine widths, with pinned companies ----------
for (const width of WIDTHS) {
  await check(`layout ${width}px: no page scrolls sideways`, async () => {
    const { ctx, page } = await fresh({ width, height: 900, storage: seed(['NVDA', 'MSFT', 'SNOW']) })
    const bad = []
    for (const r of ROUTES) { await go(page, r); const sw = await page.evaluate(() => document.documentElement.scrollWidth); if (sw > width + 1) bad.push(`${r} (${sw}px)`) }
    await ctx.close()
    expect(!bad.length, bad.join(', '))
  })
}

// ---------- Accessibility ----------
for (const [width, theme] of [[1440, 'light'], [1440, 'dark'], [768, 'light'], [390, 'light'], [390, 'dark']]) {
  for (const pins of [[], ['NVDA', 'MSFT']]) {
    await check(`axe ${width}px ${theme}, ${pins.length ? 'with pins' : 'no pins'}: no WCAG A/AA or best-practice violations`, async () => {
      const { ctx, page } = await fresh({ width, height: 900, theme, storage: seed(pins) })
      const found = []
      for (const r of [...ROUTES, '/narrative?co=mine', '/companies?mine=1', '/watchlist?w=AMD,ZZZZ']) {
        await go(page, r)
        await page.addScriptTag({ content: AXE })
        const v = await page.evaluate(() => window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'best-practice'] }).then(r => r.violations.map(x => `${x.id}(${x.nodes.length})`)))
        if (v.length) found.push(`${r}: ${v.join(' ')}`)
      }
      await ctx.close()
      expect(!found.length, found.join(' | '))
    })
  }
}

await browser.close(); stop()
const failed = results.filter(r => !r[0])
const skipped = results.filter(r => r[0] && r[1].includes('(skipped:')).length
console.log(`\n${results.length - failed.length - skipped} of ${results.length - skipped} browser checks passed${skipped ? `, ${skipped} skipped` : ''}.`)
process.exit(failed.length ? 1 : 0)
