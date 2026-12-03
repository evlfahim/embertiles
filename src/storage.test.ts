import { describe, it, expect } from 'vitest'
import { loadBest, saveBest } from './storage'

function fakeStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial))
  return {
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    setItem: (k: string, v: string) => { map.set(k, v) },
    _map: map,
  }
}

describe('storage', () => {
  it('returns empty object when nothing stored', () => {
    expect(loadBest(fakeStorage())).toEqual({})
  })

  it('saves and loads best score per difficulty', () => {
    const s = fakeStorage()
    saveBest('ember', 120, s)
    saveBest('inferno', 300, s)
    expect(loadBest(s)).toEqual({ ember: 120, inferno: 300 })
  })

  it('keeps the higher score', () => {
    const s = fakeStorage()
    saveBest('chill', 100, s)
    saveBest('chill', 50, s)
    saveBest('chill', 200, s)
    expect(loadBest(s).chill).toBe(200)
  })

  it('ignores corrupt data', () => {
    const s = fakeStorage({ 'embertiles.best.v1': 'not json' })
    expect(loadBest(s)).toEqual({})
  })

  it('handles null storage gracefully', () => {
    expect(loadBest(null)).toEqual({})
    expect(saveBest('ember', 10, null)).toEqual({ ember: 10 })
  })
})
