import test from 'node:test'
import assert from 'node:assert/strict'
import { parseFxRows } from './fx.mjs'

test('groups the array form by quote currency, oldest first', () => {
  const m = parseFxRows([{ date: '2026-12-02', base: 'USD', quote: 'EUR', rate: 0.86 }, { date: '2026-12-01', base: 'USD', quote: 'EUR', rate: 0.85 }, { date: '2026-12-01', base: 'USD', quote: 'INR', rate: 89.9 }], ['EUR', 'INR'])
  assert.deepEqual(m.get('EUR'), [['2026-12-01', 0.85], ['2026-12-02', 0.86]])
  assert.deepEqual(m.get('INR'), [['2026-12-01', 89.9]])
})
test('reads the object form', () => {
  const m = parseFxRows({ rates: { '2026-12-01': { EUR: 0.85, INR: 89.9 } } }, ['EUR', 'INR'])
  assert.equal(m.get('INR')[0][1], 89.9)
})
test('never guesses the currency of a row without a quote', () => assert.throws(() => parseFxRows([{ date: '2026-12-01', rate: 0.85 }], ['EUR']), /no quote currency/))
test('rejects a response missing a requested currency', () => assert.throws(() => parseFxRows([{ date: '2026-12-01', quote: 'EUR', rate: 0.85 }], ['EUR', 'JPY']), /no rates for JPY/))
test('drops non-numeric rates rather than publishing them', () => assert.deepEqual(parseFxRows([{ date: '2026-12-01', quote: 'EUR', rate: null }, { date: '2026-12-02', quote: 'EUR', rate: 0.9 }], ['EUR']).get('EUR'), [['2026-12-02', 0.9]]))

// A real Frankfurter v2 response (base USD, six quotes, 1 to 3 December 2024), trimmed to three days.
test('parses a real Frankfurter v2 response', async () => {
  const { readFile } = await import('node:fs/promises')
  const j = JSON.parse(await readFile(new URL('./fixtures/frankfurter-v2-major.json', import.meta.url), 'utf8'))
  const m = parseFxRows(j)
  assert.deepEqual([...m.keys()], ['EUR', 'GBP', 'JPY', 'CNY', 'INR', 'CAD'])
  for (const pts of m.values()) assert.deepEqual(pts.map(p => p[0]), ['2024-12-01', '2024-12-02', '2024-12-03'])
  assert.equal(m.get('EUR')[0][1], 0.94657)
  assert.equal(m.get('CAD')[0][1], 1.4)
})
