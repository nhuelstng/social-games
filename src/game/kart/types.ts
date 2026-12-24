import type { Player, PlayerId } from '../types'
import type { DriverId, VehicleId } from './catalog'

export type BotLevel = 'off' | 'easy' | 'normal' | 'wild'
export interface KartSettings {
  laps: number
  bots: BotLevel
}
export interface Pick {
  driver: DriverId
  vehicle: VehicleId
}
export interface Racer extends Pick {
  /** Player id, or `bot:n`. */
  id: string
  name: string
  bot: boolean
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
  seed: number
  /** Host time at which everyone may go. */
  startAt: number
  laps: number
  racers: Racer[]
  /** Finish times by racer index, as they come in. */
  finished: Record<number, number>
  /** Host time at which stragglers are stopped; set once the first player is home. */
  endsAt: number | null
  results: Placing[] | null
}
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
}
export type KartIntent =
  | { type: 'join'; name: string }
  | { type: 'leave' }
  | { type: 'kick'; target: PlayerId }
  | { type: 'pick'; pick: Partial<Pick> }
  | { type: 'settings'; settings: Partial<KartSettings> }
  | { type: 'start' }
  /** `racer` is for the host only, who reports for the bots. */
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
