import { lazy } from 'react'
import type { PartyUi } from '../party'
import { Lake, STOCK_BADGE } from './art'
import './home.css'

export const info: PartyUi = {
  id: 'eisstock',
  order: 25,
  kind: 'hands',
  players: [1, 8],
  age: 0,
  short: 'Bavarian curling on a frozen lake',
  sign: '#5d3a78',
  name: 'Eisstock',
  icon: STOCK_BADGE,
  desc: 'Bavarian curling for 1 to 8. Flick your Stock across the ice to the Daube, knock the others away, and sweep where it helps.',
  lede: 'The lake is frozen, the Glühwein is hot. Flick your Stock across the ice as near to the Daube as you can, and knock away whoever lies nearer. Those who aren’t throwing have a broom.',
  facts: '1 to 8 players, each on their own device. Two teams or everybody for themselves; the computer fills in. About 10 minutes.',
  homeClass: 'es-home',
  Backdrop: () => (
    <div className="es-home-back" aria-hidden>
      <Lake />
    </div>
  ),
  Room: lazy(() => import('./EsRoom')),
}
