import './style.css'
import { createGame, heatPressure, step, shareText, seedFromUrl, dailySeed, DIFFICULTIES, DIFFICULTY_ORDER, type Difficulty, type GameState } from './engine'
import { loadBest, saveBest } from './storage'

const app = document.querySelector<HTMLDivElement>('#app')!

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')
}

const SYMBOL_COLORS = ['#ff6b4a', '#ffb347', '#ffd166', '#7ee081', '#4ecdc4', '#6c8cff']

const urlSeed = seedFromUrl(window.location.href)
const daily = dailySeed()
let state: GameState = createGame(urlSeed ?? daily)
let screen: 'title' | 'game' = 'title'
let cursor: number | null = null
let difficulty: Difficulty = 'ember'
let best = loadBest()
let savedForEnd = false
let prevStatus = 'playing'

function render() {
  if (screen === 'title') renderTitle()
  else renderGame()
}

function renderTitle() {
  const bestLine = DIFFICULTY_ORDER.map(d => `<span>${DIFFICULTIES[d].label}: <strong>${best[d] ?? 0}</strong></span>`).join('')
  app.innerHTML = `
    <main class="shell title-screen">
      <div class="title-card">
        <div class="ember-mark" aria-hidden="true"></div>
        <h1>EmberTiles</h1>
        <p class="tagline">Match tiles. Ignite embers. Fight the heat.</p>
        <div class="difficulty-picker" role="radiogroup" aria-label="Difficulty">
          ${DIFFICULTY_ORDER.map(d => `<button class="diff-btn ${d === difficulty ? 'active' : ''}" role="radio" aria-checked="${d === difficulty}" data-diff="${d}">${DIFFICULTIES[d].label}</button>`).join('')}
        </div>
        <button id="start-btn" class="btn btn-primary">Start Game</button>
        <div class="best-line">${bestLine}</div>
        <p class="seed-line">Daily seed: <code>${escapeHtml(daily)}</code></p>
        ${state.seed !== daily ? `<p class="seed-line replay-line">Replay seed: <code>${escapeHtml(state.seed)}</code></p>` : ''}
        <form id="seed-form" class="seed-form">
          <label class="sr-only" for="seed-input">Replay seed</label>
          <input id="seed-input" type="text" maxlength="64" placeholder="Enter a seed to replay" value="${escapeHtml(state.seed)}" />
          <button type="submit" class="btn">Replay</button>
        </form>
        <button id="share-title-btn" class="btn btn-ghost">Share daily</button>
      </div>
    </main>`
  app.querySelectorAll<HTMLButtonElement>('.diff-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      difficulty = btn.dataset.diff as Difficulty
      render()
    })
  })
  app.querySelector<HTMLFormElement>('#seed-form')!.addEventListener('submit', (e) => {
    e.preventDefault()
    const v = app.querySelector<HTMLInputElement>('#seed-input')!.value.trim()
    if (!v) return
    state = createGame(v, { difficulty })
    cursor = null
    savedForEnd = false
    screen = 'game'
    prevStatus = 'playing'
    history.replaceState(null, '', `?seed=${encodeURIComponent(state.seed)}`)
    render()
    focusBoard()
  })
  app.querySelector<HTMLButtonElement>('#share-title-btn')!.addEventListener('click', () => shareCurrent())
  app.querySelector<HTMLButtonElement>('#start-btn')!.addEventListener('click', () => {
    state = createGame(state.seed, { difficulty })
    cursor = null
    savedForEnd = false
    screen = 'game'
    prevStatus = 'playing'
    history.replaceState(null, '', `?seed=${encodeURIComponent(state.seed)}`)
    render()
    focusBoard()
  })
}

function renderGame() {
  const pressure = heatPressure(state)
  app.innerHTML = `
    <main class="shell game-screen">
      <header class="hud">
        <div class="hud-group">
          <div class="hud-item"><span class="hud-label">Score</span><span class="hud-value">${state.score}</span></div>
          <div class="hud-item"><span class="hud-label">Streak</span><span class="hud-value">x${state.streak}</span></div>
          <div class="hud-item"><span class="hud-label">Best streak</span><span class="hud-value">x${state.bestStreak}</span></div>
        </div>
        <div class="hud-group">
          <div class="hud-item"><span class="hud-label">Moves</span><span class="hud-value">${state.moves}</span></div>
          <div class="hud-item"><span class="hud-label">Target</span><span class="hud-value">${state.target}</span></div>
          <div class="hud-item"><span class="hud-label">Best score</span><span class="hud-value">${best[state.difficulty] ?? 0}</span></div>
        </div>
      </header>

      <div class="heat-meter-wrap" role="meter" aria-label="Heat pressure" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(pressure * 100)}">
        <div class="heat-meter-label"><span>Heat pressure</span><span>${Math.round(pressure * 100)}%</span></div>
        <div class="heat-meter"><div class="heat-meter-fill" style="width:${Math.round(pressure * 100)}%"></div></div>
      </div>

      <div class="board-wrap">
        <canvas id="board" width="${state.board.width * 64}" height="${state.board.height * 64}" tabindex="0" role="application" aria-label="Game board. Use arrow keys to move, Enter to select."></canvas>
      </div>

      <p class="status-line" role="status" aria-live="polite">${state.message}</p>
      <p class="seed-line" aria-live="polite">Seed: <code>${escapeHtml(state.seed)}</code> · ${DIFFICULTIES[state.difficulty].label}</p>

      <div class="controls">
        <button id="share-btn" class="btn">Share result</button>
        <button id="menu-btn" class="btn">Main Menu</button>
      </div>

      ${state.status === 'won' || state.status === 'lost' ? `
      <div class="end-overlay" role="dialog" aria-modal="true" aria-label="${state.status === 'won' ? 'Victory' : 'Game over'}">
        <div class="end-card">
          <div class="end-mark ${state.status === 'won' ? 'end-win' : 'end-lose'}" aria-hidden="true"></div>
          <h2>${state.status === 'won' ? 'Victory!' : 'Game Over'}</h2>
          <p class="end-sub">${state.message}</p>
          <div class="end-stats">
            <div><span>Score</span><strong>${state.score}</strong></div>
            <div><span>Moves</span><strong>${state.moves}</strong></div>
            <div><span>Best streak</span><strong>x${state.bestStreak}</strong></div>
          </div>
          <div class="end-actions">
            <button id="again-btn" class="btn btn-primary">Play Again</button>
            <button id="end-share-btn" class="btn">Share result</button>
            <button id="end-menu-btn" class="btn">Main Menu</button>
          </div>
        </div>
      </div>` : ''}
    </main>`

  if ((state.status === 'won' || state.status === 'lost') && !savedForEnd) {
    best = saveBest(state.difficulty, state.score)
    savedForEnd = true
  }

  app.querySelector<HTMLButtonElement>('#share-btn')!.addEventListener('click', () => shareCurrent())
  app.querySelector<HTMLButtonElement>('#menu-btn')!.addEventListener('click', () => {
    screen = 'title'
    best = loadBest()
    render()
  })

  app.querySelector<HTMLButtonElement>('#again-btn')?.addEventListener('click', () => {
    state = createGame(state.seed, { difficulty: state.difficulty })
    cursor = null
    savedForEnd = false
    prevStatus = 'playing'
    render()
    focusBoard()
  })
  app.querySelector<HTMLButtonElement>('#end-share-btn')?.addEventListener('click', () => shareCurrent())
  app.querySelector<HTMLButtonElement>('#end-menu-btn')?.addEventListener('click', () => {
    screen = 'title'
    best = loadBest()
    render()
  })

  if ((state.status === 'won' || state.status === 'lost') && prevStatus !== state.status) {
    app.querySelector<HTMLButtonElement>('#again-btn')?.focus()
  }
  prevStatus = state.status

  const canvas = app.querySelector<HTMLCanvasElement>('#board')!
  canvas.addEventListener('pointerdown', (e) => {
    if (state.status === 'won' || state.status === 'lost') return
    const rect = canvas.getBoundingClientRect()
    const cell = rect.width / state.board.width
    const x = Math.floor((e.clientX - rect.left) / cell)
    const y = Math.floor((e.clientY - rect.top) / (rect.height / state.board.height))
    if (x < 0 || y < 0 || x >= state.board.width || y >= state.board.height) return
    const idx = y * state.board.width + x
    cursor = idx
    state = step(state, { type: 'click', index: idx })
    render()
    focusBoard()
  })
  canvas.addEventListener('keydown', onBoardKey)
}

function focusBoard() {
  app.querySelector<HTMLCanvasElement>('#board')?.focus()
}

function onBoardKey(e: KeyboardEvent) {
  if (state.status === 'won' || state.status === 'lost') return
  const { width, height } = state.board
  const cur = cursor ?? (state.selected ?? 0)
  const cx = cur % width
  const cy = Math.floor(cur / width)
  let nx = cx, ny = cy
  if (e.key === 'ArrowLeft') nx = Math.max(0, cx - 1)
  else if (e.key === 'ArrowRight') nx = Math.min(width - 1, cx + 1)
  else if (e.key === 'ArrowUp') ny = Math.max(0, cy - 1)
  else if (e.key === 'ArrowDown') ny = Math.min(height - 1, cy + 1)
  else if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    state = step(state, { type: 'click', index: cur })
    render()
    focusBoard()
    return
  } else if (e.key === 'Escape') {
    cursor = null
    render()
    focusBoard()
    return
  } else return
  e.preventDefault()
  cursor = ny * width + nx
  render()
  focusBoard()
}

function drawBoard() {
  const canvas = app.querySelector<HTMLCanvasElement>('#board')
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const { width, tiles } = state.board
  const cell = canvas.width / width

  ctx.clearRect(0, 0, canvas.width, canvas.height)

  for (let i = 0; i < tiles.length; i++) {
    const t = tiles[i]
    const x = (i % width) * cell
    const y = Math.floor(i / width) * cell
    const pad = 3

    const base = SYMBOL_COLORS[t.symbol % SYMBOL_COLORS.length]
    ctx.fillStyle = t.ignited ? '#ff5a1f' : mixColor(base, '#ff3d00', t.heat * 0.8)
    roundRect(ctx, x + pad, y + pad, cell - pad * 2, cell - pad * 2, 10)
    ctx.fill()

    ctx.fillStyle = t.ignited ? '#fff3e0' : '#1c1310'
    ctx.font = `bold ${cell * 0.42}px system-ui, sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(String(t.symbol + 1), x + cell / 2, y + cell / 2 + 1)

    if (t.heat > 0.05) {
      ctx.strokeStyle = `rgba(255, 120, 40, ${0.35 + t.heat * 0.6})`
      ctx.lineWidth = 3
      roundRect(ctx, x + pad, y + pad, cell - pad * 2, cell - pad * 2, 10)
      ctx.stroke()
    }

    if (state.selected === i) {
      ctx.strokeStyle = '#ffe9c9'
      ctx.lineWidth = 4
      roundRect(ctx, x + 1.5, y + 1.5, cell - 3, cell - 3, 12)
      ctx.stroke()
    }

    if (cursor === i) {
      ctx.strokeStyle = '#4ecdc4'
      ctx.lineWidth = 2
      ctx.setLineDash([5, 4])
      roundRect(ctx, x + 4, y + 4, cell - 8, cell - 8, 9)
      ctx.stroke()
      ctx.setLineDash([])
    }

    if (state.lastMatch.includes(i)) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.18)'
      roundRect(ctx, x + pad, y + pad, cell - pad * 2, cell - pad * 2, 10)
      ctx.fill()
    }
  }
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function mixColor(hexA: string, hexB: string, t: number): string {
  const a = parseInt(hexA.slice(1), 16)
  const b = parseInt(hexB.slice(1), 16)
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255
  const br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255
  const r = Math.round(ar + (br - ar) * t)
  const g = Math.round(ag + (bg - ag) * t)
  const bl = Math.round(ab + (bb - ab) * t)
  return `rgb(${r},${g},${bl})`
}

async function shareCurrent() {
  const text = shareText(state)
  const url = `${location.origin}${location.pathname}?seed=${encodeURIComponent(state.seed)}`
  const payload = `${text}\n${url}`
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(payload)
      flashShare('Copied!')
      return
    }
  } catch { /* fall through */ }
  const ta = document.createElement('textarea')
  ta.value = payload
  ta.style.position = 'fixed'; ta.style.opacity = '0'
  document.body.appendChild(ta); ta.select()
  try { document.execCommand('copy'); flashShare('Copied!') } catch { flashShare('Copy failed') }
  ta.remove()
}

function flashShare(msg: string) {
  const el = app.querySelector<HTMLElement>('.seed-line')
  if (!el) return
  const orig = el.innerHTML
  el.innerHTML = `<strong>${msg}</strong>`
  setTimeout(() => { if (el.isConnected) el.innerHTML = orig }, 1500)
}

function frame() {
  if (screen === 'game') drawBoard()
  requestAnimationFrame(frame)
}

render()
requestAnimationFrame(frame)
