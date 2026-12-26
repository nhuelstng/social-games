import type { PartyState, PartyView, PlayerId } from '../party/party'
import type { TentId } from './tents'

// ---------- the room ----------

export type Crowd = 'gentle' | 'regular' | 'wild'
export interface WzSettings {
  tent: TentId
  crowd: Crowd
  /** Length of a shift. */
  minutes: number
  /** Temps who lend a hand, played by the host's device. */
  helpers: number
}
export interface Crew {
  /** Number of this waiter for the whole shift; what the fast lane calls them. */
  slot: number
  /** Player id, or `bot:n`. */
  id: string
  name: string
  bot: boolean
  /** Which figure: index into LOOKS (ui/wiesn/people.ts). */
  look: number
}
export interface Deeds {
  beer: number
  food: number
  tips: number
  thrown: number
  spilled: number
}
export interface Report {
  sales: number
  tips: number
  served: number
  angry: number
  thrown: number
  spilled: number
  /** By slot. */
  deeds: Record<number, Deeds>
}
export interface Run {
  n: number
  phase: 'shift' | 'report'
  tent: TentId
  crowd: Crowd
  /** Host time the tent opens, and closes. */
  startAt: number
  endsAt: number
  seed: number
  crew: Crew[]
  /** Money for one, two and three hearts. */
  goals: [number, number, number]
  report: Report | null
}
export interface WzOwn {
  settings: WzSettings
  run: Run | null
  shifts: number
  /** Best takings in this room, by `tent/crowd/minutes`. */
  best: Record<string, number>
}
export type WzState = PartyState & WzOwn
/** Nobody has secrets in a beer tent. */
export type WzView = PartyView & WzOwn
export type WzIntent =
  | { type: 'settings'; settings: Partial<WzSettings> }
  | { type: 'start' }
  /** Host: close early. The runtime answers with the report. */
  | { type: 'skip' }
  /** Host's runtime: the shift is over, this is how it went. */
  | { type: 'report'; report: Report }
  | { type: 'lobby' }
export type { PlayerId }

// ---------- the shift ----------

export const GOODS = ['beer', 'brezn', 'radi', 'hendl'] as const
export type Good = (typeof GOODS)[number]
export type Order = Record<Good, number>
/** What somebody carries, or what stands on a counter. */
export interface Load extends Order {
  /** Empty glasses. */
  empty: number
  /** A whole barrel; needs both arms. */
  keg: number
}
export interface Waiter {
  slot: number
  x: number
  y: number
  /** Where they look, radians; 0 is towards the bottom of the picture. */
  dir: number
  v: number
  load: Load
  /** Id of the drunk they have by the collar, 0 for none. */
  drag: number
  /** Counts up with every shove; the shove itself is `kx`, `ky` in m/s. */
  knock: number
  kx: number
  ky: number
  /** Changes when the host puts them somewhere else. */
  epoch: number
  /** Last button press the host has seen. */
  ack: number
  /** How far what they are holding the button for is, 0 … 1. */
  prog: number
  stunned: boolean
  /** Seconds until they can whistle again. */
  breath: number
}
export type DrunkMood = 'sway' | 'sing' | 'flee' | 'rowdy' | 'held'
export interface Drunk {
  id: number
  x: number
  y: number
  dir: number
  mood: DrunkMood
  /** What they look like. */
  kind: number
}
export type TablePhase = 'free' | 'look' | 'order' | 'eat'
export interface Table {
  phase: TablePhase
  size: number
  want: Order
  /** 1 = just ordered, 0 = they leave. */
  patience: number
  empty: number
  /** Euros on the table. */
  tip: number
  /** Changes with every group, picks their faces. */
  kind: number
}
/** `level` Maß left; an empty tap may already have a new barrel (`fresh`) that has to be hammered in. */
export interface Tap {
  level: number
  fresh: boolean
}
export interface Spit {
  phase: 'cold' | 'roast' | 'done' | 'burnt'
  /** Roasting: 0 … 1 done. Done: 1 … 0 until it burns. */
  at: number
  n: number
}
export interface Puddle {
  id: number
  x: number
  y: number
  /** 1 = fresh, 0 = dry. */
  wet: number
}
/** Everything a device has to know to draw the tent and to say what a button would do. */
export interface World {
  /** Shift time, ms. */
  t: number
  sales: number
  tips: number
  streak: number
  /** Clean glasses at the bar, and those in the wash. */
  clean: number
  dirty: number
  /** Seconds left of "Ein Prosit". */
  prosit: number
  waiters: Waiter[]
  drunks: Drunk[]
  tables: Table[]
  taps: Tap[]
  spits: Spit[]
  counters: Load[]
  puddles: Puddle[]
}
/** Things worth a sound or a splash. Nothing depends on them arriving. */
export type WzEvent =
  | { t: 'serve'; by: number; table: number; euro: number }
  | { t: 'tip'; by: number; table: number; euro: number }
  | { t: 'order'; table: number }
  | { t: 'angry'; table: number }
  | { t: 'spill'; by: number; n: number; x: number; y: number }
  | { t: 'bump'; by: number; x: number; y: number }
  | { t: 'grab'; by: number }
  | { t: 'out'; by: number; euro: number; x: number; y: number; kind: number }
  | { t: 'whistle'; by: number; x: number; y: number }
  | { t: 'drunk'; x: number; y: number }
  | { t: 'rowdy'; x: number; y: number }
  | { t: 'fill'; by: number }
  | { t: 'take'; by: number }
  | { t: 'put'; by: number }
  | { t: 'hammer'; by: number }
  | { t: 'tapped'; by: number }
  | { t: 'dry'; tap: number }
  | { t: 'done'; spit: number }
  | { t: 'burnt'; spit: number }
  | { t: 'prosit' }

/** What a pair of thumbs says. `x`, `y` is the stick, at most 1 long. */
export interface Input {
  x: number
  y: number
  act: boolean
  whistle: boolean
}

export const noLoad = (): Load => ({ beer: 0, brezn: 0, radi: 0, hendl: 0, empty: 0, keg: 0 })
export const noOrder = (): Order => ({ beer: 0, brezn: 0, radi: 0, hendl: 0 })
