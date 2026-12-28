import { describe, expect, it, vi } from 'vitest'
import type { PartyAction } from '../party/party'
import { confusable, CONTROLS, ctlOf, isSet } from './controls'
import { playRun, SKILLS } from './crew'
import { COUNTDOWN_MS, game, GRACE, honours, INSPECTIONS, shiftPlan } from './game'
import type { KcIntent, KcState, KcView, Kind, Run, Seat } from './types'

// The simulated crews need longer than the usual 5 s on a busy machine.
vi.setConfig({ testTimeout: 60_000 })

const seeded = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

function kitchen(players: number, seed = 1) {
  const rng = seeded(seed)
  const t = { now: 1_000_000 }
  let s = game.createRoom('ABCD', 'p0', 'P0') as KcState
  const act = (a: PartyAction) => {
    s = game.reduce(s, a, { now: t.now, rng }) as KcState
  }
  const send = (by: string, i: KcIntent | { type: 'join'; name: string } | { type: 'leave' } | { type: 'kick'; target: string }) =>
    act({ type: 'intent', by, intent: i })
  for (let i = 1; i < players; i++) send(`p${i}`, { type: 'join', name: `P${i}` })
  const k = {
    send,
    get s() {
      return s
    },
    set s(x: KcState) {
      s = x
    },
    get r() {
      return s.run!
    },
    t,
    view: (id: string) => game.viewFor(s, id) as KcView,
    seat: (id: string) => s.run!.seats.find((x) => x.id === id)!,
    wait: (ms: number) => {
      for (let left = ms; left > 0; left -= 500) {
        t.now += Math.min(500, left)
        act({ type: 'tick' })
      }
    },
    online: (id: string, connected: boolean) => act({ type: 'connection', playerId: id, connected }),
    ids: () => s.run!.seats.map((x) => x.id),
    /** Into the first shift. */
    open: () => {
      send('p0', { type: 'start' })
      for (const p of s.players) send(p.id, { type: 'ready' })
      k.wait(COUNTDOWN_MS + 500)
      expect(s.run!.phase).toBe('shift')
    },
    owner: (ctl: number) => s.run!.seats.find((x) => x.panel.some((c) => c.id === ctl))!,
    /** Do what this player's slip says. */
    obey: (id: string) => {
      const o = k.seat(id).order!
      const who = k.owner(o.ctl)
      send(who.id, { type: 'do', ctl: o.ctl, v: o.want, n: who.ack + 1 })
      return who.id
    },
    /** Start a happening here and now. */
    happen: (kind: Kind) => {
      s = { ...s, run: { ...s.run!, plan: [{ at: 0, kind }], event: null } }
      act({ type: 'tick' })
      return s.run!.event!
    },
  }
  return k
}
/** Things on nobody's slip. */
const idle = (r: Run, x: Seat) => x.panel.filter((c) => !r.seats.some((y) => y.order?.ctl === c.id))

describe('panels', () => {
  it('never hold two things that could be mistaken for each other, even at a full table in late shifts', () => {
    for (let seed = 0; seed < 25; seed++) {
      const k = kitchen(2 + (seed % 7), seed)
      k.send('p0', { type: 'start' })
      for (let shift = 1; shift <= 6; shift++) {
        const { size } = { size: shiftPlan(shift, 4, 'regular').panel }
        const all = k.r.seats.flatMap((x) => x.panel.map((c) => ctlOf(c.key)))
        for (const x of k.r.seats) {
          expect(x.panel).toHaveLength(size)
          // Something to set and something to press on every panel.
          const settings = x.panel.filter((c) => isSet(ctlOf(c.key))).length
          expect(settings).toBeGreaterThan(0)
          expect(settings).toBeLessThan(size)
        }
        for (const [i, a] of all.entries()) for (const b of all.slice(i + 1)) expect(confusable(a, b), `${a.name} / ${b.name}`).toBe(false)
        k.send('p0', { type: 'skip' })
        k.wait(COUNTDOWN_MS + 500)
        k.s = { ...k.s, run: { ...k.r, done: k.r.goal, event: null, plan: [] } }
        k.wait(500)
        expect(k.r.shift).toBe(shift + 1)
      }
    }
  })

  it('are new in every shift', () => {
    const k = kitchen(4)
    k.open()
    const before = k.r.seats.flatMap((x) => x.panel.map((c) => c.key))
    k.s = { ...k.s, run: { ...k.r, done: k.r.goal } }
    k.wait(500)
    expect(k.r.phase).toBe('break')
    expect(k.r.seats.flatMap((x) => x.panel.map((c) => c.key)).filter((key) => before.includes(key))).toEqual([])
  })
})

describe('orders', () => {
  it('can always be done, never fight over a control, and mostly sit on somebody else’s panel', () => {
    let own = 0
    let all = 0
    for (let seed = 0; seed < 12; seed++) {
      const k = kitchen(2 + (seed % 7), seed)
      k.open()
      for (let i = 0; i < 60 && k.r.phase === 'shift'; i++) {
        const orders = k.r.seats.map((x) => x.order!)
        expect(new Set(orders.map((o) => o.ctl)).size).toBe(orders.length)
        for (const x of k.r.seats) {
          const o = x.order!
          const who = k.owner(o.ctl)
          const c = who.panel.find((c) => c.id === o.ctl)!
          const def = ctlOf(c.key)
          if (isSet(def)) expect(c.v).not.toBe(o.want)
          expect(o.want).toBeLessThan(Math.max(1, def.steps.length))
          if (k.ids().length > 2) (all++, who.id === x.id && own++)
        }
        k.t.now += 700
        const before = k.r.done
        k.obey(k.ids()[i % k.ids().length])
        if (k.r.phase === 'shift') expect(k.r.done).toBe(before + 1)
      }
    }
    expect(own / all).toBeGreaterThan(0.03)
    expect(own / all).toBeLessThan(0.25)
  })

  it('count at once, for the one who shouted and the one who did it', () => {
    const k = kitchen(3)
    k.open()
    k.t.now += 3_000
    const o = k.seat('p1').order!
    const mood = (k.s = { ...k.s, run: { ...k.r, mood: 50 } }).run!.mood
    const doer = k.obey('p1')
    expect(k.r.done).toBe(1)
    expect(k.r.mood).toBeGreaterThan(mood)
    expect(k.seat('p1').slip).toEqual({ id: o.id, end: 'done' })
    expect(k.seat('p1').order!.id).not.toBe(o.id)
    expect(k.seat('p1').stats.voice).toBe(1)
    expect(k.seat(doer).stats.hands).toBe(1)
    expect(k.seat(doer).hand).toMatchObject({ ctl: o.ctl, ok: true })
  })

  it('run out a moment after the bar, so a touch still on its way counts', () => {
    const k = kitchen(3)
    k.open()
    const o = k.seat('p1').order!
    k.t.now = o.until + GRACE - 1
    k.send('p1', { type: 'nudge' })
    expect(k.seat('p1').order!.id).toBe(o.id)
    k.t.now = o.until + GRACE
    k.send('p1', { type: 'nudge' })
    expect(k.seat('p1').slip).toEqual({ id: o.id, end: 'late' })
    expect(k.r.mood).toBeLessThan(100)
    expect(k.seat('p1').stats.wind).toBe(1)
  })

  it('are replaced without a penalty when the owner drops out, and count for less people from then on', () => {
    const k = kitchen(4)
    k.open()
    const x = k.r.seats.find((x) => x.id === 'p0' && k.owner(x.order!.ctl).id !== 'p0') ?? k.r.seats.find((x) => k.owner(x.order!.ctl).id !== x.id && x.id !== 'p3')!
    const owner = k.owner(x.order!.ctl).id
    const goal = k.r.goal
    const { id } = x.order!
    k.online(owner, false)
    expect(k.seat(x.id).slip).toEqual({ id, end: 'gone' })
    expect(k.r.mood).toBe(100)
    expect(k.r.goal).toBeLessThan(goal)
    for (const y of k.r.seats) if (y.order) expect(k.owner(y.order.ctl).id).not.toBe(owner)
    expect(k.seat(owner).order).toBeNull()
    // Coming and going again and again doesn't make it any easier.
    for (let i = 0; i < 6; i++) k.online(owner, i % 2 === 0)
    k.online(owner, true)
    expect(Math.abs(k.r.goal - goal)).toBeLessThanOrEqual(1)
  })

  it('survive the host removing someone, even while the clocks are stopped', () => {
    const k = kitchen(4, 5)
    k.open()
    k.happen('prosit')
    k.send('p0', { type: 'kick', target: 'p2' })
    for (const id of ['p0', 'p1', 'p3']) expect(() => k.view(id)).not.toThrow()
    k.wait(30_000)
    expect(k.ids()).not.toContain('p2')
  })
})

describe('touches', () => {
  it('that nobody asked for annoy the guests, but not twice in the same half second', () => {
    const k = kitchen(3)
    k.open()
    const pressable = (x: Seat) => idle(k.r, x).find((c) => !isSet(ctlOf(c.key)))
    const { id } = k.r.seats.find(pressable)!
    const c = pressable(k.seat(id))!
    k.t.now += 3_000
    k.send(id, { type: 'do', ctl: c.id, v: 0, n: 1 })
    const once = k.r.mood
    expect(once).toBeLessThan(100)
    k.send(id, { type: 'do', ctl: c.id, v: 0, n: 2 })
    expect(k.r.mood).toBe(once)
    expect(k.seat(id).stats.fumbles).toBe(2)
    expect(k.r.done).toBe(0)
  })

  it('that come just too late are free', () => {
    const k = kitchen(2, 3)
    k.open()
    const o = k.seat('p0').order!
    const who = k.owner(o.ctl)
    k.t.now = o.until + GRACE
    k.send('p0', { type: 'nudge' })
    const { mood } = k.r
    k.t.now += 600
    if (k.r.seats.some((x) => x.order?.ctl === o.ctl)) return // wanted again already
    k.send(who.id, { type: 'do', ctl: o.ctl, v: o.want, n: 1 })
    expect(k.r.mood).toBe(mood)
  })

  it('are confirmed one by one, and an old one can’t undo a new one', () => {
    const k = kitchen(3)
    k.open()
    const x = k.r.seats.find((x) => x.panel.some((c) => ctlOf(c.key).steps.length > 2))!
    const c = x.panel.find((c) => ctlOf(c.key).steps.length > 2)!
    const [a, b] = [0, 1, 2].filter((v) => v !== c.v)
    k.send(x.id, { type: 'do', ctl: c.id, v: a, n: 1 })
    k.send(x.id, { type: 'do', ctl: c.id, v: b, n: 2 })
    k.send(x.id, { type: 'do', ctl: c.id, v: a, n: 1 })
    expect(k.view(x.id).run!.seat!.ack).toBe(2)
    expect(k.view(x.id).run!.seat!.panel.find((y) => y.id === c.id)!.v).toBe(b)
    // The same again changes nothing but is confirmed.
    k.send(x.id, { type: 'do', ctl: c.id, v: b, n: 3 })
    expect(k.view(x.id).run!.seat!.ack).toBe(3)
  })

  it('only work on the own panel and with settings that exist', () => {
    const k = kitchen(3)
    k.open()
    const theirs = k.seat('p1').panel[0]
    const { mood } = k.r
    k.send('p2', { type: 'do', ctl: theirs.id, v: 0, n: 1 })
    expect(k.seat('p1').panel[0]).toEqual(theirs)
    const x = k.r.seats.find((x) => x.panel.some((c) => isSet(ctlOf(c.key))))!
    const c = x.panel.find((c) => isSet(ctlOf(c.key)))!
    for (const v of [-1, 99, 0.5, '1', null]) k.send(x.id, { type: 'do', ctl: c.id, v: v as number, n: 50 })
    expect(k.seat(x.id).panel.find((y) => y.id === c.id)).toEqual(c)
    expect(k.r.mood).toBe(mood)
  })
})

describe('a panel after a reload', () => {
  it('is the same, with every setting where it was left', () => {
    const k = kitchen(3)
    k.open()
    const x = k.r.seats.find((x) => x.id !== 'p0' && x.panel.some((c) => isSet(ctlOf(c.key))))!
    const c = x.panel.find((c) => isSet(ctlOf(c.key)))!
    k.send(x.id, { type: 'do', ctl: c.id, v: (c.v + 1) % ctlOf(c.key).steps.length, n: 1 })
    const panel = k.view(x.id).run!.seat!.panel
    k.online(x.id, false)
    k.wait(2_000)
    k.send(x.id, { type: 'join', name: 'Back' })
    expect(k.view(x.id).run!.seat!.panel).toEqual(panel)
    expect(k.view(x.id).run!.seat!.order).not.toBeNull()
  })

  it('a latecomer watches until the next shift, but may still join during the break', () => {
    const k = kitchen(2)
    k.send('p0', { type: 'start' })
    k.send('p2', { type: 'join', name: 'Early' })
    expect(k.view('p2').run!.seat!.panel).toHaveLength(4)
    for (const id of ['p0', 'p1', 'p2']) k.send(id, { type: 'ready' })
    k.wait(COUNTDOWN_MS + 500)
    k.send('p3', { type: 'join', name: 'Late' })
    expect(k.view('p3').run!.seat).toBeNull()
    k.s = { ...k.s, run: { ...k.r, done: k.r.goal } }
    k.wait(500)
    expect(k.view('p3').run!.seat!.panel).toHaveLength(5)
  })
})

describe('secrets', () => {
  it('a view shows the own slip and the own panel, nothing of the others', () => {
    for (let seed = 1; seed < 15; seed++) {
      const k = kitchen(5, seed)
      k.open()
      for (const me of k.ids()) {
        const json = JSON.stringify(k.view(me))
        const mine = [...k.seat(me).panel.map((c) => c.key), ctlOf(k.owner(k.seat(me).order!.ctl).panel.find((c) => c.id === k.seat(me).order!.ctl)!.key).key]
        for (const c of CONTROLS) if (!mine.includes(c.key)) expect(json).not.toContain(`"${c.key}"`)
        // Neither whose panel my slip is for, nor that somebody wants something of mine.
        expect(json).not.toContain('"ctl":')
        expect(Object.keys(k.view(me).run!.seat!.order!).sort()).toEqual(['from', 'id', 'key', 'until', 'want'])
        expect(Object.keys(k.view(me).run!.seat!.panel[0]).sort()).toEqual(['id', 'key', 'v'])
      }
    }
  })

  it('only one player knows what the inspector wants', () => {
    const k = kitchen(4)
    k.open()
    const e = k.happen('inspector')
    for (const id of k.ids()) {
      const v = k.view(id).run!.event!
      expect(v.want).toBe(id === e.knows ? e.want : null)
      expect(v.set === null).toBe(id !== e.knows)
      expect(v.who.length > 0).toBe(id === e.knows)
    }
  })

  it('what is planned for the shift stays a surprise', () => {
    const k = kitchen(3)
    k.open()
    expect(Object.keys(k.view('p1').run!)).not.toContain('plan')
    expect(Object.keys(k.view('p1').run!)).not.toContain('kinds')
  })
})

describe('happenings', () => {
  it('begin in shift 2, a new one every shift, and always the easy ones first', () => {
    for (let seed = 0; seed < 20; seed++) {
      const k = kitchen(3, seed)
      k.open()
      expect(k.r.plan).toEqual([])
      expect(new Set(k.r.kinds).size).toBe(7)
      for (const kind of k.r.kinds.slice(0, 2)) expect(['prosit', 'band', 'shake']).toContain(kind)
      for (let shift = 2; shift < 9; shift++) {
        k.s = { ...k.s, run: { ...k.r, done: k.r.goal, event: null, plan: [] } }
        k.wait(500)
        expect(k.view('p1').run!.news).toBe(k.r.kinds[shift - 2])
        k.send('p0', { type: 'skip' })
        k.wait(COUNTDOWN_MS + 500)
        expect(k.r.plan[0].kind).toBe(k.r.kinds[shift - 2])
        expect(k.r.plan.at(-1)!.at).toBeLessThan(k.r.goal)
      }
    }
  })

  it('Prosit: only when all hold their Maß at the same time', () => {
    const k = kitchen(3)
    k.open()
    const e = k.happen('prosit')
    k.send('p0', { type: 'part', id: e.id, on: true })
    k.send('p1', { type: 'part', id: e.id, on: true })
    expect(k.view('p1').run!.event!.who).toEqual(['p2'])
    k.send('p0', { type: 'part', id: e.id, on: false })
    k.send('p2', { type: 'part', id: e.id, on: true })
    expect(k.r.event).not.toBeNull()
    k.send('p0', { type: 'part', id: e.id, on: true })
    expect(k.r.event).toBeNull()
    expect(k.r.echo).toMatchObject({ kind: 'prosit', ok: true })
  })

  it('nobody waits for someone who has dropped out', () => {
    const k = kitchen(3)
    k.open()
    const e = k.happen('prosit')
    for (const id of ['p0', 'p1']) k.send(id, { type: 'part', id: e.id, on: true })
    k.online('p2', false)
    expect(k.r.echo).toMatchObject({ kind: 'prosit', ok: true })
  })

  it('the slips’ clocks stand still meanwhile, and nothing is lost', () => {
    const k = kitchen(3)
    k.open()
    const o = k.seat('p1').order!
    k.t.now = o.from + 2_000
    const left = o.until - k.t.now
    const e = k.happen('shake')
    k.wait(6_000)
    expect(k.view('p1').run!.frozen).toBe(true)
    for (const id of k.ids()) k.send(id, { type: 'part', id: e.id, on: true })
    expect(k.seat('p1').order!.id).toBe(o.id)
    expect(k.seat('p1').order!.until - k.t.now).toBe(left)
  })

  it('too slow costs mood and names names', () => {
    const k = kitchen(3)
    k.open()
    const e = k.happen('shake')
    k.send('p0', { type: 'part', id: e.id, on: true })
    k.wait(30_000)
    expect(k.r.echo).toMatchObject({ kind: 'shake', ok: false, who: ['p1', 'p2'] })
    expect(k.r.mood).toBeLessThan(100)
  })

  it('band: hands off, once it is there', () => {
    const k = kitchen(3)
    k.open()
    const e = k.happen('band')
    k.send('p1', { type: 'touch', id: e.id })
    expect(k.r.mood).toBe(100)
    k.t.now = e.live + 10
    k.send('p1', { type: 'touch', id: e.id })
    k.send('p1', { type: 'touch', id: e.id })
    expect(k.r.mood).toBe(92)
    k.wait(6_000)
    expect(k.r.echo).toMatchObject({ kind: 'band', ok: false, who: ['p1'] })
    expect(k.seat('p1').stats.tuba).toBe(1)
  })

  it('inspector: everybody has to have it right', () => {
    const k = kitchen(3)
    k.open()
    const e = k.happen('inspector')
    for (const [, v] of e.set) expect(v).not.toBe(e.want)
    k.send('p0', { type: 'set', id: e.id, v: e.want })
    k.send('p1', { type: 'set', id: e.id, v: e.want })
    expect(k.view(e.knows!).run!.event!.who).toEqual(['p2'])
    k.send('p2', { type: 'set', id: e.id, v: 99 })
    k.send('p2', { type: 'set', id: e.id, v: e.want })
    expect(k.r.echo).toMatchObject({ kind: 'inspector', ok: true })
    expect(INSPECTIONS.every((x) => x.steps.length === 4)).toBe(true)
  })

  it('inspector: if the one who knows drops out, somebody else is told', () => {
    const k = kitchen(4, 2)
    k.open()
    const e = k.happen('inspector')
    k.online(e.knows!, false)
    expect(k.r.event!.knows).not.toBe(e.knows)
    expect(k.view(k.r.event!.knows!).run!.event!.want).toBe(e.want)
  })

  it('inspector: whoever comes back in the middle of it takes part', () => {
    const k = kitchen(3)
    k.open()
    k.online('p2', false)
    const e = k.happen('inspector')
    expect(e.set).toHaveLength(2)
    k.online('p2', true)
    expect(k.r.event!.set.find((x) => x[0] === 'p2')![1]).not.toBe(e.want)
    for (const id of k.ids()) k.send(id, { type: 'set', id: e.id, v: e.want })
    expect(k.r.echo).toMatchObject({ kind: 'inspector', ok: true })
  })

  it('staff rotation: every panel moves on, slips and settings survive', () => {
    const k = kitchen(4)
    k.open()
    const before = new Map(k.r.seats.map((x) => [x.id, x.panel.map((c) => c.id)]))
    const orders = k.r.seats.map((x) => x.order!.id)
    k.happen('swap')
    for (const x of k.r.seats) expect(x.panel.map((c) => c.id)).not.toEqual(before.get(x.id))
    expect(k.r.seats.map((x) => x.order!.id)).toEqual(orders)
    k.wait(4_000)
    expect(k.r.event).toBeNull()
    k.obey('p2')
    expect(k.r.done).toBe(1)
  })
})

describe('a run', () => {
  it('ends when the Maß is empty, with a report, and remembers the best per pace', () => {
    const k = kitchen(3)
    k.open()
    for (let i = 0; i < 5; i++) k.obey('p1')
    for (let i = 0; i < 400 && k.r.phase === 'shift'; i++) k.wait(1_000)
    expect(k.r.phase).toBe('report')
    expect(k.r.record).toBe(true)
    expect(k.s.best.regular).toEqual({ shift: 1, orders: 5 })
    expect(k.s.best.gentle).toBeNull()
    expect(k.r.awards.map((a) => a.id).sort()).toEqual(['p0', 'p1', 'p2'])
    k.send('p0', { type: 'start' })
    expect(k.r.n).toBe(2)
    k.send('p0', { type: 'skip' })
    k.wait(4_000)
    k.send('p0', { type: 'skip' })
    expect(k.r.phase).toBe('report')
    expect(k.r.record).toBe(false)
    expect(k.s.best.regular).toEqual({ shift: 1, orders: 5 })
    k.send('p1', { type: 'lobby' })
    expect(k.s.run).not.toBeNull()
    k.send('p0', { type: 'lobby' })
    expect(k.s.run).toBeNull()
  })

  it('gives everybody one award, and the right one', () => {
    const k = kitchen(8)
    k.open()
    const set = (id: string, stats: Partial<Seat['stats']>) => {
      k.s = { ...k.s, run: { ...k.r, seats: k.r.seats.map((x) => (x.id === id ? { ...x, stats: { ...x.stats, ...stats } } : x)) } }
    }
    set('p1', { hands: 12, voice: 9 })
    set('p2', { voice: 11, hands: 4 })
    set('p3', { tuba: 2, voice: 1 })
    set('p4', { fumbles: 9, hands: 3 })
    const got = honours(k.r)
    expect(got.map((a) => a.id).sort()).toEqual(k.ids().sort())
    const of = (id: string) => got.find((a) => a.id === id)
    expect(of('p1')).toMatchObject({ key: 'hands', n: 12 })
    expect(of('p2')).toMatchObject({ key: 'voice', n: 11 })
    expect(of('p3')).toMatchObject({ key: 'tuba', n: 2 })
    expect(of('p4')).toMatchObject({ key: 'fumble', n: 9 })
    expect(of('p7')).toMatchObject({ key: 'ladle' })
  })

  it('the pace is only changed by the host, and not in the middle of it', () => {
    const k = kitchen(2)
    k.send('p1', { type: 'settings', settings: { pace: 'wiesn' } })
    expect(k.s.settings.pace).toBe('regular')
    k.send('p0', { type: 'settings', settings: { pace: 'wiesn' } })
    expect(k.s.settings.pace).toBe('wiesn')
    k.send('p0', { type: 'settings', settings: { pace: 'constructor' as 'wiesn' } })
    k.open()
    k.send('p0', { type: 'settings', settings: { pace: 'gentle' } })
    expect(k.s.settings.pace).toBe('wiesn')
  })

  it('the kitchen shouts in what the host picks, until it opens', () => {
    const k = kitchen(2)
    expect(k.s.settings.speech).toBe(null)
    k.send('p1', { type: 'settings', settings: { speech: 'de' } })
    expect(k.s.settings.speech).toBe(null)
    k.send('p0', { type: 'settings', settings: { speech: 'bar' } })
    k.send('p0', { type: 'settings', settings: { speech: 'nl' as 'de' } })
    expect(k.s.settings).toEqual({ pace: 'regular', speech: 'bar' })
    k.open()
    k.send('p0', { type: 'settings', settings: { speech: 'en' } })
    expect(k.view('p1').settings.speech).toBe('bar')
  })

  it('stays small enough to be sent to everybody with every touch', () => {
    const k = kitchen(8)
    k.open()
    expect(JSON.stringify(k.view('p1')).length).toBeLessThan(2_600)
    expect(JSON.stringify(k.s).length).toBeLessThan(12_000)
  })
})

// Shift reached by 100 simulated crews each when this was tuned, `regular`, median (and
// the 10th to 90th in a hundred). A run of an average crew takes five minutes plus breaks.
//   players        2        3        4        5        6        7        8
//   good       8 (7-8)  7 (6-8)  7 (6-8)  7 (6-7)  7 (6-7)  7 (6-7)  7 (6-7)
//   average    6 (5-6)  5 (4-6)  5 (4-6)  5 (4-6)  5 (4-6)  5 (4-6)  5 (4-6)
//   poor       3 (2-4)  3 (2-4)  3 (2-3)  3 (2-3)  3 (2-3)  3 (2-3)  3 (2-3)
//   fail in shift 1: poor 2 to 7 of 100, average and good none
describe('difficulty, played by simulated crews', () => {
  const RUNS = 24
  const shifts = (n: number, skill: (typeof SKILLS)[keyof typeof SKILLS], mash = false) =>
    Array.from({ length: RUNS }, (_, i) => playRun(n, skill, seeded(i * 77 + n), 'regular', mash)).map((x) => x.shift).sort((a, b) => a - b)

  it.each([2, 3, 4, 6, 8])('%i players: an average crew gets to shift 4 to 6, a poor one survives the first', (n) => {
    const average = shifts(n, SKILLS.average)
    expect(average[RUNS / 2]).toBeGreaterThanOrEqual(4)
    expect(average[RUNS / 2]).toBeLessThanOrEqual(6)
    expect(average[0]).toBeGreaterThanOrEqual(2)
    const poor = shifts(n, SKILLS.poor)
    expect(poor.filter((x) => x === 1).length).toBeLessThanOrEqual(RUNS * 0.15)
    expect(poor[RUNS / 2]).toBeLessThan(average[RUNS / 2])
    expect(shifts(n, SKILLS.good)[RUNS / 2]).toBeGreaterThan(average[RUNS / 2])
  })

  it.each([2, 4, 8])('%i players hitting everything at random get nowhere', (n) => {
    const wild = shifts(n, SKILLS.average, true)
    expect(wild[RUNS / 2]).toBeLessThanOrEqual(2)
    expect(wild.at(-1)!).toBeLessThanOrEqual(3)
  })
})
