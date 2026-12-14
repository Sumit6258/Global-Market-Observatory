import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { filingsOf, latestAnnual, profileOf } from './sec.mjs'

// Real SEC submissions for Infosys and Wipro (trimmed, values unchanged), and a minimal US example.
const real = JSON.parse(readFileSync(new URL('./fixtures/sec-submissions-india.json', import.meta.url), 'utf8'))

test('a foreign issuer gets its country from the foreign address fields', () => {
  const p = profileOf(real.INFY, 'INFY', 'Infosys', 1067491)
  assert.equal(p.country, 'India')
  assert.equal(p.state, null)
  assert.deepEqual(p.exchanges, ['NYSE'])
  assert.equal(p.fiscalYearEnd, '0331')
})
test('a US address keeps its state and the country United States', () => {
  const sub = { name: 'X', addresses: { business: { stateOrCountry: 'CA', isForeignLocation: 0 } }, filings: { recent: { form: [] } } }
  assert.deepEqual([profileOf(sub, 'X', 'X', 1).country, profileOf(sub, 'X', 'X', 1).state], ['United States', 'CA'])
})
test('the latest annual report is the 20-F with the newest period, whatever its filing date', () => {
  assert.deepEqual(latestAnnual(real.INFY.filings.recent), { form: '20-F', period: '2026-03-31', filed: '2026-06-15', accession: latestAnnual(real.INFY.filings.recent).accession })
  assert.equal(latestAnnual(real.WIT.filings.recent).filed, '2026-06-02')
  assert.equal(latestAnnual({ form: ['8-K', '10-Q'], reportDate: ['2026-01-01', '2026-03-31'] }), null)
})
test('6-K and 20-F filings are kept, other forms are not, and only 8-K filings carry items', () => {
  const ev = filingsOf(real.WIT, 'WIT', 'Wipro', 1123799, '2025-01-01')
  const forms = new Set(ev.map(e => e.form))
  assert.ok(forms.has('6-K') && forms.has('20-F'))
  for (const f of forms) assert.ok(['6-K', '6-K/A', '20-F', '20-F/A'].includes(f), f)
  assert.ok(ev.every(e => e.items.length === 0 && /^https:\/\/www\.sec\.gov\/Archives\/edgar\/data\/1123799\//.test(e.url)))
  assert.ok(ev.every(e => e.filed >= '2025-01-01'))
})
test('the 120-day window drops older filings', () => {
  const all = filingsOf(real.INFY, 'INFY', 'Infosys', 1067491, '2025-01-01'), recent = filingsOf(real.INFY, 'INFY', 'Infosys', 1067491, '2026-08-09')
  assert.ok(recent.length < all.length && recent.every(e => e.filed >= '2026-08-09'))
  assert.ok(!recent.some(e => e.form.startsWith('F-6')), 'registration forms are not filings this site tracks')
})
test('Sify: an Indian Nasdaq-listed 20-F filer, whose newest annual report is the fiscal 2026 20-F', () => {
  const p = profileOf(real.SIFY, 'SIFY', 'Sify Technologies', 1094324)
  assert.equal(p.country, 'India')
  assert.deepEqual(p.exchanges, ['Nasdaq'])
  assert.deepEqual([p.latestAnnual.form, p.latestAnnual.period, p.latestAnnual.filed], ['20-F', '2026-03-31', '2026-06-26'])
})
