import type { PartyState, PartyView, PlayerId } from '../party/party'
export type { PlayerId }
import type { BuildingId, PeopleId, Res, TechId, UnitId } from './catalog'
import type { MapId } from './land'

export type Mode = 'solo' | 'together' | 'pairs'
export type Level = 'easy' | 'normal' | 'hard'
export interface BvSettings {
  map: MapId
  /** Everyone for themselves, all against the computers, or two against two. */
  mode: Mode
  /** Computer players. */
  rivals: number
  level: Level
  /** 0: until only one is left. */
  minutes: number
  brisk: boolean
}
/** One village in a battle. The index in `sides` is its number everywhere in the simulation. */
export interface Side {
  id: PlayerId
  name: string
  bot: boolean
  people: PeopleId
  team: number
}
export interface Tally {
  gathered: number
  raised: number
  beaten: number
  lost: number
  razed: number
  age: number
  score: number
}
export interface Outcome {
  /** null: nobody, it just stopped. */
  team: number | null
  how: 'last' | 'wonder' | 'time' | 'stopped'
  seconds: number
  tally: Tally[]
}
export interface Battle {
  n: number
  phase: 'battle' | 'over'
  map: MapId
  seed: number
  level: Level
  minutes: number
  brisk: boolean
  sides: Side[]
  outcome: Outcome | null
}
interface Own {
  settings: BvSettings
  picks: Record<PlayerId, PeopleId>
  battles: number
  run: Battle | null
}
export type BvState = PartyState & Own
export type BvView = PartyView & Own
export type BvIntent =
  | { type: 'settings'; settings: Partial<BvSettings> }
  | { type: 'pick'; people: PeopleId }
  | { type: 'start' }
  | { type: 'skip' }
  | { type: 'report'; n: number; outcome: Outcome }
  | { type: 'lobby' }

/**
 * What a player can tell their people. `t` is a unit's or building's id, or -(n + 1)
 * for the nth tree, mushroom patch or salt rock of the land.
 */
export type Cmd =
  | { c: 'go'; ids: number[]; x: number; y: number; t?: number; run?: boolean }
  | { c: 'build'; ids: number[]; k: BuildingId; x: number; y: number }
  | { c: 'train'; b: number; k: UnitId }
  | { c: 'tech'; b: number; k: TechId }
  | { c: 'age'; b: number }
  | { c: 'cancel'; b: number; i: number }
  | { c: 'rally'; b: number; x: number; y: number; t?: number }
  | { c: 'power'; x: number; y: number }
  | { c: 'trade'; give: Res; get: Res }
  | { c: 'stop'; ids: number[] }
  | { c: 'raze'; ids: number[] }
  | { c: 'resign' }
