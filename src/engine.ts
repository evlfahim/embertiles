// EmberTiles core engine — framework-agnostic, no DOM deps.

/** mulberry32: small fast seeded PRNG. Returns values in [0, 1). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Hash a string seed to a uint32 (FNV-1a). */
export function hashSeed(str: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

/** Daily seed string, e.g. '2026-12-04'. Uses local date by default. */
export function dailySeed(date: Date = new Date()): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export interface Tile {
  /** Symbol index into the symbol palette. */
  symbol: number
  /** Heat 0..1. */
  heat: number
  /** Whether the tile is currently ignited (ember). */
  ignited: boolean
}

export interface Board {
  width: number
  height: number
  tiles: Tile[]
  seed: string
}

export interface BoardOptions {
  width?: number
  height?: number
  symbolCount?: number
  emberCount?: number
}

/** Deterministically generate a board from a seed string. */
export function generateBoard(seed: string, opts: BoardOptions = {}): Board {
  const width = opts.width ?? 8
  const height = opts.height ?? 8
  const symbolCount = opts.symbolCount ?? 6
  const emberCount = opts.emberCount ?? 4
  const rand = mulberry32(hashSeed(seed))

  const tiles: Tile[] = []
  for (let i = 0; i < width * height; i++) {
    tiles.push({ symbol: Math.floor(rand() * symbolCount), heat: 0, ignited: false })
  }

  // Scatter embers at unique random positions.
  const positions = new Set<number>()
  let placed = 0
  while (placed < emberCount) {
    const idx = Math.floor(rand() * tiles.length)
    if (positions.has(idx)) continue
    positions.add(idx)
    tiles[idx].ignited = true
    tiles[idx].heat = 1
    placed++
  }

  return { width, height, tiles, seed }
}

export interface GameState {
  status: 'ready'
  seed: string
  board: Board
}

export function createGame(seed: string = dailySeed()): GameState {
  return { status: 'ready', seed, board: generateBoard(seed) }
}
