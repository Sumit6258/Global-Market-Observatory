// Parsing of SEC EDGAR submissions (company profile and filing index). Pure functions, no network access.
const STATES = new Set('AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(' '))
export const FORMS = ['8-K', '8-K/A', '10-K', '10-K/A', '10-Q', '10-Q/A', '6-K', '6-K/A', '20-F', '20-F/A']
const ANNUAL = ['10-K', '20-F']

// US addresses carry a state code; foreign ones carry the country name instead (for example India, EDGAR code K7).
export function profileOf(sub, ticker, company, cik) {
  const biz = sub.addresses?.business ?? {}
  const state = biz.stateOrCountry || null
  const country = STATES.has(state) ? 'United States' : biz.isForeignLocation ? biz.country || null : null
  return { ticker, company, cik, name: sub.name, exchanges: sub.exchanges ?? [], industry: sub.sicDescription || null, sic: sub.sic || null, website: sub.website || null, fiscalYearEnd: sub.fiscalYearEnd || null, country, state, latestAnnual: latestAnnual(sub.filings?.recent) }
}

// The newest annual report (10-K or 20-F) in the filing index, whatever its date. The site compares it with the latest fiscal
// year in the XBRL company facts, so a report the SEC has not added to company facts is pointed out instead of silently skipped.
export function latestAnnual(r) {
  let best = null
  r?.form?.forEach((form, i) => { if (ANNUAL.includes(form) && r.reportDate[i] && (!best || r.reportDate[i] > best.period)) best = { form, period: r.reportDate[i], filed: r.filingDate[i], accession: r.accessionNumber[i] } })
  return best
}

// Filings of the tracked forms filed on or after `since`. Only 8-K filings carry item numbers.
export function filingsOf(sub, ticker, company, cik, since) {
  const r = sub.filings?.recent
  const out = []
  r?.form?.forEach((form, i) => {
    if (!FORMS.includes(form) || r.filingDate[i] < since) return
    const accession = r.accessionNumber[i]
    out.push({ ticker, company, cik, form, filed: r.filingDate[i], accepted: r.acceptanceDateTime[i], period: r.reportDate[i] || null, items: form.startsWith('8-K') ? (r.items[i] || '').split(',').filter(Boolean) : [], accession, url: `https://www.sec.gov/Archives/edgar/data/${cik}/${accession.replaceAll('-', '')}/${r.primaryDocument[i]}` })
  })
  return out
}
