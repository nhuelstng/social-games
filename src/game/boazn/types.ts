import type { PartyState, PartyView, PlayerId } from '../party/party'

/** What stands on the shelf. Tap water is free and always there. */
export const GOODS = ['helles', 'weiss', 'schnaps', 'spezi', 'leberkas'] as const
export type Good = (typeof GOODS)[number]
export type Item = Good | 'wasser'
export const GEAR = ['jukebox', 'slot', 'tv', 'door', 'sign'] as const
export type Gear = (typeof GEAR)[number]
export const LURES = ['none', 'cards', 'music', 'roast', 'free'] as const
export type Lure = (typeof LURES)[number]
export const TRICKS = ['rumour', 'report', 'send'] as const
export type Trick = (typeof TRICKS)[number]
export type Occasion = 'quiet' | 'football' | 'heat' | 'payday' | 'funeral' | 'rain' | 'fete'

export type Mode = 'rivals' | 'crew'
export interface BzSettings {
  mode: Mode
  nights: number
  /** Landlords played by the computer (rivals only). */
  bots: number
}

export type Want =
  | { kind: 'item'; item: Good; from: number; until: number }
  /** One of the lines of that person; `flip` = the fitting answer stands second. */
  | { kind: 'talk'; line: number; flip: boolean; from: number; until: number }
  /** "Put it on the Deckel?" */
  | { kind: 'tab'; from: number; until: number }
  /** "A round for everybody!" */
  | { kind: 'round'; from: number; until: number }

export interface Guest {
  id: number
  who: string
  /** Stool, or -1 while standing at the door. */
  seat: number
  /** 0 storms off, 100 never wants to go home. */
  mood: number
  /** 0 sober, 100 asleep on the bar. */
  pegel: number
  /** Tonight's drinks, not paid yet. */
  tab: number
  want: Want | null
  /** When (in the night's time) the next wish comes, or at the door: when patience ends. */
  next: number
  asleep: boolean
  /** Sings until then. */
  song: number
}

export interface Fight {
  a: number
  b: number
  until: number
}
export type NoteKind = 'good' | 'bad' | 'say' | 'money'
export interface Note {
  id: number
  g: number | null
  kind: NoteKind
  /** Every phone puts the sentence together in its own language. */
  text: string
  /** Texts are names of guests. */
  vars?: Record<string, string | number>
}
export interface Night {
  /** Milliseconds since opening; runs in steps. */
  t: number
  occasion: Occasion
  guests: Guest[]
  queue: { who: string; at: number }[]
  /** 0 to 100, how loud it is right now. */
  noise: number
  /** 0 to 100, how close the neighbour is to calling the police. */
  heat: number
  fight: Fight | null
  closed: null | 'calls' | 'police'
  /** Reported by a rival: the neighbour is on edge. */
  watched: boolean
  /** How touchy the neighbour is tonight. Nobody knows. */
  nerves: number
  /** A rival sent Kare, with a few inside already. */
  sent: boolean
  notes: Note[]
  n: number
  sum: Sum
}
/** What a night came to. */
export interface Sum {
  taken: number
  tips: number
  /** Fines, damage, taxis. */
  lost: number
  /** Written on Deckel tonight. */
  owed: number
  /** Old Deckel paid back. */
  back: number
  guests: number
  happy: number
  angry: number
}

export interface Plan {
  buy: Record<Good, number>
  gear: Gear | null
  lure: Lure
  trick: { kind: Trick; target: number } | null
  ready: PlayerId[]
}
export interface Bar {
  id: number
  name: string
  /** Who stands behind the bar. Empty = the computer. */
  crew: PlayerId[]
  money: number
  stock: Record<Good, number>
  gear: Gear[]
  /** How much each regular likes it here, 0 to 100. */
  loyal: Record<string, number>
  /** Open Deckel from earlier nights. */
  debts: Record<string, number>
  plan: Plan
  night: Night | null
  last: (Sum & { closed: 'calls' | 'police'; occasion: Occasion; trick: string[] }) | null
  /** What somebody at the bar said about tomorrow. */
  heard: { who: string; occasion: Occasion } | null
  history: number[]
}

export interface Final {
  rows: { bar: number; money: number; debts: number; regulars: string[]; worth: number }[]
  /** Crew mode: what the landlord wanted. */
  goal: number | null
}
export interface Run {
  n: number
  mode: Mode
  nights: number
  day: number
  phase: 'day' | 'night' | 'final'
  startAt: number
  endsAt: number
  bars: Bar[]
  stools: number
  /** What it will be tonight (day) or is (night). Secret until the doors open. */
  occasion: Occasion
  /** One of the two it is. */
  maybe: [Occasion, Occasion]
  next: { occasion: Occasion; maybe: [Occasion, Occasion] }
  final: Final | null
}
export interface BzState extends PartyState {
  settings: BzSettings
  run: Run | null
  games: number
}

/** Another landlord's place, as seen through the window. */
export interface Glimpse {
  id: number
  name: string
  crew: PlayerId[]
  money: number
  gear: Gear[]
  regulars: string[]
  ready: boolean
  /** Guests inside and whether it is still open; null by day. */
  open: { guests: number; noise: number; closed: Night['closed'] } | null
}
export interface RunView extends Omit<Run, 'bars' | 'occasion' | 'next'> {
  /** null by day. */
  occasion: Occasion | null
  /** My own place; null for people who only watch. */
  bar: Bar | null
  street: Glimpse[]
}
export interface BzView extends PartyView {
  settings: BzSettings
  run: RunView | null
}

export type NightIntent =
  | { type: 'seat'; g: number; seat: number }
  | { type: 'serve'; g: number; item: Item }
  | { type: 'answer'; g: number; yes: boolean }
  | { type: 'home'; g: number }
  | { type: 'fight'; how: 'calm' | 'shot' | 'out' }
  | { type: 'close' }
export type DayIntent =
  | { type: 'buy'; good: Good; n: number }
  | { type: 'gear'; gear: Gear | null }
  | { type: 'lure'; lure: Lure }
  | { type: 'trick'; trick: Trick | null; target: number }
  | { type: 'ready'; on: boolean }
export type BzIntent =
  | NightIntent
  | DayIntent
  | { type: 'settings'; settings: Partial<BzSettings> }
  | { type: 'start' }
  | { type: 'skip' }
  | { type: 'lobby' }
