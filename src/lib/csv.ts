export type Cell = string | number | null | undefined

// RFC 4180: quote a field that holds a comma, a quote or a line break, and double any quote inside it.
const field = (c: Cell) => {
  if (c === null || c === undefined) return ''
  const s = String(c)
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}
export const toCsv = (rows: Cell[][]) => rows.map(r => r.map(field).join(',')).join('\r\n') + '\r\n'

export function downloadText(filename: string, text: string, type = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob(['\ufeff', text], { type }))
  const a = document.createElement('a')
  a.href = url; a.download = filename
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
