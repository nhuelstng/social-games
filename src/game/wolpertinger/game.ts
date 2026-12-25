// Wolpertinger: our Werewolf, for 5 to 15 people in one room, with the phones as
// the narrator so nobody has to sit out.
//
//   reveal → night → morning → day → vote (→ run-off) → verdict → night … → end
//   Whenever the Jaga goes, `shot` and `bang` come in between.
//
// What makes it tricky is that everybody sits at the same table:
//  - There is one night for all, not one turn per role. Everybody living answers the
//    question of the night (`gossip`) and then points at one house (`acts`), whatever they
//    are. Villagers note whom they suspect. Nothing in a view says who has done what.
//  - The night only ever ends on a stroke of the church bell: after 20 s, then every 10 s,
//    and only if everybody was finished a little while before (`settledAt`). So neither the
//    last one to tap nor a missing role shows in how long it takes.
//  - What the night brought to one person (`notes`) comes in the morning, when all of them
//    peek at their phones, not at the moment of tapping.
//
// Decisions in one place:
//  - The Wolpertingers' victim is the one most of them point at, a tie is settled by chance,
//    and if none of them points nobody is fetched.
//  - Vote: most votes goes. Not voting counts for nothing, voting for "nobody" is a vote; if
//    it gets as many as the first person, nobody goes. A tie means one run-off, a second tie
//    nobody. When the time is up the votes cast are what counts.
//  - The village wins when no Wolpertinger is left, the Wolpertingers when they are at least
//    as many as the others. That is looked at only after the announcement and after the
//    Jaga's shot, so the shot can still turn the game. Nobody left at all: nobody wins.
//    Three days and nights in a row without a loss: the game ends without a winner.
//  - The Tandler plays for himself and wins on top of whoever wins, if the village ever
//    votes out somebody who wears his antlers that day. He counts as one of "the others".
//  - Whoever the host removes is gone like a victim, and their role is shown.
//  - The gone see all roles, but the Jaga not before the shot.
import { defineParty, pick, type Env, type PartyState, type PartyView, type PlayerId, shuffle } from '../party/party'
import { QUESTIONS } from './questions'

export type Special = 'kraeuter' | 'wirt' | 'jaga' | 'tandler'
export type Role = 'wolpi' | Special | 'villager'
/** Most important first: with too few seats the last ones stay at home. */
export const SPECIALS: readonly Special[] = ['kraeuter', 'wirt', 'jaga', 'tandler']

export type Phase = 'reveal' | 'night' | 'morning' | 'day' | 'vote' | 'verdict' | 'shot' | 'bang' | 'end'
export type Winner = 'village' | 'wolpi' | 'nobody'
export type Cause = 'night' | 'vote' | 'shot' | 'left'

export interface Settings {
  /** null: what suits the number of players. */
  wolpis: number | null
  specials: Special[] | null
  /** 'tracks': on the first night they only leave tracks at somebody's door. */
  firstNight: 'tracks' | 'real'
  openVote: boolean
  /** Is it announced what somebody was who got dragged off at night? */
  showRoles: boolean
  daySeconds: number
}

export interface Mix {
  wolpis: number
  specials: Special[]
}

export type News =
  | { k: 'night'; dead: PlayerId | null; tracks: PlayerId | null }
  | {
      k: 'vote'
      out: PlayerId | null
      counts: [PlayerId, number][]
      nobody: number
      tie: boolean
      /** They wore the Tandler's antlers. */
      glued: boolean
      /** Who voted for whom; null when the vote is secret. */
      votes: Record<PlayerId, PlayerId | null> | null
    }
  | { k: 'shot'; by: PlayerId; target: PlayerId | null }

/** The chronicle. Full of secrets, so it only leaves the host at the end. */
export type Entry =
  | {
      k: 'night'
      n: number
      hunted: PlayerId | null
      bed: PlayerId | null
      saw: PlayerId | null
      antlers: boolean
      glued: PlayerId | null
      dead: PlayerId | null
      /** The first night, when they only leave tracks. */
      tracks: boolean
    }
  | { k: 'vote'; n: number; out: PlayerId | null; glued: boolean }
  | { k: 'shot'; n: number; by: PlayerId; target: PlayerId | null }
  | { k: 'left'; n: number; id: PlayerId }

export interface Gossip {
  q: number
  /** At most three, most named first. */
  top: [PlayerId, number][]
  total: number
}

export interface Ending {
  winner: Winner
  /** The Tandler who made a sale. */
  sold: PlayerId | null
  gain: Record<PlayerId, number>
  /** Villagers who suspected the right one most often. */
  nose: { ids: PlayerId[]; hits: number } | null
  /** Ghosts who foresaw the most verdicts. */
  oracle: { ids: PlayerId[]; hits: number } | null
}

interface Round {
  n: number
  phase: Phase
  /** Number of the current or last night, from 1. */
  night: number
  since: number
  endsAt: number | null
  /** Everybody who was dealt a role, in seat order. Stays complete, whoever goes. */
  ids: PlayerId[]
  /** Names as dealt, for the chronicle of people who are no longer in the room. */
  names: Record<PlayerId, string>
  roles: Record<PlayerId, Role>
  alive: PlayerId[]
  gone: { id: PlayerId; how: Cause; night: number }[]
  /** Whose role everybody may know. */
  shown: PlayerId[]
  mix: Mix
  ready: PlayerId[]

  acts: Record<PlayerId, PlayerId>
  question: number
  answers: Record<PlayerId, PlayerId>
  bell: number
  settledAt: number | null
  /** Until when nobody's absence counts, see `roster`. */
  graceTill: number
  /** What the ghosts can choose from for the next night, and their choice (0 to 2). */
  offers: number[]
  asks: Record<PlayerId, number>

  gossip: Gossip | null
  news: News | null
  lastBed: PlayerId | null
  glued: PlayerId | null
  sold: boolean
  enough: PlayerId[]
  bets: Record<PlayerId, PlayerId>
  votes: Record<PlayerId, PlayerId | null>
  runoff: PlayerId[] | null
  /** The Jaga with a shot still to fire, and what comes after it. */
  shooter: PlayerId | null
  then: 'day' | 'night'
  /** How many were gone at the last nightfall, and how many nightfalls in a row nothing changed. */
  goneAtDusk: number
  quiet: number
  nose: Record<PlayerId, number>
  oracle: Record<PlayerId, number>
  log: Entry[]
  ending: Ending | null
}

export interface State extends PartyState {
  settings: Settings
  scores: Record<PlayerId, number>
  games: number
  /** Questions of the last nights, so they don't come round again soon. */
  asked: number[]
  round: Round | null
}

/** What the nights told one person. */
export type Note =
  | { k: 'saw'; night: number; who: PlayerId; antlers: boolean }
  | { k: 'bed'; night: number; who: PlayerId }
  | { k: 'glue'; night: number; who: PlayerId }
  | { k: 'hunt'; night: number; who: PlayerId; empty: boolean }
  | { k: 'watched'; night: number; who: PlayerId }
  | { k: 'glued'; night: number }

export interface RoundView {
  n: number
  phase: Phase
  night: number
  since: number
  endsAt: number | null
  ids: PlayerId[]
  alive: PlayerId[]
  gone: Round['gone']
  /** Names of players who left the room for good. */
  names: Record<PlayerId, string>
  mix: Mix
  /** 'watching': joined too late, in from the next game. */
  status: 'alive' | 'ghost' | 'watching'
  role: Role | null
  /** Every role I may know, mine included. */
  roles: Record<PlayerId, Role>
  notes: Note[]
  /** reveal and night: how many are through. Never who. */
  through: number
  waitingFor: number
  ready: boolean

  question: number
  myAnswer: PlayerId | null
  myAct: PlayerId | null
  /** The Wirt's guest of last night, who can't have the bed again. */
  notAgain: PlayerId | null
  /** For the Wolpertingers and the ghosts: who points at whom right now. */
  pack: Record<PlayerId, PlayerId> | null
  offers: number[] | null
  myAsk: number | null

  gossip: Gossip | null
  news: News | null
  enough: PlayerId[]
  myBet: PlayerId | null
  runoff: PlayerId[] | null
  voted: PlayerId[]
  /** null while a vote is secret. */
  votes: Record<PlayerId, PlayerId | null> | null
  /** undefined on the wire means: not voted. */
  myVote?: PlayerId | null
  shooter: PlayerId | null
  ending: Ending | null
  log: Entry[] | null
}

export interface View extends PartyView {
  settings: Settings
  scores: Record<PlayerId, number>
  games: number
  /** Who would be dealt if it started now. */
  mix: Mix
  round: RoundView | null
}

export type Intent =
  /** Handled for all games in party.ts, like joining and leaving. */
  | { type: 'kick'; target: PlayerId }
  | { type: 'settings'; settings: Partial<Settings> }
  | { type: 'start' }
  | { type: 'lobby' }
  /** `phase` guards against a tap that arrives after the phase has moved on by itself. */
  | { type: 'skip'; phase?: Phase }
  | { type: 'ready' }
  | { type: 'answer'; target: PlayerId }
  | { type: 'act'; target: PlayerId }
  | { type: 'ask'; choice: number }
  | { type: 'enough'; on: boolean }
  | { type: 'bet'; target: PlayerId }
  | { type: 'vote'; target: PlayerId | null }
  | { type: 'shoot'; target: PlayerId | null }

export const MIN = 5
export const MAX = 15
export const DAY_SECONDS = [120, 180, 300, 480] as const
export const SECONDS = { reveal: 90, night: 70, morning: 16, vote: 60, runoff: 30, verdict: 15, shot: 30, bang: 9 }
const FIRST_BELL = 20_000
const BELL = 10_000
/** Whoever taps last does so at least this long before the bell. */
const HUSH = 3_000
const QUIET_LIMIT = 3
const GRACE = 8_000

const DEFAULTS: Settings = { wolpis: null, specials: null, firstNight: 'tracks', openVote: true, showRoles: true, daySeconds: 180 }

/** Three Wolpertingers against two are no game: they have to stay fewer than half. */
export const mostWolpis = (n: number) => Math.min(4, Math.max(1, Math.floor((n - 1) / 2)))

export function mixFor(settings: Settings, n: number): Mix {
  const wolpis = Math.min(settings.wolpis ?? (n < 7 ? 1 : n < 11 ? 2 : 3), mostWolpis(n))
  const wanted = settings.specials ?? SPECIALS.slice(0, n < 6 ? 1 : n < 7 ? 2 : n < 8 ? 3 : 4)
  return { wolpis, specials: SPECIALS.filter((r) => wanted.includes(r)).slice(0, Math.max(0, n - wolpis)) }
}

// ---------- looking things up ----------

const has = Object.hasOwn
const roleIn = (r: Round, role: Role) => r.ids.find((id) => r.roles[id] === role)
const isWolpi = (r: Round, id: PlayerId) => r.roles[id] === 'wolpi'
const online = (s: State, ids: PlayerId[]) => ids.filter((id) => s.players.some((p) => p.id === id && p.connected))
const isGhost = (r: Round, id: PlayerId) => r.ids.includes(id) && !r.alive.includes(id) && r.shooter !== id
const without = <T>(rec: Record<PlayerId, T>, id: PlayerId) =>
  Object.fromEntries(Object.entries(rec).filter(([k, v]) => k !== id && (v as unknown) !== id))
const add = (rec: Record<PlayerId, number>, id: PlayerId, n: number) => ({ ...rec, [id]: (has(rec, id) ? rec[id] : 0) + n })

function count(targets: Iterable<PlayerId>): [PlayerId, number][] {
  const m = new Map<PlayerId, number>()
  for (const t of targets) m.set(t, (m.get(t) ?? 0) + 1)
  return [...m].sort((a, b) => b[1] - a[1])
}
const leaders = (counts: [PlayerId, number][]) => counts.filter(([, n]) => n === counts[0][1]).map(([id]) => id)

const best = (rec: Record<PlayerId, number>) => {
  const top = Object.entries(rec).sort((a, b) => b[1] - a[1])
  return top.length ? { ids: top.filter(([, n]) => n === top[0][1]).map(([id]) => id), hits: top[0][1] } : null
}

const withRound = (s: State, patch: Partial<Round>): State => ({ ...s, round: { ...s.round!, ...patch } })
const enter = (s: State, phase: Phase, seconds: number | null, env: Env, patch: Partial<Round> = {}): State =>
  withRound(s, { ...patch, phase, since: env.now, endsAt: seconds === null ? null : env.now + seconds * 1000 })

function winner(r: Round): Winner | null {
  const wolpis = r.alive.filter((id) => isWolpi(r, id)).length
  const rest = r.alive.length - wolpis
  if (!r.alive.length) return 'nobody'
  if (!wolpis) return 'village'
  return wolpis >= rest ? 'wolpi' : null
}

/** Takes somebody out of the village. The Jaga gets a shot, unless the host took them away. */
function eliminate(r: Round, id: PlayerId, how: Cause, show: boolean): Round {
  return {
    ...r,
    alive: r.alive.filter((x) => x !== id),
    gone: [...r.gone, { id, how, night: r.night }],
    // the Jaga steps forward for the shot, so there is nothing left to hide
    shown: show || r.roles[id] === 'jaga' ? [...r.shown, id] : r.shown,
    shooter: how !== 'left' && r.roles[id] === 'jaga' ? id : r.shooter,
  }
}

// ---------- phases ----------

function start(s: State, env: Env): State {
  const ids = online(s, s.players.map((p) => p.id))
  if (ids.length < MIN) return s
  const mix = mixFor(s.settings, ids.length)
  const deck: Role[] = [...Array<Role>(mix.wolpis).fill('wolpi'), ...mix.specials]
  while (deck.length < ids.length) deck.push('villager')
  const dealt = shuffle(deck, env.rng)
  const round: Round = {
    n: s.games + 1, phase: 'reveal', night: 0, since: env.now, endsAt: env.now + SECONDS.reveal * 1000,
    ids, alive: ids, gone: [], shown: [], mix, ready: [],
    names: Object.fromEntries(s.players.filter((p) => ids.includes(p.id)).map((p) => [p.id, p.name])),
    roles: Object.fromEntries(ids.map((id, i) => [id, dealt[i]])),
    acts: {}, question: 0, answers: {}, bell: 0, settledAt: null, graceTill: 0, offers: [], asks: {},
    gossip: null, news: null, lastBed: null, glued: null, sold: false, enough: [], bets: {}, votes: {}, runoff: null,
    shooter: null, then: 'day', goneAtDusk: 0, quiet: 0, nose: {}, oracle: {}, log: [], ending: null,
  }
  return { ...s, games: s.games + 1, round }
}

function toNight(s: State, env: Env): State {
  const r = s.round!
  const quiet = r.night > 0 && r.gone.length === r.goneAtDusk ? r.quiet + 1 : 0
  if (quiet >= QUIET_LIMIT) return toEnd(s, 'nobody', env)
  // the ghosts have chosen; without any, or without a choice, the first one it is
  const asks = count(Object.values(r.asks).map(String))
  const fresh = shuffle(QUESTIONS.map((_, i) => i).filter((i) => !s.asked.includes(i)), env.rng)
  const question = r.offers.length ? r.offers[asks.length ? Number(pick(leaders(asks), env.rng)) : 0] : fresh.pop()!
  const offers = fresh.filter((i) => i !== question).slice(0, 3)
  return enter({ ...s, asked: [...s.asked, question].slice(-24) }, 'night', SECONDS.night, env, {
    night: r.night + 1, goneAtDusk: r.gone.length, quiet, question, offers, asks: {},
    acts: {}, answers: {}, bell: env.now + FIRST_BELL, settledAt: null, news: null, gossip: null, glued: null,
  })
}

/** What a role points at tonight, if it is still around. */
const actOf = (r: Round, role: Role): PlayerId | null => {
  const id = roleIn(r, role)
  return id && r.alive.includes(id) && has(r.acts, id) ? r.acts[id] : null
}

function toMorning(s: State, env: Env): State {
  let r = s.round!
  const picks = count(r.alive.filter((id) => isWolpi(r, id) && has(r.acts, id)).map((id) => r.acts[id]))
  const hunted = picks.length ? pick(leaders(picks), env.rng) : null
  const bed = actOf(r, 'wirt')
  const glued = actOf(r, 'tandler')
  const saw = actOf(r, 'kraeuter')
  const tracks = r.night === 1 && s.settings.firstNight === 'tracks'
  const dead = tracks || hunted === bed ? null : hunted
  const entry: Entry = {
    k: 'night', n: r.night, hunted, bed, saw, glued, dead, tracks,
    antlers: !!saw && (isWolpi(r, saw) || saw === glued),
  }
  const nose = r.alive
    .filter((id) => (r.roles[id] === 'villager' || r.roles[id] === 'jaga') && has(r.acts, id) && isWolpi(r, r.acts[id]))
    .reduce((rec, id) => add(rec, id, 1), r.nose)
  const named = count(Object.values(r.answers))
  r = {
    ...r, nose, glued, lastBed: bed,
    log: [...r.log, entry],
    news: { k: 'night', dead, tracks: tracks ? hunted : null },
    gossip: named.length ? { q: r.question, top: named.slice(0, 3), total: Object.keys(r.answers).length } : null,
    enough: [], bets: {},
  }
  if (dead) r = eliminate(r, dead, 'night', s.settings.showRoles)
  return enter({ ...s, round: r }, 'morning', SECONDS.morning, env)
}

const toVote = (s: State, runoff: PlayerId[] | null, env: Env): State =>
  enter(s, 'vote', runoff ? SECONDS.runoff : SECONDS.vote, env, { votes: {}, runoff })

function closeVote(s: State, env: Env): State {
  let r = s.round!
  const votes = Object.values(r.votes)
  const counts = count(votes.filter((v) => v !== null))
  const nobody = votes.length - counts.reduce((sum, [, n]) => sum + n, 0)
  const first = counts.length && counts[0][1] > nobody ? leaders(counts) : []
  const tie = first.length > 1
  if (tie && !r.runoff) return toVote(s, first, env)
  const out = first.length === 1 ? first[0] : null
  const glued = !!out && out === r.glued
  r = {
    ...r,
    sold: r.sold || glued,
    news: { k: 'vote', out, counts, nobody, tie, glued, votes: s.settings.openVote ? r.votes : null },
    log: [...r.log, { k: 'vote', n: r.night, out, glued }],
    oracle: Object.entries(r.bets)
      .filter(([, target]) => target === out)
      .reduce((rec, [id]) => add(rec, id, 1), r.oracle),
  }
  if (out) r = eliminate(r, out, 'vote', true)
  return enter({ ...s, round: r }, 'verdict', SECONDS.verdict, env)
}

function shoot(s: State, target: PlayerId | null, env: Env): State {
  let r = s.round!
  const by = r.shooter!
  r = { ...r, shooter: null, news: { k: 'shot', by, target }, log: [...r.log, { k: 'shot', n: r.night, by, target }] }
  if (target) r = eliminate(r, target, 'shot', true)
  return enter({ ...s, round: r }, 'bang', SECONDS.bang, env)
}

/** After an announcement: the Jaga's shot, the end, or on with the day or night. */
function goOn(s: State, env: Env): State {
  const r = s.round!
  const then = r.phase === 'morning' ? 'day' : r.phase === 'verdict' ? 'night' : r.then
  if (r.shooter) return enter(s, 'shot', SECONDS.shot, env, { then })
  const won = winner(r)
  if (won) return toEnd(s, won, env)
  return then === 'day' ? enter(s, 'day', s.settings.daySeconds, env) : toNight(s, env)
}

function toEnd(s: State, won: Winner, env: Env): State {
  const r = s.round!
  const points = (id: PlayerId): number => {
    const role = r.roles[id]
    if (role === 'tandler') return r.sold ? 2 : 0
    if (role === 'wolpi') return won === 'wolpi' ? 2 : 0
    return won === 'village' ? 1 : 0
  }
  const here = r.ids.filter((id) => s.players.some((p) => p.id === id))
  const gain = Object.fromEntries(here.map((id) => [id, points(id)]).filter(([, n]) => n))
  const ending: Ending = { winner: won, sold: r.sold ? (roleIn(r, 'tandler') ?? null) : null, gain, nose: best(r.nose), oracle: best(r.oracle) }
  const scores = here.reduce((rec, id) => add(rec, id, points(id)), s.scores)
  return enter({ ...s, scores }, 'end', null, env, { ending, shooter: null })
}

/** The time is up, or the host doesn't want to wait for it. */
function goAhead(s: State, env: Env): State {
  switch (s.round?.phase) {
    case 'reveal':
      return toNight(s, env)
    case 'night':
      return toMorning(s, env)
    case 'day':
      return toVote(s, null, env)
    case 'vote':
      return closeVote(s, env)
    case 'shot':
      return shoot(s, null, env)
    case 'morning':
    case 'verdict':
    case 'bang':
      return goOn(s, env)
    default:
      return s
  }
}

/** Moves on as soon as everybody who is online has done their part. Offline players never hold it up. */
function progress(s: State, env: Env): State {
  const r = s.round
  if (!r || env.now < r.graceTill) return s
  const living = online(s, r.alive)
  switch (r.phase) {
    case 'reveal':
      return living.length && living.every((id) => r.ready.includes(id)) ? toNight(s, env) : s
    case 'night': {
      const all = living.length > 0 && living.every((id) => has(r.acts, id) && has(r.answers, id))
      const settledAt = all ? (r.settledAt ?? env.now) : null
      return settledAt === r.settledAt ? s : withRound(s, { settledAt })
    }
    case 'day':
      return living.filter((id) => r.enough.includes(id)).length * 2 > living.length ? toVote(s, null, env) : s
    case 'vote':
      return living.length && living.every((id) => has(r.votes, id)) ? closeVote(s, env) : s
    default:
      return s
  }
}

/**
 * Someone came or went. When the host's phone reloads, everybody is offline for a few
 * seconds, and a vote must not close on the host's vote alone. So the absent only stop
 * counting after a while; `tick` looks again then.
 */
const roster = (s: State, env: Env): State =>
  s.round && s.round.phase !== 'end' ? withRound(s, { graceTill: env.now + GRACE }) : s

// ---------- what players send ----------

function settings(cur: Settings, x: unknown): Settings {
  if (!x || typeof x !== 'object') return cur
  const p = x as Partial<Record<keyof Settings, unknown>>
  const out = { ...cur }
  if (p.wolpis === null || (Number.isInteger(p.wolpis) && (p.wolpis as number) >= 1 && (p.wolpis as number) <= 4)) out.wolpis = p.wolpis as number | null
  if (p.specials === null) out.specials = null
  else if (Array.isArray(p.specials)) out.specials = SPECIALS.filter((r) => (p.specials as unknown[]).includes(r))
  if (p.firstNight === 'tracks' || p.firstNight === 'real') out.firstNight = p.firstNight
  if (typeof p.openVote === 'boolean') out.openVote = p.openVote
  if (typeof p.showRoles === 'boolean') out.showRoles = p.showRoles
  if (DAY_SECONDS.some((n) => n === p.daySeconds)) out.daySeconds = p.daySeconds as number
  return out
}

/** May this role point at that house tonight? */
const mayPoint = (r: Round, by: PlayerId, target: PlayerId) =>
  !(isWolpi(r, by) && isWolpi(r, target)) && !(r.roles[by] === 'wirt' && r.lastBed === target)

function intent(s: State, by: PlayerId, i: Intent, env: Env): State {
  const host = by === s.hostId
  const r = s.round
  switch (i.type) {
    case 'settings':
      return host && !r ? { ...s, settings: settings(s.settings, i.settings) } : s
    case 'start':
      return host && (!r || r.phase === 'end') ? start(s, env) : s
    case 'lobby':
      return host && r ? { ...s, round: null } : s
    case 'skip':
      return host && r && (i.phase === undefined || i.phase === r.phase) ? goAhead(s, env) : s
  }
  if (!r || !r.ids.includes(by)) return s
  if (i.type === 'ready')
    return r.phase === 'reveal' && !r.ready.includes(by) ? progress(withRound(s, { ready: [...r.ready, by] }), env) : s

  if (i.type === 'shoot') {
    if (r.phase !== 'shot' || by !== r.shooter) return s
    return i.target === null || r.alive.includes(i.target) ? shoot(s, i.target, env) : s
  }

  if (isGhost(r, by)) {
    if (i.type === 'ask' && r.phase === 'night' && Number.isInteger(i.choice) && i.choice >= 0 && i.choice < r.offers.length)
      return r.asks[by] === i.choice ? s : withRound(s, { asks: { ...r.asks, [by]: i.choice } })
    if (i.type === 'bet' && r.phase === 'day' && r.alive.includes(i.target) && r.bets[by] !== i.target)
      return withRound(s, { bets: { ...r.bets, [by]: i.target } })
    return s
  }
  if (!r.alive.includes(by)) return s

  if (i.type === 'enough') {
    if (r.phase !== 'day' || typeof i.on !== 'boolean' || r.enough.includes(by) === i.on) return s
    return progress(withRound(s, { enough: i.on ? [...r.enough, by] : r.enough.filter((id) => id !== by) }), env)
  }
  if (i.type === 'vote' && i.target === null)
    return r.phase === 'vote' && !(has(r.votes, by) && r.votes[by] === null) ? progress(withRound(s, { votes: { ...r.votes, [by]: null } }), env) : s

  if (i.type !== 'vote' && i.type !== 'act' && i.type !== 'answer') return s
  const target = i.target as PlayerId
  if (target === by || !r.alive.includes(target)) return s
  if (i.type === 'vote') {
    if (r.phase !== 'vote' || r.votes[by] === target || (r.runoff && !r.runoff.includes(target))) return s
    return progress(withRound(s, { votes: { ...r.votes, [by]: target } }), env)
  }
  if (r.phase !== 'night') return s
  if (i.type === 'answer') return r.answers[by] === target ? s : progress(withRound(s, { answers: { ...r.answers, [by]: target } }), env)
  if (r.acts[by] === target || !mayPoint(r, by, target)) return s
  return progress(withRound(s, { acts: { ...r.acts, [by]: target } }), env)
}

function tick(s: State, env: Env): State {
  const r = s.round
  if (!r || r.endsAt === null) return s
  if (env.now >= r.endsAt) return goAhead(s, env)
  if (r.graceTill && env.now >= r.graceTill) return progress(withRound(s, { graceTill: 0 }), env)
  if (r.phase !== 'night' || env.now < r.bell) return s
  if (r.settledAt !== null && r.settledAt + HUSH <= r.bell) return toMorning(s, env)
  let bell = r.bell
  while (bell <= env.now) bell += BELL
  return withRound(s, { bell })
}

function removed(s: State, id: PlayerId, env: Env): State {
  const { [id]: _, ...scores } = s.scores
  s = { ...s, scores }
  const r = s.round
  if (!r || r.phase === 'end' || !r.ids.includes(id)) return s
  const lostShot = r.shooter === id
  let next: Round = {
    ...r,
    acts: without(r.acts, id), answers: without(r.answers, id), votes: without(r.votes, id), bets: without(r.bets, id),
    asks: without(r.asks, id), ready: r.ready.filter((x) => x !== id), enough: r.enough.filter((x) => x !== id),
    runoff: r.runoff && r.runoff.filter((x) => x !== id),
    shooter: lostShot ? null : r.shooter,
  }
  if (r.alive.includes(id)) next = { ...eliminate(next, id, 'left', true), log: [...r.log, { k: 'left', n: r.night, id }] }
  s = { ...s, round: next }
  if (r.phase === 'shot') return lostShot ? goOn(s, env) : s
  // An announcement is read to the end first; goOn looks at the numbers afterwards.
  if (r.phase === 'morning' || r.phase === 'verdict' || r.phase === 'bang') return s
  const won = winner(next)
  if (won) return toEnd(s, won, env)
  if (next.runoff && next.runoff.length < 2) return toVote(s, null, env)
  return s
}

// ---------- what a player may know ----------

function notesFor(r: Round, me: PlayerId): Note[] {
  const role = r.roles[me]
  const notes: Note[] = []
  for (const e of r.log) {
    if (e.k !== 'night') continue
    const n = e.n
    if (role === 'kraeuter' && e.saw) notes.push({ k: 'saw', night: n, who: e.saw, antlers: e.antlers })
    if (role === 'wirt' && e.bed) notes.push({ k: 'bed', night: n, who: e.bed })
    if (role === 'tandler' && e.glued) notes.push({ k: 'glue', night: n, who: e.glued })
    if (role === 'wolpi' && e.hunted) notes.push({ k: 'hunt', night: n, who: e.hunted, empty: !e.tracks && !e.dead })
    if (e.glued === me) notes.push({ k: 'glued', night: n })
  }
  // Villagers have nothing in the log; the last suspicion is enough to have something to hold.
  if ((role === 'villager' || role === 'jaga') && has(r.acts, me)) notes.push({ k: 'watched', night: r.night, who: r.acts[me] })
  return r.phase === 'night' ? notes.filter((n) => n.k !== 'watched') : notes
}

function viewRound(s: State, r: Round, me: PlayerId): RoundView {
  const over = r.phase === 'end'
  const dealt = r.ids.includes(me)
  const alive = r.alive.includes(me)
  const ghost = isGhost(r, me)
  const pal = alive && isWolpi(r, me)
  const knows = (id: PlayerId) => over || ghost || id === me || r.shown.includes(id) || (pal && isWolpi(r, id))
  const night = r.phase === 'night'
  const living = online(s, r.alive)
  const names = Object.entries(r.names).filter(([id]) => !s.players.some((p) => p.id === id))
  const mine = <T>(rec: Record<PlayerId, T>): T | null => (has(rec, me) ? rec[me] : null)
  return {
    n: r.n, phase: r.phase, night: r.night, since: r.since, endsAt: r.endsAt,
    ids: r.ids, alive: r.alive, gone: r.gone, mix: r.mix,
    names: Object.fromEntries(names),
    status: alive ? 'alive' : dealt ? 'ghost' : 'watching',
    role: dealt ? r.roles[me] : null,
    roles: Object.fromEntries(r.ids.filter(knows).map((id) => [id, r.roles[id]])),
    notes: dealt ? notesFor(r, me) : [],
    through: night
      ? living.filter((id) => has(r.acts, id) && has(r.answers, id)).length
      : r.phase === 'reveal'
        ? living.filter((id) => r.ready.includes(id)).length
        : 0,
    waitingFor: living.length,
    ready: r.ready.includes(me),
    question: r.question,
    myAnswer: night ? mine(r.answers) : null,
    myAct: night ? mine(r.acts) : null,
    notAgain: night && r.roles[me] === 'wirt' ? r.lastBed : null,
    pack: night && (pal || ghost) ? Object.fromEntries(Object.entries(r.acts).filter(([id]) => isWolpi(r, id))) : null,
    offers: night && ghost ? r.offers : null,
    myAsk: night && ghost ? mine(r.asks) : null,
    gossip: r.gossip,
    news: r.news,
    enough: r.phase === 'day' ? r.enough : [],
    myBet: ghost ? mine(r.bets) : null,
    runoff: r.phase === 'vote' ? r.runoff : null,
    voted: r.phase === 'vote' ? Object.keys(r.votes) : [],
    votes: r.phase === 'vote' && s.settings.openVote ? r.votes : null,
    ...(r.phase === 'vote' && has(r.votes, me) ? { myVote: r.votes[me] } : {}),
    shooter: r.phase === 'shot' ? r.shooter : null,
    ending: r.ending,
    log: over ? r.log : null,
  }
}

export const game = defineParty<State, View, Intent>({
  id: 'wolpertinger',
  min: MIN,
  max: MAX,
  create: () => ({ settings: DEFAULTS, scores: {}, games: 0, asked: [], round: null }),
  intent,
  tick,
  inRound: (s, id) => !!s.round && s.round.phase !== 'end' && s.round.ids.includes(id),
  removed,
  roster,
  view: (s, me) => ({
    settings: s.settings,
    scores: s.scores,
    games: s.games,
    mix: s.round?.mix ?? mixFor(s.settings, Math.max(MIN, online(s, s.players.map((p) => p.id)).length)),
    round: s.round && viewRound(s, s.round, me),
  }),
})
