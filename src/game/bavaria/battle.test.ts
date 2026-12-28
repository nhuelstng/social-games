import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Realtime } from '../../net/session'
import { BattleRuntime } from './battle'
import { game, sidesFor } from './game'
import type { Battle, BvIntent, BvState } from './types'

beforeEach(() => void vi.useFakeTimers({ toFake: ['performance', 'Date'] }))
afterEach(() => void vi.useRealTimers())

const run: Battle = {
  n: 3, phase: 'battle', map: 'voralpen', seed: 12, level: 'normal', minutes: 0, brisk: false, outcome: null,
  sides: [
    { id: 'host', name: 'H', bot: false, people: 'wien', team: 0 },
    { id: 'a', name: 'A', bot: false, people: 'tirol', team: 1 },
    { id: 'bot:0', name: 'M', bot: true, people: 'franken', team: 2 },
  ],
}
/** A host and guests on a network that loses and delays the fast lane; `fast: false` is the detour. */
function net(fast = true) {
  type Ear = (e: never, from: string) => void
  const ears = new Map<string, { event: Set<Ear>; fast: Set<Ear> }>(), post: { at: number; go: () => void }[] = []
  let now = 0, k = 1
  const rnd = () => (k = (k * 16807) % 2147483647) / 2147483647
  const deliver = (to: string, kind: 'event' | 'fast', data: unknown, from: string) => {
    if (kind === 'fast' && (!fast || rnd() < 0.3)) return
    const copy = kind === 'event' ? JSON.parse(JSON.stringify(data)) : data
    post.push({ at: now + (kind === 'event' ? (fast ? 60 : 400) : 20 + rnd() * 80), go: () => ears.get(to)?.[kind].forEach((f) => f(copy as never, from)) })
  }
  const plug = (me: string): Realtime => {
    const mine = { event: new Set<Ear>(), fast: new Set<Ear>() }
    ears.set(me, mine)
    const others = () => (me === 'host' ? [...ears.keys()].filter((x) => x !== 'host') : ['host'])
    return {
      event: (e) => others().forEach((o) => deliver(o, 'event', e, me)),
      fast: (b) => others().forEach((o) => deliver(o, 'fast', b, me)),
      onEvent: (f) => (mine.event.add(f as Ear), () => mine.event.delete(f as Ear)),
      onFast: (f) => (mine.fast.add(f as Ear), () => mine.fast.delete(f as Ear)),
      near: () => {},
      onNear: () => () => {},
    } as Realtime
  }
  const all: BattleRuntime[] = []
  return {
    plug, all, unplug: (id: string) => ears.delete(id),
    pass(ms: number) {
      for (const end = now + ms; now < end; ) {
        now += 20
        vi.advanceTimersByTime(20)
        // Reliable messages arrive in order: same delay, stable sort.
        const due = post.filter((p) => p.at <= now)
        post.splice(0, post.length, ...post.filter((p) => p.at > now))
        due.forEach((p) => p.go())
        for (const r of all) r.update(0.02)
      }
    },
  }
}
const join = (n: ReturnType<typeof net>, me: string, store: { s: string | null } = { s: null }, sent: BvIntent[] = []) => {
  const r = new BattleRuntime(run, { rt: n.plug(me), isHost: me === 'host', me, send: (i) => sent.push(i), load: () => store.s, save: (s) => void (store.s = s) })
  r.setRun(run, ['host', 'a', 'late'])
  n.all.push(r)
  return r
}
/** Guests are a little behind: compare what everybody had at the same tick. */
function same(n: ReturnType<typeof net>, a: BattleRuntime, b: BattleRuntime) {
  const sums = new Map<number, number>()
  let checked = 0
  for (let i = 0; i < 100; i++) {
    n.pass(40)
    sums.set(a.sim!.s.t, a.sim!.sum())
    if (sums.has(b.sim!.s.t)) checked++, expect(b.sim!.sum()).toBe(sums.get(b.sim!.s.t))
  }
  expect(checked).toBeGreaterThan(20)
}

describe('a battle on several devices', () => {
  it.each([[true, 12], [false, 30]])('stays the same everywhere (fast lane: %s)', (fast, lag) => {
    const n = net(fast), host = join(n, 'host'), a = join(n, 'a')
    n.pass(3000)
    expect(a.sim).not.toBeNull()
    const folk = a.sim!.s.units.filter((u) => u.own === 1 && u.k === 'leit').map((u) => u.id)
    a.command({ c: 'go', ids: folk, x: 1, y: 1, t: a.sim!.node(12, 12, () => true, 99) })
    n.pass(2500)
    expect(a.sim!.s.units.filter((u) => u.own === 1 && u.o === 'work')).toHaveLength(4)
    n.pass(40_000)
    same(n, host, a)
    expect(host.sim!.s.t - a.sim!.s.t).toBeLessThan(lag)
    expect(a.syncs).toBe(1)
  })
  it('lets somebody in late, and survives reloads of either', () => {
    const n = net(), store = { s: null as string | null }
    let host = join(n, 'host', store)
    const a = join(n, 'a')
    n.pass(20_000)
    const late = join(n, 'late')
    n.pass(3000)
    expect(late.slot).toBe(-1)
    same(n, host, late)
    host.dispose()
    n.all.splice(n.all.indexOf(host), 1)
    n.pass(4000)
    expect(a.waiting).toBe(true)
    const t = JSON.parse(JSON.parse(store.s!).s).t
    host = join(n, 'host', store)
    expect(host.sim!.s.t).toBe(t)
    n.pass(4000)
    expect(a.waiting).toBe(false)
    same(n, host, a)
    same(n, host, late)
  })
  it('notices when a device got it wrong, and puts it right', () => {
    const n = net(), host = join(n, 'host'), a = join(n, 'a')
    n.pass(5000)
    a.sim!.s.units[0].x += 0.5
    n.pass(6000)
    expect(a.syncs).toBe(2)
    same(n, host, a)
  })
  it('stands still for everybody, and goes on', () => {
    const n = net(), host = join(n, 'host'), a = join(n, 'a')
    n.pass(4000)
    host.setStill(true)
    n.pass(2500)
    const t = [host.sim!.s.t, a.sim!.s.t]
    n.pass(3000)
    expect([host.sim!.s.t, a.sim!.s.t]).toEqual(t)
    expect(a.waiting).toBe(false)
    host.setStill(false)
    n.pass(3000)
    expect(a.sim!.s.t).toBeGreaterThan(t[1] + 15)
  })
  it('looks after a village whose player is away', () => {
    const n = net(), host = join(n, 'host')
    host.setRun(run, ['host'])
    n.pass(40_000)
    expect(host.sim!.s.units.filter((u) => u.own === 1).length).toBeGreaterThan(5)
    expect(host.sim!.s.units.filter((u) => u.own === 0)).toHaveLength(5)
  })
  it('hands in the result', () => {
    const n = net(), sent: BvIntent[] = [], host = join(n, 'host', undefined, sent)
    n.pass(1000)
    host.stop()
    n.pass(300)
    expect(sent[0]).toMatchObject({ type: 'report', n: 3, outcome: { how: 'stopped' } })
  })
})

describe('the room', () => {
  const env = { now: 0, rng: () => 0.4 }
  const room = (names: string[], settings: object) => {
    let s = game.createRoom('ABCD', 'p0', 'P0') as BvState
    const say = (by: string, intent: object) => (s = game.reduce(s, { type: 'intent', by, intent: intent as never }, env) as BvState)
    names.forEach((n) => say(n, { type: 'join', name: n }))
    say('p0', { type: 'settings', settings })
    return { say, get s() { return s } }
  }
  it('never lets anybody fight alone, and splits the teams', () => {
    const teams = (names: string[], settings: object) => sidesFor(room(names, settings).s, env.rng).map((x) => `${x.bot ? 'b' : 'p'}${x.team}`).join(' ')
    expect(teams([], { rivals: 0 })).toBe('p0 b1')
    expect(teams(['p1'], { rivals: 0 })).toBe('p0 p1')
    expect(teams(['p1'], { rivals: 3 })).toBe('p0 p1 b2 b3')
    expect(teams(['p1', 'p2'], { rivals: 0, mode: 'together' })).toBe('p0 p0 p0 b1')
    expect(teams(['p1'], { rivals: 0, mode: 'pairs' })).toBe('p0 p1 b0 b1')
    expect(teams(['p1', 'p2', 'p3'], { rivals: 2, mode: 'together' })).toBe('p0 p1 p2 p3')
  })
  it('gives latecomers a village from the computer, and the mayor one that was left for good', () => {
    const r = room(['p1'], { rivals: 1 })
    r.say('p1', { type: 'pick', people: 'salzburg' })
    r.say('p0', { type: 'start' })
    expect(r.s.run!.sides.map((x) => x.id)).toEqual(['p0', 'p1', 'bot:0'])
    expect(r.s.run!.sides[1].people).toBe('salzburg')
    r.say('p2', { type: 'join', name: 'Late' })
    expect(r.s.run!.sides[2]).toMatchObject({ id: 'p2', name: 'Late', bot: false })
    r.say('p0', { type: 'kick', target: 'p1' })
    expect(r.s.run!.sides[1]).toMatchObject({ bot: true, people: 'salzburg' })
  })
})
