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
  short: 'Settle, haggle, mind the robber',
  sign: '#3b6a3a',
  name: 'Gmoa',
  icon: FARM_BADGE,
  desc: 'A board game for 1 to 6: farms, roads and market towns, a lot of haggling over hops and salt, and the robber Kneißl.',
  lede: 'You have two small farms, and big plans. Harvest wood, barley, hops, cheese and salt, haggle with your neighbours for what you lack, and build. The first with ten points runs the village, and the robber Kneißl is always at somebody’s door.',
  facts: '1 to 6 players, each on their own device. The computer takes the empty farms. About 45 minutes.',
  homeClass: 'gm-home',
  Backdrop: () => (
    <div className="gm-home-back" aria-hidden>
      <Backcloth />
    </div>
  ),
  Room: lazy(() => import('./GmRoom')),
}
