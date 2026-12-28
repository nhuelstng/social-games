import { lazy } from 'react'
import type { PartyUi } from '../party'
import { Backcloth, FARM_BADGE } from './art'
import './home.css'

export const info: PartyUi = {
  id: 'gmoa',
  order: 23,
  kind: 'build',
  players: [1, 6],
  age: 0,
  short: 'Farms, weather and village politics',
  sign: '#3b6a3a',
  name: 'Gmoa',
  icon: FARM_BADGE,
  desc: 'A board game for 1 to 6: tear off a calendar page, harvest, haggle over hops and salt, and vote on a new law every winter. And mind the robber Kneißl.',
  lede: 'A village through the years. The calendar decides which fields bear, and you decide which page comes off. Build farms, barns, taverns and chapels, haggle with the neighbours, and talk the council into the right law each winter. No two villages are the same.',
  facts: '1 to 6 players, each on their own device. The computer takes the empty farms. About 40 minutes.',
  homeClass: 'gm-home',
  Backdrop: () => (
    <div className="gm-home-back" aria-hidden>
      <Backcloth />
    </div>
  ),
  Room: lazy(() => import('./GmRoom')),
}
