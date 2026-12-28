// One device's view of a running race. Drives its own karts (one, or several on
// a split screen) without waiting for anybody, predicts where the others are right now, and on the host's device
// also runs the HostRace and sends its snapshots around.
import type { Realtime } from '../../net/session'
import { type Mind, newMind, think } from './bot'
import { ITEMS, vehicle, type ItemId } from './catalog'
import { decodeKart, decodePing, decodeSnapshot, encodeKart, encodePing, encodeSnapshot, PKT, type KartNet, type ShotNet, type SlotNet, type Snapshot } from './codec'
import { boost, bump, DT, gridKart, type Input, type Kart, type Moment, spinOut, step, tierOf, wrapA } from './physics'
import { fromNet, held, HostRace, PUDDLE, pulled, type RaceEvent, type RaceRequest, SHOT_TYPES, toNet } from './sim'
import { trackOf } from './maps'
import type { Track } from './track'
import { type BotLevel, type KartIntent, ownerOf, type Race, seatOf } from './types'

const SEND_MS = 50
const PING_MS = 1500
const MAX_GUESS_S = 0.35
const REST: Input = { steer: 0, drift: false, gas: false, brake: false }
/** Shortest pause between two of the same knock. */
const PAUSE_MS: Record<string, number> = { bump: 450, fence: 450, land: 250, hop: 250 }

/** What the scene draws for one racer. */
export interface Shown {
  x: number
  y: number
  z: number
  yaw: number
  dir: number
  v: number
  steer: number
  drift: -1 | 0 | 1
  tier: number
  boosting: boolean
  spinning: boolean
  air: boolean
  star: boolean
  foam: boolean
  /** On the hook, or on the way down to where it gets them. */
  hung: boolean
  guard: boolean
  flowers: number
  s: number
  lap: number
}
export interface RaceDeps {
  rt: Realtime
  isHost: boolean
  /** This device's player id. Everyone else on its screen has an id derived from it. */
  me: string
  level: BotLevel
  send: (i: KartIntent) => void
  /** Host clock, ms. */
  now: () => number
  /** Host only: keeps the race across a reload. */
  load?: () => Uint8Array | null
  save?: (b: Uint8Array) => void
  /** For the autopilot; tests pass a seeded one. */
  rng?: () => number
}
export type Happening = { kind: 'moment'; m: Moment } | { kind: 'event'; e: RaceEvent } | { kind: 'flower' } | { kind: 'cow' } | { kind: 'bump' } | { kind: 'lap'; lap: number } | { kind: 'finish'; ms: number }

/** Someone at the wheel on this device. */
export class Driver {
  kart: Kart
  finishedMs: number | null = null
  epoch = -1
  /** The kart one tick ago. Screens don't refresh in step with the physics, so it is drawn in between. */
  before: Kart | null = null
  toldAt = new Map<string, number>()
  mind: Mind
  usedAt = -1e9
  lastFinishSent = -1e9
  cowSafe = 0
  constructor(
    /** Racer index. */
    readonly racer: number,
    track: Track,
    rng: () => number,
  ) {
    this.kart = gridKart(track, racer)
    this.mind = newMind(rng)
  }
}

export class RaceRuntime {
  readonly track: Track
  /** Everyone driving on this device, in seat order; empty when only watching. */
  readonly drivers: Driver[]
  readonly host: HostRace | null = null
  shown: Shown[]
  shots: ShotNet[] = []
  boxesOut: boolean[] = []
  flowersOut: boolean[] = []
  slots: SlotNet[] = []
  /** Host clock minus race start. */
  ms = -1e9
  /** Let the bot drive my karts (e2e, and the lap of honour). */
  autopilot = false
  /** `d` is the place in `drivers` it happened to, or -1 for news about anyone. */
  onHappening: (h: Happening, d: number) => void = () => {}

  private acc = 0
  private lastSend = 0
  private lastPing = 0
  private pings = new Map<number, number>()
  private pingId = 0
  /** Correction to the session's clock, from the quickest round trip so far. */
  private clock = { rtt: Infinity, fix: 0 }
  private last: (SlotNet & { turn: number })[] = []
  private picked = new Map<number, number>()
  private rng: () => number
  private endSent = false
  private allHomeAt = Infinity
  private lastSave = 0
  private unsubs: (() => void)[] = []

  /** The first driver's racer index, or -1. */
  get mine() {
    return this.drivers[0]?.racer ?? -1
  }
  get kart() {
    return this.drivers[0]?.kart ?? null
  }
  get finishedMs() {
    return this.drivers[0]?.finishedMs ?? null
  }

  constructor(
    public race: Race,
    private d: RaceDeps,
  ) {
    this.track = trackOf(race.map)
    this.rng = d.rng ?? Math.random
    this.drivers = race.racers
      .map((r, i) => ({ r, i }))
      .filter(({ r }) => !r.bot && ownerOf(r.id) === d.me)
      .sort((a, b) => seatOf(a.r.id) - seatOf(b.r.id))
      .map(({ i }) => new Driver(i, this.track, this.rng))
    if (d.isHost) {
      const raw = d.load?.()
      const saved = raw ? decodeSnapshot(raw, race.n, this.track.len) : null
      this.host = new HostRace(this.track, race.racers, d.level, race.seed, (e) => this.fromHost(e, true), saved?.slots.length === race.racers.length ? saved : null)
    }
    this.shown = race.racers.map((_, i) => show(gridKart(this.track, i)))
    this.unsubs.push(d.rt.onFast((b, from) => this.onFast(b, from)))
    this.unsubs.push(
      d.rt.onEvent((e, from) => {
        const m = e as (RaceEvent & { n?: number }) | RaceRequest
        if (!m || typeof m !== 'object' || m.n !== race.n) return
        if (this.host) {
          if (m.t === 'use' && this.owns(from, m.r)) this.host.use(m.r, !!(m as RaceRequest).back)
        } else this.fromHost(m as RaceEvent, false)
      }),
    )
  }

  dispose() {
    this.unsubs.forEach((u) => u())
  }

  setRace(race: Race) {
    this.race = race
    this.host?.setRacers(race.racers)
  }

  /** Devices may only speak for the karts of their own players. */
  private owns(device: string, racer: number) {
    const r = this.race.racers[racer]
    return !!r && !r.bot && ownerOf(r.id) === device
  }

  private clockNow() {
    return this.d.now() + this.clock.fix - this.race.startAt
  }

  // ---------- network ----------

  private onFast(b: Uint8Array, from: string) {
    const ping = decodePing(b)
    if (ping) {
      if (ping.type === PKT.ping && this.host) this.d.rt.fast(encodePing(PKT.pong, ping.id, this.d.now()))
      const sent = this.pings.get(ping.id)
      if (ping.type === PKT.pong && !this.host && sent !== undefined) {
        this.pings.delete(ping.id)
        const here = this.d.now(), rtt = here - sent
        if (rtt < this.clock.rtt * 1.05) this.clock = { rtt, fix: ping.t + rtt / 2 - here }
      }
      return
    }
    if (this.host) {
      const k = decodeKart(b, this.race.n, this.track.len)
      if (!k) return
      const { racer, ...net } = k
      if (this.owns(from, racer)) this.host.receive(racer, net)
    } else {
      const s = decodeSnapshot(b, this.race.n, this.track.len)
      if (s && s.slots.length === this.race.racers.length) this.apply(s)
    }
  }

  private fromHost(e: RaceEvent, broadcast: boolean) {
    if (broadcast) this.d.rt.event({ ...e, n: this.race.n })
    const hit = e.t === 'hit' && this.drivers.find((d) => d.racer === e.r)
    if (hit && !this.host?.slots[e.r].hostDriven && hit.kart.star <= 0) spinOut(hit.kart)
    if (e.t === 'pull')
      for (const d of this.drivers) {
        if (this.host?.slots[d.racer].hostDriven) continue
        if (d.racer === e.by) pulled(d.kart, e.r >= 0)
        if (d.racer === e.r) held(d.kart)
      }
    this.onHappening({ kind: 'event', e }, -1)
  }

  private apply(s: Snapshot) {
    this.boxesOut = s.boxes
    this.flowersOut = s.flowers
    this.shots = s.shots
    s.slots.forEach((n, i) => {
      const old = this.last[i]
      if (old && n.t === old.t) return void (this.last[i] = { ...n, turn: old.turn })
      if (old && n.t < old.t && n.epoch === old.epoch) return void (this.last[i] = { ...old, item: n.item, uses: n.uses, rolling: n.rolling, flowers: n.flowers, foam: n.foam, star: n.star, guard: n.guard })
      const dt = old ? (n.t - old.t) / 1000 : 0
      this.last[i] = { ...n, turn: dt > 0.01 && dt < 0.5 ? wrapA(n.dir - old.dir) / dt : 0 }
    })
    this.slots = s.slots
    for (const d of this.drivers) {
      const m = s.slots[d.racer]
      if (!m) continue
      if (m.epoch !== d.epoch) {
        // First contact (also after a quick reload), or the host drove for me while I was away:
        // take the wheel where the kart is.
        d.epoch = m.epoch
        Object.assign(d.kart, fromNet(this.track, m))
        d.before = null
      }
      if (m.star > d.kart.star + 0.5 || (m.star === 0 && this.ms - d.usedAt > 1000)) d.kart.star = m.star
    }
  }

  // ---------- frame ----------

  /** One input per driver, in the order of `drivers`. */
  update(dt: number, ...inputs: Input[]) {
    this.ms = this.clockNow()
    this.acc = Math.min(this.acc + dt, 0.25)
    while (this.acc >= DT) {
      this.acc -= DT
      const t = this.ms - this.acc * 1000
      this.drivers.forEach((d, i) => t >= 0 && d.epoch >= 0 && this.drive(d, i, inputs[i] ?? REST, t))
      if (this.host) this.host.step(t, this.race.finished)
    }
    if (this.host) {
      for (const d of this.drivers) if (d.epoch === this.host.slots[d.racer].epoch) this.host.receive(d.racer, toNet(d.kart, this.ms, d.epoch))
      this.apply(this.host.snapshot())
      this.referee()
    }
    this.predict(dt)
    this.talk()
  }

  private drive(d: Driver, n: number, input: Input, t: number) {
    const { race } = this, { kart } = d, { stats } = vehicle(race.racers[d.racer].vehicle)
    const auto = this.autopilot || d.finishedMs !== null
    const i = auto ? think(this.track, kart, d.mind, t, 'wild', this.rng, this.track.allCrossers(t)) : input
    const lap = kart.lap
    d.before = { ...kart }
    for (const m of step(kart, i, { track: this.track, stats, ms: t, flowers: this.slots[d.racer]?.flowers ?? 0, sticky: this.shots.some((h) => SHOT_TYPES[h.type] === 'senf' && Math.hypot(h.x - kart.x, h.z - kart.z) < PUDDLE && Math.abs(h.y - kart.y) < 3) })) this.tell({ kind: 'moment', m }, m, d, n, t)
    if (kart.lap > lap && kart.lap > 1 && kart.lap <= race.laps) this.onHappening({ kind: 'lap', lap: kart.lap }, n)
    if (kart.lap > race.laps && d.finishedMs === null) {
      d.finishedMs = race.finished[d.racer] ?? t
      this.onHappening({ kind: 'finish', ms: d.finishedMs }, n)
    }
    this.contacts(d, n, stats.weight, t)
  }

  /** One knock is one sound, also when the karts touch again a moment later. */
  private tell(h: Happening, name: string, d: Driver, n: number, t: number) {
    const pause = PAUSE_MS[name] ?? 0
    if (t - (d.toldAt.get(name) ?? -1e9) < pause) return
    d.toldAt.set(name, t)
    this.onHappening(h, n)
  }

  private contacts(d: Driver, n: number, weight: number, t: number) {
    const k = d.kart
    if (k.sunk > 0) return
    this.shown.forEach((o, i) => {
      if (i === d.racer) return
      if (bump(k, weight, { ...o, weight: vehicle(this.race.racers[i].vehicle).stats.weight }) > 0.12) this.tell({ kind: 'bump' }, 'bump', d, n, t)
    })
    if (t > d.cowSafe && k.star <= 0 && k.safe <= 0)
      for (let c = 0; c < this.track.crossers; c++) {
        const cow = this.track.crosser(c, t)
        if (!this.track.near(k, cow, 1.8) || k.y > this.track.spotAt(k.s, k.lat).y + 1.5) continue
        d.cowSafe = t + 1500
        k.v *= 0.25
        spinOut(k, 0.7)
        this.onHappening({ kind: 'cow' }, n)
      }
    // Take flowers at once on screen; the host confirms the count.
    this.track.flowers.forEach((f, i) => {
      if (this.flowersOut[i] || (this.picked.get(i) ?? -1e9) > t - 1500 || !this.track.near(k, f, 1.6)) return
      this.picked.set(i, t)
      this.onHappening({ kind: 'flower' }, n)
    })
  }
  flowerGone = (i: number) => this.flowersOut[i] || (this.picked.get(i) ?? -1e9) > this.ms - 1500

  private between({ kart: k, before: a }: Driver): Kart {
    if (!a) return k
    const w = this.acc / DT, mix = (p: number, q: number) => p + (q - p) * w
    const s = this.track.wrapS(a.s + this.track.gapS(a.s, k.s) * w)
    return { ...k, x: mix(a.x, k.x), y: mix(a.y, k.y), z: mix(a.z, k.z), dir: a.dir + wrapA(k.dir - a.dir) * w, slip: mix(a.slip, k.slip), steer: mix(a.steer, k.steer), s, lap: s > k.s + this.track.len / 2 ? a.lap : k.lap }
  }

  /** Everyone else is drawn where they should be by now, not where they last reported. */
  private predict(dt: number) {
    this.last.forEach((n, i) => {
      const o = this.shown[i]
      const own = this.drivers.find((d) => d.racer === i)
      if (own && own.epoch >= 0) {
        this.shown[i] = { ...show(this.between(own)), foam: n.foam > 0, guard: n.guard, star: own.kart.star > 0, flowers: n.flowers }
        return
      }
      const age = Math.max(0, Math.min(MAX_GUESS_S, (this.ms - n.t) / 1000)) * (this.ms > 0 ? 1 : 0)
      let { x, z, dir } = n
      for (let left = age; left > 0; left -= 0.05) {
        const h = Math.min(left, 0.05)
        dir += n.turn * h
        x += Math.sin(dir) * n.v * h
        z += Math.cos(dir) * n.v * h
      }
      const at = this.track.locate(x, z, n.s), y = n.air ? n.y : this.track.spotAt(at.s, at.lat).y
      const far = Math.hypot(o.x - x, o.z - z) > 9, e = far ? 1 : 1 - Math.exp(-dt * 13)
      const move = far ? 0 : n.v * dt
      const px = o.x + Math.sin(o.dir) * move, pz = o.z + Math.cos(o.dir) * move, d = o.dir + wrapA(dir - o.dir) * e
      this.shown[i] = {
        x: px + (x - px) * e,
        y: o.y + (y - o.y) * Math.min(1, e * 1.6),
        z: pz + (z - pz) * e,
        dir: d,
        yaw: d + (o.yaw - o.dir) + (n.slip - (o.yaw - o.dir)) * e,
        v: n.v,
        steer: n.steer,
        drift: n.drift,
        tier: n.tier,
        boosting: n.boosting,
        spinning: n.spinning,
        air: n.air,
        star: n.star > 0,
        foam: n.foam > 0,
        hung: n.hung,
        guard: n.guard,
        flowers: n.flowers,
        s: at.s,
        lap: n.lap + (this.track.gapS(n.s, at.s) > 0 && at.s < n.s ? 1 : 0),
      }
    })
  }

  private talk() {
    const now = this.d.now()
    if (!this.host && now - this.lastPing > PING_MS) {
      this.lastPing = now
      this.pings.set((this.pingId = (this.pingId + 1) & 255), now)
      this.d.rt.fast(encodePing(PKT.ping, this.pingId, now))
    }
    if (now - this.lastSend >= SEND_MS) {
      this.lastSend = now
      if (this.host) this.d.rt.fast(encodeSnapshot(this.race.n, this.host.snapshot(), this.track.len))
      else for (const d of this.drivers) if (d.epoch >= 0) this.d.rt.fast(encodeKart(this.race.n, d.racer, toNet(d.kart, this.ms, d.epoch), this.track.len))
    }
    // Repeat until the room has noted it, in case the connection just dropped.
    for (const d of this.drivers)
      if (d.finishedMs !== null && this.race.finished[d.racer] === undefined && now - d.lastFinishSent > 1000) {
        d.lastFinishSent = now
        this.d.send({ type: 'finish', ms: d.finishedMs, racer: d.racer })
      }
    if (this.host && now - this.lastSave > 1000) {
      this.lastSave = now
      this.d.save?.(encodeSnapshot(this.race.n, this.host.snapshot(), this.track.len))
    }
  }

  /** Host: book the bots' finish times and end the race. */
  private referee() {
    const { race, host } = this
    if (!host || this.endSent || this.ms < 0) return
    host.slots.forEach((q, i) => {
      if (race.racers[i].bot || q.hostDriven) if (q.kart.lap > race.laps && this.race.finished[i] === undefined) this.d.send({ type: 'finish', ms: this.ms, racer: i })
    })
    const humans = this.race.racers.map((r, i) => ({ r, i })).filter(({ r }) => !r.bot)
    if (humans.every(({ i }) => this.race.finished[i] !== undefined)) this.allHomeAt = Math.min(this.allHomeAt, this.ms)
    if (this.ms < this.allHomeAt + 3500 && this.ms + this.race.startAt < (this.race.endsAt ?? Infinity)) return
    this.endSent = true
    const order = host.order(this.race.finished)
    // Bots still out get the time they would have needed.
    order.forEach((i) => {
      if (!race.racers[i].bot || this.race.finished[i] !== undefined) return
      this.d.send({ type: 'finish', racer: i, ms: this.ms + ((race.laps * this.track.len - this.track.progress(host.slots[i].kart)) / 25) * 1000 })
    })
    this.d.send({ type: 'end', order, wreaths: host.slots.flatMap((q, i) => (q.flowers >= 10 ? [i] : [])) })
  }

  // ---------- for the screen ----------

  item(n = 0): { id: ItemId; uses: number } | 'rolling' | null {
    const d = this.drivers[n], m = d && this.slots[d.racer]
    if (!m || this.ms - d.usedAt < 350) return null
    return m.rolling ? 'rolling' : m.item >= 0 ? { id: ITEMS[m.item].id, uses: m.uses } : null
  }

  useItem(back: boolean, n = 0) {
    const it = this.item(n), d = this.drivers[n]
    if (!it || it === 'rolling' || d.kart.spin > 0 || d.kart.sunk > 0 || d.finishedMs !== null || this.ms < 0) return
    // My own speed must react to my own tap, not to an echo from the host.
    if (it.id === 'foehn') boost(d.kart, 2.4, 1.42)
    if (it.id === 'schnupf') boost(d.kart, 1.0, 1.42)
    if (it.id === 'edelweiss') d.kart.star = 6
    d.usedAt = this.ms
    if (this.host) this.host.use(d.racer, back)
    else this.d.rt.event({ t: 'use', n: this.race.n, r: d.racer, back } satisfies RaceRequest)
  }

  /** Racer indexes from first to last, right now. */
  order(): number[] {
    const f = this.race.finished
    const key = (i: number) => (f[i] !== undefined ? 1e9 - f[i] : this.track.progress(this.shown[i]))
    return this.shown.map((_, i) => i).sort((a, b) => key(b) - key(a))
  }
}

function show(k: Kart): Shown {
  return { x: k.x, y: k.y, z: k.z, dir: k.dir, yaw: k.dir + k.slip, v: k.v, steer: k.steer, drift: k.drift, tier: tierOf(k.charge), boosting: k.boost > 0, spinning: k.spin > 0, air: k.air, star: k.star > 0, foam: false, hung: k.sunk > 0, guard: false, flowers: 0, s: k.s, lap: k.lap }
}
export type { KartNet }
