// The host's side of a running race: drives the bots, hands out items, moves
// everything that was thrown and decides who got hit. Players drive their own
// kart and report where it is; `receive` takes those reports.
import { newMind, pace, think, type Mind } from './bot'
import { drawItem, ITEMS, itemIndex, vehicle, type ItemId } from './catalog'
import { MAX_SHOTS, type KartNet, type SlotNet, type Snapshot } from './codec'
import { boost, bump, DT, gridKart, KART_R, type Kart, MAX_FLOWERS, spinOut, step, tierOf, wrapA } from './physics'
import { HALF, type Track, VERGE } from './track'
import type { BotLevel, Racer } from './types'

export type HitKind = ItemId | 'cow'
export type RaceEvent =
  | { t: 'hit'; r: number; kind: HitKind; by: number }
  | { t: 'use'; r: number; item: ItemId }
/** Client → host. */
export type RaceRequest = { t: 'use'; n: number; r: number; back: boolean }

/** Wire numbers of things on the road. Append only. */
export const SHOT_TYPES = ['knoedel', 'wurst', 'brezn', 'schmalz', 'blasmusi', 'flower'] as const
export type ShotType = (typeof SHOT_TYPES)[number]
interface Shot {
  id: number
  type: ShotType
  by: number
  x: number
  y: number
  z: number
  vx: number
  vz: number
  s: number
  lat: number
  /** Metres flown out, for the Brezn. */
  out: number
  age: number
  life: number
  returning: boolean
  hit: number[]
  /** A Brezn that was caught before stays gone after this throw. */
  again: boolean
}
interface Slot {
  kart: Kart
  epoch: number
  /** Race time we last heard from the player at the wheel. */
  heard: number
  hostDriven: boolean
  item: number
  uses: number
  rolling: number
  flowers: number
  foam: number
  star: number
  /** Can't be hit again until this race time. */
  safe: number
  /** The Brezn in the slot has been thrown and caught already. */
  caught: boolean
  mind: Mind
  sampleT: number
  net: KartNet | null
}

const TAKEOVER_MS = 2500
const ROLL_S = 1.5
const BOX_BACK_S = 5
const FLOWER_BACK_S = 9

export function toNet(k: Kart, t: number, epoch: number): KartNet {
  return { t, x: k.x, y: k.y, z: k.z, dir: k.dir, slip: k.slip, v: k.v, steer: k.steer, drift: k.drift, boosting: k.boost > 0, spinning: k.spin > 0, air: k.air, tier: tierOf(k.charge), lap: k.lap, s: k.s, epoch }
}
/** Pick up driving from a sample, e.g. after a reload. */
export function fromNet(track: Track, n: KartNet): Kart {
  const at = track.locate(n.x, n.z, n.s)
  return { ...gridKart(track, 0), x: n.x, y: n.y, z: n.z, dir: n.dir, v: n.v, s: at.s, lat: at.lat, lap: n.lap, air: n.air }
}

export class HostRace {
  slots: Slot[]
  private shots: Shot[] = []
  private boxOut: number[]
  private flowerOut: number[]
  private ids = 0
  private rnd: () => number
  ms = -1e9

  constructor(
    readonly track: Track,
    public racers: Racer[],
    private level: BotLevel,
    seed: number,
    private emit: (e: RaceEvent) => void,
    saved?: Snapshot | null,
  ) {
    this.boxOut = track.boxes.map(() => 0)
    this.flowerOut = track.flowers.map(() => 0)
    let x = seed || 1
    this.rnd = () => (x = (x * 16807) % 2147483647) / 2147483647
    this.slots = racers.map((r, i) => {
      const n = saved?.slots[i]
      return {
        kart: n ? fromNet(track, n) : gridKart(track, i),
        epoch: n ? (n.epoch + 1) & 255 : 1,
        heard: 0,
        hostDriven: r.bot || !!n,
        item: n?.item ?? -1,
        uses: n?.uses ?? 0,
        rolling: 0,
        flowers: n?.flowers ?? 0,
        foam: 0,
        star: n?.star ?? 0,
        safe: 0,
        caught: false,
        mind: newMind(this.rnd),
        sampleT: 0,
        net: null,
      }
    })
  }

  /** Someone joined into a bot's seat, or left theirs. */
  setRacers(racers: Racer[]) {
    racers.forEach((r, i) => {
      if (r.bot && !this.slots[i].hostDriven) this.takeOver(i)
    })
    this.racers = racers
  }

  private takeOver(i: number) {
    const q = this.slots[i]
    q.hostDriven = true
    q.epoch = (q.epoch + 1) & 255
    q.net = null
    // A phone that fell asleep in mid-spin shouldn't leave its kart stuck.
    q.kart = { ...q.kart, spin: 0, drift: 0, charge: 0 }
  }

  receive(i: number, n: KartNet) {
    const q = this.slots[i]
    if (!q || this.racers[i].bot || n.epoch !== q.epoch || (q.net && n.t <= q.net.t)) return
    q.hostDriven = false
    q.heard = this.ms
    q.net = n
    q.sampleT = n.t
    Object.assign(q.kart, { x: n.x, y: n.y, z: n.z, dir: n.dir, slip: n.slip, v: n.v, steer: n.steer, drift: n.drift, lap: n.lap, s: n.s, air: n.air, spin: n.spinning ? 0.2 : 0, boost: n.boosting ? 0.1 : 0 })
    q.kart.lat = this.track.locate(n.x, n.z, n.s).lat
  }

  /** Racer indexes from first to last. */
  order(finished: Record<number, number> = {}): number[] {
    const key = (i: number) => (finished[i] !== undefined ? 1e9 - finished[i] : this.track.progress(this.slots[i].kart))
    return this.slots.map((_, i) => i).sort((a, b) => key(b) - key(a))
  }

  step(ms: number, finished: Record<number, number>) {
    this.ms = ms
    const order = this.order(finished), place = new Array<number>(order.length)
    order.forEach((r, p) => (place[r] = p))
    const best = Math.max(...this.slots.map((q, i) => (this.racers[i].bot ? -Infinity : this.track.progress(q.kart))))
    const cows = this.track.allCrossers(ms)
    const lard = this.shots.filter((h) => h.type === 'schmalz').map((h) => ({ s: h.s, lat: h.lat }))

    this.slots.forEach((q, i) => {
      const k = q.kart
      q.star = Math.max(0, q.star - DT)
      q.foam = Math.max(0, q.foam - DT)
      if (!q.hostDriven && ms > 0 && ms - q.heard > TAKEOVER_MS) this.takeOver(i)
      if (q.rolling > 0 && (q.rolling -= DT) <= 0) {
        q.item = itemIndex(drawItem(order.length > 1 ? place[i] / (order.length - 1) : 0.5, this.rnd()))
        q.uses = ITEMS[q.item].id === 'schnupf' ? 3 : 1
        q.mind.useAt = ms + 900 + this.rnd() * 5000
      }
      if (q.hostDriven) {
        if (ms < 0) return
        k.star = q.star
        const bot = this.racers[i].bot
        const input = think(this.track, k, q.mind, ms, bot ? this.level : 'easy', this.rnd, [...cows, ...lard])
        // Bots fluff the start a little, each differently.
        if (ms < 250 + (i % 4) * 140) return
        step(k, input, { track: this.track, stats: vehicle(this.racers[i].vehicle).stats, ms, flowers: q.flowers, pace: pace(bot ? this.level : 'easy', Number.isFinite(best) ? this.track.progress(k) - best : 0) })
        this.slots.forEach((o, j) => j !== i && bump(k, vehicle(this.racers[i].vehicle).stats.weight, { ...o.kart, weight: vehicle(this.racers[j].vehicle).stats.weight }))
        q.sampleT = ms
        if (cows.some((c) => this.track.near(k, c, 1.9)) && this.hit(i, 'cow', -1)) k.v *= 0.3
        if (q.item >= 0 && ms > q.mind.useAt && finished[i] === undefined) this.botUse(i, place[i])
      } else {
        // Between reports, assume they keep going.
        k.x += Math.sin(k.dir) * k.v * DT
        k.z += Math.cos(k.dir) * k.v * DT
        const at = this.track.locate(k.x, k.z, k.s)
        if (at.s < k.s - this.track.len / 2) k.lap++
        k.s = at.s
        k.lat = at.lat
      }
      this.collect(i)
    })
    // Edelweiß: whoever is touched, spins.
    this.slots.forEach((q, i) => q.star > 0 && this.slots.forEach((o, j) => i !== j && dist(q.kart, o.kart) < KART_R * 2 + 0.4 && this.hit(j, 'edelweiss', i)))
    this.boxOut.forEach((t, i) => t > 0 && (this.boxOut[i] = t - DT))
    this.flowerOut.forEach((t, i) => t > 0 && (this.flowerOut[i] = t - DT))
    this.fly(order)
  }

  private collect(i: number) {
    const q = this.slots[i], k = q.kart
    if (k.y > this.track.spotAt(k.s).y + 1.6) return
    if (q.item < 0 && q.rolling <= 0)
      this.track.boxes.forEach((b, n) => {
        if (this.boxOut[n] <= 0 && q.rolling <= 0 && this.track.near(k, b, 1.9)) (this.boxOut[n] = BOX_BACK_S), (q.rolling = ROLL_S)
      })
    this.track.flowers.forEach((f, n) => {
      if (this.flowerOut[n] <= 0 && this.track.near(k, f, 1.7)) (this.flowerOut[n] = FLOWER_BACK_S), (q.flowers = Math.min(MAX_FLOWERS, q.flowers + 1))
    })
  }

  hit(i: number, kind: HitKind, by: number): boolean {
    const q = this.slots[i]
    if (q.star > 0 || this.ms < q.safe) return false
    q.safe = this.ms + 2600
    const lost = Math.min(3, q.flowers)
    q.flowers -= lost
    for (let n = 0; n < lost; n++) this.spawn('flower', i, q.kart.s - 3 - n * 2.5, q.kart.lat + (this.rnd() - 0.5) * 7, { life: 14 })
    if (q.hostDriven) spinOut(q.kart)
    this.emit({ t: 'hit', r: i, kind, by })
    return true
  }

  private spawn(type: ShotType, by: number, s: number, lat: number, more: Partial<Shot> = {}): Shot {
    lat = Math.max(-HALF, Math.min(HALF, lat))
    const p = this.track.spotAt(s, lat)
    const h: Shot = { id: (this.ids = (this.ids + 1) & 255), type, by, x: p.x, y: p.y, z: p.z, vx: 0, vz: 0, s: this.track.wrapS(s), lat, out: 0, age: 0, life: 10, returning: false, hit: [], again: false, ...more }
    this.shots.push(h)
    if (this.shots.length > MAX_SHOTS) this.shots.splice(this.shots.findIndex((x) => x.type === 'flower' || x.type === 'schmalz'), 1)
    return h
  }

  private botUse(i: number, place: number) {
    const id = ITEMS[this.slots[i].item].id
    const k = this.slots[i].kart
    const others = this.slots.filter((_, j) => j !== i).map((o) => this.track.gapS(k.s, o.kart.s))
    if (id === 'glocke' && !others.some((g) => Math.abs(g) < 10)) return
    if ((id === 'foehn' || id === 'schnupf') && Math.abs(this.track.spotAt(k.s + 15).k) > 0.03) return
    if ((id === 'wurst' || id === 'mass') && place === 0) return void (this.slots[i].item = -1)
    this.use(i, id === 'knoedel' && !others.some((g) => g > 2 && g < 40))
    this.slots[i].mind.useAt = this.ms + 700 + this.rnd() * 1500
  }

  use(i: number, back: boolean) {
    const q = this.slots[i]
    if (!q || q.item < 0 || q.kart.spin > 0.3) return
    const id = ITEMS[q.item].id, k = q.kart
    if (--q.uses <= 0) q.item = -1
    this.emit({ t: 'use', r: i, item: id })
    const face = back ? k.dir + Math.PI : k.dir
    const order = this.order()
    switch (id) {
      case 'knoedel': {
        const v = back ? 18 : 24 + k.v * 0.75
        const h = this.spawn('knoedel', i, k.s, k.lat, { life: 7, vx: Math.sin(face) * v, vz: Math.cos(face) * v })
        h.x = k.x + Math.sin(face) * 2.4
        h.z = k.z + Math.cos(face) * 2.4
        break
      }
      case 'wurst':
      case 'brezn':
        this.spawn(id, i, k.s + 2.5, k.lat, { life: id === 'wurst' ? 9 : 5, again: id === 'brezn' && q.caught })
        q.caught = false
        break
      case 'blasmusi':
        this.spawn('blasmusi', i, k.s + 3, k.lat, { life: 40 })
        break
      case 'schmalz':
        this.spawn('schmalz', i, k.s - 3.2, k.lat, { life: 45 })
        break
      case 'glocke':
        this.slots.forEach((o, j) => j !== i && dist(o.kart, k) < 14 && this.hit(j, 'glocke', i))
        break
      case 'edelweiss':
        q.star = 6
        break
      case 'mass': {
        const me = order.indexOf(i)
        order.slice(0, me).forEach((j) => this.slots[j].star <= 0 && (this.slots[j].foam = 5.5))
        break
      }
      case 'foehn':
      case 'schnupf':
        // Players boost on their own device the moment they tap.
        if (q.hostDriven) boost(k, id === 'foehn' ? 2.4 : 1.0, 1.42)
        break
    }
  }

  private fly(order: number[]) {
    for (const h of this.shots) {
      h.age += DT
      h.life -= DT
      if (h.type === 'knoedel') {
        h.x += h.vx * DT
        h.z += h.vz * DT
        let at = this.track.locate(h.x, h.z, h.s)
        const edge = HALF + VERGE - 0.7
        if (Math.abs(at.lat) > edge) {
          const side = Math.sign(at.lat), p = this.track.spotAt(at.s, side * edge), out = (-h.vx * p.tz + h.vz * p.tx) * side
          if (out > 0) (h.vx += 2 * out * side * p.tz), (h.vz -= 2 * out * side * p.tx)
          h.x = p.x
          h.z = p.z
          at = { s: at.s, lat: side * edge }
        }
        h.s = at.s
        h.lat = at.lat
      } else if (h.type === 'wurst' || h.type === 'blasmusi') {
        const chain = order.filter((r) => r !== h.by)
        const target = h.type === 'blasmusi' ? order[0] : (chain.filter((r) => this.track.gapS(h.s, this.slots[r].kart.s) > -1.5).sort((a, b) => this.track.gapS(h.s, this.slots[a].kart.s) - this.track.gapS(h.s, this.slots[b].kart.s))[0] ?? -1)
        const v = h.type === 'blasmusi' ? 52 : 42
        const gap = target >= 0 ? this.track.gapS(h.s, this.slots[target].kart.s) : 99
        // The band slows down behind the leader so they can enjoy it for a moment.
        h.s = this.track.wrapS(h.s + (h.type === 'blasmusi' && gap > 0 && gap < 24 ? 32 : v) * DT)
        const want = target >= 0 && gap < 45 ? this.slots[target].kart.lat : 0
        h.lat += Math.max(-9 * DT, Math.min(9 * DT, want - h.lat))
      } else if (h.type === 'brezn') {
        const o = this.slots[h.by].kart
        if (!h.returning) {
          h.out += 46 * DT
          h.s = this.track.wrapS(h.s + 46 * DT)
          h.lat = Math.max(-HALF, Math.min(HALF, h.lat + Math.cos(h.age * 5) * 6 * DT))
          if (h.out > 42) (h.returning = true), (h.hit = [])
        } else {
          h.s = this.track.wrapS(h.s - 8 * DT)
          h.lat += Math.max(-12 * DT, Math.min(12 * DT, o.lat - h.lat))
          if (this.track.gapS(o.s, h.s) < 2.5) {
            h.life = 0
            const q = this.slots[h.by]
            if (!h.again && Math.abs(o.lat - h.lat) < 3.5 && q.item < 0 && q.rolling <= 0) (q.item = itemIndex('brezn')), (q.uses = 1), (q.caught = true)
          }
        }
      }
      if (h.type !== 'knoedel') {
        const p = this.track.spotAt(h.s, h.lat)
        h.x = p.x
        h.z = p.z
      }
      h.y = this.track.spotAt(h.s, h.lat).y
      this.slots.forEach((q, i) => {
        if (h.life <= 0 || (i === h.by && h.age < 0.6) || h.hit.includes(i) || q.kart.y > h.y + 1.7) return
        const reach = h.type === 'blasmusi' ? 2.6 : h.type === 'schmalz' ? 1.7 : h.type === 'flower' ? 1.7 : 1.9
        if (Math.hypot(q.kart.x - h.x, q.kart.z - h.z) > reach) return
        if (h.type === 'flower') {
          if (h.age < 0.7) return
          q.flowers = Math.min(MAX_FLOWERS, q.flowers + 1)
          h.life = 0
        } else if (h.type === 'brezn') {
          if (i === h.by) return
          this.hit(i, 'brezn', h.by)
          h.hit.push(i)
        } else {
          if (h.type === 'blasmusi' && i !== order[0]) return
          this.hit(i, h.type, h.by)
          h.life = 0
        }
      })
    }
    this.shots = this.shots.filter((h) => h.life > 0)
  }

  snapshot(): Snapshot {
    return {
      t: this.ms,
      boxes: this.boxOut.map((t) => t > 0),
      flowers: this.flowerOut.map((t) => t > 0),
      slots: this.slots.map((q): SlotNet => ({
        // Pass a player's own report on untouched: it carries the time it was true.
        ...(q.net && !q.hostDriven ? q.net : toNet(q.kart, this.ms, q.epoch)),
        epoch: q.epoch,
        item: q.item,
        uses: q.uses,
        rolling: q.rolling > 0,
        hostDriven: q.hostDriven,
        flowers: q.flowers,
        foam: q.foam,
        star: q.star,
      })),
      shots: this.shots.map((h) => ({ id: h.id, type: SHOT_TYPES.indexOf(h.type), x: h.x, y: h.y, z: h.z, yaw: h.type === 'knoedel' ? Math.atan2(h.vx, h.vz) : wrapA(Math.atan2(this.track.spotAt(h.s).tx, this.track.spotAt(h.s).tz)) })),
    }
  }
}

const dist = (a: Kart, b: Kart) => Math.hypot(a.x - b.x, a.z - b.z)
