import type { PartyState, PartyView, PlayerId } from '../party/party'
import type { PlaceId } from './map'

export type { PlayerId }

export const ROLES = ['folk', 'percht', 'gendarm'] as const
export type Role = (typeof ROLES)[number]
/** 1 = the village, 2 = the Perchten. */
export type Side = 1 | 2
export const sideOf = (r: Role): Side => (r === 'percht' ? 2 : 1)

// ---------- the room ----------

export interface RnSettings {
  map: PlaceId
  /** People in the village; the computer fills the empty places. */
  size: number
  /** Minutes until dawn, if nothing happens. */
  minutes: number
}
export interface Crew {
  slot: number
  /** Player id, or `bot:n`. */
  id: string
  name: string
  bot: boolean
}
export interface Fate {
  slot: number
  /** Who turned them to straw. */
  by: number
  secs: number
}
export interface Report {
  /** null: called off. */
  winner: Side | null
  secs: number
  fates: Fate[]
  /** Hits on people of one's own side, by slot. */
  harm: Record<number, number>
}
export interface Round {
  /** Tells packets of one night from the next. */
  n: number
  phase: 'night' | 'over'
  map: PlaceId
  startAt: number
  /** Host time at which the room stops waiting; dawn itself moves, see sim.ts. */
  endsAt: number
  crew: Crew[]
  /** Known to everybody. */
  gendarm: number
  report: Report | null
  /** All of them, but only once it is over. */
  roles: Record<number, Role> | null
}
export interface RnOwn {
  settings: RnSettings
  round: Round | null
  nights: number
  wins: Record<PlayerId, number>
  /** Hurt their own people last night, and start the next one colder. */
  chill: PlayerId[]
}
/** Of the running night. */
export interface Secret {
  roles: Record<number, Role>
  /** Warmth everybody starts with. */
  warm: Record<number, number>
  seed: number
}
export type RnState = PartyState & RnOwn & { secret: Secret | null }
export type RnView = PartyView & RnOwn & {
  /** null for somebody who came too late for this night. */
  role: Role | null
  /** Only on the host's device, which runs the night. */
  secret?: Secret
}
export type RnIntent =
  | { type: 'settings'; settings: Partial<RnSettings> }
  | { type: 'start' }
  | { type: 'skip' }
  /** Host's runtime: the night is over, this is how it went. */
  | { type: 'report'; report: Report }
  | { type: 'lobby' }

// ---------- the night ----------

export interface Input {
  x: number
  y: number
  /** Throw. */
  ball: boolean
  /** Hold: look at a doll, light a fire, hex. */
  use: boolean
}
export const DEEDS = ['none', 'look', 'hex', 'fire'] as const
export type Deed = (typeof DEEDS)[number]

export interface Me {
  slot: number
  role: Role
  x: number
  y: number
  dir: number
  alive: boolean
  warm: number
  /** Seconds until the next ball. */
  cool: number
  /** Seconds until a Percht can hex again. */
  hex: number
  deed: Deed
  /** How far the held button is, 0 … 1. */
  prog: number
  /** Goes up whenever the host moved this person itself. */
  epoch: number
  /** Throws the host has dealt with. */
  ack: number
}
export interface Seen {
  slot: number
  x: number
  y: number
  dir: number
  v: number
  deed: Deed
}
export interface Doll {
  x: number
  y: number
  /** -1 until somebody has looked at it. */
  slot: number
}
export interface Track {
  x: number
  y: number
  dir: number
  /** 0 fresh … 1 snowed over. */
  age: number
  /** The Gendarm knows whose these are: whoever did it. */
  hot: boolean
}
export interface Ball {
  id: number
  x: number
  y: number
  dir: number
}
export const NEWS = ['throw', 'hit', 'straw', 'found', 'fire'] as const
export type NewsKind = (typeof NEWS)[number]
export interface News {
  /** Counts per person, so that nobody can tell how much they missed. */
  id: number
  kind: NewsKind
  x: number
  y: number
  /** Who did it, if they were seen; -1 otherwise. */
  by: number
  /** Whom it happened to; -1 otherwise. */
  to: number
}
/** Everything one person may know. This, and nothing else, goes to their device, and their bot. */
export interface World {
  /** ms since the night began. */
  t: number
  /** ms at which the sun comes up. */
  dawn: number
  over: 0 | Side
  me: Me
  /** Perchten know each other; empty for everybody else. */
  pack: number[]
  people: Seen[]
  dolls: Doll[]
  /** Whoever was found, and what they were. */
  found: { slot: number; role: Role }[]
  tracks: Track[]
  balls: Ball[]
  /** Burning fires, one bit each. */
  fires: number
  news: News[]
}
