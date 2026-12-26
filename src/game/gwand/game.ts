// Gwand: a card duel between two clubs at the village fair, best of three
// rounds. The more "Gaudi" at your tables, the better. Everyone holds ten
// cards for the whole game, so the art is knowing when to pass. A lost round
// costs a trouser button; without buttons the Lederhosen come down.
//
// A room holds up to eight. Everybody plays at the same time, two at a table,
// and the Wirt (bot.ts) sits down with whoever is left over. One duel for each
// is a "heat"; after it the host calls the next one with new pairs, and the
// scores go on until the host closes the evening. Who is done may watch.
//
// rules.ts knows the card game, this file the evening around it. `think` also
// plays for anyone offline, too slow (`clock`) or skipped by the host.
import { defineParty, type Env, type PartyState, type PartyView, type PlayerId, shuffle } from '../party/party'
import { reject, think } from './bot'
import { VEREINE, type VereinId } from './cards'
import { deal, type Duel, keep, type Move, move, nextRound, other, type RoundEnd, type Seat, type Side, swap, winnerOf } from './rules'

export const WIRT = 'The Wirt'
export const CLOCKS = [0, 60, 120] as const
export interface Settings {
  /** Seconds per turn, 0 for no limit. */
  clock: number
}

/** `null` in `who` is the Wirt. */
export interface Table extends Duel {
  who: [PlayerId | null, PlayerId | null]
  /** Since when the current turn (or exchange, or round break) has been going on. */
  since: number
  endsAt: number | null
}
export interface Score {
  won: number
  played: number
}
interface Evening {
  heat: number
  tables: Table[]
  /** Pairs that already met, "a b" in order of id. */
  met: string[]
}

export interface GwandState extends PartyState {
  settings: Settings
  clubs: Record<PlayerId, VereinId>
  scores: Record<PlayerId, Score>
  evening: Evening | null
  /** Offline since. A short break must not cost a turn. */
  away: Record<PlayerId, number>
  /** Which table a player looks at, if it isn't their own. */
  watch: Record<PlayerId, number>
}

export type GwandIntent =
  | { type: 'settings'; settings: Partial<Settings> }
  | { type: 'club'; club: VereinId }
  | { type: 'start' }
  | { type: 'swap'; k: number }
  | { type: 'keep' }
  | Move
  /** Straight on after a round, without waiting for the break to end. */
  | { type: 'on' }
  | { type: 'watch'; table: number }
  /** Host: the Wirt makes the next move at this table. */
  | { type: 'skip'; table: number }
  /** Host: next heat, once all tables are done. */
  | { type: 'next' }
  | { type: 'lobby' }

/** One side as others see it: the hand and the deck are only numbers. */
export interface SideView extends Omit<Side, 'hand' | 'deck'> {
  handLeft: number
  deckLeft: number
  /** Still exchanging cards. */
  busy: boolean
}
export interface TableView extends Omit<Table, 'sides'> {
  id: number
  sides: [SideView, SideView]
  /** Your seat, or null if you only watch. */
  seat: Seat | null
  hand: Side['hand']
}
export interface TableLine {
  id: number
  who: Table['who']
  clubs: [VereinId, VereinId]
  buttons: [number, number]
  rounds: RoundEnd[]
  over: boolean
}
export interface GwandView extends PartyView {
  settings: Settings
  clubs: Record<PlayerId, VereinId>
  scores: Record<PlayerId, Score>
  heat: number
  /** The table you sit at or look at. */
  table: TableView | null
  tables: TableLine[]
  /** The table where you sit in this heat. */
  mine: number | null
}

/** The Wirt lets you see what he does. */
const THINK = 2200
/** After a heavy card there is more to look at. */
const THINK_LONG = 3400
/** How long someone may be gone before the Wirt takes over. */
const GONE = 12_000
export const BREAK = 9000
/** Against the Wirt there is a button to go on, so nobody has to read in a hurry. */
const BREAK_WIRT = 60_000
const SWAP_CLOCK = 60

const isId = (x: unknown): x is VereinId => VEREINE.some((v) => v === x)
const pairKey = (a: PlayerId, b: PlayerId) => [a, b].sort().join(' ')
const seatAt = (t: Table, id: PlayerId): Seat | null => (t.who[0] === id ? 0 : t.who[1] === id ? 1 : null)
const tableOf = (s: GwandState, id: PlayerId) => s.evening?.tables.findIndex((t) => seatAt(t, id) !== null) ?? -1

/** Pairs people who haven't met yet, the ones with most wins first. */
function pairs(s: GwandState, env: Env): [PlayerId, PlayerId | null][] {
  const met = s.evening?.met ?? []
  const left = shuffle(s.players.filter((p) => p.connected).map((p) => p.id), env.rng).sort((a, b) => (s.scores[b]?.won ?? 0) - (s.scores[a]?.won ?? 0))
  const out: [PlayerId, PlayerId | null][] = []
  if (left.length % 2) {
    // Whoever has had the Wirt least often gets him, from the bottom of the list.
    const times = (id: PlayerId) => met.filter((m) => m === pairKey(id, WIRT)).length
    const fewest = Math.min(...left.map(times))
    const i = left.map(times).lastIndexOf(fewest)
    out.push([left.splice(i, 1)[0], null])
  }
  while (left.length) {
    const a = left.shift()!
    const times = left.map((b) => met.filter((m) => m === pairKey(a, b)).length)
    out.unshift([a, left.splice(times.indexOf(Math.min(...times)), 1)[0]])
  }
  return out
}

/** Notes when the turn began, and until when it may last. */
function clocked(s: GwandState, t: Table, env: Env): Table {
  const alone = t.who.includes(null) && t.who.some((id) => id && s.away[id] === undefined)
  const ms = t.phase === 'round' ? (alone ? BREAK_WIRT : BREAK) : s.settings.clock * 1000 * (t.phase === 'swap' ? SWAP_CLOCK / 60 : 1)
  return { ...t, since: env.now, endsAt: t.phase === 'over' || !ms ? null : env.now + ms }
}

function heat(s: GwandState, env: Env): GwandState {
  const list = pairs(s, env)
  if (!list.length) return s
  const tables = list.map(([a, b]) => {
    const club = (id: PlayerId | null): VereinId => (id && s.clubs[id]) || VEREINE[Math.floor(env.rng() * VEREINE.length)]
    return clocked(s, { ...deal([club(a), club(b)], env), who: [a, b], since: 0, endsAt: null }, env)
  })
  const met = [...(s.evening?.met ?? []), ...list.map(([a, b]) => pairKey(a, b ?? WIRT))].slice(-60)
  return { ...s, watch: {}, evening: { heat: (s.evening?.heat ?? 0) + 1, tables, met } }
}

/** Puts a changed table back, restarts its clock if the turn moved on, and books the result. */
function put(s: GwandState, i: number, d: Duel, env: Env): GwandState {
  const old = s.evening!.tables[i]
  if (d === old) return s
  let t = { ...old, ...d }
  const swapping = t.phase === 'swap'
  if (!swapping && (t.phase !== old.phase || t.n !== old.n || t.round !== old.round)) t = clocked(s, t, env)
  const scores = { ...s.scores }
  if (t.phase === 'over' && old.phase !== 'over') {
    const w = winnerOf(t)
    t.who.forEach((id, seat) => {
      if (!id) return
      const { won, played } = scores[id] ?? { won: 0, played: 0 }
      scores[id] = { won: won + (w === seat ? 1 : 0), played: played + 1 }
    })
  }
  return { ...s, scores, evening: { ...s.evening!, tables: s.evening!.tables.map((x, j) => (j === i ? t : x)) } }
}

/** The Wirt does whatever is due in this seat. */
function wirt(t: Table, seat: Seat, env: Env): Duel {
  if (t.phase === 'swap') {
    const k = reject(t, seat)
    return k === null ? keep(t, seat) : swap(t, seat, k, env)
  }
  return t.phase === 'play' ? move(t, seat, think(t, seat, env), env) : nextRound(t, env)
}

function tickTable(s: GwandState, i: number, env: Env): GwandState {
  const t = s.evening!.tables[i]
  if (t.phase === 'over') return s
  if (t.phase === 'round') return t.endsAt !== null && env.now >= t.endsAt ? put(s, i, nextRound(t, env), env) : s
  const late = t.endsAt !== null && env.now >= t.endsAt
  // The grace is for the break, not for every turn: after it he plays at his usual pace.
  const gone = (id: PlayerId | null) => !!id && s.away[id] !== undefined && env.now - s.away[id] >= GONE
  if (t.phase === 'swap') {
    let d: Duel = t
    for (const seat of [0, 1] as const)
      while (d.phase === 'swap' && d.sides[seat].swaps >= 0 && (!t.who[seat] || late || gone(t.who[seat]))) {
        // Whoever ran out of time keeps what they have; only the Wirt and those who left get the Wirt's choice.
        const k = late && t.who[seat] ? null : reject(d, seat)
        d = k === null ? keep(d, seat) : swap(d, seat, k, env)
      }
    return put(s, i, d, env)
  }
  const who = t.who[t.turn]
  const last = t.log[t.log.length - 1]
  const heavy = !!last && (!!last.hit?.length || !!last.along || !!last.other || last.what === 'leader')
  const due = late || ((!who || gone(who)) && env.now - t.since >= (heavy ? THINK_LONG : THINK))
  return due ? put(s, i, wirt(t, t.turn, env), env) : s
}

const lineOf = (t: Table, id: number): TableLine => ({
  id,
  who: t.who,
  clubs: [t.sides[0].verein, t.sides[1].verein],
  buttons: [t.sides[0].buttons, t.sides[1].buttons],
  rounds: t.rounds,
  over: t.phase === 'over',
})

function tableView(t: Table, id: number, me: PlayerId): TableView {
  const seat = seatAt(t, me)
  const side = ({ hand, deck, ...open }: Side): SideView => ({
    ...open,
    handLeft: hand.length,
    deckLeft: deck.length,
    busy: t.phase === 'swap' && open.swaps >= 0,
    // How many cards the others exchanged is their business.
    swaps: 0,
  })
  const sides: [SideView, SideView] = [side(t.sides[0]), side(t.sides[1])]
  if (seat !== null) sides[seat].swaps = t.sides[seat].swaps
  return { ...t, id, sides, seat, hand: seat === null ? [] : t.sides[seat].hand }
}

export const allOver = (s: GwandState) => !!s.evening && s.evening.tables.every((t) => t.phase === 'over')

export const game = defineParty<GwandState, GwandView, GwandIntent>({
  id: 'gwand',
  min: 1,
  max: 8,
  create: () => ({ settings: { clock: 120 }, clubs: {}, scores: {}, evening: null, away: {}, watch: {} }),

  intent: (s, by, i, env) => {
    const host = by === s.hostId
    switch (i.type) {
      case 'settings': {
        const clock = CLOCKS.find((c) => c === i.settings?.clock)
        return host && !s.evening && clock !== undefined && clock !== s.settings.clock ? { ...s, settings: { clock } } : s
      }
      case 'club':
        // Any time: it counts from the next duel on.
        return isId(i.club) && s.clubs[by] !== i.club ? { ...s, clubs: { ...s.clubs, [by]: i.club } } : s
      case 'start':
        return host && !s.evening ? heat({ ...s, scores: {} }, env) : s
      case 'next':
        return host && allOver(s) ? heat(s, env) : s
      case 'lobby':
        return host && s.evening ? { ...s, evening: null, watch: {} } : s
      case 'watch': {
        const { tables } = s.evening ?? { tables: [] }
        const own = tableOf(s, by)
        // Nobody studies the neighbours during their own duel.
        if (!Number.isInteger(i.table) || !tables[i.table] || (own >= 0 && tables[own].phase !== 'over') || s.watch[by] === i.table) return s
        return { ...s, watch: { ...s.watch, [by]: i.table } }
      }
      case 'skip': {
        const t = Number.isInteger(i.table) ? s.evening?.tables[i.table] : undefined
        if (!host || !t || t.phase === 'over') return s
        const seat = t.phase === 'swap' ? ([0, 1] as const).find((x) => t.sides[x].swaps >= 0)! : t.turn
        return put(s, i.table, wirt(t, seat, env), env)
      }
    }
    const at = tableOf(s, by)
    if (at < 0) return s
    const t = s.evening!.tables[at]
    const seat = seatAt(t, by)!
    switch (i.type) {
      case 'swap':
        return put(s, at, swap(t, seat, i.k, env), env)
      case 'keep':
        return put(s, at, keep(t, seat), env)
      case 'play':
      case 'leader':
      case 'pass':
        return put(s, at, move(t, seat, i, env), env)
      case 'on':
        // Against the Wirt nobody else needs the break.
        return t.who[other(seat)] === null ? put(s, at, nextRound(t, env), env) : s
      default:
        return s
    }
  },

  tick: (s, env) => (s.evening ? s.evening.tables.reduce((x, _, i) => tickTable(x, i, env), s) : s),

  inRound: (s, id) => {
    const at = tableOf(s, id)
    return at >= 0 && s.evening!.tables[at].phase !== 'over'
  },

  // Their seat goes to the Wirt, so the other one can finish.
  removed: (s, id) => {
    const drop = <T,>(r: Record<PlayerId, T>) => Object.fromEntries(Object.entries(r).filter(([k]) => k !== id)) as Record<PlayerId, T>
    const evening = s.evening && {
      ...s.evening,
      tables: s.evening.tables.map((t) => (seatAt(t, id) === null ? t : { ...t, who: t.who.map((w) => (w === id ? null : w)) as Table['who'] })),
    }
    return { ...s, evening, clubs: drop(s.clubs), scores: drop(s.scores), away: drop(s.away), watch: drop(s.watch) }
  },

  roster: (s, env) => {
    const away: Record<PlayerId, number> = {}
    for (const p of s.players) if (!p.connected) away[p.id] = s.away[p.id] ?? env.now
    return { ...s, away }
  },

  view: (s, me) => {
    const tables = s.evening?.tables ?? []
    const own = tableOf(s, me)
    const free = own < 0 || tables[own].phase === 'over'
    const at = free && s.watch[me] !== undefined && tables[s.watch[me]] ? s.watch[me] : own >= 0 ? own : 0
    return {
      settings: s.settings,
      clubs: s.clubs,
      scores: s.scores,
      heat: s.evening?.heat ?? 0,
      table: tables[at] ? tableView(tables[at], at, me) : null,
      tables: tables.map(lineOf),
      mine: own >= 0 ? own : null,
    }
  },
})
