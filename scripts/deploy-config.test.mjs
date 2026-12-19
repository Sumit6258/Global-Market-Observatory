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

// Each workflow file must hold its own job. On 2026-12-06 the refresh workflow was pasted into deploy.yml, which removed the Pages deploy.
const stepIndex = (y, re) => y.split('\n').findIndex(l => re.test(l))

test('deploy.yml is the GitHub Pages deploy: push to main, npm ci before test and build, official Pages actions', () => {
  const y = read('.github/workflows/deploy.yml')
  assert.match(y, /^name:\s*Deploy to GitHub Pages\s*$/m, 'deploy.yml must be the "Deploy to GitHub Pages" workflow')
  assert.match(y, /^\s*push:\s*$/m, 'deploy.yml must run on push')
  assert.match(y, /branches:\s*\[\s*main\s*\]/, 'deploy.yml must run on pushes to main')
  assert.match(y, /^\s*workflow_dispatch:/m, 'deploy.yml must keep workflow_dispatch, the data workflow starts it')
  assert.ok(!/^\s*schedule:/m.test(y), 'deploy.yml must not be scheduled, refreshing data is the job of data.yml')
  assert.match(y, /actions\/upload-pages-artifact@/, 'deploy.yml must upload the Pages artifact')
  assert.match(y, /actions\/deploy-pages@/, 'deploy.yml must deploy with actions/deploy-pages')
  const ci = stepIndex(y, /run:\s*npm ci\b/), t = stepIndex(y, /run:\s*npm test\b/), b = stepIndex(y, /run:\s*npm run build\b/)
  assert.ok(ci >= 0 && t > ci && b > t, 'deploy.yml must run npm ci, then npm test, then npm run build')
})

test('data.yml refreshes data: installs dependencies before the tests and starts the deploy explicitly', () => {
  const y = read('.github/workflows/data.yml')
  assert.match(y, /^name:\s*Refresh data\s*$/m, 'data.yml must be the "Refresh data" workflow')
  assert.match(y, /^\s*schedule:/m, 'data.yml must stay scheduled')
  const ci = stepIndex(y, /run:\s*npm ci\b/), t = stepIndex(y, /run:\s*(node --test|npm test)\b/)
  assert.ok(ci >= 0 && t > ci, 'data.yml must run npm ci before the tests, because the tests run a Vite build')
  assert.match(y, /gh workflow run deploy\.yml/, 'data.yml must start the deploy, since commits made with GITHUB_TOKEN do not trigger it')
  assert.ok(!/actions\/deploy-pages@/.test(y), 'data.yml must not deploy Pages itself')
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

// Actions on the Node 20 runtime are deprecated on GitHub-hosted runners. These majors run on Node 24, per their release notes:
// checkout v5 ("use node 24"), setup-node v5 ("use node24"), deploy-pages v5 ("Node.js version to 24.x"),
// upload-pages-artifact v5 (upload-artifact v7). The build itself runs on Node 22 LTS, the version the tests are run with.
test('workflows use maintained action majors and a supported Node.js release', () => {
  const MIN = { 'actions/checkout': 5, 'actions/setup-node': 5, 'actions/upload-pages-artifact': 5, 'actions/deploy-pages': 5 }
  for (const f of ['deploy.yml', 'data.yml']) {
    const y = read(`.github/workflows/${f}`)
    for (const [, name, major] of y.matchAll(/uses:\s*([\w-]+\/[\w-]+)@v(\d+)/g)) {
      if (MIN[name]) assert.ok(Number(major) >= MIN[name], `${f}: ${name}@v${major} is older than v${MIN[name]}`)
    }
    for (const [, v] of y.matchAll(/node-version:\s*['"]?(\d+)/g)) assert.ok(Number(v) >= 22, `${f}: Node.js ${v} is past end of life`)
  }
})
