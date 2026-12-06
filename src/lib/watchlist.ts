import { useCallback, useSyncExternalStore } from 'react'

// My companies: tickers the visitor pins, kept only in this browser. No account, no server, no sync between devices.
export const WATCH_KEY = 'gmo:watchlist:v1'
export const WATCH_MAX = 30
const TICKER = /^[A-Z][A-Z0-9.-]{0,9}$/

// Upper-cased, de-duplicated, well-formed and capped. Order is the order of pinning.
export function cleanTickers(xs: unknown[], allowed?: readonly string[]): string[] {
  const out: string[] = []
  for (const x of xs) {
    if (typeof x !== 'string') continue
    const t = x.trim().toUpperCase()
    if (TICKER.test(t) && !out.includes(t) && (!allowed || allowed.includes(t))) out.push(t)
  }
  return out.slice(0, WATCH_MAX)
}

// What is stored: {"v":1,"tickers":[...]}. Anything else, including hand-edited or corrupted values, reads as an empty list.
export function parseStored(raw: string | null | undefined): string[] {
  if (!raw) return []
  try {
    const j: unknown = JSON.parse(raw)
    if (j && typeof j === 'object' && (j as { v?: unknown }).v === 1 && Array.isArray((j as { tickers?: unknown }).tickers)) return cleanTickers((j as { tickers: unknown[] }).tickers)
  } catch { /* not JSON */ }
  return []
}
export const serialize = (list: string[]) => JSON.stringify({ v: 1, tickers: list })

// A shared list travels in the address: #/watchlist?w=MSFT,NVDA.
export const parseShared = (raw: string | null | undefined, allowed?: readonly string[]) => cleanTickers((raw ?? '').split(','), allowed)
export const sharePath = (list: string[]) => (list.length ? `/watchlist?w=${list.join(',')}` : '/watchlist')

export const toggled = (list: string[], t: string) => (list.includes(t) ? list.filter(x => x !== t) : cleanTickers([...list, t]))
// Pins kept in their order, shared ones appended. Nothing already pinned is lost.
export const merged = (list: string[], incoming: string[]) => cleanTickers([...list, ...incoming])
export const sameList = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i])

export interface StorageLike { getItem(k: string): string | null; setItem(k: string, v: string): void }

// A tiny external store, so every component that shows a pin updates together, including other tabs of the same site.
export function createWatchStore(getStorage: () => StorageLike | null) {
  let cache: string[] | null = null
  let persistent = true
  const listeners = new Set<() => void>()
  const read = (): string[] => {
    if (cache) return cache
    try {
      const s = getStorage()
      if (!s) { persistent = false; cache = []; return cache }
      cache = parseStored(s.getItem(WATCH_KEY))
    } catch { persistent = false; cache = [] }
    return cache
  }
  const notify = () => listeners.forEach(l => l())
  const write = (next: string[]) => {
    const list = cleanTickers(next)
    if (cache && sameList(cache, list)) return
    cache = list
    try {
      const s = getStorage()
      if (s) { s.setItem(WATCH_KEY, serialize(list)); persistent = true } else persistent = false
    } catch { persistent = false }
    notify()
  }
  // Another tab changed the list.
  const external = (raw: string | null) => { const list = parseStored(raw); if (!cache || !sameList(cache, list)) { cache = list; notify() } }
  return {
    read, write, external,
    isPersistent: () => (read(), persistent),
    subscribe(l: () => void) { listeners.add(l); return () => { listeners.delete(l) } },
  }
}

const browserStorage = (): StorageLike | null => (typeof window === 'undefined' ? null : window.localStorage)
export const watchStore = createWatchStore(browserStorage)
if (typeof window !== 'undefined') window.addEventListener('storage', e => { if (e.key === WATCH_KEY) watchStore.external(e.newValue) })

export function useWatchlist() {
  const list = useSyncExternalStore(watchStore.subscribe, watchStore.read, watchStore.read)
  const has = useCallback((t: string) => list.includes(t), [list])
  const toggle = useCallback((t: string) => watchStore.write(toggled(watchStore.read(), t)), [])
  const remove = useCallback((t: string) => watchStore.write(watchStore.read().filter(x => x !== t)), [])
  const replace = useCallback((next: string[]) => watchStore.write(next), [])
  const add = useCallback((more: string[]) => watchStore.write(merged(watchStore.read(), more)), [])
  return { list, has, toggle, remove, replace, add, persistent: watchStore.isPersistent() }
}
