// EmberTiles core engine — framework-agnostic, no DOM deps.
export interface GameState {
  status: 'ready'
}
export function createGame(): GameState {
  return { status: 'ready' }
}
