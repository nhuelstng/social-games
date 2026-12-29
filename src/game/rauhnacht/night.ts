// One device's view of a running night. Walks its own person without waiting for
// anybody. On the host's device it also runs the Sim, plays the bots, and sends
// every player what they may know, each their own and to nobody else.
import type { Realtime } from '../../net/session'
import { type Body, DT, newBody, turn, walk } from '../maibaum/move'
import { newMind, type Mind, think } from './bot'
import { decodeStep, decodeWorld, encodeStep, encodeWorld, type StepNet } from './codec'
import { type Place, placeOf } from './map'
import { deedFor, Sim, type SimState } from './sim'
import type { Deed, Input, News, PlayerId, RnIntent, Round, Secret, World } from './types'

const SEND_MS = 50
const SHOW_MS = 66
export const SIM_DT = 1 / 30
/** Longer silence than this, and the computer walks for them. */
const SILENT_MS = 2500
/** Everybody sees how it ended before the page turns. */
const CHEER_MS = 4000
const REST: Input = { x: 0, y: 0, ball: false, use: false }

export interface NightDeps {
  rt: Realtime
  isHost: boolean
  me: PlayerId
  /** Host only. */
  secret: Secret | null
  minutes: number
  send: (i: RnIntent) => void
  /** Host clock, ms. */
  now: () => number
  /** Host only: keeps the night across a reload. */
  load?: () => string | null
  save?: (s: string) => void
}
export interface Shown {
  x: number
  y: number
  dir: number
  v: number
}

/** The people the computer walks for. Shared with the tests. */
export class Puppets {
  private minds = new Map<number, Mind>()
  private bodies = new Map<number, Body>()
  private inputs = new Map<number, Input>()
  private n = 0
  constructor(private rng: () => number) {}
  step(sim: Sim, slots: number[]) {
    this.n++
    for (const slot of slots) {
      const p = sim.person(slot)
      if (!p?.alive) continue
      let m = this.minds.get(slot), b = this.bodies.get(slot)
      if (!m) this.minds.set(slot, (m = newMind(this.rng)))
      if (!b || Math.hypot(b.x - p.x, b.y - p.y) > 0.5) this.bodies.set(slot, (b = newBody(p.x, p.y, p.dir)))
      const old = this.inputs.get(slot) ?? REST, i = (this.n + slot) % 3 ? old : think(sim.place, m, sim.world(slot), this.rng)
      this.inputs.set(slot, i)
      walk(b, i, { village: sim.place.village, watch: true, ring: false, others: sim.s.people.filter((o) => o !== p && o.alive) }, SIM_DT)
      sim.report(slot, { x: b.x, y: b.y, dir: b.dir, v: Math.hypot(b.vx, b.vy), use: i.use, balls: i.ball && !old.ball ? p.ack + 1 : p.ack })
    }
  }
}

export class NightRuntime {
  readonly place: Place
  readonly sim: Sim | null = null
  /** The newest news from the host. */
  world: World | null = null
  /** Where to draw everybody in sight, by slot. */
  readonly people = new Map<number, Shown>()
  body: Body | null = null
  /** Since the night began; negative while everybody reads their role. */
  ms = -1e9
  /** What my hold button would do. */
  deed: Deed = 'none'
  /** Let a bot's brain play for me (e2e). */
  autopilot = false
  onNews: (n: News) => void = () => {}
  /** When `update` ran last, by performance.now(). */
  ranAt = 0

  private puppets = new Puppets(Math.random)
  private mind = newMind(Math.random)
  private last = new Map<number, { t: number; at: number }>()
  private before = new Map<number, { x: number; y: number; t: number; vx: number; vy: number }>()
  private acc = 0
  private epoch = -1
  private balls = 0
  private stick: Input = REST
  private heard = -1
  private sentAt = -1e9
  private savedAt = 0
  private reported = -1e9
  private unsub: () => void

  constructor(public round: Round, private d: NightDeps) {
    this.place = placeOf(round.map)
    if (d.isHost && d.secret) this.sim = new Sim(this.place, d.secret.roles, d.secret.warm, d.minutes, this.restore(d.secret.seed))
    this.unsub = d.rt.onFast((b, from) => this.onFast(b, from))
  }
  dispose() {
    this.unsub()
  }
  private restore(seed: number): SimState | null {
    try {
      const raw = JSON.parse(this.d.load?.() ?? 'null') as { n: number; seed: number; s: SimState } | null
      return raw && raw.n === this.round.n && raw.seed === seed ? raw.s : null
    } catch {
      return null
    }
  }
  get slot() {
    return this.round.crew.find((c) => c.id === this.d.me)?.slot ?? -1
  }
  /** ms until the sun comes up. */
  get left() {
    return this.world ? Math.max(0, this.world.dawn - Math.max(0, this.ms)) : 0
  }

  private onFast(b: Uint8Array, from: PlayerId) {
    if (!this.sim) {
      const w = decodeWorld(b, this.round.n)
      // Packets overtake each other; a host that came back may be a moment behind.
      if (w && w.me.slot === this.slot && (!this.world || w.t >= this.world.t || w.t < this.world.t - 1500)) this.apply(w)
      return
    }
    const s = decodeStep(b, this.round.n), c = s && this.round.crew.find((c) => c.slot === s.slot)
    if (s && c && c.id === from) this.hear(s)
  }
  private hear(s: StepNet) {
    const p = this.sim!.person(s.slot), old = this.last.get(s.slot)
    if (!p || p.epoch !== s.epoch || (old && s.t < old.t && old.t - s.t < 2000)) return
    this.last.set(s.slot, { t: s.t, at: this.ms })
    this.sim!.report(s.slot, s)
  }

  private apply(w: World) {
    this.world = w
    for (const p of w.people) {
      const b = this.before.get(p.slot), dt = b ? (w.t - b.t) / 1000 : 0
      if (b && dt <= 0.01) continue
      const ok = b && dt < 0.4
      this.before.set(p.slot, { x: p.x, y: p.y, t: w.t, vx: ok ? (p.x - b.x) / dt : 0, vy: ok ? (p.y - b.y) / dt : 0 })
    }
    // Everything once, even if it is in several packets. After a reload, only what is new.
    if (this.heard < 0) this.heard = w.news.at(-1)?.id ?? 0
    else
      for (const n of w.news) {
        const ahead = (n.id - this.heard) & 0xffff
        if (!ahead || ahead > 0x7fff) continue
        this.heard = n.id
        this.onNews(n)
      }
    const { me } = w
    if (me.epoch !== this.epoch || !this.body) {
      // First contact, also after a reload: carry on where the host has me.
      if (this.epoch < 0) this.balls = me.ack
      this.epoch = me.epoch
      this.body = newBody(me.x, me.y, me.dir)
    }
  }

  update(dt: number, input: Input = REST) {
    this.ranAt = performance.now()
    this.ms = this.d.now() - this.round.startAt
    if (this.sim) this.lead()
    const w = this.world, open = this.ms >= 0 && !!w && !w.over, was = this.stick
    this.stick = !open ? REST : this.autopilot ? think(this.place, this.mind, w, Math.random) : input
    if (this.stick.ball && !was.ball && w?.me.alive && w.me.cool <= 0.15) {
      this.balls = (this.balls + 1) & 255
      this.sentAt = -1e9
    }
    if (this.stick.use !== was.use) this.sentAt = -1e9
    this.acc = Math.min(this.acc + dt, 0.25)
    while (this.acc >= DT) {
      this.acc -= DT
      if (this.body && open) walk(this.body, this.stick, { village: this.place.village, watch: true, ring: false, others: w.me.alive ? this.people.values() : [] })
    }
    if (w) this.show(dt, w)
    this.deed = open && this.body ? deedFor(this.place, { ...w.me, x: this.body.x, y: this.body.y }, w).deed : 'none'
    this.talk()
  }

  /** Host: bring the simulation up to now. */
  private lead() {
    const sim = this.sim!, { round } = this
    // After a long sleep nobody is hexed in it.
    if (this.ms - sim.s.t > 3000) sim.s.t = this.ms - SIM_DT * 1000
    while (this.ms - sim.s.t >= SIM_DT * 1000) {
      if (this.body && this.epoch >= 0) this.hear(this.report())
      const bots = round.crew.filter((c) => c.bot || sim.s.t - (this.last.get(c.slot)?.at ?? 0) > SILENT_MS).map((c) => c.slot)
      if (!sim.s.over) this.puppets.step(sim, bots)
      sim.step(SIM_DT)
    }
    // The host sees what they may see, like everybody else.
    if (this.slot >= 0) this.apply(structuredClone(sim.world(this.slot)))
    if (sim.s.over && sim.s.t > sim.s.overAt + CHEER_MS && this.ms - this.reported > 1000) {
      this.reported = this.ms
      this.d.send({ type: 'report', report: sim.result() })
    }
    if (this.ms - this.savedAt > 1000 || this.ms < this.savedAt) {
      this.savedAt = this.ms
      this.d.save?.(JSON.stringify({ n: round.n, seed: this.d.secret!.seed, s: sim.s }))
    }
  }

  private show(dt: number, w: World) {
    const age = Math.max(0, Math.min(0.2, (this.ms - w.t) / 1000)), e = 1 - Math.exp(-dt * 15)
    for (const p of w.people) {
      const b = this.before.get(p.slot), x = p.x + (b?.vx ?? 0) * age, y = p.y + (b?.vy ?? 0) * age, o = this.people.get(p.slot)
      if (!o || Math.hypot(o.x - x, o.y - y) > 2.5) this.people.set(p.slot, { x, y, dir: p.dir, v: p.v })
      else (o.x += (x - o.x) * e), (o.y += (y - o.y) * e), (o.dir = turn(o.dir, p.dir, dt * 12)), (o.v = p.v)
    }
    for (const slot of this.people.keys()) if (!w.people.some((p) => p.slot === slot)) this.people.delete(slot)
  }
  private report(): StepNet {
    const b = this.body!
    return { run: this.round.n, slot: this.slot, epoch: this.epoch, t: Math.max(0, this.ms), x: b.x, y: b.y, dir: b.dir, v: Math.hypot(b.vx, b.vy), use: this.stick.use, balls: this.balls }
  }
  private talk() {
    if (this.ms - this.sentAt < (this.sim ? SHOW_MS : SEND_MS) && this.ms >= this.sentAt) return
    this.sentAt = this.ms
    if (this.sim) {
      for (const c of this.round.crew) if (!c.bot && c.slot !== this.slot) this.d.rt.fast(encodeWorld(this.round.n, this.sim.world(c.slot)), (to) => to !== c.id)
    } else if (this.body && this.epoch >= 0) this.d.rt.fast(encodeStep(this.report()))
  }
}
