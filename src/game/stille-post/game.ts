// "Stille Post": the telephone game with drawings. Everybody writes a sentence,
// the next one draws it, the next one describes the drawing without having seen
// the sentence, and so on round the table. Then the letters are opened.
//
// Phases:
//   work    `step` 0 is writing; after that all letters move on at the same time and
//           everybody draws (odd steps) or describes (even steps) what they got.
//   reveal  one letter after the other, one link at a time, in step on all phones.
//           Its owner turns the pages, the host can too, and once a page has been up
//           for a while anybody can. When a letter is open, everybody may stick a
//           stamp on the link they like best.
//   awards  one small prize each (awards.ts), and all letters to keep.
//
// The way of a letter: nobody ever gets one twice. An odd table does the whole trip
// and so ends with a sentence, which is the punchline: what came in and what came out.
// An even table would end with a picture, so it leaves out one player per letter,
// except for four, where that would leave a single drawing. Letters hop in a zigzag
// instead of always going to the neighbour, so you don't get everything from the
// same person.
//
// Weight: every change of the state sends every phone its whole view, and a drawing is
// up to 14 kB. So a view carries drawings only in the one state right after they are
// new (`parcel`), and phones keep them. A phone that has none (reload, new tab) asks
// with `resend` and gets a parcel of its own. Reactions never come here at all; they go
// over the realtime channel.
//
// Lost phones: whatever somebody has so far lies here as a draft. When the time is up,
// the phones get CLOSING ms to send the latest, then drafts count as handed in, and
// where there is nothing, the postman fills in.
import { cleanText, defineParty, type Env, onlineIds, type PartyState, type PartyView, pick, type PlayerId, shuffle } from '../party/party'
import { type Award, giveAwards } from './awards'
import { FILLER_DRAWINGS, FILLER_TEXTS } from './fillers'
import { IDEAS } from './ideas'
import { inkOk } from './ink'

export type Pace = 'relaxed' | 'normal' | 'quick' | 'none'
export type Trip = 'whole' | 'short'
export interface Settings {
  pace: Pace
  /** Only matters from seven players on. */
  trip: Trip
}
export type Kind = 'write' | 'draw' | 'describe'

/** Seconds per task. */
export const PACE: Record<Pace, Record<Kind, number> | null> = {
  relaxed: { write: 120, draw: 180, describe: 100 },
  normal: { write: 80, draw: 120, describe: 70 },
  quick: { write: 45, draw: 70, describe: 40 },
  none: null,
}
export const MAX_TEXT = 100
const SHORT_TRIP = 5
/** After the end of a step: time for the last drafts to come in. */
export const CLOSING = 1500
/** Everybody else is done: how long to wait for a phone that dropped out just now … */
export const GRACE = 20_000
/** … and if all of them dropped out at once, it was the host's phone, and they need longer to find it again. */
export const HOST_GRACE = 45_000
/** From then on anybody may turn the page. */
export const PAGE_FREE = 15_000

export const kindOf = (step: number): Kind => (step === 0 ? 'write' : step % 2 ? 'draw' : 'describe')

/** How many links a letter gets. */
export function stopsFor(players: number, trip: Trip = 'whole'): number {
  const whole = players % 2 || players === 4 ? players : players - 1
  return trip === 'short' ? Math.min(whole, SHORT_TRIP) : whole
}

/** Seats from the owner to whoever has the letter in `step`: 0, 1, -1, 2, -2 … */
const hop = (step: number) => (step % 2 ? (step + 1) / 2 : -step / 2)
const seatAt = (chain: number, step: number, n: number) => (chain + hop(step) + n) % n
const chainAt = (seat: number, step: number, n: number) => (seat - hop(step) + n) % n

export interface Seat {
  id: PlayerId
  name: string
}

export interface Link {
  by: PlayerId
  text?: string
  ink?: string
  /** Filled in by the postman. */
  auto?: true
  ms: number
}

interface Draft {
  done: boolean
  text?: string
  ink?: string
  ms: number
}

interface Round {
  n: number
  phase: 'work' | 'reveal' | 'awards'
  /** Who plays, shuffled. Letter i belongs to seats[i]. */
  seats: Seat[]
  stops: number
  step: number
  chains: Link[][]
  /** This step's work, by seat. */
  drafts: (Draft | null)[]
  startedAt: number
  endsAt: number | null
  /** The clock has been put back once because the host's phone was asleep. */
  late: boolean
  /** Only offline players are missing: go on without them then. */
  graceUntil: number | null
  /** Seats that were already empty when the step began. Nobody waits for those. */
  gone: number[]
  show: { chain: number; shown: number; at: number }
  likes: { by: PlayerId; chain: number; link: number }[]
  awards: Award[]
  /** Which state (seq) carries drawings, and whether for one player only. */
  parcel: { seq: number; to: PlayerId | null; chain: number }
}

export interface StilleState extends PartyState {
  settings: Settings
  rounds: number
  round: Round | null
}

export interface LinkView {
  by: PlayerId
  text?: string
  /** Only in a parcel. */
  ink?: string
  drawn: boolean
  auto: boolean
  likes: number
  liked: boolean
}

export interface Task {
  kind: Kind
  done: boolean
  /** What to draw. */
  text?: string
  /** The postman wrote it, so it is one of ours, and everybody reads it in their own language. */
  auto?: true
  /** What to describe. Only in a parcel. */
  ink?: string
  /** The host has a draft of mine, in case this phone lost it. */
  saved: boolean
  /** That draft, only in a parcel for me. */
  draft?: string
  /** Who gets it next; null on the last step. */
  next: PlayerId | null
}

export interface RoundView {
  n: number
  phase: Round['phase']
  seats: Seat[]
  stops: number
  step: number
  work: { task: Task | null; done: PlayerId[]; startedAt: number; endsAt: number | null } | null
  show: { chain: number; owner: PlayerId; shown: number; at: number; next: PlayerId | null; links: LinkView[] } | null
  end: { awards: Award[]; letters: { owner: PlayerId; links: LinkView[] }[] } | null
}

export interface StilleView extends PartyView {
  settings: Settings
  round: RoundView | null
}

export type StilleIntent =
  | { type: 'start' }
  | { type: 'lobby' }
  | { type: 'skip' }
  | { type: 'settings'; settings: Partial<Settings> }
  /** `key` = taskKey(); anything for another task is too late. */
  | { type: 'draft' | 'done'; key: string; text?: string; ink?: string }
  | { type: 'reopen'; key: string }
  | { type: 'resend'; chain?: number }
  /** `at` = pageKey(), so two people turning the page at once turn one page. */
  | { type: 'next'; at: string }
  | { type: 'like'; chain: number; link: number }
  /** Handled in party.ts. */
  | { type: 'kick'; target: PlayerId }

export const taskKey = (r: { n: number; step: number }) => `${r.n}.${r.step}`
export const pageKey = (r: { n: number }, show: { chain: number; shown: number }) => `${r.n}.${show.chain}.${show.shown}`

const online = (s: StilleState, id: PlayerId) => s.players.some((p) => p.id === id && p.connected)

function begin(s: StilleState, r: Round, step: number, env: Env): StilleState {
  const time = PACE[s.settings.pace]
  const round: Round = {
    ...r,
    step,
    drafts: r.seats.map(() => null),
    startedAt: env.now,
    endsAt: time ? env.now + time[kindOf(step)] * 1000 : null,
    late: false,
    graceUntil: null,
    gone: r.seats.flatMap((p, i) => (online(s, p.id) ? [] : [i])),
    parcel: { seq: s.seq + 1, to: null, chain: -1 },
  }
  return { ...s, round }
}

/** Everything on the desk goes into its letter, and the letters move on. */
function close(s: StilleState, env: Env): StilleState {
  const r = s.round!
  const n = r.seats.length
  const used = new Set(r.chains.flatMap((c) => c.flatMap((l) => (l.auto ? [l.text ?? l.ink!] : []))))
  const fresh = <T extends string>(from: readonly T[]) => {
    const left = from.filter((x) => !used.has(x))
    const one = pick(left.length ? left : from, env.rng)
    used.add(one)
    return one
  }
  const kind = kindOf(r.step)
  const chains = r.chains.map((links, c): Link[] => {
    const seat = seatAt(c, r.step, n)
    const d = r.drafts[seat]
    const by = r.seats[seat].id
    const link: Link =
      kind === 'draw'
        ? d?.ink ? { by, ink: d.ink, ms: d.ms } : { by, ink: fresh(FILLER_DRAWINGS), auto: true, ms: 0 }
        : d?.text ? { by, text: d.text, ms: d.ms } : { by, text: fresh(kind === 'write' ? IDEAS : FILLER_TEXTS), auto: true, ms: 0 }
    return [...links, link]
  })
  const next = { ...r, chains, drafts: [], endsAt: null, graceUntil: null }
  if (r.step + 1 < r.stops) return begin(s, next, r.step + 1, env)
  return { ...s, round: { ...next, phase: 'reveal', show: { chain: 0, shown: 0, at: env.now } } }
}

/** Is there anybody left to wait for? */
function settle(s: StilleState, env: Env): StilleState {
  const r = s.round
  if (r?.phase !== 'work') return s
  const missing = r.seats.flatMap((p, i) => (r.drafts[i]?.done ? [] : [i]))
  if (missing.some((i) => online(s, r.seats[i].id))) return r.graceUntil === null ? s : { ...s, round: { ...r, graceUntil: null } }
  const back = missing.filter((i) => !r.gone.includes(i) && s.players.some((p) => p.id === r.seats[i].id))
  if (!back.length) return close(s, env)
  if (r.graceUntil !== null) return s
  const alone = onlineIds(s).length < 2
  return { ...s, round: { ...r, graceUntil: env.now + (alone ? HOST_GRACE : GRACE) } }
}

function awards(s: StilleState): StilleState {
  const r = s.round!
  const likes = r.likes.map((l) => ({ to: r.chains[l.chain][l.link].by }))
  const letters = r.chains.map((links, i) => ({ owner: r.seats[i].id, links }))
  return { ...s, round: { ...r, phase: 'awards', awards: giveAwards(r.seats.map((p) => p.id), letters, likes) } }
}

function turnPage(s: StilleState, env: Env, wholeLetter = false): StilleState {
  const r = s.round!
  const { chain, shown } = r.show
  if (shown < r.stops && !wholeLetter)
    return { ...s, round: { ...r, show: { chain, shown: shown + 1, at: env.now }, parcel: { seq: s.seq + 1, to: null, chain } } }
  if (chain + 1 >= r.chains.length) return awards(s)
  return { ...s, round: { ...r, show: { chain: chain + 1, shown: 0, at: env.now } } }
}

function start(s: StilleState, env: Env): StilleState {
  const here = s.players.filter((p) => p.connected)
  if (here.length < game.min || (s.round && s.round.phase !== 'awards')) return s
  const seats = shuffle(here, env.rng).map(({ id, name }) => ({ id, name }))
  const n = s.rounds + 1
  const round: Round = {
    n,
    phase: 'work',
    seats,
    stops: stopsFor(seats.length, s.settings.trip),
    step: 0,
    chains: seats.map(() => []),
    drafts: [],
    startedAt: 0,
    endsAt: null,
    late: false,
    graceUntil: null,
    gone: [],
    show: { chain: 0, shown: 0, at: 0 },
    likes: [],
    awards: [],
    parcel: { seq: 0, to: null, chain: -1 },
  }
  return begin({ ...s, rounds: n }, round, 0, env)
}

function intent(s: StilleState, by: PlayerId, i: StilleIntent, env: Env): StilleState {
  const r = s.round
  const host = by === s.hostId
  const seat = r ? r.seats.findIndex((p) => p.id === by) : -1
  const setDraft = (d: Draft): StilleState => ({ ...s, round: { ...r!, drafts: r!.drafts.map((x, k) => (k === seat ? d : x)) } })

  switch (i.type) {
    case 'start':
      return host ? start(s, env) : s
    case 'lobby':
      return host && r ? { ...s, round: null } : s
    case 'settings': {
      const next = { ...s.settings }
      const want: unknown = i.settings
      if (!host || typeof want !== 'object' || !want) return s
      const { pace, trip } = want as Record<string, unknown>
      if (typeof pace === 'string' && Object.hasOwn(PACE, pace)) next.pace = pace as Pace
      if (trip === 'whole' || trip === 'short') next.trip = trip
      return next.pace === s.settings.pace && next.trip === s.settings.trip ? s : { ...s, settings: next }
    }
    case 'skip': {
      if (!host || !r) return s
      if (r.phase === 'reveal') return turnPage(s, env, true)
      if (r.phase !== 'work') return s
      // The clock jumps to the end, so that the phones hand in what they have. Asked again: no more waiting.
      if (r.endsAt !== null && r.endsAt - env.now <= CLOSING) return close(s, env)
      return { ...s, round: { ...r, endsAt: env.now + CLOSING } }
    }
    case 'draft':
    case 'done': {
      if (r?.phase !== 'work' || seat < 0 || i.key !== taskKey(r)) return s
      const old = r.drafts[seat]
      if (old?.done) return s
      const done = i.type === 'done'
      const ms = Math.max(0, env.now - r.startedAt)
      if (kindOf(r.step) === 'draw') {
        if (!inkOk(i.ink)) return s
        if (!done && old?.ink === i.ink) return s
        const next = setDraft({ done, ink: i.ink, ms })
        return done ? settle(next, env) : next
      }
      const text = cleanText(i.text, MAX_TEXT)
      if (done ? !text : text === (old?.text ?? '')) return s
      const next = setDraft({ done, text, ms })
      return done ? settle(next, env) : next
    }
    case 'reopen': {
      const d = r?.phase === 'work' && seat >= 0 && i.key === taskKey(r) ? r.drafts[seat] : null
      return d?.done ? settle(setDraft({ ...d, done: false }), env) : s
    }
    case 'resend': {
      if (!r) return s
      const chain = r.phase === 'reveal' ? r.show.chain : r.phase === 'awards' ? i.chain : -1
      if (r.phase === 'work' ? seat < 0 : typeof chain !== 'number' || !Object.hasOwn(r.chains, chain)) return s
      return { ...s, round: { ...r, parcel: { seq: s.seq + 1, to: by, chain: chain! } } }
    }
    case 'next': {
      if (r?.phase !== 'reveal' || i.at !== pageKey(r, r.show)) return s
      const owner = r.seats[r.show.chain].id
      const free = env.now - r.show.at >= PAGE_FREE
      return host || by === owner || !online(s, owner) || free ? turnPage(s, env) : s
    }
    case 'like': {
      if (r?.phase !== 'reveal' || i.chain !== r.show.chain || r.show.shown < r.stops) return s
      const { chain, link } = i
      if (!Number.isInteger(link) || !r.chains[chain][link] || r.chains[chain][link].by === by) return s
      const mine = r.likes.find((l) => l.by === by && l.chain === chain)
      const likes = r.likes.filter((l) => l !== mine)
      if (mine?.link !== link) likes.push({ by, chain, link })
      return { ...s, round: { ...r, likes } }
    }
    default:
      return s
  }
}

function tick(s: StilleState, env: Env): StilleState {
  const r = s.round
  if (r?.phase !== 'work') return s
  if (r.graceUntil !== null && env.now >= r.graceUntil) return close(s, env)
  if (r.endsAt === null || env.now < r.endsAt + CLOSING) return s
  // Long past the end: the host's phone was asleep, and nobody could hand in. Give them a moment.
  if (!r.late && env.now > r.endsAt + CLOSING + 4000) return { ...s, round: { ...r, late: true, endsAt: env.now + 8000 } }
  return close(s, env)
}

function view(s: StilleState, me: PlayerId): Omit<StilleView, keyof PartyView> {
  const r = s.round
  if (!r) return { settings: s.settings, round: null }
  const { phase, seats, stops, step } = r
  const n = seats.length
  const parcel = r.parcel.seq === s.seq && (r.parcel.to === null || r.parcel.to === me) ? r.parcel : null

  const links = (chain: number, shown: number, full: (k: number) => boolean): LinkView[] =>
    r.chains[chain].slice(0, shown).map((l, k) => {
      const likes = r.likes.filter((x) => x.chain === chain && x.link === k)
      return {
        by: l.by,
        ...(l.text !== undefined && { text: l.text }),
        ...(l.ink !== undefined && full(k) && { ink: l.ink }),
        drawn: l.ink !== undefined,
        auto: !!l.auto,
        likes: likes.length,
        liked: likes.some((x) => x.by === me),
      }
    })

  const work = (): RoundView['work'] => {
    const seat = seats.findIndex((p) => p.id === me)
    const mine = r.drafts[seat]
    const got = seat >= 0 && step > 0 ? r.chains[chainAt(seat, step, n)][step - 1] : null
    const draft = parcel?.to === me ? (mine?.ink ?? mine?.text) : undefined
    return {
      task: seat < 0 ? null : {
        kind: kindOf(step),
        done: !!mine?.done,
        ...(got?.text !== undefined && { text: got.text, ...(got.auto && { auto: got.auto }) }),
        ...(parcel && got?.ink !== undefined && { ink: got.ink }),
        saved: !!(mine?.ink ?? mine?.text),
        ...(draft && { draft }),
        next: step + 1 < stops ? seats[seatAt(chainAt(seat, step, n), step + 1, n)].id : null,
      },
      done: seats.flatMap((p, i) => (r.drafts[i]?.done ? [p.id] : [])),
      startedAt: r.startedAt,
      endsAt: r.endsAt,
    }
  }

  const { chain, shown, at } = r.show
  return {
    settings: s.settings,
    round: {
      n: r.n,
      phase,
      seats,
      stops,
      step,
      work: phase === 'work' ? work() : null,
      show: phase === 'reveal'
        ? {
            chain, shown, at,
            owner: seats[chain].id,
            next: shown < stops ? r.chains[chain][shown].by : null,
            // Everybody gets the newest link; who asked gets the whole letter so far.
            links: links(chain, shown, (k) => parcel?.chain === chain && (parcel.to === me || k === shown - 1)),
          }
        : null,
      end: phase === 'awards'
        ? { awards: r.awards, letters: seats.map((p, c) => ({ owner: p.id, links: links(c, stops, () => parcel?.to === me && parcel.chain === c) })) }
        : null,
    },
  }
}

export const game = defineParty<StilleState, StilleView, StilleIntent>({
  id: 'stille-post',
  min: 3,
  max: 10,
  create: () => ({ settings: { pace: 'normal', trip: 'whole' }, rounds: 0, round: null }),
  intent,
  tick,
  inRound: (s, id) => !!s.round && s.round.phase !== 'awards' && s.round.seats.some((p) => p.id === id),
  // Their seat stays in the letters; the postman does the rest of the work.
  removed: (s) => s,
  roster: settle,
  view,
})
