import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'

// One value kept in the address after the #, so a view can be bookmarked, shared and restored on reload.
// The default is never written, which keeps addresses short. Updates replace the history entry, so Back still leaves the page.
export function useQueryParam(key: string, def = ''): [string, (v: string) => void] {
  const [sp, setSp] = useSearchParams()
  const v = sp.get(key) ?? def
  const set = useCallback((n: string) => setSp(prev => {
    const p = new URLSearchParams(prev)
    if (n === def || n === '') p.delete(key); else p.set(key, n)
    return p
  }, { replace: true }), [key, def, setSp])
  return [v, set]
}

// A list in one parameter, for example c=MSFT,NVDA. Unknown items are dropped and the list is capped.
export const parseList = (raw: string | null | undefined, allowed?: string[], max = 99) => {
  const out: string[] = []
  for (const x of (raw ?? '').split(',').map(s => s.trim()).filter(Boolean)) if ((!allowed || allowed.includes(x)) && !out.includes(x)) out.push(x)
  return out.slice(0, max)
}

// Several parameters changed in one step. Separate setters called in the same moment would overwrite each other,
// because each one starts from the address as it was before either took effect. A null or empty value removes the parameter.
export function useSetParams() {
  const [, setSp] = useSearchParams()
  return useCallback((updates: Record<string, string | null>) => setSp(prev => {
    const p = new URLSearchParams(prev)
    for (const [k, v] of Object.entries(updates)) { if (v === null || v === '') p.delete(k); else p.set(k, v) }
    return p
  }, { replace: true }), [setSp])
}

// A text field kept in the address. What is typed is held locally, so no keystroke is lost while the address catches up,
// and the address follows once typing pauses. A change from outside (Back, a shared link, Clear) updates the field.
export function useTextParam(key: string, delay = 250): [string, (v: string) => void] {
  const [committed, setCommitted] = useQueryParam(key)
  const [text, setText] = useState(committed)
  const last = useRef(committed)
  useEffect(() => { if (committed !== last.current) { last.current = committed; setText(committed) } }, [committed])
  useEffect(() => {
    if (text === last.current) return
    const id = setTimeout(() => { last.current = text; setCommitted(text) }, delay)
    return () => clearTimeout(id)
  }, [text, delay, setCommitted])
  return [text, setText]
}
