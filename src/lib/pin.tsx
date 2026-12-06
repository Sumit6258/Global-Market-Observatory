import { useState } from 'react'
import { useWatchlist } from './watchlist'

// A toggle that pins a company to My companies. Its name never changes ("Pin Microsoft"); aria-pressed carries the state,
// and a polite status line says what happened.
export function PinButton({ ticker, name, compact = false }: { ticker: string; name: string; compact?: boolean }) {
  const { has, toggle } = useWatchlist()
  const on = has(ticker)
  const [msg, setMsg] = useState('')
  const click = () => {
    toggle(ticker)
    setMsg(on ? `${name} removed from My companies.` : `${name} added to My companies.`)
    setTimeout(() => setMsg(''), 3000)
  }
  return (
    <span className="pinwrap">
      <button type="button" className={`pin${compact ? ' pin-c' : ''}`} aria-pressed={on} onClick={click} title={on ? `Unpin ${name}` : `Pin ${name} to My companies`}>
        <span aria-hidden="true" className="star">{on ? '★' : '☆'}</span>
        {compact ? <span className="sr-only">Pin {name}</span> : <>Pin<span className="sr-only"> {name}</span></>}
      </button>
      <span className="sr-only" role="status" aria-live="polite">{msg}</span>
    </span>
  )
}
