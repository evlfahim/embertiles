// localStorage helpers for best scores (DOM-free; injectable storage).
import type { Difficulty } from './engine'

export type BestScores = Partial<Record<Difficulty, number>>

const KEY = 'embertiles.best.v1'

export function loadBest(storage: Pick<Storage, 'getItem'> | null = defaultStorage()): BestScores {
  if (!storage) return {}
  try {
    const raw = storage.getItem(KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return {}
    const out: BestScores = {}
    for (const k of ['chill', 'ember', 'inferno'] as Difficulty[]) {
      const v = (parsed as Record<string, unknown>)[k]
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0) out[k] = Math.floor(v)
    }
    return out
  } catch {
    return {}
  }
}

export function saveBest(difficulty: Difficulty, score: number, storage: Pick<Storage, 'getItem' | 'setItem'> | null = defaultStorage()): BestScores {
  const best = loadBest(storage)
  const prev = best[difficulty] ?? 0
  if (score > prev) {
    best[difficulty] = Math.floor(score)
    try { storage?.setItem(KEY, JSON.stringify(best)) } catch { /* ignore */ }
  }
  return best
}

function defaultStorage(): Storage | null {
  try { return typeof localStorage !== 'undefined' ? localStorage : null } catch { return null }
}
