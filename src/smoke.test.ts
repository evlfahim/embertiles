import { describe, it, expect } from 'vitest'
import { createGame, step, neighbors, hasMoves, heatPressure, shareText, dailySeed, DIFFICULTY_ORDER } from './engine'

function findPair(state: ReturnType<typeof createGame>): [number, number] | null {
  const b = state.board
  for (let i = 0; i < b.tiles.length; i++) {
    const t = b.tiles[i]
    if (t.ignited) continue
    for (const nb of neighbors(b, i)) {
      const nt = b.tiles[nb]
      if (!nt.ignited && nt.symbol === t.symbol && nb > i) return [i, nb]
    }
  }
  return null
}

describe('headless smoke: full games', () => {
  it.each(DIFFICULTY_ORDER)('plays a full game to completion (%s)', (difficulty) => {
    let state = createGame(dailySeed(), { difficulty })
    let guard = 0
    while (state.status !== 'won' && state.status !== 'lost' && guard < 500) {
      guard++
      const pair = findPair(state)
      if (!pair) break
      state = step(state, { type: 'click', index: pair[0] })
      state = step(state, { type: 'click', index: pair[1] })
    }
    expect(guard).toBeLessThan(500)
    expect(['won', 'lost']).toContain(state.status)
    expect(state.moves).toBeGreaterThan(0)
    expect(state.score).toBeGreaterThanOrEqual(0)
    expect(heatPressure(state)).toBeGreaterThanOrEqual(0)
    expect(heatPressure(state)).toBeLessThanOrEqual(1)
    expect(shareText(state)).toContain(state.seed)
  })

  it('is deterministic across identical runs', () => {
    const play = () => {
      let s = createGame('smoke-seed-42', { difficulty: 'ember' })
      let guard = 0
      while (s.status !== 'won' && s.status !== 'lost' && guard < 500) {
        guard++
        const pair = findPair(s)
        if (!pair) break
        s = step(s, { type: 'click', index: pair[0] })
        s = step(s, { type: 'click', index: pair[1] })
      }
      return s
    }
    const a = play()
    const b = play()
    expect(a.status).toBe(b.status)
    expect(a.score).toBe(b.score)
    expect(a.moves).toBe(b.moves)
  })

  it('hasMoves is consistent with findPair', () => {
    const s = createGame('smoke-seed-7', { difficulty: 'chill' })
    expect(hasMoves(s.board)).toBe(findPair(s) !== null)
  })
})
