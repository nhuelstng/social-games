// The neighbours from the computer. They see what a player in their seat would see:
// other hands are only a number. Also plays for whoever is away or too slow.
import { add, chance, type Good, GOODS, type Goods, has, none, shape, total } from './board'
import {
  built, type Buy, type Card, COST, farmSpots, HAND_LIMIT, LADS_MIN, marketSpots, type Move, type Offer, type Open, openPoints, rate, ROAD_MIN, roadLength, roadSpots, SNACKS, STOCK, victims,
} from './rules'

export interface Peek extends Open {
  seat: number
  hand: Goods
  cards: { kind: Card; turn: number }[]
  snacks: number
  lads: number[]
  /** Goods in every hand, as a number. */
  size: number[]
  n: number
  played: boolean
  deck: number
  robber: number
  target: number
  offers: Offer[]
}

const WORTH: Goods = { wood: 1, barley: 1.15, hops: 1, cheese: 1, salt: 1.1 }

/** What this seat harvests on average, in throws out of 36. */
function income(p: Open, seat: number): Goods {
  const s = shape(p.land.size), out = none()
  for (const [c, f] of Object.entries(p.farms)) {
    if (f.seat !== seat) continue
    for (const h of s.corners[Number(c)].hexes) {
      const { terrain, n } = p.land.hexes[h]
      if (terrain !== 'moor') out[terrain] += chance(n) * (f.market ? 2 : 1)
    }
  }
  return out
}
/** How good a corner is for `seat`: many throws, goods it doesn't get yet, a gate. */
export function worth(p: Open, seat: number, corner: number, have = income(p, seat)): number {
  const s = shape(p.land.size)
  let v = 0
  const seen = new Set<Good>()
  for (const h of s.corners[corner].hexes) {
    const { terrain, n } = p.land.hexes[h]
    if (terrain === 'moor') continue
    v += chance(n) * WORTH[terrain] * (have[terrain] ? 1 : seen.has(terrain) ? 1.1 : 1.45)
    seen.add(terrain)
  }
  if (p.land.gates.some((g) => s.edges[g.edge].a === corner || s.edges[g.edge].b === corner)) v += 1.5
  return v
}

/** The best place for a next farm, and the first piece of road towards it. */
function plan(p: Peek): { at: number; roads: number[]; v: number } | null {
  const s = shape(p.land.size), have = income(p, p.seat), own = built(p, p.seat)
  if (own.farm >= STOCK.farm) return null
  const pieces = Math.min(3, STOCK.road - own.road)
  const free = (c: number) => !p.farms[c] && s.corners[c].next.every((n) => !p.farms[n])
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
      const v = worth(p, p.seat, c, have) / (1 + roads.length * 0.55)
      if (!best || v > best.v) best = { at: c, roads, v }
    }
    if (roads.length >= pieces || !open(c)) continue
    for (const e of s.corners[c].edges) {
      if (p.roads[e] !== undefined) continue
      const d = s.edges[e].a === c ? s.edges[e].b : s.edges[e].a
      if (!way.has(d)) way.set(d, [...roads, e]), queue.push(d)
    }
  }
  return best
}

const lacks = (hand: Goods, cost: Partial<Goods>) => GOODS.flatMap((k) => Array<Good>(Math.max(0, (cost[k] ?? 0) - hand[k])).fill(k))

/** What it saves for: the thing that is worth most and nearest. */
function goal(p: Peek): { what: Buy; at: number | null } {
  const next = plan(p), markets = marketSpots(p, p.seat)
  const options: { what: Buy; at: number | null; v: number }[] = [{ what: 'card', at: null, v: p.deck ? 5.2 : 0 }]
  if (markets.length) {
    const at = markets.map((c) => [c, worth(p, p.seat, c)] as const).sort((a, b) => b[1] - a[1])[0]
    options.push({ what: 'market', at: at[0], v: 6 + at[1] * 0.2 })
  }
  if (next && !next.roads.length && farmSpots(p, p.seat).includes(next.at)) options.push({ what: 'farm', at: next.at, v: 8 + next.v * 0.2 })
  else if (next?.roads.length) options.push({ what: 'road', at: next.roads[0], v: 5 + next.v * 0.15 })
  // A road for its own sake: two points, if somebody else isn't too far ahead.
  const mine = roadLength(p, p.seat), rival = p.longest !== null && p.longest !== p.seat ? roadLength(p, p.longest) : ROAD_MIN - 1
  if (p.longest !== p.seat && mine >= 3 && rival - mine <= 1) {
    const spots = roadSpots(p, p.seat)
    const longer = spots.find((e) => roadLength({ ...p, roads: { ...p.roads, [e]: p.seat } }, p.seat) > mine)
    if (longer !== undefined) options.push({ what: 'road', at: longer, v: 5.5 })
  }
  const need = (o: { what: Buy }) => lacks(p.hand, COST[o.what]).length
  return options.sort((a, b) => b.v / (1 + need(b) * 0.55) - a.v / (1 + need(a) * 0.55))[0]
}
/** What can go without hurting the goal. */
const spare = (p: Peek, what: Buy) => {
  const left = none()
  for (const k of GOODS) left[k] = Math.max(0, p.hand[k] - ((COST[what] as Partial<Goods>)[k] ?? 0))
  return left
}
const most = (g: Goods) => [...GOODS].sort((a, b) => g[b] - g[a])[0]

/** Would this seat take the offer? Never to help somebody win. */
export function likes(p: Peek, o: Offer): boolean {
  if (!has(p.hand, o.want) || openPoints(p, o.from) >= p.target - 2) return false
  const { what } = goal(p), before = lacks(p.hand, COST[what]).length
  const after = add(add(p.hand, o.want, -1), o.give), gain = before - lacks(after, COST[what]).length
  return gain > 0 || (gain === 0 && total(o.give) > total(o.want) && total(after) <= HAND_LIMIT)
}

function robberSpot(p: Peek, rng: () => number): number {
  const s = shape(p.land.size)
  let best = -1, v = -Infinity
  s.hexes.forEach((h, i) => {
    if (i === p.robber) return
    let x = rng() * 0.5
    for (const c of h.corners) {
      const f = p.farms[c]
      if (!f) continue
      const n = chance(p.land.hexes[i].n) * (f.market ? 2 : 1)
      x += f.seat === p.seat ? -3 * n : n * (1 + openPoints(p, f.seat) * 0.12) + (p.size[f.seat] ? 1 : 0)
    }
    if (x > v) (v = x), (best = i)
  })
  return best
}

/** The next move for this seat, or null if there is nothing to do. `asked`: has already made an offer in this turn. */
export function idea(p: Peek, rng: () => number, asked = true): Move | null {
  const { stage, seat } = p, mine = p.turn === seat
  if (stage.k === 'drop') {
    const due = stage.left.find((l) => l.seat === seat)
    if (!due) return null
    const { what } = goal(p), goods = none(), left = { ...p.hand }
    for (let i = 0; i < due.n; i++) {
      const extra = none()
      for (const k of GOODS) extra[k] = left[k] - ((COST[what] as Partial<Goods>)[k] ?? 0) * 0.9
      const k = [...GOODS].filter((k) => left[k]).sort((a, b) => extra[b] - extra[a])[0]
      goods[k]++
      left[k]--
    }
    return { type: 'drop', goods }
  }
  if (!mine) {
    const o = stage.k === 'main' && p.offers.find((o) => o.from === p.turn && !o.yes.includes(seat) && !o.no.includes(seat))
    return o ? { type: 'answer', id: o.id, yes: likes(p, o) } : null
  }
  switch (stage.k) {
    case 'setup': {
      if (stage.farm === null) {
        const spots = farmSpots(p, seat).map((c) => [c, worth(p, seat, c) + rng()] as const)
        return { type: 'farm', at: spots.sort((a, b) => b[1] - a[1])[0][0] }
      }
      // Towards the best corner that is still free.
      const s = shape(p.land.size), edges = roadSpots(p, seat)
      const v = (e: number) => {
        const far = s.edges[e].a === stage.farm ? s.edges[e].b : s.edges[e].a
        return Math.max(...s.corners[far].next.filter((c) => c !== stage.farm).map((c) => (p.farms[c] || s.corners[c].next.some((n) => p.farms[n]) ? 0 : worth(p, seat, c)))) + rng()
      }
      return { type: 'road', at: edges.map((e) => [e, v(e)] as const).sort((a, b) => b[1] - a[1])[0][0] }
    }
    case 'robber':
      return { type: 'robber', at: robberSpot(p, rng) }
    case 'steal':
      return { type: 'steal', seat: [...stage.from].sort((a, b) => openPoints(p, b) * 3 + p.size[b] - openPoints(p, a) * 3 - p.size[a])[0] }
    case 'free': {
      const next = plan(p), spots = roadSpots(p, seat)
      return { type: 'road', at: next?.roads.length ? next.roads[0] : spots[Math.floor(rng() * spots.length)] }
    }
    case 'roll':
    case 'main':
      break
    default:
      return null
  }

  const can = (c: Card) => !p.played && p.cards.some((x) => x.kind === c && x.turn < p.n)
  if (can('lads')) {
    const s = shape(p.land.size), hurt = s.hexes[p.robber].corners.some((c) => p.farms[c]?.seat === seat)
    const near = p.maibaum !== seat && p.lads[seat] + 1 >= LADS_MIN
    if (hurt || near || victims(p, seat, robberSpot(p, rng), (i) => p.size[i]).length) return { type: 'play', card: 'lads' }
  }
  if (stage.k === 'roll') return { type: 'roll' }

  const g = goal(p), short = lacks(p.hand, COST[g.what])
  if (can('hands') && plan(p)?.roads.length) return { type: 'play', card: 'hands' }
  if (can('harvest') && short.length && short.length <= 2) return { type: 'play', card: 'harvest', a: short[0], b: short[1] ?? 'salt' }
  if (can('tithe') && short.length && p.size.reduce((a, b) => a + b, 0) - p.size[seat] > 9) return { type: 'play', card: 'tithe', a: short[0] }

  // Somebody made an offer to us.
  const o = p.offers.find((o) => o.from !== seat && !o.no.includes(seat))
  if (o) return { type: 'answer', id: o.id, yes: likes(p, o) }

  if (!short.length) return g.what === 'card' ? { type: 'buy' } : { type: g.what, at: g.at! }
  if (p.snacks >= SNACKS) return { type: 'snack', want: short[0] }

  const own = p.offers.find((o) => o.from === seat)
  if (own) {
    // Rather with somebody who is behind.
    const yes = own.yes.filter((s) => openPoints(p, s) < p.target - 2).sort((a, b) => openPoints(p, a) - openPoints(p, b))[0]
    return yes === undefined ? { type: 'unoffer' } : { type: 'deal', id: own.id, seat: yes }
  }
  const extra = spare(p, g.what)
  if (!asked && short.length <= 2 && total(extra)) {
    const give = most(extra)
    if (give !== short[0]) return { type: 'offer', give: { ...none(), [give]: extra[give] > 2 ? 2 : 1 }, want: { ...none(), [short[0]]: 1 } }
  }
  for (const k of GOODS) if (extra[k] >= rate(p, seat, k) && k !== short[0]) return { type: 'bank', give: k, want: short[0] }
  // Nothing for the big plan. Something small, before Kneißl gets it.
  if (total(p.hand) > HAND_LIMIT) {
    if (p.deck && has(p.hand, COST.card)) return { type: 'buy' }
    const roads = roadSpots(p, seat)
    if (roads.length && has(p.hand, COST.road)) return { type: 'road', at: roads[Math.floor(rng() * roads.length)] }
  }
  return { type: 'end' }
}
/** For the screen's hint and the tests. */
export { goal }
