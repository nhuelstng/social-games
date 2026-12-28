import { lazy } from 'react'
import type { PartyUi } from '../party'
import { Kitchen, PAN_BADGE } from './art'
import './home.css'

export const info: PartyUi = {
  id: 'schmarrn',
  order: 12,
  kind: 'talk',
  players: [3, 10],
  age: [6, 'the others can write anything, and you read it.'],
  short: 'Everybody lies, one answer is true',
  sign: '#c4572a',
  name: 'Schmarrn',
  icon: PAN_BADGE,
  desc: 'A bluffing game for 3 to 10. The answer sounds made up, so everybody makes one up. Who finds the true one in the pan?',
  lede: 'A bluffing game for 3 to 10 players. A strange question comes up, everybody cooks up a lie, and the truth goes into the same pan. Find it, and get the others to swallow yours.',
  facts: '3 to 10 players, in one room or on a call.',
  homeClass: 'sm-home',
  Backdrop: Kitchen,
  Room: lazy(() => import('./SchmarrnRoom')),
}
