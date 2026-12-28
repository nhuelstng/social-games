import { lazy } from 'react'
import type { PartyUi } from '../party'
import { Wall } from './art'
import './home.css'

export const info: PartyUi = {
  id: 'kuchlchaos',
  order: 13,
  kind: 'hands',
  players: [2, 8],
  age: [6, 'time pressure and shouting.'],
  short: 'Shout before the Dackel eats the sausage',
  sign: '#2f7a6b',
  name: 'Kuchlchaos',
  desc: 'A shouting game for 2 to 8 cooks. Your orders need buttons that are on somebody else’s phone. Shout before the Dackel eats the sausage.',
  lede: 'Oktoberfest Saturday, and you all work in the same kitchen. Every phone has different knobs, and the orders on yours are mostly for somebody else. So shout: “Release the Dackel!”',
  facts: '2 to 8 players, in one room or on a call. All together, nobody against anybody.',
  icon: `<svg viewBox="0 0 64 64" aria-hidden="true">
    <path d="M8 26 H56 V50 C56 55 53 58 48 58 H16 C11 58 8 55 8 50Z M1 32 H9 V40 H1Z M55 32 H63 V40 H55Z" fill="#222a38"/>
    <path d="M5 21 L56 9 L58 16 L7 28Z" fill="#c4452d"/>
    <path d="M27 12 L36 10 L35 5 L26 7Z" fill="#222a38"/>
    <path d="M16 38 L25 42 L16 46 M48 38 L39 42 L48 46 M26 51 q6 -5 12 0" stroke="#efe6d2" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,
  homeClass: 'kc-home',
  Backdrop: Wall,
  Room: lazy(() => import('./KcRoom')),
}
