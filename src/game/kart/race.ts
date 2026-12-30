// One device's view of a running race. Drives its own karts (one, or several on
// a split screen) without waiting for anybody, predicts where the others are right now, and on the host's device
// also runs the HostRace and sends its snapshots around.
import type { Realtime } from '../../net/session'
import { type Mind, newMind, think } from './bot'
import { ITEMS, vehicle, type ItemId } from './catalog'
import { decodeKart, decodePing, decodeSnapshot, encodeKart, encodePing, encodeSnapshot, type KartNet, type News, PKT, type ShotNet, type SlotNet, type Snapshot } from './codec'
import { guess } from './guess'
import { boost, bump, draft, DT, flyingStart, gridKart, type Input, type Kart, type Moment, mount, rideSecs, spinOut, step, tierOf, wrapA } from './physics'
import { fromNet, held, HostRace, PUDDLE, pulled, type RaceRequest, SHOT_TYPES, toNet } from './sim'
import { trackOf } from './maps'
import type { Track } from './track'
import { type BotLevel, type KartIntent, ownerOf, type Race, seatOf } from './types'

const SEND_MS = 50
/** How often a guest tells the other guests directly. */
const NEAR_MS = 100
/** Between two snapshots to a guest, by how strained their line is. */
const PACE_MS = [SEND_MS, 90, 150]
/** The first few quickly, to know the host's clock before the start. */
const PING_MS = [200, 700]
/** Pings the clock and the state of the line are judged by. */
const PINGS = 12
/** A hit that is told later than this has been driven off already. */
const STALE_MS = 1500
/** Nobody can sleep that long between two frames without having been away. */
const AWAY_MS = 1000
/** Others are moved to where they belong at most this fast, m/s, on top of their own speed; beyond `FAR` metres they jump. */
const GLIDE = 26
const FAR = 45
const REST: Input = { steer: 0, drift: false, gas: false, brake: false }
/** Shortest pause between two of the same knock. */
const PAUSE_MS: Record<string, number> = { bump: 450, fence: 450, land: 250, hop: 250, tow: 3000, flood: 1500 }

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
  /** Not heard of for a moment: a guess, which nobody should bump into. */
  vague: boolean
  /** On the hook, or on the way down to where it gets them. */
  hung: boolean
  guard: boolean
  /** On the Radi. */
  ride: boolean
  flowers: number
  /** In somebody's slipstream; only known of one's own kart. */
  tow: boolean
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
export type Happening = { kind: 'moment'; m: Moment } | { kind: 'event'; e: News } | { kind: 'flower' } | { kind: 'cow' } | { kind: 'bump' } | { kind: 'start' } | { kind: 'lap'; lap: number } | { kind: 'finish'; ms: number }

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
  /** Taps on the item button so far, counted on from what the host has seen. Sent along with every
   * report of the kart, so that a tap can't get lost. The top bit says backwards. */
  taps = 0
  /** The page was asleep: the host knows better where the kart is. */
  away = false
  lastFinishSent = -1e9
  cowSafe = 0
  /** Race time at which they went on the gas, while still on the grid. */
  gasAt: number | null = null
  off = false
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
  private lastNear = 0
  private lastPing = 0
  private pings = new Map<number, number>()
  private pingId = 0
  /** The last round trips, and what each says about the host's clock. The quickest is right. */
  private trips: { rtt: number; fix: number }[] = []
  /** Correction to the session's clock. It creeps to where it should be, so that the race never stutters. */
  private fix = 0
  /** Host: when each guest gets the next snapshot, and how strained their line is. */
  private lines = new Map<string, { next: number; strain: number }>()
  private newest = -Infinity
  private heardNews = new Set<number>()
  /** Race time we last heard a racer directly. */
  private direct = new Map<number, number>()
  private rawShots: { s: ShotNet; vx: number; vz: number }[] = []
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
    this.unsubs.push(d.rt.onFast((b, from) => this.onFast(b, from)), d.rt.onNear((b, from) => this.onNear(b, from)))
    this.unsubs.push(
      d.rt.onEvent((e, from) => {
        const m = e as (News & { n?: number }) | RaceRequest
        if (!m || typeof m !== 'object' || m.n !== race.n) return
        if (this.host) {
          if (m.t === 'use' && this.owns(from, m.r)) this.host.tap(m.r, Number((m as RaceRequest).tap))
        } else this.fromHost(m as News, false)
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
    return (this.race.pausedAt ?? this.d.now() + this.fix) - this.race.startAt
  }

  // ---------- network ----------

  private onFast(b: Uint8Array, from: string) {
    const ping = decodePing(b)
    if (ping) {
      if (ping.type === PKT.ping && this.host) {
        const line = this.lines.get(from)
        this.lines.set(from, { next: line?.next ?? 0, strain: ping.strain })
        this.d.rt.fast(encodePing(PKT.pong, ping.id, this.d.now()), (to) => to !== from)
      }
      const sent = this.pings.get(ping.id)
      if (ping.type === PKT.pong && !this.host && sent !== undefined) {
        this.pings.delete(ping.id)
        const here = this.d.now(), rtt = here - sent
        this.trips = [...this.trips, { rtt, fix: ping.t + rtt / 2 - here }].slice(-PINGS)
      }
      return
    }
    if (this.host) {
      const k = decodeKart(b, this.race.n, this.track.len)
      if (!k) return
      const { racer, tap, ...net } = k
      if (this.owns(from, racer)) this.host.receive(racer, net, tap)
    } else {
      const s = decodeSnapshot(b, this.race.n, this.track.len)
      if (s && s.slots.length === this.race.racers.length) this.apply(s)
    }
  }

  /** Another guest says where they are, without the way round by the host. */
  private onNear(b: Uint8Array, from: string) {
    const k = this.host ? null : decodeKart(b, this.race.n, this.track.len)
    const old = k && this.last[k.racer]
    if (!k || !old || !this.owns(from, k.racer) || k.epoch !== old.epoch || (k.t <= old.t && !old.guessed)) return
    this.direct.set(k.racer, this.ms)
    const { racer, tap: _, ...net } = k
    this.last[racer] = { ...old, ...net, guessed: false, turn: old.guessed ? 0 : turning(old, net) }
  }

  /** How much slower than usual packets come back: a sign that they queue up somewhere. */
  private strain(): number {
    if (this.trips.length < 4) return 0
    const late = [...this.trips.slice(-4)].sort((a, b) => a.rtt - b.rtt)[1].rtt - Math.min(...this.trips.map((x) => x.rtt))
    return late > 400 ? 2 : late > 180 ? 1 : 0
  }

  /** The same news comes by two ways, and several times. */
  private fromHost(e: News, broadcast: boolean) {
    if (broadcast) this.d.rt.event({ ...e, n: this.race.n })
    else if (this.heardNews.has(e.id)) return
    this.heardNews.add(e.id)
    const late = Math.max(0, this.ms - e.t0), fresh = late < STALE_MS
    const hit = fresh && e.t === 'hit' && this.drivers.find((d) => d.racer === e.r)
    // Told late, it is over sooner: everybody has long seen it happen.
    if (hit && !this.host?.slots[e.r].hostDriven && hit.kart.star <= 0) spinOut(hit.kart, Math.max(0.5, 1.25 - late / 1000))
    if (e.t === 'pull' && fresh)
      for (const d of this.drivers) {
        if (this.host?.slots[d.racer].hostDriven) continue
        if (d.racer === e.by) pulled(d.kart, e.r >= 0)
        if (d.racer === e.r) held(d.kart)
      }
    this.onHappening({ kind: 'event', e }, -1)
  }

  private apply(s: Snapshot) {
    // Packets overtake each other. What an older one says about things on the road is no longer true.
    if (s.t <= this.newest && s.t > this.newest - 5000) return
    const since = (s.t - this.newest) / 1000
    this.newest = s.t
    this.boxesOut = s.boxes
    this.flowersOut = s.flowers
    this.rawShots = s.shots.map((x) => {
      const o = since < 0.6 ? this.rawShots.find((o) => o.s.id === x.id && o.s.type === x.type)?.s : undefined
      return { s: x, vx: o ? (x.x - o.x) / since : 0, vz: o ? (x.z - o.z) / since : 0 }
    })
    if (!this.host) s.news.forEach((e) => this.fromHost(e, false))
    s.slots.forEach((n, i) => {
      const old = this.last[i]
      const { item, uses, rolling, flowers, foam, star, guard, ride, hostDriven, tapped } = n
      if (old && n.epoch === old.epoch) {
        // The host has lost them, but we still hear them ourselves; or it has only heard what we know already.
        const direct = n.guessed && this.ms - (this.direct.get(i) ?? -Infinity) < 500
        if (direct || (n.t <= old.t && !(old.guessed && !n.guessed))) return void (this.last[i] = { ...old, item, uses, rolling, flowers, foam, star, guard, ride, hostDriven, tapped })
      }
      this.last[i] = { ...n, turn: old ? turning(old, n) : 0 }
    })
    this.slots = s.slots
    for (const d of this.drivers) {
      const m = s.slots[d.racer]
      if (!m) continue
      if (m.epoch !== d.epoch) {
        // First contact (also after a quick reload), or the host drove for me while I was away:
        // take the wheel where the kart is.
        // But if I was at the wheel all along and only the line was down, I keep what I have driven.
        if (d.epoch < 0) d.taps = m.tapped
        if (d.epoch < 0 || d.away) {
          Object.assign(d.kart, fromNet(this.track, m))
          d.before = null
        }
        d.epoch = m.epoch
        d.away = false
      }
      if (m.star > d.kart.star + 0.5 || (m.star === 0 && this.ms - d.usedAt > 1000)) d.kart.star = m.star
    }
  }

  // ---------- frame ----------

  /** One input per driver, in the order of `drivers`. */
  update(dt: number, ...inputs: Input[]) {
    this.setClock(dt)
    const ms = this.clockNow()
    // Without a frame for so long: a locked phone, another tab. The host has driven for me.
    if (this.ms > 0 && ms - this.ms > AWAY_MS) for (const d of this.drivers) d.away = true
    this.ms = ms
    if (this.race.pausedAt != null) return
    if (ms < 0) this.drivers.forEach((d, i) => (d.gasAt = inputs[i]?.gas ? d.gasAt ?? ms : null))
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

  private setClock(dt: number) {
    if (!this.trips.length) return
    const off = this.trips.reduce((a, b) => (b.rtt < a.rtt ? b : a)).fix - this.fix
    if (this.ms < 0 || Math.abs(off) > 1500) this.fix += off
    else this.fix += Math.max(-dt * 60, Math.min(dt * 60, off))
  }

  private drive(d: Driver, n: number, input: Input, t: number) {
    const { race } = this, { kart } = d, { stats } = vehicle(race.racers[d.racer].vehicle)
    const auto = this.autopilot || d.finishedMs !== null
    const i = auto ? think(this.track, kart, d.mind, t, 'wild', this.rng, this.track.allCrossers(t)) : input
    const lap = kart.lap
    d.before = { ...kart }
    if (!d.off) {
      d.off = true
      const secs = t < 500 ? flyingStart(d.gasAt) : 0
      if (secs) boost(kart, secs), this.onHappening({ kind: 'start' }, n)
    }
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
    if (draft(k, this.shown.filter((o, i) => i !== d.racer && !o.vague))) this.tell({ kind: 'moment', m: 'tow' }, 'tow', d, n, t)
    if (k.sunk > 0) return
    this.shown.forEach((o, i) => {
      if (i === d.racer || o.vague) return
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
      const age = this.ms > 0 ? Math.max(0, (this.ms - n.t) / 1000) : 0
      const at = guess(this.track, n, n.turn, age), y = n.air && age < 0.4 ? n.y : this.track.spotAt(at.s, at.lat).y
      // They drive on, and what they are off by is made up for on the way, without a jump.
      const far = Math.hypot(o.x - at.x, o.z - at.z) > FAR, e = far ? 1 : 1 - Math.exp(-dt * 11), move = far ? 0 : n.v * dt
      const px = o.x + Math.sin(o.dir) * move, pz = o.z + Math.cos(o.dir) * move, d = o.dir + wrapA(at.dir - o.dir) * e
      const dx = at.x - px, dz = at.z - pz, share = far ? 1 : Math.min(e, (GLIDE * dt) / Math.max(0.01, Math.hypot(dx, dz)))
      this.shown[i] = {
        x: px + dx * share,
        y: o.y + (y - o.y) * Math.min(1, e * 1.6),
        z: pz + dz * share,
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
        vague: age > 0.7 || n.guessed,
        guard: n.guard,
        ride: n.ride,
        flowers: n.flowers,
        tow: false,
        s: at.s,
        lap: n.lap + (this.track.gapS(n.s, at.s) > 0 && at.s < n.s ? 1 : 0),
      }
    })
    // What flies is drawn where it is by now, too.
    const on = this.host ? 0 : Math.max(0, Math.min(0.3, (this.ms - this.newest) / 1000))
    this.shots = this.rawShots.map(({ s, vx, vz }) => (on && (vx || vz) ? { ...s, x: s.x + vx * on, z: s.z + vz * on } : s))
  }

  private talk() {
    const now = this.d.now()
    if (!this.host && now - this.lastPing > PING_MS[this.trips.length < 5 ? 0 : 1]) {
      this.lastPing = now
      this.pings.set((this.pingId = (this.pingId + 1) & 255), now)
      this.d.rt.fast(encodePing(PKT.ping, this.pingId, now, this.strain()))
    }
    if (this.host) {
      // Everybody at their own pace: a line that is clogged gets fewer snapshots, which arrive in time instead.
      const due = (to: string) => now >= (this.lines.get(to)?.next ?? 0)
      if (now - this.lastSend >= SEND_MS - 4) {
        this.lastSend = now
        this.d.rt.fast(encodeSnapshot(this.race.n, this.host.snapshot(), this.track.len), (to) => !due(to))
        for (const [to, line] of this.lines) if (due(to)) line.next = now + PACE_MS[line.strain] - 4
      }
    } else if (now - this.lastSend >= SEND_MS - 4) {
      this.lastSend = now
      const near = now - this.lastNear >= NEAR_MS - 4
      if (near) this.lastNear = now
      for (const d of this.drivers) {
        if (d.epoch < 0) continue
        const b = encodeKart(this.race.n, d.racer, toNet(d.kart, this.ms, d.epoch), this.track.len, d.taps)
        this.d.rt.fast(b)
        if (near) this.d.rt.near(b)
      }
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
    // Bots still out get the time they would have needed, but none that a person out there was ahead of.
    const cut = order.findIndex((i) => !race.racers[i].bot && this.race.finished[i] === undefined)
    order.slice(0, cut < 0 ? undefined : cut).forEach((i) => {
      if (this.race.finished[i] !== undefined) return
      this.d.send({ type: 'finish', racer: i, ms: this.ms + ((race.laps * this.track.len - this.track.progress(host.slots[i].kart)) / 25) * 1000 })
    })
    this.d.send({ type: 'end', order, wreaths: host.slots.flatMap((q, i) => (q.flowers >= 10 ? [i] : [])) })
  }

  // ---------- for the screen ----------

  /** Milliseconds until whoever is still out is stopped, or null while nobody is home. */
  get left(): number | null {
    return this.race.endsAt === null ? null : Math.max(0, this.race.endsAt - this.race.startAt - this.ms)
  }

  item(n = 0): { id: ItemId; uses: number } | 'rolling' | null {
    const d = this.drivers[n], m = d && this.slots[d.racer]
    // What I have used is gone, also while the host has yet to hear of it.
    const open = m && this.ms - d.usedAt < 3000 ? ((d.taps & 127) - m.tapped) & 127 : 0
    if (!m || this.ms - d.usedAt < 350 || (open && m.uses <= open)) return null
    return m.rolling ? 'rolling' : m.item >= 0 ? { id: ITEMS[m.item].id, uses: m.uses - open } : null
  }

  useItem(back: boolean, n = 0) {
    const it = this.item(n), d = this.drivers[n]
    if (!it || it === 'rolling' || d.kart.spin > 0 || d.kart.sunk > 0 || d.kart.ride > 0 || d.finishedMs !== null || this.ms < 0) return
    // My own speed must react to my own tap, not to an echo from the host.
    if (it.id === 'foehn') boost(d.kart, 2.4, 1.42)
    if (it.id === 'schnupf') boost(d.kart, 1.0, 1.42)
    if (it.id === 'edelweiss') d.kart.star = 6
    if (it.id === 'radi') {
      const far = (i: number) => (this.race.finished[i] === undefined ? this.track.progress(this.shown[i]) : -Infinity)
      mount(d.kart, rideSecs(Math.max(...this.shown.map((_, i) => far(i))) - far(d.racer)))
    }
    d.usedAt = this.ms
    if (this.host) return this.host.use(d.racer, back)
    d.taps = ((d.taps + 1) & 127) | (back ? 128 : 0)
    this.lastSend = 0 // right away with the next report, and once more by the sure way
    this.d.rt.event({ t: 'use', n: this.race.n, r: d.racer, back, tap: d.taps } satisfies RaceRequest)
  }

  /** Racer indexes from first to last, right now. */
  order(): number[] {
    const f = this.race.finished
    const key = (i: number) => (f[i] !== undefined ? 1e9 - f[i] : this.track.progress(this.shown[i]))
    return this.shown.map((_, i) => i).sort((a, b) => key(b) - key(a))
  }
}

function show(k: Kart): Shown {
  return { x: k.x, y: k.y, z: k.z, dir: k.dir, yaw: k.dir + k.slip, v: k.v, steer: k.steer, drift: k.drift, tier: tierOf(k.charge), boosting: k.boost > 0, spinning: k.spin > 0, air: k.air, star: k.star > 0, foam: false, vague: false, hung: k.sunk > 0, guard: false, ride: k.ride > 0, flowers: 0, tow: k.tow >= 1, s: k.s, lap: k.lap }
}
/** How fast somebody turned between two reports. */
function turning(a: KartNet, b: KartNet): number {
  const dt = (b.t - a.t) / 1000
  return dt > 0.01 && dt < 0.5 && a.epoch === b.epoch ? wrapA(b.dir - a.dir) / dt : 0
}
export type { KartNet }
