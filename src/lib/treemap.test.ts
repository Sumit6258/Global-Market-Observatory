import { describe, expect, it } from 'vitest'
import { squarify } from './treemap'

const box = { x: 10, y: 20, w: 400, h: 300 }
const items = [{ id: 'a', value: 6 }, { id: 'b', value: 6 }, { id: 'c', value: 4 }, { id: 'd', value: 3 }, { id: 'e', value: 2 }, { id: 'f', value: 1 }]
const area = (r: { w: number; h: number }) => r.w * r.h

describe('treemap layout', () => {
  const out = squarify(items, box)
  it('fills the box exactly', () => expect(out.reduce((s, r) => s + area(r), 0)).toBeCloseTo(box.w * box.h, 4))
  it('keeps every rectangle inside the box', () => {
    for (const r of out) { expect(r.x).toBeGreaterThanOrEqual(box.x - 1e-6); expect(r.y).toBeGreaterThanOrEqual(box.y - 1e-6); expect(r.x + r.w).toBeLessThanOrEqual(box.x + box.w + 1e-6); expect(r.y + r.h).toBeLessThanOrEqual(box.y + box.h + 1e-6) }
  })
  it('makes areas proportional to the values', () => {
    const total = items.reduce((s, i) => s + i.value, 0)
    for (const r of out) expect(area(r) / (box.w * box.h)).toBeCloseTo(r.value / total, 6)
  })
  it('does not overlap rectangles', () => {
    for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) {
      const a = out[i], b = out[j]
      const overlap = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 1e-6 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 1e-6
      expect(overlap).toBe(false)
    }
  })
  it('omits empty items and survives empty input or a degenerate box', () => {
    expect(squarify([{ id: 'x', value: 0 }, { id: 'y', value: 5 }], box).map(r => r.id)).toEqual(['y'])
    expect(squarify([], box)).toEqual([])
    expect(squarify(items, { x: 0, y: 0, w: 0, h: 10 })).toEqual([])
  })
  it('keeps the original item fields', () => expect(squarify([{ id: 'a', value: 1, extra: 'kept' }], box)[0].extra).toBe('kept'))
})
