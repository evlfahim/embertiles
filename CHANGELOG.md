# Changelog

All notable changes to this project are documented here. The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [0.1.0] - 2026-12-04

First release.

### Added
- Seeded RNG (mulberry32) and FNV-1a string hashing for deterministic boards
- Daily-seed mode: deterministic board from the date seed, shareable results
- Core engine: board model, ember ignition, heat propagation, reroute rules, pure `step()` API
- Difficulty tiers: chill / ember / inferno
- Heat pressure meter: unmatched hot tiles decay score/time
- Score, streak, and best-score tracking (localStorage, per difficulty)
- Title / game / game-over screens with play-again and main-menu buttons
- Keyboard and pointer controls, responsive layout, reduced-motion support
- DOM/Canvas UI with Vite dev server and production build
- Vitest suite: engine, storage, and headless full-game smoke tests
- Seed HTML-safety: `seedFromUrl` rejects HTML-special characters; `escapeHtml` shared for rendering
- Replay/URL seed labeled distinctly from the daily seed on the title screen
