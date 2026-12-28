// The rules of Gmoa, without any idea of rooms, clocks or who is a computer. `play`
// takes a move from the wire and returns the same game if it isn't allowed.
//
// A year has twelve calendar pages. Two lie open, whoever has the turn tears one off, and
// every field that waits for that weather bears. When the pages are gone it is winter:
// what doesn't fit into the barns spoils, and the Gmoa, the village council, votes on a law
// for the next year. Farms grow into one of three houses. Kneißl walks from field to field,
// takes from the richest farm there and gives to the poorest in the village.
//
// Nothing about points is hidden, and there are no dice. What differs from game to game: the
// valley, the honours, the order of the pages, the laws.
import { add, deal, type Good, GOODS, type Goods, has, type Land, mixed, none, shape, type Sign, SIGNS, total, type Valley } from './board'
import { type Favour, FAVOUR_COPIES, FAVOURS, type Honour, HONOUR_KINDS, HONOUR_POINTS, HONOURS, type Law, LAWS, type Page, PLUS, year } from './laws'

export const HOUSES = ['stadl', 'wirt', 'kapelle'] as const
export type House = (typeof HOUSES)[number]
export const COST = {
  road: { wood: 1, salt: 1 },
  farm: { wood: 2, barley: 1, cheese: 2 },
  favour: { barley: 1, hops: 1, cheese: 1 },
  stadl: { wood: 2, barley: 2, salt: 2 },
  wirt: { barley: 2, hops: 3, wood: 2 },
  kapelle: { salt: 3, hops: 2, cheese: 2 },
} as const satisfies Record<string, Partial<Goods>>
export type Buy = keyof typeof COST
/** On top of the one for the farm. */
export const HOUSE_POINTS: Record<House, number> = { stadl: 1, wirt: 1, kapelle: 2 }
/** What each player can build. */
export const STOCK = { road: 15, farm: 6 } as const
export const SNACKS = 3
/** Goods that keep over the winter, and how many more with each barn. */
export const ROOM = 6
export const BARN = 3
/** So far Kneißl walks on his own. */
export const WALK = 2
export const HELP = 2
export const SWAPS = 3

export interface Seat {
  hand: Goods
  /** `turn` is when it was bought: a favour can't be called in during the same turn. */
  favours: { kind: Favour; turn: number }[]
  snacks: number
}
/** Counted for the honours, for all to see. */
export interface Tally {
  favours: number
  deals: number
  /** Brotzeiten handed round at the council. */
  treats: number
  robbed: number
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
/** For which of the two laws, and with how many Brotzeiten for the undecided. */
export interface Vote {
  law: 0 | 1
  treats: number
}
export type Stage =
  | { k: 'setup'; step: number; farm: number | null }
  | { k: 'page' }
  /** `far`: anywhere, and what he takes is for whoever sent him. */
  | { k: 'kneissl'; far: boolean }
  | { k: 'main' }
  | { k: 'path' }
  /** Winter. These still have to let `n` goods go. */
  | { k: 'spoil'; left: { seat: number; n: number }[] }
  | { k: 'council'; laws: [Law, Law]; votes: (Vote | null)[] }
  | { k: 'over'; winner: number }

/** What happened, for the news line and the pictures. */
export interface News {
  id: number
  k: 'page' | 'farm' | 'house' | 'road' | 'buy' | 'favour' | 'kneissl' | 'spoil' | 'deal' | 'bank' | 'snack' | 'honour' | 'winter' | 'law' | 'over'
  seat: number
  to?: number
  /** Kneißl: whom he took it from. */
  from?: number
  n?: number
  page?: Page
  sign?: Sign
  favour?: Favour
  house?: House
  good?: Good
  give?: Goods
  want?: Goods
  got?: Goods[]
  honour?: Honour
  law?: Law
  votes?: [number, number]
}

export interface Game {
  land: Land
  target: number
  seats: Seat[]
  tally: Tally[]
  /** By corner. */
  farms: Record<number, { seat: number; house: House | null }>
  /** By edge. */
  roads: Record<number, number>
  /** Hexagon where Kneißl hides. */
  robber: number
  /** The two pages that lie open; the last one of a year is alone. */
  open: Page[]
  pages: Page[]
  /** Years gone by. */
  years: number
  law: Law | null
  laws: Law[]
  deck: Favour[]
  turn: number
  /** Turns so far. */
  n: number
  stage: Stage
  /** The page of this turn. */
  page: Page | null
  /** A favour has been called in during this turn. */
  played: boolean
  /** Missing goods the neighbours still help out with in this turn. */
  help: number
  /** One for one swaps left in this turn. */
  swaps: number
  offers: Offer[]
  honours: { kind: Honour; seat: number | null }[]
  news: News[]
  ids: number
}

export type Move =
  | { type: 'farm'; at: number }
  | { type: 'road'; at: number }
  | { type: 'house'; at: number; house: House }
  | { type: 'page'; i: number }
  | { type: 'spoil'; goods: Goods }
  | { type: 'kneissl'; at: number }
  | { type: 'buy' }
  | { type: 'favour'; favour: Favour; sign?: Sign }
  | { type: 'bank'; give: Good; want: Good }
  | { type: 'snack'; want: Good }
  | { type: 'offer'; give: Goods; want: Goods }
  | { type: 'unoffer' }
  | { type: 'answer'; id: number; yes: boolean }
  | { type: 'deal'; id: number; seat: number }
  | { type: 'vote'; law: 0 | 1; treats: number }
  | { type: 'end' }

const KEEP_NEWS = 24

export function create(seats: number, valley: Valley, target: number, rng: () => number): Game {
  const land = deal(valley, seats > 4, rng), pages = year(rng)
  const moors = land.hexes.flatMap((h, i) => (h.terrain === 'moor' ? [i] : []))
  return {
    land, target, deck: [],
    seats: Array.from({ length: seats }, () => ({ hand: none(), favours: [], snacks: 0 })),
    tally: Array.from({ length: seats }, () => ({ favours: 0, deals: 0, treats: 0, robbed: 0 })),
    farms: {}, roads: {}, robber: moors[Math.floor(rng() * moors.length)],
    open: pages.slice(0, 2), pages: pages.slice(2), years: 0, law: null, laws: mixed(LAWS, rng),
    turn: 0, n: 0, stage: { k: 'setup', step: 0, farm: null }, page: null,
    played: false, help: 0, swaps: 0, offers: [], honours: mixed(HONOUR_KINDS.filter((h) => h !== 'deals' || seats > 2), rng).slice(0, 3).map((kind) => ({ kind, seat: null })), news: [], ids: 0,
  }
}

// ---------- questions, for the rules, the computer and the screen alike ----------

/** The parts of a game that lie open on the table. */
export type Open = Pick<Game, 'land' | 'farms' | 'roads' | 'honours' | 'tally' | 'stage' | 'turn' | 'law' | 'page' | 'swaps' | 'help' | 'robber' | 'n'>

const own = (g: Open, seat: number) => Object.keys(g.farms).map(Number).filter((c) => g.farms[c].seat === seat)
export const built = (g: Open, seat: number) => {
  const f = Object.values(g.farms).filter((f) => f.seat === seat), of = (h: House) => f.filter((f) => f.house === h).length
  return { farm: f.length, stadl: of('stadl'), wirt: of('wirt'), kapelle: of('kapelle'), road: Object.values(g.roads).filter((s) => s === seat).length }
}
export const points = (g: Open, seat: number) => {
  const b = built(g, seat)
  return b.farm + HOUSES.reduce((n, h) => n + b[h] * HOUSE_POINTS[h], 0) + HONOUR_POINTS * g.honours.filter((h) => h.seat === seat).length
}
/** How much of `h` this seat has. */
export function merit(g: Open, seat: number, h: Honour): number {
  const s = shape(g.land.shape), t = g.tally[seat]
  const fields = () => [...new Set(own(g, seat).flatMap((c) => s.corners[c].hexes))].map((i) => g.land.hexes[i])
  switch (h) {
    case 'road': return roadLength(g, seat)
    case 'maibaum': return t.favours
    case 'deals': return t.deals
    case 'alm': return fields().filter((f) => f.terrain === 'cheese').length
    case 'brew': return fields().filter((f) => f.terrain === 'hops').length
    case 'fire': return own(g, seat).filter((c) => g.farms[c].house).length
    case 'speech': return t.treats
    case 'victim': return t.robbed
    case 'weather': return new Set(fields().flatMap((f) => f.sign ?? [])).size
    case 'passes': return g.land.gates.filter((x) => [s.edges[x.edge].a, s.edges[x.edge].b].some((c) => g.farms[c]?.seat === seat)).length
  }
}
/** Building ground: next to at least one field that isn't lake. */
const ground = (g: Open, c: number) => shape(g.land.shape).corners[c].hexes.some((h) => g.land.hexes[h].terrain !== 'lake')
const spaced = (g: Open, c: number) => !g.farms[c] && shape(g.land.shape).corners[c].next.every((n) => !g.farms[n])
export function farmSpots(g: Open, seat: number): number[] {
  const s = shape(g.land.shape), start = g.stage.k === 'setup'
  if (!start && built(g, seat).farm >= STOCK.farm) return []
  return s.corners.map((_, i) => i).filter((i) => spaced(g, i) && ground(g, i) && (start || s.corners[i].edges.some((e) => g.roads[e] === seat)))
}
export const houseSpots = (g: Open, seat: number): number[] => own(g, seat).filter((c) => !g.farms[c].house)
/** Can `seat` go on building from this corner? Not through somebody else's farm. */
const through = (g: Open, seat: number, c: number) => !g.farms[c] || g.farms[c].seat === seat
/** Nobody builds a road across the lake. */
const dry = (g: Open, e: number) => shape(g.land.shape).edges[e].hexes.some((h) => g.land.hexes[h].terrain !== 'lake')
export function roadSpots(g: Open, seat: number): number[] {
  const s = shape(g.land.shape)
  if (built(g, seat).road >= STOCK.road) return []
  const { stage } = g
  if (stage.k === 'setup') return stage.farm === null ? [] : s.corners[stage.farm].edges.filter((e) => g.roads[e] === undefined && dry(g, e))
  return s.edges.map((_, i) => i).filter(
    (i) => g.roads[i] === undefined && dry(g, i) && [s.edges[i].a, s.edges[i].b].some((c) => g.farms[c]?.seat === seat || (through(g, seat, c) && s.corners[c].edges.some((e) => g.roads[e] === seat))),
  )
}
/** What something costs under the law of this year. */
export function price(g: Pick<Open, 'law'>, what: Buy): Partial<Goods> {
  const c: Partial<Goods> = COST[what], less = (k: Good) => ({ ...c, [k]: c[k]! - 1 })
  if (what === 'road' && g.law === 'roads') return less('salt')
  if (what === 'farm' && g.law === 'farms') return less('cheese')
  if (what === 'favour' && g.law === 'favours') return less('cheese')
  if (what === 'kapelle' && g.law === 'chapels') return less('cheese')
  return c
}
export const short = (hand: Goods, cost: Partial<Goods>) => GOODS.reduce((n, k) => n + Math.max(0, (cost[k] ?? 0) - hand[k]), 0)
/** The neighbours only help with buildings. */
export const affords = (g: Open, hand: Goods, what: Buy) => short(hand, price(g, what)) <= (what === 'favour' ? 0 : g.help)
/** What the market takes for one of anything. 0: closed. */
export function rate(g: Open, seat: number, good: Good): number {
  if (g.swaps) return 1
  const s = shape(g.land.shape)
  if (g.land.gates.some((x) => x.good === good && [s.edges[x.edge].a, s.edges[x.edge].b].some((c) => g.farms[c]?.seat === seat))) return 2
  if (g.law === 'sunday') return 0
  return g.law === 'market' || g.page?.extra === 'market' ? 2 : 3
}
export const snacksFor = (g: Pick<Open, 'law'>) => (g.law === 'snacks' ? SNACKS - 1 : SNACKS)
/** How much keeps over the winter. */
export const room = (g: Open, seat: number) => ROOM + BARN * built(g, seat).stadl + (g.law === 'barns' ? BARN : 0)
export const votes = (g: Open, seat: number, treats: number) => 1 + built(g, seat).wirt + treats
/** Length of the longest road of `seat`: every piece once, and not through strangers' farms. */
export function roadLength(g: Open, seat: number): number {
  const s = shape(g.land.shape), mine = new Set(Object.keys(g.roads).map(Number).filter((e) => g.roads[e] === seat))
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
/** Fields Kneißl can get to: not the lake, and not where he is. */
export function kneisslSpots(g: Open): number[] {
  const { stage, robber, land } = g, s = shape(land.shape), dry = (i: number) => land.hexes[i].terrain !== 'lake'
  if (stage.k !== 'kneissl') return []
  if (stage.far) return s.hexes.map((_, i) => i).filter((i) => i !== robber && dry(i))
  let at = new Set([robber])
  for (let i = 0; i < WALK; i++) at = new Set([...at, ...[...at].flatMap((h) => s.hexes[h].near.filter(dry))])
  at.delete(robber)
  return [...at]
}
/** Whom he would take something from on this field. A chapel protects its farm. */
export function richest(g: Open, hex: number, size: (seat: number) => number, not = -1): number | null {
  const there = new Set(shape(g.land.shape).hexes[hex].corners.flatMap((c) => (g.farms[c] && g.farms[c].house !== 'kapelle' ? [g.farms[c].seat] : [])))
  return [...there].filter((i) => i !== not && size(i) > 0).sort((a, b) => size(b) - size(a) || points(g, b) - points(g, a) || a - b)[0] ?? null
}
/** Who has least: he gives it to them. In a tie, whoever comes next after the one on turn. */
export const poorest = (g: Open, size: (seat: number) => number): number => {
  const n = g.tally.length
  return g.tally.map((_, i) => (g.turn + i) % n).sort((a, b) => points(g, a) - points(g, b) || size(a) - size(b))[0]
}
/** Whose turn it is to place in the setup: everybody once, then backwards. */
export const setupSeat = (step: number, n: number) => (step < n ? step : 2 * n - 1 - step)

/** Who has to do something now. */
export const waitingFor = (g: Pick<Game, 'stage' | 'turn'>): number[] => {
  const { stage } = g
  if (stage.k === 'over') return []
  if (stage.k === 'spoil') return stage.left.map((l) => l.seat)
  if (stage.k === 'council') return stage.votes.flatMap((v, i) => (v ? [] : [i]))
  return [g.turn]
}
/** What each seat gets for this weather. `only`: just for one. */
export function harvest(g: Open, sign: Sign, only?: number): Goods[] {
  const s = shape(g.land.shape), got = g.tally.map(none), plus = g.law ? PLUS[g.law] : undefined
  g.land.hexes.forEach((h, i) => {
    if (h.sign !== sign || h.terrain === 'moor' || h.terrain === 'lake') return
    for (const c of s.hexes[i].corners) {
      const f = g.farms[c]
      if (!f || (only !== undefined && f.seat !== only) || (i === g.robber && g.law !== 'america' && f.house !== 'kapelle')) continue
      got[f.seat][h.terrain] += (f.house === 'stadl' ? 2 : 1) + (h.terrain === plus ? 1 : 0)
    }
  })
  return got
}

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
const count = (g: Game, i: number, k: keyof Tally, n = 1): Game => ({ ...g, tally: g.tally.map((t, j) => (j === i ? { ...t, [k]: t[k] + n } : t)) })
const pay = (g: Game, i: number, d: Partial<Goods>, sign = -1) => seat(g, i, (s) => ({ hand: add(s.hand, d, sign) }))
const snack = (g: Game, i: number, n: number) => seat(g, i, (s) => ({ snacks: Math.min(SNACKS * 3, s.snacks + n) }))
const tell = (g: Game, n: Omit<News, 'id'>): Game => ({ ...g, ids: g.ids + 1, news: [...g.news, { ...n, id: g.ids + 1 }].slice(-KEEP_NEWS) })
const size = (g: Game) => (i: number) => total(g.seats[i].hand)

/** Pays for a building, with whatever the neighbours chip in. */
function buy(g: Game, by: number, what: Buy): Game | null {
  if (!affords(g, g.seats[by].hand, what)) return null
  const cost = price(g, what), hand = g.seats[by].hand, own: Partial<Goods> = {}
  for (const k of GOODS) own[k] = Math.min(hand[k], cost[k] ?? 0)
  return { ...pay(g, by, own), help: g.help - short(hand, cost) }
}

/** Honours change hands. Whoever has one keeps it in a tie. */
function honours(g: Game): Game {
  let out = g
  g.honours.forEach(({ kind, seat: old }, i) => {
    const m = g.seats.map((_, s) => merit(g, s, kind)), most = Math.max(...m)
    let now = old
    if (now !== null && m[now] < Math.max(HONOURS[kind], most)) now = null
    if (now === null && most >= HONOURS[kind] && m.filter((x) => x === most).length === 1) now = m.indexOf(most)
    if (now === old) return
    out = { ...out, honours: out.honours.map((h, k) => (k === i ? { ...h, seat: now } : h)) }
    if (now !== null) out = tell(out, { k: 'honour', seat: now, honour: kind })
  })
  return out
}
function finish(g: Game): Game {
  g = honours(g)
  return g.stage.k !== 'setup' && points(g, g.turn) >= g.target ? tell({ ...g, stage: { k: 'over', winner: g.turn }, offers: [] }, { k: 'over', seat: g.turn }) : g
}

/** The page is torn off: harvest, a Brotzeit for whoever gets nothing, and what else is on it. */
function tear(g: Game, i: number): Game {
  const page = g.open[i], [next, ...pages] = g.pages, got = harvest(g, page.sign)
  let out: Game = { ...g, page, open: [...g.open.filter((_, k) => k !== i), ...(next ? [next] : [])], pages, stage: { k: 'main' } }
  got.forEach((h, k) => {
    if (total(h)) out = pay(out, k, h, 1)
    const n = (total(h) ? 0 : 1) + built(g, k).wirt * (g.law === 'taverns' ? 2 : 1) + (page.extra === 'kirta' ? 1 : 0) + (page.extra === 'snack' && k === g.turn ? 2 : 0)
    if (n) out = snack(out, k, n)
  })
  if (g.law === 'poor') out = snack(out, poorest(g, size(g)), 1)
  out = tell(out, { k: 'page', seat: g.turn, page, got })
  return page.extra === 'kneissl' && g.law !== 'america' ? { ...out, stage: { k: 'kneissl', far: false } } : out
}

function walk(g: Game, by: number, at: number, far: boolean, rng: () => number): Game {
  const from = richest(g, at, size(g), far ? by : -1), to = far ? by : poorest(g, size(g))
  const next: Game = { ...g, robber: at, stage: { k: 'main' } }
  if (from === null || from === to) return tell(next, { k: 'kneissl', seat: by, n: at })
  const all = GOODS.flatMap((k) => Array<Good>(g.seats[from].hand[k]).fill(k)), good = all[Math.floor(rng() * all.length)]
  return finish(tell(count(pay(pay(next, from, { [good]: 1 }), to, { [good]: 1 }, 1), from, 'robbed'), { k: 'kneissl', seat: by, n: at, from, to, good }))
}

/** The next one's turn; after the last page it is winter first. */
function onward(g: Game, rng: () => number): Game {
  if (g.open.length) {
    const turn = (g.turn + 1) % g.seats.length
    return { ...g, turn, n: g.n + 1, stage: { k: 'page' }, page: null }
  }
  const left = g.seats.map((s, i) => ({ seat: i, n: Math.max(0, total(s.hand) - room(g, i)) })).filter((l) => l.n)
  const out = tell(g, { k: 'winter', seat: g.turn, n: g.years + 1 })
  return left.length ? { ...out, stage: { k: 'spoil', left } } : council(out, rng)
}
function council(g: Game, rng: () => number): Game {
  const laws = g.laws.length > 1 ? g.laws : [...g.laws, ...mixed(LAWS.filter((l) => l !== g.law && !g.laws.includes(l)), rng)]
  return { ...g, laws: laws.slice(2), stage: { k: 'council', laws: [laws[0], laws[1]], votes: g.seats.map(() => null) } }
}
function counted(g: Game, laws: [Law, Law], cast: Vote[], rng: () => number): Game {
  const sum: [number, number] = [0, 0]
  let out = g
  cast.forEach((v, i) => {
    sum[v.law] += votes(g, i, v.treats)
    if (v.treats) out = count(seat(out, i, (s) => ({ snacks: s.snacks - v.treats })), i, 'treats', v.treats)
  })
  // Undecided: whoever has least gets their way.
  const which = sum[0] === sum[1] ? cast[poorest(g, size(g))].law : sum[0] > sum[1] ? 0 : 1, pages = year(rng), turn = (g.turn + 1) % g.seats.length
  out = tell({ ...out, law: laws[which], years: g.years + 1 }, { k: 'law', seat: g.turn, law: laws[which], votes: which ? [sum[1], sum[0]] : sum })
  return finish({ ...out, open: pages.slice(0, 2), pages: pages.slice(2), turn, n: g.n + 1, stage: { k: 'page' }, page: null })
}

export function play(g: Game, by: number, m: Move, rng: () => number): Game {
  const { stage } = g, me = g.seats[by]
  if (!me || stage.k === 'over' || !m || typeof m !== 'object') return g
  const mine = by === g.turn, main = mine && stage.k === 'main'
  switch (m.type) {
    case 'farm': {
      if (!mine || !farmSpots(g, by).includes(m.at)) return g
      const farms = { ...g.farms, [m.at]: { seat: by, house: null } }, said = { k: 'farm', seat: by, n: m.at } as const
      if (stage.k === 'setup') {
        if (stage.farm !== null) return g
        let next = tell({ ...g, farms, stage: { ...stage, farm: m.at } }, said)
        // Something to start with: one of every good around it.
        for (const h of shape(g.land.shape).corners[m.at].hexes) {
          const t = g.land.hexes[h].terrain
          if (t !== 'moor' && t !== 'lake') next = pay(next, by, { [t]: 1 }, 1)
        }
        return next
      }
      const paid = main && buy(g, by, 'farm')
      return paid ? finish(tell({ ...paid, farms }, said)) : g
    }
    case 'road': {
      if (!mine || !roadSpots(g, by).includes(m.at)) return g
      const lay = (x: Game) => tell({ ...x, roads: { ...x.roads, [m.at]: by } }, { k: 'road', seat: by, n: m.at })
      if (stage.k === 'setup') {
        const step = stage.step + 1, n = g.seats.length, next = lay(g)
        return step < 2 * n ? { ...next, turn: setupSeat(step, n), stage: { k: 'setup', step, farm: null } } : { ...next, turn: 0, n: 1, stage: { k: 'page' } }
      }
      if (stage.k === 'path') return finish({ ...lay(g), stage: { k: 'main' } })
      const paid = main && buy(g, by, 'road')
      return paid ? finish(lay(paid)) : g
    }
    case 'house': {
      if (!main || !HOUSES.includes(m.house) || !houseSpots(g, by).includes(m.at)) return g
      const paid = buy(g, by, m.house)
      return paid ? finish(tell({ ...paid, farms: { ...g.farms, [m.at]: { seat: by, house: m.house } } }, { k: 'house', seat: by, n: m.at, house: m.house })) : g
    }
    case 'page':
      return mine && stage.k === 'page' && Number.isInteger(m.i) && g.open[m.i] ? tear(g, m.i) : g
    case 'spoil': {
      if (stage.k !== 'spoil') return g
      const due = stage.left.find((l) => l.seat === by), goods = pile(m.goods)
      if (!due || !goods || total(goods) !== due.n || !has(me.hand, goods)) return g
      const left = stage.left.filter((l) => l !== due), next = tell(pay(g, by, goods), { k: 'spoil', seat: by, n: due.n })
      return left.length ? { ...next, stage: { k: 'spoil', left } } : council(next, rng)
    }
    case 'vote': {
      if (stage.k !== 'council' || stage.votes[by] || (m.law !== 0 && m.law !== 1) || !Number.isInteger(m.treats) || m.treats < 0 || m.treats > me.snacks) return g
      const cast = stage.votes.map((v, i) => (i === by ? { law: m.law, treats: m.treats } : v))
      return cast.every((v) => v !== null) ? counted(g, stage.laws, cast, rng) : { ...g, stage: { ...stage, votes: cast } }
    }
    case 'kneissl':
      return mine && stage.k === 'kneissl' && kneisslSpots(g).includes(m.at) ? walk(g, by, m.at, stage.far, rng) : g
    case 'buy': {
      const paid = main && buy(g, by, 'favour')
      if (!paid) return g
      const [kind, ...deck] = g.deck.length ? g.deck : mixed(FAVOURS.flatMap((f) => Array<Favour>(FAVOUR_COPIES).fill(f)), rng)
      return tell(seat({ ...paid, deck }, by, (s) => ({ favours: [...s.favours, { kind, turn: g.n }] })), { k: 'buy', seat: by })
    }
    case 'favour': {
      if (!main || g.played) return g
      const i = me.favours.findIndex((c) => c.kind === m.favour && c.turn < g.n)
      if (i < 0) return g
      const used = count({ ...seat(g, by, (s) => ({ favours: s.favours.filter((_, k) => k !== i) })), played: true }, by, 'favours')
      const say = (x: Game, more: Partial<News> = {}) => finish(tell(x, { k: 'favour', seat: by, favour: m.favour, ...more }))
      switch (m.favour) {
        case 'kneissl': {
          if (g.law === 'america') return g
          const out = say(used)
          return out.stage.k === 'over' ? out : { ...out, stage: { k: 'kneissl', far: true } }
        }
        case 'path': {
          if (!roadSpots(g, by).length) return g
          const out = say(used)
          return out.stage.k === 'over' ? out : { ...out, stage: { k: 'path' } }
        }
        case 'help':
          return say({ ...used, help: HELP })
        case 'trader':
          return say({ ...used, swaps: SWAPS })
        case 'kirta':
          return say(g.seats.reduce((x, _, k) => snack(x, k, k === by ? 4 : 1), used))
        case 'frog': {
          const sign = SIGNS.find((k) => k === m.sign)
          if (!sign) return g
          const got = harvest(g, sign, by)
          return say(pay(used, by, got[by], 1), { sign, got })
        }
        case 'collect': {
          // Those who have more hand over what they have most of.
          let out = used, n = 0
          const mine = points(g, by), got = g.seats.map(none)
          g.seats.forEach((s, k) => {
            if (k === by || points(g, k) < mine || !total(s.hand)) return
            const good = [...GOODS].sort((a, b) => s.hand[b] - s.hand[a])[0]
            out = pay(pay(out, k, { [good]: 1 }), by, { [good]: 1 }, 1)
            got[by][good]++
            n++
          })
          return n ? say(out, { got }) : g
        }
        default:
          return g
      }
    }
    case 'bank': {
      if (!main || !isGood(m.give) || !isGood(m.want) || m.give === m.want) return g
      const n = rate(g, by, m.give)
      if (!n || me.hand[m.give] < n) return g
      return tell({ ...pay(pay(g, by, { [m.give]: n }), by, { [m.want]: 1 }, 1), swaps: Math.max(0, g.swaps - 1) }, { k: 'bank', seat: by, give: { ...none(), [m.give]: n }, want: { ...none(), [m.want]: 1 } })
    }
    case 'snack': {
      const n = snacksFor(g)
      if (!main || !isGood(m.want) || me.snacks < n) return g
      return tell(seat(g, by, (s) => ({ snacks: s.snacks - n, hand: add(s.hand, { [m.want]: 1 }) })), { k: 'snack', seat: by, good: m.want, n })
    }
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
      const out = onward({ ...g, played: false, help: 0, swaps: 0, offers: [] }, rng)
      // An honour may have come along in somebody else's turn.
      return out.stage.k === 'page' ? finish(out) : out
    }
    default:
      return g
  }
}

/** `o.from` and `other` trade, if both still can. Offers that can't be kept any more go. */
function swap(g: Game, o: Offer, other: number): Game {
  if (!has(g.seats[o.from].hand, o.give) || !has(g.seats[other].hand, o.want)) return { ...g, offers: g.offers.filter((x) => x !== o) }
  let next = pay(pay(g, o.from, o.give), o.from, o.want, 1)
  next = count(count(pay(pay(next, other, o.want), other, o.give, 1), o.from, 'deals'), other, 'deals')
  const offers = next.offers.filter((x) => x.id !== o.id && has(next.seats[x.from].hand, x.give)).map((x) => ({ ...x, yes: x.yes.filter((s) => has(next.seats[s].hand, x.want)) }))
  return finish(tell({ ...next, offers }, { k: 'deal', seat: o.from, to: other, give: o.give, want: o.want }))
}
