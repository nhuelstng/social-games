import { lazy } from 'react'
import type { PartyUi } from '../party'
import { LOCO_BADGE, Poster } from './art'
import './home.css'

export const info: PartyUi = {
  id: 'bockerl',
  order: 27,
  kind: 'build',
  players: [1, 5],
  age: 0,
  short: 'Lay track, race for the freight',
  sign: '#1c4a8c',
  name: 'Bockerlbahn',
  icon: LOCO_BADGE,
  desc: 'A railway game for 1 to 5. Draw your line across Bavaria and the Alps with a finger, all at the same time, and race the others for salt, beer and summer guests.',
  lede: 'It is 1880, and everybody wants to be the railway king. Draw your line across the map with a finger, over the hills or through the mountain, and be quicker than the neighbours with the beer.',
  facts: '1 to 5 players, each on their own device. Everybody plans at the same time, the computer runs the empty railways. About 35 minutes.',
  homeClass: 'bk-home',
  Backdrop: () => (
    <div className="bk-home-back" aria-hidden>
      <Poster />
    </div>
  ),
  Room: lazy(() => import('./BkRoom')),
}
