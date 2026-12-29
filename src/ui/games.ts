import type { GameId } from '../game/registry'
import { MASK_BADGE } from './art'
import type { DialGame } from './clockwork'
import { COW_BADGE } from './kart/art'
import { PARTY_UI } from './party'
import { SIGN_BADGE } from './schafkopf/art'

/** The shelves of the menu, top to bottom. */
export const KINDS = [
  { id: 'talk', name: 'Talk and bluff' },
  { id: 'hands', name: 'Quick hands' },
  { id: 'build', name: 'Build and rule' },
  { id: 'cards', name: 'Cards' },
] as const
export type Kind = (typeof KINDS)[number]['id']

export interface GameInfo extends DialGame {
  id: GameId
  kind: Kind
  /** Fewest and most people. The menu hides games that don't suit the group. */
  players: readonly [number, number]
  /** From what age, and why: German law wants to see both before a game starts (§ 5c (3) JMStV). Our
   *  own assessment, to be made by whoever adds or changes a game; 16 and up would need a real barrier. */
  age: 0 | readonly [from: 6 | 12, why: string]
  /** A few words for its sign in the menu. */
  short: string
  /** Colour of the sign; cream text has to be readable on it. */
  sign: string
  desc: string
  /** Longer intro on the create/join screen. */
  lede: string
  facts: string
}

export const GAMES: GameInfo[] = [
  {
    id: 'imposter',
    kind: 'talk',
    players: [3, 12],
    age: [6, 'bluffing and suspecting each other.'],
    short: 'One of you doesn’t know the word',
    sign: '#8c2f2a',
    name: 'Zuagroast',
    icon: MASK_BADGE,
    desc: 'An imposter game for 3 to 12 people in one room. The whole Stammtisch knows the secret word. One of you only just moved here and is bluffing.',
    lede: 'For 3 to 12 people in the same room. Everyone at the Stammtisch gets the same secret word, except the Zuagroaste. They only just moved here and act as if they had always been one of you. Find them.',
    facts: '3 to 12 players, each on their own phone.',
  },
  {
    id: 'schafkopf',
    kind: 'cards',
    players: [4, 4],
    age: 0,
    short: 'The real thing, for exactly four',
    sign: '#2f4a3e',
    name: 'Schafkopf',
    icon: SIGN_BADGE(),
    desc: 'The Bavarian card game for exactly four, as played in the Wirtshaus: Sauspiel, Wenz, Solo, Ramsch and Tout.',
    lede: 'The Bavarian trick-taking game for exactly four players, with the house rules of your Stammtisch: knocking, Kontra and Re, Ramsch or a redeal when nobody plays. Each player holds their cards on their own phone or computer.',
    facts: 'Exactly 4 players, each on their own device.',
  },
  {
    id: 'kart',
    kind: 'hands',
    players: [1, 12],
    age: [6, 'cartoon throwing, hits and falls.'],
    short: 'Karts, dumplings, cows on the road',
    sign: '#2d6a8a',
    name: 'Almabtrieb',
    icon: COW_BADGE,
    desc: 'A kart race down the Alm for 1 to 12: bath tubs, beer barrels and a tractor, with dumplings to throw and cows on the road.',
    lede: 'A kart race for 1 to 12 players. Pick who drives and in what, collect flowers for your wreath, and mind the cows. Everyone plays on their own phone or computer.',
    facts: 'Up to 12 players. Locals fill the empty places.',
  },
  ...PARTY_UI,
]

/** Real-time games: they need a direct connection between the devices. The others can take the detour (`net/relay.ts`). */
export const LIVE: readonly GameId[] = ['kart', 'wiesn', 'maibaum', 'rauhnacht']

export const suits = (g: GameInfo, people: number | null) => !people || (g.players[0] <= people && people <= g.players[1])

export const gameInfo = (id: GameId | null | undefined) => GAMES.find((g) => g.id === id) ?? null
