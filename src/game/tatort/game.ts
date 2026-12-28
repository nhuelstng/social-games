// Mord am Stammtisch: something terrible has happened in the village, and everybody at
// the table knows a different piece of it. Only by talking do they find out who did it,
// where, with what and why.
//
//   case → talk 1 → search → talk 2 → alibi → talk 3 → accuse → reveal → over
//
//  - Everybody is a villager. At nine o'clock each suspect was alone in a different place,
//    holding a different thing, and each had a different quarrel with the victim. What a
//    case is made of and why there is always exactly one answer: make.ts and logic.ts.
//  - Clues come as beer mats, a few per round. Each person may lay only `MATS[act]` of them
//    on the table; the others they have to tell. What lies on the table is true. What
//    somebody says is true as well, unless they did it: that one person may lie.
//  - Everybody has something embarrassing to hide: where they were. They may keep it to
//    themselves until `alibi`, when all of them say it at once. The innocent have no choice
//    but the truth there, the culprit picks a place. Who comes out with it earlier
//    (`confess`) loses a point.
//  - With few players some suspects are not here tonight, and it can have been one of them.
//    Then nobody at the table lies, but nobody knows that either.
//
// Decisions in one place:
//  - Nobody waits for who is offline, but only after `GRACE_MS`: whoever reloads as the last
//    one still thinking must not lose their accusation.
//  - Somebody who has been gone for `AWAY_MS`, or was removed, leaves their mats behind:
//    all go on the table, later ones too. Their alibi comes with everybody else's.
//    `lies` holds a lie for the culprit from the start, so nothing gives them away if they
//    leave or don't answer in time.
//  - The village wins when more than half of the innocent who accused somebody name the
//    right one. Points: WHO, and REST each for where, with what and why; KEPT for a secret
//    kept until the alibis. A culprit gets AWAY_WITH_IT, or if caught a point per person fooled.
//  - Who joins during a case watches and is in from the next.
import { defineParty, onlineIds, pick, type Env, type PartyState, type PartyView, type PlayerId } from '../party/party'
import { type Person, type Place, type Story, type Thing } from './data'
import type { Clue, Row } from './logic'
import { type Card, type Level, makeCase } from './make'

export type Phase = 'case' | 'talk' | 'search' | 'alibi' | 'accuse' | 'reveal' | 'over'
/** Mats a person may lay on the table in rounds one, two and three. */
export const MATS = [0, 1, 1, 2] as const
export const TALK = [4, 6, 9, 0] as const
export const LEVELS: readonly Level[] = ['cosy', 'tricky']
export const SEARCH_S = 75
export const ALIBI_S = 90
export const ACCUSE_S = 180
export const MORE_MS = 120_000
export const AWAY_MS = 45_000
/** So long the others wait for somebody whose phone went dark or reloads. */
export const GRACE_MS = 10_000
export const WHO = 3
export const REST = 1
export const KEPT = 1
export const AWAY_WITH_IT = 6
const MAX_TOLD = 16

export interface Settings {
  /** Minutes per round of talking, 0 = no clock. */
  talk: number
  level: Level
}

/** Who, where, with what, why. */
export type Accusation = [number, number, number, number]

interface Seat {
  id: PlayerId
  name: string
  /** Offline since then. */
  away: number | null
  /** Their mats are on the table. */
  left: boolean
  /** Removed for good. */
  gone: boolean
}

/** A mat on the table. */
export interface Laid {
  /** Its number, the same for everybody. */
  id: number
  c: Clue
  by: number
  act: number
  /** Found in this place. */
  at?: number
}

interface Match {
  n: number
  /** Something that is different in every case, for what phones keep about it. */
  key: string
  phase: Phase
  act: number
  endsAt: number | null
  story: Story
  cast: Person[]
  places: Place[]
  things: Thing[]
  quarrels: number[]
  /** Secret until the end. */
  rows: Row[]
  culprit: number
  cards: Card[]
  core: number[]
  lies: number
  /** seats[i] plays cast[i]. */
  seats: Seat[]
  /** Cards on the table, in the order they came. */
  table: { id: number; act: number }[]
  /** Which place a seat has searched. */
  looked: (number | null)[]
  /** Where a seat says it was, and whether that is out already. */
  said: (number | null)[]
  early: boolean[]
  ready: number[]
  accused: (Accusation | null)[]
  /** How far the end has been told. */
  step: number
}

export interface State extends PartyState {
  settings: Settings
  match: Match | null
  scores: Record<PlayerId, number>
  /** Stories this table knows, the last one last. */
  told: string[]
  cases: number
}

export interface SeatView {
  id: PlayerId
  name: string
  left: boolean
  gone: boolean
  /** Mats still in their hand. */
  held: number
  /** Where they looked, and where they say they were. */
  looked: number | null
  said: number | null
  early: boolean
}

export interface MatchView {
  n: number
  key: string
  phase: Phase
  act: number
  endsAt: number | null
  story: Story
  cast: Person[]
  places: Place[]
  things: Thing[]
  quarrels: number[]
  seats: SeatView[]
  table: Laid[]
  ready: number[]
  /** My seat, -1 = watching. */
  seat: number
  /** Where I was, with what and why I am angry. Null when watching. */
  mine: Row | null
  guilty: boolean
  hand: Laid[]
  /** Mats I may still lay on the table in this round. */
  may: number
  /** What I am going to say, before it is out. */
  mySaid: number | null
  myAccusation: Accusation | null
  step: number
  /** reveal: who accused whom. */
  accused: (Accusation | null)[] | null
  /** reveal: the ones it was not, one by one. */
  cleared: Row[]
  /** The last step of `reveal`, and `over`. */
  end: End | null
}

export interface End {
  row: Row
  /** More than half of the innocent named the right one. */
  solved: boolean
  points: number[]
  /** These clues were enough, and who had them. */
  core: Laid[]
  /** What the culprit never told anybody: their mats that didn't make it to the table. */
  hidden: Laid[]
}

export interface View extends PartyView {
  settings: Settings
  match: MatchView | null
  scores: Record<PlayerId, number>
}

export type Intent =
  /** `seen` = stories the host's phone knows from other rooms. */
  | { type: 'start'; seen?: string[] }
  | { type: 'lobby' }
  | { type: 'settings'; settings: Partial<Settings> }
  /** The host doesn't want to wait. Names what is to be skipped, so that two taps don't skip two things. */
  | { type: 'skip'; phase: Phase; act: number; step: number }
  /** The host gives everybody two more minutes. */
  | { type: 'more' }
  | { type: 'ready'; on: boolean }
  | { type: 'lay'; id: number }
  | { type: 'look'; place: number }
  /** The culprit's choice; for all others the truth is said whatever they send. */
  | { type: 'say'; place: number }
  | { type: 'confess'; place: number }
  | { type: 'accuse'; row: Accusation }

export const game = defineParty<State, View, Intent>({
  id: 'tatort',
  min: 3,
  max: 8,
  create: () => ({ settings: { talk: 6, level: 'cosy' }, match: null, scores: {}, told: [], cases: 0 }),

  intent: (s, by, i, env) => {
    const m = s.match
    const host = by === s.hostId
    if (i.type === 'start') return host && (!m || m.phase === 'over') ? start(s, i.seen, env) : s
    if (i.type === 'lobby') return host && m ? { ...s, match: null } : s
    if (i.type === 'settings') return host && !m ? { ...s, settings: settings(s.settings, i.settings) } : s
    if (!m) return s
    if (i.type === 'skip') return host && i.phase === m.phase && i.act === m.act && i.step === m.step ? next(s, m, env) : s
    if (i.type === 'more') return host && m.endsAt ? { ...s, match: { ...m, endsAt: m.endsAt + MORE_MS } } : s
    const seat = m.seats.findIndex((x) => x.id === by && !x.gone)
    if (seat < 0) return s
    const now = act(m, seat, i)
    return now === m ? s : settle({ ...s, match: now }, env)
  },

  tick: (s, env) => {
    const m = s.match
    if (!m || m.phase === 'over') return s
    if (m.endsAt && env.now >= m.endsAt) return next(s, m, env)
    if (!m.seats.some((x) => !x.left && x.away !== null && env.now - x.away >= AWAY_MS)) return settle(s, env)
    const seats = m.seats.map((x) => (!x.left && x.away !== null && env.now - x.away >= AWAY_MS ? { ...x, left: true } : x))
    return settle({ ...s, match: spill({ ...m, seats }) }, env)
  },

  inRound: (s, id) => !!s.match && s.match.phase !== 'over' && s.match.seats.some((x) => x.id === id && !x.gone),

  removed: (s, id) => {
    const { [id]: _, ...scores } = s.scores
    const m = s.match
    if (!m?.seats.some((x) => x.id === id && !x.gone)) return { ...s, scores }
    const seats = m.seats.map((x) => (x.id === id ? { ...x, gone: true, left: true } : x))
    return { ...s, scores, match: m.phase === 'over' ? { ...m, seats } : spill({ ...m, seats }) }
  },

  roster: (s, env) => {
    const m = s.match
    if (!m || m.phase === 'over') return s
    const online = onlineIds(s)
    const seats = m.seats.map((x) => {
      if (x.gone) return x
      if (online.includes(x.id)) return x.away === null && !x.left ? x : { ...x, away: null, left: false }
      return x.away === null ? { ...x, away: env.now } : x
    })
    return settle({ ...s, match: { ...m, seats } }, env)
  },

  view: (s, me) => ({ settings: s.settings, scores: s.scores, match: s.match && project(s.match, me) }),
})

function settings(old: Settings, x: unknown): Settings {
  if (!x || typeof x !== 'object') return old
  const { talk, level } = x as Partial<Settings>
  return {
    talk: TALK.find((t) => t === talk) ?? old.talk,
    level: LEVELS.find((l) => l === level) ?? old.level,
  }
}

function start(s: State, seen: unknown, env: Env): State {
  const here = s.players.filter((p) => p.connected)
  if (here.length < 3) return s
  // The stories of tonight are the ones people remember best, so they come last.
  const known = Array.isArray(seen) ? seen.slice(-MAX_TOLD).filter((x): x is string => typeof x === 'string' && x.length < 20) : []
  const k = makeCase(here.length, s.settings.level, env.rng, [...known, ...s.told])
  const none = here.map(() => null)
  const { culprit, rows } = k
  const match: Match = {
    ...k,
    n: s.cases + 1,
    key: Math.floor(env.rng() * 36 ** 6).toString(36),
    phase: 'case',
    act: 0,
    endsAt: null,
    // A place where somebody else at the table was makes for the best row.
    lies: pick(rows.filter((r) => r.s !== culprit && r.s < here.length), env.rng).p,
    seats: here.map((p) => ({ id: p.id, name: p.name, away: null, left: false, gone: false })),
    table: [],
    looked: none,
    said: none,
    early: here.map(() => false),
    ready: [],
    accused: none,
    step: 0,
  }
  return { ...s, match, cases: s.cases + 1, told: [...s.told.filter((x) => x !== k.story), k.story] }
}

const spot = (m: Match, x: unknown): x is number => Number.isInteger(x) && (x as number) >= 0 && (x as number) < m.cast.length

/** What is in somebody's hand by now. */
const inHand = (m: Match, seat: number) =>
  m.cards.flatMap((c, id) => (c.by === seat && c.act <= m.act && !m.table.some((t) => t.id === id) ? [id] : []))

/** Mats somebody may still lay in this round. */
const mayLay = (m: Match, seat: number) =>
  m.phase === 'talk' ? Math.max(0, MATS[m.act] - m.table.filter((t) => t.act === m.act && m.cards[t.id].by === seat).length) : 0

const put = <T>(xs: readonly T[], i: number, x: T): T[] => xs.map((o, j) => (j === i ? x : o))

/** Something a seated player does. Returns `m` itself if it doesn't apply. */
function act(m: Match, seat: number, i: Intent): Match {
  switch (i.type) {
    case 'ready': {
      if (m.phase !== 'case' && m.phase !== 'talk') return m
      const on = i.on === true
      if (on === m.ready.includes(seat)) return m
      return { ...m, ready: on ? [...m.ready, seat] : m.ready.filter((x) => x !== seat) }
    }
    case 'lay':
      if (!mayLay(m, seat) || !inHand(m, seat).includes(i.id)) return m
      return { ...m, table: [...m.table, { id: i.id, act: m.act }] }
    case 'look': {
      // Whoever is there first has it to themselves.
      if (m.phase !== 'search' || m.looked[seat] !== null || !spot(m, i.place) || m.looked.includes(i.place)) return m
      const cards = m.cards.map((c) => (c.at === i.place && c.by < 0 ? { ...c, by: seat } : c))
      return { ...m, cards, looked: put(m.looked, seat, i.place) }
    }
    case 'say':
      if (m.phase !== 'alibi' || m.early[seat] || !spot(m, i.place)) return m
      return { ...m, said: put(m.said, seat, alibi(m, seat, i.place)) }
    case 'confess':
      if (m.phase !== 'talk' || m.act > 2 || m.early[seat] || !spot(m, i.place)) return m
      return { ...m, said: put(m.said, seat, alibi(m, seat, i.place)), early: put(m.early, seat, true) }
    case 'accuse':
      if (m.phase !== 'accuse' || !Array.isArray(i.row) || i.row.length !== 4 || !i.row.every((x) => spot(m, x))) return m
      return { ...m, accused: put(m.accused, seat, [...i.row] as Accusation) }
    default:
      return m
  }
}

const alibi = (m: Match, seat: number, wish: number) => (seat === m.culprit ? wish : m.rows[seat].p)

/** The mats of those who left go on the table. */
function spill(m: Match): Match {
  const out = m.seats.flatMap((x, seat) => (x.left ? inHand(m, seat) : []))
  return out.length ? { ...m, table: [...m.table, ...out.map((id) => ({ id, act: 0 }))] } : m
}

/** Goes on as soon as nobody is left to wait for. */
function settle(s: State, env: Env): State {
  const m = s.match!
  const here = m.seats.flatMap((x, seat) => (x.gone || (x.away !== null && env.now - x.away >= GRACE_MS) ? [] : [seat]))
  if (!here.length) return s
  const done = (seat: number) => {
    switch (m.phase) {
      case 'case':
      case 'talk':
        return m.ready.includes(seat)
      case 'search':
        return m.looked[seat] !== null
      case 'alibi':
        return m.said[seat] !== null
      case 'accuse':
        return m.accused[seat] !== null
      default:
        return false
    }
  }
  return here.every(done) ? next(s, m, env) : s
}

function next(s: State, m: Match, env: Env): State {
  const go = (phase: Phase, act: number, seconds: number, patch: Partial<Match> = {}): State => ({
    ...s,
    match: spill({ ...m, ...patch, phase, act, step: 0, ready: [], endsAt: seconds ? env.now + seconds * 1000 : null }),
  })
  const talk = s.settings.talk * 60
  switch (m.phase) {
    case 'case':
      return go('talk', 1, talk)
    case 'talk':
      return m.act === 1 ? go('search', 1, SEARCH_S) : m.act === 2 ? go('alibi', 2, ALIBI_S) : go('accuse', 3, ACCUSE_S)
    case 'search':
      return go('talk', 2, talk)
    case 'alibi':
      return go('talk', 3, talk, { said: m.said.map((x, seat) => x ?? alibi(m, seat, m.lies)) })
    case 'accuse':
      return go('reveal', 3, 0)
    case 'reveal': {
      if (m.step < m.cast.length) return { ...s, match: { ...m, step: m.step + 1 } }
      const scores = { ...s.scores }
      points(m).forEach((n, seat) => {
        const x = m.seats[seat]
        if (!x.gone) scores[x.id] = (scores[x.id] ?? 0) + n
      })
      return { ...s, scores, match: { ...m, phase: 'over', endsAt: null } }
    }
    case 'over':
      return s
  }
}

const right = (m: Match, a: Accusation | null) => !!a && a[0] === m.culprit
/** Seats of the innocent who accused somebody. */
const jury = (m: Match) => m.seats.flatMap((_, seat) => (seat !== m.culprit && m.accused[seat] ? [seat] : []))
const solved = (m: Match) => jury(m).filter((seat) => right(m, m.accused[seat])).length * 2 > jury(m).length

function points(m: Match): number[] {
  const it = m.rows[m.culprit]
  return m.seats.map((_, seat) => {
    if (seat === m.culprit) return solved(m) ? jury(m).filter((x) => !right(m, m.accused[x])).length : AWAY_WITH_IT
    const a = m.accused[seat]
    const kept = m.early[seat] ? 0 : KEPT
    if (!a) return kept
    return kept + (right(m, a) ? WHO : 0) + (a[1] === it.p ? REST : 0) + (a[2] === it.t ? REST : 0) + (a[3] === it.q ? REST : 0)
  })
}

/** In which order suspicion is lifted: those nobody suspects first, the most suspected last. */
function clearing(m: Match): Row[] {
  const votes = (s: number) => m.accused.filter((a) => a?.[0] === s).length
  // People who are not here have nothing to read out, so they don't come last.
  return m.rows.filter((r) => r.s !== m.culprit).sort((a, b) => votes(a.s) - votes(b.s) || b.s - a.s)
}

function project(m: Match, me: PlayerId): MatchView {
  const seat = m.seats.findIndex((x) => x.id === me && !x.gone)
  const laid = (id: number): Laid => {
    const { c, by, act, at } = m.cards[id]
    return { id, c, by, act, ...(at === undefined ? {} : { at }) }
  }
  const told = m.phase === 'over' || (m.phase === 'reveal' && m.step >= m.cast.length)
  // Alibis come out all at once, except those that came out before.
  const out = m.act === 3
  return {
    n: m.n,
    key: m.key,
    phase: m.phase,
    act: m.act,
    endsAt: m.endsAt,
    story: m.story,
    cast: m.cast,
    places: m.places,
    things: m.things,
    quarrels: m.quarrels,
    seats: m.seats.map((x, i) => ({
      id: x.id,
      name: x.name,
      left: x.left,
      gone: x.gone,
      held: inHand(m, i).length,
      looked: m.looked[i],
      said: out || m.early[i] ? m.said[i] : null,
      early: m.early[i],
    })),
    table: m.table.map((t) => ({ ...laid(t.id), act: t.act })),
    ready:
      m.phase === 'search' ? filled(m.looked) : m.phase === 'alibi' ? filled(m.said) : m.phase === 'accuse' ? filled(m.accused) : m.ready,
    seat,
    mine: seat < 0 ? null : m.rows[seat],
    guilty: seat === m.culprit,
    hand: seat < 0 ? [] : inHand(m, seat).map(laid),
    may: seat < 0 ? 0 : mayLay(m, seat),
    mySaid: seat < 0 ? null : m.said[seat],
    myAccusation: seat < 0 ? null : m.accused[seat],
    step: m.step,
    accused: m.phase === 'reveal' || m.phase === 'over' ? m.accused : null,
    cleared: m.phase === 'over' ? clearing(m) : m.phase === 'reveal' ? clearing(m).slice(0, m.step) : [],
    end: told
      ? {
          row: m.rows[m.culprit],
          solved: solved(m),
          points: points(m),
          core: m.core.map(laid),
          hidden: m.culprit < m.seats.length ? inHand(m, m.culprit).map(laid) : [],
        }
      : null,
  }
}

const filled = (xs: readonly unknown[]) => xs.flatMap((x, i) => (x === null ? [] : [i]))

