import { describe, it, expect } from 'vitest'
import { mulberry32, hashSeed, dailySeed, generateBoard, createGame } from './engine'

describe('mulberry32', () => {
  it('is deterministic for the same seed', () => {
    const a = mulberry32(42)
    const b = mulberry32(42)
    for (let i = 0; i < 100; i++) expect(a()).toBe(b())
  })

  it('produces values in [0, 1)', () => {
    const rand = mulberry32(1234)
    for (let i = 0; i < 1000; i++) {
      const v = rand()
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThan(1)
    }
  })

  it('differs across seeds', () => {
    const a = mulberry32(1)
    const b = mulberry32(2)
    const seqA = Array.from({ length: 10 }, () => a())
    const seqB = Array.from({ length: 10 }, () => b())
    expect(seqA).not.toEqual(seqB)
  })
})

describe('hashSeed', () => {
  it('is deterministic and returns uint32', () => {
    expect(hashSeed('2026-12-04')).toBe(hashSeed('2026-12-04'))
    const h = hashSeed('hello')
    expect(h).toBeGreaterThanOrEqual(0)
    expect(h).toBeLessThanOrEqual(0xffffffff)
    expect(Number.isInteger(h)).toBe(true)
  })

  it('differs for different strings', () => {
    expect(hashSeed('a')).not.toBe(hashSeed('b'))
  })
})

describe('dailySeed', () => {
  it('formats as YYYY-MM-DD', () => {
    expect(dailySeed(new Date(2026, 0, 5))).toBe('2026-01-05')
    expect(dailySeed(new Date(2026, 11, 31))).toBe('2026-12-31')
  })
})

describe('generateBoard', () => {
  it('is deterministic for the same seed', () => {
    const a = generateBoard('2026-12-04')
    const b = generateBoard('2026-12-04')
    expect(a).toEqual(b)
  })

  it('differs across seeds', () => {
    const a = generateBoard('2026-12-04')
    const b = generateBoard('2026-12-05')
    expect(a.tiles.map(t => t.symbol)).not.toEqual(b.tiles.map(t => t.symbol))
  })

  it('creates a board of the requested size', () => {
    const b = generateBoard('x', { width: 6, height: 5 })
    expect(b.width).toBe(6)
    expect(b.height).toBe(5)
    expect(b.tiles).toHaveLength(30)
  })

  it('places the requested number of embers at unique positions', () => {
    const b = generateBoard('x', { emberCount: 5 })
    const embers = b.tiles.filter(t => t.ignited)
    expect(embers).toHaveLength(5)
    expect(embers.every(t => t.heat === 1)).toBe(true)
  })

  it('keeps symbols within the palette', () => {
    const b = generateBoard('x', { symbolCount: 4 })
    for (const t of b.tiles) {
      expect(t.symbol).toBeGreaterThanOrEqual(0)
      expect(t.symbol).toBeLessThan(4)
    }
  })
})

describe('createGame', () => {
  it('creates a ready game with a board', () => {
    const g = createGame('2026-12-04')
    expect(g.status).toBe('ready')
    expect(g.seed).toBe('2026-12-04')
    expect(g.board.tiles.length).toBeGreaterThan(0)
  })
})
