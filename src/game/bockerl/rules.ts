// One game of Bockerlbahn, without rooms, clocks or people: a year is `resolve(game, plans)`.
//
// Every railway plans in secret and at the same time: track to lay, orders for its trains,
// maybe another engine. Then all plans happen at once. Nothing that was planned ever fails
// because of somebody else's track: who wants the same section shares price and line.
// Only orders are a race: the faster line wins, and of two equals the railway worth less.
//
// Two things decide late. Three express lines, drawn at the start, bring a prize to whoever
// is fastest there in the end, so there is always a tunnel worth digging. And in the last
// year the King comes: everybody bets in secret on how grand to celebrate him.
//
// The functions the screen needs to explain a plan (`price`, `check`, `way`, `worth`) are the
// ones the rules use, so the numbers on the phone are the numbers one pays.
import { EDGES, type Edge, NEXT, reach, TOWNS, townAt } from './land'

export interface Line {
  /** Seats that own it. The first one built it first. */
  o: number[]
  /** 1: a tunnel, not a rack railway. */
  t: 0 | 1
}
export interface Order {
  id: number
  good: Good
  from: number
  to: number
  pay: number
  /** Years it has been waiting. */
  age: number
}
export type NewsKind = 'quiet' | 'snow' | 'dynamite' | 'timber' | 'fair' | 'king' | 'guests'
export interface News {
  k: NewsKind
  /** Which town the fair is in. */
  town?: number
}
export interface Seat {
  money: number
  trains: number
  /** Orders brought home. */
  done: number
  /** Tolls taken, over the whole game. */
  tolls: number
  /** Decides when nothing else can. */
  lot: number
}
/** An express line: at the end, the fastest way between the two on one's own track wins the prize. */
export interface Express {
  a: number
  b: number
}
export interface Game {
  /** 1 … years; one more when it is over. */
  year: number
  years: number
  seats: Seat[]
  lines: Record<number, Line>
  orders: Order[]
  express: Express[]
  ids: number
  news: News
  /** What next year's paper will say. */
  ahead: News
  /** The year that just ended. */
  last: Report | null
}

export interface Strip {
  e: number
  t: 0 | 1
}
export interface Run {
  order: number
  /** 1: the fastest way, whatever it costs. 0: the way with the lowest tolls. */
  fast: 0 | 1
}
export interface Plan {
  track: Strip[]
  runs: Run[]
  /** Buy one more train. */
  buy: boolean
  /** Only in the last year: what the celebration for the King may cost. */
  feast: number
}
export const nothing = (): Plan => ({ track: [], runs: [], buy: false, feast: 0 })

export interface Trip {
  seat: number
  order: Order
  /** Sections, in travelling order. Empty: no way there. */
  path: number[]
  hours: number
  toll: number
  /** 0 for whoever was too late. */
  pay: number
}
export interface Sheet {
  before: number
  track: number
  train: number
  /** From others who joined a line. */
  shares: number
  openings: number
  orders: number
  /** Paid to others, and taken from them. */
  paid: number
  tolls: number
  guests: number
  aid: number
  /** Spent on the King, and what he gave for it. */
  feast: number
  thanks: number
  after: number
}
export interface Report {
  year: number
  news: News
  built: { e: number; t: 0 | 1; seats: number[]; fresh: boolean; dug: number[] }[]
  opened: { town: number; seats: number[]; each: number }[]
  trips: Trip[]
  /** The grandest first. */
  feast: { seat: number; spent: number; got: number }[]
  sheets: Sheet[]
}

export const START = 60
export const MOST_TRAINS = 2
/** Price of the second train. */
export const TRAIN = [0, 20]
/** Whoever comes too late for an order takes a few market women home. */
export const LATE = 4
/** What parliament pays the poorest railway each year, so that nobody is out of the race. */
export const AID = 8
export const OPENING = 6
export const VALUE = { town: 10, city: 20 }
export const FARES = { town: 1, city: 2 }
export const HOURS = { flat: 1, hills: 2, mountain: 4, tunnel: 1 }
export const COST = { flat: 6, hills: 10, mountain: 16, bridge: 4, dig: { hills: 16, mountain: 24 } }
/** For the grandest celebration and the second grandest. */
export const FEAST = [80, 40]
/** For the fastest on an express line, when it is all over. */
export const PRIZE = 60

export type Good = 'beer' | 'salt' | 'cheese' | 'hops' | 'glass' | 'granite' | 'toys' | 'timber' | 'pilgrims' | 'guests' | 'grain' | 'marble'
/** Where things come from; everything else goes from anywhere to anywhere. */
const FROM: [Good, string[]][] = [
  ['beer', ['Munich', 'Nuremberg', 'Kempten', 'Amberg']], ['salt', ['Berchtesgaden', 'Salzburg', 'Rosenheim']], ['cheese', ['Kempten', 'Lindau', 'Füssen']],
  ['hops', ['Ingolstadt', 'Landshut', 'Memmingen']], ['glass', ['Zwiesel', 'Cham']], ['granite', ['Passau', 'Cham']], ['toys', ['Nuremberg']],
  ['timber', ['Garmisch', 'Zell', 'Kufstein', 'Zwiesel']], ['grain', ['Straubing', 'Nördlingen', 'Augsburg', 'Ulm']], ['marble', ['Salzburg', 'Innsbruck', 'Kufstein']],
]
const TO: [Good, string[]][] = [
  ['pilgrims', ['Altötting']], ['guests', ['Berchtesgaden', 'Garmisch', 'Zell', 'Füssen', 'Lindau', 'Innsbruck']],
]
const named = (n: string) => TOWNS.findIndex((t) => t.name === n)

// ---------- what things cost ----------

/** Can one dig a tunnel here? */
export const steep = (e: Edge) => e.lie !== 'flat'
/** A new section this year. `news` null: the plain price, as for joining a line. */
export function price(e: number, t: 0 | 1, news: News | null): number {
  const x = EDGES[e]
  const base = t && x.lie !== 'flat' ? COST.dig[x.lie] / (news?.k === 'dynamite' ? 2 : 1) : COST[x.lie]
  return base + (x.bridge && news?.k !== 'timber' ? COST.bridge : 0)
}
/** A tunnel under one's own old track. The bridge stands already. */
export const dig = (e: number, news: News | null) => price(e, 1, news) - (EDGES[e].bridge && news?.k !== 'timber' ? COST.bridge : 0)
/** To become a partner in a section that is there already. */
export const share = (g: Pick<Game, 'lines'>, e: number) => price(e, g.lines[e].t, null)
/** New track, somebody's share, or a tunnel where only an old line was. */
export const stripPrice = (g: Pick<Game, 'lines' | 'news'>, s: Strip) => (!g.lines[s.e] ? price(s.e, s.t, g.news) : s.t ? dig(s.e, g.news) : share(g, s.e))
export const planPrice = (g: Pick<Game, 'lines' | 'news' | 'seats'>, seat: number, p: Plan) =>
  p.track.reduce((n, s) => n + stripPrice(g, s), 0) + (p.buy ? (TRAIN[g.seats[seat].trains] ?? 0) : 0) + p.feast

/** The points a railway's own line touches. */
export function net(g: Pick<Game, 'lines'>, seat: number): Set<number> {
  const all = new Set<number>()
  for (const [e, l] of Object.entries(g.lines)) if (l.o.includes(seat)) all.add(EDGES[Number(e)].a).add(EDGES[Number(e)].b)
  return all
}
export const townsOf = (points: Iterable<number>) => [...points].map(townAt).filter((t) => t >= 0)
const sum = (towns: number[], per: { town: number; city: number }) => towns.reduce((n, t) => n + (TOWNS[t].city ? per.city : per.town), 0)
export const lineWorth = (g: Pick<Game, 'lines'>, seat: number) => sum(townsOf(net(g, seat)), VALUE)
/** Whose trains stop in each town. */
export function stops(g: Pick<Game, 'lines'>): number[][] {
  return TOWNS.map((t) => [...new Set(NEXT[t.at].flatMap(({ e }) => g.lines[e]?.o ?? []))].sort())
}
/** Passengers of one year. A town has only so many, and the railways that stop there share them. */
export const fares = (g: Pick<Game, 'lines'>, seat: number) =>
  stops(g).reduce((n, who, t) => n + (who.includes(seat) ? Math.floor((TOWNS[t].city ? FARES.city : FARES.town) / who.length) : 0), 0)
export const prizeOf = (g: Pick<Game, 'lines' | 'express' | 'seats'>, seat: number) => prizes(g).reduce((n, p) => n + (p.seats.includes(seat) ? p.each : 0), 0)
/** What counts in the end, as if it were over now: the till, the towns on the line, the express lines. */
export const worth = (g: Pick<Game, 'lines' | 'seats' | 'express'>, seat: number) => g.seats[seat].money + lineWorth(g, seat) + prizeOf(g, seat)

/** Something from the wire, made into a plan or thrown away. */
export function tidy(x: unknown): Plan | null {
  if (!x || typeof x !== 'object') return null
  const { track, runs, buy, feast } = x as Record<string, unknown>
  if (!Array.isArray(track) || !Array.isArray(runs) || track.length > EDGES.length || runs.length > MOST_TRAINS) return null
  const out = nothing()
  for (const s of track as unknown[]) {
    const { e, t } = (s ?? {}) as Record<string, unknown>
    if (!Number.isInteger(e) || (e as number) < 0 || (e as number) >= EDGES.length) return null
    out.track.push({ e: e as number, t: t === 1 ? 1 : 0 })
  }
  for (const r of runs as unknown[]) {
    const { order, fast } = (r ?? {}) as Record<string, unknown>
    if (!Number.isInteger(order)) return null
    out.runs.push({ order: order as number, fast: fast === 1 ? 1 : 0 })
  }
  out.buy = buy === true
  if (feast !== undefined && (!Number.isInteger(feast) || (feast as number) < 0 || (feast as number) > 9999)) return null
  out.feast = (feast as number | undefined) ?? 0
  return out
}

export type Trouble = 'apart' | 'start' | 'twice' | 'money' | 'trains' | 'order' | 'ground' | 'feast'
/** Why a plan is impossible, or null. */
export function check(g: Pick<Game, 'lines' | 'news' | 'seats' | 'orders' | 'year' | 'years'>, seat: number, p: Plan): Trouble | null {
  const s = g.seats[seat], mine = net(g, seat), seen = new Set<number>()
  for (const { e, t } of p.track) {
    const x = EDGES[e], l = g.lines[e]
    const own = l?.o.includes(seat)
    if (seen.has(e) || (own && !t)) return 'twice'
    // Under other people's track nobody digs, and a tunnel is as fast as it gets.
    if (t && (!steep(x) || (l && (!own || l.t)))) return 'ground'
    seen.add(e)
    if (!mine.size) {
      if (townAt(x.a) < 0 && townAt(x.b) < 0) return 'start'
    } else if (!mine.has(x.a) && !mine.has(x.b)) return 'apart'
    mine.add(x.a).add(x.b)
  }
  if (p.feast && g.year !== g.years) return 'feast'
  if (p.buy && s.trains >= MOST_TRAINS) return 'trains'
  if (p.runs.length > s.trains + (p.buy ? 1 : 0)) return 'trains'
  if (new Set(p.runs.map((r) => r.order)).size < p.runs.length || p.runs.some((r) => !g.orders.some((o) => o.id === r.order))) return 'order'
  return planPrice(g, seat, p) > s.money ? 'money' : null
}

/** The track as it will be if only this plan happens. */
export function withPlan(g: Pick<Game, 'lines'>, seat: number, track: Strip[]): Record<number, Line> {
  const lines = { ...g.lines }
  for (const { e, t } of track) lines[e] = !lines[e] ? { o: [seat], t } : t ? { ...lines[e], t } : { ...lines[e], o: [...lines[e].o, seat] }
  return lines
}

export const hoursOf = (e: number, t: 0 | 1, news: News) => (t ? HOURS.tunnel : HOURS[EDGES[e].lie] * (steep(EDGES[e]) && news.k === 'snow' && EDGES[e].lie === 'mountain' ? 2 : 1))
export interface Way {
  path: number[]
  hours: number
  toll: number
}
/** How a train gets from town to town, or null. One end has to be on the railway's own line. */
export function way(lines: Record<number, Line>, seat: number, o: Pick<Order, 'from' | 'to'>, fast: 0 | 1, news: News): Way | null {
  const a = TOWNS[o.from].at, b = TOWNS[o.to].at
  if (![a, b].some((n) => NEXT[n].some(({ e }) => lines[e]?.o.includes(seat)))) return null
  const toll = (e: number) => (news.k === 'king' || lines[e].o.includes(seat) ? 0 : lines[e].o.length)
  const r = reach([a], (e) => (lines[e] ? (fast ? 1000 * hoursOf(e, lines[e].t, news) + toll(e) : hoursOf(e, lines[e].t, news) + 1000 * toll(e)) : Infinity))
  if (r.far[b] === Infinity) return null
  const x = Math.floor(r.far[b] / 1000), y = r.far[b] % 1000
  return { path: r.path(b), hours: fast ? x : y, toll: fast ? y : x }
}
/** The hours of an express line on one's own track, or null. The news of the year doesn't matter. */
export function express(lines: Record<number, Line>, seat: number, x: Express): Way | null {
  const r = reach([TOWNS[x.a].at], (e) => (lines[e]?.o.includes(seat) ? hoursOf(e, lines[e].t, { k: 'quiet' }) : Infinity)), at = TOWNS[x.b].at
  return r.far[at] === Infinity ? null : { path: r.path(at), hours: r.far[at], toll: 0 }
}
/** Who is fastest on each express line right now, and what each of them would get for it. */
export function prizes(g: Pick<Game, 'lines' | 'express' | 'seats'>): { seats: number[]; hours: number; each: number }[] {
  return g.express.map((x) => {
    const all = g.seats.map((_, i) => express(g.lines, i, x)?.hours ?? Infinity), hours = Math.min(...all)
    const seats = hours === Infinity ? [] : all.flatMap((h, i) => (h === hours ? [i] : []))
    return { seats, hours, each: seats.length ? Math.floor(PRIZE / seats.length) : 0 }
  })
}
export const payOf = (o: Order, news: News) => o.pay + (news.k === 'fair' && (news.town === o.to || news.town === o.from) ? 6 : 0)

// ---------- a new game, a new year ----------

const LENGTH = TOWNS.map((t) => reach([t.at], (e) => price(e, 0, null)).far)
/** How dear it would be to join these two from nothing. */
export const between = (a: number, b: number) => LENGTH[a][TOWNS[b].at]

export const openOrders = (seats: number) => 5 + seats

function order(id: number, old: Order[], rng: () => number): Order {
  const any = <T>(l: readonly T[]) => l[Math.floor(rng() * l.length)]
  for (let i = 0; ; i++) {
    let good: Good, from: number, to: number
    if (rng() < 0.25) {
      const [k, places] = any(TO)
      good = k
      to = named(any(places))
      from = Math.floor(rng() * TOWNS.length)
    } else {
      const [k, places] = any(FROM)
      good = k
      from = named(any(places))
      // Two in three go to a city: that is where people eat and build.
      to = rng() < 0.6 ? any(TOWNS.flatMap((t, n) => (t.city ? [n] : []))) : Math.floor(rng() * TOWNS.length)
    }
    const d = between(from, to)
    if (d < 18 || d > 85) continue
    // Not two orders for the same trip, and no town in half of them.
    if (i < 200 && old.some((o) => (o.from === from && o.to === to) || (o.to === from && o.from === to))) continue
    if (i < 200 && [from, to].some((t) => old.filter((o) => o.from === t || o.to === t).length > 2)) continue
    return { id, good, from, to, pay: Math.round(5 + d * 0.26 + rng() * 3), age: 0 }
  }
}
const KINDS: NewsKind[] = ['quiet', 'snow', 'dynamite', 'timber', 'fair', 'fair', 'king', 'guests']
/** The fair is always in a town that somebody is waiting in, or it would be no news. */
function paper(rng: () => number, not: NewsKind, orders: Order[]): News {
  const other = KINDS.filter((k) => k !== not), k = other[Math.floor(rng() * other.length)]
  return k === 'fair' ? { k, town: orders[Math.floor(rng() * orders.length)].to } : { k }
}

const FAR: [string, string][] = [
  ['Nuremberg', 'Innsbruck'], ['Lindau', 'Passau'], ['Ulm', 'Salzburg'], ['Regensburg', 'Garmisch'], ['Nördlingen', 'Berchtesgaden'], ['Augsburg', 'Zell'],
  ['Kempten', 'Straubing'], ['Amberg', 'Kufstein'], ['Memmingen', 'Altötting'], ['Zwiesel', 'Munich'],
]
/** Three of them, all in different towns. */
function expresses(rng: () => number): Express[] {
  const out: Express[] = [], left = FAR.map(([a, b]) => ({ a: named(a), b: named(b) }))
  while (out.length < EXPRESSES) {
    const x = left.splice(Math.floor(rng() * left.length), 1)[0]
    if (!out.some((o) => [o.a, o.b].some((t) => t === x.a || t === x.b))) out.push(x)
  }
  return out
}
export const EXPRESSES = 3

export function create(seats: number, years: number, rng: () => number): Game {
  const orders: Order[] = []
  for (let i = 0; i < openOrders(seats); i++) orders.push(order(i + 1, orders, rng))
  return {
    year: 1, years, lines: {}, orders, express: expresses(rng), ids: orders.length, news: { k: 'quiet' }, ahead: paper(rng, 'quiet', orders), last: null,
    seats: Array.from({ length: seats }, () => ({ money: START, trains: 1, done: 0, tolls: 0, lot: rng() })),
  }
}
export const over = (g: Pick<Game, 'year' | 'years'>) => g.year > g.years

/** Everybody's plans at once. Impossible ones count as no plan at all. */
export function resolve(g: Game, asked: (Plan | null)[], rng: () => number): Game {
  if (over(g)) return g
  const plans = g.seats.map((_, i) => (asked[i] && !check(g, i, asked[i]) ? asked[i] : nothing()))
  const money = g.seats.map((s) => s.money)
  const sheets: Sheet[] = money.map((before) => ({ before, track: 0, train: 0, shares: 0, openings: 0, orders: 0, paid: 0, tolls: 0, guests: 0, aid: 0, feast: 0, thanks: 0, after: 0 }))
  const lines = { ...g.lines }, built: Report['built'] = []
  const roll = g.seats.map(() => rng())
  const joined = new Set<number>()
  for (const p of plans) for (const s of p.track) joined.add(s.e)
  const open = (e: Record<number, Line>) => new Set(Object.keys(e).flatMap((k) => townsOf([EDGES[Number(k)].a, EDGES[Number(k)].b])))
  const before = open(lines)

  const rich = g.seats.map((_, i) => worth(g, i))

  // 1. Track. In the order it was drawn, so the screen can draw it the same way.
  for (const e of joined) {
    // Drawn by lot, so that no seat is always the first of two builders: the odd mark goes to the first.
    const all = plans.flatMap((p, i) => (p.track.some((s) => s.e === e) ? [i] : [])).sort((a, b) => roll[a] - roll[b]), old = g.lines[e]
    const diggers = old ? all.filter((i) => old.o.includes(i)) : [], who = all.filter((i) => !diggers.includes(i))
    if (old) {
      // Partners who dig in the same year share that as well. The others get it for nothing.
      for (const i of diggers) sheets[i].track += Math.ceil(dig(e, g.news) / diggers.length)
      const each = share(g, e)
      for (const i of who) {
        sheets[i].track += each
        // What doesn't divide goes to whoever was here first.
        old.o.forEach((k, n) => (sheets[k].shares += Math.floor(each / old.o.length) + (n < each % old.o.length ? 1 : 0)))
      }
      lines[e] = { o: [...old.o, ...who], t: diggers.length ? 1 : old.t }
    } else {
      const strip = (i: number) => plans[i].track.find((s) => s.e === e)!
      const t = who.some((i) => strip(i).t) ? 1 : 0, each = Math.ceil(price(e, t, g.news) / who.length)
      // Whoever only wanted a rack railway never pays more than that.
      for (const i of who) sheets[i].track += Math.min(each, price(e, strip(i).t, g.news))
      lines[e] = { o: who, t }
    }
    built.push({ e, t: lines[e].t, seats: who, fresh: !old, dug: diggers })
  }

  // 2. The first train into a town: speeches, a brass band, a purse from the mayor.
  const opened: Report['opened'] = []
  for (const town of open(lines)) {
    if (before.has(town)) continue
    const seats = [...new Set(NEXT[TOWNS[town].at].flatMap(({ e }) => lines[e]?.o ?? []))].sort(), each = Math.floor(OPENING / seats.length)
    for (const i of seats) sheets[i].openings += each
    opened.push({ town, seats, each })
  }

  // 3. Trains. The fastest brings the order home, of equals the poorer railway. The rest turn back for free.
  const trips: Trip[] = []
  for (const o of g.orders) {
    const field = plans.flatMap((p, seat) => {
      const r = p.runs.find((r) => r.order === o.id)
      if (!r) return []
      const w = way(lines, seat, o, r.fast, g.news)
      return [{ seat, order: o, path: w?.path ?? [], hours: w?.hours ?? 0, toll: w?.toll ?? 0, pay: 0 }]
    })
    // `rich` is from before the year began: that is what everybody saw while planning.
    const won = field.filter((t) => t.path.length).sort((a, b) => a.hours - b.hours || rich[a.seat] - rich[b.seat] || a.toll - b.toll || roll[a.seat] - roll[b.seat])[0]
    for (const t of field) {
      if (!t.path.length) continue
      if (t !== won) {
        t.toll = 0
        sheets[t.seat].orders += LATE
      } else {
        t.pay = payOf(o, g.news)
        sheets[t.seat].orders += t.pay
        sheets[t.seat].paid += t.toll
        if (t.toll) for (const e of t.path) if (!lines[e].o.includes(t.seat)) for (const k of lines[e].o) sheets[k].tolls++
      }
    }
    trips.push(...field)
  }

  // 4. In the last year the King comes to see. Who spends the same shares what their places bring.
  const feast = plans.flatMap((p, seat) => (p.feast ? [{ seat, spent: p.feast, got: 0 }] : [])).sort((a, b) => b.spent - a.spent || a.seat - b.seat)
  for (const f of feast) {
    const same = feast.filter((o) => o.spent === f.spent), place = feast.indexOf(same[0])
    f.got = Math.floor(same.reduce((n, _, k) => n + (FEAST[place + k] ?? 0), 0) / same.length)
    sheets[f.seat].feast = f.spent
    sheets[f.seat].thanks = f.got
  }

  const seats = g.seats.map((s, i): Seat => {
    const x = sheets[i]
    if (plans[i].buy) x.train = TRAIN[s.trains]
    // Again by what everybody saw at the start of the year.
    x.aid = g.seats.every((_, k) => k === i || rich[k] > rich[i]) ? AID : 0
    x.guests = fares({ lines }, i) * (g.news.k === 'guests' ? 2 : 1)
    // Tolls can eat more than an order pays, if new partners joined a line. The bank looks away.
    x.after = Math.max(0, x.before - x.track - x.train + x.shares + x.openings + x.orders - x.paid + x.tolls + x.guests + x.aid - x.feast + x.thanks)
    return { money: x.after, trains: s.trains + (plans[i].buy ? 1 : 0), done: s.done + trips.filter((t) => t.seat === i && t.pay).length, tolls: s.tolls + x.tolls, lot: s.lot }
  })

  // 5. What nobody brought pays more next year, and after four years they find another way.
  const gone = new Set(trips.filter((t) => t.pay).map((t) => t.order.id))
  const orders = g.orders.filter((o) => !gone.has(o.id) && o.age < 4).map((o) => ({ ...o, age: o.age + 1, pay: o.pay + 2 }))
  let { ids } = g
  while (orders.length < openOrders(g.seats.length)) orders.push(order(++ids, orders, rng))
  return {
    ...g, year: g.year + 1, seats, lines, orders, ids, news: g.ahead, ahead: paper(rng, g.ahead.k, orders),
    last: { year: g.year, news: g.news, built, opened, trips, feast, sheets },
  }
}

/** Seats, best first. Equal: more money in the till. */
export const ranking = (g: Pick<Game, 'lines' | 'seats' | 'express'>) =>
  g.seats.map((s, seat) => ({ seat, worth: worth(g, seat), money: s.money })).sort((a, b) => b.worth - a.worth || b.money - a.money || g.seats[b.seat].lot - g.seats[a.seat].lot)
