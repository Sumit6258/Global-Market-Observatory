// Annual fundamentals from SEC XBRL company facts. Pure functions, no network access.
const days = (a, b) => (Date.parse(b) - Date.parse(a)) / 864e5
const IS = 'Income statement', BS = 'Balance sheet', CF = 'Cash flow statement'
// concepts: US GAAP names. ifrs: IFRS names with the same meaning; a metric without one is shown as not reported for IFRS filers.
// kind 'usd' means an amount in the company's reporting currency, which is US dollars for every US GAAP filer.
const m = (key, label, group, concepts, o = {}) => ({ key, label, group, kind: 'usd', concepts, ifrs: [], ...o })

// US companies file 10-K reports in US GAAP. Foreign private issuers such as Infosys and Wipro file 20-F reports in IFRS.
export const US_GAAP = { taxonomy: 'us-gaap', form: '10-K', names: 'concepts' }
export const IFRS = { taxonomy: 'ifrs-full', form: '20-F', names: 'ifrs' }

export const METRICS = [
  m('revenue', 'Revenue', IS, ['RevenueFromContractWithCustomerExcludingAssessedTax', 'Revenues', 'SalesRevenueNet', 'RevenueFromContractWithCustomerIncludingAssessedTax'], { ifrs: ['RevenueFromContractsWithCustomers', 'Revenue'] }),
  m('costOfRevenue', 'Cost of revenue', IS, ['CostOfRevenue', 'CostOfGoodsAndServicesSold', 'CostOfGoodsSold'], { ifrs: ['CostOfSales'] }),
  m('grossProfit', 'Gross profit', IS, ['GrossProfit'], { ifrs: ['GrossProfit'] }),
  m('operatingExpenses', 'Operating expenses', IS, ['OperatingExpenses'], { ifrs: [] }),
  m('rnd', 'Research and development', IS, ['ResearchAndDevelopmentExpense'], { ifrs: ['ResearchAndDevelopmentExpense'] }),
  m('sga', 'Selling, general and administrative', IS, ['SellingGeneralAndAdministrativeExpense'], { ifrs: [] }),
  m('operatingIncome', 'Operating income', IS, ['OperatingIncomeLoss'], { ifrs: ['ProfitLossFromOperatingActivities'] }),
  m('netIncome', 'Net income', IS, ['NetIncomeLoss', 'ProfitLoss'], { ifrs: ['ProfitLossAttributableToOwnersOfParent'] }),
  m('epsBasic', 'Basic EPS', IS, ['EarningsPerShareBasic'], { kind: 'eps', perShare: true, ifrs: ['BasicEarningsLossPerShare'] }),
  m('epsDiluted', 'Diluted EPS', IS, ['EarningsPerShareDiluted'], { kind: 'eps', perShare: true, ifrs: ['DilutedEarningsLossPerShare'] }),
  m('cash', 'Cash and cash equivalents', BS, ['CashAndCashEquivalentsAtCarryingValue'], { stock: true, ifrs: ['CashAndCashEquivalents'] }),
  m('shortTermInvestments', 'Short-term investments', BS, ['ShortTermInvestments', 'MarketableSecuritiesCurrent', 'AvailableForSaleSecuritiesDebtSecuritiesCurrent'], { stock: true, ifrs: ['CurrentInvestments'] }),
  m('currentAssets', 'Total current assets', BS, ['AssetsCurrent'], { stock: true, ifrs: ['CurrentAssets'] }),
  m('totalAssets', 'Total assets', BS, ['Assets'], { stock: true, ifrs: ['Assets'] }),
  m('currentLiabilities', 'Current liabilities', BS, ['LiabilitiesCurrent'], { stock: true, ifrs: ['CurrentLiabilities'] }),
  m('totalLiabilities', 'Total liabilities', BS, ['Liabilities'], { stock: true, ifrs: ['Liabilities'] }),
  m('longTermDebt', 'Long-term debt (noncurrent)', BS, ['LongTermDebtNoncurrent'], { stock: true, ifrs: ['NoncurrentPortionOfNoncurrentBorrowings'] }),
  m('equity', 'Stockholders’ equity', BS, ['StockholdersEquity', 'StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest'], { stock: true, ifrs: ['EquityAttributableToOwnersOfParent'] }),
  m('operatingCashFlow', 'Operating cash flow', CF, ['NetCashProvidedByUsedInOperatingActivities'], { ifrs: ['CashFlowsFromUsedInOperatingActivities'] }),
  m('capex', 'Capital expenditure', CF, ['PaymentsToAcquirePropertyPlantAndEquipment', 'PaymentsToAcquireProductiveAssets'], { ifrs: ['PurchaseOfPropertyPlantAndEquipmentClassifiedAsInvestingActivities', 'PurchaseOfPropertyPlantAndEquipment'] }),
  m('investingCashFlow', 'Investing cash flow', CF, ['NetCashProvidedByUsedInInvestingActivities'], { ifrs: ['CashFlowsFromUsedInInvestingActivities'] }),
  m('financingCashFlow', 'Financing cash flow', CF, ['NetCashProvidedByUsedInFinancingActivities'], { ifrs: ['CashFlowsFromUsedInFinancingActivities'] }),
]
const d = (key, label, kind, formula) => ({ key, label, group: 'Derived (calculated)', kind, formula })
export const DERIVED = [
  d('grossMargin', 'Gross margin', 'pct', 'gross profit ÷ revenue, where gross profit is reported or, when only the cost is reported, revenue − cost of revenue'),
  d('operatingMargin', 'Operating margin', 'pct', 'operating income ÷ revenue'),
  d('netMargin', 'Net profit margin', 'pct', 'net income ÷ revenue'),
  d('revenueGrowth', 'Revenue growth', 'pct', 'revenue ÷ prior-year revenue − 1, using the same XBRL concept'),
  d('netIncomeGrowth', 'Net income growth', 'pct', 'net income ÷ prior-year net income − 1, only when the prior year was positive'),
  d('freeCashFlow', 'Free cash flow', 'usd', 'operating cash flow − capital expenditure (calculated, not reported)'),
  d('fcfMargin', 'Free cash flow margin', 'pct', 'free cash flow ÷ revenue'),
  d('debtToEquity', 'Debt-to-equity', 'ratio', 'long-term debt (noncurrent) ÷ stockholders’ equity, only when equity is positive'),
  d('roa', 'Return on assets', 'pct', 'net income ÷ total assets at year end'),
  d('roe', 'Return on equity', 'pct', 'net income ÷ stockholders’ equity at year end, only when equity is positive'),
]
export const SCHEMA = [...METRICS.map(({ key, label, group, kind, concepts, ifrs }) => ({ key, label, group, kind, concepts, ifrs })), ...DERIVED]

// Annual facts only, from annual reports (10-K or 20-F): a full-year duration (350 to 380 days) for flows, a point in time for balances.
// The fy and fp fields describe the filing, not the fact, so periods are identified by their dates.
function annual(entries, stock, form = '10-K') {
  const out = new Map()
  for (const e of entries) {
    if (!e.form?.startsWith(form) || !Number.isFinite(e.val)) continue
    if (stock ? e.start : !(e.start && days(e.start, e.end) >= 350 && days(e.start, e.end) <= 380)) continue
    const cur = out.get(e.end)
    if (!cur || e.filed > cur.filed) out.set(e.end, e)
  }
  return out
}

const bound = (x, lo, hi) => (Number.isFinite(x) && x >= lo && x <= hi ? x : null)
const div = (a, b) => (Number.isFinite(a) && Number.isFinite(b) && b !== 0 ? a / b : null)
const growth = (a, b) => (Number.isFinite(a) && b > 0 ? a / b - 1 : null)

export function derive(v, prior = {}) {
  const gp = v.grossProfit ?? (v.revenue != null && v.costOfRevenue != null ? v.revenue - v.costOfRevenue : null)
  const fcf = v.operatingCashFlow != null && v.capex != null ? v.operatingCashFlow - Math.abs(v.capex) : null
  return {
    grossMargin: bound(div(gp, v.revenue), -1, 1),
    operatingMargin: bound(div(v.operatingIncome, v.revenue), -10, 1),
    netMargin: bound(div(v.netIncome, v.revenue), -10, 1),
    revenueGrowth: bound(growth(v.revenue, prior.revenue), -0.9, 10),
    netIncomeGrowth: bound(growth(v.netIncome, prior.netIncome), -20, 100),
    freeCashFlow: fcf,
    fcfMargin: bound(div(fcf, v.revenue), -10, 1),
    debtToEquity: v.equity > 0 ? bound(div(v.longTermDebt, v.equity), 0, 100) : null,
    roa: bound(div(v.netIncome, v.totalAssets), -5, 1),
    roe: v.equity > 0 ? bound(div(v.netIncome, v.equity), -50, 50) : null,
  }
}

// The currency the statements are presented in. Some IFRS filers (Wipro) present in Indian rupees and add a US dollar
// convenience translation of the latest year only. That translation is not a reported figure, so the presentation currency is
// the unit in which the latest annual report tags the most fiscal years of revenue (a translation covers one year).
export function presentationCurrency(cf, profile = US_GAAP) {
  const facts = cf?.facts?.[profile.taxonomy] ?? {}
  let best = null
  for (const c of METRICS.find(x => x.key === 'revenue')[profile.names]) {
    for (const [unit, rows] of Object.entries(facts[c]?.units ?? {})) {
      const full = rows.filter(e => e.form?.startsWith(profile.form) && e.start && days(e.start, e.end) >= 350 && days(e.start, e.end) <= 380)
      if (!full.length) continue
      const latest = full.reduce((a, e) => (e.filed > a ? e.filed : a), '')
      const years = new Set(full.filter(e => e.filed === latest).map(e => e.end)).size
      if (!best || years > best.years || (years === best.years && latest > best.latest)) best = { unit, years, latest }
    }
  }
  return best?.unit ?? null
}

function buildMaps(cf, profile, currency) {
  const facts = cf?.facts?.[profile.taxonomy] ?? {}
  return Object.fromEntries(METRICS.map(x => [x.key, x[profile.names].map(c => ({ c, by: annual(facts[c]?.units?.[x.perShare ? `${currency}/shares` : currency] ?? [], !!x.stock, profile.form) }))]))
}

// One fiscal year. Every metric is taken from the same year as revenue, and an item missing for that year stays missing.
function at(maps, end) {
  const metrics = {}, concepts = {}, missing = [], entry = {}
  for (const x of METRICS) {
    const hit = maps[x.key].find(s => s.by.has(end))
    if (hit) { entry[x.key] = hit.by.get(end); metrics[x.key] = entry[x.key].val; concepts[x.key] = hit.c } else { metrics[x.key] = null; missing.push(x.key) }
  }
  const prior = {}
  for (const k of ['revenue', 'netIncome']) {
    const hit = maps[k].find(s => s.c === concepts[k])
    const e = hit && [...hit.by.values()].find(e => { const n = days(e.end, end); return n >= 350 && n <= 380 })
    prior[k] = e ? e.val : null
  }
  return { fiscalYearEnd: end, filed: entry.revenue.filed, accession: entry.revenue.accn, metrics, concepts, prior, derived: derive(metrics, prior), missing, epsAccn: { epsBasic: entry.epsBasic?.accn ?? null, epsDiluted: entry.epsDiluted?.accn ?? null } }
}

// The latest fiscal year plus up to years - 1 earlier consecutive years. A gap in the revenue history ends the series.
export function extract(cf, years = 6, profile = US_GAAP) {
  const currency = profile === US_GAAP ? 'USD' : presentationCurrency(cf, profile)
  if (!currency) return null
  const maps = buildMaps(cf, profile, currency)
  const all = [...new Set(maps.revenue.flatMap(s => [...s.by.keys()]))].sort().reverse()
  if (!all.length) return null
  const ends = [all[0]]
  for (const e of all.slice(1)) {
    const n = days(e, ends.at(-1))
    if (ends.length >= years || n < 350 || n > 380) break
    ends.push(e)
  }
  const list = ends.map(e => at(maps, e))
  // Earnings per share is restated for stock splits and bonus issues only in reports filed after them, and an annual report
  // restates just the years it covers. So an older year's EPS can sit on a different share basis from the latest year's.
  // EPS is kept only for years tagged in the same filing as the latest year's EPS; the rest are withheld, not adjusted.
  for (const k of ['epsBasic', 'epsDiluted']) {
    const base = list[0].epsAccn[k]
    for (const y of list.slice(1)) if (y.metrics[k] !== null && y.epsAccn[k] !== base) { y.metrics[k] = null; (y.withheld ??= []).push(k) }
  }
  return { ...list[0], currency, standard: profile === US_GAAP ? 'US GAAP' : 'IFRS', annualForm: profile.form, history: list.map(({ fiscalYearEnd, filed, accession, metrics, derived, withheld }) => ({ fiscalYearEnd, filed, accession, metrics, derived, ...(withheld ? { withheld } : {}) })) }
}

export function validateFundamentals(list) {
  const ok = list.filter(c => c.metrics.revenue > 0 && Number.isFinite(c.metrics.netIncome)).length
  if (ok < Math.ceil(list.length * 0.8)) throw new Error(`only ${ok} of ${list.length} companies have revenue and net income`)
  for (const c of list) for (const [k, v] of Object.entries({ ...c.metrics, ...c.derived })) if (v !== null && !Number.isFinite(v)) throw new Error(`${c.ticker}: ${k} is not a number`)
  for (const c of list) if (!/^[A-Z]{3}$/.test(c.currency ?? '')) throw new Error(`${c.ticker}: no presentation currency`)
  return list
}

// Lists revenue-like concepts and their 10-K coverage, to explain why a company could not be mapped.
export function diagnose(cf, profile = US_GAAP) {
  const gaap = cf?.facts?.[profile.taxonomy] ?? {}
  return Object.entries(gaap).filter(([k]) => /revenue|sales/i.test(k)).slice(0, 12).map(([concept, v]) => {
    const rows = Object.values(v.units ?? {}).flat()
    const tenK = rows.filter(r => r.form?.startsWith(profile.form))
    const s = tenK[0]
    return { concept, rows: rows.length, tenK: tenK.length, latestEnd: tenK.map(r => r.end).sort().at(-1) ?? null, sample: s ? { start: s.start ?? null, end: s.end, form: s.form } : null }
  })
}
