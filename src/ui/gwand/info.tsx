import { lazy } from 'react'
import type { PartyUi } from '../party'
import { BREECHES_BADGE, Gentleman } from './art'
import './home.css'

/** Two gentlemen in full Tracht. For one of them the game has just ended. */
function Backdrop() {
  return (
    <div className="gw-home-back" aria-hidden>
      <div className="gw-home-men">
        <Gentleman cloth="#2f6b45" down={false} />
        <Gentleman cloth="#a13a3a" down />
      </div>
    </div>
  )
}

export const info: PartyUi = {
  id: 'gwand',
  order: 14,
  kind: 'cards',
  players: [1, 8],
  age: [6, 'teasing, and jokes about beer.'],
  short: 'Card duels, two at a table',
  sign: '#7a2f3d',
  name: 'Gwand',
  icon: BREECHES_BADGE,
  desc: 'A card duel between two village clubs. Fill your tables, send spies, start a song, and know when to stop. Lose two rounds and your Lederhosen come down.',
  lede: 'A card duel, best of three, with ten cards for the whole game. Every round you lose costs a trouser button, and you only have two. With more than two of you there are several duels at once, and the pairs change.',
  facts: 'Two play each other. Up to 8 of you fill several tables at once. Alone, you play the Wirt.',
  homeClass: 'gw-home',
  Backdrop,
  Room: lazy(() => import('./GwRoom')),
}
