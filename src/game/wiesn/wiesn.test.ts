import { describe, expect, it, vi } from 'vitest'
import { MemoryHub } from '../../net/memory'
import { ClientSession, HostSession } from '../../net/session'
import { deedAt, fits } from './act'
import type { Mind } from './bot'
import { decodeStep, decodeWorld, encodeStep, encodeWorld } from './codec'
import { game, GRACE_MS, takings } from './game'
import { type Body, newBody, R, topSpeed, walk, weightOf } from './move'
import { OUT_EURO, PRICE, Sim } from './sim'
import { ShiftRuntime, stepTemp } from './shift'
import { tentOf } from './tents'
import { type Input, noLoad, noOrder, type WzEvent, type WzIntent, type WzState, type WzView } from './types'

vi.setConfig({ testTimeout: 30_000 })
const dackl = tentOf('dackl')

/** A tent with one waiter and no guests, unless a test invites some. */
function quiet(crew = 1) {
  const sim = new Sim(dackl, 'regular', 1000, 7)
  sim.setCrew(Array.from({ length: crew }, (_, slot) => ({ slot, bot: false })))
  sim.s.lastGuest = 1e9
  sim.s.nextProsit = 1e9
  const w = sim.s.waiters[0], seen: WzEvent[] = []
  let presses = 0
  const run = (secs: number, act = false) => {
    if (act) presses++
    for (let i = 0; i < Math.round(secs * 30); i++) {
      sim.report(0, { x: w.x, y: w.y, vx: w.vx, vy: w.vy, dir: w.dir, act, presses, whistles: 0 }, 0)
      sim.step(1 / 30)
      seen.push(...sim.events())
    }
  }
  /** Stand in front of a station and look at it. */
  const goTo = (kind: Parameters<typeof dackl.of>[0], n = 0) => {
    const s = dackl.of(kind)[n]
    Object.assign(w, { x: s.x + 0.5, y: s.y + 1 + R, dir: Math.PI, v: 0, vx: 0, vy: 0 })
  }
  const toTable = (n: number) => Object.assign(w, { x: dackl.tables[n].x + 1.5, y: dackl.tables[n].y - R, dir: 0 })
  const tap = () => run(1 / 30, true)
  const guests = (n: number, want: Partial<ReturnType<typeof noOrder>>) =>
    Object.assign(sim.s.tables[n], { phase: 'order', size: 3, want: { ...noOrder(), ...want }, patience: 1, span: 60, rounds: 1, bill: 100 })
  const drunk = (x: number, y: number, mood = 'sing') => {
    sim.s.drunks.push({ id: 9, x, y, dir: 0, mood: mood as 'sing', kind: 1, tx: Math.floor(x), ty: Math.floor(y), left: 99, rage: 0, by: 0 })
    return sim.s.drunks.at(-1)!
  }
  return { sim, w, run, goTo, toTable, tap, guests, drunk, seen }
}

describe('at the bar and in the kitchen', () => {
  it('fills one Maß after the other while the button is held, up to ten', () => {
    const { w, run, goTo, sim } = quiet()
    goTo('T')
    run(1, true)
    expect(w.load.beer).toBe(2)
    run(6, true)
    expect(w.load.beer).toBe(10)
    expect(sim.s.taps[0].level).toBe(10)
    expect(sim.s.clean).toBe(34)
    expect(fits(w.load, 'brezn')).toBe(false)
  })
  it('needs a new barrel when the old one is empty: fetch, put, hammer', () => {
    const { w, run, goTo, sim, tap } = quiet()
    sim.s.taps[0].level = 0
    goTo('F')
    tap()
    expect(w.load.keg).toBe(1)
    goTo('T')
    tap()
    expect(sim.s.taps[0]).toEqual({ level: 0, fresh: true })
    expect(w.load.keg).toBe(0)
    run(1, true)
    expect(sim.s.taps[0].level).toBe(0)
    run(2.4, true)
    expect(sim.s.taps[0].level).toBe(20)
  })
  it('roasts Hendl, keeps them for a while, and burns them if nobody comes', () => {
    const { w, run, goTo, sim, tap } = quiet()
    goTo('K')
    tap()
    expect(sim.s.spits[0]).toMatchObject({ phase: 'roast', n: 4 })
    run(14)
    expect(sim.s.spits[0].phase).toBe('done')
    run(0.7, true)
    expect(w.load.hendl).toBe(2)
    run(18)
    expect(sim.s.spits[0].phase).toBe('burnt')
    run(1.3, true)
    expect(sim.s.spits[0].phase).toBe('cold')
  })
  it('passes things over the counter', () => {
    const { w, goTo, sim, tap } = quiet()
    w.load = { ...noLoad(), beer: 4, brezn: 2 }
    goTo('C')
    tap()
    expect(weightOf(w.load)).toBe(0)
    expect(sim.s.counters[0]).toMatchObject({ beer: 4, brezn: 2 })
    tap()
    expect(w.load).toMatchObject({ beer: 4, brezn: 2 })
    expect(weightOf(sim.s.counters[0])).toBe(0)
  })
  it('washes glasses, and has new ones sent for the broken', () => {
    const { w, run, goTo, sim, tap } = quiet()
    sim.s.clean = 0
    goTo('T')
    expect(deedAt(dackl, sim.s, w)).toBeNull() // no glass, no beer
    w.load.empty = 3
    goTo('S')
    tap()
    expect(sim.s.dirty).toBe(3)
    run(3)
    expect([sim.s.dirty, sim.s.clean]).toEqual([0, 3])
    sim.s.broken = 1
    run(5.2)
    expect(sim.s.clean).toBe(4)
  })
})

describe('at the tables', () => {
  it('hands over what was ordered, keeps the rest, and gets paid', () => {
    const { w, sim, toTable, tap, guests, seen } = quiet()
    guests(0, { beer: 3, hendl: 1 })
    w.load = { ...noLoad(), beer: 5, brezn: 1 }
    toTable(0)
    tap()
    expect(w.load).toMatchObject({ beer: 2, brezn: 1 })
    expect(sim.s.sales).toBe(3 * PRICE.beer)
    expect(sim.s.tables[0]).toMatchObject({ phase: 'order', want: { beer: 0, hendl: 1 } })
    w.load.hendl = 1
    tap()
    expect(sim.s.tables[0].phase).toBe('eat')
    expect(sim.s.streak).toBe(1)
    expect(seen.filter((e) => e.t === 'serve')).toHaveLength(2)
  })
  it('leaves empties and a tip, better for quick service, and the tip waits only so long', () => {
    const tipAfter = (wait: number) => {
      const { w, sim, run, toTable, tap, guests, goTo } = quiet()
      guests(0, { beer: 2 })
      run(wait)
      w.load.beer = 2
      toTable(0)
      tap()
      goTo('S')
      run(14)
      const t = sim.s.tables[0], tip = t.tip
      expect(t.empty).toBe(2)
      return { tip, sim, w, run, toTable, tap }
    }
    const quick = tipAfter(0), slow = tipAfter(45)
    expect(quick.tip).toBeGreaterThan(slow.tip)
    expect(slow.tip).toBeGreaterThan(0)
    quick.toTable(0)
    quick.run(0.1) // walking past is enough
    expect(quick.sim.s.tips).toBe(quick.tip)
    quick.tap()
    expect(quick.w.load.empty).toBe(2)
    slow.run(25)
    expect(slow.sim.s.tables[0].tip).toBe(0)
    expect(slow.sim.s.tips).toBe(0)
  })
  it('loses guests who wait too long, but never during Ein Prosit', () => {
    const { sim, run, guests, seen } = quiet()
    guests(0, { beer: 1 })
    sim.s.streak = 3
    sim.s.nextProsit = 0
    run(6.5)
    expect(sim.s.tables[0].patience).toBe(1)
    sim.s.nextProsit = 1e9
    run(62)
    expect(sim.s.tables[0].phase).toBe('free')
    expect(sim.s.streak).toBe(0)
    expect(seen.map((e) => e.t)).toEqual(expect.arrayContaining(['prosit', 'angry']))
  })
  it('seats nobody between dirty glasses', () => {
    const { sim, run } = quiet()
    sim.s.tables.forEach((t) => (t.empty = 1))
    sim.s.lastGuest = -9
    run(10)
    expect(sim.s.tables.every((t) => t.phase === 'free')).toBe(true)
    sim.s.tables[2].empty = 0
    run(3)
    expect(sim.s.tables[2].phase).not.toBe('free')
  })
})

describe('drunks', () => {
  const bump = (beer: number, v: number, away = false) => {
    const q = quiet()
    Object.assign(q.w, { x: 5, y: 3.5, v, vx: away ? -v : v, vy: 0 })
    q.w.load.beer = beer
    q.drunk(5.7, 3.5)
    q.run(1 / 30)
    return q
  }
  it('running into one costs a Maß or half of a big load, and leaves a puddle', () => {
    const few = bump(3, 3)
    expect(few.w.load.beer).toBe(2)
    const many = bump(9, 3)
    expect(many.w.load.beer).toBe(4)
    expect(many.sim.s.puddles).toHaveLength(1)
    expect(many.sim.s.broken).toBe(5)
    expect(many.w.stunned).toBe(true)
    expect(many.w.kx).toBeLessThan(0)
    expect(many.sim.result().deeds[0].spilled).toBe(5)
  })
  it('squeezing past slowly or walking away costs nothing', () => {
    expect(bump(9, 1).w.load.beer).toBe(9)
    expect(bump(9, 3, true).w.load.beer).toBe(9)
  })
  it('a puddle is slippery once, and does not breed', () => {
    const q = quiet()
    Object.assign(q.w, { x: 5, y: 3.5, v: 4, vx: 4, vy: 0 })
    q.w.load.beer = 6
    q.sim.s.puddles.push({ id: 1, x: 5, y: 3.5, wet: 1 })
    q.run(1 / 30)
    expect(q.w.load.beer).toBe(3)
    expect(q.sim.s.puddles).toHaveLength(1)
    expect(q.sim.s.puddles[0].wet).toBeLessThan(0.65)
    Object.assign(q.w, { v: 0, vx: 0, load: noLoad() })
    q.run(1)
    q.run(1, true)
    expect(q.sim.s.puddles).toHaveLength(0)
  })
  it('can be taken by the collar with free hands and thrown out for a reward', () => {
    const q = quiet()
    Object.assign(q.w, { x: 5, y: 3.5, dir: Math.PI / 2 })
    q.w.load.beer = 1
    const d = q.drunk(5.9, 3.5)
    q.tap()
    expect(q.w.drag).toBe(0)
    q.w.load.beer = 0
    q.tap()
    expect([q.w.drag, d.mood]).toEqual([9, 'held'])
    Object.assign(q.w, dackl.exits[0], { x: dackl.exits[0].x - 1 })
    q.run(0.1)
    expect(q.sim.s.drunks).toHaveLength(0)
    expect(q.sim.s.tips).toBe(OUT_EURO)
    expect(q.sim.result()).toMatchObject({ thrown: 1 })
    expect(q.w.drag).toBe(0)
  })
  it('go free when whoever held them is gone', () => {
    const q = quiet(2)
    Object.assign(q.w, { x: 5, y: 3.5, dir: Math.PI / 2 })
    const d = q.drunk(5.9, 3.5)
    q.tap()
    q.sim.setCrew([{ slot: 1, bot: false }])
    expect(d.mood).toBe('sway')
  })
  it('jump aside for a whistle, and the whistle needs its breath back', () => {
    const q = quiet()
    Object.assign(q.w, { x: 5, y: 3.5, dir: Math.PI / 2 })
    const d = q.drunk(6.2, 3.5), blow = (n: number) => q.sim.report(0, { ...q.w, act: false, presses: q.w.ack, whistles: n }, n - 1)
    blow(1)
    expect(d.mood).toBe('flee')
    q.run(1)
    expect(Math.abs(d.y - 3.5) + Math.max(0, d.x - 6.2)).toBeGreaterThan(0.9)
    blow(2)
    q.run(0.1)
    expect(q.seen.filter((e) => e.t === 'whistle')).toHaveLength(1)
    q.run(6)
    blow(3)
    q.run(0.1)
    expect(q.seen.filter((e) => e.t === 'whistle')).toHaveLength(2)
  })
  it('get rowdy when nobody cares for them, and calm down after a shove', () => {
    const q = quiet()
    const d = q.drunk(12, 7.5, 'sway')
    d.rage = 0.99
    q.run(1)
    expect(d.mood).toBe('rowdy')
    Object.assign(q.w, { x: d.x + 0.6, y: d.y })
    q.w.load.beer = 1
    q.run(0.1)
    expect(q.w.load.beer).toBe(0)
    expect(d.mood).toBe('sing')
  })
})

it('ten Maß are slow to carry, slower to stop', () => {
  const run = (weight: number) => {
    const b = newBody(3, 3.5), a = { tent: dackl, weight, dragging: false, crowd: [], mates: [], t: 0 }
    for (let i = 0; i < 60; i++) walk(b, { x: 1, y: 0 }, a)
    const v = b.vx, x = b.x
    for (let i = 0; i < 60; i++) walk(b, { x: 0, y: 0 }, a)
    return { v, stop: b.x - x }
  }
  expect(run(10).v).toBeLessThan(run(0).v * 0.65)
  expect(run(10).stop).toBeGreaterThan(run(0).stop)
  expect(topSpeed(0, true)).toBeLessThan(topSpeed(0, false))
})

describe('codec', () => {
  it('brings a full tent across in one packet', () => {
    const sim = new Sim(tentOf('wolpi'), 'wild', 180, 99), minds = new Map<number, Mind>(), bodies = new Map<number, Body>()
    sim.setCrew(Array.from({ length: 9 }, (_, slot) => ({ slot, bot: true })))
    let biggest = 0
    while (sim.s.t < 60_000) {
      for (const w of sim.s.waiters) stepTemp(sim.tent, sim, w.slot, minds, bodies)
      sim.step(1 / 30)
      biggest = Math.max(biggest, encodeWorld(3, sim.s).length)
    }
    expect(biggest).toBeLessThan(1100)
    const w = decodeWorld(encodeWorld(3, sim.s), 3)!
    expect([w.sales, w.tips, w.clean]).toEqual([sim.s.sales, sim.s.tips, sim.s.clean])
    w.waiters.forEach((p, i) => {
      expect(p.load).toEqual(sim.s.waiters[i].load)
      expect(p.x).toBeCloseTo(sim.s.waiters[i].x, 1)
    })
    w.tables.forEach((t, i) => expect(t.want).toEqual(sim.s.tables[i].want))
    expect(decodeWorld(encodeWorld(3, sim.s), 4)).toBeNull()
  })
  it('refuses everything else', () => {
    const good = encodeWorld(1, quiet().sim.s)
    for (let n = 0; n < good.length; n += 7) expect(decodeWorld(good.slice(0, n), 1)).toBeNull()
    expect(decodeStep(good, 1)).toBeNull()
    const s = { run: 1, slot: 2, epoch: 3, t: 4567, x: 1.23, y: 4.56, vx: -2, vy: 1.5, dir: 1, act: true, presses: 250, whistles: 3 }
    const d = decodeStep(encodeStep(s), 1)!
    expect(d).toMatchObject({ slot: 2, epoch: 3, t: 4567, x: 1.23, y: 4.56, vx: -2, vy: 1.5, act: true, presses: 250, whistles: 3 })
  })
})

describe('the room', () => {
  const env = { now: 1000, rng: () => 0.4 }
  const act = (s: WzState, by: string, intent: object, now = 1000) => game.reduce(s as never, { type: 'intent', by, intent: intent as never }, { ...env, now }) as unknown as WzState
  const open = (settings = {}) => {
    let s = game.createRoom('ABCD', 'h', 'Host') as unknown as WzState
    s = act(s, 'g', { type: 'join', name: 'Gast' })
    s = act(s, 'h', { type: 'settings', settings })
    return act(s, 'h', { type: 'start' })
  }
  it('hires everybody who is there, and temps', () => {
    const { run } = open({ helpers: 2, tent: 'hirsch' })
    expect(run!.crew.map((c) => [c.slot, c.bot])).toEqual([[0, false], [1, false], [2, true], [3, true]])
    expect(new Set(run!.crew.map((c) => c.look)).size).toBe(4)
    expect(run!.tent).toBe('hirsch')
  })
  it('gives latecomers an apron and never reuses a number', () => {
    let s = open()
    s = act(s, 'h', { type: 'kick', target: 'g' })
    s = act(s, 'x', { type: 'join', name: 'Spät' })
    s = act(s, 'y', { type: 'join', name: 'Später' })
    expect(s.run!.crew.map((c) => c.slot)).toEqual([0, 1, 2])
    expect(s.run!.crew.map((c) => c.id)).toEqual(['h', 'x', 'y'])
  })
  it('takes the report only from the host and only after closing time', () => {
    const s = open(), end = s.run!.endsAt, report = { sales: 800, tips: 55.4, served: 9, angry: 'x', deeds: { 0: { beer: 7 }, 77: { beer: 1 } } }
    expect(act(s, 'g', { type: 'report', report }, end)).toBe(s)
    expect(act(s, 'h', { type: 'report', report }, end - 5000)).toBe(s)
    const done = act(s, 'h', { type: 'report', report }, end)
    expect(done.run!.report).toMatchObject({ sales: 800, tips: 55, angry: 0, deeds: { 0: { beer: 7, tips: 0 } } })
    expect(Object.keys(done.run!.report!.deeds)).toEqual(['0', '1'])
    expect(done.best).toEqual({ 'dackl/regular/3': 855 })
  })
  it('closes by itself if the host never counts the money', () => {
    const s = open(), tick = (now: number) => game.reduce(s as never, { type: 'tick' }, { ...env, now }) as unknown as WzState
    expect(tick(s.run!.endsAt + GRACE_MS - 1)).toBe(s)
    expect(tick(s.run!.endsAt + GRACE_MS + 1).run!.phase).toBe('report')
  })
})

describe('two devices', () => {
  /** Host and guest with a wire between them that can lose packets, on one fake clock. */
  function hall(settings = {}, loss = 0) {
    const hub = new MemoryHub()
    let now = 50_000, seed = 3, kept: string | null = null
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    const state = game.createRoom('ABCD', 'h', 'Host') as unknown as WzState
    const host = new HostSession<never, never, never>(hub.join(), { me: 'h', state: state as never, epoch: 'e', now: () => now, rng: rnd, tickMs: 0 })
    const guest = new ClientSession<never, never>(hub.join(), { me: 'g', name: 'Gast', helloMs: 0, now: () => now })
    hub.flush()
    const send = (i: WzIntent) => host.send(i as never)
    send({ type: 'settings', settings })
    send({ type: 'start' })
    hub.flush()
    const view = (s: { getSnapshot(): { view: unknown } }) => s.getSnapshot().view as WzView
    const lossy = (rt: typeof host.rt) => ({ ...rt, fast: (b: Uint8Array) => void (rnd() >= loss && rt.fast(b)) })
    const boss = () => new ShiftRuntime(view(host).run!, { rt: lossy(host.rt), isHost: true, me: 'h', send, now: () => now, load: () => kept, save: (s) => (kept = s) })
    const visitor = () => new ShiftRuntime(view(guest).run!, { rt: lossy(guest.rt), isHost: false, me: 'g', send: () => {}, now: () => now })
    const w = { h: boss(), g: visitor(), host, guest, hub, view: () => view(host), boss, visitor }
    const go = (secs: number, a: Partial<Input> = {}, b: Partial<Input> = {}) => {
      const rest = { x: 0, y: 0, act: false, whistle: false }
      for (let i = 0; i < Math.round(secs * 60); i++) {
        now += 1000 / 60
        const v = view(host)
        w.h.setRun(v.run!, v.players.filter((p) => p.connected).map((p) => p.id))
        w.h.update(1 / 60, { ...rest, ...a })
        hub.flush()
        w.g.update(1 / 60, { ...rest, ...b })
        hub.flush()
      }
    }
    return { ...w, w, go }
  }
  it('see each other walk, even over a bad line', () => {
    const { w, go } = hall({}, 0.3)
    go(4.2)
    expect(w.g.body).not.toBeNull()
    const x = w.g.body!.x
    go(0.8, { x: -1 }, { x: 1 })
    go(0.5)
    expect(w.g.body!.x).toBeGreaterThan(x + 1.5)
    const slot = w.g.slot, there = w.h.waiters.get(slot)!, host = w.g.waiters.get(w.h.slot)!
    expect(Math.hypot(there.x - w.g.body!.x, there.y - w.g.body!.y)).toBeLessThan(0.1)
    expect(Math.hypot(host.x - w.h.body!.x, host.y - w.h.body!.y)).toBeLessThan(0.1)
  })
  it('the guest pours beer, and every press counts although packets get lost', () => {
    const { w, go } = hall({}, 0.3)
    go(4.2)
    const tap = w.g.tent.of('T')[0]
    Object.assign(w.g.body!, { x: tap.x + 0.5, y: tap.y + 1.4, dir: Math.PI })
    go(0.4)
    expect(w.g.deed?.verb).toBe('fill')
    go(2, {}, { act: true })
    expect(w.g.me!.load.beer).toBeGreaterThanOrEqual(3)
    expect(w.h.sim!.waiter(w.g.slot)!.load).toEqual(w.g.me!.load)
    const c = w.g.tent.of('C')[1]
    Object.assign(w.g.body!, { x: c.x + 0.5, y: c.y + 1.4 })
    go(0.4)
    for (const beers of [0, 3, 0]) {
      go(0.05, {}, { act: true })
      go(0.4)
      expect(Math.min(3, w.g.me!.load.beer)).toBe(beers)
    }
  })
  it('a shove on the host reaches the guest', () => {
    const { w, go } = hall()
    go(4.2)
    const sim = w.h.sim!, me = sim.waiter(w.g.slot)!, { x, y } = w.g.body!
    me.load.beer = 5
    sim.s.drunks.push({ id: 5, x: x + 1.6, y, dir: 0, mood: 'sing', kind: 1, tx: Math.floor(x + 1.6), ty: Math.floor(y), left: 99, rage: 0, by: 0 })
    go(0.1)
    go(0.9, {}, { x: 1 })
    expect(me.load.beer).toBeLessThan(5)
    expect(w.g.me!.knock).toBe(1)
    expect(w.g.body!.x).toBeLessThan(x + 1.2)
  })
  it('a reload on either side goes on where it stopped', () => {
    const { w, go, boss, visitor } = hall({ helpers: 1 })
    go(20)
    const sales = w.h.sim!.s.t, at = { ...w.g.body! }
    w.g.dispose()
    w.g = visitor()
    go(0.3)
    expect(Math.hypot(w.g.body!.x - at.x, w.g.body!.y - at.y)).toBeLessThan(0.5)
    w.h.dispose()
    w.h = boss()
    go(0.3)
    expect(w.h.sim!.s.t).toBeGreaterThan(sales)
    expect(w.h.sim!.s.waiters).toHaveLength(3)
    expect(w.g.world!.t).toBeGreaterThan(sales)
  })
  it('a whole shift, played by nobody but the temps\' brains, ends with a report for both', () => {
    const { w, go, view, guest, host } = hall({ minutes: 2 })
    w.h.autopilot = w.g.autopilot = true
    go(50)
    host.send({ type: 'skip' } as never)
    go(1.5)
    const { run } = view()
    expect(run!.phase).toBe('report')
    expect(takings(run!.report!)).toBeGreaterThan(100)
    expect(run!.report!.deeds[1].beer).toBeGreaterThan(0)
    expect((guest.getSnapshot().view as unknown as WzView).run!.report).toEqual(run!.report)
  })
})
