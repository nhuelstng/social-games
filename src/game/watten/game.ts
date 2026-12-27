// Watten: the quick Bavarian card game for two pairs, five cards each, three tricks win. It is
// about bidding with nothing in your hand and about winking at your partner without the others seeing it.
//
// Which Watten? The one common in Upper and Lower Bavaria ("Kritisch-Watten", after the
// descriptions on pagat.com and the German Wikipedia): 32 cards; forehand (left of the dealer) names the
// Schlag (a rank), then the dealer names the Farbe (a suit); only then do the other two pick up their cards.
// Strongest first: Maxi (Herz-König), Belli (Schellen-7), Spitz (Eichel-7), the Rechte (the Schlag in the
// named suit), the other Schläge (equal, the first one played wins), the Farbe (A K O U 10 9 8 7), then the suit led.
// Nobody has to follow suit, except when the Rechte is the first card of the deal ("Trumpf oder Kritisch").
// A deal is worth 2. Any side may raise by one at any time, in turns; folding costs what was on the
// table before. To 11, because that is a quarter of an hour (15 as a house rule). Not used: taking a
// Kritischer from the cut, which means nothing without a real pack, and winning at once with all three Kritische.
// Gespannt (two points short): that side can't raise, since it has nothing to gain, and the other one would always
// raise, since it has nothing to lose. So after the calls the table offers 3 by itself: "stay for 3 or give away
// 2", which is how it is played in many places anyway.
// Second house rule: "Schönere", forehand may ask the dealer for five new cards for both of them.
//
// Always four seats. With one to three people the computer (bot.ts) sits in the empty ones, because the two-handed game has
// no partner, and without a partner there are no signs. Two people choose: together, or against each other. Newcomers
// take over a computer's seat at the next deal.
//
// Signs (Deuten): once per trick, everyone may pull a face. The partner always understands it. The others only see
// that something twitched (`view` tells them no more than that), and if they tap that face while it lasts, they
// have seen it too. But eyes are good for one look per trick, and scratching your nose looks exactly the same from the
// corner of an eye. A sign may be a lie. Then it lies to your partner as well.
//
// Phases of a deal: schlag → farbe → play → done, with an open bid stopping play. rules.ts has the deal, this file
// the evening around it: seats, scores, clocks, and the computer's moments.
import { defineParty, type Env, type PartyState, type PartyView, type PlayerId } from '../party/party'
import { chooseCard, chooseFarbe, chooseSchlag, chooseSign, type Peek, reply, wantsRaise } from './bot'
import {
  answerFresh, askFresh, type Bid, callOf, type Card, type Deal, fold, forehand, knows, legalCards, type Look, lookAt, makeSign, maySign, mayLook,
  nameFarbe, nameSchlag, newDeal, otherTeam, type Play, playCard, raise, raiseTo, type Rank, type Result, type Sign, type SignKind, sorted, stay, type Suit, type Team, teamOf,
} from './rules'

/** The faces to choose from. A computer's name belongs to its face. */
export const FACES = ['Wiggerl', 'Vroni', 'Korbinian', 'Zenzi', 'Beppo', 'Resi'] as const
export const TARGETS = [11, 15] as const

export interface Settings {
  target: number
  /** "Schönere": forehand may ask for new cards. */
  fresh: boolean
}
export interface Chair {
  /** null = the computer. */
  id: PlayerId | null
  name: string
  face: number
}
export type NewsKind = 'schlag' | 'farbe' | 'bid' | 'stay' | 'fold' | 'fresh' | 'yes' | 'no'
/** What somebody said out loud. */
export interface News {
  n: number
  seat: number
  k: NewsKind
  v?: string | number
}
interface Round {
  n: number
  chairs: Chair[]
  scores: [number, number]
  /** One line per deal on the slate. */
  slate: { team: Team; points: number }[]
  deal: Deal
  /** Counts the deals of this match. */
  no: number
  news: News[]
  /** What everybody is waiting for right now, and since when. */
  key: string
  since: number
  /** The host had the computer act for this `key`. */
  helped: string
  actAt: number
  /** After a deal: when the next one starts by itself, and who doesn't want to wait. */
  nextAt: number
  ready: PlayerId[]
  /** Who laid their cards open after a deal. */
  shown: number[]
  over: Team | null
}
interface Common {
  settings: Settings
  /** Matches won. */
  wins: Record<PlayerId, number>
}
export interface WattenState extends PartyState, Common {
  seats: (PlayerId | null)[]
  faces: Record<PlayerId, number>
  /** Offline since. */
  away: Record<PlayerId, number>
  round: Round | null
}

/** Without `kind`, all you know is that something twitched. */
export type SignView = Pick<Sign, 'n' | 'seat' | 'trick' | 'until'> & Partial<Pick<Sign, 'kind' | 'caught'>>
export interface TableView {
  n: number
  no: number
  me: number | null
  chairs: (Chair & { away: boolean })[]
  scores: [number, number]
  slate: Round['slate']
  dealer: number
  stage: Deal['stage']
  asked: Deal['asked']
  schlag: Rank | null
  farbe: Suit | null
  turn: number
  trick: Play[]
  past: Deal['past']
  stake: number
  raised: Team | null
  bid: Omit<Bid, 'folds'> | null
  /** Your partner wants to fold and it is up to you. Only for that side. */
  folds: number[]
  signs: SignView[]
  looks: Look[]
  result: Result | null
  counts: number[]
  /** null: you may not pick them up yet, or you are only watching. */
  hand: Card[] | null
  legal: Card[]
  canRaise: number | null
  /** May ask for new cards now. */
  canAsk: boolean
  maySign: boolean
  mayLook: boolean
  waiting: number[]
  since: number
  helped: boolean
  news: News[]
  nextAt: number
  ready: PlayerId[]
  shown: { seat: number; cards: Card[] }[]
  over: Team | null
}
export interface WattenView extends PartyView, Common {
  /** Who would sit where if it started now. */
  chairs: Chair[]
  table: TableView | null
}

export type WattenIntent =
  | { type: 'settings'; settings: Partial<Settings> }
  /** Before the match: change places, with whoever sits there. */
  | { type: 'sit'; seat: number }
  | { type: 'face'; face: number }
  | { type: 'start' }
  | { type: 'schlag'; rank: Rank }
  | { type: 'farbe'; suit: Suit }
  | { type: 'fresh' }
  | { type: 'freshly'; yes: boolean }
  | { type: 'card'; card: Card }
  | { type: 'raise'; to: number }
  | { type: 'answer'; to: number; yes: boolean }
  | { type: 'sign'; kind: SignKind }
  | { type: 'look'; at: number }
  | { type: 'next' }
  | { type: 'show' }
  /** Host: the computer goes on for whoever everybody is waiting for. */
  | { type: 'skip' }
  | { type: 'lobby' }

const GONE = 5000
/** Time to pull a face before the computer leads. */
const DEUTEN = 2800
const NEXT = 9000

// ---------- seats and faces ----------

function seated(s: Pick<WattenState, 'seats' | 'players'>): (PlayerId | null)[] {
  const seats = s.seats.map((id) => (id && s.players.some((p) => p.id === id) ? id : null))
  // The second one to come sits opposite the first: two people play together unless they say otherwise.
  for (const p of s.players) if (!seats.includes(p.id)) {
    const free = [0, 2, 1, 3].find((i) => !seats[i])
    if (free !== undefined) seats[free] = p.id
  }
  return seats
}
function chairsFor(s: WattenState): Chair[] {
  const seats = seated(s), taken = new Set<number>()
  const wish = seats.map((id) => {
    const f = id && Object.hasOwn(s.faces, id) ? s.faces[id] : undefined
    if (f === undefined || taken.has(f)) return undefined
    taken.add(f)
    return f
  })
  return seats.map((id, i) => {
    let face = wish[i]
    if (face === undefined) taken.add((face = FACES.findIndex((_, f) => !taken.has(f))))
    return { id, name: s.players.find((p) => p.id === id)?.name ?? FACES[face], face }
  })
}

// ---------- the evening ----------

const keyOf = (r: Pick<Round, 'deal' | 'no'>) => {
  const d = r.deal
  return `${r.no}/${d.stage}/${d.asked === 'open' ? 'ask' : ''}/${d.bid?.to ?? ''}/${d.past.length}/${d.trick.length}`
}
/** Seats somebody is waiting for. Only people on the asked side are asked, if there are any. */
function waitingFor(r: Pick<Round, 'deal' | 'chairs'>): number[] {
  const d = r.deal
  if (d.stage === 'done') return []
  if (!d.bid) return [d.turn]
  const team = otherTeam(d.bid.team), both = [team, team + 2]
  const people = both.filter((i) => r.chairs[i].id !== null)
  return people.length ? people : both
}
const isGone = (s: WattenState, id: PlayerId, now: number) => s.away[id] !== undefined && now - s.away[id] > GONE
function driven(s: WattenState, seat: number, now: number): boolean {
  const r = s.round!, { id } = r.chairs[seat]
  return id === null || r.helped === r.key || isGone(s, id, now)
}

export function peek(d: Deal, seat: number, scores: readonly number[], target: number): Peek {
  return {
    seat, dealer: d.dealer, hand: d.hands[seat], schlag: d.schlag, farbe: d.farbe, turn: d.turn, trick: d.trick, past: d.past,
    stake: d.stake, raised: d.raised, bid: d.bid, signs: d.signs.filter((x) => knows(x, seat)), scores, target,
  }
}

const say = (r: Round, seat: number, k: NewsKind, v?: string | number): Round => ({
  ...r,
  news: [...r.news.slice(-3), { n: (r.news.at(-1)?.n ?? 0) + 1, seat, k, ...(v === undefined ? {} : { v }) }],
})

/** Puts a changed deal on the table: clocks, and the slate when it is over. */
function put(s: WattenState, r0: Round, deal: Deal, env: Env): WattenState {
  let r: Round = { ...r0, deal }
  const key = keyOf(r)
  if (key !== r0.key) {
    const wait = deal.bid ? 1100 : deal.stage === 'play' && !deal.past.length && !deal.trick.length ? DEUTEN : deal.trick.length === 4 ? 1900 : r0.deal.bid ? 1300 : 800
    r = { ...r, key, since: env.now, actAt: env.now + wait + env.rng() * 400 }
  }
  if (deal.result && !r0.deal.result) {
    const { team, points } = deal.result
    const scores: [number, number] = [...r.scores]
    scores[team] += points
    r = { ...r, scores, slate: [...r.slate, { team, points }], nextAt: env.now + NEXT, ready: [], shown: [] }
  }
  return { ...s, round: r }
}
const blank = { news: [], key: '', since: 0, helped: '', actAt: 0, nextAt: 0, ready: [], shown: [], over: null }
function start(s: WattenState, env: Env): WattenState {
  const seats = seated(s)
  const r: Round = { ...blank, n: (s.round?.n ?? 0) + 1, no: 1, chairs: chairsFor({ ...s, seats }), scores: [0, 0], slate: [], deal: newDeal(Math.floor(env.rng() * 4), env.rng) }
  return put({ ...s, seats }, r, r.deal, env)
}
/** The next deal, or the end of the match. */
function goOn(s: WattenState, env: Env): WattenState {
  const r = s.round!, over = ([0, 1] as const).find((t) => r.scores[t] >= s.settings.target)
  if (over !== undefined) {
    const wins = { ...s.wins }
    r.chairs.forEach((c, i) => {
      if (c.id && teamOf(i) === over) wins[c.id] = (wins[c.id] ?? 0) + 1
    })
    return { ...s, wins, round: { ...r, over } }
  }
  // Whoever came in the meantime takes over from the computer.
  const now = chairsFor(s)
  const chairs = r.chairs.map((c, i) => (c.id === null && now[i].id !== null ? now[i] : c))
  const free = FACES.map((_, f) => f).filter((f) => !chairs.some((c) => c.face === f))
  const clash = chairs.map((c, i) => (chairs.findIndex((x) => x.face === c.face) < i ? free.shift()! : c.face))
  const next: Round = { ...r, ...blank, no: r.no + 1, chairs: chairs.map((c, i) => ({ ...c, face: clash[i], name: c.id ? c.name : FACES[clash[i]] })) }
  return put(s, next, newDeal((r.deal.dealer + 1) % 4, env.rng), env)
}

/** One move of the deal by somebody at the table, person or computer. Returns `s` if it doesn't apply. */
function move(s: WattenState, seat: number, i: WattenIntent, env: Env): WattenState {
  const r = s.round!, d = r.deal, { target } = s.settings
  const done = (deal: Deal, k?: NewsKind, v?: string | number) => (deal === d ? s : put(s, k ? say(r, seat, k, v) : r, deal, env))
  switch (i.type) {
    case 'schlag': return done(nameSchlag(d, seat, i.rank), 'schlag', i.rank)
    case 'farbe': return done(nameFarbe(d, seat, i.suit, r.scores, target, env.now), 'farbe', i.suit)
    case 'fresh': return s.settings.fresh ? done(askFresh(d, seat), 'fresh') : s
    case 'freshly': return typeof i.yes === 'boolean' ? done(answerFresh(d, seat, i.yes), i.yes ? 'yes' : 'no') : s
    case 'card': return done(playCard(d, seat, i.card))
    case 'raise': return done(raise(d, seat, i.to, r.scores, target, env.now), 'bid', i.to)
    case 'sign': return done(makeSign(d, seat, i.kind, env.now))
    case 'look': return done(lookAt(d, seat, i.at, env.now))
    case 'answer': {
      if (!d.bid || d.bid.team === teamOf(seat) || i.to !== d.bid.to || typeof i.yes !== 'boolean') return s
      if (i.yes) return done(stay(d), 'stay', d.bid.to)
      // One partner alone doesn't throw the cards away, unless there is nobody to ask.
      const folds = [...new Set([...d.bid.folds, seat])]
      const open = waitingFor(r).filter((x) => !folds.includes(x) && !driven(s, x, env.now))
      if (!open.length) return done(fold(d), 'fold')
      return folds.length === d.bid.folds.length ? s : done({ ...d, bid: { ...d.bid, folds } })
    }
    default: return s
  }
}

/** Faces and glances of the computers. They hold nothing up. */
function aside(s: WattenState, env: Env): WattenState {
  const r = s.round!, d = r.deal
  for (const seat of [0, 1, 2, 3]) {
    if (r.chairs[seat].id !== null) continue
    if (mayLook(d, seat)) {
      // About every other sign gets noticed by one of the two. `kind` is not looked at: a twitch is a twitch.
      const twitch = d.signs.find((x) => teamOf(x.seat) !== teamOf(seat) && env.now < x.until)
      if (twitch && env.rng() < 0.1) return move(s, seat, { type: 'look', at: twitch.seat }, env)
    }
    const watched = d.looks.some((l) => l.at === seat && env.now < l.until)
    if (maySign(d, seat) && !watched && !d.bid && env.rng() < (d.past.length ? 0.07 : 0.25)) {
      const kind = chooseSign(peek(d, seat, r.scores, s.settings.target), env.rng)
      if (kind) return move(s, seat, { type: 'sign', kind }, env)
    }
  }
  return s
}

/** The computer's turn, for itself or for somebody who is away. */
function act(s: WattenState, seat: number, env: Env): WattenState {
  const r = s.round!, d = r.deal, { target } = s.settings
  const p = peek(d, seat, r.scores, target)
  if (d.stage === 'schlag') {
    // New cards help the dealer as much as us, so the computer only agrees, it never asks.
    if (d.asked === 'open') return move(s, seat, { type: 'freshly', yes: env.rng() < 0.5 }, env)
    return move(s, seat, { type: 'schlag', rank: chooseSchlag(p, env.rng) }, env)
  }
  if (d.stage === 'farbe') return move(s, seat, { type: 'farbe', suit: chooseFarbe(p, env.rng) }, env)
  // It bids its own points up, never those of somebody who is away.
  const own = r.chairs[seat].id === null, to = own ? raiseTo(d, teamOf(seat), r.scores, target) : null
  if (d.bid) {
    const a = reply(p, to !== null, env.rng)
    if (a === 'raise' && to !== null) return move(s, seat, { type: 'raise', to }, env)
    return move(s, seat, { type: 'answer', to: d.bid.to, yes: a !== 'fold' }, env)
  }
  if (to !== null && wantsRaise(p, env.rng)) return move(s, seat, { type: 'raise', to }, env)
  return move(s, seat, { type: 'card', card: chooseCard(p, env.rng) }, env)
}

const seatOf = (s: WattenState, id: PlayerId) => s.round?.chairs.findIndex((c) => c.id === id) ?? -1

export const game = defineParty<WattenState, WattenView, WattenIntent>({
  id: 'watten',
  min: 1,
  max: 4,
  create: () => ({ settings: { target: 11, fresh: false }, wins: {}, seats: [null, null, null, null], faces: {}, away: {}, round: null }),

  intent: (s, by, i, env) => {
    const host = by === s.hostId, r = s.round, running = !!r && r.over === null
    switch (i.type) {
      case 'settings': {
        if (!host || running || !i.settings || typeof i.settings !== 'object') return s
        const { target, fresh } = i.settings
        const next = {
          target: TARGETS.find((x) => x === target) ?? s.settings.target,
          fresh: typeof fresh === 'boolean' ? fresh : s.settings.fresh,
        }
        return next.target === s.settings.target && next.fresh === s.settings.fresh ? s : { ...s, settings: next }
      }
      case 'sit': {
        const seats = seated(s), from = seats.indexOf(by)
        if (running || ![0, 1, 2, 3].includes(i.seat) || i.seat === from || from < 0) return s
        seats[from] = seats[i.seat]
        seats[i.seat] = by
        return { ...s, seats }
      }
      case 'face': {
        const f = i.face
        const taken = chairsFor(s).some((c) => c.id !== null && c.id !== by && c.face === f)
        if (running || !Number.isInteger(f) || f < 0 || f >= FACES.length || taken || s.faces[by] === f) return s
        return { ...s, faces: { ...s.faces, [by]: f } }
      }
      case 'start':
        return host && !running ? start(s, env) : s
      case 'lobby':
        return host && r ? { ...s, round: null } : s
      case 'skip':
        if (!host || !running) return s
        if (r.deal.stage === 'done') return goOn(s, env)
        return r.helped === r.key ? s : { ...s, round: { ...r, helped: r.key, actAt: env.now } }
      default: {
        const seat = seatOf(s, by)
        if (!running || seat < 0) return s
        if (i.type === 'show') return r.deal.stage === 'done' && r.deal.hands[seat].length && !r.shown.includes(seat) ? { ...s, round: { ...r, shown: [...r.shown, seat] } } : s
        if (i.type === 'next') {
          if (r.deal.stage !== 'done' || r.ready.includes(by)) return s
          const ready = [...r.ready, by]
          const all = r.chairs.every((c) => c.id === null || ready.includes(c.id) || !s.players.find((p) => p.id === c.id)?.connected)
          return all ? goOn(s, env) : { ...s, round: { ...r, ready } }
        }
        return move(s, seat, i, env)
      }
    }
  },

  tick: (s, env) => {
    const r = s.round
    if (!r || r.over !== null) return s
    const d = r.deal
    if (d.stage === 'done') return env.now >= r.nextAt ? goOn(s, env) : s
    const wait = waitingFor(r)
    const free = wait.every((x) => driven(s, x, env.now))
    if (d.bid && !free && env.now >= d.bid.endsAt) {
      // No answer is an answer: you play on. Unless one of you had already given up.
      const [seat] = d.bid.folds.length ? d.bid.folds : wait
      return put(s, say(r, seat, d.bid.folds.length ? 'fold' : 'stay', d.bid.to), d.bid.folds.length ? fold(d) : stay(d), env)
    }
    if (free && env.now >= r.actAt) {
      const next = act(s, wait[d.bid && wait.length > 1 && env.rng() < 0.5 ? 1 : 0], env)
      if (next !== s) return next
    }
    return d.stage === 'play' ? aside(s, env) : s
  },

  inRound: (s, id) => !!s.round && s.round.over === null && seatOf(s, id) >= 0,

  removed: (s, id) => {
    const drop = <T,>({ [id]: _, ...rest }: Record<PlayerId, T>) => rest
    const { round: r } = s
    return {
      ...s, wins: drop(s.wins), faces: drop(s.faces), away: drop(s.away), seats: s.seats.map((x) => (x === id ? null : x)),
      round: r && { ...r, chairs: r.chairs.map((c) => (c.id === id ? { ...c, id: null, name: FACES[c.face] } : c)) },
    }
  },

  roster: (s, env) => {
    const away: Record<PlayerId, number> = {}
    for (const p of s.players) if (!p.connected) away[p.id] = s.away[p.id] ?? env.now
    return { ...s, away, seats: seated(s) }
  },

  view: (s, me) => {
    const r = s.round
    const base = { settings: s.settings, wins: s.wins, chairs: chairsFor(s) }
    if (!r) return { ...base, table: null }
    const d = r.deal, i = seatOf(s, me), seat = i >= 0 ? i : null, { target } = s.settings
    const call = callOf(d)
    // Before both have been named, only those who name them may look at their cards.
    const open = seat !== null && (d.stage === 'play' || d.stage === 'done' || seat === d.dealer || seat === forehand(d))
    const table: TableView = {
      n: r.n, no: r.no, me: seat,
      chairs: r.chairs.map((c) => {
        const p = s.players.find((p) => p.id === c.id)
        return { ...c, name: p?.name ?? c.name, away: !!p && !p.connected }
      }),
      scores: r.scores, slate: r.slate,
      dealer: d.dealer, stage: d.stage, asked: d.asked, schlag: d.schlag, farbe: d.farbe, turn: d.turn, trick: d.trick, past: d.past, stake: d.stake, raised: d.raised,
      bid: d.bid && { team: d.bid.team, by: d.bid.by, to: d.bid.to, endsAt: d.bid.endsAt },
      folds: d.bid && seat !== null && teamOf(seat) !== d.bid.team ? d.bid.folds : [],
      signs: d.signs.map(({ n, seat: from, trick, until, kind, caught }) => {
        if (seat === null || !knows({ n, seat: from, trick, until, kind, caught }, seat)) return { n, seat: from, trick, until }
        // Whoever caught it knows about themselves, not about their partner.
        return { n, seat: from, trick, until, kind, caught: teamOf(from) === teamOf(seat) ? caught : [seat] }
      }),
      looks: d.looks, result: d.result,
      counts: d.hands.map((h) => h.length),
      hand: open ? sorted(d.hands[seat], call) : null,
      legal: open && call && !d.bid && d.stage === 'play' && d.turn === seat ? legalCards(d.hands[seat], d.trick.length === 4 ? [] : d.trick, d.past.length, call) : [],
      canRaise: seat === null ? null : raiseTo(d, teamOf(seat), r.scores, target),
      canAsk: s.settings.fresh && d.stage === 'schlag' && !d.asked && seat === forehand(d),
      maySign: seat !== null && maySign(d, seat),
      mayLook: seat !== null && mayLook(d, seat),
      waiting: waitingFor(r), since: r.since, helped: r.helped === r.key,
      news: r.news, nextAt: r.nextAt, ready: r.ready,
      shown: d.stage === 'done' ? r.shown.map((x) => ({ seat: x, cards: sorted(d.hands[x], call) })) : [],
      over: r.over,
    }
    return { ...base, table }
  },
})

/** For the sample player: what the view gives away, in the computer's words. */
export function peekView(t: TableView, target: number): Peek | null {
  if (t.me === null || !t.hand) return null
  return {
    ...t, seat: t.me, hand: t.hand, target, bid: t.bid && { ...t.bid, folds: t.folds },
    signs: t.signs.flatMap((x) => (x.kind ? [{ ...x, kind: x.kind, caught: x.caught ?? [] }] : [])),
  }
}

