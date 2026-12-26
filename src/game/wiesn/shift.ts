// One device's view of a running shift. Walks its own waiter without waiting for
// anybody, draws the others where they should be by now, and on the host's device
// also runs the Sim and sends its snapshots around.
import type { Realtime } from '../../net/session'
import { type Deed, deedAt } from './act'
import { type Mind, think } from './bot'
import { decodeStep, decodeWorld, encodeStep, encodeWorld, type StepNet } from './codec'
import { type Body, DT, newBody, turn, walk, weightOf } from './move'
import { Sim, type SimState } from './sim'
import { type Tent, tentOf } from './tents'
import type { Input, PlayerId, Run, Waiter, World, WzEvent, WzIntent } from './types'

const SEND_MS = 50
const SIM_DT = 1 / 30
/** Longer silence than this and the thumb no longer counts. */
const SILENT_MS = 900
const REST: Input = { x: 0, y: 0, act: false, whistle: false }

export interface ShiftDeps {
  rt: Realtime
  isHost: boolean
  me: PlayerId
  send: (i: WzIntent) => void
  /** Host clock, ms. */
  now: () => number
  /** Host only: keeps the shift across a reload. */
  load?: () => string | null
  save?: (s: string) => void
}
export interface Shown {
  x: number
  y: number
  dir: number
  v: number
}

export class ShiftRuntime {
  readonly tent: Tent
  readonly sim: Sim | null = null
  /** The newest news from the host. */
  world: World | null = null
  /** Where to draw people: by slot, and drunks by id. */
  readonly waiters = new Map<number, Shown>()
  readonly drunks = new Map<number, Shown>()
  body: Body | null = null
  /** Since the tent opened; negative while the crew gets ready. */
  ms = -1e9
  /** What my button would do. */
  deed: Deed | null = null
  /** Let a temp's brain play for me (e2e). */
  autopilot = false
  onEvent: (e: WzEvent) => void = () => {}
  /** When `update` ran last, by performance.now(). */
  ranAt = 0

  private minds = new Map<number, Mind>()
  private bodies = new Map<number, Body>()
  private last = new Map<number, { t: number; at: number; whistles: number }>()
  private before = new Map<number, { x: number; y: number; t: number; vx: number; vy: number }>()
  private acc = 0
  private epoch = -1
  private knock = 0
  private presses = 0
  private whistles = 0
  private down = false
  private pressedAt = -1e9
  private blew = false
  private sentAt = -1e9
  private savedAt = 0
  private reported = -1e9
  private active: string[] = []
  private unsubs: (() => void)[] = []

  constructor(
    public run: Run,
    private d: ShiftDeps,
  ) {
    this.tent = tentOf(run.tent)
    if (d.isHost) {
      const length = (run.endsAt - run.startAt) / 1000
      this.sim = new Sim(this.tent, run.crowd, length, run.seed, this.restore())
    }
    this.unsubs.push(
      d.rt.onFast((b, from) => this.onFast(b, from)),
      d.rt.onEvent((e) => {
        const m = e as (WzEvent & { run?: number }) | null
        if (!this.sim && m && typeof m === 'object' && m.run === this.run.n) this.onEvent(m)
      }),
    )
  }
  dispose() {
    this.unsubs.forEach((u) => u())
  }
  private restore(): SimState | null {
    try {
      const raw = JSON.parse(this.d.load?.() ?? 'null') as { run: number; seed: number; s: SimState } | null
      return raw && raw.run === this.run.n && raw.seed === this.run.seed ? raw.s : null
    } catch {
      return null
    }
  }

  get slot() {
    return this.run.crew.find((c) => c.id === this.d.me)?.slot ?? -1
  }
  get me(): Waiter | null {
    return this.world?.waiters.find((w) => w.slot === this.slot) ?? null
  }
  /** ms until closing time. */
  get left() {
    return this.run.endsAt - this.run.startAt - Math.max(0, this.ms)
  }

  /** The room changed: somebody came, left, or lost the connection. */
  setRun(run: Run, online: PlayerId[]) {
    this.run = run
    this.active = online
  }

  // ---------- network ----------

  private onFast(b: Uint8Array, from: PlayerId) {
    if (!this.sim) {
      const w = decodeWorld(b, this.run.n)
      // Packets overtake each other; a host that came back may be a moment behind.
      if (w && (!this.world || w.t >= this.world.t || w.t < this.world.t - 1500)) this.apply(w)
      return
    }
    const s = decodeStep(b, this.run.n), c = s && this.run.crew.find((c) => c.slot === s.slot)
    if (s && c && c.id === from) this.hear(s)
  }
  private hear(s: StepNet) {
    const w = this.sim!.waiter(s.slot), old = this.last.get(s.slot)
    if (!w || w.epoch !== s.epoch || (old && s.t < old.t && old.t - s.t < 2000)) return
    this.last.set(s.slot, { t: s.t, at: this.ms, whistles: this.sim!.report(s.slot, s, old?.whistles ?? -1) })
  }

  private apply(w: World) {
    const old = this.world
    this.world = w
    const track = (id: number, p: { x: number; y: number }) => {
      const b = this.before.get(id), dt = b ? (w.t - b.t) / 1000 : 0
      if (b && dt <= 0.01) return
      this.before.set(id, { x: p.x, y: p.y, t: w.t, vx: b && dt < 0.5 ? (p.x - b.x) / dt : 0, vy: b && dt < 0.5 ? (p.y - b.y) / dt : 0 })
    }
    for (const p of w.waiters) track(p.slot, p)
    for (const d of w.drunks) track(1000 + d.id, d)
    if (old && old.drunks.length > w.drunks.length) for (const id of this.before.keys()) if (id >= 1000 && !w.drunks.some((d) => d.id === id - 1000)) this.before.delete(id)
    const me = this.me
    if (!me) {
      this.body = null
      this.epoch = -1
      return
    }
    if (me.epoch !== this.epoch || !this.body) {
      // First contact, also after a reload: carry on where the host has me.
      this.epoch = me.epoch
      this.knock = me.knock
      this.presses = me.ack
      this.body = newBody(me.x, me.y)
      this.body.dir = me.dir
    } else if (me.knock !== this.knock) {
      this.knock = me.knock
      this.body.kx = me.kx
      this.body.ky = me.ky
      this.body.vx = this.body.vy = 0
      this.body.stun = weightOf(me.load) ? 0.5 : 0.3
    }
  }

  // ---------- frame ----------

  update(dt: number, input: Input = REST) {
    this.ranAt = performance.now()
    this.ms = this.d.now() - this.run.startAt
    if (this.sim) this.lead()
    const open = this.ms >= 0 && this.left > 0
    const mine = this.autopilot && this.world ? think(this.tent, this.world, this.slot, this.minds, dt) : input
    if (open) this.thumbs(mine)
    else this.down = false
    this.acc = Math.min(this.acc + dt, 0.25)
    while (this.acc >= DT) {
      this.acc -= DT
      const me = this.me
      if (this.body && me && open) walk(this.body, mine, this.around(this.slot, me, this.drunks.values(), this.waiters))
    }
    this.show(dt)
    const me = this.me
    this.deed = me && this.body && open && this.world ? deedAt(this.tent, this.world, { ...me, x: this.body.x, y: this.body.y, dir: this.body.dir }) : null
    this.talk()
  }

  private around(slot: number, me: Waiter, drunks: Iterable<Shown>, mates: Map<number, { x: number; y: number }>) {
    const held = new Set(this.world!.drunks.filter((d) => d.mood === 'held').map((d) => this.drunks.get(d.id)))
    return {
      tent: this.tent,
      weight: weightOf(me.load),
      dragging: me.drag > 0,
      crowd: [...drunks].filter((d) => !held.has(d)),
      mates: [...mates].filter(([s]) => s !== slot).map(([, p]) => p),
      t: this.ms / 1000,
    }
  }

  /** Buttons become counters: they survive lost packets. */
  private thumbs(i: Input) {
    const again = this.autopilot && !this.me?.prog && this.ms - this.pressedAt > 300
    if (i.act && (!this.down || again)) {
      this.presses = (this.presses + 1) & 255
      this.pressedAt = this.ms
      this.sentAt = -1e9
    }
    if (i.act !== this.down) this.sentAt = -1e9
    this.down = i.act
    if (i.whistle && !this.blew) {
      this.whistles = (this.whistles + 1) & 255
      this.sentAt = -1e9
    }
    this.blew = i.whistle
  }

  /** Host: bring the simulation up to now. */
  private lead() {
    const sim = this.sim!, { run } = this
    sim.setCrew(run.crew.filter((c) => c.bot || c.id === this.d.me || this.active.includes(c.id)))
    const end = Math.min(this.ms, run.endsAt - run.startAt)
    // After a long sleep the guests don't take it out on anybody.
    if (end - sim.s.t > 3000) sim.s.t = end - SIM_DT * 1000
    while (end - sim.s.t >= SIM_DT * 1000) {
      if (this.body && this.epoch >= 0)
        this.hear({ run: run.n, slot: this.slot, epoch: this.epoch, t: this.ms, ...this.body, act: this.down, presses: this.presses, whistles: this.whistles })
      for (const w of sim.s.waiters) {
        const seen = this.last.get(w.slot), bot = run.crew.some((c) => c.slot === w.slot && c.bot)
        if (bot) stepTemp(this.tent, sim, w.slot, this.minds, this.bodies)
        else if (!seen || this.ms - seen.at > SILENT_MS) (w.act = false), (w.v = w.vx = w.vy = 0)
      }
      sim.step(SIM_DT)
      for (const e of sim.events()) {
        this.d.rt.event({ ...e, run: run.n })
        this.onEvent(e)
      }
    }
    // The host sees what everybody else sees.
    this.apply(structuredClone(sim.s))
    if (this.ms >= run.endsAt - run.startAt && this.ms - this.reported > 1000) {
      this.reported = this.ms
      this.d.send({ type: 'report', report: sim.result() })
    }
    if (this.ms - this.savedAt > 1000 || this.ms < this.savedAt) {
      this.savedAt = this.ms
      this.d.save?.(JSON.stringify({ run: run.n, seed: run.seed, s: sim.s }))
    }
  }
  private show(dt: number) {
    const w = this.world
    if (!w) return
    const age = Math.max(0, Math.min(0.25, (this.ms - w.t) / 1000)), e = 1 - Math.exp(-dt * 16)
    const glide = (map: Map<number, Shown>, id: number, key: number, p: { x: number; y: number; dir: number }) => {
      const b = this.before.get(key), x = p.x + (b?.vx ?? 0) * age, y = p.y + (b?.vy ?? 0) * age, o = map.get(id)
      const v = b ? Math.hypot(b.vx, b.vy) : 0
      if (!o || Math.hypot(o.x - x, o.y - y) > 3) return void map.set(id, { x, y, dir: p.dir, v })
      o.x += (x - o.x) * e
      o.y += (y - o.y) * e
      o.dir = turn(o.dir, p.dir, dt * 12)
      o.v = v
    }
    for (const p of w.waiters)
      if (p.slot === this.slot && this.body) this.waiters.set(p.slot, { x: this.body.x, y: this.body.y, dir: this.body.dir, v: Math.hypot(this.body.vx, this.body.vy) })
      else glide(this.waiters, p.slot, p.slot, p)
    for (const d of w.drunks) glide(this.drunks, d.id, 1000 + d.id, d)
    for (const s of this.waiters.keys()) if (!w.waiters.some((p) => p.slot === s)) this.waiters.delete(s)
    for (const id of this.drunks.keys()) if (!w.drunks.some((d) => d.id === id)) this.drunks.delete(id)
  }

  private talk() {
    if (this.ms - this.sentAt < SEND_MS && this.ms >= this.sentAt) return
    this.sentAt = this.ms
    if (this.sim) this.d.rt.fast(encodeWorld(this.run.n, this.sim.s))
    else if (this.body && this.epoch >= 0)
      this.d.rt.fast(encodeStep({ run: this.run.n, slot: this.slot, epoch: this.epoch, t: Math.max(0, this.ms), ...this.body, act: this.down, presses: this.presses, whistles: this.whistles }))
  }
}

/** One simulation step for a temp: think, walk, press. Shared with the tests. */
export function stepTemp(tent: Tent, sim: Sim, slot: number, minds: Map<number, Mind>, bodies: Map<number, Body>) {
  const w = sim.waiter(slot)!
  let b = bodies.get(slot)
  if (!b) bodies.set(slot, (b = newBody(w.x, w.y)))
  const i = think(tent, sim.s, slot, minds, SIM_DT)
  if (w.stunned) b.stun = Math.max(b.stun, w.stun)
  if (w.stun > 0 && w.stun >= 0.25 && w.kx ** 2 + w.ky ** 2 > 1 && b.kx === 0 && b.ky === 0) (b.kx = w.kx), (b.ky = w.ky), (b.vx = b.vy = 0)
  if (!w.stunned) b.kx = b.ky = 0
  const crowd = sim.s.drunks.filter((d) => d.mood !== 'held'), mates = sim.s.waiters.filter((o) => o !== w)
  for (let n = 0; n < 2; n++) walk(b, i, { tent, weight: weightOf(w.load), dragging: w.drag > 0, crowd, mates, t: sim.s.t / 1000 }, SIM_DT / 2)
  sim.report(slot, { ...b, act: i.act, presses: i.act && !w.job ? w.ack + 1 : w.ack, whistles: i.whistle ? 1 : 0 }, 0)
}
