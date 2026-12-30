// The host's side of a running race: drives the bots, hands out items, moves
// everything that was thrown and decides who got hit. Players drive their own
// kart and report where it is; `receive` takes those reports.
import { launch, newMind, pace, think, type Mind } from './bot'
import { drawItem, ITEMS, itemIndex, usesOf, vehicle, type ItemId } from './catalog'
import { type KartNet, MAX_NEWS, MAX_SHOTS, type News, type SlotNet, type Snapshot } from './codec'
import { guess } from './guess'
import { boost, bump, draft, DT, gridKart, KART_R, type Kart, MAX_FLOWERS, mount, rideSecs, spinOut, step, tierOf, wrapA } from './physics'
import { HALF, type Track } from './track'
import type { BotLevel, Racer } from './types'

export type HitKind = ItemId | 'cow'
export type RaceEvent =
  | { t: 'hit'; r: number; kind: HitKind; by: number }
  | { t: 'use'; r: number; item: ItemId }
  /** The dachshund of `r` bit it off. */
  | { t: 'guard'; r: number; by: number }
  /** `by` hooked `r`, or nobody (-1). */
  | { t: 'pull'; r: number; by: number }
  /** `by` whipped the item out of the hands of `r`, or found nobody with one (-1). */
  | { t: 'snatch'; r: number; by: number; item: ItemId }
/** Client → host. */
export type RaceRequest = { t: 'use'; n: number; r: number; back: boolean; tap: number }

/** Wire numbers of things on the road. Append only. */
export const SHOT_TYPES = ['knoedel', 'wurst', 'brezn', 'haut', 'blasmusi', 'flower', 'filzl', 'hendl', 'senf', 'haferl'] as const
/** Metres around the middle of a mustard puddle. */
export const PUDDLE = 3.4
/** What nobody is near enough to for a bot to throw it forward goes backwards, if somebody is there. */
const BACKWARDS: ReadonlySet<ItemId> = new Set<ItemId>(['knoedel', 'wurst', 'brezn', 'mass', 'filzl', 'hendl'])
/** Seconds a dachshund stays. */
const GUARD_S = 25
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
  /** 1 = thrown ahead, -1 = thrown back. */
  way: 1 | -1
  /** Metres flown out, for the Brezn; still to fly, for a skin or a pot of mustard thrown ahead. */
  out: number
  age: number
  life: number
  returning: boolean
  hit: number[]
  /** A Brezn that was caught before stays gone after this throw. */
  again: boolean
  /** Seconds since it went over an edge. */
  fell: number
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
  /** Seconds left on the Radi. */
  ride: number
  /** Seconds the dachshund stays. */
  guard: number
  /** Can't be hit again until this race time. */
  safe: number
  /** The Brezn in the slot has been thrown and caught already. */
  caught: boolean
  mind: Mind
  sampleT: number
  net: KartNet | null
  /** How fast they were turning between their last two reports. */
  turn: number
  /** Nothing heard for a moment: a bot holds the wheel until they are heard again. */
  covered: boolean
  /** Last tap on the item button that was dealt with, -1 before the first report. */
  tapped: number
  /** Has left the grid. */
  away: boolean
}

/** How far a skin flies, metres. */
const THROW = 26
/** How far Fingerhakln reaches, metres. */
const HAKL = 55
/** What it does to the one who pulls, and to the one on the hook. */
export const pulled = (k: Kart, caught: boolean) => boost(k, caught ? 1.7 : 0.7, 1.45)
export function held(k: Kart) {
  k.v *= 0.5
  k.boost = 0
}

/** After this silence somebody else steers, so that nobody sees them drive into the fields. They get the
 * wheel back with the next thing we hear. */
const COVER_MS = 350
/** After this silence the kart is the host's until its player picks it up again; see `epoch`. */
const TAKEOVER_MS = 2500
/** How long news is repeated. */
const NEWS_MS = 1200
const ROLL_S = 1.5
/** Soon enough for the last of twelve to find some, too. */
const BOX_BACK_S = 3.5
const FLOWER_BACK_S = 9

export function toNet(k: Kart, t: number, epoch: number): KartNet {
  return { t, x: k.x, y: k.y, z: k.z, dir: k.dir, slip: k.slip, v: k.v, steer: k.steer, drift: k.drift, boosting: k.boost > 0, spinning: k.spin > 0, air: k.air, hung: k.sunk > 0, tier: tierOf(k.charge), lap: k.lap, s: k.s, epoch }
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
    private emit: (e: News) => void,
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
        ride: 0,
        guard: n?.guard ? GUARD_S : 0,
        safe: 0,
        caught: false,
        mind: newMind(this.rnd),
        sampleT: 0,
        net: null,
        turn: 0,
        covered: false,
        tapped: -1,
        away: !!n,
      }
    })
    // Anywhere, so that a host who reloads doesn't use the numbers of a moment ago again.
    this.newsId = (seed * 31 + Math.max(0, Math.round((saved?.t ?? 0) / 7))) & 0xffff
  }

  private finished: Record<number, number> = {}
  /** On the same side: they can't harm each other. */
  private mates(a: number, b: number) {
    const t = this.racers[a]?.team
    return a !== b && t !== undefined && t === this.racers[b]?.team
  }
  /** Whom `by` can go for: not their own side, and nobody who is home already. */
  private prey = (r: number, by: number) => this.finished[r] === undefined && !this.mates(r, by)

  private news: News[] = []
  private newsId: number
  private tell(e: RaceEvent) {
    const x = { ...e, id: (this.newsId = (this.newsId + 1) & 0xffff), t0: this.ms }
    this.news.push(x)
    this.emit(x)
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
    q.covered = false
    // A phone that fell asleep in mid-spin shouldn't leave its kart stuck.
    q.kart = { ...q.kart, sunk: 0, spin: 0, drift: 0, charge: 0 }
  }

  receive(i: number, n: KartNet, tap?: number) {
    const q = this.slots[i]
    if (!q || this.racers[i].bot || n.epoch !== q.epoch || (q.net && n.t <= q.net.t)) return
    const dt = q.net && !q.covered ? (n.t - q.net.t) / 1000 : 0
    q.turn = dt > 0.01 && dt < 0.5 ? wrapA(n.dir - q.net!.dir) / dt : 0
    q.hostDriven = q.covered = false
    q.heard = this.ms
    q.net = n
    q.sampleT = n.t
    this.sink(q, n.hung)
    Object.assign(q.kart, { y: n.y, slip: n.slip, v: n.v, steer: n.steer, drift: n.drift, lap: n.lap, s: n.s, air: n.air, spin: n.spinning ? 0.2 : 0, boost: n.boosting ? 0.1 : 0 })
    this.place(q)
    if (tap !== undefined) this.tap(i, tap)
  }
  /** Their report is a little old by the time it gets here: put them where they are now. */
  private place(q: Slot) {
    const k = q.kart, at = guess(this.track, q.net!, q.turn, (this.ms - q.net!.t) / 1000)
    k.lap = q.net!.lap + (at.s < q.net!.s - this.track.len / 2 ? 1 : 0)
    Object.assign(k, at)
  }
  /** The item button was pressed for the `n`th time. Told twice, by two ways; the first one counts. */
  tap(i: number, n: number, back = (n & 128) > 0) {
    const q = this.slots[i], more = ((n & 127) - (q.tapped & 127)) & 127
    if (q.tapped >= 0 && more > 100) return // an old one, overtaken on the way
    if (q.tapped >= 0 && more > 0) this.use(i, back)
    q.tapped = n & 127
  }

  /** Whoever goes over the edge loses two flowers. */
  private sink(q: Slot, hung: boolean) {
    if (hung && q.kart.sunk <= 0) q.flowers = Math.max(0, q.flowers - 2)
    q.kart.sunk = hung ? 0.2 : 0
  }

  /** Racer indexes from first to last. */
  order(finished: Record<number, number> = {}): number[] {
    const key = (i: number) => (finished[i] !== undefined ? 1e9 - finished[i] : this.track.progress(this.slots[i].kart))
    return this.slots.map((_, i) => i).sort((a, b) => key(b) - key(a))
  }

  step(ms: number, finished: Record<number, number>) {
    this.ms = ms
    this.finished = finished
    const order = this.order(finished), place = new Array<number>(order.length)
    order.forEach((r, p) => (place[r] = p))
    const best = Math.max(...this.slots.map((q, i) => (this.racers[i].bot ? -Infinity : this.track.progress(q.kart))))
    const cows = this.track.allCrossers(ms)
    const mess = this.shots.filter((h) => h.type === 'haut' || h.type === 'senf' || h.type === 'hendl').map((h) => ({ s: h.s, lat: h.lat, w: h.type === 'senf' ? PUDDLE + 1 : 2.6 }))

    this.slots.forEach((q, i) => {
      const k = q.kart
      q.star = Math.max(0, q.star - DT)
      q.guard = Math.max(0, q.guard - DT)
      if (!q.hostDriven) q.ride = Math.max(0, q.ride - DT)
      q.foam = Math.max(0, q.foam - DT)
      if (!q.hostDriven && ms > 0 && ms - q.heard > TAKEOVER_MS) this.takeOver(i)
      if (q.rolling > 0 && (q.rolling -= DT) <= 0) {
        q.item = itemIndex(drawItem(order.length > 1 ? place[i] / (order.length - 1) : 0.5, this.rnd(), this.behind(i)))
        q.uses = usesOf(ITEMS[q.item].id)
        q.mind.useAt = ms + 900 + this.rnd() * 5000
      }
      if (!q.hostDriven && !q.covered && q.net && ms > 0 && ms - q.heard > COVER_MS) q.covered = true
      if (q.covered && !q.hostDriven) {
        k.star = q.star
        k.ride = q.ride
        step(k, think(this.track, k, q.mind, ms, 'easy', this.rnd, [...cows, ...mess]), { track: this.track, stats: vehicle(this.racers[i].vehicle).stats, ms, flowers: q.flowers })
        q.sampleT = ms
      } else if (q.hostDriven) {
        if (ms < 0) return
        k.star = q.star
        k.ride = q.ride
        const bot = this.racers[i].bot
        const input = think(this.track, k, q.mind, ms, bot ? this.level : 'easy', this.rnd, [...cows, ...mess])
        // Bots fluff the start a little, each differently.
        if (ms < 250 + (i % 4) * 140) return
        if (!q.away) {
          q.away = true
          const secs = bot && ms < 2000 ? launch(this.level, this.rnd) : 0
          if (secs) boost(k, secs)
        }
        draft(k, this.slots.filter((o) => o !== q).map((o) => o.kart))
        const dry = k.sunk <= 0
        step(k, input, { track: this.track, stats: vehicle(this.racers[i].vehicle).stats, ms, flowers: q.flowers, sticky: this.sticky(k), pace: pace(bot ? this.level : 'easy', Number.isFinite(best) ? this.track.progress(k) - best : 0) })
        q.ride = k.ride
        if (dry && k.sunk > 0) q.flowers = Math.max(0, q.flowers - 2)
        this.slots.forEach((o, j) => j !== i && bump(k, vehicle(this.racers[i].vehicle).stats.weight, { ...o.kart, weight: vehicle(this.racers[j].vehicle).stats.weight }))
        q.sampleT = ms
        if (k.safe <= 0 && cows.some((c) => this.track.near(k, c, 1.9)) && this.hit(i, 'cow', -1)) k.v *= 0.3
        if (q.item >= 0 && ms > q.mind.useAt && finished[i] === undefined) this.botUse(i, order.slice(0, place[i]))
      } else {
        if (q.net && ms > 0) this.place(q)
      }
      this.collect(i)
    })
    // Edelweiß and Radi: whoever is touched, spins.
    this.slots.forEach((q, i) => q.star > 0 && this.slots.forEach((o, j) => i !== j && dist(q.kart, o.kart) < KART_R * 2 + 0.4 && this.hit(j, q.ride > 0 ? 'radi' : 'edelweiss', i)))
    this.boxOut.forEach((t, i) => t > 0 && (this.boxOut[i] = t - DT))
    this.flowerOut.forEach((t, i) => t > 0 && (this.flowerOut[i] = t - DT))
    this.fly(order)
  }

  /** Metres to the best of those still racing. */
  private behind(i: number) {
    const far = (j: number) => this.track.progress(this.slots[j].kart)
    return Math.max(0, ...this.slots.map((_, j) => (this.finished[j] === undefined ? far(j) - far(i) : 0)))
  }

  private sticky(k: Kart) {
    return this.shots.some((h) => h.type === 'senf' && Math.hypot(h.x - k.x, h.z - k.z) < PUDDLE && Math.abs(h.y - k.y) < 3)
  }

  private collect(i: number) {
    const q = this.slots[i], k = q.kart
    if (k.sunk > 0 || k.y > this.track.spotAt(k.s, k.lat).y + 1.6) return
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
    if (this.mates(i, by) || q.star > 0 || q.kart.sunk > 0 || this.ms < q.safe) return false
    if (q.guard > 0) {
      q.guard = 0
      q.safe = this.ms + 900
      this.tell({ t: 'guard', r: i, by })
      return false
    }
    q.safe = this.ms + 2600
    const lost = Math.min(3, q.flowers)
    q.flowers -= lost
    for (let n = 0; n < lost; n++) this.spawn('flower', i, q.kart.s - 3 - n * 2.5, q.kart.lat + (this.rnd() - 0.5) * 7, { life: 14 })
    if (q.hostDriven) spinOut(q.kart)
    this.tell({ t: 'hit', r: i, kind, by })
    return true
  }

  /** The nearest place on the paving, on whichever road of a fork this is. */
  private onRoad(s: number, lat: number, room = 0) {
    const { branch: b } = this.track.laneAt(s, lat)
    if (b) return b.fork.side * Math.max(b.mid - b.fork.w + room, Math.min(b.mid + b.fork.w - room, lat * b.fork.side))
    // Where the side road has not parted yet, it is all one road.
    const reach = (side: number) => {
      const wider = this.track.branchAt(s, side)
      return (wider && !wider.island ? wider.mid + wider.fork.w : HALF) - room
    }
    return Math.max(-reach(-1), Math.min(reach(1), lat))
  }

  private spawn(type: ShotType, by: number, s: number, lat: number, more: Partial<Shot> = {}): Shot {
    lat = this.onRoad(s, lat)
    const p = this.track.spotAt(s, lat)
    const h: Shot = { id: (this.ids = (this.ids + 1) & 255), type, by, x: p.x, y: p.y, z: p.z, vx: 0, vz: 0, s: this.track.wrapS(s), lat, way: 1, out: 0, age: 0, life: 10, returning: false, hit: [], again: false, fell: 0, ...more }
    this.shots.push(h)
    if (this.shots.length > MAX_SHOTS) this.shots.splice(this.shots.findIndex((x) => x.type === 'flower' || x.type === 'haut'), 1)
    return h
  }

  private botUse(i: number, ahead: number[]) {
    const id = ITEMS[this.slots[i].item].id
    const k = this.slots[i].kart
    const others = this.slots.filter((_, j) => j !== i && this.prey(j, i)).map((o) => this.track.gapS(k.s, o.kart.s))
    if (id === 'glocke' && !others.some((g) => Math.abs(g) < 10)) return
    if ((id === 'foehn' || id === 'schnupf') && Math.abs(this.track.spotAt(k.s + 15).k) > 0.03) return
    if (id === 'hakl' && !others.some((g) => g > 4 && g < HAKL)) return
    // The Weißwurscht finds anybody ahead, the rest needs somebody close.
    const front = id === 'wurst' || id === 'mass' ? ahead.some((j) => this.prey(j, i)) : others.some((g) => g > 2 && g < 40)
    const back = !front && BACKWARDS.has(id) && (id === 'knoedel' || others.some((g) => g < -2 && g > -60))
    if ((id === 'wurst' || id === 'mass') && !front && !back) return void (this.slots[i].item = -1)
    this.use(i, back)
    this.slots[i].mind.useAt = this.ms + 700 + this.rnd() * 1500
  }

  use(i: number, back: boolean) {
    const q = this.slots[i]
    if (!q || q.item < 0 || q.kart.spin > 0.3 || q.kart.sunk > 0 || q.ride > 0) return
    const id = ITEMS[q.item].id, k = q.kart
    if (id === 'goassl') return this.snatch(i, back)
    if (--q.uses <= 0) q.item = -1
    this.tell({ t: 'use', r: i, item: id })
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
        this.spawn(id, i, k.s + (back ? -2.5 : 2.5), k.lat, { way: back ? -1 : 1, life: id === 'wurst' ? 9 : 7, again: id === 'brezn' && q.caught })
        q.caught = false
        break
      case 'filzl': {
        const v = back ? 26 : 32 + k.v * 0.8
        this.spawn('filzl', i, k.s, k.lat, { life: 2.4, vx: Math.sin(face) * v, vz: Math.cos(face) * v, x: k.x + Math.sin(face) * 2.2, z: k.z + Math.cos(face) * 2.2 })
        break
      }
      case 'hendl':
        for (const n of [-1, 0, 1]) this.spawn('hendl', i, back ? k.s - 5 : k.s + 7 + Math.abs(n) * 2, k.lat + n * 3, { life: 20 + n, out: n })
        break
      case 'senf':
        // Ahead the whole pot flies, and breaks where it lands.
        if (back) this.spawn('haferl', i, k.s + 3, k.lat, { life: 5, out: THROW })
        else this.spawn('senf', i, k.s - 5.5, k.lat, { life: 32 })
        break
      case 'dackel':
        q.guard = GUARD_S
        break
      case 'hakl':
        this.pull(i, order)
        break
      case 'blasmusi':
        this.spawn('blasmusi', i, k.s + 3, k.lat, { life: 40 })
        break
      case 'haut':
        // Behind you, or in an arc over whoever is right ahead.
        this.spawn('haut', i, back ? k.s + 3 : k.s - 3.2, k.lat, { life: 45, out: back ? THROW : 0 })
        break
      case 'radi':
        q.ride = rideSecs(this.behind(i))
        q.star = Math.max(q.star, q.ride + 0.8)
        if (q.hostDriven) mount(k, q.ride)
        break
      case 'glocke':
        this.slots.forEach((o, j) => j !== i && dist(o.kart, k) < 14 && this.hit(j, 'glocke', i))
        break
      case 'edelweiss':
        q.star = 6
        break
      case 'mass': {
        const me = order.indexOf(i)
        ;(back ? order.slice(me + 1) : order.slice(0, me)).forEach((j) => this.slots[j].star <= 0 && !this.mates(j, i) && (this.slots[j].foam = 5.5))
        break
      }
      case 'foehn':
      case 'schnupf':
        // Players boost on their own device the moment they tap.
        if (q.hostDriven) boost(k, id === 'foehn' ? 2.4 : 1.0, 1.42)
        break
    }
  }

  /** Fingerhakln: the one ahead goes back, you go forward. */
  private pull(i: number, order: number[]) {
    const { kart: k } = this.slots[i], gap = (j: number) => this.track.gapS(k.s, this.slots[j].kart.s)
    let r = order.slice(0, order.indexOf(i)).reverse().find((j) => this.prey(j, i) && gap(j) > 0 && gap(j) < HAKL && this.slots[j].kart.sunk <= 0 && this.slots[j].star <= 0) ?? -1
    const o = this.slots[r]
    if (o?.guard > 0) (o.guard = 0), this.tell({ t: 'guard', r, by: i }), (r = -1)
    if (this.slots[i].hostDriven) pulled(k, r >= 0)
    if (r >= 0 && o.hostDriven) held(o.kart)
    this.tell({ t: 'pull', r, by: i })
  }

  /** The whip looks ahead first, then behind, or the other way round. */
  private snatch(i: number, back: boolean) {
    const q = this.slots[i], order = this.order(), me = order.indexOf(i)
    const front = order.slice(0, me).reverse(), rear = order.slice(me + 1)
    const r = (back ? [...rear, ...front] : [...front, ...rear]).find((j) => !this.mates(j, i) && this.slots[j].item >= 0 && ITEMS[this.slots[j].item].id !== 'goassl') ?? -1
    this.tell({ t: 'snatch', r, by: i, item: r < 0 ? 'goassl' : ITEMS[this.slots[r].item].id })
    if (r < 0) return
    const o = this.slots[r]
    Object.assign(q, { item: o.item, uses: o.uses, caught: o.caught })
    o.item = -1
    q.mind.useAt = this.ms + 800 + this.rnd() * 2500
  }

  private fly(order: number[]) {
    /** The band plays for whoever leads those still racing, on the other side if there are sides. */
    const leader = (h: Shot) => order.find((r) => this.prey(r, h.by)) ?? -1
    for (const h of this.shots) {
      h.age += DT
      h.life -= DT
      if (h.fell > 0) {
        if ((h.fell += DT) > 0.8) h.life = 0
        h.x += h.vx * DT
        h.z += h.vz * DT
        h.y = this.track.spotAt(h.s, h.lat).y - 13 * h.fell ** 2
        continue
      }
      if (h.type === 'knoedel' || h.type === 'filzl') {
        h.x += h.vx * DT
        h.z += h.vz * DT
        let at = this.track.locate(h.x, h.z, h.s)
        const lane = this.track.laneAt(at.s, at.lat), side = at.lat > (lane.lo + lane.hi) / 2 ? 1 : -1, end = side > 0 ? lane.hi : lane.lo
        if ((at.lat - end) * side > 0 && (side > 0 ? lane.right : lane.left)) h.fell = DT
        else if ((at.lat - end) * side > -0.7 && h.type === 'filzl') h.life = 0
        else if ((at.lat - end) * side > -0.7) {
          const edge = end - side * 0.7, p = this.track.spotAt(at.s, edge), a = this.track.along(at.s, edge), tx = Math.sin(a), tz = Math.cos(a), out = (-h.vx * tz + h.vz * tx) * side
          if (out > 0) (h.vx += 2 * out * side * tz), (h.vz -= 2 * out * side * tx)
          h.x = p.x
          h.z = p.z
          at = { s: at.s, lat: edge }
        }
        h.s = at.s
        h.lat = at.lat
      } else if ((h.type === 'haut' || h.type === 'haferl') && h.out > 0) {
        h.s = this.track.wrapS(h.s + 42 * DT)
        h.out -= 42 * DT
        h.lat = this.onRoad(h.s, h.lat)
      } else if (h.type === 'hendl') {
        // Runs ahead in fits and starts, all over the road.
        h.s = this.track.wrapS(h.s + (5 + 5 * Math.sin(h.age * 1.7 + h.out)) * DT)
        h.lat = this.onRoad(h.s, h.lat + Math.sin(h.age * 1.3 + h.out * 2.1) * 5 * DT, 1)
      } else if (h.type === 'wurst' || h.type === 'blasmusi') {
        const chain = order.filter((r) => r !== h.by && this.prey(r, h.by))
        const target = h.type === 'blasmusi' ? leader(h) : (chain.map((r) => ({ r, d: this.track.gapS(h.s, this.slots[r].kart.s) * h.way })).filter((x) => x.d > -1.5).sort((a, b) => a.d - b.d)[0]?.r ?? -1)
        // Those behind come towards it by themselves.
        const v = h.type === 'blasmusi' ? 52 : h.way > 0 ? 42 : -18
        const gap = target >= 0 ? this.track.gapS(h.s, this.slots[target].kart.s) * h.way : 99
        // The band slows down behind the leader so they can enjoy it for a moment.
        h.s = this.track.wrapS(h.s + (h.type === 'blasmusi' && gap > 0 && gap < 24 ? 32 : v) * DT)
        const b = this.track.laneAt(h.s, h.lat).branch, want = target >= 0 && gap < 45 ? this.slots[target].kart.lat : b ? b.mid * b.fork.side : 0
        h.lat = this.onRoad(h.s, h.lat + Math.max(-9 * DT, Math.min(9 * DT, want - h.lat)))
      } else if (h.type === 'brezn') {
        const o = this.slots[h.by].kart
        if (!h.returning) {
          const v = h.way > 0 ? 46 : 16
          h.out += v * DT
          h.s = this.track.wrapS(h.s + v * h.way * DT)
          h.lat = this.onRoad(h.s, h.lat + Math.cos(h.age * 5) * 6 * DT)
          if (h.out > (h.way > 0 ? 42 : 20)) (h.returning = true), (h.hit = [])
        } else {
          // From behind it has to catch up with whoever threw it.
          h.s = this.track.wrapS(h.s + (h.way > 0 ? -8 : Math.max(40, o.v + 24)) * DT)
          h.lat += Math.max(-12 * DT, Math.min(12 * DT, o.lat - h.lat))
          if (this.track.gapS(o.s, h.s) * h.way < 2.5) {
            h.life = 0
            const q = this.slots[h.by]
            if (!h.again && Math.abs(o.lat - h.lat) < 3.5 && q.item < 0 && q.rolling <= 0) (q.item = itemIndex('brezn')), (q.uses = 1), (q.caught = true)
          }
        }
      }
      if (h.type !== 'knoedel' && h.type !== 'filzl') {
        const p = this.track.spotAt(h.s, h.lat)
        h.x = p.x
        h.z = p.z
      }
      h.y = this.track.spotAt(h.s, h.lat).y
      if (h.type === 'haferl' && h.out <= 0) {
        h.life = 0
        this.spawn('senf', h.by, h.s, h.lat, { life: 32 })
        continue
      }
      if ((h.type === 'haut' || h.type === 'haferl') && h.out > 0) {
        h.y += Math.sin((h.out / THROW) * Math.PI) * 3.4 + 0.4
        continue
      }
      this.slots.forEach((q, i) => {
        if (h.life <= 0 || h.type === 'senf' || q.kart.sunk > 0 || (i === h.by && h.age < 0.6) || h.hit.includes(i) || q.kart.y > h.y + 1.7 || q.kart.y < h.y - 3) return
        const reach = h.type === 'blasmusi' ? 2.6 : h.type === 'haut' ? 1.7 : h.type === 'flower' ? 1.7 : 1.9
        if (Math.hypot(q.kart.x - h.x, q.kart.z - h.z) > reach) return
        if (h.type === 'flower') {
          if (h.age < 0.7) return
          q.flowers = Math.min(MAX_FLOWERS, q.flowers + 1)
          h.life = 0
        } else if (this.mates(i, h.by)) return
        else if (h.type === 'brezn') {
          if (i === h.by) return
          this.hit(i, 'brezn', h.by)
          h.hit.push(i)
        } else {
          if (h.type === 'blasmusi' && i !== leader(h)) return
          if (h.type === 'haferl') return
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
        ...(q.net && !q.hostDriven && !q.covered ? q.net : toNet(q.kart, this.ms, q.epoch)),
        epoch: q.epoch,
        item: q.item,
        uses: q.uses,
        rolling: q.rolling > 0,
        hostDriven: q.hostDriven,
        flowers: q.flowers,
        foam: q.foam,
        star: q.star,
        guard: q.guard > 0,
        ride: q.ride > 0,
        guessed: q.covered,
        tapped: Math.max(0, q.tapped),
      })),
      news: (this.news = this.news.filter((e) => this.ms - e.t0 < NEWS_MS).slice(-MAX_NEWS)),
      shots: this.shots.map((h) => ({ id: h.id, type: SHOT_TYPES.indexOf(h.type), x: h.x, y: h.y, z: h.z, yaw: h.type === 'knoedel' || h.type === 'filzl' ? Math.atan2(h.vx, h.vz) : wrapA(Math.atan2(this.track.spotAt(h.s).tx * h.way, this.track.spotAt(h.s).tz * h.way)) })),
    }
  }
}

/** On the bridge above somebody is not next to them. */
const dist = (a: Kart, b: Kart) => Math.hypot(a.x - b.x, a.z - b.z, Math.max(0, Math.abs(a.y - b.y) - 3) * 9)
