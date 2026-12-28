import { lazy } from 'react'
import type { PartyUi } from '../party'
import { OldMap } from './art'
import './home.css'

export const info: PartyUi = {
  id: 'bavaria',
  order: 18,
  kind: 'build',
  players: [1, 4],
  age: [12, 'battles, sieges and creatures.'],
  short: 'Raise a village, send the Wolpertinger',
  sign: '#4d6f2c',
  name: 'Kinireich',
  desc: 'Build up a village, choose one of eight peoples from Bavaria and Austria, and send Landsknechte, Lipizzaners and a very angry Wolpertinger next door.',
  lede: 'A strategy game in real time. Gather Brotzeit, wood and salt, spin yarns in the Wirtshaus, and move from the Time of Farmers to the Time of Kings. Eight peoples, each with their own fighters, creature and miracle.',
  facts: '1 to 4 players, each on their own device. The computer plays the other villages.',
  icon: `<svg viewBox="0 0 64 64" aria-hidden="true">
    <path d="M10 60V26h8v6h6v-6h16v6h6v-6h8v34z" fill="#efe6d2" stroke="#222a38" stroke-width="4" stroke-linejoin="round"/>
    <path d="M26 60V47a6 6 0 0 1 12 0v13z" fill="#222a38"/>
    <path d="M32 26V5" stroke="#222a38" stroke-width="4" stroke-linecap="round"/>
    <path d="M32 5h18l-5 6 5 6H32z" fill="#2f7fd6" stroke="#222a38" stroke-width="3" stroke-linejoin="round"/>
    <path d="M14 38h6M44 38h6" stroke="#222a38" stroke-width="4" stroke-linecap="round"/>
  </svg>`,
  homeClass: 'bv-home',
  Backdrop: OldMap,
  Room: lazy(() => import('./BvRoom')),
}
