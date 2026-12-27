// Bockerlbahn: Bavaria around 1880, and everybody wants to be the railway king. Two to five
// railways; the computer runs the empty ones and covers for whoever is away.
//
// One year: `plan`: everybody draws track and sends trains at the same time, in secret, with
// a clock. `show`: all plans happen at once, and the screens play it back from `since`.
// After the last year: `over`, where every line is lit up in turn and the richest one wins.
//
// rules.ts knows what a year does, bot.ts makes plans, land.ts is the map, and this file is
// the room around it. Half-finished plans go to the host as well, stroke by stroke: they
// survive a reload, and count if the clock runs out. Nobody else gets to see them.
// Nothing here is fast, so the game works over the relays too.
import { defineParty, type Env, type PartyState, type PartyView, pick, type PlayerId, shuffle } from '../party/party'
import { plan as think, STYLES, type Temper, TEMPERS } from './bot'
import { check, create, type Game, nothing, over, type Plan, ranking, resolve, tidy } from './rules'

export const YEARS = [6, 8, 10] as const
export const CLOCKS = [0, 90, 150] as const
export const MOST = 5
export const DIRECTORS = ['Huber', 'Edlmayr', 'Stoll', 'Lenz', 'Wimmer', 'Zenz'] as const
/** The year on the calendar in which it all begins. */
export const FIRST = 1880

export interface Settings {
  years: number
  /** Seconds to plan, 0 for no limit. */
  clock: number
  /** Railways run by the computer. */
  bots: number
}
export interface Chair {
  /** null: the computer. */
  id: PlayerId | null
  name: string
}
export type Phase = 'plan' | 'show' | 'over'
interface Round {
  n: number
  chairs: (Chair & { temper: Temper })[]
  game: Game
  phase: Phase
  since: number
  endsAt: number | null
  /** What each seat has planned so far this year. */
  plans: (Plan | null)[]
  /** Done planning, or done watching. */
  ready: boolean[]
}
interface Common {
  settings: Settings
  /** Games won. */
  wins: Record<PlayerId, number>
}
export interface BkState extends PartyState, Common {
  round: Round | null
  /** Offline since. */
  away: Record<PlayerId, number>
}
export interface TableView extends Game {
  round: number
  phase: Phase
  since: number
  endsAt: number | null
  me: number | null
  chairs: (Chair & { ready: boolean; away: boolean })[]
  /** One's own, for coming back after a reload. */
  plan: Plan | null
}
export interface BkView extends PartyView, Common {
  table: TableView | null
}
export type BkIntent =
  | { type: 'settings'; settings: Partial<Settings> }
  | { type: 'start' }
  /** `year` says which year it was drawn for: a plan that comes too late must not count for the next one. */
  | { type: 'plan'; year: number; plan: Plan; ready: boolean }
  /** Seen enough of this year. */
  | { type: 'next'; year: number }
  /** Host: go on without waiting. */
  | { type: 'skip' }
  | { type: 'lobby' }

/** So long somebody may be offline before nobody waits for them. */
const GONE = 8000
/** The longest anybody can keep looking at last year. */
const LOOK = 90_000

const put = <T,>(list: T[], at: number, x: T) => list.map((old, i) => (i === at ? x : old))
const seatOf = (s: BkState, id: PlayerId) => s.round?.chairs.findIndex((c) => c.id === id) ?? -1

function planning(s: BkState, r: Round, env: Env): BkState {
  const { clock } = s.settings
  // The first line takes the longest to think about.
  const time = clock && (clock + (r.game.year === 1 ? 60 : 0)) * 1000
  return { ...s, round: { ...r, phase: 'plan', since: env.now, endsAt: time ? env.now + time : null, plans: r.chairs.map(() => null), ready: r.chairs.map(() => false) } }
}

function start(s: BkState, env: Env): BkState {
  const people = s.players.filter((p) => p.connected)
  const bots = Math.min(MOST - people.length, Math.max(s.settings.bots, 2 - people.length))
  const names = shuffle(DIRECTORS, env.rng), tempers = shuffle(TEMPERS, env.rng)
  const chairs = shuffle<Round['chairs'][number]>([
    ...people.map((p) => ({ id: p.id, name: p.name, temper: 'steady' as const })),
    ...Array.from({ length: bots }, (_, i) => ({ id: null, name: names[i], temper: tempers[i % tempers.length] })),
  ], env.rng)
  const game = create(chairs.length, s.settings.years, env.rng)
  return planning(s, { n: (s.round?.n ?? 0) + 1, chairs, game, phase: 'plan', since: 0, endsAt: null, plans: [], ready: [] }, env)
}

const empty = (p: Plan | null) => !p || (!p.track.length && !p.runs.length && !p.buy)

/** Everybody is done or out of time: the year happens. */
function happen(s: BkState, env: Env): BkState {
  const r = s.round!
  const plans = r.chairs.map((c, i) => {
    // Whoever said "done" with nothing planned is saving up. Whoever never got to it is covered for.
    if (r.ready[i] || !empty(r.plans[i])) return r.plans[i] ?? nothing()
    return think(r.game, i, STYLES[c.temper], env.rng)
  })
  const game = resolve(r.game, plans, env.rng)
  return { ...s, round: { ...r, game, phase: 'show', since: env.now, endsAt: env.now + LOOK, plans: r.chairs.map(() => null), ready: r.chairs.map(() => false) } }
}

function onward(s: BkState, env: Env): BkState {
  const r = s.round!
  if (!over(r.game)) return planning(s, r, env)
  const { id } = r.chairs[ranking(r.game)[0].seat]
  return { ...s, wins: id ? { ...s.wins, [id]: (s.wins[id] ?? 0) + 1 } : s.wins, round: { ...r, phase: 'over', since: env.now, endsAt: null } }
}
const step = (s: BkState, env: Env) => (s.round!.phase === 'plan' ? happen(s, env) : onward(s, env))

export const game = defineParty<BkState, BkView, BkIntent>({
  id: 'bockerl',
  min: 1,
  max: MOST,
  create: () => ({ settings: { years: 8, clock: 150, bots: 2 }, wins: {}, round: null, away: {} }),

  intent: (s, by, i, env) => {
    const host = by === s.hostId, r = s.round, running = !!r && r.phase !== 'over'
    switch (i.type) {
      case 'settings': {
        if (!host || running || !i.settings || typeof i.settings !== 'object') return s
        const ok = (list: readonly number[], x: unknown, old: number) => (list.includes(x as number) ? (x as number) : old)
        const next = { years: ok(YEARS, i.settings.years, s.settings.years), clock: ok(CLOCKS, i.settings.clock, s.settings.clock), bots: ok([0, 1, 2, 3], i.settings.bots, s.settings.bots) }
        return JSON.stringify(next) === JSON.stringify(s.settings) ? s : { ...s, settings: next }
      }
      case 'start':
        return host && !running ? start(s, env) : s
      case 'lobby':
        return host && r ? { ...s, round: null } : s
      case 'skip':
        return host && running ? step(s, env) : s
      case 'plan': {
        const seat = seatOf(s, by)
        if (!r || r.phase !== 'plan' || seat < 0 || i.year !== r.game.year) return s
        const p = tidy(i.plan), ready = i.ready === true
        if (!p || check(r.game, seat, p)) return s
        if (ready === r.ready[seat] && JSON.stringify(p) === JSON.stringify(r.plans[seat])) return s
        return { ...s, round: { ...r, plans: put(r.plans, seat, p), ready: put(r.ready, seat, ready) } }
      }
      case 'next': {
        const seat = seatOf(s, by)
        // `year` is the one that is over; the game already counts the next.
        if (!r || r.phase !== 'show' || seat < 0 || r.ready[seat] || i.year !== r.game.year - 1) return s
        return { ...s, round: { ...r, ready: put(r.ready, seat, true) } }
      }
      default:
        return s
    }
  },

  tick: (s, env) => {
    const r = s.round
    if (!r || r.phase === 'over') return s
    const waiting = r.chairs.some((c, i) => c.id !== null && !r.ready[i] && !(s.away[c.id] !== undefined && env.now - s.away[c.id] > GONE))
    return !waiting || (r.endsAt !== null && env.now >= r.endsAt) ? step(s, env) : s
  },

  inRound: (s, id) => !!s.round && s.round.phase !== 'over' && seatOf(s, id) >= 0,

  removed: (s, id, env) => {
    const { [id]: _, ...wins } = s.wins, { [id]: __, ...away } = s.away
    // The computer takes the railway over, with whatever temper it brings along.
    return { ...s, wins, away, round: s.round && { ...s.round, chairs: s.round.chairs.map((c) => (c.id === id ? { ...c, id: null, temper: pick(TEMPERS, env.rng) } : c)) } }
  },

  roster: (s, env) => {
    const away: Record<PlayerId, number> = {}
    for (const p of s.players) if (!p.connected) away[p.id] = s.away[p.id] ?? env.now
    return { ...s, away }
  },

  view: (s, me) => {
    const r = s.round
    if (!r) return { settings: s.settings, wins: s.wins, table: null }
    const i = seatOf(s, me)
    return {
      settings: s.settings,
      wins: s.wins,
      table: {
        ...r.game,
        round: r.n,
        phase: r.phase,
        since: r.since,
        endsAt: r.endsAt,
        me: i < 0 ? null : i,
        chairs: r.chairs.map((c, k) => {
          const p = s.players.find((p) => p.id === c.id)
          return { id: c.id, name: p?.name ?? c.name, ready: c.id === null || r.ready[k], away: c.id !== null && !p?.connected }
        }),
        plan: i < 0 ? null : r.plans[i],
      },
    }
  },
})
