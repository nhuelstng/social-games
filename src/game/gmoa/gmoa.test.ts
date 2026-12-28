import { describe, expect, it, vi } from 'vitest'
import type { PartyIntent } from '../party/party'
import { add, deal, GOODS, type Goods, none, shape, SIGNS, total, VALLEYS } from './board'
import { idea } from './bot'
import { game as room, type GmState, peek } from './game'
import { HONOUR_KINDS, HONOURS, type Law, LAWS, MONTHS, type Page, year } from './laws'
import { built, COST, create, type Game, harvest, type House, HOUSES, kneisslSpots, merit, type Move, play, points, poorest, price, rate, roadLength, roadSpots, room as barn, SNACKS, waitingFor } from './rules'

vi.setConfig({ testTimeout: 60_000 })

const seeded = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const goods = (g: Partial<Goods>): Goods => ({ ...none(), ...g })
/** One step by the computer, whoever has to do something. */
function step(g: Game, rng: () => number, asked: { n: number }, taste?: (seat: number) => House | undefined): Game {
  for (const i of [...g.seats.keys()].filter((i) => i !== g.turn).concat(g.turn)) {
    const m = idea({ ...peek(g, i), taste: taste?.(i) }, rng, asked.n === g.n)
    if (!m) continue
    if (m.type === 'offer') asked.n = g.n
    const next = play(g, i, m, rng)
    if (next === g) throw new Error(`${JSON.stringify(m)} in ${JSON.stringify(g.stage)} should be allowed`)
    return next
  }
  throw new Error(`nobody moves in ${JSON.stringify(g.stage)}`)
}
/** A game after the setup, with the turn at seat 0. */
function settled(seats = 3, seed = 4) {
  const rng = seeded(seed)
  let g = create(seats, 'tal', 12, rng)
  while (g.stage.k === 'setup') g = step(g, rng, { n: -1 })
  return { g, rng }
}
const give = (g: Game, i: number, d: Partial<Goods>): Game => ({ ...g, seats: g.seats.map((s, k) => (k === i ? { ...s, hand: goods(d) } : s)) })
const main = (g: Game): Game => ({ ...g, stage: { k: 'main' } })
const farmsOf = (g: Game, i: number) => Object.keys(g.farms).map(Number).filter((c) => g.farms[c].seat === i)
const page = (p: Partial<Page>): Page => ({ sign: 'sun', extra: null, say: 0, ...p })
/** Seat 0 has one farm at a field with weather, and nobody else is near. */
function alone(house: House | null = null) {
  const { g, rng } = settled(), s = shape(g.land.shape)
  const at = farmsOf(g, 0).find((c) => s.corners[c].hexes.some((h) => g.land.hexes[h].sign))!, hex = s.corners[at].hexes.find((h) => g.land.hexes[h].sign)!
  const { sign, terrain } = g.land.hexes[hex]
  return { g: { ...give(g, 0, {}), farms: { [at]: { seat: 0, house } }, robber: -1 } as Game, rng, at, hex, sign: sign!, good: terrain as 'wood' }
}

describe('the land', () => {
  it.each(VALLEYS.flatMap((v) => [[v, false], [v, true]] as const))('%s is dealt fairly (big: %s)', (valley, big) => {
    for (let seed = 0; seed < 25; seed++) {
      const l = deal(valley, big, seeded(seed)), s = shape(l.shape), fields = l.hexes.filter((h) => h.sign)
      expect(fields.length).toBeGreaterThanOrEqual(big ? 24 : 17)
      l.hexes.forEach((h, i) => {
        expect(h.sign === null).toBe(h.terrain === 'moor' || h.terrain === 'lake')
        for (const n of s.hexes[i].near) if (h.sign) expect(l.hexes[n].sign, `${l.shape}: neighbours with the same weather`).not.toBe(h.sign)
      })
      const often = SIGNS.map((k) => fields.filter((f) => f.sign === k).length)
      expect(Math.max(...often) - Math.min(...often)).toBeLessThanOrEqual(1)
      for (const g of GOODS) expect(fields.filter((f) => f.terrain === g).length).toBeGreaterThanOrEqual(big ? 4 : 3)
      // The rim is one walk around, and no two passes share a corner.
      l.gates.forEach((x) => expect(s.edges[x.edge].hexes).toHaveLength(1))
      const ends = l.gates.flatMap((g) => [s.edges[g.edge].a, s.edges[g.edge].b])
      expect(new Set(ends).size).toBe(ends.length)
      s.coast.forEach((e, i) => {
        const a = s.edges[e], b = s.edges[s.coast[(i + 1) % s.coast.length]]
        expect([b.a, b.b].some((c) => c === a.a || c === a.b)).toBe(true)
      })
    }
  })
  it('wild valleys differ, and every device works out the same one', () => {
    const a = deal('wild', false, seeded(1)).shape, b = deal('wild', false, seeded(2)).shape
    expect(shape(a).corners).not.toEqual(shape(b).corners)
    expect(shape(a).hexes).toHaveLength(19)
  })
  it('a year has every weather twice', () => {
    const y = year(seeded(3))
    expect(y).toHaveLength(MONTHS)
    for (const k of SIGNS) expect(y.filter((p) => p.sign === k)).toHaveLength(2)
    expect(y.filter((p) => p.extra === 'kneissl')).toHaveLength(3)
  })
})

describe('the rules', () => {
  it('start with two farms, two roads and something in the barn', () => {
    const { g } = settled(4)
    for (let i = 0; i < 4; i++) {
      expect(built(g, i)).toMatchObject({ farm: 2, stadl: 0, road: 2 })
      expect(total(g.seats[i].hand)).toBeGreaterThan(1)
    }
    expect(g).toMatchObject({ turn: 0, n: 1, stage: { k: 'page' } })
    expect(g.open).toHaveLength(2)
    expect(new Set(g.honours.map((h) => h.kind)).size).toBe(3)
    for (const c of Object.keys(g.farms).map(Number)) for (const n of shape(g.land.shape).corners[c].next) expect(g.farms[n]).toBeUndefined()
  })
  it('cost what they say, and keep others out of your turn', () => {
    let { g, rng } = settled()
    const at = roadSpots(g, 0)[0]
    g = main(give(g, 0, {}))
    expect(play(g, 0, { type: 'road', at }, rng)).toBe(g)
    g = main(give(g, 0, { wood: 3, salt: 2 }))
    expect(play(g, 1, { type: 'road', at }, rng)).toBe(g)
    const next = play(g, 0, { type: 'road', at }, rng)
    expect(next.seats[0].hand).toEqual(goods({ wood: 2, salt: 1 }))
    expect(next.roads[at]).toBe(0)
  })
  it.each([['stadl', 2], ['wirt', 2], ['kapelle', 3]] as const)('a farm grows into one house only (%s)', (house, worth) => {
    const { g, rng } = settled(), at = farmsOf(g, 0)[0], bare = { ...main(give(g, 0, COST[house])), honours: [] }
    const next = play(bare, 0, { type: 'house', at, house }, rng)
    expect(points(next, 0)).toBe(1 + worth)
    expect(total(next.seats[0].hand)).toBe(0)
    const again = give(next, 0, { wood: 9, barley: 9, hops: 9, cheese: 9, salt: 9 })
    for (const h of HOUSES) expect(play(again, 0, { type: 'house', at, house: h }, rng)).toBe(again)
  })
  it('the page decides who harvests; barns double it, and empty hands get a Brotzeit', () => {
    for (const [house, n] of [[null, 1], ['stadl', 2]] as const) {
      const { g, rng, sign, good } = alone(house)
      const other = SIGNS.find((k) => k !== sign)!
      const next = play({ ...g, open: [page({ sign: other }), page({ sign })] }, 0, { type: 'page', i: 1 }, rng)
      expect(next.seats[0].hand[good]).toBeGreaterThanOrEqual(n)
      expect(next.seats[1].snacks).toBe(g.seats[1].snacks + 1)
      expect(next.seats[0].snacks).toBe(g.seats[0].snacks)
      // The other page stays, a new one comes next to it.
      expect(next.open).toEqual([page({ sign: other }), g.pages[0]])
      expect(next.stage).toEqual({ k: 'main' })
    }
    const s = main({ ...settled().g })
    const full = { ...s, seats: s.seats.map((x) => ({ ...x, hand: none(), snacks: SNACKS })) }
    expect(play(full, 0, { type: 'snack', want: 'salt' }, () => 0).seats[0]).toMatchObject({ snacks: 0, hand: goods({ salt: 1 }) })
  })
  it('a tavern has Brotzeiten on every page', () => {
    const { g, rng, sign } = alone('wirt')
    expect(play({ ...g, open: [page({ sign })] }, 0, { type: 'page', i: 0 }, rng).seats[0].snacks).toBe(g.seats[0].snacks + 1)
    expect(play({ ...g, law: 'taverns', open: [page({ sign })] }, 0, { type: 'page', i: 0 }, rng).seats[0].snacks).toBe(g.seats[0].snacks + 2)
  })
  it('Kneißl blocks a field, except for chapels', () => {
    const a = alone(), b = alone('kapelle')
    expect(total(harvest({ ...a.g, robber: a.hex }, a.sign)[0])).toBe(total(harvest(a.g, a.sign)[0]) - 1)
    expect(harvest({ ...b.g, robber: b.hex }, b.sign)).toEqual(harvest(b.g, b.sign))
    expect(harvest({ ...a.g, robber: a.hex, law: 'america' }, a.sign)).toEqual(harvest(a.g, a.sign))
  })
  it('Kneißl walks two fields, takes from the richest there and gives to the poorest', () => {
    const { g, rng } = settled(), s = shape(g.land.shape)
    const c = farmsOf(g, 1)[0], hex = s.corners[c].hexes.find((h) => g.land.hexes[h].terrain !== 'lake')!, from = s.hexes[hex].near[0]
    const farms = { [c]: { seat: 1, house: null }, [farmsOf(g, 1)[1]]: { seat: 1, house: null }, [farmsOf(g, 0)[0]]: { seat: 0, house: null }, [farmsOf(g, 0)[1]]: { seat: 0, house: null }, [farmsOf(g, 2)[0]]: { seat: 2, house: null } } as Game['farms']
    const start: Game = { ...give(give(give(g, 0, {}), 1, { salt: 3 }), 2, {}), honours: [], farms, robber: from, open: [page({ extra: 'kneissl', sign: 'sun' })] }
    let next = play(start, 0, { type: 'page', i: 0 }, rng)
    expect(next.stage).toEqual({ k: 'kneissl', far: false })
    for (const h of kneisslSpots(next)) expect(h === from || s.hexes[from].near.includes(h) || s.hexes[from].near.some((n) => s.hexes[n].near.includes(h))).toBe(true)
    next = { ...next, seats: next.seats.map((x, i) => ({ ...x, hand: i === 1 ? goods({ salt: 3 }) : none() })) }
    expect(poorest(next, () => 0)).toBe(2)
    const there = [...new Set(s.hexes[hex].corners.flatMap((k) => farms[k]?.seat ?? []))]
    expect(there).toContain(1)
    next = play(next, 0, { type: 'kneissl', at: hex }, rng)
    expect(next.seats.map((x) => x.hand.salt)).toEqual([0, 2, 1])
    expect(next.tally[1].robbed).toBe(1)
    expect(next.stage).toEqual({ k: 'main' })
  })
  it('after the last page the barns are too small, and the council makes a law', () => {
    let { g, rng } = settled()
    g = main({ ...give(give(g, 0, { wood: 2 }), 1, { salt: 9 }), open: [], pages: [], seats: give(give(give(g, 0, { wood: 2 }), 1, { salt: 9 }), 2, {}).seats.map((s) => ({ ...s, snacks: 2 })) })
    g = play(g, 0, { type: 'end' }, rng)
    expect(g.stage).toEqual({ k: 'spoil', left: [{ seat: 1, n: 9 - barn(g, 1) }] })
    expect(waitingFor(g)).toEqual([1])
    expect(play(g, 1, { type: 'spoil', goods: goods({ salt: 1 }) }, rng)).toBe(g)
    g = play(g, 1, { type: 'spoil', goods: goods({ salt: 3 }) }, rng)
    if (g.stage.k !== 'council') throw new Error('no council')
    const [a, b] = g.stage.laws
    expect(waitingFor(g)).toEqual([0, 1, 2])
    g = play(g, 0, { type: 'vote', law: 0, treats: 0 }, rng)
    expect(play(g, 0, { type: 'vote', law: 1, treats: 0 }, rng)).toBe(g)
    expect(play(g, 1, { type: 'vote', law: 1, treats: 3 }, rng)).toBe(g)
    g = play(g, 1, { type: 'vote', law: 1, treats: 2 }, rng)
    g = play(g, 2, { type: 'vote', law: 0, treats: 0 }, rng)
    expect([a, b][1]).toBe(g.law)
    expect(g).toMatchObject({ stage: { k: 'page' }, turn: 1, years: 1 })
    expect(g.seats.map((s) => s.snacks)).toEqual([2, 0, 2])
    expect(g.tally[1].treats).toBe(2)
    expect(g.open.length + g.pages.length).toBe(MONTHS)
  })
  it('every law does something', () => {
    const { g } = settled()
    const works: Record<Law, (law: Law) => boolean> = {
      alm: (law) => SIGNS.some((k) => JSON.stringify(harvest({ ...g, law }, k)) !== JSON.stringify(harvest(g, k))),
      brew: (law) => SIGNS.some((k) => JSON.stringify(harvest({ ...g, law }, k)) !== JSON.stringify(harvest(g, k))),
      forest: (law) => SIGNS.some((k) => JSON.stringify(harvest({ ...g, law }, k)) !== JSON.stringify(harvest(g, k))),
      roads: (law) => total(goods(price({ law }, 'road'))) === 1,
      farms: (law) => total(goods(price({ law }, 'farm'))) === 4,
      favours: (law) => total(goods(price({ law }, 'favour'))) === 2,
      chapels: (law) => total(goods(price({ law }, 'kapelle'))) === 6,
      market: (law) => rate({ ...g, law, land: { ...g.land, gates: [] } }, 0, 'wood') === 2,
      sunday: (law) => rate({ ...g, law, land: { ...g.land, gates: [] } }, 0, 'wood') === 0,
      america: (law) => { const x = alone(); return harvest({ ...x.g, robber: x.hex, law }, x.sign)[0][x.good] > 0 },
      snacks: (law) => play(main({ ...g, law, seats: g.seats.map((s) => ({ ...s, snacks: 2 })) }), 0, { type: 'snack', want: 'salt' }, () => 0).seats[0].snacks === 0,
      barns: (law) => barn({ ...g, law }, 0) > barn(g, 0),
      poor: (law) => { const x = { ...g, open: [page({})] }, sum = (y: Game) => play(y, 0, { type: 'page', i: 0 }, () => 0).seats.reduce((n, s) => n + s.snacks, 0); return sum({ ...x, law }) === sum(x) + 1 },
      taverns: (law) => { const x = alone('wirt'), of = (y: Game) => play({ ...y, open: [page({})] }, 0, { type: 'page', i: 0 }, () => 0).seats[0].snacks; return of({ ...x.g, law }) === of(x.g) + 1 },
    }
    for (const law of LAWS) expect(works[law](law), law).toBe(true)
  })
  it('honours go to whoever has most, and stay in a tie', () => {
    const { g, rng } = settled()
    let x: Game = main({ ...g, honours: [{ kind: 'maibaum', seat: null }], tally: g.tally.map((t, i) => ({ ...t, favours: i ? 2 : HONOURS.maibaum - 1 })), seats: g.seats.map((s) => ({ ...s, favours: [{ kind: 'kirta', turn: 0 }, { kind: 'kirta', turn: 0 }] })) })
    x = play(x, 0, { type: 'favour', favour: 'kirta' }, rng)
    expect(x.honours[0].seat).toBe(0)
    expect(points(x, 0)).toBe(4)
    x = play({ ...x, turn: 1, played: false }, 1, { type: 'favour', favour: 'kirta' }, rng)
    expect(x.honours[0].seat).toBe(0)
    x = play({ ...x, n: x.n + 1, played: false }, 1, { type: 'favour', favour: 'kirta' }, rng)
    expect(x.honours[0].seat).toBe(1)
    for (const h of HONOUR_KINDS) expect(merit(g, 0, h), h).toBeGreaterThanOrEqual(0)
  })
  it('measures roads without counting a piece twice or walking through strangers', () => {
    const { g } = settled(), s = shape(g.land.shape)
    const ring = s.hexes[9].corners.map((c, i, l) => s.corners[c].edges.find((e) => [s.edges[e].a, s.edges[e].b].includes(l[(i + 1) % 6]))!)
    const around = { ...g, farms: {}, roads: Object.fromEntries(ring.map((e) => [e, 0])) }
    expect(roadLength(around, 0)).toBe(6)
    expect(roadLength({ ...around, farms: { [s.hexes[9].corners[0]]: { seat: 1, house: null } } }, 0)).toBe(6)
    const cut = { ...around, farms: { [s.hexes[9].corners[0]]: { seat: 1, house: null }, [s.hexes[9].corners[3]]: { seat: 1, house: null } } }
    expect(roadLength(cut, 0)).toBe(3)
  })
  it('trades only with whoever has the turn, and only what is there', () => {
    let { g, rng } = settled()
    g = main(give(give(give(g, 0, { wood: 2 }), 1, { salt: 1 }), 2, { salt: 1 }))
    const offer = { type: 'offer', give: goods({ wood: 1 }), want: goods({ salt: 1 }) } as const
    g = play(g, 0, offer, rng)
    const { id } = g.offers[0]
    expect(play(g, 0, { type: 'deal', id, seat: 1 }, rng)).toBe(g)
    g = play(g, 1, { type: 'answer', id, yes: true }, rng)
    const done = play(g, 0, { type: 'deal', id, seat: 1 }, rng)
    expect(done.seats.map((s) => s.hand)).toEqual([goods({ wood: 1, salt: 1 }), goods({ wood: 1 }), goods({ salt: 1 })])
    expect(done.offers).toEqual([])
    // The other way round it is a deal as soon as the player on turn agrees; third parties can't.
    let h = play(g, 2, { type: 'offer', give: goods({ salt: 1 }), want: goods({ wood: 2 }) }, rng)
    const theirs = h.offers.find((o) => o.from === 2)!
    expect(play(h, 1, { type: 'answer', id: theirs.id, yes: true }, rng)).toBe(h)
    h = play(h, 0, { type: 'answer', id: theirs.id, yes: true }, rng)
    expect(h.seats[2].hand).toEqual(goods({ wood: 2 }))
    // Presents and the same thing both ways are no trade.
    expect(play(g, 1, { type: 'offer', give: goods({ salt: 1 }), want: none() }, rng)).toBe(g)
    expect(play(g, 1, { type: 'offer', give: goods({ salt: 1 }), want: goods({ salt: 1 }) }, rng)).toBe(g)
  })
  it('one favour a turn, and never the one just called in', () => {
    let { g, rng } = settled()
    g = main({ ...give(g, 0, { ...COST.favour }), deck: ['trader', 'frog'] })
    g = play(g, 0, { type: 'buy' }, rng)
    const trader: Move = { type: 'favour', favour: 'trader' }
    expect(play(g, 0, trader, rng)).toBe(g)
    g = { ...give(g, 0, { wood: 5 }), n: g.n + 3, seats: give(g, 0, { wood: 5 }).seats.map((s, i) => (i ? s : { ...s, favours: [...s.favours, { kind: 'kirta', turn: 0 }] })) }
    let after = play(g, 0, trader, rng)
    expect(play(after, 0, { type: 'favour', favour: 'kirta' }, rng)).toBe(after)
    for (let i = 0; i < 3; i++) after = play(after, 0, { type: 'bank', give: 'wood', want: 'salt' }, rng)
    expect(after.seats[0].hand).toEqual(goods({ wood: 2, salt: 3 }))
    expect(play(after, 0, { type: 'bank', give: 'wood', want: 'salt' }, rng)).toBe(after)
  })
  it('favours do what they say', () => {
    const { g, rng } = settled(), at = roadSpots(g, 0)[0]
    const holding = (favour: Extract<Move, { type: 'favour' }>['favour'], hand: Partial<Goods> = {}) => {
      const x = main({ ...give(g, 0, hand), honours: [] })
      return { ...x, seats: x.seats.map((s, i) => (i ? s : { ...s, favours: [{ kind: favour, turn: 0 }] })) }
    }
    const helped = play(holding('help'), 0, { type: 'favour', favour: 'help' }, rng), road = play(helped, 0, { type: 'road', at }, rng)
    expect(road.roads[at]).toBe(0)
    expect(road.help).toBe(0)
    expect(play(road, 0, { type: 'road', at: roadSpots(road, 0)[0] }, rng)).toBe(road)
    const path = play(holding('path'), 0, { type: 'favour', favour: 'path' }, rng)
    expect(play(path, 0, { type: 'road', at }, rng)).toMatchObject({ stage: { k: 'main' }, roads: { [at]: 0 } })
    const sign = SIGNS.find((k) => total(harvest(g, k)[0]))!, frog = play(holding('frog'), 0, { type: 'favour', favour: 'frog', sign }, rng)
    expect(frog.seats[0].hand).toEqual(harvest(g, sign)[0])
    expect(frog.seats[1]).toEqual(g.seats[1])
    const far = play(holding('kneissl'), 0, { type: 'favour', favour: 'kneissl' }, rng)
    expect(far.stage).toEqual({ k: 'kneissl', far: true })
    const all = play(holding('collect'), 0, { type: 'favour', favour: 'collect' }, rng)
    expect(total(all.seats[0].hand)).toBe(2)
  })
  it('gives better rates at the passes', () => {
    const { g } = settled(), s = shape(g.land.shape), gate = g.land.gates.find((x) => x.good === 'hops')!
    const at = { ...g, farms: { [s.edges[gate.edge].a]: { seat: 0, house: null } } }
    expect([rate(at, 0, 'hops'), rate({ ...g, farms: {} }, 0, 'hops')]).toEqual([2, 3])
  })
})

describe('the neighbours', () => {
  const GAMES = Number(process.env.GAMES ?? 32), TARGET = Number(process.env.TARGET ?? 15)
  it.each([2, 3, 4, 6])('finish games for %i, and there is more than one way to win', (seats) => {
    const turns: number[] = [], wins = Array(seats).fill(0), houses = { stadl: 0, wirt: 0, kapelle: 0 }, won = { stadl: 0, wirt: 0, kapelle: 0 }, years: number[] = []
    const seen = { honours: 0, deals: 0, spoil: 0, favours: 0 }, laws = new Set<Law>(), gap: number[] = []
    for (let seed = 1; seed <= GAMES; seed++) {
      const rng = seeded(seed * 77 + seats), asked = { n: -1 }
      let g = create(seats, VALLEYS[seed % 4], TARGET, rng)
      for (let i = 0; g.stage.k !== 'over'; i++) {
        if (i > 6000) throw new Error('a game must end')
        const before = g
        g = step(g, rng, asked)
        const last = g.news.at(-1)
        if (last !== before.news.at(-1) && last?.k === 'spoil') seen.spoil++
        if (last !== before.news.at(-1) && last?.k === 'deal') {
          seen.deals++
          expect(g.seats.reduce((n, s) => add(n, s.hand), none())).toEqual(before.seats.reduce((n, s) => add(n, s.hand), none()))
        }
        for (const s of g.seats) if (GOODS.some((k) => s.hand[k] < 0) || s.snacks < 0) throw new Error('less than nothing')
        if (g.law) laws.add(g.law)
      }
      const w = g.stage.winner
      turns.push(g.n / seats)
      years.push(g.years)
      wins[w]++
      seen.honours += g.honours.filter((h) => h.seat !== null).length
      seen.favours += g.tally.reduce((n, t) => n + t.favours, 0)
      for (const h of HOUSES) for (let i = 0; i < seats; i++) (houses[h] += built(g, i)[h]), i === w && (won[h] += built(g, i)[h])
      const p = g.seats.map((_, i) => points(g, i)).sort((a, b) => b - a)
      gap.push(p[0] - p[1])
      expect(p[0]).toBeGreaterThanOrEqual(TARGET)
    }
    const mid = (l: number[]) => [...l].sort((a, b) => a - b)[l.length >> 1]
    if (process.env.SHOW) console.log(`${seats} seats: rounds ${mid(turns).toFixed(1)} (max ${Math.max(...turns).toFixed(0)}), years ${mid(years)}, wins ${wins}, houses`, houses, 'of winners', won, 'per game', Object.fromEntries(Object.entries(seen).map(([k, n]) => [k, +(n / GAMES).toFixed(1)])), `laws ${laws.size}/${LAWS.length}, ahead by ${mid(gap)}`)
    // Every house gets built, every winter matters, and nobody waits all evening.
    for (const h of HOUSES) expect(houses[h] / GAMES, h).toBeGreaterThan(0.6)
    expect(seen.honours / GAMES).toBeGreaterThan(1)
    expect(mid(years)).toBeGreaterThanOrEqual(2)
    expect(laws.size).toBeGreaterThan(8)
    expect(mid(turns)).toBeGreaterThan(seats > 4 ? 5 : 8)
    expect(mid(turns)).toBeLessThan(22)
  })
  it('no house is the only right one', () => {
    const n = Number(process.env.GAMES ?? 90), wins = { stadl: 0, wirt: 0, kapelle: 0 }
    for (let seed = 1; seed <= n; seed++) {
      const rng = seeded(seed * 991), asked = { n: -1 }, taste = (i: number) => HOUSES[(i + seed) % 3]
      let g = create(3, VALLEYS[seed % 4], 12, rng)
      while (g.stage.k !== 'over') g = step(g, rng, asked, taste)
      wins[taste(g.stage.winner)]++
    }
    if (process.env.SHOW) console.log('fond of', wins, 'in', n)
    for (const h of HOUSES) expect(wins[h] / n, h).toBeGreaterThan(0.2)
  })
})

describe('the table', () => {
  const env = (now: number, rng = seeded(now)) => ({ now, rng })
  const act = (s: GmState, by: string, i: object, now = 0) => room.reduce(s, { type: 'intent', by, intent: i as PartyIntent }, env(now))
  const start = (n: number, settings: object = {}) => {
    let s = room.createRoom('ABCD', 'p0', 'P0')
    for (let i = 1; i < n; i++) s = act(s, `p${i}`, { type: 'join', name: `P${i}` })
    return act(act(s, 'p0', { type: 'settings', settings }), 'p0', { type: 'start' })
  }
  const tick = (s: GmState, now: number) => room.reduce(s, { type: 'tick' }, env(now))

  it('shows nobody the hands and cards of the others', () => {
    let s = start(2, { bots: 0 })
    const r = s.round!, i = r.chairs.findIndex((c) => c.id === 'p1')
    s = { ...s, round: { ...r, game: { ...r.game, laws: ['poor'], stage: { k: 'council', laws: ['alm', 'brew'], votes: [i ? null : { law: 1, treats: 2 }, i ? { law: 1, treats: 2 } : null] }, seats: r.game.seats.map((x, k) => (k === i ? { ...x, hand: goods({ salt: 3 }), favours: [{ kind: 'collect', turn: 0 }] } : x)) } } }
    s = act(s, 'zz', { type: 'join', name: 'Late' })
    const mine = room.viewFor(s, 'p1').table!, theirs = room.viewFor(s, 'p0').table!, late = room.viewFor(s, 'zz').table!
    expect(mine.hand!.salt).toBe(3)
    expect(mine.stage).toMatchObject({ votes: expect.arrayContaining([{ law: 1, treats: 2 }]) })
    expect(theirs.seats[i]).toMatchObject({ size: 3, favours: 1, points: 0 })
    for (const t of [theirs, late]) {
      expect(t.stage).toMatchObject({ votes: expect.arrayContaining([{ law: 0, treats: 0 }, null]) })
      expect(JSON.stringify(t)).not.toContain('collect')
      expect(t).not.toHaveProperty('pages')
      expect(t).not.toHaveProperty('laws')
    }
    expect(late.hand).toBeNull()
    expect(JSON.stringify(late)).not.toContain('"seats":[{"hand"')
  })
  it('alone there is company, and six get the big land', () => {
    expect(start(1, { bots: 0 }).round!.chairs).toHaveLength(2)
    expect(start(6, { bots: 3 }).round!).toMatchObject({ chairs: { length: 6 } })
    expect(start(6).round!.game.land.shape).toContain('-b')
    expect(start(2, { valley: 'see', bots: 1 }).round!.game.land.shape).toBe('see-s')
  })
  it('waits for people, but not for those who left, are skipped or run out of time', () => {
    const until = (s: GmState, from: number, to: number) => {
      for (let t = from; t < to; t += 500) s = tick(s, t)
      return s
    }
    const idle = start(2, { bots: 0 })
    expect(until(idle, 0, 60_000).round!.game).toEqual(idle.round!.game)
    expect(until(act(idle, 'p0', { type: 'skip' }), 0, 9000).round!.game).not.toEqual(idle.round!.game)
    const timed = start(2, { bots: 0, clock: 90 })
    expect(until(timed, 0, 80_000).round!.key).toBe('s0')
    expect(until(timed, 0, 100_000).round!.key).not.toBe('s0')
    const first = idle.round!.chairs[0].id!
    const gone = room.reduce(idle, { type: 'connection', playerId: first, connected: false }, env(1000))
    expect(until(gone, 1000, 8000).round!.key).toBe('s0')
    expect(until(gone, 1000, 15_000).round!.key).not.toBe('s0')
  })
  it('gives a farm to the computer when its owner is thrown out', () => {
    const s = act(start(3, { bots: 0 }), 'p0', { type: 'kick', target: 'p2' })
    expect(s.round!.chairs.filter((c) => c.id === null).map((c) => c.name)).toEqual(['P2'])
  })
})
