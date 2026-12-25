import type { GameId } from '../game/registry'
import { MASK_BADGE } from './art'
import type { DialGame } from './clockwork'
import { COW_BADGE } from './kart/art'
import { PARTY_UI } from './party'
import { SIGN_BADGE } from './schafkopf/art'

export interface GameInfo extends DialGame {
  id: GameId
  desc: string
  /** Longer intro on the create/join screen. */
  lede: string
  facts: string
}

export const GAMES: GameInfo[] = [
  {
    id: 'imposter',
    name: 'Zuagroast',
    icon: MASK_BADGE,
    desc: 'An imposter game for 3 to 12 people in one room. The whole Stammtisch knows the secret word. One of you only just moved here and is bluffing.',
    lede: 'For 3 to 12 people in the same room. Everyone at the Stammtisch gets the same secret word, except the Zuagroaste. They only just moved here and act as if they had always been one of you. Find them.',
    facts: '3 to 12 players, each on their own phone.',
  },
  {
    id: 'schafkopf',
    name: 'Schafkopf',
    icon: SIGN_BADGE(),
    desc: 'The Bavarian card game for exactly four, as played in the Wirtshaus: Sauspiel, Wenz, Solo, Ramsch and Tout.',
    lede: 'The Bavarian trick-taking game for exactly four players, with the house rules of your Stammtisch: knocking, Kontra and Re, Ramsch or a redeal when nobody plays. Each player holds their cards on their own phone or computer.',
    facts: 'Exactly 4 players, each on their own device.',
  },
  {
    id: 'kart',
    name: 'Almabtrieb',
    icon: COW_BADGE,
    desc: 'A kart race down the Alm for 1 to 8: bath tubs, beer barrels and a tractor, with dumplings to throw and cows on the road.',
    lede: 'A kart race for 1 to 8 players. Pick who drives and in what, collect flowers for your wreath, and mind the cows. Everyone plays on their own phone or computer.',
    facts: 'Up to 8 players. Locals fill the empty places.',
  },
  ...PARTY_UI,
]

export const gameInfo = (id: GameId | null | undefined) => GAMES.find((g) => g.id === id) ?? null
