import { describe, expect, it } from 'vitest'
import { barPct, nextDir, sortRows, type Row } from './directory'

const r = (company: string, revenue: number | null, margin: number | null = null, layer = ''): Row => ({ ticker: company.slice(0, 3).toUpperCase(), company, industry: '', layer, fy: null, revenue, growth: null, margin })
const rows = [r('Bravo', 20), r('Alpha', 50), r('Delta', null), r('Charlie', 5)]

describe('directory sorting', () => {
  it('sorts numbers largest first and smallest first', () => {
    expect(sortRows(rows, 'revenue', 'desc').map(x => x.company)).toEqual(['Alpha', 'Bravo', 'Charlie', 'Delta'])
    expect(sortRows(rows, 'revenue', 'asc').map(x => x.company)).toEqual(['Charlie', 'Bravo', 'Alpha', 'Delta'])
  })
  it('keeps a company with no figure at the bottom in both directions', () => {
    expect(sortRows(rows, 'revenue', 'asc').slice(-1)[0]?.company).toBe('Delta')
    expect(sortRows(rows, 'revenue', 'desc').slice(-1)[0]?.company).toBe('Delta')
  })
  it('sorts text, and breaks ties by company name', () => {
    expect(sortRows(rows, 'company', 'desc').map(x => x.company)).toEqual(['Delta', 'Charlie', 'Bravo', 'Alpha'])
    expect(sortRows([r('Zed', 1), r('Abe', 1)], 'revenue', 'desc').map(x => x.company)).toEqual(['Abe', 'Zed'])
  })
  it('treats a negative figure as smaller than zero, not as missing', () => {
    expect(sortRows([r('A', 1, -0.2), r('B', 1, 0), r('C', 1, 0.3)], 'margin', 'desc').map(x => x.company)).toEqual(['C', 'B', 'A'])
  })
  it('does not change the input', () => { const copy = [...rows]; sortRows(rows, 'revenue', 'asc'); expect(rows).toEqual(copy) })
  it('starts numbers largest first and text A to Z, then toggles', () => {
    expect(nextDir('company', 'asc', 'revenue')).toBe('desc'); expect(nextDir('company', 'asc', 'ticker')).toBe('asc')
    expect(nextDir('revenue', 'desc', 'revenue')).toBe('asc'); expect(nextDir('revenue', 'asc', 'revenue')).toBe('desc')
  })
})
describe('bar length', () => {
  it('scales to the largest value and never exceeds the track', () => { expect(barPct(50, 100)).toBe(50); expect(barPct(-25, 100)).toBe(25); expect(barPct(300, 100)).toBe(100) })
  it('draws nothing for a gap or an empty scale', () => { expect(barPct(null, 100)).toBe(0); expect(barPct(5, 0)).toBe(0) })
})
