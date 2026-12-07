import { CATEGORIES, ENTITIES, LAYERS } from '../data/technology-ecosystem'
import type { Profile } from '../data'

export type Group = 'Companies' | 'Ecosystem' | 'Pages' | 'Layers' | 'Industries'
export const GROUPS: Group[] = ['Companies', 'Ecosystem', 'Pages', 'Layers', 'Industries']
export interface Item { id: string; group: Group; label: string; sub: string; to: string; keys: string[] }

// Case, accents and punctuation do not matter: "Nvidia", "NVIDIA" and "nvidia." are the same word.
export const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

const PAGES: [string, string, string, string[]][] = [
  ['/', 'Pulse', 'USD/INR and the latest SEC filings', ['home', 'fx', 'rupee', 'dollar']],
  ['/technology', 'Technology and AI', 'The seven layers and a fundamentals map', ['tech']],
  ['/technology-ecosystem', 'Ecosystem', 'The technology value chain map', ['value chain', 'map']],
  ['/technology-ecosystem?view=industry', 'Industry exploration', 'Treemap of registry coverage', ['treemap']],
  ['/technology-ecosystem?view=directory', 'Ecosystem company directory', 'Every company in the registry', ['registry']],
  ['/narrative', 'Narrative', 'A timeline of SEC filings', ['filings', 'timeline', '8-K', '10-K', '10-Q', '6-K', '20-F', 'edgar']],
  ['/companies', 'Companies', 'Directory of the US and Indian companies with research pages', ['directory', 'india', 'indian', 'us']],
  ['/compare', 'Compare', 'Up to four companies over six fiscal years', ['comparison', 'companies']],
  ['/watchlist', 'My companies', 'Companies you pinned, kept in this browser', ['watchlist', 'pinned', 'pins', 'favourites', 'favorites', 'starred', 'saved']],
  ['/methodology', 'Methodology', 'Data sources, freshness and known limitations', ['methods', 'data sources']],
  ['/methodology/sources/registry', 'Data sources', 'Where each figure comes from', ['frankfurter', 'sec', 'edgar']],
  ['/methodology/freshness/ledger', 'Data freshness', 'When each dataset was last refreshed', ['ledger', 'stale']],
  ['/methodology/metrics/defs', 'Metric definitions', 'How each figure is calculated', ['formula', 'margin', 'growth']],
  ['/methodology/charts/interaction', 'Charts and interaction', 'How each chart is built and what the controls do', ['chart', 'csv', 'download', 'keyboard', 'shortcuts', 'share']],
  ['/methodology/limitations/register', 'Known limitations', 'What this platform does not do', ['licence', 'coverage']],
  ['/methodology/attribution/licences', 'Attribution and licences', 'Credits for data and code', []],
]

export function buildIndex(companies?: Profile[]): Item[] {
  const items: Item[] = []
  const researched = companies?.length
    ? companies.map(c => ({ ticker: c.ticker, label: c.company, keys: [c.ticker, c.name] }))
    : ENTITIES.filter(e => e.research).map(e => ({ ticker: e.research as string, label: e.name, keys: [e.research as string] }))
  for (const c of researched) items.push({ id: `co:${c.ticker}`, group: 'Companies', label: c.label, sub: `${c.ticker}, filings and fundamentals`, to: `/company/${c.ticker}`, keys: c.keys })
  for (const e of ENTITIES) {
    const cat = CATEGORIES.find(c => c.id === e.memberships[0]?.cat)
    items.push({ id: `en:${e.id}`, group: 'Ecosystem', label: e.name, sub: `${e.status === 'private' ? 'Private' : 'Public'}, ${e.country}${cat ? `, ${cat.name}` : ''}`, to: `/technology-ecosystem/${e.id}`, keys: [e.ticker ?? '', e.id] })
  }
  for (const [to, label, sub, keys] of PAGES) items.push({ id: `pg:${to}`, group: 'Pages', label, sub, to, keys })
  for (const l of LAYERS) items.push({ id: `ly:${l.n}`, group: 'Layers', label: `Layer ${l.n}: ${l.name}`, sub: l.summary, to: `/technology-ecosystem?layer=${l.n}`, keys: [l.name] })
  for (const c of CATEGORIES) items.push({ id: `ct:${c.id}`, group: 'Industries', label: c.name, sub: `Layer ${c.layer}: ${LAYERS.find(l => l.n === c.layer)?.name ?? ''}`, to: `/technology-ecosystem?view=industry&cat=${c.id}`, keys: [c.id] })
  return items
}

// Every word typed must match something. A ticker typed exactly ranks first, then the start of a name, the start of any word, then anywhere.
export function score(item: Item, query: string): number {
  const tokens = norm(query).split(' ').filter(Boolean)
  if (!tokens.length) return 0
  const label = norm(item.label), words = label.split(' '), keys = item.keys.map(norm).filter(Boolean), sub = norm(item.sub)
  let total = 0
  for (const t of tokens) {
    const s = keys.includes(t) ? 100 : label.startsWith(t) ? 90 : words.some(w => w.startsWith(t)) ? 70 : keys.some(k => k.startsWith(t)) ? 65 : label.includes(t) ? 40 : keys.some(k => k.includes(t)) || sub.includes(t) ? 20 : 0
    if (!s) return 0
    total += s
  }
  const q = tokens.join(' ')
  return total + (label === q ? 40 : label.startsWith(q) ? 15 : 0)
}

export function search(items: Item[], query: string, perGroup = 6): Item[] {
  const scored = items.map(i => ({ i, s: score(i, query) })).filter(x => x.s > 0).sort((a, b) => b.s - a.s || a.i.label.localeCompare(b.i.label))
  return GROUPS.flatMap(g => scored.filter(x => x.i.group === g).slice(0, perGroup).map(x => x.i))
}

// With nothing typed, offer the pages and the covered companies to pick from.
export const browse = (items: Item[]): Item[] => [...items.filter(i => i.group === 'Companies'), ...items.filter(i => i.group === 'Pages').slice(0, 9)]
