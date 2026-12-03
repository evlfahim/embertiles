import './style.css'
import { createGame, heatPressure, step, type GameState } from './engine'

const app = document.querySelector<HTMLDivElement>('#app')!

const SYMBOL_COLORS = ['#ff6b4a', '#ffb347', '#ffd166', '#7ee081', '#4ecdc4', '#6c8cff']

let state: GameState = createGame()
let screen: 'title' | 'game' = 'title'

function render() {
  if (screen === 'title') renderTitle()
  else renderGame()
}

function renderTitle() {
  app.innerHTML = `
    <main class="shell title-screen">
      <div class="title-card">
        <div class="ember-mark" aria-hidden="true"></div>
        <h1>EmberTiles</h1>
        <p class="tagline">Match tiles. Ignite embers. Fight the heat.</p>
        <button id="start-btn" class="btn btn-primary">Start Game</button>
        <p class="seed-line">Daily seed: <code>${state.seed}</code></p>
      </div>
    </main>`
  app.querySelector<HTMLButtonElement>('#start-btn')!.addEventListener('click', () => {
    state = createGame(state.seed)
    screen = 'game'
    render()
  })
}

function renderGame() {
  const pressure = heatPressure(state)
  app.innerHTML = `
    <main class="shell game-screen">
      <header class="hud">
        <div class="hud-group">
          <div class="hud-item"><span class="hud-label">Score</span><span class="hud-value" id="hud-score">${state.score}</span></div>
          <div class="hud-item"><span class="hud-label">Streak</span><span class="hud-value" id="hud-streak">x${state.streak}</span></div>
          <div class="hud-item"><span class="hud-label">Best</span><span class="hud-value">x${state.bestStreak}</span></div>
        </div>
        <div class="hud-group">
          <div class="hud-item"><span class="hud-label">Moves</span><span class="hud-value">${state.moves}</span></div>
          <div class="hud-item"><span class="hud-label">Target</span><span class="hud-value">${state.target}</span></div>
        </div>
      </header>

      <div class="heat-meter-wrap" role="meter" aria-label="Heat pressure" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(pressure * 100)}">
        <div class="heat-meter-label"><span>Heat pressure</span><span>${Math.round(pressure * 100)}%</span></div>
        <div class="heat-meter"><div class="heat-meter-fill" style="width:${Math.round(pressure * 100)}%"></div></div>
      </div>

      <div class="board-wrap">
        <canvas id="board" width="${state.board.width * 64}" height="${state.board.height * 64}" aria-label="Game board"></canvas>
      </div>

      <p class="status-line" role="status">${state.message}</p>
      <p class="seed-line">Seed: <code>${state.seed}</code></p>

      <div class="controls">
        <button id="menu-btn" class="btn">Main Menu</button>
      </div>
    </main>`

  app.querySelector<HTMLButtonElement>('#menu-btn')!.addEventListener('click', () => {
    screen = 'title'
    render()
  })

  const canvas = app.querySelector<HTMLCanvasElement>('#board')!
  canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect()
    const cell = rect.width / state.board.width
    const x = Math.floor((e.clientX - rect.left) / cell)
    const y = Math.floor((e.clientY - rect.top) / cell)
    if (x < 0 || y < 0 || x >= state.board.width || y >= state.board.height) return
    state = step(state, { type: 'click', index: y * state.board.width + x })
    render()
  })

  drawBoard()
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

    // Tile background: heat tints toward hot orange.
    const base = SYMBOL_COLORS[t.symbol % SYMBOL_COLORS.length]
    ctx.fillStyle = t.ignited ? '#ff5a1f' : mixColor(base, '#ff3d00', t.heat * 0.8)
    roundRect(ctx, x + pad, y + pad, cell - pad * 2, cell - pad * 2, 10)
    ctx.fill()

    // Symbol glyph
    ctx.fillStyle = t.ignited ? '#fff3e0' : '#1c1310'
    ctx.font = `bold ${cell * 0.42}px system-ui, sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(String(t.symbol + 1), x + cell / 2, y + cell / 2 + 1)

    // Heat ring
    if (t.heat > 0.05) {
      ctx.strokeStyle = `rgba(255, 120, 40, ${0.35 + t.heat * 0.6})`
      ctx.lineWidth = 3
      roundRect(ctx, x + pad, y + pad, cell - pad * 2, cell - pad * 2, 10)
      ctx.stroke()
    }

    // Selection ring
    if (state.selected === i) {
      ctx.strokeStyle = '#ffe9c9'
      ctx.lineWidth = 4
      roundRect(ctx, x + 1.5, y + 1.5, cell - 3, cell - 3, 12)
      ctx.stroke()
    }

    // Last match flash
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

render()
