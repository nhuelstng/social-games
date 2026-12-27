// One device's view of a running night. Walks its own person without waiting for
// anybody and guesses the pole ahead. On the host's device it also runs the Sim,
// plays the bots, and sends each side what that side may know.
import type { Realtime } from '../../net/session'
import { type Deed, deedAt } from './act'
import { Gang, think } from './bot'
import { decodeStep, decodeWorld, encodeStep, encodeWorld, type StepNet } from './codec'
import { sideOf } from './game'
import { villageOf } from './maps'
import { type Body, carry, DT, newBody, newPole, type Pole, standAt, turn, walk, wrapA } from './move'
import { Seal } from './seal'
import { SILENT_S, Sim, type SimState } from './sim'
import { type Input, type Match, type Mate, type MbIntent, type Noise, type PlayerId, type Secret, THIEF, WATCH, type World } from './types'
import type { Village } from './village'

const SEND_MS = 50
/** Snapshots leave a little less often: there are two of them, for everybody. */
const SHOW_MS = 66
export const SIM_DT = 1 / 30
/** Everybody sees the pole on its way for a moment before the night is over. */
const CHEER_MS = 4500
const REST: Input = { x: 0, y: 0, act: false }

export interface NightDeps {
  rt: Realtime
  isHost: boolean
  me: PlayerId
  /** Opens the snapshots of my side; null for somebody who only waits for the next night. */
  key: string | null
  /** Host only. */
  secret: Secret | null
  send: (i: MbIntent) => void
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

/** One step for somebody the computer plays: think, walk, press. */
export function stepBot(sim: Sim, slot: number, gang: Gang, bodies: Map<number, Body>, humans: ReadonlySet<number>) {
  const p = sim.person(slot)!, w = sim.world(p.side), i: Input = think(gang, w, slot, humans, SIM_DT)
  let b = bodies.get(slot)
  if (!b || Math.hypot(b.x - p.x, b.y - p.y) > 0.6 || p.doing !== 'walk') bodies.set(slot, (b = newBody(p.x, p.y, p.dir)))
  if (p.doing !== 'walk' || p.wait > 0) b.vx = b.vy = 0
  else walk(b, i, { village: sim.v, watch: p.side === WATCH, ring: p.side === WATCH && w.pole.know === 'home', others: sim.s.people.filter((o) => o !== p && o.doing !== 'caught') }, SIM_DT)
  sim.report(slot, { x: b.x, y: b.y, dir: b.dir, v: Math.hypot(b.vx, b.vy), sx: i.x, sy: i.y, act: i.act, presses: i.act && !p.act ? p.ack + 1 : p.ack })
}

export class NightRuntime {
  readonly village: Village
  readonly sim: Sim | null = null
  /** The newest news from the host. */
  world: World | null = null
  /** Where to draw everybody in sight, by slot. */
  readonly people = new Map<number, Shown>()
  /** Where to draw the pole. */
  readonly pole: Pole
  body: Body | null = null
  /** Since the night began; negative while everybody gets into place. */
  ms = -1e9
  /** What my button would do. */
  deed: Deed | null = null
  /** Let a bot's brain play for me (e2e). */
  autopilot = false
  onNoise: (n: Noise) => void = () => {}
  /** When `update` ran last, by performance.now(). */
  ranAt = 0

  private gangs: [Gang, Gang] | null = null
  private bodies = new Map<number, Body>()
  private last = new Map<number, { t: number; at: number }>()
  private before = new Map<number, Shown & { t: number; vx: number; vy: number }>()
  private seals: [Seal, Seal] | null = null
  private mine: Seal | null
  private acc = 0
  private epoch = -1
  private presses = 0
  private down = false
  private stick: Input = REST
  private heard = -1
  private sentAt = -1e9
  private shownAt = -1e9
  private savedAt = 0
  private reported = -1e9
  private poleWas = { t: -1, x: 0, y: 0, a: 0, vx: 0, vy: 0, w: 0 }
  private unsub: () => void

  constructor(
    public match: Match,
    private d: NightDeps,
  ) {
    this.village = villageOf(match.map)
    this.pole = newPole(this.village.def.home)
    this.mine = d.key ? new Seal(d.key) : null
    if (d.isHost && d.secret) {
      const { secret } = d
      this.sim = new Sim(this.village, secret.seed, match.crew.map((c) => ({ slot: c.slot, side: sideOf(match, c), bot: c.bot })), this.restore(secret.seed))
      this.seals = [new Seal(secret.keys[THIEF]), new Seal(secret.keys[WATCH])]
      this.gangs = [new Gang(this.village, Math.random), new Gang(this.village, Math.random)]
    }
    this.unsub = d.rt.onFast((b, from) => this.onFast(b, from))
  }
  dispose() {
    this.unsub()
  }
  private restore(seed: number): SimState | null {
    try {
      const raw = JSON.parse(this.d.load?.() ?? 'null') as { n: number; seed: number; s: SimState } | null
      return raw && raw.n === this.match.n && raw.seed === seed ? raw.s : null
    } catch {
      return null
    }
  }

  get slot() {
    return this.match.crew.find((c) => c.id === this.d.me)?.slot ?? -1
  }
  get side() {
    const c = this.match.crew.find((c) => c.id === this.d.me)
    return c ? sideOf(this.match, c) : THIEF
  }
  get me(): Mate | null {
    return this.world?.mates.find((m) => m.slot === this.slot) ?? null
  }
  /** ms until dawn. */
  get left() {
    return this.match.endsAt - this.match.startAt - Math.max(0, this.ms)
  }
  /** Where I am, for the camera. */
  get here() {
    const me = this.me
    return me ? (this.people.get(me.slot) ?? me) : null
  }

  // ---------- network ----------

  private onFast(b: Uint8Array, from: PlayerId) {
    if (!this.sim) {
      const open = this.mine?.open(b), w = open && decodeWorld(open, this.match.n)
      // Packets overtake each other; a host that came back may be a moment behind.
      if (w && (!this.world || w.t >= this.world.t || w.t < this.world.t - 1500)) this.apply(w)
      return
    }
    const s = decodeStep(b, this.match.n), c = s && this.match.crew.find((c) => c.slot === s.slot)
    if (s && c && c.id === from) this.hear(s)
  }
  private hear(s: StepNet) {
    const p = this.sim!.person(s.slot), old = this.last.get(s.slot)
    if (!p || p.epoch !== s.epoch || (old && s.t < old.t && old.t - s.t < 2000)) return
    this.last.set(s.slot, { t: s.t, at: this.ms })
    this.sim!.steer(p, false)
    this.sim!.report(s.slot, s)
  }

  private apply(w: World) {
    const old = this.world
    this.world = w
    for (const p of [...w.mates, ...w.foes]) {
      const b = this.before.get(p.slot), dt = b ? (w.t - b.t) / 1000 : 0
      if (b && dt <= 0.01) continue
      const ok = b && dt < 0.4
      this.before.set(p.slot, { x: p.x, y: p.y, dir: p.dir, v: p.v, t: w.t, vx: ok ? (p.x - b.x) / dt : 0, vy: ok ? (p.y - b.y) / dt : 0 })
    }
    const q = this.poleWas, dt = (w.t - q.t) / 1000, l = w.pole
    if (dt > 0.01) {
      const ok = dt < 0.4 && l.know === 'seen' && l.up && old?.pole.know === 'seen'
      this.poleWas = { t: w.t, x: l.x, y: l.y, a: l.a, vx: ok ? (l.x - q.x) / dt : 0, vy: ok ? (l.y - q.y) / dt : 0, w: ok ? wrapA(l.a - q.a) / dt : 0 }
    }
    // Every noise once, even if it is in several packets. After a reload, only what is new.
    const top = w.noises.at(-1)?.id
    if (this.heard < 0) this.heard = top ?? 0
    else
      for (const n of w.noises) {
        const ahead = (n.id - this.heard) & 0xffff
        if (!ahead || ahead > 0x7fff) continue
        this.heard = n.id
        this.onNoise(n)
      }
    const me = this.me
    if (!me) {
      this.body = null
      this.epoch = -1
    } else if (me.epoch !== this.epoch || !this.body) {
      // First contact, also after a reload: carry on where the host has me.
      if (this.epoch < 0) this.presses = me.ack
      this.epoch = me.epoch
      this.body = newBody(me.x, me.y, me.dir)
    }
  }

  // ---------- frame ----------

  update(dt: number, input: Input = REST) {
    this.ranAt = performance.now()
    this.ms = this.d.now() - this.match.startAt
    if (this.sim) this.lead()
    const open = this.ms >= 0 && this.left > 0 && !this.world?.stolen, w = this.world
    this.stick = !open ? REST : this.autopilot && w && this.slot >= 0 ? this.robot(w, dt) : input
    if (this.stick.act && !this.down) {
      this.presses = (this.presses + 1) & 255
      this.sentAt = -1e9
    }
    if (this.stick.act !== this.down) this.sentAt = -1e9
    this.down = this.stick.act
    this.acc = Math.min(this.acc + dt, 0.25)
    while (this.acc >= DT) {
      this.acc -= DT
      const me = this.me
      if (!me || !w) continue
      if (this.body && me.doing === 'walk' && !me.wait && open)
        walk(this.body, this.stick, { village: this.village, watch: w.side === WATCH, ring: w.side === WATCH && w.pole.know === 'home', others: this.around() })
      else if (this.body) this.body.vx = this.body.vy = 0
      if (w.side === THIEF && w.pole.up && w.pole.hand < 0 && open)
        carry(this.pole, w.mates.filter((m) => m.doing === 'hold').map((m) => (m.slot === this.slot ? { grip: m.grip, x: this.stick.x, y: this.stick.y } : { grip: m.grip, x: m.sx, y: m.sy })), this.village)
    }
    this.show(dt)
    const me = this.me
    this.deed = me && this.body && open && w ? deedAt(this.village, w, { ...me, x: this.body.x, y: this.body.y }) : null
    this.talk()
  }
  private *around() {
    for (const [slot, p] of this.people) if (slot !== this.slot) yield p
  }
  private brain: Gang | null = null
  private robot(w: World, dt: number): Input {
    this.brain ??= new Gang(this.village, Math.random)
    return think(this.brain, w, this.slot, new Set(this.match.crew.filter((c) => !c.bot && c.slot !== this.slot).map((c) => c.slot)), dt)
  }

  /** Host: bring the simulation up to now. */
  private lead() {
    const sim = this.sim!, { match } = this, humans = new Set<number>()
    const end = Math.min(this.ms, match.endsAt - match.startAt + CHEER_MS)
    // After a long sleep nobody is caught in it.
    if (end - sim.s.t > 3000) sim.s.t = end - SIM_DT * 1000
    while (end - sim.s.t >= SIM_DT * 1000 && (sim.s.stolen || sim.s.t < match.endsAt - match.startAt)) {
      if (this.body && this.epoch >= 0) this.hear(this.report())
      humans.clear()
      for (const c of match.crew) if (!c.bot && !sim.person(c.slot)?.bot) humans.add(c.slot)
      for (const c of match.crew) {
        const p = sim.person(c.slot)
        if (!p) continue
        const seen = this.last.get(c.slot)
        if (c.bot) p.bot = true
        else if (!p.bot && sim.s.t - (seen?.at ?? 0) > SILENT_S * 1000) sim.steer(p, true)
        if (p.bot) stepBot(sim, c.slot, this.gangs![p.side], this.bodies, humans)
      }
      sim.step(SIM_DT)
    }
    // The host sees what their own side sees, like everybody else.
    this.apply(structuredClone(sim.world(this.side)))
    const over = sim.s.stolen ? this.ms > sim.s.stolen + CHEER_MS : this.ms >= match.endsAt - match.startAt
    if (over && this.ms - this.reported > 1000) {
      this.reported = this.ms
      this.d.send({ type: 'report', report: sim.result() })
    }
    if (this.ms - this.savedAt > 1000 || this.ms < this.savedAt) {
      this.savedAt = this.ms
      this.d.save?.(JSON.stringify({ n: match.n, seed: this.d.secret!.seed, s: sim.s }))
    }
  }

  private show(dt: number) {
    const w = this.world
    if (!w) return
    const age = Math.max(0, Math.min(0.2, (this.ms - w.t) / 1000)), e = 1 - Math.exp(-dt * 15)
    // The pole: where the host has it by now, reached softly.
    const q = this.poleWas, p = this.pole, x = q.x + q.vx * age, y = q.y + q.vy * age, a = q.a + q.w * age
    if (Math.hypot(p.x - x, p.y - y) > 1.6 || Math.abs(wrapA(p.a - a)) > 0.7) Object.assign(p, { x, y, a, vx: 0, vy: 0, w: 0 })
    else {
      const k = w.side === THIEF && w.pole.up ? 1 - Math.exp(-dt * 5) : e
      p.x += (x - p.x) * k
      p.y += (y - p.y) * k
      p.a = wrapA(p.a + wrapA(a - p.a) * k)
    }
    for (const m of [...w.mates, ...w.foes]) {
      if (m.doing === 'hold' && w.side === THIEF) {
        const at = standAt(p, (m as Mate).grip), o = this.people.get(m.slot), mine = m.slot === this.slot
        const [sx, sy] = mine ? [this.stick.x, this.stick.y] : [(m as Mate).sx, (m as Mate).sy]
        const dir = Math.hypot(sx, sy) > 0.1 ? Math.atan2(sy, sx) : m.dir
        this.people.set(m.slot, { ...at, dir: o ? turn(o.dir, dir, dt * 10) : dir, v: m.v })
        if (mine && this.body) (this.body.x = at.x), (this.body.y = at.y), (this.body.dir = dir)
        continue
      }
      if (m.slot === this.slot && this.body && m.doing !== 'caught') {
        const b = this.body
        this.people.set(m.slot, { x: b.x, y: b.y, dir: b.dir, v: Math.hypot(b.vx, b.vy) })
        continue
      }
      const b = this.before.get(m.slot), tx = m.x + (b?.vx ?? 0) * age, ty = m.y + (b?.vy ?? 0) * age, o = this.people.get(m.slot)
      if (!o || Math.hypot(o.x - tx, o.y - ty) > 2.5) this.people.set(m.slot, { x: tx, y: ty, dir: m.dir, v: m.v })
      else (o.x += (tx - o.x) * e), (o.y += (ty - o.y) * e), (o.dir = turn(o.dir, m.dir, dt * 12)), (o.v = m.v)
    }
    for (const slot of this.people.keys()) if (!w.mates.some((m) => m.slot === slot) && !w.foes.some((f) => f.slot === slot)) this.people.delete(slot)
  }

  private report(): StepNet {
    const b = this.body!
    return { run: this.match.n, slot: this.slot, epoch: this.epoch, t: Math.max(0, this.ms), x: b.x, y: b.y, dir: b.dir, v: Math.hypot(b.vx, b.vy), sx: this.stick.x, sy: this.stick.y, act: this.down, presses: this.presses }
  }
  private talk() {
    if (this.sim) {
      if (this.ms - this.shownAt < SHOW_MS && this.ms >= this.shownAt) return
      this.shownAt = this.ms
      for (const side of [THIEF, WATCH] as const) this.d.rt.fast(this.seals![side].close(encodeWorld(this.match.n, this.sim.world(side))))
    } else if (this.body && this.epoch >= 0 && (this.ms - this.sentAt >= SEND_MS || this.ms < this.sentAt)) {
      this.sentAt = this.ms
      this.d.rt.fast(encodeStep(this.report()))
    }
  }
}
