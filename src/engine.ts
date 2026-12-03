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

// ---------------------------------------------------------------------------
// Core engine
// ---------------------------------------------------------------------------

// -------------------------------------------------------------------------------
// Difficulty tiers
// -------------------------------------------------------------------------------

export type Difficulty = 'chill' | 'ember' | 'inferno'

export interface DifficultyConfig {
  label: string
  target: number
  emberCount: number
  heatSpread: number
  heatDecay: number
  emberDecay: number
}

export const DIFFICULTIES: Record<Difficulty, DifficultyConfig> = {
  chill:   { label: 'Chill',   target: 350, emberCount: 3, heatSpread: 0.35, heatDecay: 0.05, emberDecay: 0.10 },
  ember:   { label: 'Ember',   target: 500, emberCount: 4, heatSpread: 0.40, heatDecay: 0.06, emberDecay: 0.12 },
  inferno: { label: 'Inferno', target: 700, emberCount: 6, heatSpread: 0.45, heatDecay: 0.08, emberDecay: 0.15 },
}

export const DIFFICULTY_ORDER: Difficulty[] = ['chill', 'ember', 'inferno']

export function isDifficulty(v: unknown): v is Difficulty {
  return v === 'chill' || v === 'ember' || v === 'inferno'
}

export type GameStatus = 'ready' | 'playing' | 'won' | 'lost'

export interface GameState {
  status: GameStatus
  seed: string
  difficulty: Difficulty
  board: Board
  score: number
  streak: number
  bestStreak: number
  moves: number
  /** Index of the currently selected tile, or null. */
  selected: number | null
  /** Indices of the last matched tiles (for rendering). */
  lastMatch: number[]
  /** Deterministic RNG state (uint32) for refills/new tiles. */
  rngState: number
  /** Score target for victory. */
  target: number
  /** Human-readable status line. */
  message: string
}

export interface GameOptions {
  width?: number
  height?: number
  symbolCount?: number
  emberCount?: number
  target?: number
  difficulty?: Difficulty
}

export type Action = { type: 'click'; index: number }

const HOT_THRESHOLD = 0.5

function rngStateAfter(state: GameState): number {
  return (state.rngState + 0x6d2b79f5) >>> 0
}

export function neighbors(board: Board, index: number): number[] {
  const { width, height } = board
  const x = index % width
  const y = Math.floor(index / width)
  const out: number[] = []
  if (x > 0) out.push(index - 1)
  if (x < width - 1) out.push(index + 1)
  if (y > 0) out.push(index - width)
  if (y < height - 1) out.push(index + width)
  return out
}

function connectedGroup(board: Board, start: number): number[] {
  const tile = board.tiles[start]
  if (!tile || tile.ignited) return []
  const symbol = tile.symbol
  const seen = new Set<number>([start])
  const stack = [start]
  while (stack.length) {
    const cur = stack.pop()!
    for (const nb of neighbors(board, cur)) {
      if (seen.has(nb)) continue
      const t = board.tiles[nb]
      if (t.ignited || t.symbol !== symbol) continue
      seen.add(nb)
      stack.push(nb)
    }
  }
  return [...seen]
}

export function hasMoves(board: Board): boolean {
  for (let i = 0; i < board.tiles.length; i++) {
    const t = board.tiles[i]
    if (t.ignited) continue
    for (const nb of neighbors(board, i)) {
      const nt = board.tiles[nb]
      if (!nt.ignited && nt.symbol === t.symbol) return true
    }
  }
  return false
}

export function createGame(seed: string = dailySeed(), opts: GameOptions = {}): GameState {
  const difficulty = opts.difficulty ?? 'ember'
  const cfg = DIFFICULTIES[difficulty]
  const board = generateBoard(seed, { ...opts, emberCount: opts.emberCount ?? cfg.emberCount })
  return {
    status: 'ready',
    seed,
    difficulty,
    board,
    score: 0,
    streak: 0,
    bestStreak: 0,
    moves: 0,
    selected: null,
    lastMatch: [],
    rngState: hashSeed(seed) ^ 0x9e3779b9,
    target: opts.target ?? cfg.target,
    message: 'Select a tile to begin.',
  }
}

function cloneState(state: GameState): GameState {
  return {
    ...state,
    board: {
      ...state.board,
      tiles: state.board.tiles.map(t => ({ ...t })),
    },
    lastMatch: [...state.lastMatch],
  }
}

/** Pure step: returns a new GameState. */
export function step(state: GameState, action: Action): GameState {
  if (state.status === 'won' || state.status === 'lost') return state
  if (action.type !== 'click') return state
  const idx = action.index
  if (idx < 0 || idx >= state.board.tiles.length) return state

  const next = cloneState(state)
  const tile = next.board.tiles[idx]

  if (next.status === 'ready') next.status = 'playing'

  // Clicking the same tile deselects it.
  if (next.selected === idx) {
    next.selected = null
    next.message = 'Select a tile to begin.'
    return next
  }

  // Clicking an ember just selects it (embers cannot match).
  if (tile.ignited) {
    next.selected = idx
    next.message = 'Ember — blocked.'
    return next
  }

  // If nothing selected, select this tile.
  if (next.selected === null) {
    next.selected = idx
    next.message = 'Select an adjacent matching tile.'
    return next
  }

  const sel = next.selected
  const selTile = next.board.tiles[sel]

  // Not adjacent or not same symbol: re-select.
  const adjacent = neighbors(next.board, sel).includes(idx)
  if (!adjacent || selTile.ignited || selTile.symbol !== tile.symbol) {
    next.selected = idx
    next.message = 'Select an adjacent matching tile.'
    return next
  }

  // Match the connected group containing the selected tile.
  const group = connectedGroup(next.board, sel)
  if (group.length < 2) {
    next.selected = idx
    next.message = 'No match.'
    return next
  }

  // Ignite matched tiles.
  for (const i of group) {
    next.board.tiles[i].ignited = true
    next.board.tiles[i].heat = 1
  }

  // Spread heat to adjacent non-ember tiles (blocked by embers — reroute).
  const cfg = DIFFICULTIES[next.difficulty]
  for (const i of group) {
    for (const nb of neighbors(next.board, i)) {
      const t = next.board.tiles[nb]
      if (t.ignited) continue // embers block heat flow
      t.heat = Math.min(1, t.heat + cfg.heatSpread)
    }
  }

  // Scoring: size * 10 * streak multiplier.
  next.streak += 1
  next.bestStreak = Math.max(next.bestStreak, next.streak)
  const mult = 1 + (next.streak - 1) * 0.5
  next.score += Math.round(group.length * 10 * mult)
  next.moves += 1
  next.lastMatch = group
  next.selected = null

  // Decay heat; embers cool faster and extinguish.
  for (let i = 0; i < next.board.tiles.length; i++) {
    const t = next.board.tiles[i]
    if (t.ignited) {
      t.heat -= cfg.emberDecay
      if (t.heat <= 0) {
        t.heat = 0
        t.ignited = false
      }
    } else {
      t.heat = Math.max(0, t.heat - cfg.heatDecay)
    }
  }

  // Heat pressure: hot unmatched tiles drain score.
  const hot = next.board.tiles.filter(t => !t.ignited && t.heat >= HOT_THRESHOLD).length
  next.score = Math.max(0, next.score - hot)

  // Advance RNG for future refills.
  next.rngState = rngStateAfter(next)

  // Status checks.
  if (next.score >= next.target) {
    next.status = 'won'
    next.message = `Victory! Score ${next.score}.`
  } else if (!hasMoves(next.board)) {
    next.status = 'lost'
    next.message = `No moves left. Score ${next.score}.`
  } else {
    next.message = `Matched ${group.length}! Streak x${next.streak}.`
  }

  return next
}

/** Heat pressure meter 0..1 (mean heat across all tiles). */
export function heatPressure(state: GameState): number {
  const tiles = state.board.tiles
  if (!tiles.length) return 0
  return tiles.reduce((s, t) => s + t.heat, 0) / tiles.length
}


/** Build a shareable result line for a finished (or in-progress) game. */
export function shareText(state: GameState): string {
  const outcome = state.status === 'won' ? 'WON' : state.status === 'lost' ? 'LOST' : 'PLAYING'
  return `EmberTiles ${state.seed} · ${DIFFICULTIES[state.difficulty].label} · ${outcome} · Score ${state.score} · Streak x${state.bestStreak} · ${state.moves} moves`
}


/** Escape HTML-special characters for safe innerHTML/attribute rendering. */
export function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')
}

/** Extract a seed from a URL query string (?seed=...). Returns null if absent/invalid. */
export function seedFromUrl(url: string): string | null {
  try {
    const u = new URL(url, 'http://localhost')
    const s = u.searchParams.get('seed')
    if (!s) return null
    const trimmed = s.trim()
    if (!trimmed || trimmed.length > 64) return null
    // Reject seeds with HTML-special characters (defense in depth; UI also escapes).
    if (/[<>&"']/.test(trimmed)) return null
    return trimmed
  } catch {
    return null
  }
}
