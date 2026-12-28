import { createRoot } from 'react-dom/client'
import { log, prepare, showIn } from './lang'
import './ui/fonts.css'
import './ui/styles.css'
import { App } from './ui/App'

// The words first, so that nothing flashes up in English.
void prepare().then(() => {
  // No StrictMode: it would double-run effects and open two network sessions.
  const root = createRoot(document.getElementById('root')!)
  root.render(<App />)
  if (log) log.show = async (l) => (await showIn(l), root.render(<App />), new Promise((done) => setTimeout(done, 60)))
})
