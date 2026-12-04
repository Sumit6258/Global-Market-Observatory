import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useData, type CompaniesFile } from './data'
import { GROUPS, browse, buildIndex, search, type Item } from './lib/search'

export default function Palette({ onClose }: { onClose: () => void }) {
  const nav = useNavigate()
  const { data } = useData<CompaniesFile>('companies.json')
  const items = useMemo(() => buildIndex(data?.companies), [data])
  const [q, setQ] = useState('')
  const [act, setAct] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const close = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const results = useMemo(() => (q.trim() ? search(items, q) : browse(items)), [q, items])
  const n = results.length
  useEffect(() => setAct(0), [q])
  // Focus the field, stop the page behind from scrolling, and give focus back to where it was.
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null
    input.current?.focus()
    const o = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = o; prev?.focus?.() }
  }, [])
  useEffect(() => { list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }) }, [act, results])
  const go = (it?: Item) => { if (!it) return; nav(it.to); onClose() }
  const key = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setAct(a => (n ? (a + 1) % n : 0)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setAct(a => (n ? (a - 1 + n) % n : 0)) }
    else if (e.key === 'Enter') { e.preventDefault(); go(results[act]) }
    else if (e.key === 'Escape') { e.preventDefault(); onClose() }
  }
  const trap = (e: React.KeyboardEvent) => {
    if (e.key !== 'Tab') return
    const els: HTMLElement[] = [input.current, close.current].filter((x): x is HTMLInputElement | HTMLButtonElement => !!x)
    const i = els.indexOf(document.activeElement as HTMLElement)
    e.preventDefault()
    els[(i + (e.shiftKey ? -1 : 1) + els.length) % els.length]?.focus()
  }
  let idx = -1
  return (
    <div className="pal-back" onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="pal" role="dialog" aria-modal="true" aria-label="Search the site" onKeyDown={trap}>
        <div className="pal-top">
          <input ref={input} type="text" role="combobox" aria-label="Search" aria-expanded="true" aria-controls="pal-list" aria-autocomplete="list" aria-activedescendant={n ? `pal-opt-${act}` : undefined}
            autoComplete="off" spellCheck={false} placeholder="Search companies, layers, industries and pages" value={q} onChange={e => setQ(e.target.value)} onKeyDown={key} />
          <button ref={close} className="tool" onClick={onClose}>Close</button>
        </div>
        <div id="pal-list" ref={list} role="listbox" aria-label={q.trim() ? 'Results' : 'Pages and companies'}>
          {GROUPS.map(g => {
            const rows = results.filter(r => r.group === g)
            return rows.length ? (
              <div role="group" aria-labelledby={`pal-g-${g}`} key={g}>
                <div className="pal-h" id={`pal-g-${g}`} role="presentation">{g}</div>
                {rows.map(r => { idx++; const i = idx; return (
                  <div key={r.id} id={`pal-opt-${i}`} role="option" aria-selected={i === act} className={`pal-o${i === act ? ' on' : ''}`} onMouseMove={() => i !== act && setAct(i)} onMouseDown={e => e.preventDefault()} onClick={() => go(r)}>
                    <span className="pal-l">{r.label}</span><span className="pal-s">{r.sub}</span>
                  </div>
                ) })}
              </div>
            ) : null
          })}
          {!n && <p className="pal-none">No match for “{q}”. Try a company name, a ticker such as NVDA, or a layer such as cloud.</p>}
        </div>
        <p className="pal-foot"><span aria-hidden="true"><kbd>↑</kbd> <kbd>↓</kbd> move, <kbd>Enter</kbd> open, <kbd>Esc</kbd> close</span><span className="sr-only" role="status">{q.trim() ? `${n} result${n === 1 ? '' : 's'}` : ''}</span></p>
      </div>
    </div>
  )
}
