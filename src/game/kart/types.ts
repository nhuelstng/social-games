import type { Player, PlayerId } from '../types'
import type { DriverId, VehicleId } from './catalog'
import type { MapId } from './maps'

export type BotLevel = 'off' | 'easy' | 'normal' | 'wild'
export interface KartSettings {
  map: MapId
  laps: number
  bots: BotLevel
  /** Two sides race for points together. Missing in rooms saved before there was such a thing. */
  teams?: boolean
}
/** Index into `TEAMS`. */
export type Team = 0 | 1
export interface Pick {
  driver: DriverId
  vehicle: VehicleId
}
export interface Racer extends Pick {
  /** Player id, or `bot:n`. */
  id: string
  name: string
  bot: boolean
  /** Only in a race of teams. */
  team?: Team
}
export interface Placing {
  racer: number
  /** Race time, or null if the race was stopped before they crossed the line. */
  ms: number | null
  points: number
  /** Brought a full wreath home: one bonus point. */
  wreath: boolean
}
export interface Race {
  n: number
  map: MapId
  seed: number
  /** Host time at which everyone may go. */
  startAt: number
  laps: number
  racers: Racer[]
  /** Finish times by racer index, as they come in. */
  finished: Record<number, number>
  /** Host time at which stragglers are stopped; set once the first player is home. */
  endsAt: number | null
  /** Host time since when the race stands still; only somebody playing alone can do that. */
  pausedAt?: number | null
  results: Placing[] | null
  /** What each side has brought home, and who won. Set together with `results`. */
  teams?: { points: [number, number]; won: Team }
}
/** Split screen: how many can play on one device. */
export const MAX_SEATS = 4
/** Extra players on a device get its id plus their seat, so everyone can tell who sits where. */
export const seatId = (owner: PlayerId, seat: number): PlayerId => (seat ? `${owner}#${seat}` : owner)
export const ownerOf = (id: string): PlayerId => id.split('#')[0]
export const seatOf = (id: string): number => Number(id.split('#')[1] ?? 0)

export interface KartState {
  game: 'kart'
  code: string
  hostId: PlayerId
  seq: number
  players: Player[]
  picks: Record<PlayerId, Pick>
  settings: KartSettings
  scores: Record<PlayerId, number>
  racesRun: number
  race: Race | null
  /** Who has said they are ready for the next race, by device. Missing in rooms saved before there was such a thing. */
  ready?: PlayerId[]
  /** Everybody's side, also while nobody plays in teams. */
  teams?: Record<PlayerId, Team>
  /** Races won by each side since they were last formed. */
  teamWins?: [number, number]
}
export type KartIntent =
  | { type: 'join'; name: string }
  | { type: 'leave' }
  | { type: 'rename'; name: string }
  /** Tells the host that this device can go. The host doesn't have to wait for it. */
  | { type: 'ready'; on: boolean }
  | { type: 'kick'; target: PlayerId }
  /** Someone else on the same device takes a seat, 1 … MAX_SEATS - 1. Again with a new name to rename them. */
  | { type: 'seat'; n: number; name: string }
  | { type: 'unseat'; n: number }
  /** `seat` is 0 (or missing) for the device's owner. */
  | { type: 'pick'; pick: Partial<Pick>; seat?: number }
  | { type: 'settings'; settings: Partial<KartSettings> }
  /** Change sides. Everyone for those on their own device, the host for anybody. */
  | { type: 'team'; team: Team; target?: PlayerId }
  | { type: 'start' }
  /** Host, and only while nobody else is there. */
  | { type: 'pause'; on: boolean }
  /** `racer` says whose time it is: someone on the same device, or for the host also a bot. */
  | { type: 'finish'; ms: number; racer?: number }
  /** Host: stop the race. `order` is every racer from first to last, `wreaths` those with a full wreath. */
  | { type: 'end'; order: number[]; wreaths: number[] }
  | { type: 'lobby' }
export type KartAction =
  | { type: 'intent'; by: PlayerId; intent: KartIntent }
  | { type: 'connection'; playerId: PlayerId; connected: boolean }
  | { type: 'tick' }
/** Nothing in a race is secret, so the view is the state plus who is looking. */
export interface KartView extends KartState {
  me: PlayerId
}
