import { describe, expect, it, vi } from 'vitest'
import { MemoryHub } from '../../net/memory'
import { ClientSession, HostSession } from '../../net/session'
import { deedAt, SAVE_S } from './act'
import { Gang } from './bot'
import { decodeStep, decodeWorld, encodeStep, encodeWorld } from './codec'
import { playNight } from './drill'
import { cratesOf, game, GRACE_MS, PER_SIDE, seat, sideOf, winnerOf } from './game'
import { MAPS, villageOf } from './maps'
import { carry, DT, newBody, newPole, RUN, standAt, walk } from './move'
import { NightRuntime, stepBot } from './night'
import { chacha, Seal } from './seal'
import { beam, caughtFor, CRATES, LEAST, type Person, Sim } from './sim'
import { type Input, type MbIntent, type MbState, type MbView, type NightResult, type Noise, type Side, THIEF, WATCH, type World } from './types'
import { HALF, RING } from './village'

vi.setConfig({ testTimeout: 60_000 })
const dorf = villageOf('hinterdupfing')

/** A night with nobody moving unless the test says so: slots 0, 1 … steal, then come the watchmen. */
function stage(thieves = 2, watch = 1, v = dorf) {
  const side = (slot: number): Side => (slot < thieves ? THIEF : WATCH)
  const sim = new Sim(v, 7, Array.from({ length: thieves + watch }, (_, slot) => ({ slot, side: side(slot), bot: false })))
  const p = (slot: number) => sim.person(slot)!, presses = new Map<number, number>(), acts = new Map<number, boolean>(), sticks = new Map<number, [number, number]>()
  const heard: [Noise[], Noise[]] = [[], []]
  // Far apart, in the dark, with nothing to hear.
  for (const q of sim.s.people) Object.assign(q, { x: 2 + q.slot, y: q.side === THIEF ? 1.5 : 34.5, dir: Math.PI / 2, cool: 0, oil: 0.6 }), q.side === WATCH && ((q.x = 5 + q.slot), (q.y = 34))
  const run = (secs: number) => {
    for (let i = 0; i < Math.max(1, Math.round(secs * 30)); i++) {
      for (const q of sim.s.people) {
        const [sx, sy] = sticks.get(q.slot) ?? [0, 0]
        sim.report(q.slot, { x: q.x, y: q.y, dir: q.dir, v: q.v, sx, sy, act: acts.get(q.slot) ?? false, presses: presses.get(q.slot) ?? 0 })
      }
      sim.step(1 / 30)
      for (const s of [THIEF, WATCH] as const) for (const n of sim.world(s).noises) if (!heard[s].some((h) => h.id === n.id)) heard[s].push(n)
    }
  }
  const put = (slot: number, x: number, y: number, dir = 0) => void Object.assign(p(slot), { x, y, dir, v: 0 })
  const press = (slot: number) => (presses.set(slot, (presses.get(slot) ?? 0) + 1), run(0.04))
  const hold = (slot: number, on: boolean) => (on && presses.set(slot, (presses.get(slot) ?? 0) + 1), acts.set(slot, on))
  const push = (slot: number, x: number, y: number) => sticks.set(slot, [x, y])
  const grip = (slot: number, g: number) => {
    const s = standAt(sim.s.pole, g)
    put(slot, s.x, s.y)
    press(slot)
  }
  const verb = (slot: number) => deedAt(v, sim.world(side(slot)), sim.world(side(slot)).mates.find((m) => m.slot === slot)!)?.verb
  return { sim, p, run, put, press, hold, push, grip, verb, heard, kinds: (s: Side) => heard[s].map((n) => n.kind) }
}

describe('the pole', () => {
  it('can be dragged by one, but takes two to be carried', () => {
    const t = stage()
    t.grip(0, 1)
    t.push(0, -1, 0)
    const x = t.sim.s.pole.x
    t.run(2)
    expect(x - t.sim.s.pole.x).toBeGreaterThan(0.3)
    expect(x - t.sim.s.pole.x).toBeLessThan(0.8)
    t.grip(1, 2)
    t.push(1, -1, 0)
    t.run(2)
    expect(x - t.sim.s.pole.x).toBeGreaterThan(1.9)
    expect(t.p(1).x).toBeCloseTo(standAt(t.sim.s.pole, 2).x, 1)
  })
  it('swings around whoever stands still', () => {
    const p = newPole({ x: 20, y: 19.5, a: 0 }), foot = standAt(p, 0)
    for (let i = 0; i < 70; i++) carry(p, [{ grip: 0, x: 0, y: 0 }, { grip: 3, x: 0, y: 1 }], dorf, DT)
    expect(p.a).toBeGreaterThan(0.2)
    expect(Math.hypot(standAt(p, 0).x - foot.x, standAt(p, 0).y - foot.y)).toBeLessThan(0.6)
  })
  it('makes more noise the faster it goes, and most when it is dropped or hits a wall', () => {
    const t = stage()
    t.grip(0, 0)
    t.grip(1, 3)
    for (const s of [0, 1]) t.push(s, 0, 0.35)
    t.run(1.5)
    const soft = Math.max(...t.heard[THIEF].filter((n) => n.kind === 'creak').map((n) => n.reach))
    for (const s of [0, 1]) t.push(s, 0, -1)
    t.run(1.5)
    const loud = Math.max(...t.heard[THIEF].filter((n) => n.kind === 'creak').map((n) => n.reach))
    expect(loud).toBeGreaterThan(soft + 1)
    t.press(0)
    expect(t.heard[THIEF].at(-1)).toMatchObject({ kind: 'drop', reach: 13 })
  })
  it('is worth less with every thief caught and every rescue, but never nothing', () => {
    const t = stage(3, 1)
    expect(t.sim.s.crates).toBe(CRATES)
    t.put(3, 10, 23.5)
    t.put(0, 11, 23.5)
    t.run(0.1)
    expect(t.verb(3)).toBe('grab')
    t.press(3)
    expect(t.p(0).doing).toBe('caught')
    expect(t.sim.s.crates).toBe(CRATES - 1)
    t.sim.s.crates = LEAST
    t.p(3).wait = 0
    t.put(1, 11, 23.5)
    t.press(3)
    expect(t.p(1).doing).toBe('caught')
    expect(t.sim.s.crates).toBe(LEAST)
    t.run(caughtFor(3) + 0.2)
    expect(t.p(0).doing).toBe('walk')
    expect(dorf.inside(t.p(0).x, t.p(0).y)).toBe(false)
  })
  it('is stolen once its middle is over the border', () => {
    const t = stage()
    Object.assign(t.sim.s.pole, { x: 24.5, y: 4.6, a: Math.PI / 2 })
    t.grip(0, 0)
    t.grip(1, 3)
    for (const s of [0, 1]) t.push(s, 0, -1)
    t.run(2)
    expect(t.sim.s.stolen).toBeGreaterThan(0)
    expect(t.sim.result()).toMatchObject({ stolen: true, crates: CRATES, far: 100 })
    expect(t.sim.world(WATCH).stolen).toBeGreaterThan(0)
  })
})

describe('the watch', () => {
  /** Two carriers on the west road, one watchman next to them. */
  function atThePole(watch = 1) {
    const t = stage(2, watch)
    Object.assign(t.sim.s.pole, { x: 9, y: 23.3, a: 0 })
    t.grip(0, 0)
    t.grip(1, 3)
    t.put(2, 9, 24.1, -Math.PI / 2)
    t.run(0.1)
    return t
  }
  it('lays a hand on it: down it goes, and after a while it is saved', () => {
    const t = atThePole()
    expect(t.verb(2)).toBe('hand')
    t.hold(2, true)
    t.run(0.2)
    expect(t.p(2).doing).toBe('hand')
    expect(t.p(0).doing).toBe('walk')
    expect(t.verb(0)).not.toBe('lift')
    const x = t.sim.s.pole.x
    t.push(0, -1, 0)
    t.run(1)
    expect(t.sim.s.pole.x).toBe(x)
    t.run(SAVE_S)
    expect(t.sim.s.saves).toBe(1)
    expect(t.sim.s.crates).toBe(CRATES - 2)
    expect(t.sim.s.pole.x).toBe(dorf.def.home.x)
    expect(t.sim.world(WATCH).pole.know).toBe('home')
  })
  it('letting go too early saves nothing', () => {
    const t = atThePole()
    t.hold(2, true)
    t.run(SAVE_S - 0.5)
    t.hold(2, false)
    t.run(0.1)
    expect(t.sim.s.hand).toBe(-1)
    t.hold(2, true)
    t.run(1)
    expect(t.sim.s.saves).toBe(0)
  })
  it('is ticklish, but not twice in a row', () => {
    const t = atThePole()
    t.hold(2, true)
    t.run(0.2)
    t.put(0, 9.6, 23.9)
    t.run(0.05)
    expect(t.verb(0)).toBe('tickle')
    t.hold(0, true)
    t.run(0.8)
    expect(t.p(2).doing).toBe('giggle')
    expect(t.sim.s.hand).toBe(-1)
    expect(t.kinds(WATCH)).toContain('giggle')
    t.hold(0, false)
    t.hold(2, false)
    t.run(2.3)
    expect(t.p(2).doing).toBe('walk')
    t.hold(2, true)
    t.run(0.3)
    expect(t.sim.world(THIEF).pole.tough).toBe(true)
    expect(t.verb(0)).toBeUndefined()
  })
  it('has to stay out of the chalk ring while the pole lies there', () => {
    const b = newBody(20, 28), a = { village: dorf, watch: true, ring: true, others: [] }
    for (let i = 0; i < 400; i++) walk(b, { x: 0, y: -1 }, a)
    expect(Math.hypot(b.x - dorf.def.home.x, b.y - dorf.def.home.y)).toBeGreaterThan(RING - 0.1)
    for (let i = 0; i < 100; i++) walk(b, { x: 0, y: -1 }, { ...a, ring: false })
    expect(Math.hypot(b.x - dorf.def.home.x, b.y - dorf.def.home.y)).toBeLessThan(RING - 1)
    // A hand on a pole that nobody touched is not a rescue.
    const t = stage()
    t.put(2, 20, 20.3)
    t.run(0.1)
    expect(t.verb(2)).not.toBe('hand')
  })
  it('can’t follow anybody over the border', () => {
    const b = newBody(24.5, 6)
    for (let i = 0; i < 200; i++) walk(b, { x: 0, y: -1 }, { village: dorf, watch: true, ring: false, others: [] })
    expect(b.y).toBeGreaterThan(4)
  })
  it('runs out of light away from the lamps', () => {
    const t = stage(1, 1)
    t.p(1).oil = 0.5
    t.put(1, 13, 21)
    t.run(20)
    expect(t.p(1).oil).toBeLessThan(0.1)
    expect(beam(t.p(1).oil)).toBeLessThan(beam(1) - 3)
    const [x, y] = dorf.def.lamps[0]
    t.put(1, x + 0.6, y + 0.6)
    t.run(0.1)
    expect(t.p(1).oil).toBe(1)
  })
})

describe('what one side does not know is never sent to it', () => {
  const sees = (t: ReturnType<typeof stage>, side: Side, slot: number) => t.sim.world(side).foes.some((f) => f.slot === slot)
  it('thieves in the dark, behind a house, in a bush', () => {
    const t = stage(1, 1)
    t.put(1, 12, 23.5, 0)
    t.put(0, 17, 23.5)
    t.run(0.05)
    expect(sees(t, WATCH, 0), 'in the beam').toBe(true)
    t.p(1).dir = Math.PI
    t.run(0.05)
    expect(sees(t, WATCH, 0), 'behind his back').toBe(false)
    expect(JSON.stringify(t.sim.world(WATCH))).not.toContain('"slot":0')
    // The thief sees the lantern from afar.
    expect(sees(t, THIEF, 1)).toBe(true)
    t.put(1, 8.5, 6, Math.PI / 2)
    t.put(0, 8.5, 13.5)
    t.run(0.05)
    expect(sees(t, WATCH, 0), 'through a house').toBe(false)
    expect(sees(t, THIEF, 1)).toBe(false)
    t.put(1, 16, 23.2, Math.PI)
    t.put(0, 11.8, 23)
    t.run(0.05)
    expect(dorf.inBush(t.p(0))).toBe(true)
    expect(sees(t, WATCH, 0), 'in the bush').toBe(false)
  })
  it('a pole that is gone: they believe it is still there until they look', () => {
    const t = stage()
    t.grip(0, 0)
    t.grip(1, 3)
    for (const s of [0, 1]) t.push(s, 0.35, 1)
    t.run(2.5)
    const w = t.sim.world(WATCH), h = dorf.def.home
    expect(Math.hypot(t.sim.s.pole.x - h.x, t.sim.s.pole.y - h.y)).toBeGreaterThan(1.5)
    expect(w.pole).toMatchObject({ know: 'home', x: h.x, y: h.y, up: false, dressed: 0 })
    for (const s of [0, 1]) t.push(s, 0, 0)
    // From up here he looks straight at the empty trestles, but not far enough to see the pole itself.
    t.sim.s.pole.y += 6
    t.put(2, 20, 13.3, Math.PI / 2)
    t.run(0.05)
    expect(t.sim.world(WATCH).pole.know).toBe('gone')
  })
  it('noises too far away, and how far their own carried', () => {
    const t = stage(1, 1)
    t.put(1, 5, 34)
    t.sim.noise('step', { x: 30, y: 14 }, 6.5, THIEF, 0)
    t.run(0.05)
    expect(t.heard[WATCH]).toEqual([])
    expect(t.heard[THIEF][0]).toMatchObject({ kind: 'step', mine: true, by: 0, reach: 6.5 })
    t.sim.noise('step', { x: 9, y: 33.5 }, 6.5, THIEF, 0)
    t.run(0.05)
    const n = t.heard[WATCH][0]
    // Numbered from one, so that nobody can count what they missed.
    expect(n).toMatchObject({ id: 1, kind: 'step', mine: false, by: -1, reach: 0 })
    expect(Math.hypot(n.x - 9, n.y - 33.5)).toBeGreaterThan(0.05)
  })
  it('holds in whole nights, for everything that is sent', () => {
    for (const [i, m] of MAPS.entries()) {
      let checked = 0
      playNight(villageOf(m.id), 3, 3, 50 + i, 90, (sim) => {
        if (Math.round(sim.s.t / (1000 / 30)) % 10) return
        checked++
        for (const side of [THIEF, WATCH] as const) {
          const sent = decodeWorld(encodeWorld(3, sim.world(side)), 3)!, mine = sim.s.people.filter((p) => p.side === side && p.doing !== 'caught')
          expect(sent.mates.every((p) => sim.person(p.slot)!.side === side)).toBe(true)
          for (const f of sent.foes) {
            const real = sim.person(f.slot)!
            expect(real.side).not.toBe(side)
            expect(mine.some((p) => Math.hypot(p.x - real.x, p.y - real.y) < 15.2 && sim.v.sees(p, real)), 'nobody has a line of sight').toBe(true)
          }
          if (side === WATCH && !['seen', 'home'].includes(sent.pole.know)) expect(sent.pole.hand).toBe(-1)
          for (const n of sent.noises) if (!n.mine && n.kind === 'step') expect(n.by).toBe(-1)
        }
      })
      expect(checked).toBeGreaterThan(40)
    }
  })
})

describe('noise', () => {
  it('sneaking is silent, running is not', () => {
    const t = stage(1, 1)
    t.p(0).v = 1.8
    t.run(1)
    expect(t.kinds(THIEF)).toEqual([])
    t.p(0).v = 3.9
    t.run(1)
    expect(t.kinds(THIEF)).toContain('step')
  })
  it('geese wake up for anybody, the dog only for strangers', () => {
    const t = stage(1, 1), [gx, gy] = dorf.def.geese[0], [dx, dy] = dorf.def.dogs[0]
    t.put(1, gx + 0.8, gy)
    t.run(0.1)
    expect(t.kinds(WATCH)).toEqual(['geese'])
    t.put(1, dx, dy - 2.2)
    t.run(4)
    expect(t.kinds(WATCH)).not.toContain('dog')
    t.put(0, dx + 1.4, dy - 1.4)
    t.run(0.1)
    expect(t.kinds(THIEF)).toContain('dog')
  })
  it('washing gets caught on the pole and makes it easier to see', () => {
    const t = stage()
    Object.assign(t.sim.s.pole, { x: 24.5, y: 12.8, a: Math.PI / 2 })
    t.grip(0, 0)
    t.grip(1, 3)
    for (const s of [0, 1]) t.push(s, 0, -1)
    t.run(1.5)
    expect(t.sim.s.dressed).toBe(1)
    expect(t.kinds(THIEF)).toContain('flap')
  })
})

describe('on the wire', () => {
  it('ChaCha20 as in RFC 8439', () => {
    const key = Uint8Array.from({ length: 32 }, (_, i) => i), nonce = Uint8Array.from([0, 0, 0, 0, 0, 0, 0, 0x4a, 0, 0, 0, 0])
    const text = new TextEncoder().encode('Ladies and Gentlemen of the class of \'99: If I could offer you only one tip for the future, sunscreen would be it.')
    chacha(key, nonce, text, 1)
    expect([...text.slice(0, 16)].map((x) => x.toString(16).padStart(2, '0')).join('')).toBe('6e2e359a2568f98041ba0728dd0d6981')
    expect([...text.slice(-10)].map((x) => x.toString(16).padStart(2, '0')).join('')).toBe('0bbf74a35be6b40b8eedf2785e42874d'.slice(-20))
  })
  it('only the right key opens a snapshot, and the length gives nothing away', () => {
    const a = new Seal('ab'.repeat(32)), b = new Seal('cd'.repeat(32)), t = stage(4, 4)
    const small = a.close(encodeWorld(1, { ...t.sim.world(WATCH), foes: [] })), plain = encodeWorld(1, t.sim.world(WATCH))
    expect(a.open(small)).not.toBeNull()
    expect(b.open(small)).toBeNull()
    expect(a.open(small.slice(0, 40))).toBeNull()
    expect(a.close(plain).length).toBe(small.length)
    expect(a.close(plain)).not.toEqual(a.close(plain))
  })
  it('a snapshot survives the trip and stays under 1 kB with everybody in sight and a racket', () => {
    const t = stage(4, 4), h = dorf.def.home
    for (const p of t.sim.s.people as Person[]) Object.assign(p, { x: h.x + p.slot * 0.4, y: h.y + 7, dir: -Math.PI / 2, prog: 0.4, wait: 1 })
    for (let i = 0; i < 40; i++) t.sim.noise('clatter', h, 20, null)
    t.sim.step(1 / 30)
    const w = t.sim.world(WATCH), b = encodeWorld(9, w), back = decodeWorld(b, 9) as World
    expect(w.foes).toHaveLength(4)
    expect(new Seal('ab'.repeat(32)).close(b).length).toBeLessThan(1000)
    expect(back.pole.x).toBeCloseTo(w.pole.x, 1)
    expect(back.mates.map((m) => m.slot)).toEqual(w.mates.map((m) => m.slot))
    expect(back.noises.at(-1)!.id).toBe(w.noises.at(-1)!.id)
    expect(decodeWorld(b, 10)).toBeNull()
    expect(decodeWorld(b.slice(0, -3), 9)).toBeNull()
    const s = { run: 9, slot: 3, epoch: 2, t: 4000, x: 12.34, y: 5.6, dir: -1, v: 2, sx: -0.5, sy: 1, act: true, presses: 7 }
    expect(decodeStep(encodeStep(s), 9)).toMatchObject({ slot: 3, epoch: 2, act: true, presses: 7 })
    expect(decodeStep(encodeStep(s), 8)).toBeNull()
  })
  it('nobody gets across the village by claiming to be there', () => {
    const t = stage(1, 1)
    t.run(1)
    const e = t.p(0).epoch
    t.sim.report(0, { x: 20, y: 30, dir: 0, v: 1, sx: 0, sy: 0, act: false, presses: 0 })
    expect(t.p(0).y).toBeLessThan(3)
    expect(t.p(0).epoch).toBe(e + 1)
  })
})

describe('two devices', () => {
  /** Host and guest with a wire between them that can lose packets, on one fake clock. */
  function hall(teams: [0 | 1, 0 | 1], loss = 0) {
    const hub = new MemoryHub()
    let now = 50_000, seed = 3, kept: string | null = null
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    const state = game.createRoom('ABCD', 'h', 'Host') as unknown as MbState
    const host = new HostSession<never, never, never>(hub.join(), { me: 'h', state: state as never, epoch: 'e', now: () => now, rng: rnd, tickMs: 0 })
    const guest = new ClientSession<never, never>(hub.join(), { me: 'g', name: 'Gast', helloMs: 0, now: () => now })
    hub.flush()
    const send = (i: MbIntent) => host.send(i as never)
    send({ type: 'village', team: teams[0] })
    guest.send({ type: 'village', team: teams[1] } as never)
    hub.flush()
    send({ type: 'start' })
    hub.flush()
    const view = (s: { getSnapshot(): { view: unknown } }) => s.getSnapshot().view as MbView
    const wire: Uint8Array[] = []
    guest.rt.onFast((b) => wire.push(b))
    const lossy = (rt: typeof host.rt) => ({ ...rt, fast: (b: Uint8Array) => void (rnd() >= loss && rt.fast(b)) })
    const boss = () => new NightRuntime(view(host).match!, { rt: lossy(host.rt), isHost: true, me: 'h', key: view(host).key, secret: view(host).secret!, send, now: () => now, load: () => kept, save: (s) => (kept = s) })
    const visitor = () => new NightRuntime(view(guest).match!, { rt: lossy(guest.rt), isHost: false, me: 'g', key: view(guest).key, secret: null, send: () => {}, now: () => now })
    const w = { h: boss(), g: visitor() }
    const go = (secs: number, a: Partial<Input> = {}, b: Partial<Input> = {}) => {
      const rest = { x: 0, y: 0, act: false }
      for (let i = 0; i < Math.round(secs * 60); i++) {
        now += 1000 / 60
        if (view(host).match) w.h.match = view(host).match!
        w.h.update(1 / 60, { ...rest, ...a })
        hub.flush()
        w.g.update(1 / 60, { ...rest, ...b })
        hub.flush()
      }
    }
    return { w, go, view: () => view(host), theirs: () => view(guest), host, guest, hub, boss, visitor, wire, send, saved: () => JSON.parse(kept!).s as Sim['s'] }
  }
  it('walk on their own at once, and agree about it, over a bad line', () => {
    const { w, go } = hall([0, 0], 0.3)
    go(7.2)
    const { x, y } = w.g.body!
    const dir = w.g.village.w / 2 > x ? 1 : -1, down = w.g.village.h / 2 > y ? 1 : -1
    go(1, {}, { x: dir * 0.7, y: down * 0.7 })
    go(0.5)
    expect(Math.hypot(w.g.body!.x - x, w.g.body!.y - y)).toBeGreaterThan(1.5)
    const there = w.h.people.get(w.g.slot)!
    expect(Math.hypot(there.x - w.g.body!.x, there.y - w.g.body!.y)).toBeLessThan(0.15)
  })
  it('the other village gets packets it can’t open, and a view without the key', () => {
    const { w, go, view, theirs, wire } = hall([0, 1])
    go(9)
    const side = w.g.side
    expect(w.h.side).not.toBe(side)
    expect(w.g.world!.side).toBe(side)
    const { keys } = view().secret!, json = JSON.stringify(theirs())
    expect(json).toContain(keys[side])
    expect(json).not.toContain(keys[1 - side])
    expect(json).not.toContain('seed')
    const mine = new Seal(theirs().key!)
    const opened = wire.map((b) => mine.open(b)).filter((b) => b !== null).map((b) => decodeWorld(b, 1)!)
    expect(wire.length).toBeGreaterThan(opened.length * 1.8)
    expect(opened.every((o) => o.side === side)).toBe(true)
  })
  it('carry the pole together, and both see it in the same place', () => {
    const { w, go } = hall([0, 0], 0.2)
    go(7.2)
    const sim = w.h.sim!, at = (slot: number, g: number) => {
      const p = sim.person(slot)!, s = standAt(sim.s.pole, g)
      Object.assign(p, { x: s.x, y: s.y, epoch: p.epoch + 1 })
    }
    // Only the two of them tonight.
    sim.s.people = sim.s.people.filter((p) => p.slot === w.h.slot || p.slot === w.g.slot)
    at(w.h.slot, 0)
    at(w.g.slot, 3)
    go(0.4)
    expect(w.g.deed?.verb).toBe('lift')
    go(0.1, { act: true }, { act: true })
    go(0.4)
    expect(w.g.me!.doing).toBe('hold')
    go(2, { x: 0, y: 0.6 }, { x: 0, y: 1 })
    go(0.6)
    const h = w.h.sim!.s.pole
    expect(h.y).toBeGreaterThan(w.h.village.def.home.y + 1)
    for (const r of [w.h, w.g]) expect(Math.hypot(r.pole.x - h.x, r.pole.y - h.y)).toBeLessThan(0.15)
    expect(Math.abs(w.g.pole.a - h.a)).toBeLessThan(0.08)
  })
  it('a reload on either side goes on where it stopped; a silent phone is played by the computer', () => {
    const { w, go, boss, visitor, saved } = hall([0, 0])
    w.h.autopilot = w.g.autopilot = true
    go(20)
    // The save is up to a second old, and that second is played again with other dice: measure from there.
    const was = saved()
    w.h.dispose()
    w.g.dispose()
    w.h = boss()
    w.g = visitor()
    go(0.5)
    const { s } = w.h.sim!, secs = (s.t - was.t) / 1000
    expect(secs).toBeLessThan(1.7)
    s.people.forEach((p, i) => {
      const o = was.people[i]
      if (o.doing !== 'caught' && p.doing !== 'caught') expect(Math.hypot(p.x - o.x, p.y - o.y)).toBeLessThan(RUN.thief * secs + 0.3)
    })
    expect(w.g.world!.t).toBeGreaterThan(12_000)
    const slot = w.g.slot
    w.g = { update: () => {} } as unknown as NightRuntime
    go(3)
    expect(w.h.sim!.person(slot)!.bot).toBe(true)
    w.g = visitor()
    go(0.5)
    expect(w.h.sim!.person(slot)!.bot).toBe(false)
  })
  it('hand in a report when it is over, and swap', () => {
    const { w, go, view, send, boss } = hall([0, 1])
    go(8)
    send({ type: 'skip' })
    go(0.3)
    expect(view().match!.phase).toBe('dawn')
    expect(view().match!.results[0]).toMatchObject({ stolen: false, caught: 0 })
    const side = w.h.side
    send({ type: 'next' })
    w.h.dispose()
    w.h = boss()
    expect(w.h.side).toBe(1 - side)
    go(1)
    expect(w.h.sim!.s.people).toHaveLength(6)
  })
})

describe('the room', () => {
  const env = (now: number) => ({ now, rng: () => 0.4 })
  function room(ids: string[]) {
    let s = game.createRoom('ABCD', ids[0], ids[0]) as unknown as MbState, now = 1000
    const act = (by: string, intent: unknown) => void (s = game.reduce(s as never, { type: 'intent', by, intent: intent as MbIntent }, env(now)) as unknown as MbState)
    for (const id of ids.slice(1)) act(id, { type: 'join', name: id })
    return { act, get s() { return s }, wait: (ms: number) => ((now += ms), (s = game.reduce(s as never, { type: 'tick' }, env(now)) as unknown as MbState)), view: (id: string) => game.viewFor(s as never, id) as unknown as MbView }
  }
  const people = (n: number) => Array.from({ length: n }, (_, i) => `p${i}`)
  it.each([1, 2, 3, 5, 7, 8])('%i people make two full villages', (n) => {
    const r = room(people(n))
    r.act('p0', { type: 'start' })
    const crew = r.s.match!.crew, size = Math.max(3, Math.ceil(n / 2))
    for (const t of [0, 1]) expect(crew.filter((c) => c.team === t)).toHaveLength(size)
    expect(crew.filter((c) => !c.bot)).toHaveLength(n)
    expect(new Set(crew.map((c) => c.slot)).size).toBe(crew.length)
  })
  it('friends can stick together, up to four of them, and then begin as thieves', () => {
    const r = room(people(5))
    for (const p of people(5)) r.act(p, { type: 'village', team: 1 })
    expect(Object.values(r.s.villages)).toHaveLength(PER_SIDE)
    r.act('p4', { type: 'leave' })
    r.act('p0', { type: 'start' })
    const m = r.s.match!
    expect(m.crew.filter((c) => c.team === 1).every((c) => !c.bot)).toBe(true)
    expect(sideOf(m, m.crew[0])).toBe(THIEF)
    expect(seat({ players: r.s.players, villages: r.s.villages }, 3, []).filter((c) => c.bot)).toHaveLength(4)
  })
  const report = (crates: number, stolen = true) => ({ type: 'report', report: { stolen, crates, caught: 1, saves: 0, far: 100, secs: 60, mess: 1, deeds: {} } satisfies NightResult })
  it('two nights, then the crates are counted', () => {
    const r = room(people(2))
    r.act('p0', { type: 'start' })
    r.act('p1', report(9))
    expect(r.s.match!.phase).toBe('night')
    r.wait(8000)
    r.act('p0', report(9, false))
    expect(r.s.match!.phase, 'too early for a night without theft').toBe('night')
    r.act('p0', report(9))
    expect(r.s.match!.phase).toBe('dawn')
    expect(r.s.secret).toBeNull()
    r.act('p0', { type: 'next' })
    r.wait(8000)
    r.act('p0', report(4))
    const m = r.s.match!
    expect(m.phase).toBe('final')
    expect(cratesOf(m, m.first)).toBe(9)
    expect(winnerOf(m)).toBe(m.first)
    expect(r.s.wins[m.first]).toBe(1)
  })
  it('doesn’t wait forever for a host whose night got lost', () => {
    const r = room(people(2))
    r.act('p0', { type: 'start' })
    r.wait(3 * 60_000 + GRACE_MS + 8000)
    expect(r.s.match!.phase).toBe('dawn')
    expect(r.s.match!.results[0]).toMatchObject({ stolen: false, crates: 0 })
  })
  it('late guests step in for a bot, and the computer for whoever is sent home', () => {
    const r = room(people(2))
    r.act('p0', { type: 'start' })
    r.act('late', { type: 'join', name: 'Late' })
    const c = r.s.match!.crew.find((c) => c.id === 'late')!
    expect(c).toMatchObject({ bot: false, name: 'Late' })
    expect(r.view('late').key).toBe(r.s.secret!.keys[sideOf(r.s.match!, c)])
    r.act('p0', { type: 'kick', target: 'late' })
    expect(r.s.match!.crew[c.slot]).toMatchObject({ bot: true })
    expect(r.view('nobody').key).toBeNull()
    expect(r.view('p1').secret).toBeUndefined()
  })
})

describe('bots under the pole', () => {
  it.each([0, 1, 2, 3])('go along with where a person pushes (road %i)', (exit) => {
    const sim = new Sim(dorf, 5, [0, 1, 2].map((slot) => ({ slot, side: THIEF, bot: slot > 0 }))), gang = new Gang(dorf, () => 0.5), bodies = new Map(), e = dorf.def.exits[exit], h = dorf.def.home
    // Somebody who just walks where they want to go, and never thinks about the other end.
    const beyond = { x: e.x + (e.x - h.x), y: e.y + (e.y - h.y) }
    for (const [i, g] of [0, 1, 3].entries()) Object.assign(sim.person(i)!, { ...standAt(sim.s.pole, g), doing: 'hold', grip: g })
    sim.s.up = true
    for (let i = 0; i < 30 * 60 && !sim.s.stolen; i++) {
      const p = sim.person(0)!, dx = beyond.x - p.x, dy = beyond.y - p.y, l = Math.hypot(dx, dy) || 1
      sim.report(0, { x: p.x, y: p.y, dir: 0, v: 0, sx: dx / l, sy: dy / l, act: false, presses: 0 })
      for (const slot of [1, 2]) stepBot(sim, slot, gang, bodies, new Set([0]))
      sim.step(1 / 30)
    }
    expect(sim.s.stolen).toBeGreaterThan(0)
    expect(Math.hypot(sim.s.pole.x - e.x, sim.s.pole.y - e.y)).toBeLessThan(6)
  })
})

describe('two villages of bots', () => {
  // A dozen nights each: enough to notice when one side can't win any more.
  it.each(MAPS.flatMap((m) => [3, 4].map((size) => ({ id: m.id, size }))))('$id, $size against $size: either side can win', ({ id, size }) => {
    const all = Array.from({ length: 14 }, (_, n) => playNight(villageOf(id), size, size, 400 + n * 31, 180))
    const won = all.filter((r) => r.stolen).length, mean = (f: (r: NightResult) => number) => (all.reduce((s, r) => s + f(r), 0) / all.length).toFixed(1)
    console.log(`${id} ${size}v${size}: stolen ${won}/${all.length}, crates ${mean((r) => r.crates)}, caught ${mean((r) => r.caught)}, saved ${mean((r) => r.saves)}, ${mean((r) => r.secs)} s`)
    expect(won).toBeGreaterThanOrEqual(3)
    expect(won).toBeLessThanOrEqual(13)
    expect(new Set(all.map((r) => r.crates)).size).toBeGreaterThan(3)
  })
})
it('the pole is as long as they say', () => expect(HALF * 2).toBe(8))
