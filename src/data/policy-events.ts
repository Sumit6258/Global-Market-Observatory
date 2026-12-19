// Central-bank monetary policy decisions, from the banks' own websites. Nothing here is market data, and the site makes no claim
// about what a decision did to any company or market: each event is a dated, linked publication. Checked on CHECKED_ON.
export const POLICY_CHECKED_ON = '2026-12-15'
export interface PolicyEvent { date: string; country: 'United States' | 'India'; body: string; title: string; url: string }

const FED = 'https://www.federalreserve.gov/newsevents/pressreleases/'
const fomc = (date: string, meeting: string): PolicyEvent => ({ date, country: 'United States', body: 'Federal Reserve (FOMC)', title: `Federal Open Market Committee statement, meeting of ${meeting}`, url: `${FED}monetary${date.replace(/-/g, '')}a.htm` })
const RBI = 'https://www.rbi.org.in/Scripts/BS_PressReleaseDisplay.aspx?prid='
const mpc = (date: string, meeting: string, prid: number): PolicyEvent => ({ date, country: 'India', body: 'Reserve Bank of India (MPC)', title: `Monetary Policy Committee resolution, meeting of ${meeting}`, url: `${RBI}${prid}` })

// FOMC: statement links from federalreserve.gov/monetarypolicy/fomccalendars.htm. RBI: press releases titled
// "Monetary Policy Statement … Resolution of the Monetary Policy Committee" on rbi.org.in.
export const POLICY_EVENTS: PolicyEvent[] = [
  fomc('2025-12-10', '9 to 10 December 2025'),
  fomc('2026-01-28', '27 to 28 January 2026'),
  fomc('2026-03-18', '17 to 18 March 2026'),
  fomc('2026-04-29', '28 to 29 April 2026'),
  fomc('2026-06-17', '16 to 17 June 2026'),
  fomc('2026-07-29', '28 to 29 July 2026'),
  fomc('2026-09-16', '15 to 16 September 2026'),
  fomc('2026-10-28', '27 to 28 October 2026'),
  fomc('2026-12-09', '8 to 9 December 2026'),
  mpc('2025-12-05', '3 to 5 December 2025', 61749),
  mpc('2026-02-06', '4 to 6 February 2026', 62169),
  mpc('2026-04-08', '6 to 8 April 2026', 62514),
  mpc('2026-06-05', '3 to 5 June 2026', 62863),
  mpc('2026-08-05', '3 to 5 August 2026', 63287),
  mpc('2026-10-07', '5 to 7 October 2026', 63742),
  mpc('2026-12-04', '2 to 4 December 2026', 64116),
]

export function validatePolicy(events: PolicyEvent[]): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  for (const e of events) {
    if (!/^\d{4}-\d\d-\d\d$/.test(e.date) || Number.isNaN(Date.parse(`${e.date}T00:00:00Z`))) out.push(`bad date ${e.date}`)
    const host = (() => { try { return new URL(e.url).hostname } catch { return '' } })()
    if (!e.url.startsWith('https://') || !['www.federalreserve.gov', 'www.rbi.org.in'].includes(host)) out.push(`${e.date}: the source must be the central bank's own site`)
    if (seen.has(e.url)) out.push(`duplicate source ${e.url}`)
    seen.add(e.url)
    if (e.date > POLICY_CHECKED_ON) out.push(`${e.date} is after the check date`)
  }
  return out
}
