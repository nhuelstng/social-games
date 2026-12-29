import { lazy } from 'react'
import type { PartyUi } from '../party'
import { MASK, Snowfield } from './art'
import './home.css'

export const info: PartyUi = {
  id: 'rauhnacht',
  order: 27,
  kind: 'talk',
  players: [1, 10],
  age: [12, 'some of you secretly hunt the others through the dark, and suspicion falls on friends.'],
  short: 'Some of your neighbours are demons',
  sign: '#3d3566',
  name: 'Rauhnacht',
  icon: MASK,
  desc: 'A village snowed in for one night. A few neighbours are Perchten in borrowed coats and turn the others into straw. Read tracks, keep the fires burning, last until dawn.',
  lede: 'In the nights after Christmas the Perchten come down from the mountains. This year some of them are already in the village, and they look just like you. You see only as far as your lantern shines, so stay together, and talk.',
  facts: '1 to 10 players, each on their own device. Best with 5 or more; the computer fills up. Sit in one room or call each other.',
  homeClass: 'rn-home',
  Backdrop: Snowfield,
  Room: lazy(() => import('./RnRoom')),
}
