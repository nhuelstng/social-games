// Gmoa: settle a few valleys, haggle over wood, barley, hops, cheese and salt, and keep
// the robber Kneißl busy at the neighbours'. Two to six seats; the computer takes the
// empty ones, and plays for anyone who is offline, too slow, or skipped by the host.
//
// rules.ts knows the board game, bot.ts plays it, and this file is the table around it:
// who sits where, whose clock runs, and who may see which cards. No live channel needed,
// so it works over the relays as well.
import { defineParty, type Env, type PartyState, type PartyView, type PlayerId, shuffle } from '../party/party'
import { type Goods, has, type Size, total } from './board'
import { idea, type Peek } from './bot'
import { create, type Game, type Move, type News, openPoints, play, points, waitingFor } from './rules'

export const TARGETS = [7, 10, 12] as const
export const CLOCKS = [0, 90, 180] as const
/** Names for the computer's farms. */
export const NEIGHBOURS = ['Huberbauer', 'Moserin', 'Sepp vom Berg', 'Kramerin', 'Oberwirt'] as const
export const MOST = 6

export interface Settings {
  /** Points to win. */
  target: number
  /** Seconds per turn, 0 for no limit. */
  clock: number
  /** Neighbours from the computer. */
  bots: number
}
export interface Chair {
  /** null: the computer. */
  id: PlayerId | null
  name: string
}
interface Round {
  n: number
  chairs: Chair[]
  game: Game
  /** Turn since when, for the clock. `key` names the turn. */
  key: string
  since: number
  endsAt: number | null
  /** The computer may move from here on. */
  actAt: number
  /** The turn in which the computer helps out, named like `key`. */
  helped: string
  /** The turn in which the computer has made its offer. */
  asked: string
}
interface Common {
  settings: Settings
  /** Games won. */
  wins: Record<PlayerId, number>
}
export interface GmState extends PartyState, Common {
  round: Round | null
  /** Offline since. */
  away: Record<PlayerId, number>
}

export interface SeatView extends Chair {
  /** Goods in hand, as a number. */
  size: number
  cards: number
  lads: number
  /** What everybody can see. Once it is over, all of it. */
  points: number
  away: boolean
}
export interface TableView extends Omit<Game, 'seats' | 'deck'> {
  round: number
  me: number | null
  seats: SeatView[]
  hand: Goods | null
  cards: Game['seats'][number]['cards']
  snacks: number
  /** With hidden points. */
  mine: number
  deck: number
  endsAt: number | null
  waiting: number[]
}
export interface GmView extends PartyView, Common {
  table: TableView | null
}

export type GmIntent = { type: 'settings'; settings: Partial<Settings> } | { type: 'start' } | Move
  /** Host: the computer goes on for whoever everybody is waiting for. */
  | { type: 'skip' }
  | { type: 'lobby' }

const PACE = 950
const GONE = 8000
/** So long the computer waits for answers to its offer, from those who could say yes. */
const HAGGLE = 8000

const keyOf = (g: Game) => (g.stage.k === 'setup' ? `s${g.stage.step}` : `${g.n}`)

export function peek(g: Game, seat: number): Peek {
  const s = g.seats[seat]
  return {
    land: g.land, farms: g.farms, roads: g.roads, longest: g.longest, maibaum: g.maibaum, stage: g.stage, turn: g.turn,
    seat, hand: s.hand, cards: s.cards, snacks: s.snacks, lads: g.seats.map((x) => x.lads), size: g.seats.map((x) => total(x.hand)),
    n: g.n, played: g.played, deck: g.deck.length, robber: g.robber, target: g.target, offers: g.offers,
  }
}

function start(s: GmState, env: Env): GmState {
  const people = s.players.filter((p) => p.connected)
  const bots = Math.min(MOST - people.length, Math.max(s.settings.bots, 2 - people.length))
  const names = shuffle(NEIGHBOURS, env.rng)
  const chairs = shuffle<Chair>([...people.map((p) => ({ id: p.id, name: p.name })), ...Array.from({ length: bots }, (_, i) => ({ id: null, name: names[i] }))], env.rng)
  const size: Size = chairs.length > 4 ? 'big' : 'small'
  const game = create(chairs.length, size, s.settings.target, env.rng)
  return clocked({ ...s, round: { n: (s.round?.n ?? 0) + 1, chairs, game, key: '', since: 0, endsAt: null, actAt: env.now + 1500, helped: '', asked: '' } }, env)
}

/** A new turn starts its clock. */
function clocked(s: GmState, env: Env): GmState {
  const r = s.round!, key = keyOf(r.game)
  if (key === r.key) return s
  return { ...s, round: { ...r, key, since: env.now, endsAt: s.settings.clock ? env.now + s.settings.clock * 1000 : null } }
}

function moved(s: GmState, game: Game, env: Env, more: Partial<Round> = {}): GmState {
  const r = s.round!
  let next = clocked({ ...s, round: { ...r, ...more, game, actAt: env.now + PACE * (0.8 + env.rng() * 0.5) } }, env)
  if (game.stage.k === 'over' && r.game.stage.k !== 'over') {
    const id = r.chairs[game.stage.winner].id
    if (id) next = { ...next, wins: { ...next.wins, [id]: (next.wins[id] ?? 0) + 1 } }
  }
  return next
}

/** Is the computer at work in this seat right now? */
function driven(s: GmState, seat: number, now: number): boolean {
  const r = s.round!, { id } = r.chairs[seat]
  return id === null || r.helped === r.key || (s.away[id] !== undefined && now - s.away[id] > GONE)
}

const seatOf = (s: GmState, id: PlayerId) => s.round?.chairs.findIndex((c) => c.id === id) ?? -1

export const game = defineParty<GmState, GmView, GmIntent>({
  id: 'gmoa',
  min: 1,
  max: MOST,
  create: () => ({ settings: { target: 10, clock: 0, bots: 2 }, wins: {}, round: null, away: {} }),

  intent: (s, by, i, env) => {
    const host = by === s.hostId, r = s.round, running = !!r && r.game.stage.k !== 'over'
    switch (i.type) {
      case 'settings': {
        if (!host || running || !i.settings || typeof i.settings !== 'object') return s
        const ok = <T,>(list: readonly T[], x: unknown, old: T) => (list.includes(x as T) ? (x as T) : old)
        const next = {
          target: ok<number>(TARGETS, i.settings.target, s.settings.target),
          clock: ok<number>(CLOCKS, i.settings.clock, s.settings.clock),
          bots: ok<number>([0, 1, 2, 3], i.settings.bots, s.settings.bots),
        }
        return JSON.stringify(next) === JSON.stringify(s.settings) ? s : { ...s, settings: next }
      }
      case 'start':
        return host && !running ? start(s, env) : s
      case 'lobby':
        return host && r ? { ...s, round: null } : s
      case 'skip':
        return host && running && r.helped !== r.key ? { ...s, round: { ...r, helped: r.key, actAt: env.now } } : s
      default: {
        const seat = seatOf(s, by)
        if (!running || seat < 0) return s
        const g = play(r.game, seat, i, env.rng)
        return g === r.game ? s : moved(s, g, env)
      }
    }
  },

  tick: (s, env) => {
    const r = s.round
    if (!r || r.game.stage.k === 'over') return s
    if (r.endsAt !== null && env.now > r.endsAt && r.helped !== r.key) return { ...s, round: { ...r, helped: r.key, actAt: env.now } }
    if (env.now < r.actAt) return s
    const g = r.game, all = g.seats.map((_, i) => i)
    // Answers first, then whoever has to move.
    const order = [...all.filter((i) => i !== g.turn), g.turn]
    for (const seat of order) {
      if (!driven(s, seat, env.now)) continue
      const own = g.offers.find((o) => o.from === seat)
      if (seat === g.turn && own && env.now - r.actAt < HAGGLE && all.some((i) => i !== seat && !own.yes.includes(i) && !own.no.includes(i) && has(g.seats[i].hand, own.want))) continue
      const m = idea(peek(g, seat), env.rng, r.asked === r.key)
      if (!m) continue
      const next = play(g, seat, m, env.rng)
      // Should not happen. If it does, the evening goes on.
      if (next === g) {
        const end = play(g, seat, { type: 'end' }, env.rng)
        if (end !== g) return moved(s, end, env)
        continue
      }
      return moved(s, next, env, m.type === 'offer' ? { asked: r.key } : {})
    }
    return s
  },

  inRound: (s, id) => !!s.round && s.round.game.stage.k !== 'over' && seatOf(s, id) >= 0,

  removed: (s, id) => {
    const { [id]: _, ...wins } = s.wins, { [id]: __, ...away } = s.away
    // The computer runs the farm from now on.
    return { ...s, wins, away, round: s.round && { ...s.round, chairs: s.round.chairs.map((c) => (c.id === id ? { ...c, id: null } : c)) } }
  },

  roster: (s, env) => {
    const away: Record<PlayerId, number> = {}
    for (const p of s.players) if (!p.connected) away[p.id] = s.away[p.id] ?? env.now
    return { ...s, away }
  },

  view: (s, me) => {
    const r = s.round
    if (!r) return { settings: s.settings, wins: s.wins, table: null }
    const { seats, deck, news, ...g } = r.game, i = seatOf(s, me), over = g.stage.k === 'over'
    const seat = i >= 0 ? seats[i] : null
    const secret = (n: News): News => {
      if (n.k !== 'steal' || n.seat === i || n.to === i) return n
      const { good: _, ...rest } = n
      return rest
    }
    return {
      settings: s.settings,
      wins: s.wins,
      table: {
        ...g,
        news: news.map(secret),
        round: r.n,
        me: seat ? i : null,
        seats: r.chairs.map((c, k) => ({
          id: c.id,
          name: s.players.find((p) => p.id === c.id)?.name ?? c.name,
          size: total(seats[k].hand),
          cards: seats[k].cards.length,
          lads: seats[k].lads,
          points: over ? points(r.game, k) : openPoints(r.game, k),
          away: c.id !== null && !s.players.find((p) => p.id === c.id)?.connected,
        })),
        hand: seat && seat.hand,
        cards: seat ? seat.cards : [],
        snacks: seat ? seat.snacks : 0,
        mine: seat ? points(r.game, i) : 0,
        deck: deck.length,
        endsAt: r.endsAt,
        waiting: waitingFor(r.game),
      },
    }
  },
})

/** The same table from the view, for the sample player and the hints on the screen. */
export const peekView = (t: TableView): Peek | null =>
  t.me === null || !t.hand ? null : { ...t, seat: t.me, hand: t.hand, lads: t.seats.map((s) => s.lads), size: t.seats.map((s) => s.size) }
