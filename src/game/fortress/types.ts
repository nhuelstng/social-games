import type { PartyState, PartyView, PlayerId } from '../party/party'
import type { BuildingId, Good, UnitId } from './catalog'
import type { LandId } from './land'
export type { PlayerId }

export type Mode = 'hold' | 'feud'
export type Level = 'easy' | 'normal' | 'hard'
export interface FtSettings {
  /** One castle for everybody against robber knights, or a castle each. */
  mode: Mode
  land: LandId
  level: Level
  /** Hold: how many waves. */
  waves: number
  /** Feud: castles of the computer. */
  rivals: number
  /** Feud: everybody together against the computer's castles. */
  allied: boolean
  /** Feud: minutes, 0 = until only one lord is left. */
  minutes: number
  brisk: boolean
}
/** One castle. Its index is its number everywhere in the simulation. */
export interface Side {
  /** Who commands it; nobody: the computer. */
  ids: PlayerId[]
  name: string
  team: number
  /** Robber knights without a castle: they come in waves. */
  horde?: boolean
}
export interface Tally {
  made: number
  raised: number
  beaten: number
  lost: number
  /** Most people at once. */
  folk: number
  score: number
}
export interface Outcome {
  team: number | null
  how: 'held' | 'fell' | 'last' | 'time' | 'stopped'
  seconds: number
  /** Waves survived. */
  waves: number
  tally: Tally[]
}
export interface Siege {
  n: number
  phase: 'siege' | 'over'
  mode: Mode
  land: LandId
  seed: number
  level: Level
  waves: number
  minutes: number
  brisk: boolean
  sides: Side[]
  outcome: Outcome | null
}
interface Own {
  settings: FtSettings
  sieges: number
  run: Siege | null
}
export type FtState = PartyState & Own
export type FtView = PartyView & Own
export type FtIntent =
  | { type: 'settings'; settings: Partial<FtSettings> }
  | { type: 'start' }
  | { type: 'skip' }
  | { type: 'report'; n: number; outcome: Outcome }
  | { type: 'lobby' }

/** What a player can order. Everything arrives from other devices, so the simulation checks it all. */
export type Cmd =
  | { c: 'build'; k: BuildingId; x: number; y: number }
  | { c: 'line'; k: BuildingId; x: number; y: number; u: number; v: number }
  | { c: 'raze'; id: number }
  | { c: 'mend' }
  /** Stop or go on with the work in a building. */
  | { c: 'rest'; id: number }
  | { c: 'recruit'; k: UnitId }
  /** `l`: 1 on top of the wall. `t`: whom or what to attack. */
  | { c: 'go'; ids: number[]; x: number; y: number; l?: number; t?: number; run?: boolean }
  /** Through everything, to that castle's lord. */
  | { c: 'storm'; ids: number[]; own: number }
  | { c: 'stop'; ids: number[] }
  | { c: 'muster'; x: number; y: number }
  | { c: 'tax'; n: number }
  | { c: 'ration'; n: number }
  | { c: 'trade'; g: Good; sell: boolean }
  | { c: 'dogs' }
  | { c: 'dare' }
  | { c: 'resign' }
