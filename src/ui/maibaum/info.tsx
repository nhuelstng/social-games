import { lazy } from 'react'
import type { PartyUi } from '../party'
import { Hill, POLE_BADGE } from './art'
import './home.css'

export const info: PartyUi = {
  id: 'maibaum',
  order: 26,
  kind: 'hands',
  players: [1, 8],
  age: [6, 'sneaking and chases in the dark, and beer as the prize.'],
  short: 'Steal the maypole, mind the geese',
  sign: '#443a78',
  name: 'Maibaumdiebe',
  icon: POLE_BADGE,
  desc: 'Two villages, one maypole. By night one side carries off eight metres of tree, around corners and past the geese, while the other keeps watch.',
  lede: 'By old custom, villages steal each other’s maypole and sell it back for beer. One side sneaks in and carries off a very long pole. The other has lanterns and good ears. Then you swap.',
  facts: '1 to 8 players, each on their own device. The computer fills both villages. Sound helps.',
  homeClass: 'mb-home',
  Backdrop: Hill,
  Room: lazy(() => import('./MbRoom')),
}
