import { describe, it, expect } from 'vitest'
import { mulberry32, hashSeed, dailySeed, generateBoard, createGame, shareText, seedFromUrl, escapeHtml } from './engine'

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

// ---------------------------------------------------------------------------
// Ignition / heat / reroute / daily-seed determinism
// ---------------------------------------------------------------------------

import { step, heatPressure, hasMoves } from './engine'
import type { GameState, Board } from './engine'

function makeGame(symbols: number[], embers: number[] = [], opts: { width?: number; height?: number; heat?: number[] } = {}): GameState {
  const width = opts.width ?? symbols.length
  const height = opts.height ?? 1
  const tiles = symbols.map((s, i) => ({
    symbol: s,
    heat: embers.includes(i) ? (opts.heat?.[i] ?? 1) : (opts.heat?.[i] ?? 0),
    ignited: embers.includes(i),
  }))
  const board: Board = { width, height, tiles, seed: 'test' }
  return {
    status: 'ready', seed: 'test', difficulty: 'ember', board,
    score: 0, streak: 0, bestStreak: 0, moves: 0,
    selected: null, lastMatch: [], rngState: 1, target: 500, message: '',
  }
}

describe('ignition', () => {
  it('ignites the matched group and scores', () => {
    let g = makeGame([1, 1, 2, 2])
    g = step(g, { type: 'click', index: 0 })
    g = step(g, { type: 'click', index: 1 })
    expect(g.board.tiles[0].ignited).toBe(true)
    expect(g.board.tiles[1].ignited).toBe(true)
    expect(g.moves).toBe(1)
    expect(g.score).toBeGreaterThan(0)
    expect(g.lastMatch).toEqual([0, 1])
    expect(g.streak).toBe(1)
  })

  it('spreads heat to adjacent non-ember tiles', () => {
    let g = makeGame([1, 1, 2, 2])
    g = step(g, { type: 'click', index: 0 })
    g = step(g, { type: 'click', index: 1 })
    // tile 2 adjacent to group gets 0.4 spread, then decays 0.06
    expect(g.board.tiles[2].heat).toBeCloseTo(0.34, 5)
  })

  it('does not ignite embers as matchable tiles', () => {
    let g = makeGame([1, 1, 2], [2])
    g = step(g, { type: 'click', index: 2 })
    expect(g.selected).toBe(2)
    expect(g.moves).toBe(0)
  })
})

describe('heat decay', () => {
  it('decays non-ember heat each step', () => {
    let g = makeGame([1, 1, 2, 2], [], { heat: [0, 0, 0.5, 0] })
    g = step(g, { type: 'click', index: 0 })
    g = step(g, { type: 'click', index: 1 })
    // tile 3 is not adjacent to the match; tile 2 is adjacent (0.4+0.5-0.06)
    expect(g.board.tiles[3].heat).toBeCloseTo(0, 5)
    expect(g.board.tiles[2].heat).toBeCloseTo(0.5 + 0.4 - 0.06, 5)
  })

  it('extinguishes embers whose heat reaches zero', () => {
    let g = makeGame([1, 1, 2], [2], { heat: [0, 0, 0.1] })
    g = step(g, { type: 'click', index: 0 })
    g = step(g, { type: 'click', index: 1 })
    expect(g.board.tiles[2].ignited).toBe(false)
    expect(g.board.tiles[2].heat).toBe(0)
  })
})

describe('reroute (embers block heat flow)', () => {
  it('heat does not pass through an ember', () => {
    // group [0,1], ember at 2, tile 3 beyond the ember
    let g = makeGame([1, 1, 2, 1], [2])
    g = step(g, { type: 'click', index: 0 })
    g = step(g, { type: 'click', index: 1 })
    expect(g.board.tiles[2].ignited).toBe(true)
    expect(g.board.tiles[3].heat).toBe(0)
  })

  it('embers are excluded from connected-group matching', () => {
    // ember at 1 splits the two 1-symbols
    let g = makeGame([1, 1, 1], [1])
    g = step(g, { type: 'click', index: 0 })
    g = step(g, { type: 'click', index: 2 })
    // not adjacent (ember between) → re-select, no match
    expect(g.moves).toBe(0)
    expect(g.selected).toBe(2)
  })
})

describe('daily-seed determinism', () => {
  it('createGame is identical for the same seed', () => {
    const a = createGame('2026-12-04')
    const b = createGame('2026-12-04')
    expect(a).toEqual(b)
  })

  it('identical seeds produce identical games after the same moves', () => {
    let a = createGame('2026-12-04')
    let b = createGame('2026-12-04')
    const moves = [0, 1, 2, 3, 4, 5]
    for (const idx of moves) {
      a = step(a, { type: 'click', index: idx })
      b = step(b, { type: 'click', index: idx })
    }
    expect(a).toEqual(b)
  })

  it('different seeds produce different boards', () => {
    const a = createGame('2026-12-04')
    const b = createGame('2026-12-05')
    expect(a.board.tiles.map(t => t.symbol)).not.toEqual(b.board.tiles.map(t => t.symbol))
  })
})

describe('heatPressure / hasMoves', () => {
  it('heatPressure is the mean heat', () => {
    const g = makeGame([1, 2], [], { heat: [0.4, 0.8] })
    expect(heatPressure(g)).toBeCloseTo(0.6, 5)
  })

  it('hasMoves detects adjacent matching tiles', () => {
    expect(hasMoves(makeGame([1, 1, 2, 3]).board)).toBe(true)
    expect(hasMoves(makeGame([1, 2, 3, 4]).board)).toBe(false)
  })
})

// Difficulty tiers
import { DIFFICULTIES, DIFFICULTY_ORDER, isDifficulty } from './engine'

describe('difficulty tiers', () => {
  it('defines three tiers in order', () => {
    expect(DIFFICULTY_ORDER).toEqual(['chill', 'ember', 'inferno'])
    for (const d of DIFFICULTY_ORDER) expect(DIFFICULTIES[d].label).toBeTruthy()
  })

  it('targets increase with difficulty', () => {
    expect(DIFFICULTIES.chill.target).toBeLessThan(DIFFICULTIES.ember.target)
    expect(DIFFICULTIES.ember.target).toBeLessThan(DIFFICULTIES.inferno.target)
  })

  it('createGame applies tier defaults', () => {
    const g = createGame('2026-12-04', { difficulty: 'inferno' })
    expect(g.difficulty).toBe('inferno')
    expect(g.target).toBe(DIFFICULTIES.inferno.target)
    expect(g.board.tiles.filter(t => t.ignited).length).toBe(DIFFICULTIES.inferno.emberCount)
  })

  it('isDifficulty guards values', () => {
    expect(isDifficulty('chill')).toBe(true)
    expect(isDifficulty('nope')).toBe(false)
  })
})

describe('daily-seed mode', () => {
  it('shareText includes seed, difficulty, outcome, score', () => {
    const s = createGame('2026-12-04', { difficulty: 'ember' })
    const t = shareText(s)
    expect(t).toContain('2026-12-04')
    expect(t).toContain('Ember')
    expect(t).toContain('PLAYING')
  })
  it('seedFromUrl parses ?seed= and rejects junk', () => {
    expect(seedFromUrl('http://x/?seed=2026-12-04')).toBe('2026-12-04')
    expect(seedFromUrl('http://x/?seed=')).toBeNull()
    expect(seedFromUrl('http://x/')).toBeNull()
    expect(seedFromUrl('not a url')).toBeNull()
    expect(seedFromUrl('http://x/?seed=<img src=x>')).toBeNull()
    expect(seedFromUrl('http://x/?seed=a%22b')).toBeNull()
    expect(seedFromUrl('http://x/?seed=ok-seed_123')).toBe('ok-seed_123')
  })
  it('createGame with URL-derived seed matches daily seed', () => {
    const s = seedFromUrl('http://x/?seed=2026-12-04')!
    expect(createGame(s).board.seed).toBe('2026-12-04')
  })
})

describe('seed HTML-safety', () => {
  it('escapeHtml escapes all HTML-special characters', () => {
    expect(escapeHtml('<img src="x">')).toBe('&lt;img src=&quot;x&quot;&gt;')
    expect(escapeHtml("a&b'c")).toBe('a&amp;b&#39;c')
    expect(escapeHtml('plain-seed_123')).toBe('plain-seed_123')
  })
  it('seedFromUrl rejects seeds with HTML-special characters', () => {
    expect(seedFromUrl('http://x/?seed=<script>')).toBeNull()
    expect(seedFromUrl('http://x/?seed=a%3Cb')).toBeNull()
    expect(seedFromUrl('http://x/?seed=a%26b')).toBeNull()
    expect(seedFromUrl('http://x/?seed=a%27b')).toBeNull()
    expect(seedFromUrl('http://x/?seed=a%22b')).toBeNull()
    expect(seedFromUrl('http://x/?seed=safe-seed_123')).toBe('safe-seed_123')
  })
  it('rendered seed output is safe when escaped', () => {
    const seed = '2026-12-04'
    const html = `<code>${escapeHtml(seed)}</code>`
    expect(html).toBe('<code>2026-12-04</code>')
    expect(html).not.toContain('<script')
  })
})
