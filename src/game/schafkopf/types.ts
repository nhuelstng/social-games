// Room + hand state for Schafkopf. Plain JSON, like the Imposter types.
import type { Player, PlayerId } from '../types'
import type { Card, Suit } from './cards'

export type Kind = 'sauspiel' | 'wenz' | 'geier' | 'farbwenz' | 'solo' | 'sie' | 'ramsch'

/** A game someone announces. `suit` is the called Sau (Sauspiel) or the trump suit (Solo, Farbwenz). */
export interface Contract {
  kind: Kind
  suit?: Suit
  tout?: boolean
}

export interface SkSettings {
  /** What happens when all four pass. */
  nobodyPlays: 'redeal' | 'ramsch'
  /** Knock after seeing the first four cards; each knock doubles the game. */
  klopfen: boolean
  /** Opponents may say Kontra (and the players Re) during the first trick. */
  kontra: boolean
  /** Also allow Geier and Farbwenz. */
  extraGames: boolean
  /** Price of a Sauspiel (also each Laufender, Schneider, Schwarz) and of a Solo. */
  tariff: { base: number; solo: number }
}

export type Bid = { pass: true } | { contract: Contract }

export interface Play {
  by: PlayerId
  card: Card
}

export interface Trick {
  leader: PlayerId
  cards: Play[]
}

export interface DoneTrick extends Trick {
  winner: PlayerId
}

export type HandPhase = 'knock' | 'bid' | 'play' | 'result'

export interface HandResult {
  /** null = everyone passed and the cards were thrown in. */
  contract: Contract | null
  declarer: PlayerId | null
  partner: PlayerId | null
  /** Did the declaring side win? (Ramsch: false; see `losers`.) */
  won: boolean
  /** Card points per player. */
  points: Record<PlayerId, number>
  /** Card points of the declaring side. */
  declarerPoints: number
  schneider: boolean
  schwarz: boolean
  laufende: number
  /** 2^(knocks + kontra + re). */
  multiplier: number
  /** Price per opponent before the solo factor. */
  value: number
  deltas: Record<PlayerId, number>
  /** Ramsch only. */
  losers: PlayerId[]
  durchmarsch: PlayerId | null
  jungfrau: PlayerId[]
  /** Why the hand ended, for the result screen. */
  note: string
}

export interface Hand {
  n: number
  /** The four players in clockwise seat order. */
  seats: PlayerId[]
  /** Index into seats. Vorhand (first to bid and lead) sits after the dealer. */
  dealer: number
  phase: HandPhase
  cards: Record<PlayerId, Card[]>
  dealt: Record<PlayerId, Card[]>
  knocks: PlayerId[]
  knockAnswered: PlayerId[]
  bids: Record<PlayerId, Bid>
  contract: Contract | null
  declarer: PlayerId | null
  /** Sauspiel: holder of the called Sau. Secret until the Sau is played. */
  partner: PlayerId | null
  kontra: PlayerId | null
  re: PlayerId | null
  trick: Trick
  tricks: DoneTrick[]
  /** Host time when a finished trick is swept off the table (it stays visible until then). */
  collectAt: number | null
  result: HandResult | null
}

export interface GameRecord {
  n: number
  contract: Contract | null
  declarer: PlayerId | null
  partner: PlayerId | null
  won: boolean
  deltas: Record<PlayerId, number>
}

export interface SkState {
  game: 'schafkopf'
  code: string
  hostId: PlayerId
  seq: number
  players: Player[]
  settings: SkSettings
  scores: Record<PlayerId, number>
  history: GameRecord[]
  handsPlayed: number
  /** Seat index (into players order at deal time) of the next dealer. */
  nextDealer: number
  hand: Hand | null
}

export type SkIntent =
  | { type: 'join'; name: string }
  | { type: 'rename'; name: string }
  | { type: 'leave' }
  | { type: 'kick'; target: PlayerId }
  | { type: 'settings'; settings: Partial<SkSettings> }
  | { type: 'seat'; order: PlayerId[] }
  | { type: 'start' }
  | { type: 'knock'; knock: boolean }
  | { type: 'bid'; bid: Bid }
  | { type: 'play'; card: Card }
  | { type: 'kontra' }
  | { type: 're' }
  | { type: 'next'; n: number }
  | { type: 'lobby' }
  /** Host: make the move for an offline player (no knock, pass, lowest legal card). */
  | { type: 'autoplay'; target: PlayerId }

export type SkAction =
  | { type: 'intent'; by: PlayerId; intent: SkIntent }
  | { type: 'connection'; playerId: PlayerId; connected: boolean }
  | { type: 'tick' }

export interface HandView {
  n: number
  seats: PlayerId[]
  dealer: number
  phase: HandPhase
  /** My cards (only the first four while knocking). Empty for spectators. */
  myCards: Card[]
  counts: Record<PlayerId, number>
  knocks: PlayerId[]
  knockAnswered: PlayerId[]
  bids: Record<PlayerId, Bid>
  /** Whose move it is (bidding or playing). */
  turn: PlayerId | null
  contract: Contract | null
  declarer: PlayerId | null
  /** Known to me only if I hold the Sau, once it's played, or at the end. */
  partner: PlayerId | null
  kontra: PlayerId | null
  re: PlayerId | null
  canKontra: boolean
  canRe: boolean
  trick: Trick
  /** The current trick is complete and about to be swept. */
  collecting: boolean
  lastTrick: DoneTrick | null
  trickCounts: Record<PlayerId, number>
  /** Cards I may play now (empty when it isn't my turn). */
  legal: Card[]
  /** Games I may announce now (empty when it isn't my turn to bid). */
  bidOptions: Contract[]
  result: HandResult | null
  /** All tricks, only once the hand is over. */
  tricks: DoneTrick[] | null
}

export interface SkView {
  game: 'schafkopf'
  code: string
  hostId: PlayerId
  seq: number
  me: PlayerId
  players: Player[]
  settings: SkSettings
  scores: Record<PlayerId, number>
  history: GameRecord[]
  handsPlayed: number
  hand: HandView | null
}
