import { lazy } from 'react'
import type { PartyUi } from '../party'
import { Backdrop, PRETZEL_BADGE } from './art'
import './home.css'

export const info: PartyUi = {
  id: 'tatort',
  order: 28,
  kind: 'talk',
  players: [3, 8],
  age: [12, 'murder, lies and suspicion.'],
  short: 'Who, where, with what, and why?',
  sign: '#5f2f58',
  name: 'Mord am Stammtisch',
  icon: PRETZEL_BADGE,
  desc: 'A whodunit for 3 to 8. Something terrible has happened in the village, and everybody at the table knows a different piece of it. Put them together, and mind the one who lies.',
  lede: 'Something terrible has happened in the village. Everybody at the table knows a different piece of it, and everybody has something to hide. Talk to each other and find out who did it, where, with what and why.',
  facts: '3 to 8 players, in one room or on a call. A case takes 20 to 30 minutes.',
  homeClass: 'tt-home',
  Backdrop,
  Room: lazy(() => import('./TatortRoom')),
}
