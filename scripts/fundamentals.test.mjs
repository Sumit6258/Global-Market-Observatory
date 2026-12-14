import test from 'node:test'
import assert from 'node:assert/strict'
import { derive, extract, validateFundamentals } from './fundamentals.mjs'

const flow = (end, val, o = {}) => ({ start: `${Number(end.slice(0, 4)) - 1}${end.slice(4)}`, end, val, form: '10-K', filed: '2024-11-01', accn: 'A-1', ...o })
const stock = (end, val, o = {}) => ({ end, val, form: '10-K', filed: '2024-11-01', accn: 'A-1', ...o })
const facts = m => ({ facts: { 'us-gaap': Object.fromEntries(Object.entries(m).map(([c, a]) => [c, { units: { USD: a } }])) } })

test('uses full-year values and ignores quarterly or nine-month facts', () => {
  const r = extract(facts({ Revenues: [flow('2024-09-30', 1000), flow('2024-09-30', 250, { start: '2024-06-30' }), flow('2024-09-30', 750, { start: '2023-12-31' }), flow('2023-09-30', 800)] }))
  assert.equal(r.metrics.revenue, 1000)
  assert.equal(r.prior.revenue, 800)
})
test('takes every metric from one fiscal year and marks older-only metrics missing', () => {
  const r = extract(facts({ Revenues: [flow('2024-09-30', 1000)], NetIncomeLoss: [flow('2024-09-30', 100)], OperatingIncomeLoss: [flow('2023-09-30', 90)] }))
  assert.equal(r.metrics.netIncome, 100)
  assert.equal(r.metrics.operatingIncome, null)
  assert.ok(r.missing.includes('operatingIncome'))
})
test('the latest filing wins when a year is restated', () => {
  const r = extract(facts({ Revenues: [flow('2024-09-30', 1000), flow('2024-09-30', 1010, { filed: '2025-11-01' })] }))
  assert.equal(r.metrics.revenue, 1010)
})
test('follows the revenue concept used in the latest year', () => {
  const r = extract(facts({ SalesRevenueNet: [flow('2019-09-30', 500)], RevenueFromContractWithCustomerExcludingAssessedTax: [flow('2024-09-30', 900)] }))
  assert.equal(r.concepts.revenue, 'RevenueFromContractWithCustomerExcludingAssessedTax')
})
test('balance sheet items must be point-in-time facts', () => {
  const r = extract(facts({ Revenues: [flow('2024-09-30', 1000)], Assets: [flow('2024-09-30', 5), stock('2024-09-30', 7000)] }))
  assert.equal(r.metrics.totalAssets, 7000)
})
test('returns null when there is no annual revenue', () => assert.equal(extract({ facts: { 'us-gaap': {} } }), null))
test('derived indicators follow their formulas', () => {
  const x = derive({ revenue: 1000, costOfRevenue: 600, operatingIncome: 200, netIncome: 150, operatingCashFlow: 300, capex: 80, longTermDebt: 400, equity: 500, totalAssets: 1500 }, { revenue: 800, netIncome: 100 })
  assert.deepEqual([x.grossMargin, x.operatingMargin, x.netMargin, x.revenueGrowth, x.netIncomeGrowth], [0.4, 0.2, 0.15, 0.25, 0.5])
  assert.deepEqual([x.freeCashFlow, x.fcfMargin, x.debtToEquity, x.roa, x.roe], [220, 0.22, 0.8, 0.1, 0.3])
})
test('growth from a loss and ratios on negative equity are not calculated', () => {
  const x = derive({ revenue: 100, netIncome: 10, longTermDebt: 5, equity: -50 }, { revenue: 100, netIncome: -5 })
  assert.deepEqual([x.netIncomeGrowth, x.debtToEquity, x.roe], [null, null, null])
})
test('validation rejects a refresh where most companies lack revenue', () => {
  const co = ok => ({ ticker: 'X', currency: 'USD', metrics: { revenue: ok ? 1 : null, netIncome: 1 }, derived: {} })
  assert.throws(() => validateFundamentals([co(true), co(false), co(false)]), /only 1 of 3/)
  assert.equal(validateFundamentals([co(true), co(true), co(true)]).length, 3)
})

test('falls back to the productive-assets capex concept', () => {
  const r = extract(facts({ Revenues: [flow('2024-09-30', 1000)], PaymentsToAcquireProductiveAssets: [flow('2024-09-30', 50)] }))
  assert.equal(r.metrics.capex, 50)
  assert.equal(r.concepts.capex, 'PaymentsToAcquireProductiveAssets')
})

test('history lists consecutive fiscal years and stops at a gap', () => {
  const r = extract(facts({ Revenues: [flow('2024-09-30', 1000), flow('2023-09-30', 800), flow('2022-09-30', 700), flow('2019-09-30', 300)] }))
  assert.deepEqual(r.history.map(h => h.fiscalYearEnd), ['2024-09-30', '2023-09-30', '2022-09-30'])
  assert.equal(r.history[0].derived.revenueGrowth, 0.25)
  assert.ok(Math.abs(r.history[1].derived.revenueGrowth - 100 / 700) < 1e-9)
  assert.equal(r.history[2].derived.revenueGrowth, null)
})
test('each historical year keeps its own metrics', () => {
  const r = extract(facts({ Revenues: [flow('2024-09-30', 1000), flow('2023-09-30', 800)], NetIncomeLoss: [flow('2024-09-30', 100)] }))
  assert.equal(r.history[0].metrics.netIncome, 100)
  assert.equal(r.history[1].metrics.netIncome, null)
})

// IFRS filers (Form 20-F), tested on real SEC company facts for Infosys and Wipro (a trimmed subset, values unchanged).
import { readFileSync } from 'node:fs'
import { IFRS, presentationCurrency } from './fundamentals.mjs'
const real = JSON.parse(readFileSync(new URL('./fixtures/sec-ifrs-india.json', import.meta.url), 'utf8'))

test('Infosys: IFRS 20-F figures in US dollars, following its switch to the IFRS 15 revenue concept', () => {
  const x = extract(real.INFY, 6, IFRS)
  assert.equal(x.currency, 'USD')
  assert.equal(x.standard, 'IFRS')
  assert.equal(x.annualForm, '20-F')
  assert.equal(x.fiscalYearEnd, '2025-03-31')
  assert.equal(x.concepts.revenue, 'RevenueFromContractsWithCustomers')
  assert.deepEqual([x.metrics.revenue, x.metrics.netIncome, x.metrics.epsDiluted], [19277000000, 3158000000, 0.76])
  assert.equal(x.history.length, 6)
})
test('Infosys: capital expenditure missing from standard concepts after 2020 stays missing, so free cash flow is not calculated', () => {
  const x = extract(real.INFY, 6, IFRS)
  assert.equal(x.metrics.capex, null)
  assert.equal(x.derived.freeCashFlow, null)
  assert.ok(x.missing.includes('capex'))
  assert.equal(x.history.at(-1).metrics.capex, 465000000)
})
test('Wipro: presented in Indian rupees; the one-year US dollar convenience translation is not used', () => {
  assert.equal(presentationCurrency(real.WIT, IFRS), 'INR')
  const x = extract(real.WIT, 6, IFRS)
  assert.equal(x.currency, 'INR')
  assert.equal(x.metrics.revenue, 890884000000)
  assert.equal(x.metrics.netIncome, 131354000000)
})
test('concepts without an exact IFRS equivalent stay unmapped rather than approximated', () => {
  const x = extract(real.WIT, 6, IFRS)
  for (const k of ['longTermDebt', 'sga', 'operatingExpenses']) assert.ok(x.missing.includes(k), k)
  assert.equal(x.derived.debtToEquity, null)
})
test('Wipro: EPS is kept only for years restated in the latest 20-F, so its 2024 bonus issue does not mix share bases', () => {
  const x = extract(real.WIT, 6, IFRS)
  assert.deepEqual(x.history.map(h => h.metrics.epsDiluted), [12.52, 10.41, 10.34, null, null, null])
  assert.deepEqual(x.history[3].withheld, ['epsBasic', 'epsDiluted'])
  assert.equal(x.history[0].withheld, undefined)
})
test('US filers: EPS from an older filing, before a split, is withheld', () => {
  const r = extract(facts({
    Revenues: [flow('2024-01-31', 300, { accn: 'B' }), flow('2023-01-31', 200, { accn: 'B' }), flow('2022-01-31', 100, { accn: 'A' })],
  }))
  assert.equal(r.history.length, 3)
  const eps = (end, val, accn) => flow(end, val, { accn })
  const s = extract({ facts: { 'us-gaap': { Revenues: { units: { USD: [eps('2024-01-31', 300, 'B'), eps('2023-01-31', 200, 'B'), eps('2022-01-31', 100, 'A')] } }, EarningsPerShareDiluted: { units: { 'USD/shares': [eps('2024-01-31', 1.2, 'B'), eps('2023-01-31', 0.5, 'B'), eps('2022-01-31', 3.9, 'A')] } } } } })
  assert.deepEqual(s.history.map(h => h.metrics.epsDiluted), [1.2, 0.5, null])
})
test('validation requires a presentation currency', () => {
  const ok = { ticker: 'X', currency: 'USD', metrics: { revenue: 1, netIncome: 1 }, derived: {} }
  assert.doesNotThrow(() => validateFundamentals([ok]))
  assert.throws(() => validateFundamentals([{ ...ok, currency: undefined }]), /currency/)
})
test('Sify: presented in Indian rupees; capital expenditure matches the figure stated in the text of its 20-F', () => {
  const x = extract(real.SIFY, 6, IFRS)
  assert.equal(x.currency, 'INR')
  assert.equal(x.fiscalYearEnd, '2025-03-31')
  // The 20-F for fiscal 2026 (Item 4, Principal Capital Expenditures) states ₹11,094 million for fiscal 2025 and ₹11,121 million for fiscal 2024.
  assert.equal(Math.round(x.metrics.capex / 1e6), 11094)
  assert.equal(Math.round(x.history[1].metrics.capex / 1e6), 11121)
  assert.ok(x.metrics.netIncome < 0, 'fiscal 2025 was a net loss')
  // Net income growth is defined only when the prior year was positive; fiscal 2024 was a profit, so it follows the formula.
  assert.ok(Math.abs(x.derived.netIncomeGrowth - (x.metrics.netIncome / x.history[1].metrics.netIncome - 1)) < 1e-9)
})
