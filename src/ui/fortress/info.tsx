import { lazy } from 'react'
import type { PartyUi } from '../party'
import { Crag } from './art'
import '../bavaria/home.css'
import './home.css'

export const info: PartyUi = {
  id: 'fortress',
  order: 19,
  kind: 'build',
  players: [1, 4],
  age: [12, 'battles and sieges.'],
  short: 'Wall yourself in, keep the beer flowing',
  sign: '#59616c',
  name: 'Bavaria Fortress',
  desc: 'Build a castle stone by stone, keep its people fed, merry and lightly taxed, and hold the walls when the robber knights come with ladders, rams and a Lindwurm.',
  lede: 'A castle game in real time. Hops become beer, wheat becomes bread, stone becomes walls. Happy people come and work, unhappy ones pack their bags. And then somebody knocks with a battering ram.',
  facts: '1 to 4 players, each on their own device: all in one castle against waves of robber knights, or a castle each. The computer plays whoever is missing.',
  icon: `<svg viewBox="0 0 64 64" aria-hidden="true">
    <path d="M5 60V22h7v6h6v-6h7v12h14V22h7v6h6v-6h7v38z" fill="#d8d5c8" stroke="#222a38" stroke-width="4" stroke-linejoin="round"/>
    <path d="M23 60V48a9 9 0 0 1 18 0v12z" fill="#222a38"/>
    <path d="M28 43v16M32 40v19M36 43v16" stroke="#d8d5c8" stroke-width="1.800"/>
    <path d="M32 34V6" stroke="#222a38" stroke-width="4" stroke-linecap="round"/>
    <path d="M32 6h17l-5 6 5 6H32z" fill="#8c2340" stroke="#222a38" stroke-width="3" stroke-linejoin="round"/>
    <path d="M15 37v7M49 37v7" stroke="#222a38" stroke-width="4" stroke-linecap="round"/>
  </svg>`,
  homeClass: 'bv-home ft-home',
  Backdrop: Crag,
  Room: lazy(() => import('./FtRoom')),
}
