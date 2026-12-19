// Parsing of Frankfurter v2 time series for several quote currencies. Pure functions, no network access.
// The US dollar is the base, so each value is units of the quote currency per US dollar.
export const FX_QUOTES = ['EUR', 'GBP', 'JPY', 'CNY', 'INR', 'CAD']
const ISO_DAY = /^\d{4}-\d\d-\d\d$/

// Accepts the array form ([{ date, quote, rate }]) and the object form ({ rates: { date: { EUR: 0.9 } } }).
// A row that does not say which currency it is for is never guessed: the whole response is rejected.
export function parseFxRows(j, quotes = FX_QUOTES) {
  const out = new Map(quotes.map(q => [q, []]))
  if (Array.isArray(j)) {
    for (const x of j) {
      const q = String(x?.quote ?? '').toUpperCase()
      if (!q) throw new Error('a rate row has no quote currency')
      if (out.has(q) && ISO_DAY.test(x.date) && Number.isFinite(x.rate)) out.get(q).push([x.date, x.rate])
    }
  } else if (j && typeof j.rates === 'object') {
    for (const [d, row] of Object.entries(j.rates)) for (const q of quotes) if (ISO_DAY.test(d) && Number.isFinite(row?.[q])) out.get(q).push([d, row[q]])
  } else throw new Error(`unexpected response: ${JSON.stringify(j).slice(0, 160)}`)
  for (const [q, pts] of out) {
    if (!pts.length) throw new Error(`no rates for ${q}`)
    pts.sort((a, b) => a[0].localeCompare(b[0]))
  }
  return out
}
