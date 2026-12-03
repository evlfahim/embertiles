# EmberTiles

A browser tile-matching game where embers ignite paths and force rerouting — heat pressure and daily seeds that generic runners and memory matchers lack.

![EmberTiles desktop](docs/screenshots/desktop.png)
![EmberTiles mobile](docs/screenshots/mobile.png)

Match adjacent identical tiles to score. Matches ignite embers that spread heat to neighboring tiles; hot unmatched tiles decay your score/time, forcing rerouting of moves. Every day a deterministic board is generated from the date seed — shareable and replayable.

## Why EmberTiles

| | EmberTiles | ChrisChicas/Tile-Matcher-Game | rafgarciaa/Tetris | frustra/tetrus | vsasvipul0605/Tetris-Game |
|---|---|---|---|---|---|
| Memory/matching core | ✅ | ✅ | — | — | — |
| Heat pressure / decay | ✅ | ❌ | ❌ | ❌ | ❌ |
| Ember ignition & rerouting | ✅ | ❌ | ❌ | ❌ | ❌ |
| Daily seed mode | ✅ | ❌ | ❌ | ❌ | ❌ |
| Difficulty tiers | ✅ | ❌ | ❌ | ❌ | ❌ |
| Score/streak/best tracking | ✅ | ❌ | ❌ | ❌ | ❌ |

## Features

- **Ember-ignited paths** — matching tiles ignite a trail that spreads heat to adjacent tiles
- **Heat pressure meter** — unmatched hot tiles decay score/time, forcing rerouting of moves
- **Daily seed mode** — deterministic board from the date seed, shareable results
- **Reroute mechanic** — ignited embers block or redirect subsequent matches
- **Title / game / game-over screens** — play-again and main-menu buttons
- **Score, streak, best-score tracking** — persisted in `localStorage`
- **Difficulty tiers** — chill / ember / inferno
- **Keyboard and pointer controls** — responsive layout

## Install and run

Requires Node.js (v20+).

```bash
npm install
npm run dev      # start the dev server (Vite)
```

Open the printed local URL (default http://localhost:5173).

Production build:

```bash
npm run build    # type-check + bundle into dist/
npm run preview  # serve the production build locally
```

## Tests

```bash
npm test         # run the full Vitest suite once (engine, storage, smoke tests)
npm run test:watch
```

The suite covers seeded RNG/daily-seed determinism, ember ignition and heat propagation, reroute rules, difficulty tiers, localStorage best scores, and headless full-game smoke tests for all three tiers.

## Becoming a plugin

The core game logic lives in `src/engine.ts` — a framework-agnostic TypeScript module with no DOM dependencies. It exposes a pure API:

- `createGame(seed?, opts?)` → `GameState` (seed defaults to today's daily seed; `opts` supports `difficulty`, `width`, `height`, `symbolCount`, `emberCount`, `target`)
- `step(state, action)` → new `GameState` (pure; `action` is `{ type: 'click', index }`)
- `generateBoard(seed, opts?)`, `neighbors(board, index)`, `hasMoves(board)`
- `heatPressure(state)`, `shareText(state)`, `seedFromUrl(url)`, `escapeHtml(s)`
- `dailySeed(date?)`, `mulberry32(seed)`, `hashSeed(str)`
- `DIFFICULTIES`, `DIFFICULTY_ORDER`, `isDifficulty(v)`

To embed it as a plugin/extension or in another app:

1. Import the engine (e.g. `import { createGame, step } from './engine'`).
2. Keep `GameState` immutable — every `step()` returns a fresh state; render from the returned state.
3. Map host input (DOM clicks, keyboard, touch) to `{ type: 'click', index }` actions and call `step()`.
4. Persist best scores yourself or reuse `src/storage.ts` (`loadBest`/`saveBest`, injectable storage).
5. For a browser plugin, bundle `engine.ts` with your bundler or expose it as an ES module; no DOM APIs are used, so it runs in workers, Node, or SSR.

Example:

```ts
import { createGame, step, dailySeed } from './engine'

let state = createGame(dailySeed(), { difficulty: 'ember' })
state = step(state, { type: 'click', index: 12 })
state = step(state, { type: 'click', index: 13 })
console.log(state.score, state.status)
```

## Controls

- Click/tap a tile, then an adjacent matching tile to match.
- Keyboard: arrow keys move the cursor, Enter/Space selects, Escape deselects.
- Embers are blocked tiles — they cannot be matched and redirect heat.

## Difficulty tiers

- **Chill** — gentle heat, larger target
- **Ember** — balanced (default)
- **Inferno** — aggressive heat spread and decay

Best scores are stored per difficulty in `localStorage`.

## Project layout

- `src/engine.ts` — pure game engine (no DOM)
- `src/storage.ts` — localStorage best-score helpers
- `src/main.ts` — DOM/Canvas UI wiring
- `src/style.css` — responsive styles
- `src/*.test.ts` — Vitest suites
