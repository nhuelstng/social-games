// One device's end of a big real-time game (Kinireich, Bavaria Fortress). Everybody runs the same simulation; the host collects the
// commands, says at which tick they count, and says how far everybody may play. A guest who
// missed something, came late or got a different result simply asks for the whole state.
//
//   guest → host   cmd   what I want
//                  sync  I need the state
//   host → guest   turn  the nth bundle of commands, for tick `at`
//                  far   play up to here, that's n bundles so far (also on the fast lane)
//                  state everything, after n bundles
import type { Realtime } from '../net/session'
import type { PlayerId } from './types'

/** A simulation that gives the same result everywhere: no clock, no Math.random, only + - * / and sqrt. */
export interface World<C> {
  s: { t: number; over: unknown; units: { id: number; x: number; y: number }[] }
  /** What happened in the last tick, for pictures and sounds. */
  events: unknown[]
  step: (orders: readonly [number, C][]) => void
  /** A short number that differs as soon as two devices do. */
  sum: () => number
  pack: () => string
}
export interface Match {
  n: number
  seed: number
  brisk: boolean
}
export interface Rules<R extends Match, W extends World<C>, C> {
  /** Ticks per second. */
  hz: number
  open: (run: R, saved: string | null) => W
  /** Whom this player commands; -1 for spectators. */
  seat: (run: R, id: PlayerId) => number
  /** Who commands each side; nobody: the computer. */
  minds: (run: R) => PlayerId[][]
  /** What the computer wants this tick. `bot`: always, otherwise only while its players are away. */
  think: (world: W, own: number, bot: boolean, run: R) => C[]
  /** Called off by the host: sets `s.over`. */
  stop: (world: W) => void
}

const FAR = 21
const FAR_MS = 100
const SURE_MS = 1000
const SAVE_MS = 3000
const ASK_MS = 1500
/** So long somebody has to be away before the computer steps in. */
const AWAY_MS = 5000
/** Commands per second and player; more is not human. */
const EAGER = 30

type Turn<C> = { at: number; o: [number, C][] }
type Msg<C> = { ls: number } & (
  | { k: 'cmd'; c: C }
  | { k: 'sync' }
  | ({ k: 'turn'; gen: number; n: number } & Turn<C>)
  | { k: 'far'; gen: number; t: number; n: number; sum: number; still: boolean }
  | { k: 'state'; gen: number; n: number; s: string; to: PlayerId; still: boolean }
)

export interface Deps<W extends World<never>> {
  rt: Realtime
  isHost: boolean
  me: PlayerId
  send: (i: { type: 'report'; n: number; outcome: NonNullable<W['s']['over']> }) => void
  /** Host only: keeps the battle across a reload. */
  load?: () => string | null
  save?: (s: string) => void
}

export class Lockstep<R extends Match, W extends World<C>, C> {
  sim: W | null = null
  /** Host stopped the clock. */
  still = false
  /** Where in time the picture is between the last two ticks, 0 to 1. */
  alpha = 0
  onEvent: (e: W['events'][number]) => void = () => {}
  /** The simulation was replaced: forget everything drawn from it. */
  onReset: () => void = () => {}
  /** When `update` ran last, by performance.now(). */
  ranAt = 0
  /** Where people were a tick ago. */
  readonly before = new Map<number, { x: number; y: number }>()
  /** Commands a guest gave that haven't come back yet (e2e). */
  lag = 0
  /** How often the state had to be fetched (e2e). */
  syncs = 0

  private gen = 0
  private turns = 0
  private acc = 0
  private asked: [number, C][] = []
  private synced = new Map<PlayerId, number>()
  private eager = new Map<number, { from: number; n: number }>()
  private away = new Map<PlayerId, number>()
  private online: PlayerId[] = []
  private farAt = -1e9
  private sureAt = -1e9
  private savedAt = -1e9
  private reported = -1e9
  private overFor = 0
  private stopped = false
  // guest
  private queue: Turn<C>[] = []
  private horizon = 0
  private heardAt = 0
  private gaps: number[] = []
  private play = 0
  private askedAt = -1e9
  private sums = new Map<number, number>()
  private unsubs: (() => void)[] = []

  constructor(public run: R, private d: Deps<W>, private rules: Rules<R, W, C>) {
    if (d.isHost) {
      this.gen = Math.floor(Math.random() * 2 ** 31)
      this.sim = rules.open(run, this.restore())
    }
    this.unsubs.push(
      d.rt.onEvent((e, from) => this.hear(e, from)),
      d.rt.onFast((b) => this.glimpse(b)),
    )
    if (!d.isHost) this.ask()
  }
  dispose() {
    if (this.sim && this.d.isHost && !this.sim.s.over) this.keep()
    this.unsubs.forEach((u) => u())
  }
  private restore(): string | null {
    try {
      const raw = JSON.parse(this.d.load?.() ?? 'null') as { n: number; seed: number; s: string } | null
      return raw && raw.n === this.run.n && raw.seed === this.run.seed ? raw.s : null
    } catch {
      return null
    }
  }
  /** Host: write the battle down. */
  keep() {
    if (this.sim && this.d.isHost) this.d.save?.(JSON.stringify({ n: this.run.n, seed: this.run.seed, s: this.sim.pack() }))
  }

  /** My side; -1 for spectators. */
  get slot() {
    return this.rules.seat(this.run, this.d.me)
  }
  get speed() {
    return this.run.brisk ? 1.5 : 1
  }
  /** Guests: nothing new from the host for a while. */
  get waiting() {
    return !this.d.isHost && (!this.sim || (!this.still && performance.now() - this.heardAt > 3000))
  }

  /** The room changed: somebody came, left, or lost the connection. */
  setRun(run: R, online: PlayerId[]) {
    this.run = run
    this.online = online
  }
  setStill(on: boolean) {
    if (!this.d.isHost) return
    this.still = on
    this.sureAt = -1e9
  }
  /** Host: call it a day. */
  stop() {
    if (!this.sim || !this.d.isHost) return
    this.rules.stop(this.sim)
    this.stopped = true
    this.still = false
  }
  command(c: C) {
    const { slot } = this
    if (slot < 0 || !this.sim || this.sim.s.over) return
    if (this.d.isHost) this.asked.push([slot, c])
    else {
      this.lag++
      this.say({ k: 'cmd', c })
    }
  }

  // ---------- network ----------

  private say(m: Record<string, unknown> & { k: Msg<C>['k'] }) {
    this.d.rt.event({ ls: this.run.n, ...m })
  }
  private ask() {
    const now = performance.now()
    if (now - this.askedAt < ASK_MS) return
    this.askedAt = now
    this.say({ k: 'sync' })
  }
  private hear(e: unknown, from: PlayerId) {
    const m = e as Msg<C> | null
    if (!m || typeof m !== 'object' || m.ls !== this.run.n) return
    if (this.d.isHost) {
      if (m.k === 'sync') {
        // The state is big and goes to everybody: nobody needs it more often than this.
        const last = this.synced.get(from), t = performance.now()
        if (last !== undefined && t - last < ASK_MS / 2) return
        this.synced.set(from, t)
        this.say({ k: 'state', gen: this.gen, n: this.turns, s: this.sim!.pack(), to: from, still: this.still })
      } else if (m.k === 'cmd') {
        const slot = this.rules.seat(this.run, from), now = performance.now(), e = this.eager.get(slot)
        if (slot < 0 || !m.c || typeof m.c !== 'object' || JSON.stringify(m.c).length > 2500) return
        if (!e || now - e.from > 1000) this.eager.set(slot, { from: now, n: 1 })
        else if (++e.n > EAGER) return
        this.asked.push([slot, m.c])
      }
      return
    }
    switch (m.k) {
      case 'state':
        // Somebody else's, unless I'm lost myself.
        if (m.to !== this.d.me && m.gen === this.gen && this.sim) return
        try {
          this.sim = this.rules.open(this.run, m.s)
        } catch {
          return
        }
        this.gen = m.gen
        this.turns = m.n
        this.queue = []
        this.sums.clear()
        this.before.clear()
        this.still = m.still
        this.horizon = this.play = this.sim.s.t
        this.heardAt = performance.now()
        this.syncs++
        this.lag = 0
        return this.onReset()
      case 'turn':
        if (!this.sim || m.gen !== this.gen || m.n !== this.turns + 1) return m.gen === this.gen && m.n <= this.turns ? undefined : this.ask()
        this.turns = m.n
        this.queue.push({ at: m.at, o: m.o })
        if (m.o.some(([own]) => own === this.slot)) this.lag = Math.max(0, this.lag - m.o.filter(([own]) => own === this.slot).length)
        return this.reach(m.at)
      case 'far':
        if (!this.sim || m.gen !== this.gen || m.n > this.turns) return this.ask()
        this.still = m.still
        this.reach(m.t)
        if (m.t < this.sim.s.t) return
        if (m.t === this.sim.s.t) return void (this.sim.sum() !== m.sum && this.ask())
        this.sums.set(m.t, m.sum)
    }
  }
  /** The same as `far`, quick and easily lost. */
  private glimpse(b: Uint8Array) {
    if (this.d.isHost || !this.sim || b.length !== 14 || b[0] !== FAR || b[1] !== (this.run.n & 255)) return
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength)
    // Another host than the one I know (it reloaded), or commands I haven't got yet: the sure way will tell.
    if (v.getUint32(2) === this.gen && v.getUint32(10) <= this.turns) this.reach(v.getUint32(6))
  }
  private reach(t: number) {
    const now = performance.now()
    if (t > this.horizon) {
      this.gaps.push(now - this.heardAt)
      if (this.gaps.length > 24) this.gaps.shift()
      this.horizon = t
    }
    this.heardAt = now
  }
  private shout() {
    const { sim } = this, now = performance.now()
    if (now - this.farAt >= FAR_MS) {
      this.farAt = now
      const v = new DataView(new ArrayBuffer(14))
      v.setUint8(0, FAR)
      v.setUint8(1, this.run.n & 255)
      v.setUint32(2, this.gen)
      v.setUint32(6, sim!.s.t)
      v.setUint32(10, this.turns)
      this.d.rt.fast(new Uint8Array(v.buffer))
    }
    if (now - this.sureAt >= SURE_MS) {
      this.sureAt = now
      this.say({ k: 'far', gen: this.gen, t: sim!.s.t, n: this.turns, sum: sim!.sum(), still: this.still })
    }
  }

  // ---------- time ----------

  update(dt: number) {
    this.ranAt = performance.now()
    if (!this.sim) return this.ask()
    if (this.d.isHost) this.lead(dt)
    else this.follow(dt)
  }
  private step(orders: [number, C][]) {
    const { sim, before } = this
    before.clear()
    for (const u of sim!.s.units) before.set(u.id, { x: u.x, y: u.y })
    sim!.step(orders)
    for (const e of sim!.events) this.onEvent(e)
  }

  private lead(dt: number) {
    const sim = this.sim!, now = performance.now()
    if (sim.s.over) {
      this.overFor += dt
      // Time to see what happened, unless it was stopped by hand.
      if ((this.overFor > 5 || this.stopped) && now - this.reported > 1000) {
        this.reported = now
        this.d.send({ type: 'report', n: this.run.n, outcome: sim.s.over as NonNullable<W['s']['over']> })
      }
      return this.shout()
    }
    if (!this.still) this.acc = Math.min(this.acc + dt * this.rules.hz * this.speed, 20)
    while (this.acc >= 1 && !sim.s.over) {
      this.acc--
      const orders = this.asked.splice(0, 200)
      this.rules.minds(this.run).forEach((ids, own) => {
        if (this.left(ids, now)) for (const c of this.rules.think(sim, own, !ids.length, this.run)) orders.push([own, c])
      })
      if (orders.length) this.say({ k: 'turn', gen: this.gen, n: ++this.turns, at: sim.s.t, o: orders })
      this.step(orders)
    }
    this.alpha = this.acc
    this.shout()
    if (now - this.savedAt > SAVE_MS) {
      this.savedAt = now
      this.keep()
    }
  }
  /** Has everybody who commands this side been gone for a while? */
  private left(ids: PlayerId[], now: number) {
    let all = true
    for (const id of ids) {
      if (id === this.d.me || this.online.includes(id)) this.away.delete(id), (all = false)
      else if (!this.away.has(id)) this.away.set(id, now), (all = false)
      else if (now - this.away.get(id)! <= AWAY_MS) all = false
    }
    return all
  }

  private follow(dt: number) {
    const sim = this.sim!
    // A bit behind the host, by as much as its news tends to be late.
    const late = Math.max(...this.gaps, 100) / 1000, target = this.horizon - Math.min(18, late * this.rules.hz * this.speed * 1.15 + 0.5), behind = target - this.play
    if (!this.still || behind > 0.5) this.play += Math.max(0, dt * this.rules.hz * this.speed * Math.max(0.5, Math.min(1.6, 1 + behind * 0.08)))
    if (behind > 25) this.play = target
    this.play = Math.min(this.play, this.horizon)
    const end = performance.now() + 40
    while (sim.s.t < Math.floor(this.play) && !sim.s.over) {
      while (this.queue.length && this.queue[0].at < sim.s.t) this.queue.shift()
      const orders: [number, C][] = []
      while (this.queue[0]?.at === sim.s.t) orders.push(...this.queue.shift()!.o)
      this.step(orders)
      const sum = this.sums.get(sim.s.t)
      if (sum !== undefined) {
        this.sums.delete(sim.s.t)
        if (sum !== sim.sum()) return this.ask()
      }
      if (performance.now() > end) break
    }
    this.alpha = Math.max(0, Math.min(1, this.play - sim.s.t))
    if (performance.now() - this.heardAt > 4000) this.ask()
  }
}
