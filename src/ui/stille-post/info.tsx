import { lazy } from 'react'
import type { PartyUi } from '../party'
import { Envelope, HORN_BADGE } from './art'
import './home.css'

export const info: PartyUi = {
  id: 'stille-post',
  order: 11,
  kind: 'talk',
  players: [3, 10],
  age: [6, 'the others can write or draw anything, and you see it.'],
  short: 'The telephone game, with drawings',
  sign: '#a26a0c',
  name: 'Stille Post',
  icon: HORN_BADGE,
  desc: 'The telephone game with drawings, for 3 to 10. One writes, the next one draws it, the next one says what they see. Then you open the letters.',
  lede: 'You write a sentence, somebody draws it, somebody else describes the drawing, and so on round the table. At the end you open the letters together and find out what became of them.',
  facts: '3 to 10 players. Nobody has to be able to draw.',
  homeClass: 'sp-home',
  Backdrop: Envelope,
  Room: lazy(() => import('./PostRoom')),
}
