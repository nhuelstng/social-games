// Eisstock: Bavarian curling on a frozen lake. Everybody slides their Stöcke towards the
// Daube, a small block in the middle of the house. Whoever lies nearest when all are
// thrown gets 3 points, and 2 for each further Stock before the first of somebody else.
//
// A game is a few ends (`Kehren`): aim → slide → aim → … → count → next end → … → over.
// After every throw it is the turn of whoever does NOT lie best, as on the real ice, so
// one side may have to throw several times in a row (`nextSide`).
//
// Only the throw goes over the wire. ice.ts works out the slide from it, the same on every
// device; the host does so at once and what it gets is what counts. `slide` holds what
// everybody needs to watch it. No live channel is needed, so the relay detour is fine.
//
// Whoever isn't throwing has a broom: one tap per throw makes a strip of ice faster.
// That helps your own side and makes the others overshoot. A throw says how many sweeps
// its thrower had seen (`seen`), later ones don't count, so nobody is swept at from behind.
//
// The computer throws for its own seats, for whoever is offline, and when the clock runs out.
import { defineParty, type Env, type PartyState, type PartyView, type PlayerId, shuffle } from '../party/party'
import { botShot, type Level, LEVELS, legal } from './bot'
import { distance, DT, inHouse, type Lay, type Point, round, type Shot, Slide, standing } from './ice'
import { CROSS, type Rink, RINKS, rinkOf } from './rinks'

export const MODES = ['teams', 'each'] as const
export type Mode = (typeof MODES)[number]
export const ENDS = [3, 6, 9] as const
export const CLOCKS = [15, 25, 45] as const
export const MOST = 8
/** Computer players. */
export const LOCALS = ['Schorsch', 'Resi', 'Xaver', 'Vroni', 'Girgl', 'Zenzi', 'Beni', 'Walli'] as const
/** What people shout. The words are in the UI. */
export const SHOUTS = 4

export interface Settings {
  rink: string
  mode: Mode
  /** Computer players to join in. Somebody always has to be the opponent. */
  bots: number
  level: Level
  ends: number
  /** Seconds per throw. */
  clock: number
}
export interface Seat {
  /** null: the computer. */
  id: PlayerId | null
  name: string
  side: number
  /** Nearest throw to the Daube, in cm. */
  near: number | null
  /** Other people's Stöcke sent off the ice or out of the house. */
  away: number
  /** Ducks startled. */
  ducks: number
}
export interface Turn {
  /** Counts all throws of the game. */
  n: number
  seat: number
  wind: number
  sweeps: (Point & { seat: number })[]
  since: number
  endsAt: number
  /** When the computer throws, if it is its turn. */
  botAt: number
}
export interface SlideOf {
  n: number
  seat: number
  id: number
  before: Lay
  shot: Shot
  wind: number
  sweeps: Point[]
  at: number
  ms: number
}
export interface Match {
  n: number
  rink: string
  mode: Mode
  level: Level
  ends: number
  clock: number
  seats: Seat[]
  sides: number
  /** Stöcke per side and end. */
  each: number
  /** This end, from 1. More than `ends`: the tie-break. */
  end: number
  opener: number
  stage: 'aim' | 'slide' | 'count' | 'over'
  lay: Lay
  /** Stöcke every side still has in this end. */
  left: number[]
  /** Throws per side in the whole game, so that everybody on it takes turns. */
  thrown: number[]
  turn: Turn
  slide: SlideOf | null
  /** Slide or count: when it goes on. */
  until: number
  /** Points per end, per side. */
  tally: number[][]
}
export interface Shout {
  n: number
  by: PlayerId
  k: number
  at: number
}
interface Common {
  settings: Settings
  /** Chosen team; the others are spread evenly. */
  teams: Record<PlayerId, number>
  wins: Record<PlayerId, number>
  match: Match | null
  shouts: Shout[]
}
export interface EsState extends PartyState, Common {
  away: Record<PlayerId, number>
}
export interface EsView extends PartyView, Common {}

export type EsIntent =
  | { type: 'settings'; settings: Partial<Settings> }
  | { type: 'team'; team: number }
  | { type: 'start' }
  | { type: 'throw'; n: number; seen: number; shot: Shot }
  | { type: 'sweep'; n: number; x: number; y: number }
  | { type: 'shout'; k: number }
  /** Host: the computer throws, or on to the next end. */
  | { type: 'skip' }
  | { type: 'lobby' }

const GONE = 6000
/** After everything has stopped, before the next one steps up. */
const PAUSE = 1300
const COUNT_MS = 8000
/** The computer takes its time, so that people can get a sweep in. */
const BOT_MS = 2600
/** The throw may arrive a bit after the clock. */
const GRACE = 900

export const sum = (m: Match): number[] => Array.from({ length: m.sides }, (_, i) => m.tally.reduce((a, t) => a + t[i], 0))
/** Who has the most; several if it is a draw. */
export const leaders = (m: Match): number[] => {
  const s = sum(m), top = Math.max(...s)
  return s.flatMap((x, i) => (x === top ? [i] : []))
}
export const seatOf = (m: Match, id: PlayerId) => m.seats.findIndex((s) => s.id === id)
export const stocksEach = (sides: number, mode: Mode) => (mode === 'teams' ? 4 : sides <= 2 ? 4 : sides === 3 ? 3 : sides <= 6 ? 2 : 1)
/** About how long a game takes, for the lobby. */
export const minutes = (sides: number, mode: Mode, ends: number) => Math.round((ends * (stocksEach(sides, mode) * sides * 14 + 10)) / 60)

/** Which team each player in the room is on. */
export function teamsOf(s: Pick<EsState, 'players' | 'teams'>): Record<PlayerId, number> {
  const out: Record<PlayerId, number> = {}, n = [0, 0]
  for (const p of s.players) if (Object.hasOwn(s.teams, p.id)) n[(out[p.id] = s.teams[p.id])]++
  for (const p of s.players) if (!Object.hasOwn(out, p.id)) n[(out[p.id] = n[1] < n[0] ? 1 : 0)]++
  return out
}
/** Sides of a game that would start now. */
export const sidesFor = (people: number, s: Settings) => (s.mode === 'teams' ? 2 : Math.min(MOST, Math.max(2, people + s.bots)))

const empty = (name: string, id: PlayerId | null, side: number): Seat => ({ id, name, side, near: null, away: 0, ducks: 0 })

function start(s: EsState, env: Env): EsState {
  const people = s.players.filter((p) => p.connected), { settings } = s, teams = teamsOf(s)
  const names = shuffle(LOCALS.filter((n) => !people.some((p) => p.name === n)), env.rng), seats: Seat[] = []
  if (settings.mode === 'teams') {
    const n = [0, 0]
    for (const p of people) seats.push(empty(p.name, p.id, teams[p.id])), n[teams[p.id]]++
    // A full room, all on one side: somebody has to be the opponent.
    if (seats.length === MOST && (!n[0] || !n[1])) seats[MOST - 1].side = n[0] ? 1 : 0, n[n[0] ? 1 : 0]++
    for (let i = 0; seats.length < MOST && (i < settings.bots || !n[0] || !n[1]); i++) {
      const side = n[1] < n[0] ? 1 : 0
      n[side]++
      seats.push(empty(names[i], null, side))
    }
  } else {
    people.forEach((p) => seats.push(empty(p.name, p.id, seats.length)))
    for (let i = 0; seats.length < sidesFor(people.length, settings); i++) seats.push(empty(names[i], null, seats.length))
  }
  const sides = settings.mode === 'teams' ? 2 : seats.length
  const m: Match = {
    n: (s.match?.n ?? 0) + 1, rink: settings.rink, mode: settings.mode, level: settings.level, ends: settings.ends, clock: settings.clock,
    seats, sides, each: stocksEach(sides, settings.mode), end: 0, opener: Math.floor(env.rng() * sides), stage: 'aim', lay: { daube: { x: 0, y: CROSS }, stocks: [], duck: null },
    left: [], thrown: Array.from({ length: sides }, () => 0), turn: { n: 0, seat: 0, wind: 0, sweeps: [], since: 0, endsAt: 0, botAt: 0 }, slide: null, until: 0, tally: [],
  }
  return { ...s, shouts: [], match: nextEnd(m, env) }
}

function nextEnd(m: Match, env: Env): Match {
  const rink = rinkOf(m.rink), opener = m.end ? (m.opener + 1) % m.sides : m.opener
  const next: Match = {
    ...m, end: m.end + 1, opener, left: Array.from({ length: m.sides }, () => m.each),
    lay: { daube: { x: 0, y: CROSS }, stocks: [], duck: rink.duck ? duckSpot(rink, env.rng) : null },
  }
  return turnOf(next, opener, env)
}
function duckSpot(rink: Rink, rng: () => number): Point {
  for (;;) {
    const p = { x: round((rng() * 2 - 1) * 1.2, 100), y: round(7 + rng() * 9, 100) }
    if (rink.posts.every((q) => distance(p, q) > q.r + 0.5)) return p
  }
}

function turnOf(m: Match, side: number, env: Env): Match {
  const crew = m.seats.flatMap((s, i) => (s.side === side ? [i] : [])), w = rinkOf(m.rink).wind
  return {
    ...m, stage: 'aim',
    turn: {
      n: m.turn.n + 1, seat: crew[m.thrown[side] % crew.length], wind: round((env.rng() * 2 - 1) * 100 * w), sweeps: [],
      since: env.now, endsAt: env.now + m.clock * 1000, botAt: env.now + BOT_MS + env.rng() * 1800,
    },
  }
}

/** After a throw: the next one round the circle who has Stöcke and doesn't lie best. -1: all thrown. */
export function nextSide(left: readonly number[], from: number, best: number): number {
  const round = left.map((_, i) => (from + 1 + i) % left.length).filter((i) => left[i] > 0)
  return round.find((i) => i !== best) ?? round[0] ?? -1
}

function throwIt(m: Match, shot: Shot, seen: number, env: Env): Match {
  // Throws of this end so far; a Stock that left the ice doesn't free its number.
  const { turn } = m, seat = m.seats[turn.seat], nth = m.each * m.sides - m.left.reduce((a, b) => a + b, 0)
  const slide: SlideOf = { n: turn.n, seat: turn.seat, id: nth, before: m.lay, shot, wind: turn.wind, sweeps: turn.sweeps.slice(0, seen).map(({ x, y }) => ({ x, y })), at: env.now, ms: 0 }
  const run = replay(m, slide).run(), lay = run.lay()
  slide.ms = Math.round(run.steps * DT * 1000)
  const own = lay.stocks.find((s) => s.id === nth), near = own ? Math.round(distance(own, lay.daube) * 100) : null
  const gone = m.lay.stocks.filter((s) => s.side !== seat.side && inHouse(s) && !lay.stocks.some((t) => t.id === s.id && inHouse(t))).length
  const seats = m.seats.map((s, i) => i !== turn.seat ? s : {
    ...s, near: near === null ? s.near : Math.min(near, s.near ?? near), away: s.away + gone, ducks: s.ducks + (m.lay.duck && !lay.duck ? 1 : 0),
  })
  const plus = (list: number[], d: number) => list.map((x, i) => (i === seat.side ? x + d : x))
  return { ...m, stage: 'slide', seats, lay, slide, left: plus(m.left, -1), thrown: plus(m.thrown, 1), until: env.now + slide.ms + PAUSE }
}
/** The slide as everybody sees it. */
export const replay = (m: Pick<Match, 'rink' | 'seats'>, s: SlideOf): Slide =>
  new Slide(rinkOf(m.rink), { lay: s.before, shot: s.shot, id: s.id, side: m.seats[s.seat].side, seat: s.seat, wind: s.wind, sweeps: s.sweeps })

function goOn(s: EsState, m: Match, env: Env): EsState {
  if (m.stage === 'slide') {
    const st = standing(m.lay, m.sides), next = nextSide(m.left, m.seats[m.slide!.seat].side, st.best)
    if (next >= 0) return { ...s, match: turnOf(m, next, env) }
    return { ...s, match: { ...m, stage: 'count', until: env.now + COUNT_MS, tally: [...m.tally, st.points] } }
  }
  // Level after the last end: one more, and if that settles nothing it is a draw.
  if (m.end < m.ends || (m.end === m.ends && leaders(m).length > 1)) return { ...s, match: nextEnd(seatLate(s, m), env) }
  const won = leaders(m), wins = { ...s.wins }
  if (won.length === 1) for (const x of m.seats) if (x.id && x.side === won[0]) wins[x.id] = (wins[x.id] ?? 0) + 1
  return { ...s, wins, match: { ...m, stage: 'over' } }
}
/** Whoever came late takes over from the computer or joins the smaller team at the next end. */
function seatLate(s: EsState, m: Match): Match {
  let seats = m.seats
  for (const p of s.players) {
    if (!p.connected || seats.some((x) => x.id === p.id)) continue
    const count = (side: number) => seats.filter((x) => x.side === side).length
    const free = seats.findIndex((x) => x.id === null)
    if (free >= 0) seats = seats.map((x, i) => (i === free ? empty(p.name, p.id, x.side) : x))
    else if (m.mode === 'teams' && seats.length < MOST) seats = [...seats, empty(p.name, p.id, count(1) < count(0) ? 1 : 0)]
  }
  return seats === m.seats ? m : { ...m, seats }
}

/** The host's own look at the throw before it counts. */
function shotFrom(x: unknown): Shot | null {
  const s = x as Shot | null
  return s && typeof s === 'object' && [s.a, s.p, s.w].every(Number.isFinite) ? legal({ a: s.a, p: s.p, w: s.w }) : null
}
const computer = (m: Match, env: Env, level = m.level): Match => {
  const { turn } = m, { side } = m.seats[turn.seat]
  const left = m.left.reduce((a, b, i) => (i === side ? a : a + b), 0)
  const shot = botShot({ rink: rinkOf(m.rink), lay: m.lay, sides: m.sides, side, seat: turn.seat, wind: turn.wind, sweeps: turn.sweeps, left }, level, env.rng)
  return throwIt(m, shot, turn.sweeps.length, env)
}

export const game = defineParty<EsState, EsView, EsIntent>({
  id: 'eisstock',
  min: 1,
  max: MOST,
  create: () => ({ settings: { rink: RINKS[0].id, mode: 'teams', bots: 0, level: 'normal', ends: 6, clock: 25 }, teams: {}, wins: {}, match: null, shouts: [], away: {} }),

  intent: (s, by, i, env) => {
    const host = by === s.hostId, m = s.match, running = !!m && m.stage !== 'over'
    const set = (match: Match) => ({ ...s, match })
    switch (i.type) {
      case 'settings': {
        if (!host || running || !i.settings || typeof i.settings !== 'object') return s
        const ok = <T,>(list: readonly T[], x: unknown, old: T) => (list.includes(x as T) ? (x as T) : old), old = s.settings, x = i.settings
        const next: Settings = {
          rink: ok(RINKS.map((r) => r.id), x.rink, old.rink), mode: ok(MODES, x.mode, old.mode), bots: ok([0, 1, 2, 3], x.bots, old.bots),
          level: ok(LEVELS, x.level, old.level), ends: ok<number>(ENDS, x.ends, old.ends), clock: ok<number>(CLOCKS, x.clock, old.clock),
        }
        return JSON.stringify(next) === JSON.stringify(old) ? s : { ...s, settings: next }
      }
      case 'team':
        // Everybody else stays where they are, even if they never chose.
        return !running && (i.team === 0 || i.team === 1) && teamsOf(s)[by] !== i.team ? { ...s, teams: { ...teamsOf(s), [by]: i.team } } : s
      case 'start':
        return host && !running ? start(s, env) : s
      case 'lobby':
        return host && m ? { ...s, match: null, shouts: [] } : s
      case 'skip':
        if (!host || !running) return s
        return m.stage === 'aim' ? set(computer(m, env)) : goOn(s, m, env)
      case 'throw': {
        const shot = shotFrom(i.shot)
        if (!running || m.stage !== 'aim' || i.n !== m.turn.n || m.seats[m.turn.seat].id !== by || !shot) return s
        return set(throwIt(m, shot, Number.isInteger(i.seen) ? Math.max(0, i.seen) : 0, env))
      }
      case 'sweep': {
        if (!running || m.stage !== 'aim' || i.n !== m.turn.n || !Number.isFinite(i.x) || !Number.isFinite(i.y)) return s
        const seat = seatOf(m, by), { turn } = m, rink = rinkOf(m.rink)
        if (seat < 0 || seat === turn.seat || turn.sweeps.some((w) => w.seat === seat)) return s
        if (i.x < -rink.half || i.x > rink.half || i.y < 2 || i.y > rink.end) return s
        return set({ ...m, turn: { ...turn, sweeps: [...turn.sweeps, { x: round(i.x, 100), y: round(i.y, 100), seat }] } })
      }
      case 'shout': {
        if (!running || !Number.isInteger(i.k) || i.k < 0 || i.k >= SHOUTS || s.shouts.some((x) => x.by === by && env.now - x.at < 1500)) return s
        return { ...s, shouts: [...s.shouts.slice(-3), { n: (s.shouts.at(-1)?.n ?? 0) + 1, by, k: i.k, at: env.now }] }
      }
      default:
        return s
    }
  },

  tick: (s, env) => {
    const m = s.match
    if (!m || m.stage === 'over') return s
    if (m.stage !== 'aim') return env.now >= m.until ? goOn(s, m, env) : s
    const { id } = m.seats[m.turn.seat], since = id === null ? 0 : s.away[id]
    const absent = since !== undefined && env.now - since > GONE
    if (absent && env.now > m.turn.botAt) return { ...s, match: computer(m, env) }
    // Whoever dawdles gets a throw, but not a good one.
    return env.now > m.turn.endsAt + GRACE ? { ...s, match: computer(m, env, 'easy') } : s
  },

  inRound: (s, id) => !!s.match && s.match.stage !== 'over' && seatOf(s.match, id) >= 0,

  removed: (s, id) => {
    const { [id]: _, ...wins } = s.wins, { [id]: __, ...away } = s.away, { [id]: ___, ...teams } = s.teams
    return { ...s, wins, away, teams, shouts: s.shouts.filter((x) => x.by !== id), match: s.match && { ...s.match, seats: s.match.seats.map((x) => (x.id === id ? { ...x, id: null } : x)) } }
  },

  roster: (s, env) => {
    const away: Record<PlayerId, number> = {}
    for (const p of s.players) if (!p.connected) away[p.id] = s.away[p.id] ?? env.now
    return { ...s, away }
  },

  // Everything lies open on the ice; there are no secrets here.
  view: (s) => ({ settings: s.settings, teams: s.teams, wins: s.wins, match: s.match, shouts: s.shouts }),
})

