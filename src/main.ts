import './style.css'

const app = document.querySelector<HTMLDivElement>('#app')
if (app) {
  app.innerHTML = `
    <main class="shell">
      <h1>EmberTiles</h1>
      <p>Tile-matching with ember ignition and heat pressure.</p>
    </main>
  `
}
