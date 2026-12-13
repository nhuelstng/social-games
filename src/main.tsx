import { createRoot } from 'react-dom/client'
import './ui/styles.css'
import { App } from './ui/App'

// No StrictMode: it would double-run effects and open two network sessions.
createRoot(document.getElementById('root')!).render(<App />)
