import { describe, expect, it, vi } from 'vitest'
import type { PartyIntent } from '../party/party'
import { chances, plan, rivals, type Style, STYLES, survey, TEMPERS } from './bot'
import { type BkIntent, type BkState, type BkView, game as room } from './game'
import { EDGES, NEXT, reach, TOWNS } from './land'
import { AID, check, COST, create, fares, FEAST, PRIZE, prizes, type Game, LATE, lineWorth, net, nothing, OPENING, over, type Plan, planPrice, price, ranking, resolve, START, type Strip, tidy, TRAIN, way, worth } from './rules'

vi.setConfig({ testTimeout: 60_000 })

const seeded = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const town = (name: string) => TOWNS.findIndex((t) => t.name === name)
const at = (name: string) => TOWNS[town(name)].at
/** The cheapest track between two towns, as strips. */
const line = (g: Game, a: string, b: string, t: 0 | 1 = 0): Strip[] => survey(g, 0, [], [at(a)], at(b)).map((s) => ({ ...s, t }))
const plain = (seats = 2): Game => {
  const g = create(seats, 8, seeded(1))
  return { ...g, ahead: { k: 'quiet' }, seats: g.seats.map((s) => ({ ...s, money: 200 })) }
}
const lay = (track: Strip[], more: Partial<Plan> = {}): Plan => ({ ...nothing(), track, ...more })
const order = (from: string, to: string, pay = 20) => ({ id: 99, good: 'beer' as const, from: town(from), to: town(to), pay, age: 0 })

describe('the country', () => {
  it('has every town on ground one can build on, and all of them within reach', () => {
    const { far } = reach([at('Munich')], () => 1)
    for (const t of TOWNS) {
      expect(NEXT[t.at].length, t.name).toBeGreaterThan(2)
      expect(far[t.at], t.name).toBeLessThan(12)
    }
    expect(new Set(TOWNS.map((t) => t.at)).size).toBe(TOWNS.length)
  })
  it('has every kind of ground, and bridges where a river has to be crossed', () => {
    for (const lie of ['flat', 'hills', 'mountain'] as const) expect(EDGES.filter((e) => e.lie === lie).length, lie).toBeGreaterThan(30)
    const g = plain()
    expect(line(g, 'Munich', 'Rosenheim').some((s) => EDGES[s.e].bridge)).toBe(true)
    expect(line(g, 'Kufstein', 'Zell').every((s) => EDGES[s.e].lie === 'mountain')).toBe(true)
  })
})

describe('a plan', () => {
  it('starts in a town, stays joined, and is not dearer than the till', () => {
    const g = create(2, 8, seeded(1)), way = line(g, 'Munich', 'Rosenheim')
    expect(check(g, 0, lay(way))).toBeNull()
    expect(check(g, 0, lay([...way].reverse()))).toBeNull()
    expect(check(g, 0, lay([...way, way[0]]))).toBe('twice')
    expect(check(g, 0, lay([...way, ...line(g, 'Passau', 'Zwiesel')]))).toBe('apart')
    const nowhere = EDGES.findIndex((e) => !TOWNS.some((t) => t.at === e.a || t.at === e.b))
    expect(check(g, 0, lay([{ e: nowhere, t: 0 }]))).toBe('start')
    expect(check(g, 0, lay(line(g, 'Nuremberg', 'Innsbruck')))).toBe('money')
    expect(check(g, 0, lay([{ e: way[0].e, t: 1 }]))).toBe('ground')
  })
  it('sends no more trains than there are, each to another order', () => {
    const g = create(2, 8, seeded(1)), [a, b] = g.orders.map((o) => ({ order: o.id, fast: 1 as const }))
    expect(check(g, 0, lay([], { runs: [a] }))).toBeNull()
    expect(check(g, 0, lay([], { runs: [a, b] }))).toBe('trains')
    expect(check(g, 0, lay([], { runs: [a, b], buy: true }))).toBeNull()
    expect(check(g, 0, lay([], { runs: [a, a], buy: true }))).toBe('order')
    expect(check(g, 0, lay([], { runs: [{ order: 12345, fast: 1 }] }))).toBe('order')
  })
  it('from the wire is taken apart before it is believed', () => {
    for (const bad of [null, 1, {}, { track: 1, runs: [] }, { track: [null], runs: [] }, { track: [{ e: 0.5 }], runs: [] }, { track: [{ e: 9999 }], runs: [] }, { track: [], runs: [{ order: '1' }] }]) expect(tidy(bad)).toBeNull()
    expect(tidy({ track: [{ e: 3, t: 7, evil: 1 }], runs: [], buy: 'yes' })).toEqual({ track: [{ e: 3, t: 0 }], runs: [], buy: false, feast: 0 })
    expect(tidy({ track: [], runs: [], feast: -1 })).toBeNull()
    expect(tidy({ track: [], runs: [], feast: 2.5 })).toBeNull()
  })
})

describe('a year', () => {
  const quiet = () => 0.5
  it('two who want the same section share price and line', () => {
    const g = plain(3), track = line(g, 'Munich', 'Landshut')
    const next = resolve(g, [lay(track), lay(track), null], quiet)
    for (const s of track) expect(next.lines[s.e].o).toEqual([0, 1])
    const each = track.reduce((n, s) => n + Math.ceil(price(s.e, 0, g.news) / 2), 0)
    expect(next.last!.sheets[0].track).toBe(each)
    expect(next.last!.sheets[1].track).toBe(each)
    expect(next.last!.sheets[2].track).toBe(0)
  })
  it('if one of them digs, it is a tunnel, and the other pays no more than planned', () => {
    const g = plain(), steep = EDGES.findIndex((e) => e.lie === 'mountain' && TOWNS.some((t) => t.at === e.a))
    const next = resolve(g, [lay([{ e: steep, t: 1 }]), lay([{ e: steep, t: 0 }])], quiet)
    expect(next.lines[steep]).toEqual({ o: [0, 1], t: 1 })
    expect(next.last!.sheets[1].track).toBeLessThanOrEqual(price(steep, 0, g.news))
  })
  it('joining an old line costs what it cost, and its owners get the money', () => {
    let g = plain()
    const track = line(g, 'Munich', 'Landshut'), cost = planPrice(g, 0, lay(track))
    g = resolve(g, [lay(track), null], quiet)
    const next = resolve({ ...g, news: { k: 'quiet' } }, [null, lay(track)], quiet)
    expect(next.last!.sheets[1].track).toBe(cost)
    expect(next.last!.sheets[0].shares).toBe(cost)
    expect(next.lines[track[0].e].o).toEqual([0, 1])
    // No second party for the same town.
    expect(next.last!.opened).toEqual([])
  })
  it('the first train into a town gets a purse, shared by those who come together', () => {
    const g = plain(), track = line(g, 'Munich', 'Landshut')
    const alone = resolve(g, [lay(track), null], quiet).last!
    expect(alone.opened.map((o) => o.town).sort()).toEqual([town('Munich'), town('Landshut')].sort())
    expect(alone.sheets[0].openings).toBe(2 * OPENING)
    expect(resolve(g, [lay(track), lay(track)], quiet).last!.sheets.map((s) => s.openings)).toEqual([OPENING, OPENING])
  })
  it('the faster line brings the order; of two equals the poorer railway', () => {
    const g = { ...plain(), orders: [order('Munich', 'Landshut')] }
    const short = line(g, 'Munich', 'Landshut'), long = [...line(g, 'Munich', 'Rosenheim')]
    const detour = [...long, ...survey(g, 1, long, [at('Rosenheim')], at('Altötting'))]
    detour.push(...survey(g, 1, detour, [at('Altötting')], at('Landshut')))
    const runs = [{ order: 99, fast: 0 as const }]
    const next = resolve(g, [lay(short, { runs }), lay(detour, { runs })], quiet)
    expect(next.last!.trips.map((t) => [t.seat, t.pay])).toEqual([[0, 20], [1, 0]])
    expect(next.last!.sheets[1].orders).toBe(LATE)
    expect(next.orders.some((o) => o.id === 99)).toBe(false)
    const poor = { ...g, seats: g.seats.map((s, i) => ({ ...s, money: i ? 199 : 200 })) }
    expect(resolve(poor, [lay(short, { runs }), lay(short, { runs })], quiet).last!.trips.map((t) => t.pay)).toEqual([0, 20])
  })
  it('running over the track of others costs a mark per section and owner, and one end has to be on the own line', () => {
    let g: Game = { ...plain(3), orders: [order('Landshut', 'Rosenheim', 30)] }
    const a = line(g, 'Munich', 'Landshut'), b = line(g, 'Munich', 'Rosenheim')
    expect(way(resolve(g, [lay(a), null, null], quiet).lines, 1, g.orders[0], 1, g.news)).toBeNull()
    g = { ...g, seats: g.seats.map((s, i) => (i === 1 ? { ...s, money: 300 } : s)) }
    const next = resolve(g, [lay(a), lay(b, { runs: [{ order: 99, fast: 1 }] }), lay(a)], quiet)
    const trip = next.last!.trips[0]
    expect(trip.path).toHaveLength(a.length + b.length)
    expect(trip.toll).toBe(2 * a.length)
    expect(next.last!.sheets.map((s) => s.tolls)).toEqual([a.length, 0, a.length])
    expect(next.last!.sheets[1].paid).toBe(2 * a.length)
    expect(way(next.lines, 1, g.orders[0], 1, { k: 'king' })!.toll).toBe(0)
  })
  it('offers a cheap way next to the fast one', () => {
    const g = plain(), o = order('Kufstein', 'Zell')
    const over = line(g, 'Kufstein', 'Zell'), lines = resolve(g, [null, lay(line(g, 'Kufstein', 'Zell', 1))], quiet).lines
    const other = survey({ ...g, lines: Object.fromEntries(over.map((s) => [s.e, { o: [0], t: 0 as const }])) }, 1, [], [at('Kufstein')], at('Zell'))
    expect(other.length).toBeGreaterThan(0)
    const l = { ...lines }, mine = NEXT[at('Kufstein')].map((x) => x.e).filter((e) => !l[e])
    // A line of my own around the back, slower, but nobody to pay.
    const back = reach([at('Kufstein')], (e) => (l[e] ? Infinity : 1)).path(at('Zell'))
    expect(mine.length).toBeGreaterThan(0)
    for (const e of back) l[e] = { o: [0], t: 0 }
    const fast = way(l, 0, o, 1, g.news)!, cheap = way(l, 0, o, 0, g.news)!
    expect(fast.hours).toBeLessThan(cheap.hours)
    expect(cheap.toll).toBe(0)
    expect(fast.toll).toBeGreaterThan(0)
  })
  it('a town shares its passengers among the railways that stop there', () => {
    const g = plain(), track = line(g, 'Munich', 'Landshut')
    const one = resolve(g, [lay(track), null], quiet), two = resolve(g, [lay(track), lay(track)], quiet)
    expect(fares(one, 0)).toBe(3)
    expect(fares(two, 0)).toBe(1)
    expect(lineWorth(two, 0)).toBe(lineWorth(one, 0))
  })
  it('what nobody brings pays more next year', () => {
    const g = plain(), next = resolve(g, [null, null], quiet)
    expect(next.orders.slice(0, g.orders.length).map((o) => o.pay)).toEqual(g.orders.map((o) => o.pay + 2))
    let h = g
    for (let i = 0; i < 6; i++) h = resolve(h, [null, null], seeded(i))
    expect(h.orders.every((o) => o.age <= 4)).toBe(true)
  })
  it('the paper changes prices', () => {
    const steep = EDGES.findIndex((e) => e.lie === 'mountain' && e.bridge)
    expect(price(steep, 1, { k: 'quiet' })).toBe(COST.dig.mountain + COST.bridge)
    expect(price(steep, 1, { k: 'dynamite' })).toBe(COST.dig.mountain / 2 + COST.bridge)
    expect(price(steep, 0, { k: 'timber' })).toBe(COST.mountain)
  })
  it('ignores a plan that cannot be paid, and never owes', () => {
    const g = create(2, 8, seeded(3))
    const next = resolve(g, [lay(line(g, 'Nuremberg', 'Innsbruck')), null], quiet)
    expect(next.lines).toEqual({})
    expect(next.seats[0].money).toBe(START)
  })
  it('the poorest railway gets help, if there is one', () => {
    const g = plain(3), poor = { ...g, seats: g.seats.map((s, i) => ({ ...s, money: 100 + i })) }
    expect(resolve(g, [null, null, null], quiet).last!.sheets.map((s) => s.aid)).toEqual([0, 0, 0])
    expect(resolve(poor, [null, null, null], quiet).last!.sheets.map((s) => s.aid)).toEqual([AID, 0, 0])
  })
  it('one can dig under the own old track, and partners get it for nothing', () => {
    let g = plain()
    const track = line(g, 'Kufstein', 'Zell')
    g = { ...resolve(g, [lay(track), lay(track)], quiet), news: { k: 'quiet' } }
    const dug = track.map((s) => ({ ...s, t: 1 as const }))
    expect(check(g, 0, lay(track))).toBe('twice')
    const next = resolve(g, [lay(dug), null], quiet)
    expect(next.last!.sheets.map((s) => s.track)).toEqual([planPrice(g, 0, lay(dug)), 0])
    for (const s of track) expect(next.lines[s.e]).toEqual({ o: g.lines[s.e].o, t: 1 })
    expect(check(next, 0, lay(dug))).toBe('ground')
    // Together it is half the price each.
    expect(resolve(g, [lay(dug), lay(dug)], quiet).last!.sheets[0].track).toBe(next.last!.sheets[0].track / 2)
    // Under a line that belongs to others nobody digs.
    const alone = resolve(plain(), [lay(track), null], quiet)
    expect(check(alone, 1, lay([dug[0]]))).toBe('ground')
  })
  it('the fastest on own track holds an express line, and equals share it', () => {
    const g = { ...plain(3), express: [{ a: town('Kufstein'), b: town('Zell') }] }, track = line(g, 'Kufstein', 'Zell')
    expect(prizes(g)[0].seats).toEqual([])
    const one = resolve(g, [lay(track), null, null], quiet)
    expect(prizes(one)[0]).toMatchObject({ seats: [0], each: PRIZE })
    expect(worth(one, 0)).toBe(one.seats[0].money + lineWorth(one, 0) + PRIZE)
    expect(prizes(resolve(g, [lay(track), lay(track), null], quiet))[0]).toMatchObject({ seats: [0, 1], each: PRIZE / 2 })
    const faster = resolve(one, [null, lay(track), null], quiet), dug = resolve({ ...faster, news: { k: 'quiet' } }, [null, lay(track.map((s) => ({ ...s, t: 1 as const }))), null], quiet)
    // A shared line gets faster for all who own it.
    expect(prizes(dug)[0]).toMatchObject({ seats: [0, 1], hours: track.length })
  })
  it('the King comes in the last year only, and equals share their places', () => {
    const g = { ...plain(3), year: 8 }, spend = (feast: number) => ({ ...nothing(), feast })
    expect(check({ ...g, year: 7 }, 0, spend(5))).toBe('feast')
    expect(check(g, 0, spend(201))).toBe('money')
    const got = (...n: number[]) => resolve(g, n.map(spend), quiet).last!.sheets.map((s) => s.thanks)
    expect(got(10, 30, 20)).toEqual([0, FEAST[0], FEAST[1]])
    expect(got(30, 30, 20)).toEqual([(FEAST[0] + FEAST[1]) / 2, (FEAST[0] + FEAST[1]) / 2, 0])
    expect(got(0, 0, 1)).toEqual([0, 0, FEAST[0]])
    expect(got(5, 9, 9)).toEqual([0, 60, 60])
  })
  it('a second train costs once', () => {
    const next = resolve(plain(), [lay([], { buy: true }), null], quiet)
    expect(next.seats[0]).toMatchObject({ trains: 2, money: 200 - TRAIN[1] })
    expect(check(next, 0, lay([], { buy: true }))).toBe('trains')
  })
})

/** Only for the statistics: ways to play that ought to lose. */
const SILLY: Record<string, Style> = {
  miser: { reach: 0, save: 25, train: 0, tunnel: 999, hitch: 3 },
  hitcher: { reach: 0, save: 0, train: 12, tunnel: 999, hitch: 8 },
}
const ALL: Record<string, Style> = { ...STYLES, ...SILLY }
function evening(seats: string[], years: number, seed: number) {
  const rng = seeded(seed)
  let g = create(seats.length, years, rng), lead = -1, late = 0, trips = 0
  while (!over(g)) {
    const plans = seats.map((s, i) => plan(g, i, ALL[s], rng))
    plans.forEach((p, i) => expect(check(g, i, p)).toBeNull())
    const was = g
    g = resolve(g, plans, rng)
    // Money doesn't come from nowhere: sheets add up, and tolls and shares only change hands.
    for (const [i, x] of g.last!.sheets.entries()) {
      expect(x.before).toBe(was.seats[i].money)
      expect(x.after).toBe(Math.max(0, x.before - x.track - x.train + x.shares + x.openings + x.orders - x.paid + x.tolls + x.guests + x.aid - x.feast + x.thanks))
    }
    const sheets = g.last!.sheets
    expect(sheets.reduce((n, x) => n + x.tolls - x.paid, 0)).toBe(0)
    trips += g.last!.trips.length
    late += g.last!.trips.filter((t) => !t.pay).length
    if (g.year === Math.ceil(years / 2) + 1) lead = ranking(g)[0].seat
  }
  return { g, winner: ranking(g)[0].seat, lead, late, trips }
}

describe('the directors from the computer', () => {
  it.each([[2, 70], [3, 70], [5, 40]] as const)('play a fair game at %i seats', (n, games) => {
    const win: Record<string, number> = {}, sat: Record<string, number> = {}, seats = Array<number>(n).fill(0)
    let held = 0, gap = 0, late = 0, trips = 0
    for (let i = 0; i < games; i++) {
      const rng = seeded(i * 31 + n), who = Array.from({ length: n }, () => TEMPERS[Math.floor(rng() * TEMPERS.length)])
      const e = evening(who, 8, i * 7 + n), r = ranking(e.g)
      for (const w of who) sat[w] = (sat[w] ?? 0) + 1
      win[who[e.winner]] = (win[who[e.winner]] ?? 0) + 1
      seats[e.winner]++
      if (e.lead === e.winner) held++
      gap += (r[0].worth - r[1].worth) / r[0].worth
      late += e.late
      trips += e.trips
    }
    const rate = Object.fromEntries(TEMPERS.map((t) => [t, ((win[t] ?? 0) / sat[t]) * n]))
    if (process.env.SHOW) console.log(`${n} seats: wins by seat ${seats}, by temper (1 = fair) ${JSON.stringify(rate)}, half-time leader wins ${held / games}, gap ${(gap / games).toFixed(2)}, too late ${(late / trips).toFixed(2)}`)
    // Three standard deviations around fair, and no temper wins twice its share.
    for (const w of seats) expect(Math.abs(w - games / n)).toBeLessThan(3 * Math.sqrt((games / n) * (1 - 1 / n)))
    for (const t of TEMPERS) {
      expect(rate[t], t).toBeLessThan(2)
      expect(rate[t], t).toBeGreaterThan(0.3)
    }
    expect(held / games).toBeLessThan(0.78)
  })
  it('win equally often from every seat if they all think alike', () => {
    for (const n of [2, 3]) {
      const seats = Array<number>(n).fill(0), games = 150
      for (let i = 0; i < games; i++) seats[evening(Array<string>(n).fill('steady'), 6, 9000 + i).winner]++
      if (process.env.SHOW) console.log(`${n} alike: ${seats}`)
      expect(seats.reduce((x, w) => x + (w - games / n) ** 2 / (games / n), 0)).toBeLessThan(11)
    }
  })
  it('beat a miser and a hitchhiker who never builds', () => {
    let lost = 0
    for (let i = 0; i < 40; i++) if (evening(['steady', 'miser', 'hitcher'], 8, i).winner === 0) lost++
    if (process.env.SHOW) console.log(`steady beats miser and hitcher ${lost} of 40`)
    expect(lost).toBeGreaterThan(28)
  })
  it('know what a trip is worth: less if others are likely to be faster', () => {
    const g: Game = { ...plain(), orders: [order('Munich', 'Landshut')] }, track = line(g, 'Munich', 'Landshut')
    const both = resolve(g, [lay(track), lay(track)], () => 0.5), alone = resolve(g, [lay(track), null], () => 0.5)
    const o = { ...order('Munich', 'Landshut') }
    const [a, b] = [both, alone].map((x) => ({ ...x, orders: [o], news: { k: 'quiet' as const }, seats: x.seats.map((s, i) => ({ ...s, money: i ? 0 : 100 })) }))
    expect(chances(a, 0, [], rivals(a, 0))[0].value).toBeLessThan(chances(b, 0, [], rivals(b, 0))[0].value)
  })
})

describe('the room', () => {
  const table = (people: number, bots = 0, clock = 90) => {
    const rng = seeded(5)
    let now = 1000, s: BkState = room.createRoom('ABCD', 'p0', 'P0')
    const act = (by: string, i: BkIntent | PartyIntent) => (s = room.reduce(s, { type: 'intent', by, intent: i }, { now, rng }))
    for (let i = 1; i < people; i++) act(`p${i}`, { type: 'join', name: `P${i}` } as PartyIntent)
    act('p0', { type: 'settings', settings: { bots, clock, years: 6 } })
    act('p0', { type: 'start' })
    return {
      act,
      get s() {
        return s
      },
      view: (id: string) => (room.viewFor(s, id) as BkView).table!,
      seat: (id: string) => s.round!.chairs.findIndex((c) => c.id === id),
      online: (id: string, connected: boolean) => (s = room.reduce(s, { type: 'connection', playerId: id, connected }, { now, rng })),
      wait: (ms: number) => {
        now += ms
        s = room.reduce(s, { type: 'tick' }, { now, rng })
      },
    }
  }
  const draw = (t: ReturnType<typeof table>, a: string, b: string, ready = false, more: Partial<Plan> = {}): BkIntent => ({ type: 'plan', year: t.s.round!.game.year, ready, plan: lay(line(t.s.round!.game, a, b), more) })

  it('fills up to two railways, and seats no more than five', () => {
    expect(table(1).s.round!.chairs).toHaveLength(2)
    expect(table(5, 3).s.round!.chairs).toHaveLength(5)
  })
  it('nobody sees what others plan, only that they are done', () => {
    const t = table(3)
    t.act('p1', draw(t, 'Munich', 'Landshut', true))
    const { e } = t.s.round!.plans[t.seat('p1')]!.track[0]
    expect(t.view('p1').plan!.track[0].e).toBe(e)
    for (const id of ['p0', 'p2', 'stranger']) {
      const json = JSON.stringify(room.viewFor(t.s, id))
      expect(json).not.toContain(`"e":${e}`)
      expect(json).not.toContain('temper')
      expect(json).not.toContain('"plans"')
    }
    expect(t.view('p0').chairs[t.seat('p1')].ready).toBe(true)
  })
  it('goes on when everybody is done, and plans can be taken back until then', () => {
    const t = table(2)
    t.act('p1', draw(t, 'Munich', 'Landshut', true))
    t.act('p1', { ...draw(t, 'Munich', 'Landshut'), ready: false } as BkIntent)
    t.act('p0', draw(t, 'Ulm', 'Augsburg', true))
    t.wait(1000)
    expect(t.view('p0').phase).toBe('plan')
    t.act('p1', draw(t, 'Munich', 'Rosenheim', true))
    t.wait(1000)
    expect(t.view('p0').phase).toBe('show')
    expect(net(t.s.round!.game, t.seat('p1')).has(at('Rosenheim'))).toBe(true)
    // A plan for the year that is over comes too late.
    const old = draw(t, 'Ulm', 'Augsburg')
    t.act('p0', { type: 'next', year: 1 })
    t.act('p1', { type: 'next', year: 1 })
    t.wait(1000)
    expect(t.view('p0')).toMatchObject({ phase: 'plan', year: 2 })
    const before = t.s
    expect(t.act('p1', { ...old, year: 1 } as BkIntent)).toBe(before)
  })
  it('out of time: a half-finished plan counts, and the computer covers for the rest', () => {
    const t = table(3)
    t.act('p1', draw(t, 'Ulm', 'Memmingen'))
    t.act('p2', { type: 'plan', year: 1, ready: true, plan: nothing() })
    t.wait(149_000)
    expect(t.view('p0').phase).toBe('plan')
    t.wait(2000)
    const g = t.s.round!.game
    expect(g.year).toBe(2)
    expect(net(g, t.seat('p1')).has(at('Memmingen'))).toBe(true)
    expect(net(g, t.seat('p0')).size).toBeGreaterThan(1)
    // Done with nothing is a decision.
    expect(net(g, t.seat('p2')).size).toBe(0)
  })
  it('waits for nobody who is offline', () => {
    const t = table(2, 0, 0)
    t.act('p0', draw(t, 'Ulm', 'Augsburg', true))
    t.online('p1', false)
    t.wait(2000)
    expect(t.view('p0').phase).toBe('plan')
    t.wait(7000)
    expect(t.view('p0').phase).toBe('show')
    expect(net(t.s.round!.game, t.seat('p1')).size).toBeGreaterThan(1)
  })
  it('the host can go on without waiting, and a railway thrown out goes to the computer', () => {
    const t = table(3, 0, 0)
    t.act('p1', { type: 'skip' })
    expect(t.view('p0').phase).toBe('plan')
    t.act('p0', { type: 'kick', target: 'p1' } as PartyIntent)
    expect(t.s.round!.chairs.filter((c) => c.id === null)).toHaveLength(1)
    t.act('p0', { type: 'skip' })
    expect(t.view('p0').phase).toBe('show')
  })
  it('ends after the agreed years, and counts the win once', () => {
    const t = table(2, 1, 0)
    for (let i = 0; i < 12; i++) t.act('p0', { type: 'skip' })
    expect(t.view('p0').phase).toBe('over')
    const w = ranking(t.s.round!.game)[0]
    expect(worth(t.s.round!.game, w.seat)).toBe(w.worth)
    const { id } = t.s.round!.chairs[w.seat]
    expect(t.s.wins).toEqual(id ? { [id]: 1 } : {})
    t.act('p0', { type: 'skip' })
    t.wait(100_000)
    expect(t.view('p0').phase).toBe('over')
  })
  it('stays small on the wire', () => {
    const t = table(1, 3, 0)
    let most = 0
    for (let i = 0; i < 12; i++) {
      t.act('p0', { type: 'skip' })
      most = Math.max(most, JSON.stringify(room.viewFor(t.s, 'p0')).length)
    }
    expect(most).toBeLessThan(20_000)
  })
})
