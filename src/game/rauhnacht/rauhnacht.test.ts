import { describe, expect, it } from 'vitest'
import type { Realtime } from '../../net/session'
import { waysOf } from './bot'
import { decodeStep, decodeWorld, encodeStep, encodeWorld } from './codec'
import { game, perchtenFor } from './game'
import { PLACES, placeOf, startAt } from './map'
import { NightRuntime, Puppets, SIM_DT } from './night'
import { BALL, HEX, LATER, Sim, SOONER, TRUCE, WARMTH } from './sim'
import type { RnIntent, RnState, Role, World } from './types'

const seeded = (n: number) => () => ((n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 2 ** 32)
const ROLES4: Record<number, Role> = { 0: 'percht', 1: 'folk', 2: 'gendarm', 3: 'folk' }
const HOME = placeOf('finsterau'), { village, fires: FIRES } = HOME
const WARM = { 0: 3, 1: 3, 2: 3, 3: 3 }

/** A night where everybody stands exactly where the test puts them. */
function night(roles = ROLES4) {
  const sim = new Sim(HOME, roles, WARM, 4)
  const put = (slot: number, x: number, y: number, dir = 0) => sim.person(slot) && Object.assign(sim.person(slot)!, { x, y, dir, stepAt: { x, y } })
  const run = (secs: number) => {
    for (let t = 0; t < secs - 1e-6; t += SIM_DT) sim.step(SIM_DT)
  }
  const say = (slot: number, use: boolean, ball = 0) => {
    const p = sim.person(slot)!
    sim.report(slot, { x: p.x, y: p.y, dir: p.dir, v: 0, use, balls: p.ack + ball })
  }
  // Out of everybody's way, in different corners.
  put(0, 24, 15), put(1, 5, 5), put(2, 39, 5), put(3, 39, 35)
  return { sim, put, run, say }
}

describe('the night', () => {
  it('a Percht turns somebody to straw, and nobody hears of it until they are found', () => {
    const { sim, put, run, say } = night()
    put(1, 25, 15)
    run(HEX.first + 0.1)
    say(0, true)
    run(1)
    expect(sim.person(1)!.alive).toBe(false)
    expect(sim.s.dawn).toBe(240_000 + LATER * 1000)
    expect(sim.world(3)).toMatchObject({ dolls: [], found: [], news: [] })
    say(0, false)
    put(0, 5, 35), put(2, 25, 16)
    run(0.1)
    expect(sim.world(2).dolls).toMatchObject([{ slot: -1 }])
    say(2, true)
    run(1.3)
    expect(sim.world(3).found).toEqual([{ slot: 1, role: 'folk' }])
  })
  it('only the Gendarm reads whose tracks they are', () => {
    const { sim, put, run, say } = night()
    put(1, 25, 15), put(3, 26, 16)
    run(HEX.first + 0.1)
    say(0, true)
    run(1)
    put(0, 23, 14)
    sim.person(0)!.stepAt = { x: 24, y: 15 }
    run(0.05)
    put(0, 5, 35), put(2, 25, 16)
    sim.person(0)!.stepAt = { x: 5, y: 35 }
    say(2, true)
    run(1.3)
    expect(sim.world(2).tracks.some((q) => q.hot)).toBe(true)
    expect(sim.world(3).tracks.length).toBeGreaterThan(0)
    expect(sim.world(3).tracks.some((q) => q.hot)).toBe(false)
  })
  it('a burning fire protects, and lighting one brings the dawn closer, unless a Percht does it', () => {
    const { sim, put, run, say } = night()
    const [x, y] = FIRES[0]
    put(1, x + 1, y)
    say(1, true)
    run(2.1)
    expect(sim.s.dawn).toBe(240_000 - SOONER * 1000)
    say(1, false)
    put(0, x + 1, y + 1)
    run(HEX.first)
    say(0, true)
    run(2)
    expect(sim.person(1)!.alive).toBe(true)
    const [x2, y2] = FIRES[4]
    say(0, false)
    run(0.1)
    put(0, x2 + 1, y2)
    say(0, true)
    run(2.1)
    expect(sim.world(1).fires).toBe(0b10001)
    expect(sim.s.dawn).toBe(240_000 - SOONER * 1000)
  })
  it('three balls are enough, walls stop them, and hurting your own side is remembered', () => {
    const { sim, put, run, say } = night()
    put(1, 24, 13), put(3, 28, 13)
    say(1, false, 1)
    run(TRUCE + 0.1)
    expect(sim.person(3)!.warm).toBe(WARMTH)
    for (let i = 0; i < 3; i++) say(1, false, 1), run(BALL.cool + 0.05)
    expect(sim.person(3)!.alive).toBe(false)
    expect(sim.result().harm[1]).toBe(3)
    put(1, 14.8, 9), put(0, 7, 9), (sim.person(1)!.dir = Math.PI)
    say(1, false, 1)
    run(1)
    expect(sim.person(0)!.warm).toBe(WARMTH)
  })
  it('ends when one side is gone, or at dawn', () => {
    const a = night()
    a.sim.s.t = a.sim.s.dawn - 10
    a.run(0.1)
    expect(a.sim.s.over).toBe(1)
    const b = night({ 0: 'percht', 1: 'folk' })
    b.put(1, 25, 15)
    b.run(HEX.first + 0.1)
    b.say(0, true)
    b.run(1)
    expect(b.sim.result()).toMatchObject({ winner: 2, fates: [{ slot: 1, by: 0 }] })
  })
  it('lets nobody jump across the village', () => {
    const { sim, run } = night()
    run(1)
    const { epoch } = sim.person(1)!
    sim.report(1, { x: 38, y: 34, dir: 0, v: 3, use: false, balls: 0 })
    expect(sim.person(1)).toMatchObject({ x: 5, y: 5, epoch: epoch + 1 })
  })
})

describe('what people may know', () => {
  it('nobody is told about people behind houses, in bushes, or what anybody is', () => {
    const { sim, put, run } = night()
    put(1, 7, 9), put(3, 15, 9)
    expect(sim.world(1).people).toEqual([])
    const [bx, by, bw, bh] = village.def.bushes[0], hidden = { x: bx + bw / 2, y: by + bh / 2 }
    put(1, hidden.x, hidden.y), put(3, hidden.x + 4, hidden.y)
    run(0.1)
    expect(sim.world(3).people).toEqual([])
    expect(sim.world(1).people.map((p) => p.slot)).toEqual([3])
    expect(sim.world(1).pack).toEqual([])
    expect(JSON.stringify(sim.world(1).people)).not.toMatch(/percht|role/)
  })
  it('the room tells each player only their own role', () => {
    let s: RnState = game.createRoom('ABCD', 'p0', 'A') as RnState
    const env = { now: 1000, rng: seeded(3) }
    const act = (by: string, intent: unknown) => (s = game.reduce(s, { type: 'intent', by, intent: intent as RnIntent }, env) as RnState)
    for (const id of ['p1', 'p2', 'p3']) act(id, { type: 'join', name: id })
    act('p0', { type: 'start' })
    expect(Object.values(s.secret!.roles).filter((r) => r === 'percht')).toHaveLength(perchtenFor(7))
    const v = JSON.stringify(game.viewFor(s, 'p1'))
    expect(v).not.toContain('"roles":{')
    expect(v).not.toContain('secret')
    env.now += 60_000
    act('p0', { type: 'report', report: { winner: 1, secs: 50, fates: [], harm: { 1: 2 } } })
    expect(s.round!.roles).toBeTruthy()
    expect(s.chill).toEqual(['p1'])
    act('p0', { type: 'start' })
    expect(s.secret!.warm[1]).toBe(WARMTH - 1)
  })
})

it('packets survive the trip, and rubbish does not', () => {
  const sim = new Sim(HOME, ROLES4, WARM, 4), puppets = new Puppets(seeded(5))
  for (let i = 0; i < 900; i++) puppets.step(sim, [0, 1, 2, 3]), sim.step(SIM_DT)
  for (const slot of [0, 1, 2, 3]) {
    const w = sim.world(slot), b = encodeWorld(7, w), back = decodeWorld(b, 7) as World
    expect(b.length).toBeLessThan(1100)
    expect(back.people.map((p) => p.slot)).toEqual(w.people.map((p) => p.slot))
    expect(back.tracks).toHaveLength(w.tracks.length)
    expect(back.me.role).toBe(w.me.role)
    expect(decodeWorld(b, 8)).toBeNull()
    expect(decodeWorld(b.slice(0, -1), 7)).toBeNull()
  }
  const s = { run: 7, slot: 1, epoch: 2, t: 1234, x: 12.5, y: 8.25, dir: 0, v: 2, use: true, balls: 9 }
  expect(decodeStep(encodeStep(s), 7)).toEqual(s)
})

describe.each(PLACES.map((p) => ({ id: p.id, name: p.name })))('$name', ({ id }) => {
  const place = placeOf(id), { village: v, def } = place, ways = waysOf(place)
  it('has everything where people can get to it', () => {
    expect(place.fires.length).toBeLessThanOrEqual(8)
    for (let i = 0; i < 10; i++) expect(v.push(startAt(place, i, 10).x, startAt(place, i, 10).y, 0.32, true), `start ${i}`).toBeNull()
    for (const [x, y] of place.fires) {
      expect(v.push(x, y, 0.7, true), `fire at ${x}/${y}`).toBeNull()
      expect(ways.steps(startAt(place, 0, 10), { x, y }), `way to the fire at ${x}/${y}`).toBeGreaterThan(0)
    }
    for (const [x, y, w, h] of def.bushes) expect(ways.steps(startAt(place, 0, 10), { x: x + w / 2, y: y + h / 2 }), `way to the bush at ${x}/${y}`).toBeGreaterThan(0)
  })
  it('locks nobody in', () => {
    const lost = ways.free.flatMap((free, i) => (free && ways.steps({ x: (i % v.w) + 0.5, y: Math.floor(i / v.w) + 0.5 }, startAt(place, 0, 10)) < 0 ? [`${i % v.w}/${Math.floor(i / v.w)}`] : []))
    expect(lost).toEqual([])
  })
  it('is an open contest between bots', () => {
    const wins = [0, 0, 0], N = 40
    let secs = 0, fell = 0
    for (let g = 0; g < N; g++) {
      const rng = seeded(g * 77 + 1), n = 6 + (g % 4), bad = perchtenFor(n)
      const roles = Object.fromEntries(Array.from({ length: n }, (_, i): [number, Role] => [i, i < bad ? 'percht' : i === bad ? 'gendarm' : 'folk']))
      const sim = new Sim(place, roles, {}, 4), puppets = new Puppets(rng), all = Object.keys(roles).map(Number)
      for (let i = 0; i < 30 * 600 && !sim.s.over; i++) puppets.step(sim, all), sim.step(SIM_DT)
      wins[sim.s.over]++
      secs += sim.s.t / 1000 / N
      fell += sim.s.fates.length / N
    }
    console.log(id, { village: wins[1], perchten: wins[2], secs: Math.round(secs), fell: Math.round(fell * 10) / 10 })
    expect(wins[0]).toBe(0)
    expect(wins[1]).toBeGreaterThan(N * 0.25)
    expect(wins[2]).toBeGreaterThan(N * 0.25)
  }, 60_000)
})

it('sends every player their own snapshot, addressed to them alone', () => {
  const sent: { b: Uint8Array; to: string[] }[] = [], ids = ['p0', 'p1', 'p2', 'p3']
  const none = () => () => {}
  const rt = { fast: (b: Uint8Array, skip?: (id: string) => boolean) => void sent.push({ b, to: ids.filter((i) => !skip?.(i)) }), onFast: none, near() {}, onNear: none, event() {}, onEvent: none } as unknown as Realtime
  const crew = ids.map((id, slot) => ({ slot, id, name: id, bot: false }))
  const run = new NightRuntime({ n: 1, phase: 'night', map: 'finsterau', startAt: 0, endsAt: 1e6, crew, gendarm: 2, report: null, roles: null }, { rt, isHost: true, me: 'p0', secret: { roles: ROLES4, warm: WARM, seed: 1 }, minutes: 4, send() {}, now: () => 500 })
  run.update(0.1)
  expect(sent).toHaveLength(3)
  for (const { b, to } of sent) expect(to).toEqual([`p${decodeWorld(b, 1)!.me.slot}`])
})
