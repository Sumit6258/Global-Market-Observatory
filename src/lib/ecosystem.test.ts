import { describe, expect, it } from 'vitest'
import { CATEGORIES, ENTITIES, LAYERS, RELATIONS } from '../data/technology-ecosystem'
import { EVIDENCE_LABEL, NO_FILTERS, evidenceClass, breakdown, chipActive, chipsIn, coverage, lanesIn, relationsByEvidence, entityById, filterEntities, multiLayer, registryStats, relationsOf, researchPath, validate } from './ecosystem'

const ids = (f: Parameters<typeof filterEntities>[0]) => filterEntities(f).map(e => e.id)
const copy = () => ({ entities: structuredClone(ENTITIES), categories: structuredClone(CATEGORIES), relations: structuredClone(RELATIONS) })

describe('registry integrity', () => {
  it('has no validation problems', () => expect(validate()).toEqual([]))
  it('covers seven layers and fifty-seven sub-industries', () => { expect(LAYERS).toHaveLength(7); expect(CATEGORIES).toHaveLength(57) })
  it('keeps one canonical entity for a company that spans layers', () => {
    expect(ENTITIES.filter(e => e.id === 'alphabet')).toHaveLength(1)
    expect(new Set(entityById('alphabet')!.memberships.map(m => m.layer)).size).toBeGreaterThanOrEqual(4)
    expect(multiLayer().map(x => x.e.id)).toContain('nvidia')
  })
  it('never gives a private organisation a ticker or research page', () => {
    for (const e of ENTITIES.filter(x => x.status === 'private')) { expect(e.ticker).toBeUndefined(); expect(researchPath(e)).toBeNull() }
    expect(ENTITIES.filter(e => e.status === 'private').map(e => e.id).sort()).toEqual(['anthropic', 'openai'])
  })
  it('counts a classification as checked only when a source page and note are recorded', () => {
    const s = registryStats()
    expect(s.checkedMemberships).toBe(ENTITIES.flatMap(e => e.memberships).filter(m => m.check).length)
    expect(s.checkedMemberships).toBeGreaterThan(0)
    expect(s.checkedMemberships).toBeLessThan(s.memberships)
    expect(s.checkedRelations).toBe(RELATIONS.filter(r => r.check).length)
  })
  it('no longer flags a membership as uncertain once it is checked', () => {
    for (const e of ENTITIES) for (const m of e.memberships) if (m.check) expect(m.uncertain).toBeUndefined()
    expect(entityById('intel')!.memberships.find(m => m.cat === 'accel')!.part).toBe('core')
  })
})

describe('validation catches problems', () => {
  it('duplicate ids', () => { const r = copy(); r.entities.push(structuredClone(r.entities[0])); expect(validate(r).join()).toContain('duplicate entity id nvidia') })
  it('invalid layer assignment', () => { const r = copy(); r.entities[0].memberships[0].layer = 9; expect(validate(r).join()).toContain('unknown layer 9') })
  it('category in the wrong layer', () => { const r = copy(); r.entities[0].memberships[0].layer = 2; expect(validate(r).join()).toContain('is not in layer 2') })
  it('unknown category', () => { const r = copy(); r.entities[0].memberships[0].cat = 'nope'; expect(validate(r).join()).toContain('unknown category nope') })
  it('missing or non-https evidence URLs', () => {
    const r = copy(); r.entities[0].sources = []; r.entities[1].sources = ['http://example.com']
    expect(validate(r).filter(p => p.includes('needs https source URLs'))).toHaveLength(2)
  })
  it('ticker on a private organisation', () => { const r = copy(); r.entities.find(e => e.id === 'openai')!.ticker = 'OPAI'; expect(validate(r).join()).toContain('private but has a ticker') })
  it('invalid relationship reference, self link and duplicate', () => {
    const r = copy(); r.relations.push({ ...r.relations[0], to: 'ghost' }, { ...r.relations[1], to: r.relations[1].from }, { ...r.relations[2] })
    const p = validate(r).join()
    expect(p).toContain('unknown entity'); expect(p).toContain('points to itself'); expect(p).toContain('duplicate relation')
  })
  it('a check needs an https URL listed in sources, a note and a date', () => {
    const r = copy(); const m = r.entities.find(e => e.id === 'intel')!.memberships.find(x => x.cat === 'accel' && x.check)!
    m.check!.note = ' '; expect(validate(r).join()).toContain('the check on accel needs')
    const q = copy(); const rel = q.relations.find(x => x.check)!; rel.check!.url = 'http://example.com'; expect(validate(q).join()).toContain('the check needs an https URL')
  })
  it('a competitor pair listed in both directions counts as a duplicate', () => {
    const r = copy(); const c = r.relations.find(x => x.kind === 'competitive')!; r.relations.push({ ...c, from: c.to, to: c.from })
    expect(validate(r).join()).toContain('duplicate relation')
  })
})

describe('filters', () => {
  it('shows everything without filters, and reset restores it', () => {
    expect(filterEntities(NO_FILTERS)).toHaveLength(ENTITIES.length)
    expect(ids({ ...NO_FILTERS, region: 'India' })).toHaveLength(registryStats().india)
    expect(filterEntities(NO_FILTERS)).toHaveLength(ENTITIES.length)
  })
  it('filters by region and listing', () => {
    expect(filterEntities({ ...NO_FILTERS, region: 'India' }).every(e => e.country === 'India')).toBe(true)
    expect(ids({ ...NO_FILTERS, status: 'private' }).sort()).toEqual(['anthropic', 'openai'])
    expect(ids({ ...NO_FILTERS, region: 'India', status: 'private' })).toEqual([])
  })
  it('filters by layer and sub-industry', () => {
    const foundry = ids({ ...NO_FILTERS, layer: 1, cat: 'foundry' })
    expect(foundry).toEqual(expect.arrayContaining(['tsmc', 'samsung', 'intel'])); expect(foundry).not.toContain('nvidia')
  })
  it('filters by participation', () => {
    for (const e of filterEntities({ ...NO_FILTERS, part: 'enabling' })) expect(e.memberships.some(m => m.part === 'enabling')).toBe(true)
  })
  it('combines filters and searches by name', () => {
    expect(ids({ ...NO_FILTERS, q: 'tata' })).toEqual(['tataelxsi'])
    expect(filterEntities({ ...NO_FILTERS, region: 'United States', status: 'public', layer: 3 }).some(e => e.country === 'India')).toBe(false)
  })
  it('shows one chip per company per layer and dims it only when no membership in that layer matches', () => {
    const nvidia = entityById('nvidia')!
    const f = { ...NO_FILTERS, layer: 1, cat: 'gpu' }
    expect(chipActive(nvidia, 1, f)).toBe(true)
    expect(chipActive(nvidia, 2, f)).toBe(false)
    expect(chipActive(entityById('intel')!, 1, f)).toBe(false)
    expect(chipsIn(1).filter(c => c.e.id === 'nvidia')).toHaveLength(1)
    expect(chipsIn(1).find(c => c.e.id === 'tsmc')!.ms).toHaveLength(2)
  })
})

describe('selection, relationships and navigation', () => {
  it('selects by identifier and reports a missing entity', () => { expect(entityById('nvidia')?.name).toBe('NVIDIA'); expect(entityById('nope')).toBeUndefined(); expect(entityById(undefined)).toBeUndefined() })
  it('finds relationships in both directions', () => {
    const names = relationsOf('nvidia').map(r => (r.from === 'nvidia' ? r.to : r.from))
    expect(names).toEqual(expect.arrayContaining(['tsmc', 'amd', 'microsoft']))
  })
  it('links to company research only when a page exists', () => { expect(researchPath(entityById('nvidia')!)).toBe('/company/NVDA'); expect(researchPath(entityById('tsmc')!)).toBeNull(); expect(researchPath(entityById('tcs')!)).toBeNull() })
  it('reports sub-industries that have no entries', () => {
    const gaps = breakdown().flatMap(l => l.cats).filter(c => !c.names.length).map(c => c.cat.id)
    expect(gaps).toEqual(expect.arrayContaining(['parts', 'train', 'rsw']))
  })
})

describe('lanes, coverage and evidence classes', () => {
  it('places each company once per layer and everything else as a ghost', () => {
    for (const l of LAYERS) {
      const items = lanesIn(l.n).flatMap(x => x.items)
      const primary = items.filter(i => !i.ghost).map(i => i.e.id)
      expect(new Set(primary).size).toBe(primary.length)
      expect(new Set(items.map(i => i.e.id)).size).toBe(primary.length)
      expect(items.length).toBe(ENTITIES.flatMap(e => e.memberships).filter(m => m.layer === l.n).length)
    }
  })
  it('counts every membership once and every company once per layer', () => {
    const cov = coverage()
    expect(cov.reduce((n, l) => n + l.memberships, 0)).toBe(registryStats().memberships)
    expect(cov.flatMap(l => l.cats).reduce((n, c) => n + c.memberships, 0)).toBe(registryStats().memberships)
    const layer1 = cov[0]
    expect(layer1.entities).toBe(new Set(ENTITIES.filter(e => e.memberships.some(m => m.layer === 1)).map(e => e.id)).size)
    expect(layer1.entities).toBeLessThan(layer1.memberships)
  })
  it('keeps a multi-role company as one unique company', () => {
    const gpu = coverage()[0].cats.find(c => c.cat.id === 'gpu')!
    expect(gpu.entities).toBe(gpu.memberships)
    expect(gpu.members.map(x => x.e.id).sort()).toEqual(['amd', 'nvidia'])
  })
  it('groups relationships by evidence, with checked ones as facts', () => {
    const groups = Object.fromEntries(relationsByEvidence('nvidia').map(g => [g.k, g.items.map(r => (r.from === 'nvidia' ? r.to : r.from)).sort()]))
    expect(groups.verified).toEqual(['micron', 'tsmc'])
    expect(groups.integration).toEqual(['alphabet', 'amazon', 'microsoft'])
    expect(groups.competitive).toEqual(['amd'])
    expect(groups.unverified).toBeUndefined()
    expect(EVIDENCE_LABEL.verified).toContain('Verified')
  })
  it('treats any relationship without a check as an unverified hypothesis, whatever its kind', () => {
    for (const kind of ['commercial', 'integration', 'competitive'] as const) expect(evidenceClass({ from: 'a', to: 'b', kind, type: 'x', text: 'x', sources: ['https://example.com/'] })).toBe('unverified')
    const amat = relationsByEvidence('amat').find(g => g.k === 'unverified')
    expect(amat?.items.map(r => r.to)).toEqual(['tsmc'])
    expect(EVIDENCE_LABEL.unverified).toMatch(/Unverified hypotheses/)
  })
  it('records every check as document and section, then the explanation, with a review date no later than today', () => {
    const checks = [...ENTITIES.flatMap(e => e.memberships.flatMap(m => (m.check ? [m.check] : []))), ...RELATIONS.flatMap(r => (r.check ? [r.check] : []))]
    const today = new Date().toISOString().slice(0, 10)
    for (const c of checks) {
      expect(c.note, c.note).toMatch(/^[^:]{6,}: \S/)
      expect(c.date <= today, `${c.date} is in the future`).toBe(true)
    }
  })
  it('keeps the counts honest: every role and relationship is counted, checked or not', () => {
    const st = registryStats()
    expect(st.memberships).toBe(ENTITIES.reduce((n, e) => n + e.memberships.length, 0))
    expect(st.checkedRelations).toBe(RELATIONS.filter(r => r.check).length)
    expect(RELATIONS.length).toBe(21)
  })
})
