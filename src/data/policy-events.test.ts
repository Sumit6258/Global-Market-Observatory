import { describe, expect, it } from 'vitest'
import { POLICY_EVENTS, validatePolicy } from './policy-events'

describe('central-bank decisions', () => {
  it('pass validation: official sites only, real dates, no duplicates, nothing after the check date', () => expect(validatePolicy(POLICY_EVENTS)).toEqual([]))
  it('builds FOMC statement links from the release day, as the Federal Reserve calendar lists them', () =>
    expect(POLICY_EVENTS.find(e => e.date === '2026-12-09')!.url).toBe('https://www.federalreserve.gov/newsevents/pressreleases/monetary20261209a.htm'))
  it('rejects a source that is not the central bank', () =>
    expect(validatePolicy([{ ...POLICY_EVENTS[0], url: 'https://example.com/fomc' }]).join()).toContain('central bank'))
  it('covers both countries over the year', () => expect(new Set(POLICY_EVENTS.map(e => e.country))).toEqual(new Set(['United States', 'India'])))
})
