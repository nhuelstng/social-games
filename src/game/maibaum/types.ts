import type { PartyState, PartyView, PlayerId } from '../party/party'
import type { MapId } from './maps'

export type { PlayerId }

// ---------- the room ----------

/** 0 = Oberdorf, 1 = Unterdorf. */
export type Team = 0 | 1
/** What a village is up to tonight. */
export const THIEF = 0
export const WATCH = 1
export type Side = typeof THIEF | typeof WATCH

export interface MbSettings {
  map: MapId
  /** People per village; the computer fills the empty places. */
  size: number
  /** Length of a night. */
  minutes: number
}
export interface Crew {
  /** Number of this person for the whole match; what the fast lane calls them. */
  slot: number
  /** Player id, or `bot:n`. */
  id: string
  name: string
  bot: boolean
  team: Team
}
export interface NightResult {
  stolen: boolean
  /** What the thieves take home. */
  crates: number
  caught: number
  saves: number
  /** Percent of the way to the border the pole got. */
  far: number
  /** Seconds the night had lasted when it was decided. */
  secs: number
  /** Things that fell over, geese that woke up, washing on the pole. */
  mess: number
  deeds: Record<number, Deeds>
}
export interface Deeds {
  /** Metres carried. */
  carried: number
  caught: number
  saved: number
  tickled: number
  noise: number
}
export interface Match {
  /** Counts nights over the whole evening: tells packets of one night from the next. */
  n: number
  night: 0 | 1
  phase: 'night' | 'dawn' | 'final'
  map: MapId
  /** Host time. */
  startAt: number
  endsAt: number
  crew: Crew[]
  /** Which village goes stealing in the first night. */
  first: Team
  results: [NightResult | null, NightResult | null]
}
export interface MbOwn {
  settings: MbSettings
  /** Who wants to belong where; nobody has to. */
  villages: Record<PlayerId, Team>
  match: Match | null
  nights: number
  /** Matches won in this room. */
  wins: [number, number]
}
export type MbState = PartyState & MbOwn & {
  secret: Secret | null
}
/** Of the running night. */
export interface Secret {
  /** One key per side for the snapshots, see seal.ts. */
  keys: [string, string]
  seed: number
}
export type MbView = PartyView & MbOwn & {
  /** The key of my side only. */
  key: string | null
  /** Only on the host's device, which runs the night. */
  secret?: Secret
}
export type MbIntent =
  | { type: 'settings'; settings: Partial<MbSettings> }
  | { type: 'village'; team: Team }
  | { type: 'start' }
  /** Host: end the night early, or go on from the dawn. */
  | { type: 'skip' }
  /** Host: second night. */
  | { type: 'next' }
  /** Host's runtime: the night is over, this is how it went. */
  | { type: 'report'; report: NightResult }
  | { type: 'lobby' }

// ---------- the night ----------

export interface Input {
  x: number
  y: number
  act: boolean
}
/** walk: free. hold: at a grip. hand: keeps the pole here. caught: sits in the Wirtshaus. */
export const DOINGS = ['walk', 'hold', 'hand', 'tickle', 'giggle', 'caught'] as const
export type Doing = (typeof DOINGS)[number]

/** Somebody of my own side: everything there is to know. */
export interface Mate {
  slot: number
  x: number
  y: number
  dir: number
  v: number
  doing: Doing
  /** Which grip of the pole; -1 for none. */
  grip: number
  /** Where a carrier pushes. */
  sx: number
  sy: number
  /** Seconds until free again (caught, giggling). */
  wait: number
  /** How far a held button is, 0 … 1. */
  prog: number
  /** Seconds until the next pebble or whistle. */
  cool: number
  /** Watchmen: 1 = lantern is full. */
  oil: number
  /** Goes up whenever the host moved this person itself. */
  epoch: number
  /** The button presses the host has dealt with. */
  ack: number
}
/** Somebody of the other side, as far as they can be seen right now. */
export interface Foe {
  slot: number
  x: number
  y: number
  dir: number
  v: number
  doing: Doing
  oil: number
}
/**
 * home: lies where it belongs, as far as this side knows. seen: right now.
 * last: was here when they last looked. gone: not where they thought.
 */
export const KNOWS = ['home', 'seen', 'last', 'gone'] as const
export type Know = (typeof KNOWS)[number]
export interface PoleSeen {
  know: Know
  x: number
  y: number
  a: number
  up: boolean
  /** Washing that hangs on it, one bit per line. */
  dressed: number
  /** Watchman with his hand on it, -1 for nobody. */
  hand: number
  /** How close it is to being saved, 0 … 1. */
  save: number
  /** Whoever has his hand on it was tickled a moment ago and won't fall for it again. */
  tough: boolean
}
export const NOISES = ['step', 'creak', 'bump', 'drop', 'clatter', 'flap', 'geese', 'dog', 'whistle', 'giggle', 'caught', 'saved', 'lift', 'refill', 'stolen'] as const
export type NoiseKind = (typeof NOISES)[number]
export interface Noise {
  /** Counts per side, so that nobody can tell how much they missed. */
  id: number
  kind: NoiseKind
  x: number
  y: number
  /** Made by my own side. Then the place is exact and `reach` is how far it carried. */
  mine: boolean
  reach: number
  /** Who, if that is known; -1 otherwise. */
  by: number
}
/** Everything one side may know. This, and nothing else, goes to its devices and its bots. */
export interface World {
  side: Side
  /** ms since the night began. */
  t: number
  /** Crates on the table: what the pole is worth to the thieves. */
  crates: number
  /** ms at which it was stolen, or 0. */
  stolen: number
  mates: Mate[]
  foes: Foe[]
  pole: PoleSeen
  /** Pots and milk cans on the ground, one bit each. */
  down: number
  noises: Noise[]
}
