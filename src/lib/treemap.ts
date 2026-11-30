export interface Rect { x: number; y: number; w: number; h: number }
export interface Item { id: string; value: number }

// Squarified treemap. Areas are exactly proportional to value. Items with no value are left out.
export function squarify<T extends Item>(items: T[], box: Rect): (T & Rect)[] {
  const list = items.filter(i => i.value > 0).sort((a, b) => b.value - a.value)
  const total = list.reduce((s, i) => s + i.value, 0)
  if (!total || box.w <= 0 || box.h <= 0) return []
  const scale = (box.w * box.h) / total
  const out: (T & Rect)[] = []
  let { x, y, w, h } = box
  const worst = (r: T[], side: number) => {
    const areas = r.map(i => i.value * scale)
    const s = areas.reduce((a, b) => a + b, 0)
    return Math.max((side * side * Math.max(...areas)) / (s * s), (s * s) / (side * side * Math.min(...areas)))
  }
  const place = (r: T[]) => {
    const areas = r.map(i => i.value * scale)
    const s = areas.reduce((a, b) => a + b, 0)
    if (w >= h) {
      const rw = s / h; let cy = y
      r.forEach((it, k) => { const ih = areas[k] / rw; out.push({ ...it, x, y: cy, w: rw, h: ih }); cy += ih })
      x += rw; w -= rw
    } else {
      const rh = s / w; let cx = x
      r.forEach((it, k) => { const iw = areas[k] / rh; out.push({ ...it, x: cx, y, w: iw, h: rh }); cx += iw })
      y += rh; h -= rh
    }
  }
  let row: T[] = []
  for (const it of list) {
    const side = Math.min(w, h)
    if (row.length && worst([...row, it], side) > worst(row, side)) { place(row); row = [] }
    row.push(it)
  }
  if (row.length) place(row)
  return out
}
