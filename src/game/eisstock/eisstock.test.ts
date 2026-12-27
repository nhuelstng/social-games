import { describe, expect, it, vi } from 'vitest'
import { botShot, type Level, scatter } from './bot'
import { type EsState, game, type Match, nextSide, replay, seatOf, sum, teamsOf } from './game'
import { DAUBE_R, daubeSpot, distance, inHouse, type Lay, type Shot, Slide, standing, STOCK_R } from './ice'
import { CROSS, RINKS, rinkOf } from './rinks'

vi.setConfig({ testTimeout: 60_000 })
/** SHOW=1 npx vitest run src/game/eisstock --silent=false: how strong everybody is, how long it takes. */
const show = (...x: unknown[]) => process.env.SHOW && console.log(...x)

const seeded = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const bare: Lay = { daube: { x: 0, y: CROSS }, stocks: [], duck: null }
const slide = (rink: string, shot: Partial<Shot>, o: Partial<{ lay: Lay; wind: number; sweeps: { x: number; y: number }[] }> = {}) =>
  new Slide(rinkOf(rink), { lay: bare, id: 50, side: 0, seat: 0, wind: 0, sweeps: [], shot: { a: 0, p: 2000, w: 0, ...shot }, ...o })
const lying = (...at: [number, number, number][]): Lay => ({ ...bare, stocks: at.map(([side, x, y], id) => ({ id, side, seat: side, x, y })) })

describe('ice', () => {
  it('stops where the throw says on plain ice', () => {
    const s = slide('weiher', { p: 1800 }).run()
    expect(s.own.y).toBeGreaterThan(17.8)
    expect(s.own.y).toBeLessThan(18.1)
    expect(s.own.x).toBe(0)
    expect(s.steps / 100).toBeGreaterThan(3.5)
    expect(s.steps / 100).toBeLessThan(5.5)
  })
  it('gives exactly the same result every time, on every rink, also from JSON', () => {
    const rng = seeded(3)
    for (const { id } of RINKS)
      for (let i = 0; i < 30; i++) {
        const shot = scatter({ a: 0, p: 2300, w: 0 }, { long: 5, wide: 1 }, rng), o = { lay: lying([1, 0.1, 19.6], [0, -0.3, 20.4], [1, 0.6, 18.2]), wind: 40, sweeps: [{ x: 0, y: 12 }] }
        expect(slide(id, shot, JSON.parse(JSON.stringify(o))).run().lay()).toEqual(slide(id, shot, o).run().lay())
      }
  })
  it('uses nothing that browsers compute differently', async () => {
    const raw = Object.values(import.meta.glob('./ice.ts', { query: '?raw', import: 'default', eager: true }))[0] as string, src = raw.replace(/\/\/.*|\/\*[\s\S]*?\*\//g, '')
    expect(src.match(/Math\.\w+/g)!.filter((m) => !['Math.sqrt', 'Math.round'].includes(m))).toEqual([])
    expect(src).not.toMatch(/\*\*|Date|performance/)
  })
  it('curls with the spin, drifts with the wind, runs further on swept ice', () => {
    const right = slide('weiher', { w: 1000 }).run().own.x, blown = slide('bergsee', {}, { wind: 100 }).run().own.x - slide('bergsee', {}).run().own.x
    expect(right).toBeGreaterThan(0.6)
    expect(right).toBeLessThan(1.6)
    expect(slide('weiher', { w: -1000 }).run().own.x).toBeCloseTo(-right, 9)
    expect(blown).toBeGreaterThan(0.5)
    const further = slide('weiher', { p: 1800 }, { sweeps: [{ x: 0, y: 12 }] }).run().own.y - slide('weiher', { p: 1800 }).run().own.y
    expect(further).toBeGreaterThan(0.4)
    expect(further).toBeLessThan(0.8)
  })
  it('knocks others away, and comes back off the boards', () => {
    const s = slide('weiher', { p: 2600 }, { lay: lying([1, 0, 18]) }).run()
    const [hit, own] = [s.lay().stocks.find((x) => x.id === 0), s.lay().stocks.find((x) => x.id === 50)!]
    expect(own.y).toBeLessThan(19)
    expect(hit === undefined || hit.y > 20.5).toBe(true)
    const wall = slide('brauhof', { a: 1000, p: 2200 })
    let banged = false
    while (!wall.done) wall.step(), (banged ||= wall.bangs.some((b) => b.k === 'wall'))
    expect(banged).toBe(true)
    expect(wall.own.gone).toBe(false)
    expect(slide('weiher', { a: 1000 }).run().own.gone).toBe(true)
  })
  it('startles the duck, once', () => {
    const lay = slide('weiher', {}, { lay: { ...bare, duck: { x: 0, y: 10 } } }).run().lay()
    expect(lay.duck).toBeNull()
    expect(lay.stocks).toHaveLength(1)
  })
  it('puts the Daube back on the cross when it leaves the house, or next to what lies there', () => {
    const s = slide('weiher', { p: 3300 }).run().lay()
    expect(inHouse(s.daube, DAUBE_R)).toBe(true)
    const spot = daubeSpot([{ x: 0, y: CROSS }])
    expect(distance(spot, { x: 0, y: CROSS })).toBeGreaterThan(STOCK_R + DAUBE_R)
    expect(distance(spot, { x: 0, y: CROSS })).toBeLessThan(0.45)
  })
  it('leaves nothing lying in something else', () => {
    const rng = seeded(8)
    for (const { id } of RINKS)
      for (let k = 0; k < 12; k++) {
        let lay = bare
        for (let i = 0; i < 8; i++) lay = new Slide(rinkOf(id), { lay, id: i, side: i % 2, seat: i % 2, wind: 0, sweeps: [], shot: scatter({ a: 0, p: 2050, w: 0 }, { long: 0.6, wide: 0.3 }, rng) }).run().lay()
        lay.stocks.forEach((a, i) => lay.stocks.slice(i + 1).forEach((b) => expect(distance(a, b)).toBeGreaterThan(STOCK_R * 2 - 0.03)))
      }
  })
})

describe('counting', () => {
  it('gives 3 for the nearest and 2 for each further one before the first of the others', () => {
    expect(standing(lying([0, 0, 19.5], [0, 0.6, 20], [1, 0, 21], [0, 1.4, 20]), 2)).toMatchObject({ best: 0, points: [5, 0] })
    expect(standing(lying([0, 0, 21], [1, 0.4, 20]), 2).points).toEqual([0, 3])
  })
  it('ignores what lies outside the house, but not on its line', () => {
    expect(standing(lying([0, 0, 15]), 2)).toMatchObject({ best: -1, points: [0, 0] })
    expect(standing(lying([0, 1.6, 20]), 2).best).toBe(0)
  })
  it('has a point for the second best when everybody plays for themselves', () => {
    expect(standing(lying([2, 0, 19.7], [0, 0, 20.6], [1, 1, 20]), 3).points).toEqual([1, 0, 3])
  })
  it('lets whoever does not lie best throw next, as long as they have Stöcke', () => {
    expect(nextSide([3, 4], 0, 0)).toBe(1)
    expect(nextSide([4, 3], 1, 0)).toBe(1)
    expect(nextSide([2, 0], 1, 0)).toBe(0)
    expect(nextSide([0, 0], 1, 0)).toBe(-1)
    expect(nextSide([1, 1, 1], 0, 1)).toBe(2)
  })
})

function room(names: string[], seed = 1) {
  const rng = seeded(seed)
  let now = 1e6, s = game.createRoom('ABCD', 'p0', names[0]) as EsState
  const act = (a: Parameters<typeof game.reduce>[1]) => (s = game.reduce(s, a, { now, rng }) as EsState)
  const say = (by: string, i: object) => act({ type: 'intent', by, intent: i as { type: string } })
  names.slice(1).forEach((n, i) => say(`p${i + 1}`, { type: 'join', name: n }))
  return {
    say, act,
    get s() { return s },
    get m() { return s.match! },
    wait: (ms: number) => { for (let t = 0; t < ms; t += 500) (now += 500), act({ type: 'tick' }) },
    /** Until somebody may throw. */
    ready() { for (let i = 0; i < 100 && s.match!.stage !== 'aim'; i++) this.wait(500) },
  }
}

describe('the evening', () => {
  it('spreads the teams evenly and lets people change sides', () => {
    const r = room(['A', 'B', 'C'])
    expect(teamsOf(r.s)).toEqual({ p0: 0, p1: 1, p2: 0 })
    r.say('p2', { type: 'team', team: 1 })
    expect(teamsOf(r.s)).toEqual({ p0: 0, p1: 1, p2: 1 })
    r.say('p0', { type: 'start' })
    expect(r.m.seats.map((x) => x.side)).toEqual([0, 1, 1])
    expect(r.m.left).toEqual([4, 4])
  })
  it('finds an opponent for one alone, and for a team without one', () => {
    const r = room(['A'])
    r.say('p0', { type: 'start' })
    expect(r.m.seats).toMatchObject([{ id: 'p0', side: 0 }, { id: null, side: 1 }])
    const q = room(['A', 'B'])
    q.say('p1', { type: 'team', team: 0 })
    q.say('p0', { type: 'start' })
    expect(q.m.seats.map((x) => [x.id, x.side])).toEqual([['p0', 0], ['p1', 0], [null, 1]])
  })
  it('never leaves a side without anybody, not even with eight on the other', () => {
    const names = [...'ABCDEFGH'], r = room(names)
    names.forEach((_, i) => r.say(`p${i}`, { type: 'team', team: 1 }))
    expect(Object.values(teamsOf(r.s))).toEqual(names.map(() => 1))
    r.say('p0', { type: 'start' })
    expect(r.m.seats.filter((x) => x.side === 0)).toHaveLength(1)
    expect(r.m.seats).toHaveLength(8)
  })
  it('takes a throw only from whoever’s turn it is, and trims it to what is possible', () => {
    const r = room(['A', 'B'])
    r.say('p0', { type: 'start' })
    const up = r.m.seats[r.m.turn.seat].id!, other = up === 'p0' ? 'p1' : 'p0', n = r.m.turn.n, shot = { a: 0, p: 2000, w: 0 }
    r.say(other, { type: 'throw', n, seen: 0, shot })
    r.say(up, { type: 'throw', n: n - 1, seen: 0, shot })
    r.say(up, { type: 'throw', n, seen: 0, shot: { a: 0, p: '2000', w: 0 } })
    expect(r.m.stage).toBe('aim')
    r.say(up, { type: 'throw', n, seen: 0, shot: { a: 9e9, p: 1e12, w: -5e5 } })
    expect(r.m).toMatchObject({ stage: 'slide', slide: { shot: { a: 1000, p: 3400, w: -1000 } } })
  })
  it('says enough about a slide that everybody gets what the host got', () => {
    const r = room(['A', 'B'], 5)
    r.say('p0', { type: 'settings', settings: { rink: 'bergsee', ends: 3 } })
    r.say('p0', { type: 'start' })
    for (let i = 0; i < 12; i++) {
      r.ready()
      const { turn, seats } = r.m, by = seats[turn.seat].id!
      r.say(by === 'p0' ? 'p1' : 'p0', { type: 'sweep', n: turn.n, x: 0, y: 11 })
      r.say(by, { type: 'throw', n: turn.n, seen: i % 2, shot: { a: i * 20 - 100, p: 1900 + i * 30, w: i * 50 } })
      const v = JSON.parse(JSON.stringify(game.viewFor(r.s, 'p1'))) as { match: Match }
      expect(v.match.slide!.sweeps).toHaveLength(i % 2)
      expect(replay(v.match, v.match.slide!).run().lay()).toEqual(r.m.lay)
    }
  })
  it('gives everybody one broom per throw, but not the thrower', () => {
    const r = room(['A', 'B', 'C'])
    r.say('p0', { type: 'start' })
    const { turn, seats } = r.m, up = seats[turn.seat].id!, [a, b] = ['p0', 'p1', 'p2'].filter((x) => x !== up)
    r.say(up, { type: 'sweep', n: turn.n, x: 0, y: 10 })
    r.say(a, { type: 'sweep', n: turn.n, x: 0, y: 10 })
    r.say(a, { type: 'sweep', n: turn.n, x: 0, y: 12 })
    r.say(b, { type: 'sweep', n: turn.n, x: 5, y: 12 })
    r.say(b, { type: 'sweep', n: turn.n, x: 1, y: 'x' })
    expect(r.m.turn.sweeps).toEqual([{ x: 0, y: 10, seat: seatOf(r.m, a) }])
  })
  it('throws for whoever sleeps or is away, and lets the crew take turns', () => {
    const r = room(['A', 'B', 'C', 'D'])
    r.say('p0', { type: 'start' })
    r.wait(24_000)
    expect(r.m.stage).toBe('aim')
    r.wait(3000)
    expect(r.m.stage).toBe('slide')
    for (const p of ['p1', 'p2', 'p3']) r.act({ type: 'connection', playerId: p, connected: false })
    const before = r.s.match!.turn.n
    r.wait(60_000)
    expect(r.m.turn.n - before).toBeGreaterThan(1)
    for (let i = 0; i < 400 && r.m.end < 3; i++) r.wait(1000)
    r.m.seats.forEach((_, i) => expect(r.m.seats[i].near).not.toBeUndefined())
    expect(r.m.thrown).toEqual([8, 8].map((x, i) => x + r.m.each - r.m.left[i]))
  })
  it('seats late guests at the next end: instead of the computer, or in the smaller team', () => {
    const r = room(['A'])
    r.say('p0', { type: 'start' })
    r.say('late', { type: 'join', name: 'Late' })
    expect(seatOf(r.m, 'late')).toBe(-1)
    for (let i = 0; i < 300 && r.m.end < 2; i++) r.say('p0', { type: 'skip' })
    expect(r.m.seats).toMatchObject([{ id: 'p0' }, { id: 'late', side: 1 }])
  })
  it('plays one more end when it is level, then calls it a draw', () => {
    const r = room(['A', 'B'])
    r.say('p0', { type: 'settings', settings: { ends: 3 } })
    r.say('p0', { type: 'start' })
    const wide = () => {
      for (let i = 0; i < 200 && r.m.stage !== 'count' && r.m.stage !== 'over'; i++) {
        r.ready()
        r.say(r.m.seats[r.m.turn.seat].id!, { type: 'throw', n: r.m.turn.n, seen: 0, shot: { a: 1000, p: 3400, w: 0 } })
        r.say('p0', { type: 'skip' })
      }
    }
    for (let e = 1; e <= 4; e++) {
      expect(r.m.end).toBe(e)
      wide()
      r.say('p0', { type: 'skip' })
    }
    expect(r.m.stage).toBe('over')
    expect(sum(r.m)).toEqual([0, 0])
    expect(r.s.wins).toEqual({})
  })
})

describe('computer players', () => {
  type Arm = { long: number; wide: number }
  /** One game between two; a string is the computer, an arm someone who simply aims at the Daube, or at whoever lies nearer. */
  function duel(who: [Level | Arm, Level | Arm], rink: string, seed: number, ends = 6) {
    const rng = seeded(seed), points = [0, 0], misses: number[] = []
    let ms = 0
    for (let e = 0; e < ends; e++) {
      let lay = bare, side = e % 2
      const left = [4, 4]
      for (let id = 0; side >= 0; id++) {
        const w = who[side], wind = Math.round((rng() * 2 - 1) * 100 * rinkOf(rink).wind)
        let shot: Shot
        if (typeof w === 'string') shot = botShot({ rink: rinkOf(rink), lay, sides: 2, side, seat: side, wind, sweeps: [], left: left[1 - side] }, w, rng)
        else {
          const near = standing(lay, 2), foe = near.best === 1 - side && near.order[0].d < 0.7, t = foe ? near.order[0].stock : lay.daube
          shot = scatter({ a: (t.x / t.y / 0.16) * 1000 - wind * 3, p: t.y * 100 + (foe ? 300 : -20), w: 0 }, w, rng)
        }
        const s = new Slide(rinkOf(rink), { lay, shot, id, side, seat: side, wind, sweeps: [] }).run()
        ms += s.steps * 10 + 1300 + 6000
        lay = s.lay()
        const own = lay.stocks.find((x) => x.id === id)
        misses.push(own ? distance(own, lay.daube) : 3)
        left[side]--
        side = nextSide(left, side, standing(lay, 2).best)
      }
      standing(lay, 2).points.forEach((p, i) => (points[i] += p))
      ms += 8000
    }
    return { points, ms, miss: misses.sort((a, b) => a - b)[misses.length >> 1] }
  }
  const series = (who: [Level | Arm, Level | Arm], n: number) => {
    let won = 0, first = 0, second = 0, ms = 0, miss = 0
    for (let i = 0; i < n; i++) {
      const r = duel(i % 2 ? [who[1], who[0]] : who, RINKS[i % RINKS.length].id, i + 1), d = r.points[0] - r.points[1]
      won += d === 0 ? 0.5 : d > 0 === !(i % 2) ? 1 : 0
      first += r.points[0]
      second += r.points[1]
      ms += r.ms
      miss += r.miss
    }
    return { won: won / n, perEnd: (first + second) / n / 6, minutes: ms / n / 60000, miss: miss / n }
  }
  it('get better from level to level', () => {
    const a = series(['normal', 'easy'], 36), b = series(['hard', 'normal'], 36)
    show('normal beats easy', a, 'hard beats normal', b)
    expect(a.won).toBeGreaterThan(0.6)
    expect(b.won).toBeGreaterThan(0.6)
  })
  it('can be beaten by a thumb with some practice', () => {
    const newbie: Arm = { long: 1.3, wide: 0.45 }, player: Arm = { long: 0.75, wide: 0.28 }, ace: Arm = { long: 0.45, wide: 0.18 }
    const a = series([newbie, 'easy'], 60), b = series([player, 'normal'], 36), c = series([ace, 'normal'], 36)
    show('newbie : easy', a, 'player : normal', b, 'ace : normal', c)
    expect(a.won).toBeGreaterThan(0.3)
    expect(b.won).toBeGreaterThan(0.25)
    expect(c.won).toBeGreaterThan(b.won)
  })
  it('make a game of the right length, in which something happens', () => {
    const r = series(['normal', 'normal'], 36)
    show('normal : normal', r)
    expect(r.minutes).toBeGreaterThan(8)
    expect(r.minutes).toBeLessThan(15)
    expect(r.perEnd).toBeGreaterThan(3)
    expect(r.miss).toBeGreaterThan(0.4)
    expect(r.miss).toBeLessThan(1.6)
  })
})
