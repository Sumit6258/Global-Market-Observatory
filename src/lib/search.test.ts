import { describe, expect, it } from 'vitest'
import type { Profile } from '../data'
import { CATEGORIES, ENTITIES, LAYERS } from '../data/technology-ecosystem'
import { GROUPS, browse, buildIndex, norm, search } from './search'

const items = buildIndex()
const first = (q: string) => search(items, q)[0]?.label

describe('search index', () => {
  it('covers every page of the registry exactly once, so nothing is unreachable', () => {
    expect(items.filter(i => i.group === 'Ecosystem')).toHaveLength(ENTITIES.length)
    expect(items.filter(i => i.group === 'Layers')).toHaveLength(LAYERS.length)
    expect(items.filter(i => i.group === 'Industries')).toHaveLength(CATEGORIES.length)
    expect(new Set(items.map(i => i.id)).size).toBe(items.length)
  })
  it('only links to routes that exist', () => {
    const ok = /^\/(technology|technology-ecosystem|narrative|companies|compare|watchlist|methodology|company\/[A-Z.]+)?([/?].*)?$|^\/$/
    for (const i of items) expect(i.to, i.id).toMatch(ok)
  })
  it('uses the SEC company list when it is available', () => {
    const p = [{ ticker: 'AAPL', company: 'Apple', name: 'Apple Inc.' }] as Profile[]
    const idx = buildIndex(p)
    expect(idx.filter(i => i.group === 'Companies').map(i => i.to)).toEqual(['/company/AAPL'])
    expect(search(idx, 'apple inc')[0].to).toBe('/company/AAPL')
  })
})

describe('matching and ranking', () => {
  it('ignores case, accents and punctuation', () => { expect(norm('  Étoile-NVIDIA, Corp. ')).toBe('etoile nvidia corp'); expect(first('NVIDIA')).toBe(first('nvidia')) })
  it('ranks an exact ticker first', () => { expect(search(items, 'nvda')[0].to).toContain('/company/NVDA') })
  it('matches the start of a name before the middle of one', () => { const r = search(items, 'micro').map(i => i.label); expect(r.some(l => l.startsWith('Micro'))).toBe(true); expect(r[0].toLowerCase().startsWith('micro')).toBe(true) })
  it('needs every word to match', () => { expect(search(items, 'cloud zzzz')).toEqual([]); expect(search(items, 'cloud').length).toBeGreaterThan(0) })
  it('finds nothing for nonsense and for an empty query', () => { expect(search(items, 'qqqqzzzz')).toEqual([]); expect(search(items, '   ')).toEqual([]) })
  it('caps each group and keeps a fixed group order', () => {
    const r = search(items, 'a', 3)
    for (const g of GROUPS) expect(r.filter(i => i.group === g).length).toBeLessThanOrEqual(3)
    const order = r.map(i => GROUPS.indexOf(i.group)); expect([...order].sort((a, b) => a - b)).toEqual(order)
  })
  it('puts the page a navigation word names first', () => { for (const [q, to] of [['ecosystem', '/technology-ecosystem'], ['compare', '/compare'], ['methodology', '/methodology'], ['narrative', '/narrative'], ['companies', '/companies']]) expect(search(items, q)[0].to, q).toBe(to) })
  it('offers companies and pages to browse when nothing is typed', () => { const b = browse(items); expect(b.some(i => i.group === 'Companies')).toBe(true); expect(b.some(i => i.label === 'Narrative')).toBe(true) })
})
