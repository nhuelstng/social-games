import { describe, expect, it } from 'vitest'
import { MemoryHub } from '../../net/memory'
import { ClientSession, HostSession, type Session } from '../../net/session'
import { newMind, think as thinkOn } from './bot'
import { drawItem, DRIVERS, homeOf, ITEMS, LOST, VEHICLES, vehicle } from './catalog'
import { decodeKart, decodeSnapshot, encodeKart, encodeSnapshot, type Snapshot } from './codec'
import { COUNTDOWN_MS, createKartRoom, localsFor, missing, reduce, STRAGGLER_MS, stragglerMs, teamPoints } from './kart'
import { DT, flyingStart, gridKart as gridOn, type Input, type Kart, mount, type Road, spinOut, step as stepOn, TIERS, wrapA } from './physics'
import { RaceRuntime } from './race'
import { HostRace, PUDDLE, type RaceEvent, SHOT_TYPES, toNet } from './sim'
import { drive, LINES } from './badnet'
import { humanLap } from './human'
import { MAPS, trackOf } from './maps'
import { HALF, Track } from './track'
import type { KartIntent, KartState, KartView, Team } from './types'

// Everything here runs on the first map; what holds for every map is in maps.test.ts.
const T = trackOf('alm')
const spotAt = T.spotAt.bind(T), wrapS = T.wrapS.bind(T), progress = T.progress.bind(T)
const gridKart = (slot: number) => gridOn(T, slot)
const step = (k: Kart, i: Input, r: Omit<Road, 'track'>, dt?: number) => stepOn(k, i, { track: T, ...r }, dt)

const GO: Input = { steer: 0, drift: false, gas: true, brake: false }
const env = { now: 1000, rng: () => 0.42 }
const act = (s: KartState, by: string, intent: KartIntent, now = 1000) => reduce(s, { type: 'intent', by, intent }, { ...env, now })
const room = (n = 1) => {
  let s = createKartRoom('ABCD', 'h', 'Host')
  for (let i = 1; i < n; i++) s = act(s, `c${i}`, { type: 'join', name: `C${i}` })
  return s
}

describe('course', () => {
  it('is chosen by the host and stays put once the race is on', () => {
    let s = act(room(2), 'c1', { type: 'settings', settings: { map: 'rauhnacht' } })
    expect(s.settings.map).toBe('alm')
    s = act(s, 'h', { type: 'settings', settings: { map: 'rauhnacht' } })
    s = act(s, 'h', { type: 'settings', settings: { map: 'moon' as never } })
    s = act(s, 'h', { type: 'start' })
    expect(s.race!.map).toBe('rauhnacht')
    expect(act(s, 'h', { type: 'settings', settings: { map: 'alm' } }).race!.map).toBe('rauhnacht')
  })
  it('falls back to the first one in rooms saved without a course', () => {
    const { map: _, ...settings } = room(2).settings
    const s = act({ ...room(2), settings: settings as KartState['settings'] }, 'h', { type: 'start' })
    expect(s.race!.map).toBe('alm')
    expect(trackOf(undefined)).toBe(trackOf('alm'))
  })
})

describe('driving', () => {
  const road = { ms: 0, stats: vehicle('tub').stats, flowers: 0 }
  const run = (k = gridKart(0), secs: number, f: (t: number) => Input) => {
    const seen = new Set<string>()
    for (let t = 0; t < secs; t += DT) step(k, f(t), road).forEach((m) => seen.add(m))
    return { k, seen }
  }
  it('steers right for positive input', () => {
    const { k } = run(gridKart(0), 1.2, () => ({ steer: 1, drift: false, gas: true, brake: false }))
    expect(k.lat).toBeGreaterThan(gridKart(0).lat + 0.5)
  })
  it('rewards a long drift with bells and a boost', () => {
    const k = gridKart(0)
    k.v = 26
    const { seen } = run(k, TIERS[0] + 0.28, (t) => ({ steer: t < 0.1 ? 0.5 : -0.95, drift: true, gas: true, brake: false }))
    expect(seen).toContain('hop')
    expect(seen).toContain('bell1')
    expect(step(k, { steer: 0, drift: false, gas: true, brake: false }, road)).toContain('boost')
    expect(k.boost).toBeGreaterThan(0.5)
  })
  it('drifting pays for a person who reacts late and only has keys', () => {
    const laps = MAPS.flatMap((m) => {
      const bare = new Track({ ...m, soft: [], holes: [], open: [], wide: [], specials: [] })
      return (['tub', 'cheese', 'swan'] as const).map((v) => ({ plain: humanLap(bare, vehicle(v).stats, false), drift: humanLap(bare, vehicle(v).stats, true) }))
    })
    const sum = (f: (x: (typeof laps)[number]) => number) => laps.reduce((n, x) => n + f(x), 0)
    expect(sum((x) => x.drift.secs)).toBeLessThan(sum((x) => x.plain.secs) * 0.98)
    expect(laps.filter((x) => x.drift.secs < x.plain.secs).length / laps.length).toBeGreaterThan(0.85)
    // Most drifts stay clear of the fence and ring at least one bell.
    expect(sum((x) => x.drift.fence)).toBeLessThan(sum((x) => x.drift.drifts) * 0.6)
    expect(sum((x) => x.drift.bells[0])).toBeGreaterThan(sum((x) => x.drift.drifts) * 0.7)
  })
  it('a drift turns tighter than the wheel alone, and against it the kart runs all but straight', () => {
    for (const { id, stats } of VEHICLES) {
      const turned = (steer: number, drift: boolean) => {
        const k = { ...gridKart(0), v: 26, drift: drift ? (1 as const) : (0 as const), steer }, from = k.dir
        for (let t = 0; t < 0.3; t += DT) step(k, { steer, drift, gas: true, brake: false }, { ms: 0, stats, flowers: 0 })
        return -wrapA(k.dir - from)
      }
      expect(turned(1, true), id).toBeGreaterThan(turned(1, false))
      expect(turned(0, true), id).toBeLessThan(turned(1, false) * 0.6)
      expect(Math.abs(turned(-1, true)), id).toBeLessThan(0.05)
    }
  })
  it('slows on grass, spins on a hit, and shrugs hits off with an Edelweiß', () => {
    const k = gridKart(0)
    k.v = 26
    spinOut(k)
    run(k, 1, () => ({ steer: 0, drift: false, gas: true, brake: false }))
    expect(k.v).toBeLessThan(10)
    const star = { ...gridKart(0), star: 5 }
    spinOut(star)
    expect(star.spin).toBe(0)
  })
  it('keeps vehicles within a few percent of each other', () => {
    // On a bare road: which of them meets a rolling bale is luck.
    const T = new Track({ ...trackOf('alm').def, soft: [], specials: trackOf('alm').def.specials.slice(0, 1) })
    const times = VEHICLES.map((v) => {
      const k = gridKart(0), m = newMind(() => 0.5)
      let t = 0
      for (; k.lap < 4; t += DT) stepOn(k, thinkOn(T, k, m, t * 1000, 'wild', () => 0.5), { track: T, stats: v.stats, ms: t * 1000, flowers: 0 })
      return t
    })
    expect(Math.max(...times) / Math.min(...times)).toBeLessThan(1.04)
  })
  it('only drives while you accelerate, and rolls to a stop without', () => {
    const still = run(gridKart(0), 3, () => ({ steer: 0, drift: false, gas: false, brake: false })).k
    expect(still.v).toBe(0)
    const { k } = run(gridKart(0), 3, () => ({ steer: 0, drift: false, gas: true, brake: false }))
    expect(k.v).toBeGreaterThan(20)
    run(k, 1, () => ({ steer: 0, drift: false, gas: false, brake: false }))
    expect(k.v).toBeGreaterThan(8) // rolls on for a while
    run(k, 5, () => ({ steer: 0, drift: false, gas: false, brake: false }))
    expect(k.v).toBe(0)
  })
  it('never steers for you: hands off the wheel means straight on, into the fence', () => {
    const k = gridKart(0), from = k.dir
    let touched = 0, secs = 0
    for (; secs < 40 && !touched; secs += DT) {
      if (step(k, { steer: 0, drift: false, gas: true, brake: false }, road).length) touched = secs
      if (Math.abs(k.lat) < HALF + 1) expect(k.dir).toBeCloseTo(from, 9)
    }
    // Leaning on the fence is no way to get round.
    const t0 = progress(k)
    for (let t = 0; t < 20; t += DT) step(k, { steer: 0, drift: false, gas: true, brake: false }, road)
    expect((progress(k) - t0) / 20).toBeLessThan(13)
  })
  it('keeps the nose still while leaning on the fence, forwards and the wrong way round', () => {
    for (const turn of [0, Math.PI]) {
      const k = gridKart(0)
      k.dir += turn
      let last = 0, wobbles = 0, touched = 0, knocks = 0
      for (let t = 0; t < 12; t += DT) {
        const yaw = k.dir + k.slip
        knocks += step(k, { steer: 1, drift: false, gas: true, brake: false }, road).filter((m) => m === 'fence').length
        if (Math.abs(k.lat) < HALF + 1.5) continue
        touched++
        const d = wrapA(k.dir + k.slip - yaw)
        if (d * last < 0 && Math.min(Math.abs(d), Math.abs(last)) > 0.01) wobbles++
        last = d
      }
      expect(touched).toBeGreaterThan(300)
      expect(wobbles).toBeLessThan(3)
      expect(knocks).toBeLessThan(4)
    }
  })
})

describe('packets', () => {
  it('round-trips a kart, also before the start', () => {
    const k = { ...toNet({ ...gridKart(3), v: 27.31, slip: -0.4, drift: -1 as const, boost: 1, steer: -0.5, lap: 2 }, -4200, 250) }
    const d = decodeKart(encodeKart(7, 5, k, T.len), 7, T.len)!
    expect(d.racer).toBe(5)
    for (const f of ['t', 'drift', 'boosting', 'spinning', 'air', 'lap', 'epoch', 'tier'] as const) expect(d[f]).toBe(k[f])
    for (const f of ['x', 'y', 'z', 'dir', 'v', 'slip', 's', 'steer'] as const) expect(d[f]).toBeCloseTo(k[f], 1)
    expect(decodeKart(encodeKart(7, 5, k, T.len), 8, T.len)).toBeNull()
    // On the hook, with every tier of bells.
    for (const hung of [true, false]) for (const tier of [0, 1, 2, 3]) expect(decodeKart(encodeKart(7, 5, { ...k, hung, tier }, T.len), 7, T.len)).toMatchObject({ hung, tier })
  })
  it('round-trips a full snapshot of twelve in under a kilobyte and rejects junk', () => {
    const h = new HostRace(T, Array.from({ length: 12 }, (_, i) => ({ id: `bot:${i}`, name: 'x', bot: true, driver: DRIVERS[i].id, vehicle: VEHICLES[i].id })), 'wild', 9, () => {})
    for (let n = 0; n < 60 * 30; n++) h.step((n * 1000) / 60, {})
    h.slots[2].guard = 9
    h.slots[1].ride = 3
    const s = h.snapshot()
    const b = encodeSnapshot(1, s, T.len)
    expect(b.length).toBeLessThan(1000)
    const d = decodeSnapshot(b, 1, T.len) as Snapshot
    expect(d.slots.map((x) => [x.item, x.uses, x.flowers, x.rolling, x.hostDriven, x.guard, x.ride])).toEqual(s.slots.map((x) => [x.item, x.uses, x.flowers, x.rolling, x.hostDriven, x.guard, x.ride]))
    expect(d.shots.map((x) => [x.id, x.type])).toEqual(s.shots.map((x) => [x.id, x.type]))
    expect(d.news.map((x) => ({ ...x, t0: 0 }))).toEqual(s.news.map((x) => expect.objectContaining({ ...x, t0: 0 })))
    expect(d.boxes).toEqual(s.boxes)
    expect(d.flowers).toEqual(s.flowers)
    expect(decodeSnapshot(b.slice(0, 40), 1, T.len)).toBeNull()
    expect(decodeSnapshot(new Uint8Array(0), 1, T.len)).toBeNull()
  })
})

describe('items', () => {
  const race = (n = 4) => {
    const events: RaceEvent[] = []
    const h = new HostRace(T, Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: 'x', bot: false, driver: DRIVERS[i].id, vehicle: 'tub' as const })), 'normal', 3, (e) => events.push(e))
    const put = (i: number, s: number, lat = 0, v = 0) => {
      const p = spotAt(s, lat)
      Object.assign(h.slots[i].kart, { x: p.x, y: p.y, z: p.z, dir: Math.atan2(p.tx, p.tz), s: wrapS(s), lat, lap: 1, v })
      Object.assign(h.slots[i], { heard: 1e12, net: toNet(h.slots[i].kart, h.ms < 0 ? 1000 : h.ms, h.slots[i].epoch) })
    }
    const give = (i: number, id: string) => Object.assign(h.slots[i], { item: ITEMS.findIndex((x) => x.id === id), uses: 1 })
    const go = (secs: number, from = 1000) => {
      for (let t = 0; t < secs; t += DT) h.step(from + t * 1000, {})
    }
    return { h, events, put, give, go }
  }
  const hits = (e: RaceEvent[]) => e.filter((x) => x.t === 'hit').map((x) => x.r)

  it.each([['knoedel', 1], ['wurst', 1], ['brezn', 1], ['glocke', 1]] as const)('%s hits the kart ahead, not the thrower', (id, target) => {
    const { h, events, put, give, go } = race(3)
    put(0, 40), put(1, 50), put(2, 400)
    give(0, id)
    go(0.05)
    h.use(0, false)
    go(2, 1050)
    expect(hits(events)).toEqual([target])
  })
  it.each(['knoedel', 'wurst', 'brezn', 'filzl'])('%s thrown back hits the kart behind, not the one ahead', (id) => {
    const { h, events, put, give, go } = race(3)
    put(0, 60), put(1, 70), put(2, 45)
    give(0, id)
    go(0.05)
    h.use(0, true)
    go(2, 1050)
    expect(hits(events)).toEqual([2])
  })
  it('a Brezn thrown back catches up with the thrower, however fast they are', () => {
    for (const v of [0, 25, 38]) {
      const { h, put, give } = race(2)
      let s = 90, t = 1000 // no boxes for the next 200 m
      put(0, s, 0, v), put(1, 700)
      give(0, 'brezn')
      h.step(t, {})
      h.use(0, true)
      let least = 0
      for (let q = 0; q < 6; q += DT) {
        put(0, (s += v * DT), 0, v)
        h.step((t += DT * 1000), {})
        const b = h.snapshot().shots[0]
        if (b) least = Math.min(least, T.gapS(h.slots[0].kart.s, T.locate(b.x, b.z).s))
        if (h.slots[0].item >= 0) break
      }
      expect(least).toBeLessThan(-15)
      expect(ITEMS[h.slots[0].item]?.id, `at ${v} m/s`).toBe('brezn')
    }
  })
  it('mustard thrown ahead flies as a pot and is a puddle where it lands', () => {
    const { h, put, give, go } = race(2)
    put(0, 40), put(1, 700)
    give(0, 'senf')
    go(0.05)
    h.use(0, true)
    go(0.3, 1050)
    expect(h.snapshot().shots.map((x) => SHOT_TYPES[x.type])).toEqual(['haferl'])
    go(0.6, 1350)
    const [lies, ...more] = h.snapshot().shots
    expect([SHOT_TYPES[lies.type], more.length]).toEqual(['senf', 0])
    expect(T.gapS(40, T.locate(lies.x, lies.z, 60).s)).toBeGreaterThan(25)
  })
  it('a Maß thrown back foams those behind, the Goaßl looks behind first', () => {
    const { h, put, give, go } = race(4)
    put(0, 100), put(1, 20), put(2, 200), put(3, 300)
    give(0, 'mass')
    go(0.05)
    h.use(0, true)
    expect(h.slots.map((s) => s.foam > 0)).toEqual([false, true, false, false])
    give(0, 'goassl'), give(1, 'wurst'), give(2, 'filzl')
    h.use(0, true)
    expect(ITEMS[h.slots[0].item].id).toBe('wurst')
  })
  it('a sausage skin spins whoever drives over it and costs three flowers', () => {
    const { h, events, put, give, go } = race(2)
    put(0, 60), put(1, 40, 0, 25)
    give(0, 'haut')
    h.slots[1].flowers = 5
    go(0.05)
    h.use(0, false)
    go(1.2, 1050)
    expect(hits(events)).toEqual([1])
    expect(h.slots[1].flowers).toBe(2)
    expect(h.snapshot().shots.length).toBe(3) // the lost flowers lie on the road
  })
  it('a Brezn comes back to the thrower once, then stays gone', () => {
    const { h, put, give } = race(2)
    let s = 90, t = 1000 // no boxes for the next 200 m
    const drive = (secs: number) => {
      for (let q = 0; q < secs; q += DT) {
        put(0, (s += 25 * DT))
        h.step((t += DT * 1000), {})
      }
    }
    put(1, 700)
    give(0, 'brezn')
    drive(0.05)
    h.use(0, false)
    drive(3)
    expect(ITEMS[h.slots[0].item]?.id).toBe('brezn')
    h.use(0, false)
    drive(3)
    expect(h.slots[0].item).toBe(-1)
  })
  it('the brass band marches past everyone to the leader', () => {
    const { h, events, put, give, go } = race(4)
    put(0, 20), put(1, 60), put(2, 100), put(3, 300)
    give(0, 'blasmusi')
    go(0.05)
    h.use(0, false)
    go(9, 1050)
    expect(hits(events)).toEqual([3])
  })
  it('a Maß foams only those ahead; Edelweiß protects', () => {
    const { h, events, put, give, go } = race(4)
    put(0, 100), put(1, 20), put(2, 200), put(3, 300)
    h.slots[3].star = 5
    give(0, 'mass')
    go(0.05)
    h.use(0, false)
    expect(h.slots.map((s) => s.foam > 0)).toEqual([false, false, true, false])
    expect(h.hit(3, 'knoedel', 0)).toBe(false)
    expect(hits(events)).toEqual([])
  })
  it('three beer mats fly one by one, and never come back off the fence', () => {
    const { h, events, put, give, go } = race(3)
    put(0, 40), put(1, 62), put(2, 400)
    give(0, 'filzl')
    h.slots[0].uses = 3
    go(0.05)
    h.use(0, false)
    expect(h.slots[0]).toMatchObject({ uses: 2 })
    go(1, 1050)
    expect(hits(events)).toEqual([1])
    // Thrown square at the fence it is gone, where a Knödel would bounce.
    h.slots[0].kart.dir += Math.PI / 2
    h.use(0, false)
    expect(h.snapshot().shots.filter((x) => x.type === 6)).toHaveLength(1)
    go(0.8, 2100)
    expect(h.snapshot().shots.filter((x) => x.type === 6)).toHaveLength(0)
    expect(h.slots[0].item).toBeGreaterThanOrEqual(0)
  })
  it('three cockerels run about ahead of the thrower and stay on the road', () => {
    const { h, put, give, go } = race(2)
    put(0, 40), put(1, 700)
    give(0, 'hendl')
    go(0.05)
    h.use(0, false)
    expect(h.snapshot().shots).toHaveLength(3)
    for (let q = 0; q < 10; q++) {
      go(1, 1050 + q * 1000)
      for (const x of h.snapshot().shots) expect(Math.abs(T.locate(x.x, x.z).lat)).toBeLessThan(HALF)
    }
    const at = T.locate(h.snapshot().shots[0].x, h.snapshot().shots[0].z).s
    expect(at).toBeGreaterThan(60)
  })
  it('the Wachdackl bites off one hit and is gone', () => {
    const { h, events, put, give, go } = race(2)
    put(0, 40), put(1, 700)
    give(0, 'dackel')
    go(0.05)
    h.use(0, false)
    expect(h.snapshot().slots[0].guard).toBe(true)
    expect(h.hit(0, 'wurst', 1)).toBe(false)
    expect(events.at(-1)).toMatchObject({ t: 'guard', r: 0, by: 1 })
    expect(h.snapshot().slots[0].guard).toBe(false)
    go(3, 1050)
    expect(h.hit(0, 'wurst', 1)).toBe(true)
  })
  it('mustard slows whoever is in it, and nobody spins', () => {
    const slow = (mustard: boolean) => {
      const { h, events, put, give, go } = race(2)
      put(0, 60), put(1, 40)
      h.racers[1] = { ...h.racers[1], bot: true }
      give(0, 'senf')
      go(0.05)
      if (mustard) h.use(0, false)
      const k = h.slots[1].kart, input = { steer: 0, drift: false, gas: true, brake: false }
      Object.assign(k, { v: 26 })
      // The host tells a kart that it stands in mustard by where the puddle is.
      const puddles = h.snapshot().shots.map((x) => ({ x: x.x, z: x.z }))
      for (let t = 0; t < 1; t += DT) stepOn(k, input, { track: T, stats: vehicle('tub').stats, ms: 0, flowers: 0, sticky: puddles.some((p) => Math.hypot(p.x - k.x, p.z - k.z) < PUDDLE) })
      expect(hits(events)).toEqual([])
      return k.v
    }
    expect(slow(true)).toBeLessThan(slow(false) - 1.5)
  })
  it('Fingerhakln pulls the next one ahead back and you forward', () => {
    const { h, events, put, give, go } = race(3)
    put(0, 40, 0, 20), put(1, 80, 0, 24), put(2, 400, 0, 24)
    h.slots[0].hostDriven = h.slots[1].hostDriven = true
    give(0, 'hakl')
    h.use(0, false)
    expect(events.at(-1)).toMatchObject({ t: 'pull', r: 1, by: 0 })
    expect(h.slots[1].kart.v).toBe(12)
    expect(h.slots[0].kart.boost).toBeGreaterThan(1.5)
    // Nobody within reach: only a small push.
    put(1, 200)
    go(0.05)
    Object.assign(h.slots[0].kart, { boost: 0 })
    give(0, 'hakl')
    h.use(0, false)
    expect(events.at(-1)).toMatchObject({ t: 'pull', r: -1, by: 0 })
    expect(h.slots[0].kart.boost).toBeLessThan(1)
  })
  it('the Goaßl takes the item of the next one ahead, and stays with you if nobody has one', () => {
    const { h, events, put, give } = race(3)
    put(0, 40), put(1, 80), put(2, 400)
    give(0, 'goassl')
    h.use(0, false)
    expect(events.at(-1)).toMatchObject({ t: 'snatch', r: -1, by: 0 })
    expect(ITEMS[h.slots[0].item].id).toBe('goassl')
    give(1, 'wurst')
    give(2, 'filzl')
    h.use(0, false)
    expect(events.at(-1)).toMatchObject({ t: 'snatch', r: 1, by: 0, item: 'wurst' })
    expect(h.slots.map((q) => ITEMS[q.item]?.id)).toEqual(['wurst', undefined, 'filzl'])
  })
  it('costs two flowers to go over the edge, once', () => {
    const { h, put, go } = race(2)
    put(0, 40), put(1, 700)
    h.slots[0].flowers = 5
    go(0.05)
    const n = (t: number, hung: boolean) => h.receive(0, { ...toNet({ ...h.slots[0].kart, sunk: hung ? 1 : 0 }, t, h.slots[0].epoch) })
    n(2000, true), n(2050, true), n(2100, true)
    expect(h.slots[0].flowers).toBe(3)
    expect(h.hit(0, 'wurst', 1)).toBe(false)
    n(2150, false), n(2200, true)
    expect(h.slots[0].flowers).toBe(1)
  })
  it('gives the strong stuff to the back of the field', () => {
    const count = (place: number) => {
      const c: Record<string, number> = {}
      for (let i = 0; i < 500; i++) { const x = drawItem(place, i / 500); c[x] = (c[x] ?? 0) + 1 }
      return c
    }
    expect(count(0).blasmusi).toBeUndefined()
    expect(count(0).edelweiss).toBeUndefined()
    expect(count(0).foehn).toBeUndefined()
    expect(count(1).foehn).toBeGreaterThan(count(0.5).foehn * 2)
    expect(count(0).haut).toBeGreaterThan(count(0.5).haut * 2)
    // Nobody at the back gets what only helps in front.
    for (const id of ['haut', 'senf', 'dackel']) expect(count(1)[id]).toBeUndefined()
  })
  it('gives the Radi only to those who lost touch, and less to the last one the closer they are', () => {
    const many = (place: number, gap: number, id: string) => Array.from({ length: 1000 }, (_, i) => drawItem(place, i / 1000, gap)).filter((x) => x === id).length
    expect(many(1, 200, 'radi')).toBeGreaterThan(120)
    expect(many(1, LOST - 1, 'radi')).toBe(0)
    expect(many(0.5, 300, 'radi')).toBe(0)
    expect(many(1, 5, 'edelweiss')).toBeLessThan(many(1, 200, 'edelweiss') / 3)
    expect(ITEMS.map((x) => homeOf(x.id)).sort()).toEqual(expect.arrayContaining([0, 1, 2]))
  })
  it('a skin thrown ahead flies over whoever is close and lies in front of them', () => {
    const { h, events, put, give, go } = race(3)
    put(0, 40), put(1, 50), put(2, 700)
    give(0, 'haut')
    go(0.05)
    h.use(0, true)
    go(0.4, 1050)
    expect(h.snapshot().shots[0].y).toBeGreaterThan(spotAt(50, 0).y + 1)
    go(1, 1450)
    expect(hits(events)).toEqual([])
    const lies = h.snapshot().shots[0]
    expect(T.gapS(40, T.locate(lies.x, lies.z, 60).s)).toBeGreaterThan(25)
    put(1, 40 + 29, 0, 20)
    go(0.1, 2450)
    expect(hits(events)).toEqual([1])
  })
  it('the Radi: nothing stops you, whoever is in the way spins, and it ends before the leader', () => {
    const { h, events, give } = race(3)
    h.slots.forEach((q, i) => {
      const s = [20, 60, 170][i], p = spotAt(s, 0)
      Object.assign(q.kart, { x: p.x, y: p.y, z: p.z, dir: Math.atan2(p.tx, p.tz), s, lat: 0, lap: 1, v: i === 2 ? 27 : 0 })
      q.hostDriven = i === 0
      q.heard = 1e12
      q.net = i ? toNet(q.kart, 1000, q.epoch) : null
    })
    give(0, 'radi')
    h.use(0, false)
    expect(h.hit(0, 'wurst', 1)).toBe(false)
    expect(h.snapshot().slots[0].ride).toBe(true)
    const from = T.progress(h.slots[0].kart)
    let t = 1000, secs = 0
    while (h.slots[0].ride > 0 && secs < 10) h.step((t += DT * 1000), {}), (secs += DT)
    expect(secs).toBeGreaterThan(5)
    expect(secs).toBeLessThan(7)
    expect(T.progress(h.slots[0].kart) - from).toBeGreaterThan(200)
    expect(events.find((e) => e.t === 'hit')).toMatchObject({ r: 1, kind: 'radi', by: 0 })
  })
  // One test per course: all in one take too long on the build server.
  it.each(MAPS.map((m) => m.id))('the Radi carries you round %s, road or no road, without a fall or a jump', (id) => {
    const track = trackOf(id)
    for (const steer of [-1, 0, 1])
      for (let f = 0; f < 1; f += 0.043) {
        const k = { ...gridKart(0), ...(({ x, y, z, tx, tz }) => ({ x, y, z, dir: Math.atan2(tx, tz) }))(track.at(f)), s: f * track.len, lat: 0, lap: 1, v: 25 }
        mount(k, 4)
        let secs = 0, last = { ...k }
        for (; k.ride > 0 && secs < 12; secs += DT, last = { ...k }) {
          expect(stepOn(k, { steer, drift: false, gas: true, brake: false }, { track, stats: VEHICLES[0].stats, flowers: 0, ms: secs * 1000 }), id).toEqual([])
          expect(Math.hypot(k.x - last.x, k.z - last.z), `${id} at ${(k.s / track.len).toFixed(3)}`).toBeLessThan(1.3)
        }
        expect(secs, `${id} from ${f.toFixed(3)}`).toBeLessThan(9)
        expect(k.sunk).toBe(0)
        // And comes down on something.
        const down: string[] = []
        for (let q = 0; q < 0.6; q += DT) down.push(...stepOn(k, { steer: Math.max(-1, Math.min(1, 3 * wrapA(k.dir - track.along(track.wrapS(k.s + 8), k.lat)))), drift: false, gas: true, brake: false }, { track, stats: VEHICLES[0].stats, flowers: 0, ms: (secs + q) * 1000 }))
        expect(down.filter((x) => x === 'fall' || x === 'splash'), `${id}, down at ${(k.s / track.len).toFixed(3)}, steering ${steer}`).toEqual([])
      }
  })
})

describe('items in teams', () => {
  const race = (sides: Team[]) => {
    const events: RaceEvent[] = []
    const h = new HostRace(T, sides.map((team, i) => ({ id: `p${i}`, name: 'x', bot: false, driver: DRIVERS[i].id, vehicle: 'tub' as const, team })), 'normal', 3, (e) => events.push(e))
    const put = (i: number, s: number) => {
      const p = spotAt(s, 0)
      Object.assign(h.slots[i].kart, { x: p.x, y: p.y, z: p.z, dir: Math.atan2(p.tx, p.tz), s: wrapS(s), lat: 0, lap: 1, v: 0 })
      Object.assign(h.slots[i], { heard: 1e12, net: toNet(h.slots[i].kart, 1000, h.slots[i].epoch) })
    }
    const go = (secs: number, from = 1000, finished = {}) => {
      for (let t = 0; t < secs; t += DT) h.step(from + t * 1000, finished)
    }
    return { h, events, put, go, use: (i: number, id: string) => (Object.assign(h.slots[i], { item: ITEMS.findIndex((x) => x.id === id), uses: 1 }), h.use(i, false)) }
  }
  const hit = (e: RaceEvent[]) => e.filter((x) => x.t === 'hit').map((x) => x.r)
  it.each(['wurst', 'filzl', 'blasmusi', 'brezn'])('%s goes past a mate to the next one', (id) => {
    const { h, events, put, go, use } = race([0, 0, 1])
    put(0, 40), put(1, 52), put(2, 64)
    go(0.05)
    expect(h.order()).toEqual([2, 1, 0])
    use(0, id)
    go(3, 1050)
    expect(hit(events)).toEqual([2])
  })
  it('bell, Edelweiß, Maß, finger and whip leave mates alone', () => {
    const { h, events, put, go, use } = race([0, 0, 1])
    put(0, 40), put(1, 41.5), put(2, 44)
    go(0.05)
    use(0, 'edelweiss')
    go(0.1, 1050)
    use(0, 'glocke')
    expect(hit(events)).toEqual([2])
    use(0, 'mass')
    expect(h.slots.map((q) => q.foam > 0)).toEqual([false, false, true])
    use(0, 'hakl')
    expect(events.at(-1)).toMatchObject({ t: 'pull', r: 2 })
    h.slots[1].item = 0
    use(0, 'goassl')
    expect(events.at(-1)).toMatchObject({ t: 'snatch', r: -1 })
  })
  it('the band leaves those alone who are home', () => {
    const { h, events, put, go, use } = race([0, 1, 1])
    put(0, 40), put(1, 60), put(2, 90)
    go(0.05, 1000, { 2: 900 })
    use(0, 'blasmusi')
    go(4, 1050, { 2: 900 })
    expect(h.order({ 2: 900 })[0]).toBe(2)
    expect(hit(events)).toEqual([1])
  })
})

describe('room', () => {
  it('gives everyone a different driver and refuses a taken one', () => {
    let s = room(12)
    expect(new Set(Object.values(s.picks).map((p) => p.driver)).size).toBe(12)
    expect(act(s, 'c12', { type: 'join', name: 'Nine' })).toBe(s)
    const taken = s.picks.c1.driver
    expect(act(s, 'c2', { type: 'pick', pick: { driver: taken } })).toBe(s)
    s = act(s, 'c2', { type: 'pick', pick: { vehicle: 'bulldog' } })
    expect(s.picks.c2.vehicle).toBe('bulldog')
    expect(act(s, 'c2', { type: 'pick', pick: { vehicle: 'ufo' as never } })).toBe(s)
  })
  it('fills the grid with bots, or not', () => {
    const s = act(room(3), 'h', { type: 'start' })
    expect(s.race!.racers).toHaveLength(8)
    expect(new Set(s.race!.racers.map((r) => r.driver)).size).toBe(8)
    expect(s.race!.startAt).toBe(1000 + COUNTDOWN_MS)
    const alone = act(act(room(3), 'h', { type: 'settings', settings: { bots: 'off' } }), 'h', { type: 'start' })
    expect(alone.race!.racers).toHaveLength(3)
    expect(act(room(3), 'c1', { type: 'start' }).race).toBeNull()
    const full = act(room(12), 'h', { type: 'start' }).race!.racers
    expect(full).toHaveLength(12)
    expect(full.some((r) => r.bot)).toBe(false)
  })
  it('ranks by time, then by distance, and scores players', () => {
    let s = act(act(room(3), 'h', { type: 'settings', settings: { bots: 'off' } }), 'h', { type: 'start' })
    const idx = (id: string) => s.race!.racers.findIndex((r) => r.id === id)
    s = act(s, 'c1', { type: 'finish', ms: 1 }) // impossible time
    expect(s.race!.finished).toEqual({})
    s = act(s, 'c1', { type: 'finish', ms: 100_000 }, 5000)
    expect(s.race!.endsAt).toBe(5000 + STRAGGLER_MS)
    expect(act(s, 'c1', { type: 'finish', ms: 99_000 })).toBe(s)
    expect(act(s, 'c2', { type: 'end', order: [], wreaths: [] })).toBe(s)
    s = act(s, 'h', { type: 'end', order: [idx('c2'), idx('h'), idx('c1')], wreaths: [idx('c1'), idx('c2')] })
    expect(s.race!.results!.map((r) => s.race!.racers[r.racer].id)).toEqual(['c1', 'c2', 'h'])
    expect(s.scores).toEqual({ c1: 16, c2: 12, h: 10 }) // the wreath only counts at the finish
  })
  it('gives stragglers longer after a long race', () => {
    expect([30_000, 100_000, 200_000, 600_000].map(stragglerMs)).toEqual([40_000, 40_000, 80_000, 120_000])
  })
  it('turns leavers into bots and lets latecomers take one over', () => {
    let s = act(room(2), 'h', { type: 'start' })
    const i = s.race!.racers.findIndex((r) => r.id === 'c1')
    s = act(s, 'c1', { type: 'leave' })
    expect(s.race!.racers[i]).toMatchObject({ bot: true })
    s = act(s, 'c5', { type: 'join', name: 'Late' })
    expect(s.race!.racers.filter((r) => r.id === 'c5' && !r.bot)).toHaveLength(1)
    expect(s.race!.racers).toHaveLength(8)
  })
})

describe('teams', () => {
  const teams = (n: number, more = {}) => act(room(n), 'h', { type: 'settings', settings: { teams: true, ...more } })
  const count = (s: KartState) => [0, 1].map((t) => s.race!.racers.filter((r) => r.team === t).length)
  it('deals people out evenly, lets them change, and the host move anybody', () => {
    let s = teams(4)
    expect(Object.values(s.teams!).sort()).toEqual([0, 0, 1, 1])
    expect(s.teams!.c1).toBe(1)
    s = act(s, 'c1', { type: 'team', team: 0 })
    expect(s.teams!.c1).toBe(0)
    expect(act(s, 'c1', { type: 'team', team: 1, target: 'c2' })).toBe(s)
    expect(act(s, 'c1', { type: 'team', team: 2 as Team })).toBe(s)
    expect(act(s, 'h', { type: 'team', team: 1, target: 'c1' }).teams!.c1).toBe(1)
    expect(act(s, 'c1', { type: 'leave' }).teams).not.toHaveProperty('c1')
    // Never more than half the grid on one side.
    let f = teams(12)
    for (let i = 1; i < 12; i++) f = act(f, `c${i}`, { type: 'team', team: 0 })
    expect(Object.values(f.teams!).filter((t) => t === 0)).toHaveLength(6)
  })
  it('locals make both sides equal, whatever people choose', () => {
    for (let n = 1; n <= 12; n++) {
      let s = teams(n)
      for (let i = 1; i < n; i++) s = act(s, `c${i}`, { type: 'team', team: 0 })
      const locals = localsFor(s)
      s = act(s, 'h', { type: 'start' })
      const [a, b] = count(s)
      expect(a).toBe(b)
      expect(s.race!.racers.filter((r) => r.bot)).toHaveLength(locals[0] + locals[1])
      expect(a + b).toBeLessThanOrEqual(12)
      // Neither side is packed at the front.
      expect(s.race!.racers.slice(0, 2).map((r) => r.team).sort()).toEqual([0, 1])
    }
    expect(act(room(3), 'h', { type: 'start' }).race!.racers.every((r) => r.team === undefined)).toBe(true)
  })
  it('does not start without locals while a side is empty', () => {
    const s = act(teams(2, { bots: 'off' }), 'c1', { type: 'team', team: 0 })
    expect(missing(s)).toBe('team')
    expect(act(s, 'h', { type: 'start' })).toBe(s)
    expect(act(act(s, 'c1', { type: 'team', team: 1 }), 'h', { type: 'start' }).race).not.toBeNull()
  })
  it('works in a room saved before there were sides', () => {
    const { teams: _, ...old } = room(9)
    const s = act(old as KartState, 'h', { type: 'settings', settings: { teams: true } })
    expect(Object.values(s.teams!).filter((t) => t === 0)).toHaveLength(5)
  })
  it('adds up points, scales up the smaller side, and counts races won', () => {
    let s = act(teams(3, { bots: 'off' }), 'h', { type: 'start' }) // h and c2 against c1
    const idx = (id: string) => s.race!.racers.findIndex((r) => r.id === id)
    s = act(s, 'h', { type: 'end', order: [idx('c1'), idx('h'), idx('c2')], wreaths: [] })
    expect(s.race!.teams).toEqual({ points: [22, 30], won: 1 })
    expect(s.teamWins).toEqual([0, 1])
    expect(s.scores).toEqual({ h: 12, c1: 15, c2: 10 })
    expect(teamPoints([], () => 1)).toEqual([0, 0])
  })
  it('a latecomer drives for the side of the local they take over', () => {
    let s = act(teams(2), 'h', { type: 'start' })
    s = act(s, 'c7', { type: 'join', name: 'Late' })
    expect(s.race!.racers.find((r) => r.id === 'c7')!.team).toBe(s.teams!.c7)
    expect(count(s)).toEqual([4, 4])
  })
})

describe('a pause', () => {
  const at = (s: KartState, ms: number) => s.race!.startAt + ms
  it('stops the clock for somebody alone, and everything moves on by as much', () => {
    let s = act(room(1), 'h', { type: 'start' })
    s = act(s, 'h', { type: 'pause', on: true }, at(s, 10_000))
    expect(reduce(s, { type: 'tick' }, { ...env, now: 1e9 })).toBe(s)
    const go = s.race!.startAt
    s = act(s, 'h', { type: 'pause', on: false }, at(s, 70_000))
    expect(s.race!).toMatchObject({ startAt: go + 60_000, pausedAt: null })
  })
  it('is not for races with others, and ends when somebody comes in', () => {
    let two = act(room(2), 'h', { type: 'start' })
    expect(act(two, 'h', { type: 'pause', on: true })).toBe(two)
    two = reduce(two, { type: 'connection', playerId: 'c1', connected: false }, env)
    expect(act(two, 'h', { type: 'pause', on: true })).toBe(two) // they may be back any moment
    let s = act(room(1), 'h', { type: 'start' })
    s = act(s, 'h', { type: 'pause', on: true }, at(s, 5000))
    s = act(s, 'c1', { type: 'join', name: 'Late' }, at(s, 9000))
    expect(s.race!.pausedAt).toBeNull()
  })
})

describe('several players on one device', () => {
  const pair = () => act(act(room(2), 'c1', { type: 'seat', n: 1, name: 'Vroni' }), 'h', { type: 'seat', n: 2, name: 'Beni' })
  it('gives them seats, karts and points of their own', () => {
    let s = pair()
    expect(s.players.map((p) => p.id)).toEqual(['h', 'c1', 'c1#1', 'h#2'])
    expect(new Set(s.players.map((p) => s.picks[p.id].driver)).size).toBe(4)
    s = act(s, 'c1', { type: 'pick', seat: 1, pick: { vehicle: 'bulldog' } })
    expect(s.picks['c1#1'].vehicle).toBe('bulldog')
    expect(act(s, 'c1', { type: 'pick', seat: 1, pick: { driver: s.picks.h.driver } })).toBe(s)
    expect(act(s, 'c1', { type: 'pick', seat: 2, pick: { vehicle: 'log' } })).toBe(s) // that seat is empty
    s = act(s, 'c1', { type: 'seat', n: 1, name: 'Zenz' })
    expect(s.players.filter((p) => p.name === 'Zenz')).toHaveLength(1)
    s = act(act(s, 'h', { type: 'settings', settings: { bots: 'off' } }), 'h', { type: 'start' })
    expect(s.race!.racers).toHaveLength(4)
    const idx = (id: string) => s.race!.racers.findIndex((r) => r.id === id)
    expect(act(s, 'c1', { type: 'finish', racer: idx('h#2'), ms: 100_000 })).toBe(s) // not on their device
    s = act(s, 'c1', { type: 'finish', racer: idx('c1#1'), ms: 100_000 })
    s = act(s, 'h', { type: 'end', order: [], wreaths: [] })
    expect(s.scores['c1#1']).toBe(15)
  })
  it('lets everyone rename themselves, also in the middle of a race', () => {
    let s = act(room(3), 'c1', { type: 'rename', name: '  Vroni ' })
    expect(s.players.map((p) => p.name)).toEqual(['Host', 'Vroni', 'C2'])
    s = act(act(s, 'h', { type: 'start' }), 'h', { type: 'rename', name: 'Wirt' })
    expect(s.players[0].name).toBe('Wirt')
    expect(s.race!.racers.find((r) => r.id === 'h')!.name).toBe('Wirt')
    expect(act(s, 'nobody', { type: 'rename', name: 'X' })).toBe(s)
    expect(act(s, 'c1', { type: 'rename', name: 'Vroni' })).toBe(s)
  })
  it('notes who is ready until the race starts, and never waits for them', () => {
    let s = act(act(room(3), 'c1', { type: 'ready', on: true }), 'c2', { type: 'ready', on: true })
    expect(s.ready).toEqual(['c1', 'c2'])
    expect(act(s, 'c1', { type: 'ready', on: true })).toBe(s)
    s = act(s, 'c1', { type: 'ready', on: false })
    expect(s.ready).toEqual(['c2'])
    expect(act(s, 'c2', { type: 'leave' }).ready).toEqual([])
    const racing = act(s, 'h', { type: 'start' })
    expect(racing.race).not.toBeNull()
    expect(racing.ready).toEqual([])
    expect(act(racing, 'c1', { type: 'ready', on: true })).toBe(racing)
    // Between races, too; and a room saved before there was such a thing still works.
    const home = act(racing, 'h', { type: 'end', order: [], wreaths: [] })
    expect(act({ ...home, ready: undefined }, 'c1', { type: 'ready', on: true }).ready).toEqual(['c1'])
  })
  it('caps seats per device and in the room, and nobody walks in with a seat id', () => {
    const s = room(12)
    expect(act(s, 'c1', { type: 'seat', n: 1, name: 'X' })).toBe(s)
    const t = pair()
    for (const n of [0, 4, 1.5, -1]) expect(act(t, 'h', { type: 'seat', n, name: 'X' })).toBe(t)
    expect(act(t, 'c1#1', { type: 'join', name: 'X' })).toBe(t)
    expect(act(t, 'c1#1', { type: 'leave' })).toBe(t)
  })
  it('come and go with their device', () => {
    let s = pair()
    s = reduce(s, { type: 'connection', playerId: 'c1', connected: false }, { now: 1000, rng: () => 0.5 })
    expect(s.players.filter((p) => !p.connected).map((p) => p.id)).toEqual(['c1', 'c1#1'])
    s = act(s, 'c1', { type: 'join', name: 'C1' })
    expect(s.players.every((p) => p.connected)).toBe(true)
    expect(act(s, 'h', { type: 'kick', target: 'c1#1' }).players.map((p) => p.id)).toEqual(['h', 'c1', 'h#2'])
    s = act(act(s, 'h', { type: 'unseat', n: 2 }), 'h', { type: 'start' })
    s = act(s, 'c1', { type: 'leave' })
    expect(s.players.map((p) => p.id)).toEqual(['h'])
    expect(s.race!.racers.filter((r) => !r.bot).map((r) => r.id)).toEqual(['h'])
    expect(Object.keys(s.picks)).toEqual(['h'])
  })
})

describe('whole races over the network', () => {
  type S = Session<KartView, KartIntent>
  function world(clients: number, loss = 0, before: (host: S, cs: S[]) => void = () => {}) {
    const hub = new MemoryHub()
    hub.loss = loss
    const w = { now: 1_000_000 }
    // Same race every time. VITE_KART_SEED=n tries another one.
    let dice = 1 + Number(import.meta.env.VITE_KART_SEED ?? 0) * 7919
    const rng = () => (dice = (dice * 16807) % 2147483647) / 2147483647
    let store: Uint8Array | null = null
    let saved: KartState = createKartRoom('ABCD', 'h', 'Host')
    const mkHost = () => new HostSession<KartState, KartView, KartIntent>(hub.join(), { me: 'h', state: saved, epoch: String(w.now), now: () => w.now, rng: () => 0.37, tickMs: 0, save: (s) => (saved = s) })
    // Every client's clock is off by a different amount.
    const mkClient = (i: number) => new ClientSession<KartView, KartIntent>(hub.join(), { me: `c${i}`, name: `C${i}`, helloMs: 0, now: () => w.now - 700 * i })
    const mkRace = (session: S, me: string, skew: number) => {
      const v = session.getSnapshot().view!
      const r = new RaceRuntime(v.race!, { rt: session.rt, isHost: session.isHost, me, level: 'normal', send: (i) => session.send(i), now: () => w.now + skew + session.getSnapshot().clockOffset, load: () => store, save: (b) => (store = b), rng })
      r.autopilot = true
      const un = session.subscribe(() => { const x = session.getSnapshot().view; if (x?.race) r.setRace(x.race) })
      return { r, stop: () => (un(), r.dispose()) }
    }
    const host = mkHost()
    const cs = Array.from({ length: clients }, (_, i) => mkClient(i + 1))
    hub.flush()
    host.send({ type: 'settings', settings: { laps: 1 } })
    before(host, cs)
    hub.flush()
    host.send({ type: 'start' })
    hub.flush()
    return { hub, w, host, cs, mkHost, mkClient, mkRace, saved: () => saved }
  }
  const idle: Input = { steer: 0, drift: false, gas: true, brake: false }

  it('draws my kart evenly at any refresh rate, and a knock makes one sound', () => {
    for (const hz of [50, 60, 90, 120, 144]) {
      const { w, host, mkRace } = world(0)
      const { r, stop } = mkRace(host, 'h', 0)
      const jolts: number[] = [], bumps: number[] = []
      r.onHappening = (h) => h.kind === 'bump' && bumps.push(r.ms)
      let p = r.shown[r.mine], v: [number, number] | null = null
      const end = host.getSnapshot().view!.race!.startAt + 20_000
      while (w.now < end) {
        const ms = 1000 / hz
        w.now += ms
        r.update(ms / 1000, idle)
        const s = r.shown[r.mine]
        // How much this step differs from the one before. Being shoved aside is fine, twitching is not.
        const step: [number, number] = [s.x - p.x, s.z - p.z]
        if (v && r.ms > 1500 && !(r.ms - bumps.at(-1)! < 500)) jolts.push(Math.hypot(step[0] - v[0], step[1] - v[1]))
        v = step
        p = s
      }
      stop()
      jolts.sort((a, b) => a - b)
      expect(jolts[Math.floor(jolts.length * 0.9)]).toBeLessThan(0.04)
      bumps.forEach((t, i) => i && expect(t - bumps[i - 1]).toBeGreaterThan(400))
    }
  })

  it('finishes with 10 % loss; everyone agrees on the result and sees the others where they are', () => {
    const { hub, w, host, cs, mkRace } = world(3, 0.1)
    const rs = [mkRace(host, 'h', 0), ...cs.map((c, i) => mkRace(c, `c${i + 1}`, -700 * (i + 1)))].map((x) => x.r)
    const off: number[] = []
    for (let n = 0; n < 60 * 120 && !host.room.race!.results; n++) {
      w.now += 1000 / 60
      rs.forEach((r) => r.update(1 / 60, idle))
      hub.flush()
      if (n > 700 && n % 30 === 0)
        for (const a of rs) for (const b of rs) if (a !== b) off.push(Math.hypot(a.shown[b.mine].x - b.kart!.x, a.shown[b.mine].z - b.kart!.z))
    }
    const res = host.room.race!.results!
    expect(res).toHaveLength(8)
    expect(res.every((r) => r.ms !== null)).toBe(true)
    for (const c of cs) expect(c.getSnapshot().view!.race!.results).toEqual(res)
    off.sort((a, b) => a - b)
    // Usually centimetres; only the instant of a hit can't be predicted.
    expect(off[off.length >> 1]).toBeLessThan(0.3)
    expect(off[Math.floor(off.length * 0.95)]).toBeLessThan(1.5)
    expect(off[off.length - 1]).toBeLessThan(9)
  }, 30_000)

  it('mixes split screens and single players', () => {
    const { hub, w, host, cs, mkRace } = world(2, 0.1, (h, cs) => {
      h.send({ type: 'seat', n: 1, name: 'Host 2' })
      cs[0].send({ type: 'seat', n: 1, name: 'C1 2' })
      cs[0].send({ type: 'seat', n: 2, name: 'C1 3' })
    })
    const rs = [mkRace(host, 'h', 0), ...cs.map((c, i) => mkRace(c, `c${i + 1}`, -700 * (i + 1)))].map((x) => x.r)
    expect(rs.map((r) => r.drivers.length)).toEqual([2, 3, 1])
    const names = (r: RaceRuntime) => r.drivers.map((d) => r.race.racers[d.racer].id)
    expect(names(rs[1])).toEqual(['c1', 'c1#1', 'c1#2'])
    // Each input moves its own kart only.
    rs.forEach((r) => (r.autopilot = false))
    const go = (secs: number, ...inputs: Input[]) => {
      for (let n = 0; n < secs * 60; n++) (w.now += 1000 / 60), rs.forEach((r) => r.update(1 / 60, ...(r === rs[1] ? inputs : []))), hub.flush()
    }
    const rest: Input = { ...idle, gas: false }
    go(COUNTDOWN_MS / 1000 + 1.5, rest, idle, rest)
    const v = rs[1].drivers.map((d) => d.kart.v)
    expect(v[1]).toBeGreaterThan(10)
    expect(Math.max(v[0], v[2])).toBeLessThan(5)
    rs[1].drivers.forEach((d) => expect(Math.hypot(rs[0].shown[d.racer].x - d.kart.x, rs[0].shown[d.racer].z - d.kart.z)).toBeLessThan(2))
    rs.forEach((r) => (r.autopilot = true))
    for (let n = 0; n < 100 && !host.room.race!.results; n++) go(1)
    const res = host.room.race!.results!
    for (const r of rs) for (const d of r.drivers) expect(res.find((x) => x.racer === d.racer)!.ms).not.toBeNull()
    for (const c of cs) expect(c.getSnapshot().view!.race!.results).toEqual(res)
  }, 30_000)

  it('drives on for a phone that falls asleep and hands the wheel back on return', () => {
    const { hub, w, host, cs, mkClient, mkRace } = world(1)
    const h = mkRace(host, 'h', 0).r
    let c = mkRace(cs[0], 'c1', -700)
    const go = (secs: number, both = true) => {
      for (let n = 0; n < secs * 60; n++) {
        w.now += 1000 / 60
        h.update(1 / 60, idle)
        if (both) c.r.update(1 / 60, idle)
        hub.flush()
      }
    }
    go(14)
    const i = c.r.mine, before = progress(h.shown[i])
    c.stop()
    cs[0].disconnect()
    go(8, false)
    expect(h.host!.slots[i].hostDriven).toBe(true)
    expect(progress(h.shown[i])).toBeGreaterThan(before + 80)
    const back = mkClient(1)
    hub.flush()
    c = mkRace(back, 'c1', -700)
    go(1)
    expect(h.host!.slots[i].hostDriven).toBe(false)
    expect(progress(c.r.kart!)).toBeGreaterThan(before + 80)
  }, 30_000)

  it('puts a player who reloads quickly back where they were, not on the grid', () => {
    const { hub, w, host, cs, mkRace, mkClient } = world(1)
    const h = mkRace(host, 'h', 0)
    let c = mkRace(cs[0], 'c1', -700)
    const go = (secs: number) => {
      for (let n = 0; n < secs * 60; n++) (w.now += 1000 / 60), h.r.update(1 / 60, idle), c.r.update(1 / 60, idle), hub.flush()
    }
    go(COUNTDOWN_MS / 1000 + 12)
    const before = progress(c.r.kart!)
    expect(before).toBeGreaterThan(150)
    c.stop()
    cs[0].disconnect()
    const again = mkClient(1)
    hub.flush()
    c = mkRace(again, 'c1', -700)
    go(1)
    // Someone may hit them in that second, so only ask that the place on the road is kept.
    expect(progress(c.r.kart!)).toBeGreaterThan(before - 5)
    expect(progress(h.r.shown[c.r.mine])).toBeGreaterThan(before - 5)
  })
  /** Somebody on their own, with the wheel in their hands. */
  const solo = (n = 1) => {
    let s = act(act(room(n), 'h', { type: 'settings', settings: { laps: 1, bots: 'easy' } }), 'h', { type: 'start' }), now = 1000
    const none = () => () => {}
    const r = new RaceRuntime(s.race!, { rt: { fast() {}, near() {}, event() {}, onFast: none, onNear: none, onEvent: none }, isHost: true, me: 'h', level: 'easy', send: (i) => ((s = act(s, 'h', i, now)), r.setRace(s.race!)), now: () => now, rng: () => 0.5 })
    return { r, state: () => s, jump: (ms: number) => (now += ms), run: (ms: number, input: (ms: number) => Input) => { for (const to = now + ms; now < to; ) (now += 1000 / 60), r.update(1 / 60, input(r.ms)) }, send: (i: KartIntent) => ((s = act(s, 'h', i, now)), r.setRace(s.race!)) }
  }
  it('rewards going on the gas right before the start, and only then', () => {
    expect([null, -1500, -1, 0, 50].map((x) => flyingStart(x) > 0)).toEqual([false, false, true, false, false])
    expect(flyingStart(-100)).toBeGreaterThan(flyingStart(-900))
    const after = (from: number) => {
      const w = solo()
      w.run(COUNTDOWN_MS + 2000, (ms) => ({ ...idle, gas: ms >= from }))
      return progress(w.r.kart!)
    }
    const held = after(-1e9), timed = after(-300)
    expect(timed).toBeGreaterThan(held + 5)
    expect(after(200)).toBeLessThan(held)
  })
  it('stands still in a pause and goes on where it was', () => {
    const w = solo()
    w.run(COUNTDOWN_MS + 4000, () => idle)
    w.send({ type: 'pause', on: true })
    const at = { ...w.r.kart! }, bots = w.r.host!.slots.map((q) => q.kart.s), ms = w.r.ms
    w.run(60_000, () => idle)
    expect(w.r.kart).toEqual(at)
    expect(w.r.host!.slots.map((q) => q.kart.s)).toEqual(bots)
    w.send({ type: 'pause', on: false })
    w.run(100, () => idle)
    expect(w.r.ms - ms).toBeLessThan(200)
    expect(progress(w.r.kart!) - progress(at)).toBeLessThan(5)
  })
  it('keeps the place of a person who runs out of time ahead of locals', () => {
    const w = solo(2)
    w.run(COUNTDOWN_MS + 500, () => idle)
    const { racers } = w.state().race!, late = racers.findIndex((x) => x.id === 'c1')
    w.send({ type: 'finish', ms: 50_000, racer: w.r.mine })
    w.r.host!.slots.forEach((q, i) => Object.assign(q, { heard: 1e12, hostDriven: true, net: null, kart: { ...q.kart, lap: 1, s: T.len * (i === late ? 0.8 : 0.1) + i } }))
    w.jump(w.state().race!.endsAt! - 1000 - w.state().race!.startAt - w.r.ms + w.state().race!.startAt)
    w.run(50, () => idle)
    const results = w.state().race!.results!
    expect(results.map((x) => racers[x.racer].id).slice(0, 2)).toEqual(['h', 'c1'])
    expect(results[1]).toMatchObject({ ms: null, points: 12 })
  })
  it('survives a reload of the host', () => {
    const { hub, w, host, cs, mkHost, mkRace, saved } = world(1)
    let h = mkRace(host, 'h', 0)
    const c = mkRace(cs[0], 'c1', -700).r
    const go = (secs: number) => {
      for (let n = 0; n < secs * 60; n++) {
        w.now += 1000 / 60
        h.r.update(1 / 60, idle)
        c.update(1 / 60, idle)
        hub.flush()
      }
    }
    go(16)
    const at = h.r.shown.map(progress)
    h.stop()
    host.disconnect()
    hub.flush()
    const again = mkHost()
    cs[0].getSnapshot()
    hub.flush()
    h = mkRace(again, 'h', 0)
    go(0.1)
    // The host saves once a second, so that second may be lost, but nothing more.
    h.r.shown.forEach((s, i) => expect(progress(s)).toBeGreaterThan(at[i] - 45))
    for (let n = 0; n < 60 && !saved().race!.results; n++) go(1)
    expect(saved().race!.results).toHaveLength(8)
  }, 30_000)
})

describe('on a bad line', () => {
  it.each(Object.entries(LINES))('%s: nobody skips, nobody is yanked about, and hits arrive in time', (_, line) => {
    const r = drive(5, line)
    expect(r.skips).toBeLessThan(4)
    expect(r.yanks).toBe(0)
    expect(r.off[0]).toBeLessThan(0.9)
    expect(r.off[1]).toBeLessThan(3.5) // over many seeds: 3.3 at worst, for the one who is gone for 4 s
    expect(r.hits[1]).toBeLessThan(400)
  }, 30_000)
  it('twelve race on phones, for no more than the host’s line can carry', () => {
    const r = drive(11, LINES.mobile, 100, 1)
    expect(r.finished).toBe(12)
    expect(r.skips).toBeLessThan(4)
    expect(r.yanks).toBe(0)
    expect(r.up[0]).toBeLessThan(120)
    expect(r.up[1]).toBeLessThan(6)
  }, 60_000)
  it('a player whose line was down keeps what they drove; one whose phone slept gets what the host drove for them', () => {
    for (const asleep of [false, true]) {
      let cut = false
      const hub = new MemoryHub(), w = { now: 1_000_000 }
      const host = new HostSession<KartState, KartView, KartIntent>(hub.join(), { me: 'h', state: createKartRoom('ABCD', 'h', 'H'), epoch: '1', now: () => w.now, rng: () => 0.37, tickMs: 0 })
      const c = new ClientSession<KartView, KartIntent>(hub.join(), { me: 'c1', name: 'C', helloMs: 0, now: () => w.now })
      hub.flush()
      host.send({ type: 'start' })
      hub.flush()
      hub.line = () => ({ ms: 0, jitter: 0, loss: 0, cut })
      const [h, g] = [host, c].map((s, i) => new RaceRuntime(s.getSnapshot().view!.race!, { rt: s.rt, isHost: s.isHost, me: i ? 'c1' : 'h', level: 'normal', send: () => {}, now: () => w.now, rng: () => 0.4 }))
      h.autopilot = g.autopilot = true
      const go = (secs: number, both = true) => {
        for (let n = 0; n < secs * 60; n++) (w.now += 1000 / 60), (hub.now = w.now), h.update(1 / 60, GO), both && g.update(1 / 60, GO), hub.flush()
      }
      go(16)
      cut = true
      go(5, !asleep)
      expect(h.host!.slots[g.mine].hostDriven).toBe(true)
      cut = false
      const mine = progress(g.kart!), theirs = progress(h.host!.slots[g.mine].kart)
      go(0.1)
      expect(Math.abs(progress(g.kart!) - (asleep ? theirs : mine))).toBeLessThan(6)
      go(1)
      expect(h.host!.slots[g.mine].hostDriven).toBe(false)
      expect(Math.abs(progress(h.shown[g.mine]) - progress(g.kart!))).toBeLessThan(6)
    }
  })
  it('a tap on the item button counts once, by whichever way it comes', () => {
    const h = new HostRace(T, [{ id: 'p', name: 'x', bot: false, driver: DRIVERS[0].id, vehicle: 'tub' }], 'normal', 3, () => {})
    h.slots[0].item = ITEMS.findIndex((x) => x.id === 'filzl')
    h.slots[0].uses = 3
    h.tap(0, 5) // the first report only says how many there have been
    expect(h.slots[0].uses).toBe(3)
    for (const n of [6, 6, 5, 7 | 128, 7 | 128]) h.tap(0, n)
    expect(h.slots[0].uses).toBe(1)
  })
})
