import { lazy } from 'react'
import type { PartyUi } from '../party'
import { Company, Garland, Leaves, WINK_BADGE } from './art'
import './home.css'

const Backdrop = () => (
  <>
    <div className="wt-sky" aria-hidden>
      <Leaves />
      <Garland />
    </div>
    <Company className="wt-at-home" />
  </>
)

export const info: PartyUi = {
  id: 'watten',
  order: 24,
  kind: 'cards',
  players: [1, 4],
  age: 0,
  short: 'Bid big and wink at your partner',
  sign: '#5b3a73',
  name: 'Watten',
  icon: WINK_BADGE,
  desc: 'The quick Bavarian card game for two pairs. Five cards each, three tricks win. Bid with nothing in your hand, and tell your partner with a wink. Just don’t get caught.',
  lede: 'Five cards each, three tricks win. You may bid higher at any moment, whatever you hold. And you may wink at your partner, as long as the other two don’t see it.',
  facts: '1 to 4 players, each on their own device. The computer takes the empty seats.',
  homeClass: 'wt-home',
  Backdrop,
  Room: lazy(() => import('./WtRoom')),
}
