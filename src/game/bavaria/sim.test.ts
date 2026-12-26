import { describe, expect, it, vi } from 'vitest'
import { BUILDINGS, type BuildingId, PEOPLE_IDS, PEOPLES, POWERS, UNIT_IDS, type PeopleId, UNITS, type UnitId, WONDER_S } from './catalog'
import { landOf, MAPS, ROCK, WATER } from './land'
import { gap, Grid } from './path'
import { type Building, HZ, Sim, type Unit } from './sim'
import { think } from './bot'
import type { Cmd, Side } from './types'

// Whole battles: a busy machine needs longer than the usual 5 s.
vi.setConfig({ testTimeout: 60_000 })

const seeded = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const side = (people: PeopleId, team: number): Side => ({ id: `b${team}`, name: people, bot: true, people, team })
const fresh = (a: PeopleId = 'franken', b: PeopleId = 'franken', minutes = 0) => new Sim({ map: 'voralpen', seed: 7, minutes, sides: [side(a, 0), side(b, 1)] })
const run = (sim: Sim, seconds: number, until = () => false) => {
  for (let i = 0; i < seconds * HZ && !until(); i++) sim.step()
}
const give = (sim: Sim, own: number, c: Cmd) => sim.step([[own, c]])
const of = (sim: Sim, own: number, k: UnitId) => sim.s.units.filter((u) => u.own === own && u.k === k)
const rich = (sim: Sim, own = 0, age = 4) => ((sim.s.players[own].res = [9000, 9000, 9000, 900]), (sim.s.players[own].age = age))
const house = (sim: Sim, own: number, k: BuildingId) => sim.s.buildings.find((b) => b.own === own && b.k === k)!
/** Raises something and puts it where the test needs it. */
function put(sim: Sim, own: number, k: UnitId, x: number, y: number, n = 1): Unit[] {
  const { s } = sim, list = Array.from({ length: n }, (_, i) => ({ ...structuredClone(s.units[0]), id: s.next++, own, k, x, y: y + i * 0.7, ox: x, oy: y + i * 0.7, hp: UNITS[k].hp, o: 'idle' as const, t: 0, f: 0, path: [], fx: {} }))
  s.units.push(...list)
  const known = (sim as unknown as { units: Map<number, Unit> }).units
  list.forEach((u) => known.set(u.id, u))
  return list
}
/** Puts up a finished building near the village. */
function raise(sim: Sim, own: number, k: BuildingId): Building {
  const h = house(sim, own, 'hof')
  for (let r = 3; r < 14; r++) for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (sim.fits(own, k, h.x + x, h.y + y)) {
    give(sim, own, { c: 'build', ids: [of(sim, own, 'leit')[0].id], k, x: h.x + x, y: h.y + y })
    const b = sim.s.buildings.at(-1)!
    if (b.k !== k) throw new Error(`may not build ${k}`)
    b.made = BUILDINGS[k].work * HZ
    b.hp = sim.hpOf(b)
    return b
  }
  throw new Error(`no room for ${k}`)
}

describe('the land', () => {
  it.each(MAPS.flatMap((m) => [2, 4].map((n) => [m.id, n] as const)))('%s for %i lets everybody get everywhere, and is the same for all', (id, n) => {
    for (let seed = 1; seed <= 12; seed++) {
      const land = landOf(id, seed * 977, n), grid = new Grid(land)
      for (const o of land.nodes) grid.solid[o.y * land.n + o.x] = 1
      const [a] = land.starts
      for (const p of [...land.starts, ...land.shrines]) {
        const box = { x0: p.x + 0.5, y0: p.y + 0.5, x1: p.x + 0.5, y1: p.y + 0.5 }, way = grid.route(a.x + 0.5, a.y + 0.5, box, 0.75)
        const [x, y] = way.length ? way.slice(-2) : [a.x + 0.5, a.y + 0.5]
        expect(gap(x, y, box), `${id} ${seed}: from a village to ${p.x},${p.y}`).toBeLessThan(1)
      }
      // Within reach of every village: enough of everything.
      for (const p of land.starts) for (const [k, least] of [[0, 25], [1, 5], [2, 4]]) expect(land.nodes.filter((o) => o.k === k && Math.hypot(o.x - p.x, o.y - p.y) < 13).length, `${id} ${seed} kind ${k}`).toBeGreaterThanOrEqual(least)
      expect(land.nodes.every((o) => land.tiles[o.y * land.n + o.x] !== WATER && land.tiles[o.y * land.n + o.x] !== ROCK)).toBe(true)
    }
  })
})

describe('the catalog', () => {
  it('gives every people a fighter, a creature and a power of its own', () => {
    for (const f of ['special', 'creature', 'power', 'wonder'] as const) expect(new Set(PEOPLE_IDS.map((p) => PEOPLES[p][f])).size).toBe(PEOPLE_IDS.length)
    expect(Object.keys(POWERS)).toHaveLength(PEOPLE_IDS.length)
    for (const u of UNIT_IDS) if (UNITS[u].age === 3 && u !== 'boeller') expect(PEOPLE_IDS.filter((p) => PEOPLES[p].special === u || PEOPLES[p].creature === u), u).toHaveLength(1)
  })
})

describe('a village', () => {
  it('gathers, brings it home and goes on', () => {
    const sim = fresh(), folk = of(sim, 0, 'leit'), h = house(sim, 0, 'hof')
    for (const [i, k] of [0, 1, 2].entries()) give(sim, 0, { c: 'go', ids: [folk[i].id], x: 1, y: 1, t: sim.node(h.x, h.y, (q) => q === k, 40) })
    const before = [...sim.s.players[0].res]
    run(sim, 70)
    for (const r of [0, 1, 2]) expect(sim.s.players[0].res[r], `resource ${r}`).toBeGreaterThan(before[r] + 20)
    expect(sim.s.players[1].res).toEqual([200, 200, 100, 0])
  })
  it('finds a way to a tree in the thick of the wood', () => {
    const sim = fresh(), i = sim.land.nodes.findIndex((o, i) => o.k === 0 && !sim.open(i))
    expect(i).toBeGreaterThanOrEqual(0)
    const u = of(sim, 0, 'leit')[0]
    give(sim, 0, { c: 'go', ids: [u.id], x: 1, y: 1, t: -(i + 1) })
    expect(u.o).toBe('work')
    expect(sim.open(-u.t - 1)).toBe(true)
  })
  it('builds, pays once, and the builder works the field afterwards', () => {
    const sim = fresh(), u = of(sim, 0, 'leit')[0], h = house(sim, 0, 'hof')
    let x = 0
    while (!sim.fits(0, 'acker', h.x + x, h.y + 5)) x++
    give(sim, 0, { c: 'build', ids: [u.id], k: 'acker', x: h.x + x, y: h.y + 5 })
    expect(sim.s.players[0].res[1]).toBe(150)
    run(sim, 20)
    expect(house(sim, 0, 'acker').made).toBe(BUILDINGS.acker.work * HZ)
    expect([u.o, u.t]).toEqual(['work', house(sim, 0, 'acker').id])
    run(sim, 40)
    expect(sim.s.players[0].res[0]).toBeGreaterThan(210)
  })
  it('raises people only while there are beds', () => {
    const sim = fresh(), h = house(sim, 0, 'hof')
    rich(sim)
    for (let i = 0; i < 9; i++) give(sim, 0, { c: 'train', b: h.id, k: 'leit' }), run(sim, 12)
    expect(sim.pop(0)).toBe(10)
    raise(sim, 0, 'haus')
    run(sim, 30)
    expect(sim.pop(0)).toBeGreaterThan(10)
  })
  it('gives the money back for what is cancelled', () => {
    const sim = fresh(), h = house(sim, 0, 'hof')
    give(sim, 0, { c: 'train', b: h.id, k: 'leit' })
    expect(sim.s.players[0].res[0]).toBe(150)
    give(sim, 0, { c: 'cancel', b: h.id, i: 0 })
    expect(sim.s.players[0].res[0]).toBe(200)
  })
  it('moves on to the next age, and only then gets a stable', () => {
    const sim = fresh(), h = house(sim, 0, 'hof')
    rich(sim, 0, 1)
    expect(() => raise(sim, 0, 'stall')).toThrow()
    give(sim, 0, { c: 'age', b: h.id })
    run(sim, 30)
    expect(sim.s.players[0].age).toBe(2)
    expect(raise(sim, 0, 'stall').k).toBe('stall')
  })
  it('tells stories for lore, six at most', () => {
    const sim = fresh()
    rich(sim)
    const inn = raise(sim, 0, 'wirtshaus')
    const list = put(sim, 0, 'leit', inn.x + 1, inn.y + 4, 8)
    sim.s.players[0].res[3] = 0
    give(sim, 0, { c: 'go', ids: list.map((u) => u.id), x: inn.x, y: inn.y, t: inn.id })
    expect(sim.workers(inn.id)).toBe(6)
    run(sim, 20)
    expect(sim.s.players[0].res[3]).toBeGreaterThan(8)
  })
})

describe('a fight', () => {
  const duel = (a: UnitId, na: number, b: UnitId, nb: number) => {
    const sim = fresh(), c = sim.land.n / 2 + 2
    put(sim, 0, a, c - 3, c - 2, na)
    put(sim, 1, b, c + 3, c - 2, nb)
    give(sim, 0, { c: 'go', ids: of(sim, 0, a).map((u) => u.id), x: c + 3, y: c })
    run(sim, 90, () => !of(sim, 0, a).length || !of(sim, 1, b).length)
    return of(sim, 0, a).length - of(sim, 1, b).length
  }
  it('has pitchforks beat horses, horses beat bows, bows beat pitchforks', () => {
    expect(duel('wehr', 8, 'reiter', 5)).toBeGreaterThan(0)
    expect(duel('reiter', 5, 'schuetz', 8)).toBeGreaterThan(0)
    expect(duel('schuetz', 9, 'wehr', 8)).toBeGreaterThan(0)
  })
  it('has priests see off creatures that beat up everybody else', () => {
    for (const p of PEOPLE_IDS) {
      expect(duel(PEOPLES[p].creature, 1, 'wehr', 4), PEOPLES[p].creature).toBeGreaterThan(0)
      expect(duel('pfarrer', 7, PEOPLES[p].creature, 1), PEOPLES[p].creature).toBeGreaterThan(0)
    }
  })
  it('knocks down a tower with cannons, not with bows', () => {
    const time = (k: UnitId, n: number) => {
      const sim = fresh()
      rich(sim, 1)
      const t = raise(sim, 1, 'turm')
      t.wet = house(sim, 1, 'hof').wet = 1e9
      const list = put(sim, 0, k, t.x - 4, t.y, n)
      give(sim, 0, { c: 'go', ids: list.map((u) => u.id), x: t.x, y: t.y, t: t.id })
      run(sim, 120, () => t.hp <= 0)
      return sim.s.t / HZ
    }
    expect(time('boeller', 3)).toBeLessThan(40)
    expect(time('schuetz', 6)).toBeGreaterThan(80)
  })
  it('ends when the last square falls, and the village with it', () => {
    const sim = fresh(), h = house(sim, 1, 'hof')
    h.hp = 5
    const list = put(sim, 0, 'boeller', h.x - 3, h.y, 1)
    give(sim, 0, { c: 'go', ids: list.map((u) => u.id), x: h.x, y: h.y, t: h.id })
    run(sim, 20, () => !!sim.s.over)
    expect(sim.s.over).toMatchObject({ team: 0, how: 'last' })
    expect(sim.s.units.some((u) => u.own === 1)).toBe(false)
  })
  it('can be won with a wonder, or on points', () => {
    const sim = fresh()
    rich(sim)
    const w = raise(sim, 0, 'wunder')
    w.since = sim.s.t
    run(sim, WONDER_S + 2)
    expect(sim.s.over).toMatchObject({ team: 0, how: 'wonder' })
    const timed = fresh('wien', 'tirol', 1)
    timed.s.players[1].tally.score = 500
    run(timed, 61)
    expect(timed.s.over).toMatchObject({ team: 1, how: 'time' })
  })
})

describe('powers', () => {
  it.each(PEOPLE_IDS)('%s can call theirs, and not again right away', (p) => {
    const sim = fresh(p, 'wien'), h = house(sim, 0, 'hof'), x = h.x + 6, y = h.y + 5
    rich(sim)
    const [friend] = put(sim, 0, 'wehr', x, y), foes = put(sim, 1, 'wehr', x + 1, y, 5)
    friend.hp = 40
    const was = { res: sim.s.players[0].res[0], hp: foes.map((u) => u.hp), n: sim.s.units.length }
    give(sim, 0, { c: 'power', x, y })
    const kind = PEOPLES[p].power
    if (kind === 'fugger') expect(sim.s.players[0].res[0]).toBeGreaterThan(was.res)
    else if (kind === 'kirchweih') expect(sim.s.units.length).toBe(was.n + 8)
    else if (kind === 'freibier') expect(friend.fx.cheer).toBeGreaterThan(0)
    else if (kind === 'lawine') expect(foes.every((u) => u.hp <= 0)).toBe(true)
    else expect(foes.every((u) => Object.keys(u.fx).length > 0)).toBe(true)
    const { lore } = { lore: sim.s.players[0].res[3] }
    give(sim, 0, { c: 'power', x, y })
    expect(sim.s.players[0].res[3]).toBeCloseTo(lore, 1)
  })
})

describe('every device', () => {
  it('gets the same battle from the same commands, also from a saved state', () => {
    const rng = seeded(5), sides = [side('oberbayern', 0), side('salzburg', 1), side('tirol', 2), side('wien', 3)], run = { map: 'donau' as const, seed: 99, minutes: 0, sides }
    const a = new Sim(run)
    let b = new Sim(run)
    for (const p of [...a.s.players, ...b.s.players]) (p.res = [3000, 3000, 2000, 400]), (p.age = 3)
    for (let i = 0; i < 4500 && !a.s.over; i++) {
      const o = sides.flatMap((_, own) => think(a, own, 'hard', rng).map((c) => [own, c] as [number, unknown]))
      a.step(o)
      b.step(JSON.parse(JSON.stringify(o)))
      if (i % 50 === 0) expect(b.sum(), `tick ${i}`).toBe(a.sum())
      if (i % 977 === 0) b = new Sim(run, b.pack())
    }
    expect(b.pack()).toBe(a.pack())
    expect(a.s.players.reduce((n, p) => n + p.tally.lost, 0)).toBeGreaterThan(20)
  })
  it('shrugs off nonsense', () => {
    const sim = fresh(), rng = seeded(11), junk = [undefined, null, 0, -1, -1e9, 1e9, NaN, 0.5, '', '__proto__', 'constructor', [], {}, [null], true, 'hof', 'leit', 'food']
    rich(sim)
    const any = () => junk[Math.floor(rng() * junk.length)]
    for (let i = 0; i < 4000; i++) {
      const id = 1 + Math.floor(rng() * 12)
      const c = { c: ['go', 'build', 'train', 'tech', 'age', 'cancel', 'rally', 'power', 'trade', 'stop', 'raze'][Math.floor(rng() * 11)], ids: rng() < 0.7 ? [id, any()] : any(), b: rng() < 0.6 ? id : any(), k: any(), x: rng() < 0.5 ? rng() * 80 : any(), y: any(), t: rng() < 0.4 ? -id : any(), i: any(), give: any(), get: any(), run: any() }
      sim.step([[Math.floor(rng() * 3), rng() < 0.05 ? any() : JSON.parse(JSON.stringify(c))]])
    }
    for (const u of sim.s.units) expect(Number.isFinite(u.x + u.y + u.hp + u.ox + u.oy), JSON.stringify(u)).toBe(true)
    for (const p of sim.s.players) expect(p.res.every((n) => Number.isFinite(n) && n >= 0)).toBe(true)
  })
})

describe('the last step', () => {
  it('brings the harvest in from anywhere around the square', () => {
    const sim = fresh(), h = house(sim, 0, 'hof'), [u] = of(sim, 0, 'leit'), field = raise(sim, 0, 'acker')
    // On the tile next door, but a hand's breadth too far away to reach over.
    for (const off of [0.76, 0.85, 0.95]) for (const [x, y] of [[h.x + 2.2, h.y - off], [h.x - off, h.y + 1.7], [h.x + 4 + off, h.y + 2.4], [h.x + 1.1, h.y + 4 + off]]) {
      if (sim.grid.blocked(x, y)) continue
      Object.assign(u, { x, y, o: 'work', t: field.id, job: field.id, cr: 0, cn: 12, home: true, path: [], tries: 0 })
      run(sim, 5, () => !u.home || u.o !== 'work')
      expect([u.o, u.home], `from ${x},${y}`).toEqual(['work', false])
    }
  })
})
