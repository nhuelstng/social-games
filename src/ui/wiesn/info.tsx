import { lazy } from 'react'
import type { PartyUi } from '../party'
import { TentFront } from './art'
import './home.css'

export const info: PartyUi = {
  id: 'wiesn',
  order: 16,
  kind: 'hands',
  players: [1, 6],
  age: [12, 'alcohol, drunken guests and brawls.'],
  short: 'Run a beer tent together',
  sign: '#2f6fb8',
  name: 'Ozapft',
  desc: 'Run a beer tent together: carry ten Maß through the crowd, throw out the drunks, pocket the tips.',
  lede: 'You are the crew of a Wiesn tent. Pour, roast, carry and collect your tips, all at once and all together. The aisles are narrow, and not everybody in them walks straight.',
  facts: '1 to 6 players, each on their own device. Temps can help out.',
  icon: `<svg viewBox="0 0 64 64" aria-hidden="true">
    <path d="M45 22h7a6 6 0 0 1 6 6v14a6 6 0 0 1-6 6h-7" fill="none" stroke="#222a38" stroke-width="6"/>
    <path d="M12 16h35l-3 44H15z" fill="#e0912a"/>
    <path d="M12 16h35l-3 44H15z" fill="none" stroke="#222a38" stroke-width="4" stroke-linejoin="round"/>
    <path d="M23 28v22M30 28v22M37 28v22" stroke="#222a38" stroke-width="3.5" stroke-linecap="round"/>
    <path d="M9 19C5 10 14 4 20 8 24 0 36 0 39 7c7-3 14 4 10 12-3 5-9 4-11 1-4 4-9 4-12 0-4 5-14 5-17-1z" fill="#fffaf0" stroke="#222a38" stroke-width="4" stroke-linejoin="round"/>
  </svg>`,
  homeClass: 'wz-home',
  Backdrop: TentFront,
  Room: lazy(() => import('./WzRoom')),
}
