# EmberTiles

> EmberTiles is a browser tile-matching game where embers ignite paths and force rerouting, adding heat pressure and daily seeds that generic runners and memory matchers lack.

Task: EmberTiles: browser tile-matching where embers ignite paths and force rerouting; better than generic runners by adding heat pressure and daily seeds #game #web _(idea from Jarvis)_

## Why it is better than what exists
- ChrisChicas/Tile-Matcher-Game (memory-only, no pressure/rerouting)
- rafgarciaa/Tetris (no daily seed or heat mechanic)
- frustra/tetrus (no single-player heat pressure)
- vsasvipul0605/Tetris-Game (minimal features)

## Features
- Ember-ignited paths: matching tiles ignite a trail that spreads heat to adjacent tiles
- Heat pressure meter: unmatched hot tiles decay score/time, forcing rerouting of moves
- Daily seed mode: deterministic board from date seed, shareable results
- Reroute mechanic: ignited embers block or redirect subsequent matches
- Title/game/game-over screens with play-again and main-menu
- Score, streak, and best-score tracking (localStorage)
- Difficulty tiers (chill/ember/inferno)
- Keyboard and pointer controls, responsive layout

## Stack
Plain web: TypeScript core engine (no DOM deps) + vanilla HTML/CSS/Canvas UI, Vite for dev, Vitest for tests, no paid services

## Becoming a plugin
Core logic in a framework-agnostic TS module (engine.ts: board, embers, heat, seed) with a pure API (createGame(seed), step(action), state); wrap as a browser plugin/extension or embed via a small adapter that maps DOM events to engine calls

## Steps
- [x] 1. Scaffold project with Vite + TypeScript + Vitest; add npm test and npm run dev scripts
- [x] 2. Implement seeded RNG (mulberry32) and daily-seed board generator with unit tests
- [x] 3. Implement core engine: board model, ember ignition, heat propagation, reroute rules, pure step() API
- [x] 4. Write engine unit tests covering ignition, heat decay, reroute, and daily-seed determinism
- [x] 5. Build DOM/Canvas UI: title screen, game board, heat meter, score/streak HUD
- [x] 6. Wire input (click/tap/keyboard) to engine and render state each frame
- [x] 7. Add game-over/victory screens with play-again and main-menu buttons
- [x] 8. Add difficulty tiers and localStorage best scores
- [x] 9. Add daily-seed mode: derive seed from date, show seed, allow share/replay
- [x] 10. Run full test suite and fix failures; add a headless smoke test of a full game
- [x] 11. Polish responsive layout and accessibility (focus states, reduced motion)
- [x] 12. Write README: how to run locally, how to test, and how to wrap the engine as a plugin
- [x] 13. Escape or sanitize the seed (safe charset or HTML-escape) before any innerHTML/attribute rendering in main.ts
- [x] 14. Label the replay/URL seed distinctly from the daily seed in the title screen
- [x] 15. Add a test asserting seedFromUrl/rendered output escapes or rejects HTML-special characters
- [ ] 16. Re-run the full suite and build after the fix to confirm no regressions
