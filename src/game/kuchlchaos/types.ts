import type { PartyState, PartyView, PlayerId } from '../party/party'

export type Pace = 'gentle' | 'regular' | 'wiesn'
/** What is shouted in: orders and controls have to match on all phones. */
export type Speech = 'en' | 'de' | 'bar'
export interface KcSettings {
  pace: Pace
  /** null until the host's phone has said what it speaks; English then. */
  speech: Speech | null
}

/** One thing on a panel. */
export interface Control {
  /** Unique within the run, so two shifts never mix up their controls. */
  id: number
  key: string
  /** Index into the settings; always 0 for things that are only pressed. */
  v: number
  /** When it was last wanted. Shortly after, touching it again costs nothing: that's only late. */
  t: number
}

/** A slip on somebody's rail. */
export interface Order {
  id: number
  ctl: number
  want: number
  from: number
  until: number
}

export type SlipEnd = 'done' | 'late' | 'gone'

export interface Stats {
  /** Orders finished on this panel, and those of them that were on the own slip. */
  hands: number
  own: number
  /** Slips of this player that got done, and that ran out. */
  voice: number
  wind: number
  fumbles: number
  /** Quickest order done, in ms, and the least time that was left on one (0: none yet). */
  fastest: number
  closest: number
  tuba: number
}

export interface Seat {
  id: PlayerId
  /** Empty: not dealt in this shift, watching. */
  panel: Control[]
  order: Order | null
  /** What became of the previous slip. */
  slip: { id: number; end: SlipEnd } | null
  /** What the last touch on the own panel led to; `n` counts up. */
  hand: { n: number; ctl: number; ok: boolean } | null
  /** The newest touch the host has dealt with, see `do`. */
  ack: number
  /** Last time a fumble cost something. */
  oops: number
  ready: boolean
  stats: Stats
}

export type Kind = 'prosit' | 'band' | 'steam' | 'inspector' | 'shake' | 'swap' | 'whisper'

/** Something that happens to the whole kitchen. */
export interface Happening {
  id: number
  kind: Kind
  from: number
  /** Band: from here on nobody may touch anything. */
  live: number
  until: number
  /** Holding (prosit), finished (steam, shake), or caught (band). */
  part: PlayerId[]
  /** Inspector: what is checked, what he wants, who has been told, and what everybody has set. */
  theme: number
  want: number
  knows: PlayerId | null
  set: [PlayerId, number][]
}

/** How the last happening ended. */
export interface Echo {
  id: number
  kind: Kind
  ok: boolean
  /** Who bumped the tuba, or who was too late. */
  who: PlayerId[]
}

export type AwardKey = 'hands' | 'voice' | 'fast' | 'close' | 'own' | 'fumble' | 'wind' | 'tuba' | 'steady' | 'ladle'
export interface Award {
  id: PlayerId
  key: AwardKey
  n: number
}

export interface Best {
  shift: number
  orders: number
}

export interface Run {
  n: number
  phase: 'break' | 'shift' | 'report'
  shift: number
  /** Break: when the shift begins. */
  startsAt: number
  seats: Seat[]
  /** Players the goal is worked out for; follows when someone drops out or returns. */
  crew: number
  goal: number
  done: number
  /** 100 = full Maß, 0 = they leave. */
  mood: number
  /** Orders done in all shifts of this run. */
  total: number
  nextId: number
  /** Order in which the happenings make their first appearance in this run. */
  kinds: Kind[]
  /** What is still to come this shift: at so many orders done. */
  plan: { at: number; kind: Kind }[]
  event: Happening | null
  echo: Echo | null
  awards: Award[]
  record: boolean
}

export interface KcState extends PartyState {
  settings: KcSettings
  best: Record<Pace, Best | null>
  runs: number
  run: Run | null
}

export type KcIntent =
  | { type: 'start' } // host: new run, from the lobby or the report
  | { type: 'lobby' }
  | { type: 'skip' } // host: start the shift now; during a shift: close the kitchen
  | { type: 'settings'; settings: Partial<KcSettings> }
  | { type: 'ready' }
  /** A control was used. `n` counts up per player and comes back as `ack`. */
  | { type: 'do'; ctl: number; v: number; n: number }
  /** Happenings: holding, letting go, finished. */
  | { type: 'part'; id: number; on: boolean }
  /** Inspector: my setting. */
  | { type: 'set'; id: number; v: number }
  /** Band: I touched something. */
  | { type: 'touch'; id: number }
  /** My time bar ran out: have a look, don't wait for the next tick. */
  | { type: 'nudge' }

// ---------- what a player gets to see ----------

/** Nobody is told whose panel an order is for, nor that somebody else wants something from theirs. */
export interface OrderView {
  id: number
  key: string
  want: number
  from: number
  until: number
}

export interface EventView {
  id: number
  kind: Kind
  from: number
  live: number
  until: number
  /** Prosit: I'm holding. Steam, shake: I'm finished. Band: I was caught. */
  mine: boolean
  /** Who the others wait for (band: who was caught). */
  who: PlayerId[]
  theme: number
  /** Inspector: only for the one who was told. */
  want: number | null
  set: [PlayerId, number][] | null
  mySet: number
}

export interface SeatView {
  panel: { id: number; key: string; v: number }[]
  order: OrderView | null
  slip: Seat['slip']
  hand: Seat['hand']
  ack: number
  ready: boolean
}

export interface RunView {
  n: number
  phase: Run['phase']
  shift: number
  startsAt: number
  goal: number
  done: number
  mood: number
  total: number
  /** The happening that is new in this shift. */
  news: Kind | null
  /** Are the slips' bars standing still at the moment? */
  frozen: boolean
  event: EventView | null
  echo: Echo | null
  /** Everybody working this shift, and who is ready for it. */
  crew: PlayerId[]
  ready: PlayerId[]
  /** null: watching. */
  seat: SeatView | null
  awards: Award[]
  record: boolean
}

export interface KcView extends PartyView {
  settings: KcState['settings']
  best: KcState['best']
  run: RunView | null
}
