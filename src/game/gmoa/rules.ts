// The rules of Gmoa, without any idea of rooms, clocks or who is a computer. `play`
// takes a move from the wire and returns the same game if it isn't allowed.
//
// In the family of the great settling-and-trading board games, with its own habits: a
// throw that brings you nothing earns a Brotzeit, and three of those are worth any one
// good; the Maibaum stands with whoever sends out the most lads; anyone may make the
// player whose turn it is an offer.
import { add, chance, deal, type Good, GOODS, type Goods, has, type Land, none, shape, type Size, total } from './board'

export const COST = {
  road: { wood: 1, cheese: 1 },
  farm: { wood: 1, barley: 1, hops: 1, cheese: 1 },
  market: { barley: 2, salt: 3 },
  card: { barley: 1, hops: 1, salt: 1 },
} as const satisfies Record<string, Partial<Goods>>
export type Buy = keyof typeof COST
/** What each player has in the box. */
export const STOCK = { road: 15, farm: 5, market: 4 } as const

export const CARDS = ['lads', 'hands', 'harvest', 'tithe', 'chapel'] as const
export type Card = (typeof CARDS)[number]
const DECK: Record<Size, Record<Card, number>> = {
  small: { lads: 14, hands: 2, harvest: 2, tithe: 2, chapel: 5 },
  big: { lads: 20, hands: 3, harvest: 3, tithe: 3, chapel: 5 },
}
export const SNACKS = 3
export const HAND_LIMIT = 7
export const ROAD_MIN = 5
export const LADS_MIN = 3

export interface Seat {
  hand: Goods
  /** `turn` is when it was bought: a card can't be played in the same turn. */
  cards: { kind: Card; turn: number }[]
  lads: number
  snacks: number
}
export interface Offer {
  id: number
  from: number
  give: Goods
  want: Goods
  /** Seats that said yes or no. */
  yes: number[]
  no: number[]
}
export type Stage =
  | { k: 'setup'; step: number; farm: number | null }
  | { k: 'roll' }
  /** These still have to give up `n` goods. */
  | { k: 'drop'; left: { seat: number; n: number }[] }
  | { k: 'robber'; back: 'roll' | 'main' }
  | { k: 'steal'; from: number[]; back: 'roll' | 'main' }
  | { k: 'main' }
  | { k: 'free'; left: number; back: 'roll' | 'main' }
  | { k: 'over'; winner: number }

/** What happened, for the news line and the pictures. `only` hides `good` from the others. */
export interface News {
  id: number
  k: 'roll' | 'farm' | 'market' | 'road' | 'buy' | 'card' | 'robber' | 'steal' | 'drop' | 'deal' | 'bank' | 'snack' | 'title' | 'tithe' | 'over'
  seat: number
  to?: number
  n?: number
  card?: Card
  good?: Good
  give?: Goods
  want?: Goods
  got?: Goods[]
  title?: 'road' | 'maibaum'
}

export interface Game {
  land: Land
  target: number
  seats: Seat[]
  /** By corner. */
  farms: Record<number, { seat: number; market: boolean }>
  /** By edge. */
  roads: Record<number, number>
  /** Hexagon where Kneißl hides. */
  robber: number
  deck: Card[]
  turn: number
  /** Turns so far. */
  n: number
  stage: Stage
  dice: [number, number] | null
  /** A card has been played in this turn. */
  played: boolean
  offers: Offer[]
  longest: number | null
  maibaum: number | null
  news: News[]
  ids: number
}

export type Move =
  | { type: 'farm'; at: number }
  | { type: 'road'; at: number }
  | { type: 'market'; at: number }
  | { type: 'roll' }
  | { type: 'drop'; goods: Goods }
  | { type: 'robber'; at: number }
  | { type: 'steal'; seat: number }
  | { type: 'buy' }
  | { type: 'play'; card: Card; a?: Good; b?: Good }
  | { type: 'bank'; give: Good; want: Good }
  | { type: 'snack'; want: Good }
  | { type: 'offer'; give: Goods; want: Goods }
  | { type: 'unoffer' }
  | { type: 'answer'; id: number; yes: boolean }
  | { type: 'deal'; id: number; seat: number }
  | { type: 'end' }

const KEEP_NEWS = 24

export function create(seats: number, size: Size, target: number, rng: () => number): Game {
  const land = deal(size, rng)
  const deck = CARDS.flatMap((c) => Array<Card>(DECK[size][c]).fill(c))
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[deck[i], deck[j]] = [deck[j], deck[i]]
  }
  return {
    land, target, deck,
    seats: Array.from({ length: seats }, () => ({ hand: none(), cards: [], lads: 0, snacks: 0 })),
    farms: {}, roads: {},
    robber: land.hexes.findIndex((h) => h.terrain === 'moor'),
    turn: 0, n: 0, stage: { k: 'setup', step: 0, farm: null },
    dice: null, played: false, offers: [], longest: null, maibaum: null, news: [], ids: 0,
  }
}

// ---------- questions, for the rules, the computer and the screen alike ----------

/** The parts of a game that lie open on the table. */
export type Open = Pick<Game, 'land' | 'farms' | 'roads' | 'longest' | 'maibaum' | 'stage' | 'turn'>

export const built = (g: Open, seat: number) => {
  const f = Object.values(g.farms).filter((f) => f.seat === seat)
  return { farm: f.filter((f) => !f.market).length, market: f.filter((f) => f.market).length, road: Object.values(g.roads).filter((s) => s === seat).length }
}
/** Points everybody can see. */
export const openPoints = (g: Open, seat: number) => {
  const b = built(g, seat)
  return b.farm + 2 * b.market + (g.longest === seat ? 2 : 0) + (g.maibaum === seat ? 2 : 0)
}
export const points = (g: Game, seat: number) => openPoints(g, seat) + g.seats[seat].cards.filter((c) => c.kind === 'chapel').length

const spaced = (g: Open, c: number) => !g.farms[c] && shape(g.land.size).corners[c].next.every((n) => !g.farms[n])
export function farmSpots(g: Open, seat: number): number[] {
  const s = shape(g.land.size), start = g.stage.k === 'setup'
  if (!start && built(g, seat).farm >= STOCK.farm) return []
  return s.corners.map((_, i) => i).filter((i) => spaced(g, i) && (start || s.corners[i].edges.some((e) => g.roads[e] === seat)))
}
export const marketSpots = (g: Open, seat: number): number[] =>
  built(g, seat).market >= STOCK.market ? [] : Object.keys(g.farms).map(Number).filter((c) => g.farms[c].seat === seat && !g.farms[c].market)
/** Can `seat` go on building from this corner? Not through somebody else's farm. */
const through = (g: Open, seat: number, c: number) => !g.farms[c] || g.farms[c].seat === seat
export function roadSpots(g: Open, seat: number): number[] {
  const s = shape(g.land.size)
  if (built(g, seat).road >= STOCK.road) return []
  const { stage } = g
  if (stage.k === 'setup') return stage.farm === null ? [] : s.corners[stage.farm].edges.filter((e) => g.roads[e] === undefined)
  return s.edges.map((_, i) => i).filter(
    (i) => g.roads[i] === undefined && [s.edges[i].a, s.edges[i].b].some((c) => g.farms[c]?.seat === seat || (through(g, seat, c) && s.corners[c].edges.some((e) => g.roads[e] === seat))),
  )
}
/** What the bank takes for one of anything. */
export function rate(g: Open, seat: number, good: Good): number {
  const s = shape(g.land.size)
  let best = 4
  for (const gate of g.land.gates) {
    const e = s.edges[gate.edge]
    if (![e.a, e.b].some((c) => g.farms[c]?.seat === seat)) continue
    if (gate.good === good) return 2
    if (gate.good === null) best = 3
  }
  return best
}
/** Length of the longest road of `seat`: every piece once, and not through strangers' farms. */
export function roadLength(g: Open, seat: number): number {
  const s = shape(g.land.size), mine = new Set(Object.keys(g.roads).map(Number).filter((e) => g.roads[e] === seat))
  const walk = (c: number, used: Set<number>): number => {
    if (used.size && !through(g, seat, c)) return 0
    let best = 0
    for (const e of s.corners[c].edges) {
      if (!mine.has(e) || used.has(e)) continue
      used.add(e)
      best = Math.max(best, 1 + walk(s.edges[e].a === c ? s.edges[e].b : s.edges[e].a, used))
      used.delete(e)
    }
    return best
  }
  let best = 0
  for (const c of new Set([...mine].flatMap((e) => [s.edges[e].a, s.edges[e].b]))) best = Math.max(best, walk(c, new Set()))
  return best
}
/** Whom one could steal from on this hexagon. */
export const victims = (g: Open, seat: number, hex: number, size: (seat: number) => number) =>
  [...new Set(shape(g.land.size).hexes[hex].corners.flatMap((c) => (g.farms[c] ? [g.farms[c].seat] : [])))].filter((s) => s !== seat && size(s) > 0)
/** Whose turn it is to place in the setup: everybody once, then backwards. */
export const setupSeat = (step: number, n: number) => (step < n ? step : 2 * n - 1 - step)

/** Who has to do something now. */
export const waitingFor = (g: Pick<Game, 'stage' | 'turn'>): number[] => (g.stage.k === 'over' ? [] : g.stage.k === 'drop' ? g.stage.left.map((l) => l.seat) : [g.turn])

// ---------- moves ----------

const isGood = (x: unknown): x is Good => GOODS.some((k) => k === x)
/** A pile of goods from the wire: whole numbers, none missing. */
const pile = (x: unknown): Goods | null => {
  if (!x || typeof x !== 'object') return null
  const out = none()
  for (const k of GOODS) {
    const n = (x as Goods)[k]
    if (!Number.isInteger(n) || n < 0 || n > 99) return null
    out[k] = n
  }
  return out
}
const seat = (g: Game, i: number, patch: (s: Seat) => Partial<Seat>): Game => ({ ...g, seats: g.seats.map((s, k) => (k === i ? { ...s, ...patch(s) } : s)) })
const pay = (g: Game, i: number, d: Partial<Goods>, sign = -1) => seat(g, i, (s) => ({ hand: add(s.hand, d, sign) }))
const tell = (g: Game, n: Omit<News, 'id'>): Game => ({ ...g, ids: g.ids + 1, news: [...g.news, { ...n, id: g.ids + 1 }].slice(-KEEP_NEWS) })

/** Titles change hands. Whoever has one keeps it in a tie. */
function titles(g: Game): Game {
  const len = g.seats.map((_, i) => roadLength(g, i)), most = Math.max(...len)
  let longest = g.longest
  if (longest !== null && len[longest] < Math.max(ROAD_MIN, most)) longest = null
  if (longest === null && most >= ROAD_MIN && len.filter((l) => l === most).length === 1) longest = len.indexOf(most)
  const lads = Math.max(...g.seats.map((s) => s.lads))
  let maibaum = g.maibaum
  if (lads >= LADS_MIN && (maibaum === null || g.seats[maibaum].lads < lads)) maibaum = g.seats.findIndex((s) => s.lads === lads)
  let out: Game = { ...g, longest, maibaum }
  if (longest !== g.longest && longest !== null) out = tell(out, { k: 'title', seat: longest, title: 'road' })
  if (maibaum !== g.maibaum && maibaum !== null) out = tell(out, { k: 'title', seat: maibaum, title: 'maibaum' })
  return out
}
function finish(g: Game): Game {
  return g.stage.k !== 'setup' && points(g, g.turn) >= g.target ? tell({ ...g, stage: { k: 'over', winner: g.turn }, offers: [] }, { k: 'over', seat: g.turn }) : g
}

/** What each seat gets for this throw. */
function harvest(g: Game, n: number): Goods[] {
  const s = shape(g.land.size), got = g.seats.map(none)
  g.land.hexes.forEach((h, i) => {
    if (h.n !== n || i === g.robber || h.terrain === 'moor') return
    for (const c of s.hexes[i].corners) {
      const f = g.farms[c]
      if (f) got[f.seat][h.terrain] += f.market ? 2 : 1
    }
  })
  return got
}

function roll(g: Game, rng: () => number): Game {
  const dice: [number, number] = [1 + Math.floor(rng() * 6), 1 + Math.floor(rng() * 6)], n = dice[0] + dice[1]
  const base = { ...g, dice }
  if (n === 7) {
    const left = g.seats.map((s, i) => ({ seat: i, n: total(s.hand) > HAND_LIMIT ? total(s.hand) >> 1 : 0 })).filter((l) => l.n)
    return tell({ ...base, stage: left.length ? { k: 'drop', left } : { k: 'robber', back: 'main' } }, { k: 'roll', seat: g.turn, n })
  }
  const got = harvest(g, n)
  return tell(
    {
      ...base,
      stage: { k: 'main' },
      seats: g.seats.map((s, i) => (total(got[i]) ? { ...s, hand: add(s.hand, got[i]) } : { ...s, snacks: Math.min(SNACKS * 2, s.snacks + 1) })),
    },
    { k: 'roll', seat: g.turn, n, got },
  )
}

function placeRoad(g: Game, by: number, at: number): Game {
  return titles(tell({ ...g, roads: { ...g.roads, [at]: by } }, { k: 'road', seat: by, n: at }))
}

export function play(g: Game, by: number, m: Move, rng: () => number): Game {
  const { stage } = g, me = g.seats[by]
  if (!me || stage.k === 'over' || !m || typeof m !== 'object') return g
  const mine = by === g.turn, main = mine && stage.k === 'main'
  switch (m.type) {
    case 'farm': {
      if (!mine || !farmSpots(g, by).includes(m.at)) return g
      const farms = { ...g.farms, [m.at]: { seat: by, market: false } }
      if (stage.k === 'setup') {
        if (stage.farm !== null) return g
        let next = tell({ ...g, farms, stage: { ...stage, farm: m.at } }, { k: 'farm', seat: by, n: m.at })
        // The second farm comes with a first harvest.
        if (stage.step >= g.seats.length)
          for (const h of shape(g.land.size).corners[m.at].hexes) {
            const t = g.land.hexes[h].terrain
            if (t !== 'moor') next = pay(next, by, { [t]: 1 }, 1)
          }
        return next
      }
      if (!main || !has(me.hand, COST.farm)) return g
      return finish(titles(tell({ ...pay(g, by, COST.farm), farms }, { k: 'farm', seat: by, n: m.at })))
    }
    case 'road': {
      if (!mine || !roadSpots(g, by).includes(m.at)) return g
      if (stage.k === 'setup') {
        const step = stage.step + 1, n = g.seats.length
        const next = placeRoad(g, by, m.at)
        return step < 2 * n ? { ...next, turn: setupSeat(step, n), stage: { k: 'setup', step, farm: null } } : { ...next, turn: 0, n: 1, stage: { k: 'roll' } }
      }
      if (stage.k === 'free') {
        const next = placeRoad(g, by, m.at), left = stage.left - 1
        return finish({ ...next, stage: left && roadSpots(next, by).length ? { ...stage, left } : { k: stage.back } })
      }
      return main && has(me.hand, COST.road) ? finish(placeRoad(pay(g, by, COST.road), by, m.at)) : g
    }
    case 'market':
      if (!main || !marketSpots(g, by).includes(m.at) || !has(me.hand, COST.market)) return g
      return finish(tell({ ...pay(g, by, COST.market), farms: { ...g.farms, [m.at]: { seat: by, market: true } } }, { k: 'market', seat: by, n: m.at }))
    case 'roll':
      return mine && stage.k === 'roll' ? roll(g, rng) : g
    case 'drop': {
      if (stage.k !== 'drop') return g
      const due = stage.left.find((l) => l.seat === by), goods = pile(m.goods)
      if (!due || !goods || total(goods) !== due.n || !has(me.hand, goods)) return g
      const left = stage.left.filter((l) => l !== due)
      return tell({ ...pay(g, by, goods), stage: left.length ? { k: 'drop', left } : { k: 'robber', back: 'main' } }, { k: 'drop', seat: by, n: due.n })
    }
    case 'robber': {
      if (!mine || stage.k !== 'robber' || !Number.isInteger(m.at) || !g.land.hexes[m.at] || m.at === g.robber) return g
      const from = victims(g, by, m.at, (s) => total(g.seats[s].hand))
      const next = tell({ ...g, robber: m.at }, { k: 'robber', seat: by, n: m.at })
      if (from.length === 1) return rob(next, by, from[0], stage.back, rng)
      return { ...next, stage: from.length ? { k: 'steal', from, back: stage.back } : { k: stage.back } }
    }
    case 'steal':
      return mine && stage.k === 'steal' && stage.from.includes(m.seat) ? rob(g, by, m.seat, stage.back, rng) : g
    case 'buy': {
      if (!main || !g.deck.length || !has(me.hand, COST.card)) return g
      const [kind, ...deck] = g.deck
      return finish(tell(seat({ ...pay(g, by, COST.card), deck }, by, (s) => ({ cards: [...s.cards, { kind, turn: g.n }] })), { k: 'buy', seat: by }))
    }
    case 'play': {
      if (!mine || g.played || (stage.k !== 'main' && stage.k !== 'roll')) return g
      const i = me.cards.findIndex((c) => c.kind === m.card && c.turn < g.n)
      if (i < 0 || m.card === 'chapel') return g
      const used = { ...seat(g, by, (s) => ({ cards: s.cards.filter((_, k) => k !== i) })), played: true }, back = stage.k
      const say = (x: Game, more: Partial<News> = {}) => tell(x, { k: 'card', seat: by, card: m.card, ...more })
      if (m.card === 'lads') return finish(titles({ ...say(seat(used, by, (s) => ({ lads: s.lads + 1 }))), stage: { k: 'robber', back } }))
      if (m.card === 'hands') return roadSpots(g, by).length ? { ...say(used), stage: { k: 'free', left: 2, back } } : g
      if (m.card === 'harvest') return isGood(m.a) && isGood(m.b) ? say(pay(pay(used, by, { [m.a]: 1 }, 1), by, { [m.b]: 1 }, 1)) : g
      if (m.card !== 'tithe' || !isGood(m.a)) return g
      const good = m.a
      const n = g.seats.reduce((n, s, k) => n + (k === by ? 0 : s.hand[good]), 0)
      return say({ ...used, seats: used.seats.map((s, k) => ({ ...s, hand: { ...s.hand, [good]: k === by ? s.hand[good] + n : 0 } })) }, { good, n })
    }
    case 'bank': {
      if (!main || !isGood(m.give) || !isGood(m.want) || m.give === m.want) return g
      const n = rate(g, by, m.give)
      if (me.hand[m.give] < n) return g
      return tell(pay(pay(g, by, { [m.give]: n }), by, { [m.want]: 1 }, 1), { k: 'bank', seat: by, give: { ...none(), [m.give]: n }, want: { ...none(), [m.want]: 1 } })
    }
    case 'snack':
      if (!main || !isGood(m.want) || me.snacks < SNACKS) return g
      return tell(seat(g, by, (s) => ({ snacks: s.snacks - SNACKS, hand: add(s.hand, { [m.want]: 1 }) })), { k: 'snack', seat: by, good: m.want })
    case 'offer': {
      if (stage.k !== 'main') return g
      const give = pile(m.give), want = pile(m.want)
      if (!give || !want || !total(give) || !total(want) || total(want) > 12 || !has(me.hand, give) || GOODS.some((k) => give[k] && want[k])) return g
      return { ...g, ids: g.ids + 1, offers: [...g.offers.filter((o) => o.from !== by), { id: g.ids + 1, from: by, give, want, yes: [], no: [] }] }
    }
    case 'unoffer':
      return g.offers.some((o) => o.from === by) ? { ...g, offers: g.offers.filter((o) => o.from !== by) } : g
    case 'answer': {
      const o = g.offers.find((o) => o.id === m.id)
      if (!o || o.from === by || stage.k !== 'main') return g
      const yes = m.yes === true
      // Every trade is with the player whose turn it is.
      if (o.from !== g.turn && !mine) return g
      if (yes && !has(me.hand, o.want)) return g
      if (yes && mine) return swap(g, o, by)
      if ((yes ? o.yes : o.no).includes(by)) return g
      const upd = { ...o, yes: o.yes.filter((s) => s !== by), no: o.no.filter((s) => s !== by) }
      ;(yes ? upd.yes : upd.no).push(by)
      return { ...g, offers: g.offers.map((x) => (x === o ? upd : x)) }
    }
    case 'deal': {
      const o = g.offers.find((o) => o.id === m.id)
      return main && o && o.from === by && o.yes.includes(m.seat) ? swap(g, o, m.seat) : g
    }
    case 'end': {
      if (!main) return g
      const turn = (g.turn + 1) % g.seats.length
      return finish({ ...g, turn, n: g.n + 1, stage: { k: 'roll' }, played: false, offers: [], dice: g.dice })
    }
    default:
      return g
  }
}

function rob(g: Game, by: number, from: number, back: 'roll' | 'main', rng: () => number): Game {
  const all = GOODS.flatMap((k) => Array<Good>(g.seats[from].hand[k]).fill(k))
  const next: Game = { ...g, stage: { k: back } }
  if (!all.length) return next
  const good = all[Math.floor(rng() * all.length)]
  return tell(pay(pay(next, from, { [good]: 1 }), by, { [good]: 1 }, 1), { k: 'steal', seat: by, to: from, good })
}
/** `o.from` and `other` trade, if both still can. Offers that can't be kept any more go. */
function swap(g: Game, o: Offer, other: number): Game {
  if (!has(g.seats[o.from].hand, o.give) || !has(g.seats[other].hand, o.want)) return { ...g, offers: g.offers.filter((x) => x !== o) }
  let next = pay(pay(g, o.from, o.give), o.from, o.want, 1)
  next = pay(pay(next, other, o.want), other, o.give, 1)
  const offers = next.offers.filter((x) => x.id !== o.id && has(next.seats[x.from].hand, x.give)).map((x) => ({ ...x, yes: x.yes.filter((s) => has(next.seats[s].hand, x.want)) }))
  return tell({ ...next, offers }, { k: 'deal', seat: o.from, to: other, give: o.give, want: o.want })
}

export { chance }
