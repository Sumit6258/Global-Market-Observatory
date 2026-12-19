import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { usePageTitle } from '../lib/page'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ENTITIES, LAYERS, LAYER_LINKS, PART_TEXT, CATEGORIES, type Entity, type Membership, type Part } from '../data/technology-ecosystem'
import { EVIDENCE_LABEL, NO_FILTERS, category, chipActive, coverage, entityById, filterEntities, lanesIn, membershipActive, multiLayer, registryStats, relationsByEvidence, relationsOf, researchPath, breakdown, type Filters, type LaneItem } from '../lib/ecosystem'
import { squarify } from '../lib/treemap'
import { useData, type CompaniesFile } from '../data'
import { uniq } from '../lib/statement'

const PART: Record<Part, string> = { core: 'Core', enabling: 'Enabling', adjacent: 'Adjacent' }
type View = 'map' | 'industry' | 'directory'
type SetF = (f: Filters) => void
const VIEWS: [View, string][] = [['map', 'Value chain'], ['industry', 'Industry exploration'], ['directory', 'Company directory']]

function useMobile() {
  const q = '(max-width: 900px)'
  const [m, set] = useState(() => matchMedia(q).matches)
  useEffect(() => { const mq = matchMedia(q); const on = () => set(mq.matches); mq.addEventListener('change', on); return () => mq.removeEventListener('change', on) }, [])
  return m
}

function FilterBar({ f, setF, onReset }: { f: Filters; setF: SetF; onReset: () => void }) {
  const cats = CATEGORIES.filter(c => f.layer === null || c.layer === f.layer)
  const sel = (label: string, value: string, on: (v: string) => void, opts: [string, string][]) => (
    <label>{label}<select value={value} onChange={e => on(e.target.value)}>{opts.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
  )
  return (
    <div className="filters" role="search" aria-label="Ecosystem filters">
      <label>Search<input type="search" value={f.q} placeholder="Company name" onChange={e => setF({ ...f, q: e.target.value })} /></label>
      {sel('Region', f.region, v => setF({ ...f, region: v as Filters['region'] }), [['Global', 'Global'], ['India', 'India'], ['United States', 'United States']])}
      {sel('Listing', f.status, v => setF({ ...f, status: v as Filters['status'] }), [['All', 'All'], ['public', 'Public companies'], ['private', 'Private organisations']])}
      {sel('Participation', f.part, v => setF({ ...f, part: v as Filters['part'] }), [['All', 'All'], ['core', 'Core'], ['enabling', 'Enabling'], ['adjacent', 'Adjacent']])}
      {sel('Layer', String(f.layer ?? ''), v => setF({ ...f, layer: v ? Number(v) : null, cat: null }), [['', 'All layers'], ...LAYERS.map(l => [String(l.n), `${l.n}. ${l.name}`] as [string, string])])}
      {sel('Sub-industry', f.cat ?? '', v => setF({ ...f, cat: v || null }), [['', 'All sub-industries'], ...cats.map(c => [c.id, c.name] as [string, string])])}
      <button onClick={onReset}>Reset</button>
    </div>
  )
}

function Legend() {
  const line = (cls: string) => <svg width="38" height="10" aria-hidden="true"><line x1="1" x2="37" y1="5" y2="5" className={`k-${cls}`} /></svg>
  return (
    <div className="eco-legend" aria-label="Legend">
      <span><span className="chip core">Core</span> operates directly in the category</span>
      <span><span className="chip enabling">Enabling</span> supplies what it depends on</span>
      <span><span className="chip adjacent">Adjacent</span> takes part without being central</span>
      <span><span className="chip ghost">Ghost</span> a further role of a company placed elsewhere in the layer</span>
      <span><span className="tagp">?</span> classification needs review</span>
      <span>{line('commercial ok')} verified commercial relationship</span>
      <span>{line('integration ok')} verified product or platform integration</span>
      <span>{line('competitive ok')} verified competitor</span>
      <span>{line('commercial un')} unverified hypothesis, not a confirmed connection</span>
      <span><span className="rail-key" aria-hidden="true" /> general dependency between layers, no company pair implied</span>
    </div>
  )
}

function Chip({ item, f, selected, select, layer }: { item: LaneItem; f: Filters; selected?: Entity; select: (id: string) => void; layer: number }) {
  const { e, m, ghost } = item
  const sel = selected?.id === e.id
  const priv = e.status === 'private'
  // The accessible name starts with exactly the text a sighted person reads on the chip.
  const shown = `${e.name}${priv ? ' PRIVATE' : ''}${m.uncertain ? ' ?' : ''}`
  return (
    <button className={`chip ${m.part}${ghost ? ' ghost' : ''}${membershipActive(e, m, f) ? '' : ' dim'}${sel ? ' sel' : ''}`} data-eid={e.id} data-layer={layer} data-ghost={ghost ? '1' : '0'} aria-pressed={sel}
      aria-label={`${shown}, ${PART[m.part]}${ghost ? ', further role' : ''}${priv ? ', private organisation' : ''}${m.uncertain ? ', classification needs review' : ''}`} onClick={() => select(e.id)}>
      {e.name}{priv && <>{' '}<span className="tagp">PRIVATE</span></>}{m.uncertain && <>{' '}<span className="tagp">?</span></>}
    </button>
  )
}

function EcoMap({ f, setF, selected, select }: { f: Filters; setF: SetF; selected?: Entity; select: (id: string) => void }) {
  const wrap = useRef<HTMLDivElement>(null)
  const [collapsed, setCollapsed] = useState<string[]>([])
  const [paths, setPaths] = useState<{ key: string; cls: string; d: string; title: string }[]>([])
  useLayoutEffect(() => {
    const el = wrap.current
    if (!el) return
    const draw = () => {
      if (!selected) { setPaths([]); return }
      const box = el.getBoundingClientRect()
      const rects = (id: string) => [...el.querySelectorAll<HTMLElement>(`[data-eid="${id}"][data-ghost="0"]`)].map(c => c.getBoundingClientRect())
      setPaths(relationsOf(selected.id).flatMap(r => {
        const other = r.from === selected.id ? r.to : r.from
        const a = rects(selected.id), b = rects(other)
        if (!a.length || !b.length) return []
        let best: [DOMRect, DOMRect] = [a[0], b[0]], bd = Infinity
        for (const x of a) for (const y of b) { const d = Math.abs(x.top - y.top) + Math.abs(x.left - y.left) * 0.1; if (d < bd) { bd = d; best = [x, y] } }
        const [x, y] = best
        const x1 = x.left + x.width / 2 - box.left, y1 = x.top + x.height / 2 - box.top, x2 = y.left + y.width / 2 - box.left, y2 = y.top + y.height / 2 - box.top
        const mid = (y1 + y2) / 2
        const d = Math.abs(y1 - y2) < 4 ? `M${x1},${y1 - 17} C${x1},${y1 - 64} ${x2},${y2 - 64} ${x2},${y2 - 17}` : `M${x1},${y1} C${x1},${mid} ${x2},${mid} ${x2},${y2}`
        return [{ key: `${r.from}-${r.to}-${r.type}`, cls: `k-${r.kind} ${r.check ? 'ok' : 'un'}`, d, title: `${entityById(r.from)?.name} ${r.type.toLowerCase()} ${entityById(r.to)?.name}. ${r.check ? 'Checked against a source.' : 'Source not yet checked.'}` }]
      }))
    }
    draw()
    const ro = new ResizeObserver(draw)
    ro.observe(el)
    return () => ro.disconnect()
  }, [selected, f, collapsed])
  return (
    <div className="eco" ref={wrap}>
      <svg className="eco-lines" aria-hidden="true">{paths.map(p => <path key={p.key} d={p.d} className={p.cls}><title>{p.title}</title></path>)}</svg>
      {LAYERS.map(l => {
        const lanes = lanesIn(l.n)
        const present = lanes.filter(x => x.items.length)
        const n = ENTITIES.filter(e => chipActive(e, l.n, f)).length
        const total = new Set(present.flatMap(x => x.items.map(i => i.e.id))).size
        const rails = LAYER_LINKS.filter(k => k.from === l.n && k.to === l.n + 1)
        const extra = LAYER_LINKS.filter(k => k.to === l.n && k.from !== l.n - 1)
        return (
          <section key={l.n} className={`band${f.layer !== null && f.layer !== l.n ? ' faded' : ''}`} aria-label={l.name}>
            <header>
              <div>
                <button className="layer-btn" aria-pressed={f.layer === l.n} onClick={() => setF({ ...f, layer: f.layer === l.n ? null : l.n, cat: null })}><span className="num">{l.n}</span>{l.name}</button>
                <div className="mute">{n} of {total} companies match</div>
              </div>
              <p className="mute">{l.summary}</p>
            </header>
            <div className="lanes">
              {present.map(({ cat, items }) => {
                const key = `${l.n}.${cat.id}`
                const holdsSel = !!selected && items.some(i => i.e.id === selected.id && !i.ghost)
                const open = !collapsed.includes(key) || holdsSel
                return (
                  <div className={`lane${selected && items.some(i => i.e.id === selected.id) ? ' has-sel' : ''}`} key={cat.id} data-cat={cat.id}>
                    <div className="lane-h">
                      <button className="lane-name" aria-pressed={f.cat === cat.id} title={cat.def} onClick={() => setF(f.cat === cat.id ? { ...f, cat: null } : { ...f, layer: l.n, cat: cat.id })}>{cat.name}<span className="count">{items.length}</span></button>
                      <button className="lane-tog" aria-expanded={open} aria-label={`${open ? 'Collapse' : 'Expand'} ${cat.name}`} onClick={() => setCollapsed(open ? [...collapsed, key] : collapsed.filter(k => k !== key))}>{open ? '−' : '+'}</button>
                    </div>
                    {open && <ul className="chips">{items.map(it => <li key={it.e.id}><Chip item={it} f={f} selected={selected} select={select} layer={l.n} /></li>)}</ul>}
                  </div>
                )
              })}
            </div>
            {lanes.some(x => !x.items.length) && <p className="mute gap">No entries yet: {lanes.filter(x => !x.items.length).map(x => x.cat.name).join(', ')}.</p>}
            {extra.map(k => <p key={k.from} className="rail">Also draws on layer {k.from}. General dependency between layers, not a company relationship: {k.text}</p>)}
            {rails.map(k => <p key={k.to} className="rail">General dependency between layers {k.from} and {k.to}, not a company relationship: {k.text}</p>)}
          </section>
        )
      })}
    </div>
  )
}

// Phones: the seven layers as one stacked figure, so the shape of the value chain is visible before any list.
// Each row counts the companies placed in that layer under the current filters, split by how central their role is.
function ValueStack({ f, onOpen }: { f: Filters; onOpen: (n: number) => void }) {
  const rows = LAYERS.map(l => {
    const seen = new Map<string, Part>()
    for (const lane of lanesIn(l.n)) for (const it of lane.items) if (!it.ghost && membershipActive(it.e, it.m, f) && !seen.has(it.e.id)) seen.set(it.e.id, it.m.part)
    const by = { core: 0, enabling: 0, adjacent: 0 } as Record<Part, number>
    for (const p of seen.values()) by[p]++
    return { l, by, n: seen.size }
  })
  const max = Math.max(1, ...rows.map(r => r.n))
  return (
    <div className="vstack" role="group" aria-label="The seven layers, from hardware to services">
      <p className="mute vs-cap">Each layer depends on the one above it. Bars count companies by role: <span className="vs-k core" aria-hidden="true" />core, <span className="vs-k enabling" aria-hidden="true" />enabling, <span className="vs-k adjacent" aria-hidden="true" />adjacent. Tap a layer to open it.</p>
      <ol>
        {rows.map(({ l, by, n }) => (
          <li key={l.n}>
            <button onClick={() => onOpen(l.n)} aria-label={`Layer ${l.n}, ${l.name}: ${n} companies, ${by.core} core, ${by.enabling} enabling, ${by.adjacent} adjacent. Open this layer.`}>
              <span className="vs-n" aria-hidden="true">{l.n}</span>
              <span className="vs-name" aria-hidden="true">{l.name}</span>
              <span className="vs-bar" aria-hidden="true">{(['core', 'enabling', 'adjacent'] as Part[]).map(p => by[p] ? <i key={p} className={p} style={{ width: `${(by[p] / max) * 100}%` }} /> : null)}</span>
              <span className="vs-c" aria-hidden="true">{n}</span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  )
}

function Accordion({ f, setF, select }: { f: Filters; setF: SetF; select: (id: string) => void }) {
  const [open, setOpen] = useState<number[]>([1])
  const openLayer = (n: number) => { if (!open.includes(n)) setOpen([...open, n]); setTimeout(() => document.getElementById(`acc-h-${n}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 50) }
  return (
    <div>
      <ValueStack f={f} onOpen={openLayer} />
      {LAYERS.map(l => {
        const isOpen = open.includes(l.n)
        const lanes = lanesIn(l.n).map(x => ({ ...x, items: x.items.filter(i => membershipActive(i.e, i.m, f)) })).filter(x => x.items.length)
        const count = ENTITIES.filter(e => chipActive(e, l.n, f)).length
        return (
          <section key={l.n} aria-label={l.name}>
            <h2 className="acc-h" id={`acc-h-${l.n}`}><button aria-expanded={isOpen} aria-controls={`acc-${l.n}`} onClick={() => setOpen(isOpen ? open.filter(x => x !== l.n) : [...open, l.n])}><span>{l.n}. {l.name}</span><span className="mute">{count}</span></button></h2>
            {isOpen && (
              <div id={`acc-${l.n}`}>
                <p className="mute">{l.summary}</p>
                <div className="subs" role="group" aria-label={`${l.name} sub-industries`}>
                  {CATEGORIES.filter(c => c.layer === l.n).map(c => <button key={c.id} aria-pressed={f.cat === c.id} onClick={() => setF(f.cat === c.id ? { ...f, layer: null, cat: null } : { ...f, layer: l.n, cat: c.id })}>{c.name}</button>)}
                </div>
                {lanes.map(({ cat, items }) => (
                  <div key={cat.id} className="m-lane">
                    <h3>{cat.name} <span className="mute">{items.length}</span></h3>
                    <ul className="erows">
                      {items.map(({ e, m, ghost }) => <li key={e.id}><button className={`erow${ghost ? ' ghost' : ''}`} onClick={() => select(e.id)}><b>{e.name}</b><span className="mute">{e.country}, {PART[m.part]}{e.status === 'private' ? ', private' : ''}{ghost ? ', further role' : ''}</span></button></li>)}
                    </ul>
                  </div>
                ))}
                {!lanes.length && <p className="mute">No entries match the current filters.</p>}
                {LAYER_LINKS.filter(k => k.from === l.n && k.to === l.n + 1).map(k => <p key={k.to} className="rail">General dependency between layers, not a company relationship: {k.text}</p>)}
              </div>
            )}
          </section>
        )
      })}
    </div>
  )
}

function Panel({ e, onClose, select, onRole, sheet }: { e: Entity; onClose: () => void; select: (id: string) => void; onRole: (m: Membership) => void; sheet: boolean }) {
  const prof = useData<CompaniesFile>('companies.json').data?.companies.find(c => c.ticker === e.ticker)
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null
    ref.current?.focus()
    const k = (ev: KeyboardEvent) => { if (ev.key === 'Escape') onClose() }
    window.addEventListener('keydown', k)
    return () => { window.removeEventListener('keydown', k); prev?.focus?.() }
  }, [e.id])
  const [first, ...rest] = e.memberships
  const roleBtn = (m: Membership) => <button key={`${m.layer}${m.cat}`} className="link" onClick={() => onRole(m)} title="Show this sub-industry in the value chain">{category(m.cat)?.name}, {PART[m.part]}, layer {m.layer}</button>
  const path = researchPath(e)
  const groups = relationsByEvidence(e.id)
  const facts: [string, React.ReactNode][] = [
    ['Primary role', roleBtn(first)],
    ['Other roles', rest.length ? <>{rest.map((m, i) => <span key={`${m.layer}${m.cat}`}>{i ? '; ' : ''}{roleBtn(m)}</span>)}</> : 'None recorded'],
    ['Listing', e.status === 'private' ? 'Private organisation. No ticker, price or valuation is shown.' : e.ticker ? `${e.ticker}${prof?.exchanges.length ? `, ${uniq(prof.exchanges).join(', ')}` : ''}, from the SEC pipeline` : 'Public company. Ticker and exchange are not verified here, so none is shown.'],
    ...(prof?.industry ? [['SEC industry', prof.industry] as [string, React.ReactNode]] : []),
    ['Description', e.desc],
  ]
  const Wrap = (sheet ? 'div' : 'aside') as unknown as React.FC<React.HTMLAttributes<HTMLElement> & { ref?: React.Ref<HTMLElement> }> // a dialog cannot be an aside
  return (
    <Wrap ref={ref} tabIndex={-1} className={sheet ? 'panel sheet' : 'panel'} role={sheet ? 'dialog' : 'region'} aria-label={`${e.name} details`}>
      <div className="panel-top"><h2>{e.name}</h2><button onClick={onClose} aria-label={`Close ${e.name} details`}>Close</button></div>
      <p><span className="tag">{e.status === 'private' ? 'PRIVATE' : 'PUBLIC'}</span> {e.country}</p>
      <dl>{facts.map(([k, v]) => <div className="fact" key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      <h3>Why it belongs</h3>
      <ul>{e.memberships.map(m => <li key={`${m.layer}${m.cat}`}><b>{category(m.cat)?.name}.</b> {PART_TEXT[m.part]} {category(m.cat)?.def}{m.uncertain ? ' Needs review: this classification is uncertain.' : ''}</li>)}</ul>
      <h3>Evidence</h3>
      {e.memberships.some(m => m.check) && <ul>{e.memberships.filter(m => m.check).map(m => <li key={m.cat}><b>Checked, {category(m.cat)?.name}:</b> {m.check?.note} <a href={m.check?.url} rel="noopener noreferrer">source</a></li>)}</ul>}
      <p>{e.memberships.every(m => m.check) ? 'Every role above is checked against a source.' : 'A role without a check above has an identified source that has not yet been checked against the statement.'}</p>
      <ul>{e.sources.map(u => <li key={u}><a href={u} rel="noopener noreferrer">{u.includes('sec.gov') ? 'Latest 10-K filing index (SEC)' : u.replace('https://', '').replace(/\/$/, '')}</a></li>)}</ul>
      <h3>Relationships</h3>
      {groups.length ? (
        <>
          <p className="note">Lines on the map use the same classes: solid for verified, dashed where the source is not yet checked, dotted for competitors. A line is never drawn between layers; those are general dependencies.</p>
          {groups.map(g => (
            <div key={g.k} className={`rel-group ${g.k}`}>
              <h4>{EVIDENCE_LABEL[g.k]}</h4>
              <ul>
                {g.items.map(r => {
                  const a = entityById(r.from), b = entityById(r.to), other = r.from === e.id ? b : a
                  return (
                    <li key={`${r.from}${r.to}${r.type}`}>
                      <b>{a?.name} {r.type.toLowerCase()} {b?.name}</b><br />
                      {r.text} {r.check ? <>Checked: {r.check.note} <a href={r.check.url} rel="noopener noreferrer">source</a></> : 'Not yet checked against its source.'}{' '}
                      {r.sources.map((u, i) => <span key={u}>{i ? ', ' : ''}<a href={u} rel="noopener noreferrer">source {i + 1}</a></span>)}{' '}
                      {other && <button className="link" onClick={() => select(other.id)}>Open {other.name}</button>}
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </>
      ) : <p className="mute">No company-level relationship is recorded. Layer-level dependencies are shown between the layers.</p>}
      <h3>Research</h3>
      <p>{path ? <Link to={path}>Open {e.name} company research</Link> : 'No company research page. It needs the company to be in the SEC data pipeline.'}</p>
      <p className="note">Last reviewed {e.lastReviewed}.</p>
      {sheet && <button onClick={onClose}>Back to the ecosystem</button>}
    </Wrap>
  )
}

function Intro({ setF }: { setF: SetF }) {
  return (
    <aside className="panel" aria-label="How to read the ecosystem">
      <h2>What makes modern AI possible?</h2>
      <ol className="plain">
        {LAYERS.map(l => (
          <li key={l.n}><button className="link" onClick={() => setF({ ...NO_FILTERS, layer: l.n })}>{l.n}. {l.name}</button>
            {LAYER_LINKS.find(k => k.from === l.n && k.to === l.n + 1) && <div className="mute">{LAYER_LINKS.find(k => k.from === l.n && k.to === l.n + 1)?.text}</div>}
          </li>
        ))}
      </ol>
      <p className="note">Select a company to see its role, evidence and relationships. A layer’s sub-industries are the groups inside it.</p>
    </aside>
  )
}

function Directory({ f, select, selected }: { f: Filters; select: (id: string) => void; selected?: Entity }) {
  const rows = filterEntities(f)
  return (
    <div className="tbl" tabIndex={0} role="region" aria-label="Company directory">
      <table>
        <caption>{rows.length} companies and organisations</caption>
        <thead><tr><th>Name</th><th>Main category</th><th>Layer</th><th>Country</th><th>Listing</th><th>Role</th></tr></thead>
        <tbody>
          {rows.map(e => { const m = e.memberships[0]; return (
            <tr key={e.id} className={selected?.id === e.id ? 'sel-row' : ''}>
              <td><button className="link" onClick={() => select(e.id)}>{e.name}</button></td>
              <td>{category(m.cat)?.name}, {PART[m.part]}</td><td>{m.layer}</td><td>{e.country}</td><td>{e.status === 'private' ? 'Private' : 'Public'}</td><td>{e.desc}</td>
            </tr>) })}
        </tbody>
      </table>
    </div>
  )
}

function CategoryDetail({ cat, select, onShowMap }: { cat: string; select: (id: string) => void; onShowMap: () => void }) {
  const c = coverage().flatMap(l => l.cats.map(x => ({ ...x, layer: l.layer }))).find(x => x.cat.id === cat)
  if (!c) return null
  return (
    <div className="cat-detail" aria-live="polite">
      <h3>{c.cat.name} <span className="mute">layer {c.layer.n}</span></h3>
      <p>{c.cat.def}</p>
      <p className="note">Registry coverage: {c.memberships} memberships, {c.entities} unique {c.entities === 1 ? 'company' : 'companies'}. This counts entries in the registry. It is not a market size, and a company with several roles appears in each of its categories.</p>
      {c.members.length ? <ul className="erows">{c.members.map(({ e, m }) => <li key={e.id}><button className="erow" onClick={() => select(e.id)}><b>{e.name}</b><span className="mute">{e.country}, {PART[m.part]}{e.status === 'private' ? ', private' : ''}{m.uncertain ? ', needs review' : ''}</span></button></li>)}</ul> : <p className="mute">No registry entries yet.</p>}
      <button onClick={onShowMap}>Show in the value chain</button>
    </div>
  )
}

function IndustryMap({ f, setF, select, onShowMap }: { f: Filters; setF: SetF; select: (id: string) => void; onShowMap: () => void }) {
  const cov = coverage()
  const max = Math.max(...cov.flatMap(l => l.cats.map(c => c.memberships)))
  const W = 1000, H = 600, HEAD = 36
  const layers = squarify(cov.map(l => ({ id: String(l.layer.n), value: l.memberships })), { x: 0, y: 0, w: W, h: H })
  const cells = layers.flatMap(r => {
    const l = cov.find(x => String(x.layer.n) === r.id)!
    return squarify(l.cats.filter(c => c.memberships > 0).map(c => ({ id: c.cat.id, value: c.memberships })), { x: r.x + 3, y: r.y + HEAD, w: r.w - 6, h: r.h - HEAD - 3 }).map(cr => ({ ...cr, layer: l.layer.n }))
  })
  const pc = (v: number, of: number) => `${(v / of) * 100}%`
  const empty = cov.flatMap(l => l.cats.filter(c => !c.memberships).map(c => c.cat.name))
  return (
    <div>
      <p className="note">Each rectangle is a sub-industry. Its area is the number of company memberships the registry holds for it (registry coverage, not market size or value), and a darker shade means more entries. A company with several roles appears in each of its sub-industries, so memberships add up to more than the {registryStats().entities} unique companies.</p>
      <div className="tm" style={{ aspectRatio: `${W} / ${H}` }}>
        {layers.map(r => { const l = cov.find(x => String(x.layer.n) === r.id)!; return (
          <div key={r.id} className="tm-layer" style={{ left: pc(r.x, W), top: pc(r.y, H), width: pc(r.w, W), height: pc(r.h, H) }}>
            <span className="tm-title">{l.layer.n}. {l.layer.name}</span>
          </div>) })}
        {cells.map(c => { const k = cov.flatMap(l => l.cats).find(x => x.cat.id === c.id)!; return (
          <button key={c.id} className={`tm-cell${f.cat === c.id ? ' on' : ''}`} style={{ left: pc(c.x, W), top: pc(c.y, H), width: pc(c.w, W), height: pc(c.h, H), ['--i' as string]: k.memberships / max }}
            aria-pressed={f.cat === c.id} aria-label={`${k.cat.name}, layer ${c.layer}, ${k.memberships} memberships, ${k.entities} unique companies`} title={`${k.cat.name}: ${k.memberships} memberships`}
            onClick={() => setF(f.cat === c.id ? { ...f, layer: null, cat: null } : { ...f, layer: c.layer, cat: c.id })}>
            <span>{k.cat.name}</span><b>{k.memberships}</b>
          </button>) })}
      </div>
      {empty.length > 0 && <p className="mute">No registry entries yet: {empty.join(', ')}.</p>}
      {f.cat && <CategoryDetail cat={f.cat} select={select} onShowMap={onShowMap} />}
      <details><summary>Show the same counts as a table</summary><Breakdown /></details>
    </div>
  )
}

function IndustryBars({ f, setF, select, onShowMap }: { f: Filters; setF: SetF; select: (id: string) => void; onShowMap: () => void }) {
  const cov = coverage()
  const max = Math.max(...cov.flatMap(l => l.cats.map(c => c.memberships)))
  return (
    <div>
      <p className="note">Bars show how many company memberships the registry holds for each sub-industry. This is registry coverage, not market size, and a company with several roles appears in each of its sub-industries.</p>
      {cov.map(l => (
        <section key={l.layer.n}>
          <h3 className="bars-h">{l.layer.n}. {l.layer.name} <span className="mute">{l.entities} companies</span></h3>
          <ul className="bars2">
            {[...l.cats].sort((a, b) => b.memberships - a.memberships).map(c => (
              <li key={c.cat.id}>
                <button className="bar-row" aria-pressed={f.cat === c.cat.id} onClick={() => setF(f.cat === c.cat.id ? { ...f, layer: null, cat: null } : { ...f, layer: l.layer.n, cat: c.cat.id })}>
                  <span className="bar-name">{c.cat.name}</span>
                  <span className="bar-track" aria-hidden="true"><i style={{ width: `${(c.memberships / max) * 100}%` }} /></span>
                  <span className="bar-n">{c.memberships || 'none'}</span>
                </button>
                {f.cat === c.cat.id && <CategoryDetail cat={c.cat.id} select={select} onShowMap={onShowMap} />}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

function Breakdown() {
  return (
    <div>
      {breakdown().map(({ layer, cats }) => (
        <div className="tbl" tabIndex={0} role="region" aria-label={`Layer ${layer.n}: ${layer.name}`} key={layer.n}>
          <table>
            <caption>{layer.n}. {layer.name}</caption>
            <thead><tr><th>Sub-industry</th><th>Core</th><th>Enabling</th><th>Adjacent</th><th>Companies</th></tr></thead>
            <tbody>{cats.map(c => <tr key={c.cat.id}><th scope="row">{c.cat.name}</th><td>{c.core}</td><td>{c.enabling}</td><td>{c.adjacent}</td><td>{c.names.length ? c.names.join(', ') : <span className="mute">No entries yet</span>}</td></tr>)}</tbody>
          </table>
        </div>
      ))}
      <h3>Companies in more than one layer</h3>
      <ul>{multiLayer().map(({ e, layers }) => <li key={e.id}>{e.name}: layers {layers.join(', ')}</li>)}</ul>
    </div>
  )
}

function Compare() {
  const names = (layer: number, test: (c: string) => boolean) => ENTITIES.filter(e => e.status === 'public' && test(e.country) && e.memberships.some(m => m.layer === layer && m.part !== 'adjacent')).map(e => e.name).join(', ') || 'None reviewed'
  return (
    <section>
      <h2>India and the United States</h2>
      <p className="lede">A structural comparison of which reviewed public companies sit in each layer, by country of headquarters.</p>
      <div className="tbl" tabIndex={0} role="region" aria-label="India and United States coverage">
        <table>
          <thead><tr><th>Layer</th><th>United States</th><th>India</th><th>Other countries</th></tr></thead>
          <tbody>{LAYERS.map(l => <tr key={l.n}><th scope="row">{l.n}. {l.name}</th><td>{names(l.n, c => c === 'United States')}</td><td>{names(l.n, c => c === 'India')}</td><td>{names(l.n, c => c !== 'India' && c !== 'United States')}</td></tr>)}</tbody>
        </table>
      </div>
      <p className="note">Method: the table lists core and enabling participants from this registry. It reflects which companies have been reviewed, not market share, revenue or capability, and “None reviewed” does not mean none exists. It is not a ranking, and it uses no market data.</p>
      <h3>Questions to research, with no claims made yet</h3>
      <ul>
        <li>Where do Indian technology-services companies fit in enterprise AI implementation?</li>
        <li>Which parts of semiconductor design, equipment and manufacturing sit in which countries?</li>
        <li>How is cloud infrastructure organised across providers, and who operates the data centres?</li>
        <li>Where is AI model development happening, and which organisations are public or private?</li>
        <li>How do engineering and outsourcing services differ from proprietary software products?</li>
      </ul>
    </section>
  )
}

export default function Ecosystem() {
  const splat = (useParams()['*'] ?? '').replace(/^\/+|\/+$/g, '')
  const nav = useNavigate()
  const loc = useLocation()
  const [sp, setSp] = useSearchParams()
  const mobile = useMobile()
  const raw = sp.get('view')
  const view: View = raw === 'industry' || raw === 'directory' ? raw : 'map'
  const [f, setF] = useState<Filters>(() => ({ ...NO_FILTERS, layer: Number(sp.get('layer')) || null, cat: sp.get('cat') }))
  const selected = entityById(splat || undefined)
  usePageTitle(selected ? `${selected.name}, technology ecosystem` : 'Technology ecosystem')
  const qLayer = sp.get('layer'), qCat = sp.get('cat')
  // Follow the address when it changes, for example the browser Back button or a link from the Technology page.
  useEffect(() => { const l = Number(qLayer) || null; setF(prev => (prev.layer === l && prev.cat === qCat ? prev : { ...prev, layer: l, cat: qCat })) }, [qLayer, qCat])
  const setView = (v: View) => setSp(p => { const n = new URLSearchParams(p); if (v === 'map') n.delete('view'); else n.set('view', v); return n }, { replace: true })
  const select = (id?: string) => nav({ pathname: id ? `/technology-ecosystem/${id}` : '/technology-ecosystem', search: loc.search })
  const reset = () => { setF(NO_FILTERS); nav({ pathname: '/technology-ecosystem', search: view === 'map' ? '' : `?view=${view}` }) }
  const onRole = (m: Membership) => { setF({ ...NO_FILTERS, layer: m.layer, cat: m.cat }); setView('map') }
  const s = registryStats()
  const shown = filterEntities(f).length
  return (
    <>
      <section className="first">
        <nav aria-label="Breadcrumb" className="crumbs"><Link to="/technology">Technology and AI</Link> / Technology ecosystem</nav>
        <h1>Technology and AI ecosystem</h1>
        <p className="lede">How chips, infrastructure, cloud, AI models, software, services and automation connect. It maps industry structure. It is not investment advice and it shows no prices.</p>
        <div className="seg" role="group" aria-label="View">
          {VIEWS.map(([v, t]) => <button key={v} aria-pressed={view === v} onClick={() => setView(v)}>{t}</button>)}
        </div>
        {mobile ? (
          // Phones: the filters fold away so the value chain is the first thing below the title.
          <details className="pickco">
            <summary>Filters ({[f.q && `“${f.q}”`, f.region !== 'Global' && f.region, f.status !== 'All' && f.status, f.part !== 'All' && PART[f.part as Part], f.layer !== null && `layer ${f.layer}`, f.cat && category(f.cat)?.name].filter(Boolean).join(', ') || 'none'})</summary>
            <FilterBar f={f} setF={setF} onReset={reset} />
          </details>
        ) : <FilterBar f={f} setF={setF} onReset={reset} />}
        <p className="note">{shown} of {s.entities} companies and organisations match. {s.checkedMemberships} of {s.memberships} role classifications and {s.checkedRelations} of {s.relations} relationships are checked against a source. The rest have an identified source that is not yet checked. <Link to="/methodology/coverage/matrix">Coverage</Link></p>
        {splat && !selected && <p>No entry has the identifier “{splat}”. <button className="link" onClick={reset}>Back to the full ecosystem</button></p>}
        {view === 'map' && !mobile && <Legend />}
      </section>
      <div className={mobile || (view === 'industry' && !selected) ? '' : 'eco-layout'}>
        <div>
          {view === 'map' && (mobile ? <Accordion f={f} setF={setF} select={select} /> : <EcoMap f={f} setF={setF} selected={selected} select={select} />)}
          {view === 'industry' && (mobile ? <IndustryBars f={f} setF={setF} select={select} onShowMap={() => setView('map')} /> : <IndustryMap f={f} setF={setF} select={select} onShowMap={() => setView('map')} />)}
          {view === 'directory' && <Directory f={f} select={select} selected={selected} />}
        </div>
        {!mobile && !(view === 'industry' && !selected) && (selected ? <Panel e={selected} onClose={() => select()} select={select} onRole={onRole} sheet={false} /> : <Intro setF={setF} />)}
      </div>
      {mobile && selected && <Panel e={selected} onClose={() => select()} select={select} onRole={onRole} sheet />}
      <Compare />
    </>
  )
}
