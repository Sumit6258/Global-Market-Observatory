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
const WIDTHS = [320, 375, 390, 768, 1024, 1280, 1440]
const ROUTES = ['/', '/technology', '/technology-ecosystem', '/narrative', '/companies', '/company/NVDA', '/compare', '/watchlist', '/methodology', '/methodology/sources/registry', '/no-such-page']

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
  const page = await ctx.newPage()
  const errors = []
  page.on('console', m => { if (m.type() === 'error' && !/favicon/.test(`${m.text()} ${m.location().url}`)) errors.push(`${m.text()} ${m.location().url}`) })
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
    expect(await page.locator('table.dir tbody tr').count() === 21, 'filter did not clear')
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
    const items = await page.locator('h2:has-text("All filings") + ul > li').allInnerTexts()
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
  expect((await page.locator('h2:has-text("All filings") + ul > li').count()) > 50, 'filtered to nothing')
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

// ---------- Layout at seven widths, with pinned companies ----------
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
for (const [width, theme] of [[1440, 'light'], [1440, 'dark'], [390, 'light'], [390, 'dark']]) {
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
console.log(`\n${results.length - failed.length} of ${results.length} browser checks passed.`)
process.exit(failed.length ? 1 : 0)
