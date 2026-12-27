import { describe, expect, it, vi } from 'vitest'
import type { PartyIntent } from '../party/party'
import { add, chance, deal, GOODS, type Goods, none, shape, total } from './board'
import { idea } from './bot'
import { game as room, type GmState, peek } from './game'
import { built, COST, create, type Game, HAND_LIMIT, type Move, play, points, rate, roadLength, roadSpots, SNACKS, waitingFor } from './rules'

vi.setConfig({ testTimeout: 60_000 })

const seeded = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const goods = (g: Partial<Goods>): Goods => ({ ...none(), ...g })
/** One step by the computer, whoever has to do something. */
function step(g: Game, rng: () => number, asked: { n: number }): Game {
  for (const i of [...g.seats.keys()].filter((i) => i !== g.turn).concat(g.turn)) {
    const m = idea(peek(g, i), rng, asked.n === g.n)
    if (!m) continue
    if (m.type === 'offer') asked.n = g.n
    const next = play(g, i, m, rng)
    expect(next, `${JSON.stringify(m)} in ${JSON.stringify(g.stage)} should be allowed`).not.toBe(g)
    return next
  }
  throw new Error(`nobody moves in ${JSON.stringify(g.stage)}`)
}
/** A game after the setup, with the turn at seat 0. */
function settled(seats = 3, seed = 4) {
  const rng = seeded(seed)
  let g = create(seats, seats > 4 ? 'big' : 'small', 10, rng)
  while (g.stage.k === 'setup') g = step(g, rng, { n: -1 })
  return { g, rng }
}
const give = (g: Game, i: number, d: Partial<Goods>): Game => ({ ...g, seats: g.seats.map((s, k) => (k === i ? { ...s, hand: goods(d) } : s)) })
const main = (g: Game): Game => ({ ...g, stage: { k: 'main' } })

describe('the land', () => {
  it('has the right number of places', () => {
    expect([shape('small').hexes.length, shape('small').corners.length, shape('small').edges.length, shape('small').coast.length]).toEqual([19, 54, 72, 30])
    expect([shape('big').hexes.length, shape('big').corners.length]).toEqual([30, 80])
  })
  it.each(['small', 'big'] as const)('is dealt fairly (%s)', (size) => {
    for (let seed = 0; seed < 30; seed++) {
      const l = deal(size, seeded(seed)), s = shape(size)
      l.hexes.forEach((h, i) => {
        expect(h.n === 0).toBe(h.terrain === 'moor')
        if (chance(h.n) === 5) for (const c of s.hexes[i].corners) for (const o of s.corners[c].hexes) if (o !== i) expect(chance(l.hexes[o].n)).toBeLessThan(5)
      })
      // No two gates share a corner.
      const ends = l.gates.flatMap((g) => [s.edges[g.edge].a, s.edges[g.edge].b])
      expect(new Set(ends).size).toBe(ends.length)
      for (const g of GOODS) expect(l.gates.filter((x) => x.good === g)).toHaveLength(1)
    }
  })
})

describe('the rules', () => {
  it('start with two farms and two roads each, last one first in the second round', () => {
    const { g } = settled(4)
    for (let i = 0; i < 4; i++) {
      expect(built(g, i)).toEqual({ farm: 2, market: 0, road: 2 })
      expect(total(g.seats[i].hand)).toBeGreaterThan(0)
    }
    expect(g).toMatchObject({ turn: 0, n: 1, stage: { k: 'roll' } })
    for (const c of Object.keys(g.farms).map(Number)) for (const n of shape('small').corners[c].next) expect(g.farms[n]).toBeUndefined()
  })
  it('cost what they say, and keep others out of your turn', () => {
    let { g, rng } = settled()
    const at = roadSpots(g, 0)[0]
    expect(play(main(give(g, 0, {})), 0, { type: 'road', at }, rng)).toEqual(main(give(g, 0, {})))
    g = main(give(g, 0, { wood: 3, cheese: 2 }))
    expect(play(g, 1, { type: 'road', at }, rng)).toBe(g)
    const next = play(g, 0, { type: 'road', at }, rng)
    expect(next.seats[0].hand).toEqual(goods({ wood: 2, cheese: 1 }))
    expect(next.roads[at]).toBe(0)
    const c = Number(Object.keys(g.farms).find((c) => g.farms[Number(c)].seat === 0))
    const m = play(main(give(g, 0, COST.market)), 0, { type: 'market', at: c }, rng)
    expect(points(m, 0)).toBe(3)
    expect(total(m.seats[0].hand)).toBe(0)
  })
  it('a throw pays farms once and markets twice, and a Brotzeit to whoever gets nothing', () => {
    const { g } = settled()
    const c = Number(Object.keys(g.farms).find((c) => g.farms[Number(c)].seat === 0 && shape('small').corners[Number(c)].hexes.some((h) => g.land.hexes[h].n)))
    const h = shape('small').corners[c].hexes.find((h) => g.land.hexes[h].n)!, { n, terrain } = g.land.hexes[h]
    // Two dice that make n.
    const a = Math.max(1, n - 6), dice = [a, n - a]
    let k = 0
    const next = play({ ...give(g, 0, {}), farms: { [c]: { seat: 0, market: true } } }, 0, { type: 'roll' }, () => (dice[k++] - 0.5) / 6)
    expect(next.dice).toEqual(dice)
    expect(next.seats[0].hand[terrain as 'wood']).toBeGreaterThanOrEqual(2)
    expect(next.seats[1].snacks).toBe(1)
    expect(next.seats[0].snacks).toBe(0)
    const s = main({ ...give(g, 0, {}), seats: g.seats.map((s) => ({ ...s, hand: none(), snacks: SNACKS })) })
    expect(play(s, 0, { type: 'snack', want: 'salt' }, () => 0).seats[0]).toMatchObject({ snacks: 0, hand: goods({ salt: 1 }) })
  })
  it('on a seven the rich give up half, then Kneißl moves and steals', () => {
    let { g, rng } = settled()
    g = give(give(g, 0, { wood: 2 }), 1, { wood: 5, salt: HAND_LIMIT - 4 })
    let k = 0
    g = play(g, 0, { type: 'roll' }, () => [0.5, 0.4][k++])
    expect(g.stage).toEqual({ k: 'drop', left: [{ seat: 1, n: 4 }] })
    expect(waitingFor(g)).toEqual([1])
    expect(play(g, 1, { type: 'drop', goods: goods({ wood: 3 }) }, rng)).toBe(g)
    expect(play(g, 1, { type: 'drop', goods: goods({ hops: 4 }) }, rng)).toBe(g)
    g = play(g, 1, { type: 'drop', goods: goods({ wood: 4 }) }, rng)
    expect(g.stage).toEqual({ k: 'robber', back: 'main' })
    expect(play(g, 0, { type: 'robber', at: g.robber }, rng)).toBe(g)
    const s = shape('small')
    const at = s.hexes.findIndex((h, i) => i !== g.robber && h.corners.some((c) => g.farms[c]?.seat === 1) && h.corners.every((c) => !g.farms[c] || g.farms[c].seat === 1))
    g = play(g, 0, { type: 'robber', at }, rng)
    expect(g.stage).toEqual({ k: 'main' })
    expect(total(g.seats[0].hand)).toBe(3)
    expect(total(g.seats[1].hand)).toBe(3)
  })
  it('measures roads without counting a piece twice or walking through strangers', () => {
    const { g } = settled(), s = shape('small')
    const ring = s.hexes[9].corners.map((c, i, l) => s.corners[c].edges.find((e) => [s.edges[e].a, s.edges[e].b].includes(l[(i + 1) % 6]))!)
    const around = { ...g, farms: {}, roads: Object.fromEntries(ring.map((e) => [e, 0])) }
    expect(roadLength(around, 0)).toBe(6)
    expect(roadLength({ ...around, farms: { [s.hexes[9].corners[0]]: { seat: 1, market: false } } }, 0)).toBe(6)
    const cut = { ...around, farms: { [s.hexes[9].corners[0]]: { seat: 1, market: false }, [s.hexes[9].corners[3]]: { seat: 1, market: false } } }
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
  it('plays a card a turn, and never the one just bought', () => {
    let { g, rng } = settled()
    g = main({ ...give(g, 0, { ...COST.card }), deck: ['harvest', 'tithe'] })
    g = play(g, 0, { type: 'buy' }, rng)
    const harvest: Move = { type: 'play', card: 'harvest', a: 'salt', b: 'salt' }
    expect(play(g, 0, harvest, rng)).toBe(g)
    g = { ...g, n: g.n + 3, seats: g.seats.map((s, i) => (i ? { ...s, hand: goods({ hops: 2 }) } : { ...s, cards: [...s.cards, { kind: 'tithe', turn: 0 }] })) }
    const after = play(g, 0, harvest, rng)
    expect(after.seats[0].hand.salt).toBe(2)
    expect(play(after, 0, { type: 'play', card: 'tithe', a: 'hops' }, rng)).toBe(after)
    expect(play(g, 0, { type: 'play', card: 'tithe', a: 'hops' }, rng).seats.map((s) => s.hand.hops)).toEqual([4, 0, 0])
  })
  it('gives better rates at the gates', () => {
    const { g } = settled(), s = shape('small'), gate = g.land.gates.find((x) => x.good === 'hops')!
    const at = { ...g, farms: { [s.edges[gate.edge].a]: { seat: 0, market: false } } }
    expect([rate(at, 0, 'hops'), rate(at, 0, 'wood'), rate({ ...g, farms: {} }, 0, 'hops')]).toEqual([2, 4, 4])
  })
})

describe('the neighbours', () => {
  it.each([[2, 'small'], [3, 'small'], [4, 'small'], [6, 'big']] as const)('finish games for %i, and every good counts', (seats, size) => {
    const turns: number[] = [], seen = { cards: 0, maibaum: 0, longest: 0 }, wins = Array(seats).fill(0)
    for (let seed = 1; seed <= 30; seed++) {
      const rng = seeded(seed * 77 + seats), asked = { n: -1 }
      let g = create(seats, size, 10, rng)
      for (let i = 0; g.stage.k !== 'over'; i++) {
        expect(i, 'a game must end').toBeLessThan(6000)
        const before = g
        g = step(g, rng, asked)
        for (const s of g.seats) for (const k of GOODS) expect(s.hand[k]).toBeGreaterThanOrEqual(0)
        if (g.stage.k === 'main' && before.stage.k === 'main' && g.news.at(-1)?.k === 'deal' && g.news.at(-1) !== before.news.at(-1))
          expect(g.seats.reduce((n, s) => add(n, s.hand), none())).toEqual(before.seats.reduce((n, s) => add(n, s.hand), none()))
      }
      turns.push(g.n)
      seen.cards += (size === 'big' ? 34 : 25) - g.deck.length
      if (g.maibaum !== null) seen.maibaum++
      if (g.longest !== null) seen.longest++
      wins[g.stage.winner]++
      expect(points(g, g.stage.winner)).toBeGreaterThanOrEqual(10)
    }
    turns.sort((a, b) => a - b)
    const typical = turns[15] / seats
    if (process.env.SHOW) console.log(seats, 'rounds', typical, 'longest', turns[29] / seats, 'wins', wins, 'in 30 games', seen)
    // Every way to points gets used.
    expect(Math.min(seen.cards / 30, seen.maibaum, seen.longest)).toBeGreaterThan(2)
    expect(typical).toBeGreaterThan(8)
    expect(typical).toBeLessThan(35)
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
    s = { ...s, round: { ...r, game: { ...r.game, news: [{ id: 1, k: 'steal', seat: i, to: 1 - i, good: 'salt' }], seats: r.game.seats.map((x, k) => (k === i ? { ...x, hand: goods({ salt: 3 }), cards: [{ kind: 'chapel', turn: 0 }] } : x)) } } }
    s = act(s, 'zz', { type: 'join', name: 'Late' })
    const mine = room.viewFor(s, 'p1').table!, theirs = room.viewFor(s, 'p0').table!, late = room.viewFor(s, 'zz').table!
    expect(mine.hand!.salt).toBe(3)
    expect(mine.mine).toBe(1)
    expect(theirs.seats[i]).toMatchObject({ size: 3, cards: 1, points: 0 })
    expect(JSON.stringify(theirs)).not.toContain('chapel')
    expect(late.hand).toBeNull()
    expect(late.news[0]).not.toHaveProperty('good')
    expect(JSON.stringify(late)).not.toContain('"seats":[{"hand"')
  })
  it('alone there is company, and six get the big land', () => {
    expect(start(1, { bots: 0 }).round!.chairs).toHaveLength(2)
    expect(start(6, { bots: 3 }).round!).toMatchObject({ game: { land: { size: 'big' } }, chairs: { length: 6 } })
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
