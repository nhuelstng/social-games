// The neighbours from the computer. They see what a player in their seat would see:
// other hands are only a number. Also plays for whoever is away or too slow.
import { add, type Good, GOODS, type Goods, has, none, shape, type Sign, SIGNS, total } from './board'
import { type Favour, HONOURS, type Law, type Page, PLUS } from './laws'
import {
  affords, built, type Buy, farmSpots, harvest, type House, HOUSES, houseSpots, kneisslSpots, merit, type Move, type Offer, type Open, points, poorest, price, rate, richest, roadLength, roadSpots, room, short, snacksFor, STOCK,
} from './rules'

export interface Peek extends Open {
  seat: number
  hand: Goods
  favours: { kind: Favour; turn: number }[]
  snacks: number
  /** Goods in every hand, as a number. */
  size: number[]
  played: boolean
  target: number
  offers: Offer[]
  /** The calendar pages that can be torn off. */
  open: Page[]
  /** Whether this seat has voted. */
  voted: boolean
  /** The house this neighbour is fond of. */
  taste?: House
}

const WORTH: Goods = { wood: 1.1, barley: 1, hops: 0.95, cheese: 1.1, salt: 1 }
const seats = (p: Open) => p.tally.map((_, i) => i)

/** What this seat harvests in a year, roughly: every weather comes twice. */
function income(p: Open, seat: number): Goods {
  return SIGNS.reduce((sum, k) => add(sum, harvest(p, k, seat)[seat]), none())
}
/** How good a corner is for `seat`: many fields, goods and weather it doesn't get yet, a pass. */
export function worth(p: Open, seat: number, corner: number, have = income(p, seat), known = signs(p, seat)): number {
  const s = shape(p.land.shape)
  let v = 0
  const seen = new Set<Good>()
  for (const h of s.corners[corner].hexes) {
    const { terrain, sign } = p.land.hexes[h]
    if (!sign || terrain === 'moor' || terrain === 'lake') continue
    v += 3 * WORTH[terrain] * (have[terrain] ? 1 : seen.has(terrain) ? 1.1 : 1.45) * (known.has(sign) ? 1 : 1.15)
    seen.add(terrain)
    for (const o of p.honours) if (o.seat !== seat && ((o.kind === 'alm' && terrain === 'cheese') || (o.kind === 'brew' && terrain === 'hops'))) v += 1.5
  }
  if (p.land.gates.some((g) => s.edges[g.edge].a === corner || s.edges[g.edge].b === corner)) v += p.honours.some((o) => o.kind === 'passes' && o.seat !== seat) ? 3.5 : 1.5
  return v
}
function signs(p: Open, seat: number): Set<Sign> {
  const s = shape(p.land.shape)
  return new Set(Object.entries(p.farms).flatMap(([c, f]) => (f.seat === seat ? s.corners[Number(c)].hexes.flatMap((h) => p.land.hexes[h].sign ?? []) : [])))
}

/** The best place for a next farm, and the first piece of road towards it. */
function plan(p: Peek): { at: number; roads: number[]; v: number } | null {
  const s = shape(p.land.shape), have = income(p, p.seat), known = signs(p, p.seat), own = built(p, p.seat)
  if (own.farm >= STOCK.farm) return null
  const pieces = Math.min(3, STOCK.road - own.road), solid = (hs: number[]) => hs.some((h) => p.land.hexes[h].terrain !== 'lake')
  const free = (c: number) => !p.farms[c] && solid(s.corners[c].hexes) && s.corners[c].next.every((n) => !p.farms[n])
  const open = (c: number) => !p.farms[c] || p.farms[c].seat === p.seat
  // Breadth first from everything this seat owns.
  const way = new Map<number, number[]>()
  const queue: number[] = []
  for (const [c, f] of Object.entries(p.farms)) if (f.seat === p.seat) way.set(Number(c), []), queue.push(Number(c))
  for (const [e, o] of Object.entries(p.roads)) if (o === p.seat) for (const c of [s.edges[Number(e)].a, s.edges[Number(e)].b]) if (!way.has(c)) way.set(c, []), queue.push(c)
  let best: { at: number; roads: number[]; v: number } | null = null
  while (queue.length) {
    const c = queue.shift()!, roads = way.get(c)!
    if (free(c)) {
      const v = worth(p, p.seat, c, have, known) / (1 + roads.length * 0.55)
      if (!best || v > best.v) best = { at: c, roads, v }
    }
    if (roads.length >= pieces || !open(c)) continue
    for (const e of s.corners[c].edges) {
      if (p.roads[e] !== undefined || !solid(s.edges[e].hexes)) continue
      const d = s.edges[e].a === c ? s.edges[e].b : s.edges[e].a
      if (!way.has(d)) way.set(d, [...roads, e]), queue.push(d)
    }
  }
  return best
}

const lacks = (hand: Goods, cost: Partial<Goods>) => GOODS.flatMap((k) => Array<Good>(Math.max(0, (cost[k] ?? 0) - hand[k])).fill(k))
/** Would one more step bring an honour that somebody else has, or nobody yet? */
function near(p: Open, seat: number, kind: 'road' | 'fire' | 'maibaum'): boolean {
  const h = p.honours.find((h) => h.kind === kind)
  if (!h || h.seat === seat) return false
  return merit(p, seat, kind) + 1 >= Math.max(HONOURS[kind], 1 + Math.max(...seats(p).filter((i) => i !== seat).map((i) => merit(p, i, kind))))
}

interface Goal {
  what: Buy
  at: number | null
}
/** What it saves for: the thing that is worth most and nearest. */
function goal(p: Peek): Goal {
  const next = plan(p), sites = houseSpots(p, p.seat), left = p.target - points(p, p.seat), early = left > 4
  const options: (Goal & { v: number })[] = [{ what: 'favour', at: null, v: 5 + (near(p, p.seat, 'maibaum') ? 4 : 0) }]
  if (sites.length) {
    const fond = (h: House) => (p.taste === h ? 3 : 0)
    const by = sites.map((c) => [c, worth(p, p.seat, c)] as const).sort((a, b) => b[1] - a[1]), fire = near(p, p.seat, 'fire') ? 3 : 0
    options.push({ what: 'stadl', at: by[0][0], v: 6.3 + by[0][1] * (early ? 0.15 : 0) + fire + fond('stadl') })
    options.push({ what: 'wirt', at: by.at(-1)![0], v: 7 + (early ? 1.2 : 0) + fire + fond('wirt') })
    // Where Kneißl sits, a chapel is worth even more.
    const hit = sites.find((c) => shape(p.land.shape).corners[c].hexes.includes(p.robber))
    options.push({ what: 'kapelle', at: hit ?? by.at(-1)![0], v: (left <= 2 ? 14 : 8.4) + (hit === undefined ? 0 : 0.6) + fire + fond('kapelle') })
  }
  if (next && !next.roads.length && farmSpots(p, p.seat).includes(next.at)) options.push({ what: 'farm', at: next.at, v: 8 + next.v * 0.2 })
  else if (next?.roads.length) options.push({ what: 'road', at: next.roads[0], v: 5 + next.v * 0.15 })
  // A road for its own sake, if somebody else isn't too far ahead.
  const h = p.honours.find((h) => h.kind === 'road')
  if (h && h.seat !== p.seat) {
    const mine = roadLength(p, p.seat), rival = Math.max(HONOURS.road - 1, ...seats(p).filter((i) => i !== p.seat).map((i) => roadLength(p, i)))
    if (mine >= 3 && rival - mine <= 1) {
      const longer = roadSpots(p, p.seat).find((e) => roadLength({ ...p, roads: { ...p.roads, [e]: p.seat } }, p.seat) > mine)
      if (longer !== undefined) options.push({ what: 'road', at: longer, v: 7 })
    }
  }
  const need = (o: Goal) => Math.max(0, short(p.hand, price(p, o.what)) - (o.what === 'favour' ? 0 : p.help)), score = (o: Goal & { v: number }) => o.v / (1 + need(o) * 0.55)
  return options.sort((a, b) => score(b) - score(a))[0]
}
const buying = ({ what, at }: Goal): Move =>
  what === 'favour' ? { type: 'buy' } : HOUSES.includes(what as House) ? { type: 'house', at: at!, house: what as House } : { type: what as 'farm' | 'road', at: at! }
/** What can go without hurting the goal. */
const spare = (p: Peek, what: Buy) => {
  const left = none(), cost = price(p, what)
  for (const k of GOODS) left[k] = Math.max(0, p.hand[k] - (cost[k] ?? 0))
  return left
}
const most = (g: Goods) => [...GOODS].sort((a, b) => g[b] - g[a])[0]

/** Would this seat take the offer? Never to help somebody win. */
export function likes(p: Peek, o: Offer): boolean {
  if (!has(p.hand, o.want) || points(p, o.from) >= p.target - 2) return false
  const cost = price(p, goal(p).what), before = lacks(p.hand, cost).length
  const after = add(add(p.hand, o.want, -1), o.give), gain = before - lacks(after, cost).length
  return gain > 0 || (gain === 0 && total(o.give) > total(o.want))
}

/** Which page: a good harvest for me, a poor one for those who are ahead. */
function pickPage(p: Peek, rng: () => number): number {
  const need = lacks(p.hand, price(p, goal(p).what))
  const v = (page: Page) => {
    const got = harvest(p, page.sign), mine = got[p.seat], useful = need.filter((k) => mine[k]).length
    const theirs = seats(p).filter((i) => i !== p.seat).reduce((n, i) => n + total(got[i]) * (1 + points(p, i) * 0.06), 0) / Math.max(1, p.tally.length - 1)
    return total(mine) + useful * 0.6 - theirs * 0.55 + { kneissl: 0.4, market: total(p.hand) > 4 ? 0.7 : 0.2, snack: 0.8, kirta: 0.2 }[page.extra ?? 'kirta'] - (page.extra ? 0 : 0.2) + rng() * 0.3
  }
  return p.open.map((x, i) => [i, v(x)] as const).sort((a, b) => b[1] - a[1])[0][0]
}

function sendKneissl(p: Peek, rng: () => number): number {
  const s = shape(p.land.shape), far = p.stage.k === 'kneissl' && p.stage.far, size = (i: number) => p.size[i], to = far ? p.seat : poorest(p, size)
  const v = (h: number) => {
    let x = rng() * 0.5
    if (p.land.hexes[h].sign)
      for (const c of s.hexes[h].corners) {
        const f = p.farms[c]
        if (!f || f.house === 'kapelle') continue
        x += (f.house === 'stadl' ? 2 : 1) * (f.seat === p.seat ? -3 : 1 + points(p, f.seat) * 0.12)
      }
    const from = richest(p, h, size, far ? p.seat : -1)
    if (from !== null && from !== to) x += from === p.seat ? -3 : 1 + (to === p.seat ? 2 : 0) + points(p, from) * 0.1
    return x
  }
  return kneisslSpots(p).map((h) => [h, v(h)] as const).sort((a, b) => b[1] - a[1])[0][0]
}

/** What a law is worth to this seat, compared with the others. */
function likesLaw(p: Peek, law: Law): number {
  const others = seats(p).filter((i) => i !== p.seat), ahead = (of: (i: number) => number) => of(p.seat) - others.reduce((n, i) => n + of(i), 0) / others.length
  const plus = PLUS[law]
  if (plus) return ahead((i) => income({ ...p, law: null }, i)[plus]) * 0.7
  switch (law) {
    case 'america': return shape(p.land.shape).hexes[p.robber].corners.some((c) => p.farms[c]?.seat === p.seat) ? 1.5 : -0.2
    case 'snacks': return ahead((i) => built(p, i).wirt) + (p.snacks - 2) * 0.2
    case 'taverns': return ahead((i) => built(p, i).wirt) * 2
    case 'farms': return ahead((i) => -built(p, i).farm) * 0.6
    case 'poor': return ahead((i) => -points(p, i)) * 0.6
    case 'sunday': return ahead((i) => merit(p, i, 'passes')) - 0.3
    case 'barns': return ahead((i) => -built(p, i).stadl) * 0.4 + 0.1
    case 'roads': return plan(p)?.roads.length ? 0.6 : 0
    case 'chapels': return ahead((i) => houseSpots(p, i).length) * 0.4 + 0.2
    case 'favours': return near(p, p.seat, 'maibaum') ? 1.5 : 0
    case 'market': return 0.3
    default: return 0
  }
}

/** The next move for this seat, or null if there is nothing to do. `asked`: has already made an offer in this turn. */
export function idea(p: Peek, rng: () => number, asked = true): Move | null {
  const { stage, seat } = p, mine = p.turn === seat
  if (stage.k === 'spoil') {
    const due = stage.left.find((l) => l.seat === seat)
    if (!due) return null
    const cost = price(p, goal(p).what), goods = none(), left = { ...p.hand }
    for (let i = 0; i < due.n; i++) {
      const extra = none()
      for (const k of GOODS) extra[k] = left[k] - (cost[k] ?? 0) * 0.9
      const k = [...GOODS].filter((k) => left[k]).sort((a, b) => extra[b] - extra[a])[0]
      goods[k]++
      left[k]--
    }
    return { type: 'spoil', goods }
  }
  if (stage.k === 'council') {
    if (p.voted) return null
    const [a, b] = stage.laws.map((l) => likesLaw(p, l)), law = a === b ? (rng() < 0.5 ? 0 : 1) : a > b ? 0 : 1
    // Brotzeiten that aren't worth a good on their own go round, more of them if it matters.
    const speech = p.honours.some((h) => h.kind === 'speech' && h.seat !== seat), loose = p.snacks % snacksFor(p)
    return { type: 'vote', law, treats: Math.min(p.snacks, Math.abs(a - b) > 1.5 || speech ? loose + (rng() < 0.4 ? snacksFor(p) : 0) : rng() < 0.5 ? loose : 0) }
  }
  if (!mine) {
    const o = stage.k === 'main' && p.offers.find((o) => o.from === p.turn && !o.yes.includes(seat) && !o.no.includes(seat))
    return o ? { type: 'answer', id: o.id, yes: likes(p, o) } : null
  }
  switch (stage.k) {
    case 'setup': {
      const s = shape(p.land.shape)
      if (stage.farm === null) {
        const have = income(p, seat), known = signs(p, seat)
        return { type: 'farm', at: farmSpots(p, seat).map((c) => [c, worth(p, seat, c, have, known) + rng()] as const).sort((a, b) => b[1] - a[1])[0][0] }
      }
      // Towards the best corner that is still free.
      const v = (e: number) => {
        const far = s.edges[e].a === stage.farm ? s.edges[e].b : s.edges[e].a
        return Math.max(0, ...s.corners[far].next.filter((c) => c !== stage.farm).map((c) => (p.farms[c] || s.corners[c].next.some((n) => p.farms[n]) ? 0 : worth(p, seat, c)))) + rng()
      }
      return { type: 'road', at: roadSpots(p, seat).map((e) => [e, v(e)] as const).sort((a, b) => b[1] - a[1])[0][0] }
    }
    case 'page':
      return { type: 'page', i: pickPage(p, rng) }
    case 'kneissl':
      return { type: 'kneissl', at: sendKneissl(p, rng) }
    case 'path': {
      const next = plan(p), spots = roadSpots(p, seat)
      return { type: 'road', at: next?.roads.length ? next.roads[0] : spots[Math.floor(rng() * spots.length)] }
    }
    case 'main':
      break
    default:
      return null
  }

  const g = goal(p), missing = lacks(p.hand, price(p, g.what)), extra = spare(p, g.what), enough = affords(p, p.hand, g.what)
  const can = (f: Favour) => !p.played && p.favours.some((x) => x.kind === f && x.turn < p.n)
  if (can('path') && plan(p)?.roads.length) return { type: 'favour', favour: 'path' }
  if (can('kirta')) return { type: 'favour', favour: 'kirta' }
  if (can('collect') && seats(p).some((i) => i !== seat && p.size[i] && points(p, i) >= points(p, seat))) return { type: 'favour', favour: 'collect' }
  if (can('kneissl') && p.law !== 'america') return { type: 'favour', favour: 'kneissl' }
  if (can('frog')) {
    const [k, n] = SIGNS.map((k) => [k, total(harvest(p, k, seat)[seat])] as const).sort((a, b) => b[1] - a[1])[0]
    if (n) return { type: 'favour', favour: 'frog', sign: k }
  }
  if (can('help') && !enough && g.what !== 'favour' && missing.length <= 2) return { type: 'favour', favour: 'help' }
  if (can('trader') && !enough && total(extra) >= missing.length) return { type: 'favour', favour: 'trader' }

  // Somebody made an offer to us.
  const o = p.offers.find((o) => o.from !== seat && !o.no.includes(seat))
  if (o) return { type: 'answer', id: o.id, yes: likes(p, o) }

  if (enough) return buying(g)
  if (p.snacks >= snacksFor(p)) return { type: 'snack', want: missing[0] }

  const own = p.offers.find((o) => o.from === seat)
  if (own) {
    // Rather with somebody who is behind.
    const yes = own.yes.filter((s) => points(p, s) < p.target - 2).sort((a, b) => points(p, a) - points(p, b))[0]
    return yes === undefined ? { type: 'unoffer' } : { type: 'deal', id: own.id, seat: yes }
  }
  if (p.swaps && total(extra)) return { type: 'bank', give: most(extra), want: missing[0] }
  if (!asked && missing.length <= 3 && total(extra)) return { type: 'offer', give: { ...none(), [most(extra)]: extra[most(extra)] > 2 ? 2 : 1 }, want: { ...none(), [missing[0]]: 1 } }
  for (const k of GOODS) {
    const n = rate(p, seat, k)
    if (n && extra[k] >= n) return { type: 'bank', give: k, want: missing[0] }
  }
  // Nothing for the big plan. Something small, before the winter gets it.
  if (total(p.hand) > room(p, seat)) {
    if (affords(p, p.hand, 'favour')) return { type: 'buy' }
    const roads = roadSpots(p, seat)
    if (roads.length && affords(p, p.hand, 'road')) return { type: 'road', at: roads[Math.floor(rng() * roads.length)] }
  }
  return { type: 'end' }
}
/** For the screen's hint and the tests. */
export { goal }
