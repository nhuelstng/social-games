import { lazy } from 'react'
import type { PartyUi } from '../party'
import { Dancer, SHOE_BADGE } from './art'
import './home.css'

function Backdrop() {
  return (
    <div className="pl-home-back" aria-hidden>
      <div className="pl-home-row">
        <Dancer i={1} look="hosn" size={210} />
        <Dancer i={0} look="dirndl" size={210} />
        <Dancer i={2} look="hosn" size={210} />
      </div>
    </div>
  )
}

export const info: PartyUi = {
  id: 'plattln',
  order: 22,
  kind: 'hands',
  players: [1, 8],
  age: 0,
  short: 'Slap your thighs in time',
  sign: '#9a4a1f',
  name: 'Plattln',
  icon: SHOE_BADGE,
  desc: 'A Schuhplattler for 1 to 8. Slap thighs, shoes and hands in time with the band, make up a figure, and watch the others fail at it.',
  lede: 'The band plays, and you slap: thighs, shoes, hands, always in time. Three times in a song one of you makes up a figure on the spot, and everybody else has to copy it.',
  facts: '1 to 8 players, each on their own device. Everybody picks how hard it gets for them.',
  homeClass: 'pl-home',
  Backdrop,
  Room: lazy(() => import('./PlRoom')),
}
