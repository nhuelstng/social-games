import { describe, expect, it, vi } from 'vitest'
import { think } from './bot'
import { BUILDING_IDS, BUILDINGS, type Good, GOODS, HZ, UNIT_IDS, type UnitId, UNITS } from './catalog'
import { game, sidesFor } from './game'
import { FORD, GRASS, IRON, type LandId, landOf, LANDS, STONE } from './land'
import { cells, ix, pack, Sim, type Unit, unpack } from './sim'
import type { Cmd, FtState, Side } from './types'
import { Ways } from './ways'

vi.setConfig({ testTimeout: 60_000 })
const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647
const HOLD: Side[] = [{ ids: ['a'], name: 'A', team: 0 }, { ids: [], name: 'R', team: 1, horde: true }]
const FEUD: Side[] = [{ ids: ['a'], name: 'A', team: 0 }, { ids: ['b'], name: 'B', team: 1 }]
const open = (sides = HOLD, more: object = {}) => new Sim({ land: 'anger', seed: 5, sides, minutes: 0, mode: sides === HOLD ? 'hold' : 'feud', waves: 5, level: 'normal', ...more })
const pass = (sim: Sim, secs: number, each?: () => void) => {
  for (let i = 0; i < secs * HZ && !sim.s.over; i++) sim.step(), each?.()
}
const say = (sim: Sim, c: Cmd, own = 0) => sim.step([[own, c]])
const rich = (sim: Sim, own = 0) => {
  const p = sim.s.lords[own]
  p.goods = GOODS.map((g) => ({ wood: 400, stone: 600 })[g as string] ?? 60)
  p.gold = 5000
}
/** Put somebody somewhere, as if they had just arrived. */
const place = (sim: Sim, own: number, k: UnitId, x: number, y: number, more: Partial<Unit> = {}) => {
  const u: Unit = { ...sim.s.units.find((o) => o.k === 'lord')!, id: sim.s.next++, own, k, x, y, ox: x, oy: y, hp: UNITS[k].hp, path: [], o: 'idle', ...more }
  sim.s = unpack(pack({ ...sim.s, units: [...sim.s.units, u] }))
  return new Sim(sim.run, pack(sim.s))
}
const near = (sim: Sim, k: (typeof BUILDING_IDS)[number], own = 0): [number, number] => {
  const h = sim.keep(own)!
  for (let r = 3; r < 22; r++) for (let y = h.y - r; y <= h.y + r; y++) for (let x = h.x - r; x <= h.x + r; x++) if (Math.max(Math.abs(x - h.x), Math.abs(y - h.y)) === r && !sim.why(own, k, x, y)) return [x, y]
  throw new Error(`no room for a ${k}`)
}
const build = (sim: Sim, k: (typeof BUILDING_IDS)[number], own = 0) => {
  const [x, y] = near(sim, k, own)
  say(sim, { c: 'build', k, x, y }, own)
  return sim.s.houses.at(-1)!
}

describe('the land', () => {
  it.each(LANDS.flatMap((l) => [1, 2, 4].map((n) => [l.id, n] as [LandId, number])))('%s for %i has everything a castle needs', (id, castles) => {
    for (const seed of [1, 77, 4242]) {
      const land = landOf(id, seed, castles), { n, tiles } = land, ways = new Ways(land)
      land.trees.forEach((t) => ways.set(t.y * n + t.x, 6))
      expect(land.starts).toHaveLength(castles === 1 ? 1 : 4)
      for (const s of land.starts) {
        const fire = { x: s.x + 2.5, y: s.y + 6.5 }, count = (k: number) => tiles.reduce((a, t, i) => a + (t === k && Math.hypot((i % n) - fire.x, Math.floor(i / n) - fire.y) < 20 ? 1 : 0), 0)
        expect(count(STONE)).toBeGreaterThan(30)
        expect(count(IRON)).toBeGreaterThan(8)
        expect(land.trees.filter((t) => Math.hypot(t.x - fire.x, t.y - fire.y) < 20).length).toBeGreaterThan(40)
        for (let y = s.y - 6; y < s.y + 12; y++) for (let x = s.x - 7; x < s.x + 11; x++) expect(tiles[y * n + x]).toBe(GRASS)
        // Strangers find the way in, whatever has grown there.
        const from = castles === 1 ? land.entries : [land.starts[0]].map((o) => ({ x: o.x + 2, y: o.y + 6 }))
        for (const e of from) expect(ways.route(e.x + 0.5, e.y + 0.5, 0, { x0: fire.x, y0: fire.y, x1: fire.x, y1: fire.y }, 0.8, 0, 0)).not.toBeNull()
      }
      if (id === 'fluss') expect(tiles.includes(FORD)).toBe(true)
    }
  })
})

describe('the household', () => {
  it('finds work for people and carries home what they make', () => {
    const sim = open()
    for (const k of ['woodcutter', 'orchard', 'quarry'] as const) build(sim, k)
    pass(sim, 5)
    expect(sim.s.units.filter((u) => u.job)).toHaveLength(5)
    const p = sim.s.lords[0], had = [...p.goods]
    pass(sim, 90)
    for (const g of ['wood', 'stone'] as Good[]) expect(p.goods[ix(g)]).toBeGreaterThan(had[ix(g)] + 5)
    expect(p.tally.made).toBeGreaterThan(40)
  })
  it.each([
    [['wheatfield', 'mill', 'bakery'], 'bread'], [['hopfield', 'brewery'], 'beer'], [['mine', 'smithy'], 'swords'], [['spearmaker'], 'spears'], [['bowyer'], 'bows'], [['dairy'], 'cheese'],
  ] as [(typeof BUILDING_IDS)[number][], Good][])('%j make %s', (chain, good) => {
    const sim = open()
    rich(sim)
    const p = sim.s.lords[0]
    p.goods = GOODS.map((g) => (g === 'wood' ? 100 : g === 'apples' ? 90 : g === 'stone' ? 20 : 0))
    chain.forEach((k) => build(sim, k))
    pass(sim, 150)
    expect(p.goods[ix(good)]).toBeGreaterThan(1)
  })
  it('grows while people are happy and shrinks when they are not', () => {
    const sim = open(), p = sim.s.lords[0]
    rich(sim)
    build(sim, 'house')
    say(sim, { c: 'ration', n: 3 })
    pass(sim, 100)
    expect(sim.folk(0)).toBe(18)
    expect(p.mood).toBeGreaterThan(70)
    say(sim, { c: 'tax', n: 4 })
    say(sim, { c: 'ration', n: 0 })
    const gold = p.gold
    pass(sim, 60)
    expect(p.gold).toBeGreaterThan(gold + 30)
    expect(p.mood).toBeLessThan(50)
    const was = sim.folk(0)
    pass(sim, 60)
    expect(sim.folk(0)).toBeLessThan(was)
  })
  it('says why people feel the way they do', () => {
    const sim = open()
    rich(sim)
    for (const k of ['tavern', 'chapel', 'maypole', 'pranger'] as const) build(sim, k)
    pass(sim, 40)
    const why = Object.fromEntries(sim.reasons(0))
    expect(why).toMatchObject({ tax: 1, ration: 1, variety: 3, beer: 6, faith: 3, maypole: 1, pranger: -1 })
  })
  it('runs out of food, and out of patience', () => {
    const sim = open(), p = sim.s.lords[0]
    p.goods = p.goods.map(() => 0)
    let hungry = 0
    pass(sim, 60, () => (hungry += sim.events.filter((e) => e.e === 'hungry').length))
    expect(hungry).toBe(1)
    expect(p.mood).toBeLessThan(40)
  })
  it('trades only with a market, and only what fits', () => {
    const sim = open(), p = sim.s.lords[0]
    say(sim, { c: 'trade', g: 'iron', sell: false })
    expect(p.goods[ix('iron')]).toBe(0)
    build(sim, 'market')
    say(sim, { c: 'trade', g: 'iron', sell: false })
    expect([p.goods[ix('iron')], Math.round(p.gold)]).toEqual([5, 110])
    say(sim, { c: 'trade', g: 'iron', sell: true })
    expect([p.goods[ix('iron')], Math.round(p.gold)]).toEqual([0, 135])
    p.goods[ix('wood')] = 120
    say(sim, { c: 'trade', g: 'iron', sell: false })
    expect(p.goods[ix('iron')]).toBe(0)
  })
  it('puts quarries on rock and nothing on top of anything else', () => {
    const sim = open(), h = sim.keep(0)!
    rich(sim)
    expect(sim.why(0, 'quarry', h.x + 6, h.y + 6)).toBe('rock')
    expect(sim.why(0, 'house', h.x + 1, h.y + 1)).toBe('taken')
    expect(sim.why(0, 'house', 3, 3)).toBe('far')
    const n = sim.s.houses.length
    say(sim, { c: 'build', k: 'keep', x: h.x + 7, y: h.y + 7 } as Cmd)
    say(sim, { c: 'build', k: 'house', x: h.x, y: h.y })
    expect(sim.s.houses).toHaveLength(n)
  })
})

describe('walls', () => {
  const walled = (kind: 'wall' | 'palisade' = 'wall') => {
    const sim = open(FEUD), h = sim.keep(0)!, x0 = h.x - 5, x1 = h.x + 9, y0 = h.y - 3, y1 = h.y + 10
    rich(sim)
    // Clear the ground so that the ring is the same on every map.
    sim.s.trees.forEach((_, i) => (sim.s.trees[i] = -1))
    const s2 = new Sim(sim.run, sim.pack())
    say(s2, { c: 'build', k: 'gate', x: h.x + 1, y: y1 - 1 })
    say(s2, { c: 'build', k: 'tower', x: x1 - 1, y: y1 - 1 })
    for (const [x, y, u, v] of [[x0, y0, x1, y0], [x1, y0, x1, y1], [x1, y1, x0, y1], [x0, y1, x0, y0]]) say(s2, { c: 'line', k: kind, x, y, u, v })
    return { sim: s2, h, x0, x1, y0, y1 }
  }
  it('are drawn as a tight line', () => {
    const line = cells(3, 4, 9, 1)
    expect(line[0]).toEqual([3, 4])
    expect(line.at(-1)).toEqual([9, 1])
    for (let i = 1; i < line.length; i++) expect(Math.abs(line[i][0] - line[i - 1][0]) + Math.abs(line[i][1] - line[i - 1][1])).toBe(1)
  })
  it('keep strangers out and let friends through the gate', () => {
    const { sim, h, y1 } = walled(), fire = { x0: h.x + 2, y0: h.y + 6, x1: h.x + 2, y1: h.y + 6 }
    expect(sim.ways.route(h.x + 2, y1 + 5.5, 0, fire, 0.8, 0, 1)).toBeNull()
    expect(sim.ways.route(h.x + 2, y1 + 5.5, 0, fire, 0.8, 0, 0)).not.toBeNull()
  })
  it('carry archers, who get up through a tower or a gate', () => {
    const { sim, x0, y0 } = walled(), bow = sim.s.units.find((u) => u.own === 0 && u.k === 'bow')!
    say(sim, { c: 'go', ids: [bow.id], x: x0 + 0.5, y: y0 + 0.5, l: 1 })
    pass(sim, 40)
    const u = sim.unit(bow.id)!
    expect([u.l, Math.floor(u.x), Math.floor(u.y)]).toEqual([1, x0, y0])
    expect(sim.reach(u)).toBe(8.5)
    say(sim, { c: 'go', ids: [bow.id], x: x0 + 3.5, y: y0 + 4.5 })
    pass(sim, 20)
    expect(sim.unit(bow.id)!.l).toBe(0)
  })
  it('fall to rams, and are climbed with ladders', () => {
    const w = walled(), front = w.y1 + 5
    let ram = place(w.sim, 1, 'ram', w.h.x + 2, front)
    say(ram, { c: 'storm', ids: ram.s.units.filter((u) => u.own === 1 && u.k === 'ram').map((u) => u.id), own: 0 }, 1)
    pass(ram, 70)
    expect(ram.s.houses.filter((b) => ['gate', 'wall', 'tower'].includes(b.k)).length).toBeLessThan(w.sim.s.houses.filter((b) => ['gate', 'wall', 'tower'].includes(b.k)).length)
    // Nobody is home this time.
    w.sim.s.units = w.sim.s.units.filter((u) => u.own === 0 && u.k === 'lord')
    let sim = place(w.sim, 1, 'ladder', w.h.x - 2, front)
    for (let i = 0; i < 5; i++) sim = place(sim, 1, 'sword', w.h.x - 2 + i * 0.5, front + 1)
    say(sim, { c: 'storm', ids: sim.s.units.filter((u) => u.own === 1).map((u) => u.id), own: 0 }, 1)
    let top = false, ladder = false
    pass(sim, 60, () => ((top ||= sim.s.units.some((u) => u.own === 1 && u.l === 1)), (ladder ||= sim.s.houses.some((b) => b.lad > 0))))
    expect([ladder, top]).toEqual([true, true])
    // The lord alone is no match for five of them.
    expect(sim.s.lords[0].out).toBe(true)
  })
  it('protect who stands on them', () => {
    const { sim, x0, y0 } = walled(), shots = (l: number) => {
      const s = place(place(sim, 0, 'bow', l ? x0 + 0.5 : x0 - 2.5, y0 + 2.5, { l, ol: l }), 1, 'bow', x0 - 6, y0 + 2.5, { hp: 9999 }), me = s.s.units.at(-2)!.id
      for (let i = 0; i < 60; i++) s.step()
      return s.unit(me)?.hp ?? 0
    }
    expect(shots(1)).toBeGreaterThan(shots(0) + 5)
  })
  it('are mended for stone when nobody is around', () => {
    const { sim } = walled(), b = sim.s.houses.find((o) => o.k === 'tower')!, p = sim.s.lords[0], had = p.goods[ix('stone')]
    b.hp = 100
    say(sim, { c: 'mend' })
    expect(b.hp).toBe(BUILDINGS.tower.hp)
    expect(p.goods[ix('stone')]).toBeLessThan(had)
  })
  it('have soup at the gate', () => {
    const { sim, h, y1 } = walled(), s = place(sim, 1, 'spear', h.x + 2, y1 + 2)
    let soup = 0
    pass(s, 2, () => (soup += s.events.filter((e) => e.e === 'soup').length))
    expect(soup).toBe(1)
  })
})

describe('a siege', () => {
  it('recruits with gold, a weapon and a peasant', () => {
    const sim = open(), p = sim.s.lords[0], folk = sim.folk(0)
    say(sim, { c: 'recruit', k: 'bow' })
    expect(sim.folk(0)).toBe(folk)
    build(sim, 'barracks')
    say(sim, { c: 'recruit', k: 'bow' })
    expect([sim.folk(0), p.goods[ix('bows')]]).toEqual([folk - 1, 3])
    say(sim, { c: 'recruit', k: 'sword' })
    expect(sim.folk(0)).toBe(folk - 1)
  })
  it('comes in waves from where it was announced', () => {
    const sim = open(), from = sim.s.wave.from[0], gate = sim.land.entries[from]
    pass(sim, 211)
    const horde = sim.s.units.filter((u) => u.own === 1)
    expect(horde.length).toBeGreaterThan(4)
    expect(Math.hypot(horde[0].x - gate.x, horde[0].y - gate.y)).toBeLessThan(8)
  })
  it('can be called early, for gold', () => {
    const sim = open(), gold = sim.s.lords[0].gold
    say(sim, { c: 'dare' })
    expect(sim.s.lords[0].gold).toBeGreaterThan(gold + 100)
    pass(sim, 4)
    expect(sim.s.wave.n).toBe(1)
  })
  it('is lost with the lord', () => {
    const sim = open()
    pass(sim, 600)
    expect(sim.s.over).toMatchObject({ team: 1, how: 'fell' })
  })
  it('lets the dogs out, and in again', () => {
    const sim = open()
    rich(sim)
    build(sim, 'kennel')
    say(sim, { c: 'dogs' })
    expect(sim.s.units.filter((u) => u.k === 'dackl')).toHaveLength(6)
    say(sim, { c: 'dogs' })
    expect(sim.s.units.filter((u) => u.k === 'dackl')).toHaveLength(6)
    pass(sim, 41)
    expect(sim.s.units.filter((u) => u.k === 'dackl')).toHaveLength(0)
  })
  it('survives nonsense from the network', () => {
    const sim = open(FEUD), rng = dice(9), any = <T,>(xs: T[]) => xs[Math.floor(rng() * xs.length)]
    const junk = () => any([undefined, null, NaN, -1, 1e9, 0.5, '__proto__', 'wall', 'bow', 'constructor', [], {}, [1, 2, 'x'], 3, 7, 20, true])
    for (let i = 0; i < 4000; i++) {
      const c = any(['build', 'line', 'raze', 'mend', 'rest', 'recruit', 'go', 'storm', 'stop', 'muster', 'tax', 'ration', 'trade', 'dogs', 'dare', 'resignation'])
      sim.step([[i % 2, { c, k: junk(), x: junk(), y: junk(), u: junk(), v: junk(), id: junk(), ids: any([junk(), sim.s.units.map((u) => u.id)]), n: junk(), g: junk(), sell: junk(), own: junk(), t: junk(), l: junk() } as never]])
    }
    for (const u of sim.s.units) expect(Number.isFinite(u.x + u.y + u.hp)).toBe(true)
    for (const p of sim.s.lords) expect(p.goods.every((g) => Number.isFinite(g) && g >= 0) && p.gold >= 0).toBe(true)
  })
  it('is the same on two devices, also for somebody who comes later', () => {
    const a = open(FEUD, { level: 'hard' }), rng = dice(3)
    let b: Sim | null = null
    for (let i = 0; i < 9 * 600 && !a.s.over; i++) {
      const orders = [0, 1].flatMap((own) => think(a, own, 'hard', rng).map((c) => [own, c] as [number, Cmd]))
      const wire = JSON.parse(JSON.stringify(orders))
      a.step(orders)
      b?.step(wire)
      if (i === 3 * 600) b = new Sim(a.run, a.pack())
      if (b && i % 50 === 0) expect(b.sum()).toBe(a.sum())
    }
    expect(a.s.units.length).toBeGreaterThan(60)
    expect(pack(b!.s)).toBe(pack(a.s))
  })
  it('knows every unit and building', () => {
    for (const k of UNIT_IDS) expect(UNITS[k].hp).toBeGreaterThan(0)
    for (const k of BUILDING_IDS) expect(BUILDINGS[k].about.length).toBeGreaterThan(10)
  })
})

describe('the room', () => {
  const env = { now: 0, rng: () => 0.4 }
  const room = (names: string[], settings: object) => {
    let s = game.createRoom('ABCD', 'p0', 'P0') as FtState
    const say = (by: string, intent: object) => (s = game.reduce(s, { type: 'intent', by, intent: intent as never }, env) as FtState)
    names.forEach((n) => say(n, { type: 'join', name: n }))
    say('p0', { type: 'settings', settings })
    return { say, get s() { return s } }
  }
  it('shares one castle or gives everybody their own', () => {
    const sides = (names: string[], settings: object) => sidesFor(room(names, settings).s, env.rng).map((x) => `${x.ids.join('+') || (x.horde ? 'horde' : 'bot')}/${x.team}`).join(' ')
    expect(sides(['p1', 'p2'], { mode: 'hold' })).toBe('p0+p1+p2/0 horde/1')
    expect(sides([], { mode: 'feud', rivals: 0 })).toBe('p0/0 bot/1')
    expect(sides(['p1'], { mode: 'feud', rivals: 0 })).toBe('p0/0 p1/1')
    expect(sides(['p1'], { mode: 'feud', rivals: 1, allied: true })).toBe('p0/0 p1/0 bot/1')
    expect(sides(['p1', 'p2', 'p3'], { mode: 'feud', rivals: 3, allied: true })).toBe('p0/0 p1/1 p2/2 p3/3')
  })
  it('lets latecomers help, and copes when somebody has to go', () => {
    const r = room(['p1'], { mode: 'hold' })
    r.say('p0', { type: 'start' })
    r.say('p2', { type: 'join', name: 'Late' })
    expect(r.s.run!.sides[0].ids).toEqual(['p0', 'p1', 'p2'])
    r.say('p0', { type: 'kick', target: 'p1' })
    expect(r.s.run!.sides[0].ids).toEqual(['p0', 'p2'])
    r.say('p1', { type: 'report', n: 1, outcome: {} })
    expect(r.s.run!.phase).toBe('siege')
    r.say('p0', { type: 'report', n: 1, outcome: { team: 0, how: 'held', seconds: 5, waves: 5, tally: 'x' } })
    expect(r.s.run!.outcome).toMatchObject({ team: 0, how: 'held', waves: 5 })
  })
})
