// Guards the permanent custom domain https://globalmarkets.sumitsuman.com/ (GitHub Pages, served from the root).
// It runs with npm test, which the deploy workflow runs before building, so a regression stops the deploy.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const read = p => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')

test("the deploy workflow keeps PAGES_BASE_PATH: '/'", () => {
  const y = read('.github/workflows/deploy.yml')
  assert.match(y, /^\s*PAGES_BASE_PATH:\s*['"]\/['"]\s*$/m, "PAGES_BASE_PATH: '/' must stay in .github/workflows/deploy.yml")
  assert.ok(!y.includes('/Global-Market-Observatory/'), 'the deploy workflow must not mention the repository sub-path')
})

test('the Vite config honours PAGES_BASE_PATH and never hard-codes the repository path', () => {
  const v = read('vite.config.ts')
  assert.match(v, /process\.env\.PAGES_BASE_PATH/)
  assert.match(v, /configuredBase\s*\?\?\s*defaultBase/, 'the configured base must win over the repository-name default')
  assert.ok(!/['"`]\/Global-Market-Observatory\//.test(v), 'the base path must not be hard-coded to the repository name')
})

test('the production build serves everything from the domain root', { timeout: 180000 }, () => {
  const out = mkdtempSync(join(tmpdir(), 'gmo-dist-'))
  try {
    // GITHUB_REPOSITORY is set as it is in GitHub Actions: if PAGES_BASE_PATH were lost, the base would become /Global-Market-Observatory/.
    execFileSync('npx', ['vite', 'build', '--outDir', out, '--emptyOutDir'], { env: { ...process.env, PAGES_BASE_PATH: '/', GITHUB_REPOSITORY: 'Sumit6258/Global-Market-Observatory', SINGLE: '' }, stdio: 'pipe' })
    const html = readFileSync(join(out, 'index.html'), 'utf8')
    const refs = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map(m => m[1])
    assert.ok(refs.length >= 2, 'index.html should reference a script and a stylesheet')
    for (const r of refs) assert.match(r, /^\/assets\//, `${r} must start with /assets/`)
    assert.ok(!html.includes('Global-Market-Observatory/'), 'index.html must not contain the old sub-path')
    for (const f of readdirSync(join(out, 'assets')).filter(f => f.endsWith('.js') || f.endsWith('.css'))) {
      assert.ok(!readFileSync(join(out, 'assets', f), 'utf8').includes('/Global-Market-Observatory/'), `${f} must not contain the old sub-path`)
    }
    const data = readdirSync(join(out, 'data'))
    for (const d of ['fx.json', 'filings.json', 'fundamentals.json', 'companies.json']) assert.ok(data.includes(d), `${d} must be published at /data/${d}`)
  } finally { rmSync(out, { recursive: true, force: true }) }
})
