// What happens on a course besides driving. A map lists as many of these as it
// likes; the first is what it is known for.
// They run inside the driving step on each device and depend on nothing but the
// kart and the race time, so everybody sees the same without a word on the wire.
import { fall } from './fall'
import { boost, KART_R, type Kart, type Moment, spinOut } from './physics'
import { type Fork, HALF, type Track } from './track'

/** `at`, `from` and `to` are shares of the lap, lengths are metres, times are seconds. */
export type Special =
  /** Haystacks to bounce off, `r` metres around each. */
  | { kind: 'hay'; at: number; lats: number[]; r: number; up: number }
  /** Frozen road: hardly any grip, but drifting rings the bells sooner. */
  | { kind: 'ice'; from: number; to: number }
  /** Water across the road pushes to the right. Whoever meets the wave rides it. */
  | { kind: 'stream'; at: number; len: number; push: number }
  /** Turning disc in the road: quick on one side, slow on the other. */
  | { kind: 'disc'; at: number; r: number; spin: number }
  /** Land in here after a jump for a push. */
  | { kind: 'kpoint'; at: number; len: number }
  /** Less gravity. */
  | { kind: 'float'; from: number; to: number; g: number }
  /** Walls of cheese; only the holes let you through. */
  | { kind: 'cheese'; walls: { at: number; holes: { lat: number; r: number }[] }[] }
  /** Open vat with planks across. */
  | { kind: 'vat'; at: number; len: number; planks: { lat: number; w: number }[] }
  /** Jaws over each lane that bite in turn, shut for a share of the time. */
  | { kind: 'jaws'; at: number; lats: number[]; every: number; shut: number }
  /** A fist that thumps the table and throws everybody up. */
  | { kind: 'fist'; from: number; to: number; every: number }
  /** Arrows on the road that push you on. */
  | { kind: 'pads'; spots: { at: number; lat: number }[] }
  /** Things that come rolling towards you, one lane each, `v` m/s and `r` half as wide. */
  | { kind: 'roll'; from: number; to: number; lats: number[]; v: number; r: number; l?: number }
  /** Something heavy that swings across the road and takes you along. */
  | { kind: 'pendulum'; at: number; every: number; reach: number; r: number }
  /** Gusts from the side, now from the left, now from the right. */
  | { kind: 'wind'; from: number; to: number; push: number; every: number }
  /** Belts that run along the road, forwards or against you. */
  | { kind: 'belt'; from: number; to: number; lanes: { lat: number; w: number; v: number }[] }
  /** Two columns of standing cars that make way down the middle now and then. */
  | { kind: 'jam'; from: number; to: number; every: number }
  /** Toll gates, one per lane, up for a share of the time, one after the other. */
  | { kind: 'toll'; at: number; lats: number[]; every: number; up: number }
  /** Rock across one lane until it is blown up; after a while the next rock comes down. */
  | { kind: 'blast'; at: number; lat: number; w: number; every: number; shut: number }
  /** Wooden slide: you go faster than your wheels, and towards the middle. */
  | { kind: 'slide'; from: number; to: number; push: number }
  /** Water with boats across it that glide from side to side. */
  | { kind: 'ferry'; at: number; len: number; w: number; boats: { lat: number; reach: number; every: number }[] }
  /** A train that comes towards you on its own track, and stops halfway for a while. */
  | { kind: 'train'; from: number; to: number; lat: number; long: number; v: number; every: number; wait: number }
  /** Arms that turn around a post, `r` metres long, once in `every` seconds; backwards if that is negative. */
  | { kind: 'bars'; posts: { at: number; lat: number; r: number; every: number; arms: number }[] }
  /** Heavy blocks over the lanes that come down one after the other and lie there for a share of the time. */
  | { kind: 'press'; at: number; lats: number[]; every: number; down: number }
  /** Plates across a pit, `row` metres long. In every row they sink one after the other, for a share `gone` below 1/3. */
  | { kind: 'plates'; at: number; len: number; row: number; cols: number[]; every: number; gone: number }
  /** Round posts that throw you back, `r` metres around each. */
  | { kind: 'bumpers'; r: number; spots: { at: number; lat: number }[] }
  /** Catapults: up at `up` m/s and forwards at `v`. */
  | { kind: 'launch'; up: number; v: number; spots: { at: number; lat: number }[] }
  /** Walls along the road at `lats` that part it into lanes. `gaps` are shares of the stretch where you can change, `GAP` metres long. */
  | { kind: 'rows'; from: number; to: number; lats: number[]; gaps: number[] }
  /** Water that comes up over the main road and goes down again; only between `lat`, if given. Side roads stay dry. */
  | { kind: 'flood'; from: number; to: number; every: number; off?: number; lat?: [number, number] }
  /** An avalanche that comes down behind you at `v` m/s, every so often. It goes over whoever is in one of the galleries. */
  | { kind: 'chase'; from: number; to: number; v: number; every: number; safe: [from: number, to: number][] }
  /** Something from above hits one spot after the other, `r` metres around. A ring on the road tells where, `WARN` seconds before. */
  | { kind: 'strike'; every: number; r: number; spots: { at: number; lat: number }[] }
  /** Pretzels in the air, `up` metres above the road. Fly through one for a push. */
  | { kind: 'rings'; spots: { at: number; lat: number; up: number }[] }
export type SpecialMoment = 'flood' | 'alarm' | 'swept' | 'struck' | 'ring' | 'seared' | 'stamped' | 'bumper' | 'launch' | 'bounce' | 'surf' | 'disc' | 'telemark' | 'cheese' | 'crunch' | 'thump' | 'pad' | 'rolled' | 'swung' | 'gust' | 'honk' | 'siren' | 'barrier' | 'rock' | 'blast' | 'boom' | 'slide' | 'train'

/** How much smaller than the hole a kart has to be. */
const RIND = 0.9
export const PAD = { len: 4.4, w: 3 }
const nearest = <T>(list: T[], lat: (x: T) => number, to: number) => list.reduce((a, b) => (Math.abs(lat(b) - to) < Math.abs(lat(a) - to) ? b : a))

export const crest = (ms: number) => Math.sin((ms / 1000) * 0.8) * 4.8
/** 0 … 1 through the jaw's round; it is shut from 0 to `shut`. */
export const bite = (j: { every: number; lats: number[] }, lane: number, ms: number) => (((ms / 1000 / j.every + lane / j.lats.length) % 1) + 1) % 1
/** 0 … 1 through the fist's round; it comes down at 0. */
export const swing = (f: { every: number }, ms: number) => (((ms / 1000 / f.every) % 1) + 1) % 1

const TURN = Math.PI * 2
/** Where the pendulum is, metres right of the middle. */
export const swingAt = (p: { every: number; reach: number }, ms: number) => Math.sin((ms / 1000 / p.every) * TURN) * p.reach
/** -1 … 1: how hard it blows, and which way. Calm in between. */
export const blow = (w: { every: number }, ms: number) => {
  const u = Math.sin((ms / 1000 / w.every) * TURN)
  return Math.sign(u) * Math.max(0, Math.abs(u) * 1.35 - 0.35)
}
/** Metres it takes something that rolls to get in over the fence, or out again. */
const HOP = 15
/** Metres of a tunnel mouth in the road, and how deep it leads down. */
export const MOUTH = 20
const DEEP = 6
/** How far under the road something is that comes up from a tunnel mouth, `d` metres after the start and `left` before the end of its way. */
export const depth = (d: number, left: number) => {
  const u = 1 - Math.min(d, left) / MOUTH
  return u <= 0 ? 0 : -DEEP * (u < 0.3 ? (u * u) / 0.6 : u - 0.15)
}
/** Too long to hop over a fence: these use tunnels. */
export const longish = (x: { r: number; l?: number }) => (x.l ?? x.r) > x.r

export interface Rolling {
  s: number
  lat: number
  /** Its lane; `lat` is somewhere else while it comes in or leaves. */
  lane: number
  /** Metres above the road, below 0 while it is still out of sight. */
  y: number
  /** 0 … 1 through its run. */
  u: number
}
/** On which side of the road it is shorter to the fence, rather on its own. */
function outside(track: Track, s: number, lat: number, i: number, r: number): number {
  const own = Math.sign(lat) || (i % 2 ? 1 : -1), { lo, hi } = track.laneAt(s, 0), far = (side: number) => (side > 0 ? hi : -lo)
  const side = far(own) > far(-own) + 3 ? -own : own
  return side * (far(side) + r + 1.2)
}
/** Where the rolling things are right now. They never appear on the road out of nothing: round ones hop
 * in over the fence and out again, long ones come up from a tunnel mouth and go down into the next. */
export function rollers(track: Track, x: Extract<Special, { kind: 'roll' }>, ms: number): Rolling[] {
  const long = (x.to - x.from) * track.len
  return x.lats.map((lane, i) => {
    const v = (((ms / 1000) * x.v) / long + i / x.lats.length) % 1, u = v < 0 ? v + 1 : v, d = u * long, s = track.wrapS(x.to * track.len - d)
    if (longish(x)) return { s, lat: lane, lane, y: depth(d, long - d), u }
    const q = Math.min(d, long - d) / HOP
    if (q >= 1) return { s, lat: lane, lane, y: 0, u }
    const from = outside(track, (d < long / 2 ? x.to : x.from) * track.len, lane, i, x.r)
    return { s, lat: from + (lane - from) * q, lane, y: 23 * q * (1 - q) - x.r * 3.2 * (1 - q) ** 5, u }
  })
}

type Of<K extends Special['kind']> = Extract<Special, { kind: K }>
const ease = (u: number) => (u = Math.max(0, Math.min(1, u))) * u * (3 - 2 * u)
const share = (ms: number, every: number, off = 0) => (((ms / 1000 / every + off) % 1) + 1) % 1

/** Metres from one row of cars to the next; half the length and width of a car. */
export const JAM = { row: 9.5, l: 2.1, w: 0.95, shut: 2.45, wide: 6 }
/** How wide the lane down the middle is, 0 … 1. It opens from the back of the jam to its front. */
export const lane = (x: Of<'jam'>, row: number, ms: number) => {
  const u = share(ms, x.every, -row * 0.008)
  return ease((u - 0.42) / 0.1) * (1 - ease((u - 0.9) / 0.1))
}
/** Every car in the jam: metres along the course, metres right of the middle. */
export function jam(track: Track, x: Of<'jam'>, ms: number): { s: number; lat: number }[] {
  const rows = Math.floor(((x.to - x.from) * track.len) / JAM.row) + 1
  return Array.from({ length: rows * 2 }, (_, i) => {
    const row = i >> 1, side = i % 2 ? 1 : -1
    // Nobody ever stands quite where they should.
    return { s: x.from * track.len + row * JAM.row + Math.sin(row * 2.3 + side) * 1.1, lat: side * (JAM.shut + (JAM.wide - JAM.shut) * lane(x, row, ms)) + Math.sin(row * 1.7 + side * 2) * 0.25 }
  })
}
/** Booths stand between the gates. */
export const BOOTH = { l: 3.6, w: 0.75 }
export const booths = (x: Of<'toll'>) => x.lats.slice(1).map((l, i) => (l + x.lats[i]) / 2)
/** Seconds until a gate that is up comes down again, or 0. */
export const gateLeft = (x: Of<'toll'>, i: number, ms: number) => Math.max(0, x.up - share(ms, x.every, i / x.lats.length)) * x.every
export const gateUp = (x: Of<'toll'>, i: number, ms: number) => share(ms, x.every, i / x.lats.length) < x.up
/** Seconds until the next blast; the rock is there when `shut`, from the round's start until it blows. */
export const fuse = (x: Of<'blast'>, ms: number) => {
  const u = share(ms, x.every)
  return { shut: u < x.shut, secs: (u < x.shut ? x.shut - u : 1 + x.shut - u) * x.every }
}
export const boatAt = (b: { lat: number; reach: number; every: number }, ms: number) => b.lat + Math.sin((ms / 1000 / b.every) * TURN) * b.reach
/** Front of the train, metres before the end of its track, and whether it stands. */
export function trainAt(track: Track, x: Of<'train'>, ms: number): { gone: number; stands: boolean } | null {
  const long = (x.to - x.from) * track.len, half = long * 0.5, t = share(ms, x.every) * x.every, there = half / x.v
  const gone = t < there ? t * x.v : t < there + x.wait ? half : (t - x.wait) * x.v
  return gone > long + x.long ? null : { gone, stands: t >= there && t < there + x.wait }
}
export const TRAIN_W = 1.5

type Bar = Of<'bars'>['posts'][number]
/** How far the first arm has turned from straight ahead towards the right. */
export const barAt = (b: Bar, ms: number) => ((ms / 1000 / b.every) * TURN) % TURN
export const BAR_W = 0.6
/** Metres from a place beside the post (`ds` along the road, `dl` to the right) to the nearest arm. */
export function barGap(b: Bar, ds: number, dl: number, ms: number): number {
  let gap = Math.hypot(ds, dl)
  for (let i = 0; i < b.arms; i++) {
    const a = barAt(b, ms) + (i / b.arms) * TURN, c = Math.cos(a), s = Math.sin(a), along = Math.max(0, Math.min(b.r, ds * c + dl * s))
    gap = Math.min(gap, Math.hypot(ds - along * c, dl - along * s))
  }
  return gap
}
export const PRESS = { l: 2.3, w: 2.2 }
/** 0 … 1 through a block's round; it hits the road at 0 and lies there until `down`. */
export const pressAt = (x: Of<'press'>, lane: number, ms: number) => share(ms, x.every, lane / x.lats.length)
/** 0 … 1 through a plate's round; it is under until `gone`. */
export const plateAt = (x: Of<'plates'>, row: number, col: number, ms: number) => share(ms, x.every, col / x.cols.length - row * 0.07)
/** The plate under a place, or none beside them. */
export const plateOn = (track: Track, x: Of<'plates'>, s: number, lat: number): { row: number; col: number } | null => {
  const d = track.wrapS(s - x.at * track.len)
  return d < x.len && Math.abs(lat) < HALF + 0.4 ? { row: Math.floor(d / x.row), col: x.cols.indexOf(nearest(x.cols, (c) => c, lat)) } : null
}
export const LAUNCH = { len: 5.4, w: 4 }

/** Half the thickness of a wall between two lanes, and how long the gaps in it are. */
export const ROW_W = 0.35
export const GAP = 16
/** The pieces between the gaps, as metres from the start of the stretch. */
export function pieces(track: Track, x: Of<'rows'>): [number, number][] {
  const long = (x.to - x.from) * track.len, cuts = x.gaps.map((g) => g * long)
  return [0, ...cuts.map((c) => c + GAP / 2)].map((a, i): [number, number] => [a, i < cuts.length ? cuts[i] - GAP / 2 : long])
}
/** Middles of the lanes. */
export const lanesOf = (x: Of<'rows'>) => [-HALF, ...x.lats, HALF].slice(1).map((l, i, all) => (l + (i ? all[i - 1] : -HALF)) / 2)

/** How far the water is up, 0 … 1. From `AWASH` on it slows you down. */
export const level = (x: Of<'flood'>, ms: number) => {
  const u = share(ms, x.every, x.off)
  return ease((u - 0.36) / 0.14) * (1 - ease((u - 0.82) / 0.14))
}
export const AWASH = 0.5
/** Is this place under water? */
export const flooded = (track: Track, s: number, lat: number, ms: number) =>
  track.def.specials.some((x) => x.kind === 'flood' && inside(track, s, x) && (!x.lat || (lat > x.lat[0] && lat < x.lat[1])) && level(x, ms) > AWASH && !track.offMain(s, lat))

/** Seconds of warning before an avalanche comes, and how many metres of it are dangerous. */
export const RUMBLE = 2.6
export const SNOW = 15
/** Metres from the start of the stretch to the front of the avalanche, or null while there is none. */
export function chaseAt(track: Track, x: Of<'chase'>, ms: number): number | null {
  const d = share(ms, x.every) * x.every * x.v
  return d < (x.to - x.from) * track.len + SNOW ? d : null
}
export const sheltered = (track: Track, x: Of<'chase'>, s: number) => x.safe.some(([from, to]) => inside(track, s, { from, to }))

export const WARN = 1.4
/** Seconds until something hits a spot. */
export const strikeIn = (x: Of<'strike'>, i: number, ms: number) => (1 - share(ms, x.every, i / x.spots.length)) * x.every
/** Inner size of a pretzel. */
export const RING = 2.5

const within = (track: Track, s: number, from: number, metres: number) => track.wrapS(s - from * track.len) < metres
const inside = (track: Track, s: number, x: { from: number; to: number }) => within(track, s, x.from, (x.to - x.from) * track.len)

export const onIce = (track: Track, k: Kart) => !k.air && track.def.specials.some((x) => (x.kind === 'ice' || x.kind === 'slide') && inside(track, k.s, x))
export const gravity = (track: Track, s: number) => {
  for (const x of track.def.specials) if (x.kind === 'float' && inside(track, s, x)) return x.g
  return 1
}

/** Moving ground and moving air. Before the kart is located. */
export function carry(k: Kart, track: Track, ms: number, dt: number, out: Moment[]) {
  for (const x of track.def.specials) {
    if (x.kind === 'wind' && inside(track, k.s, x)) {
      const p = track.spotAt(k.s), f = blow(x, ms) * x.push * (k.star > 0 ? 0 : 1) * dt
      k.x -= p.tz * f
      k.z += p.tx * f
      // Heard a moment before it is at its worst.
      const round = (t: number) => Math.floor((t / 1000 / x.every) * 2 + 0.35)
      if (round(ms) !== round(ms - dt * 1000)) out.push('gust')
    }
    if (k.air || track.offMain(k.s, k.lat)) continue
    if (x.kind === 'stream' && within(track, k.s, x.at, x.len)) {
      const p = track.spotAt(k.s)
      k.x -= p.tz * x.push * dt
      k.z += p.tx * x.push * dt
      if (k.boost <= 0 && k.v > 8 && Math.abs(k.lat - crest(ms)) < 2.2) boost(k, 1.2, 1.36), out.push('surf')
    }
    if (x.kind === 'disc') {
      const c = track.at(x.at), dx = k.x - c.x, dz = k.z - c.z, d = Math.hypot(dx, dz)
      if (d > x.r) continue
      k.x += x.spin * dz * dt
      k.z -= x.spin * dx * dt
      k.dir += x.spin * 0.25 * dt
      // Thrown off on the side that turns your way.
      if (d > x.r - 1 && track.gapS(x.at * track.len, k.s) > 0 && k.lat * x.spin > 3 && k.boost <= 0) boost(k, 0.9, 1.34), out.push('disc')
    }
    if (x.kind === 'slide' && inside(track, k.s, x)) {
      const p = track.spotAt(k.s), side = -k.lat * 0.9 * dt
      k.x += p.tx * x.push * dt - p.tz * side
      k.z += p.tz * x.push * dt + p.tx * side
    }
    if (x.kind === 'belt' && inside(track, k.s, x)) {
      const lane = x.lanes.find((l) => Math.abs(l.lat - k.lat) < l.w / 2), p = track.spotAt(k.s)
      if (lane) (k.x += p.tx * lane.v * dt), (k.z += p.tz * lane.v * dt)
    }
  }
}

/** Things to run into between two places on the road. Returns where the kart ends up. */
export function block(k: Kart, track: Track, to: { s: number; lat: number }, ms: number, out: Moment[]): { s: number; lat: number } {
  const crossed = (f: number, off: number) => track.gapS(k.s, f * track.len - off) >= 0 && track.gapS(to.s, f * track.len - off) < 0
  if (k.star > 0) return to
  const off = track.offMain(to.s, to.lat)
  for (const x of track.def.specials) {
    if (x.kind === 'blast' && fuse(x, ms).shut && Math.abs(to.lat - x.lat) < x.w && crossed(x.at, 2.6)) {
      const s = track.wrapS(x.at * track.len - 2.65), p = track.spotAt(s, to.lat)
      k.x = p.x
      k.z = p.z
      if (k.v > 5) out.push('rock')
      k.v = -Math.min(4, Math.abs(k.v) * 0.25)
      k.drift = 0
      k.boost = 0
      return { s, lat: to.lat }
    }
    if (x.kind === 'press' && near(track, to.s, { from: x.at, to: x.at }, 8))
      x.lats.forEach((lat, i) => {
        const u = pressAt(x, i, ms), ds = Math.abs(track.gapS(x.at * track.len, to.s))
        if (u >= x.down || k.y > track.spotAt(to.s, to.lat).y + 3) return
        // Whoever is under it while it comes down, or drives into it later.
        if (u * x.every < 0.12 && ds < PRESS.l && Math.abs(to.lat - lat) < PRESS.w) {
          if (dazed(k)) return
          out.push('stamped')
          spinOut(k, 1)
          k.v *= 0.1
        } else if (k.spin <= 0) to = solid(k, track, to, { s: x.at * track.len, lat }, PRESS, 'fence', out)
      })
    if (x.kind === 'bumpers')
      for (const b of x.spots) {
        const ds = track.gapS(b.at * track.len, to.s), dl = to.lat - b.lat, d = Math.hypot(ds, dl), r = x.r + KART_R * 0.8
        if (d >= r || (k.air && k.y > track.spotAt(to.s, to.lat).y + 2)) continue
        // Off the post at once, and on with a good shove. Never quite straight back, or you would meet again.
        const p = track.spotAt(b.at * track.len, b.lat), way = Math.sign(dl) || 1, u = d > 0.1 ? ds / d : -0.7, w = d > 0.1 ? dl / d : 0.7 * way
        const side = Math.abs(w) < 0.35 ? 0.35 * way : w, out2 = 17
        k.x = p.x + p.tx * u * r - p.tz * w * r
        k.z = p.z + p.tz * u * r + p.tx * w * r
        k.kx = (p.tx * u - p.tz * side) * out2
        k.kz = (p.tz * u + p.tx * side) * out2
        k.v *= 0.72
        k.drift = 0
        out.push('bumper')
        to = { s: track.wrapS(b.at * track.len + u * r), lat: b.lat + w * r }
      }
    if (off) continue
    if (x.kind === 'rows' && near(track, to.s, x, 4)) for (const [a, b] of pieces(track, x)) for (const lat of x.lats) to = solid(k, track, to, { s: x.from * track.len + (a + b) / 2, lat }, { l: (b - a) / 2, w: ROW_W }, 'fence', out, true)
    if (x.kind === 'jam' && !k.air && near(track, to.s, x, 6)) for (const c of jam(track, x, ms)) to = solid(k, track, to, c, JAM, 'honk', out)
    if (x.kind === 'toll') {
      const i = x.lats.indexOf(nearest(x.lats, (l) => l, to.lat))
      if (crossed(x.at, 0) && !gateUp(x, i, ms) && k.y < track.spotAt(to.s).y + 1.5) (k.v *= 0.4), (k.boost = 0), (k.drift = 0), out.push('barrier')
      for (const lat of booths(x)) to = solid(k, track, to, { s: x.at * track.len, lat }, BOOTH, 'fence', out)
    }
    if (x.kind === 'cheese')
      for (const w of x.walls) {
        if (!crossed(w.at, 1.1) || w.holes.some((h) => Math.abs(h.lat - to.lat) < h.r - RIND)) continue
        const s = track.wrapS(w.at * track.len - 1.15), p = track.spotAt(s, to.lat), way = Math.sign(nearest(w.holes, (h) => h.lat, to.lat).lat - to.lat)
        k.x = p.x
        k.z = p.z
        if (k.v > 5) out.push('cheese')
        k.v = -Math.min(5, Math.abs(k.v) * 0.3)
        k.drift = 0
        k.boost = 0
        // Soft cheese: you slide off it, towards the hole.
        k.kx = -p.tz * way * 9
        k.kz = p.tx * way * 9
        return { s, lat: to.lat }
      }
    if (x.kind === 'jaws' && crossed(x.at, 0)) {
      const lane = x.lats.indexOf(nearest(x.lats, (l) => l, to.lat))
      if (bite(x, lane, ms) < x.shut && !dazed(k)) {
        spinOut(k, 0.9)
        k.v *= 0.2
        out.push('crunch')
      }
    }
  }
  return to
}

const near = (track: Track, s: number, x: { from: number; to: number }, more: number) => track.wrapS(s - x.from * track.len + more) < (x.to - x.from) * track.len + more * 2
/** Beside a long wall: like at the fence, the nose comes round and you go on along it. */
function along(k: Kart, track: Track, to: { s: number; lat: number }, way: number, deep: number, hit: Moment, out: Moment[]) {
  const p = track.spotAt(to.s), ahead = Math.atan2(p.tx, p.tz), off = Math.atan2(Math.sin(k.dir - k.slip - ahead), Math.cos(k.dir - k.slip - ahead))
  // Turning left (more `dir`) leads to a smaller `lat`.
  const into = Math.sin(off) * way * Math.sign(k.v || 1)
  if (into > 0) {
    if (into > 0.08) k.v *= 1 - 0.4 * into
    if (into > 0.22 && k.v > 7) out.push(hit)
    if (into > 0.6) k.drift = 0
    const dir = Math.cos(off) >= 0 ? ahead : ahead + Math.PI
    k.slip = Math.max(-1.2, Math.min(1.2, k.slip + Math.atan2(Math.sin(k.dir - dir), Math.cos(k.dir - dir))))
    k.dir = dir
  }
  k.kx *= 0.3
  k.kz *= 0.3
  k.x -= p.tz * way * deep
  k.z += p.tx * way * deep
  return { s: to.s, lat: to.lat + way * deep }
}

/** Something with corners stands in the way: slide along its side, or bounce off its end. */
function solid(k: Kart, track: Track, to: { s: number; lat: number }, c: { s: number; lat: number }, size: { l: number; w: number }, hit: Moment, out: Moment[], long = false): { s: number; lat: number } {
  const ds = track.gapS(c.s, to.s), dl = to.lat - c.lat, deepS = size.l + 0.9 - Math.abs(ds), deepL = size.w + 0.8 - Math.abs(dl)
  if (deepS <= 0 || deepL <= 0) return to
  const way = Math.sign(dl) || 1, p = track.spotAt(to.s)
  if (deepL < Math.max(0.5, deepS)) {
    if (long) return along(k, track, to, way, deepL, hit, out)
    // Out over a few ticks, or a car that moves over would throw you.
    const d = way * Math.min(deepL, 0.3)
    k.x -= p.tz * d
    k.z += p.tx * d
    k.v *= 0.995
    return { s: to.s, lat: to.lat + d }
  }
  const back = Math.sign(ds) * deepS
  if (k.v > 6) out.push(hit)
  k.x += p.tx * back
  k.z += p.tz * back
  k.v *= -0.25
  k.drift = 0
  k.boost = 0
  // Off to the side, so that nobody is stuck behind it.
  k.kx = -p.tz * way * 10
  k.kz = p.tx * way * 10
  return { s: track.wrapS(to.s + back), lat: to.lat }
}

/** What the road does to whoever has just been put on it. `landed`: this very moment. */
export function touch(k: Kart, track: Track, ms: number, dt: number, landed: boolean, out: Moment[]) {
  for (const x of track.def.specials) one(x, k, track, ms, dt, landed, out)
}
function one(x: Special, k: Kart, track: Track, ms: number, dt: number, landed: boolean, out: Moment[]) {
  const height = k.air ? k.y - track.spotAt(k.s, k.lat).y : 0
  // Big things also catch you just off the ground.
  if (x.kind === 'roll' && !dazed(k) && k.star <= 0 && height < x.r * 1.5 && near(track, k.s, x, 8) && rollers(track, x, ms).some((o) => Math.abs(o.y) < 1 && Math.abs(track.gapS(o.s, k.s)) < (x.l ?? x.r) + KART_R * 0.7 && Math.abs(o.lat - k.lat) < x.r + KART_R * 0.6)) {
    spinOut(k, 0.9)
    k.v *= 0.35
    out.push('rolled')
  }
  if (x.kind === 'pendulum' && !dazed(k) && k.star <= 0 && height < 2.5 && Math.abs(track.gapS(x.at * track.len, k.s)) < 1.9 && Math.abs(swingAt(x, ms) - k.lat) < x.r + KART_R * 0.6) {
    // It takes you along the way it swings.
    const way = Math.sign(swingAt(x, ms + 30) - swingAt(x, ms)) || 1, p = track.spotAt(k.s)
    spinOut(k, 0.8)
    k.v *= 0.6
    k.kx -= p.tz * way * 17
    k.kz += p.tx * way * 17
    out.push('swung')
  }
  if (x.kind === 'bars' && !dazed(k) && k.star <= 0 && height < 1.7)
    for (const b of x.posts) {
      const ds = track.gapS(b.at * track.len, k.s), dl = k.lat - b.lat
      if (Math.abs(ds) > b.r + 2 || barGap(b, ds, dl, ms) > BAR_W + KART_R * 0.5) continue
      // Swept along the way it turns.
      const p = track.spotAt(k.s), d = Math.max(1, Math.hypot(ds, dl)), way = Math.sign(b.every), u = (-dl / d) * way, w = (ds / d) * way
      spinOut(k, 0.85)
      k.v *= 0.5
      k.kx += (p.tx * u - p.tz * w) * 13
      k.kz += (p.tz * u + p.tx * w) * 13
      out.push('seared')
      break
    }
  if (x.kind === 'chase' && !track.offMain(k.s, k.lat)) {
    const front = chaseAt(track, x, ms), d = track.wrapS(k.s - x.from * track.len), long = (x.to - x.from) * track.len, late = share(ms, x.every) * x.every, was = share(ms - dt * 1000, x.every) * x.every
    if (front !== null && d < long && d < front + 1 && d > front - SNOW && height < 3 && !dazed(k) && k.star <= 0 && !sheltered(track, x, k.s)) {
      // Rolled over and taken along a little.
      spinOut(k, 1)
      k.v = Math.min(Math.max(k.v, 14), 18)
      out.push('swept')
    }
    if (d < long && late >= x.every - RUMBLE && was < x.every - RUMBLE) out.push('alarm')
  }
  if (x.kind === 'strike' && !dazed(k) && k.star <= 0 && height < 4)
    x.spots.forEach((p, i) => {
      if (strikeIn(x, i, ms) < strikeIn(x, i, ms - dt * 1000) || Math.hypot(track.gapS(p.at * track.len, k.s), k.lat - p.lat) > x.r) return
      spinOut(k, 1)
      k.v *= 0.35
      out.push('struck')
    })
  if (x.kind === 'rings' && k.air && k.boost < 1 && k.spin <= 0 && x.spots.some((p) => Math.abs(track.gapS(p.at * track.len, k.s)) < 0.8 && Math.hypot(k.lat - p.lat, height + 0.8 - p.up) < RING - 0.3)) boost(k, 1.1, 1.38), out.push('ring')
  if (x.kind === 'flood' && !k.air && k.v > 8 && flooded(track, k.s, k.lat, ms) && !flooded(track, k.s - k.v * dt * 1.5, k.lat, ms - dt * 1500)) out.push('flood')
  // Heard from further away: the lane opens, the rock goes up.
  if (x.kind === 'jam' && near(track, k.s, x, 70) && share(ms, x.every) >= 0.42 && share(ms - dt * 1000, x.every) < 0.42) out.push('siren')
  if (x.kind === 'blast' && Math.abs(track.gapS(k.s, x.at * track.len)) < 130 && !fuse(x, ms).shut && fuse(x, ms - dt * 1000).shut) out.push('boom')
  if (x.kind === 'train' && k.spin <= 0 && k.star <= 0 && height < 2.6 && Math.abs(k.lat - x.lat) < TRAIN_W + KART_R * 0.6) {
    const t = trainAt(track, x, ms), way = track.gapS(k.s, x.to * track.len), d = way - (t?.gone ?? 0)
    // Where it is still down in its tunnel, you drive over it.
    if (t && d < 1 && d > -x.long && depth(way, (x.to - x.from) * track.len - way) > -1) {
      const p = track.spotAt(k.s), aside = x.lat > 0 ? -1 : 1 // towards the platform
      if (t.stands || k.safe > 0) k.v *= 0.9
      else spinOut(k, 0.9), (k.v *= 0.3), out.push('train')
      k.kx = -p.tz * aside * 14
      k.kz = p.tx * aside * 14
    }
  }
  if (k.air) return
  const up = (vy: number, m: SpecialMoment) => {
    k.air = true
    k.vy = vy
    out.push(m)
  }
  switch (x.kind) {
    case 'pads':
      if (k.boost < 0.5 && k.spin <= 0 && x.spots.some((p) => Math.abs(p.lat - k.lat) < PAD.w / 2 + 0.4 && Math.abs(track.gapS(p.at * track.len, k.s)) < PAD.len / 2)) boost(k, 0.9, 1.36), out.push('pad')
      break
    case 'launch':
      if (k.spin > 0 || !x.spots.some((p) => Math.abs(p.lat - k.lat) < LAUNCH.w / 2 + 0.3 && Math.abs(track.gapS(p.at * track.len, k.s)) < LAUNCH.len / 2)) break
      boost(k, 1.7, 1.45)
      k.v = Math.max(k.v, x.v)
      k.drift = 0
      up(x.up, 'launch')
      break
    case 'plates': {
      const p = k.star > 0 || track.offMain(k.s, k.lat) || !within(track, k.s, x.at, x.len) ? null : plateOn(track, x, k.s, k.lat)
      if (k.star > 0 || track.offMain(k.s, k.lat) || !within(track, k.s, x.at, x.len) || (p && plateAt(x, p.row, p.col, ms) >= x.gone)) break
      fall(k, 0.2)
      out.push('fall')
      break
    }
    case 'hay':
      if (x.lats.some((lat) => track.near(k, { s: x.at * track.len, lat }, x.r))) k.v = Math.max(k.v, 12), up(x.up, 'bounce')
      break
    case 'kpoint':
      if (landed && within(track, k.s, x.at, x.len)) boost(k, 1.3, 1.36), out.push('telemark')
      break
    case 'fist': {
      if (!inside(track, k.s, x) || Math.floor(ms / 1000 / x.every) === Math.floor((ms / 1000 - dt) / x.every)) break
      // Highest right where it lands.
      const off = Math.abs(track.gapS(((x.from + x.to) / 2) * track.len, k.s)) / (((x.to - x.from) / 2) * track.len)
      up(11 - 5 * off, 'thump')
      break
    }
    case 'slide':
      if (inside(track, k.s, x) && !inside(track, k.s - (k.v + x.push) * dt, x) && k.v > 5) out.push('slide')
      break
    case 'blast': {
      const d = track.gapS(k.s, x.at * track.len)
      // Whoever waits right in front of it flies through first.
      if (fuse(x, ms).shut || !fuse(x, ms - dt * 1000).shut || d < -3 || d > 16 || Math.abs(k.lat - x.lat) > x.w) break
      k.v = Math.max(k.v, 16)
      boost(k, 1.6, 1.4)
      up(9, 'blast')
      break
    }
    case 'ferry':
      if (k.star > 0 || track.offMain(k.s, k.lat) || !within(track, k.s, x.at, x.len) || x.boats.some((b) => Math.abs(boatAt(b, ms) - k.lat) < x.w / 2)) break
      fall(k, 0.2)
      out.push('fall')
      break
    case 'vat':
      if (k.star > 0 || track.offMain(k.s, k.lat) || !within(track, k.s, x.at, x.len) || x.planks.some((p) => Math.abs(p.lat - k.lat) < p.w / 2)) break
      fall(k, 0.2)
      out.push('fall')
  }
}

/** Knocked over, or only just up again. */
const dazed = (k: Kart) => k.spin > 0 || k.safe > 0

/** What to steer around: a place on the road, half as wide as `w`. */
export interface Dodge {
  s: number
  lat: number
  w?: number
}
/** Everything on this course that a bot should keep away from within the next `reach` metres. */
export function hazards(track: Track, k: Kart, ms: number, reach: number): Dodge[] {
  const { def, len } = track, out: Dodge[] = []
  const next = (from: number, metres: number, lat: number, w: number) => {
    const d = track.gapS(k.s, from)
    if (d < reach && d + metres > 0) out.push({ s: k.s + Math.max(0.1, d), lat, w })
  }
  for (const p of def.soft ?? []) next(p.from * len, (p.to - p.from) * len, (p.lat[0] + p.lat[1]) / 2, (p.lat[1] - p.lat[0]) / 2 + 1)
  for (const h of def.holes ?? []) next(h.at * len, h.len, h.lat, h.w / 2 + 1.5)
  for (const x of def.specials) {
    if (x.kind === 'roll')
      for (const o of rollers(track, x, ms)) {
        const d = track.gapS(k.s, o.s), meet = (d * k.v) / Math.max(1, k.v + x.v)
        if (d > 0 && meet < reach) out.push({ s: k.s + meet, lat: o.lane, w: x.r + 1.8 })
      }
    if (x.kind === 'pendulum') {
      const d = track.gapS(k.s, x.at * len)
      if (d > 0 && d < reach) out.push({ s: k.s + d, lat: swingAt(x, ms + (d / Math.max(10, k.v)) * 1000), w: x.r + 2 })
    }
    if (x.kind === 'bumpers') for (const b of x.spots) next(b.at * len - 1, 2, b.lat, x.r + 1.9)
    // Those that hit about when you get there.
    if (x.kind === 'strike')
      x.spots.forEach((p, i) => {
        const d = track.gapS(k.s, p.at * len), left = strikeIn(x, i, ms) - d / Math.max(10, k.v)
        if (d > -1 && (Math.abs(left) < 0.45 || left > x.every - 0.45)) next(p.at * len - 1, 2, p.lat, x.r + 1.2)
      })
    if (x.kind === 'flood' && x.lat && level(x, ms + 1200) > 0.3) next(x.from * len, (x.to - x.from) * len, (x.lat[0] + x.lat[1]) / 2, (x.lat[1] - x.lat[0]) / 2 + 1)
    if (x.kind === 'train') next(x.from * len, (x.to - x.from) * len, x.lat, TRAIN_W + 1.8)
  }
  return out
}

/** Where a bot should steer, given where it would like to. */
export function aim(track: Track, k: Kart, lat: number, ms: number): number {
  const gap = (f: number) => track.gapS(k.s, f * track.len), then = (d: number) => ms + (Math.max(0, d) / Math.max(10, k.v)) * 1000
  if (track.offMain(k.s, k.lat)) return lat
  for (const x of track.def.specials)
    switch (x.kind) {
      case 'rows': {
        const d = gap(x.from)
        if (d > 45 || gap(x.to) < 0) break
        // Before the first post, the lane nearest to where they would like to be; then no more changing.
        return nearest(lanesOf(x), (l) => l, d > 14 ? lat : k.lat)
      }
      case 'rings': {
        const p = x.spots.find((p) => gap(p.at) > 0 && gap(p.at) < 45 && Math.abs(p.lat - lat) < 3)
        if (p) return p.lat
        break
      }
      case 'jam': {
        const d = gap(x.from)
        if (d > 45 || gap(x.to) < -3) break
        const row = Math.max(0, Math.ceil((8 - d) / JAM.row)), wide = lane(x, row, then(d > 0 ? d : 10)) > 0.7
        // In the middle, or between the cars and the fence; no changing sides halfway.
        if (d > 8) return wide ? 0 : (k.lat < 0 ? -1 : 1) * 5.6
        return Math.abs(k.lat) < 4 ? 0 : Math.sign(k.lat) * (wide ? 8.4 : 5.6)
      }
      case 'bars': {
        const b = x.posts.find((p) => gap(p.at) > -p.r && gap(p.at) < 42 && Math.abs(p.lat - k.lat) < 14)
        if (!b) break
        // Drive every lane in the mind first, and take the one with the most air.
        const d = gap(b.at), v = Math.max(12, k.v)
        const clear = (l: number) => {
          let least = 9
          for (let ds = Math.max(-d, -b.r - 1); ds <= b.r + 1; ds += 0.8) least = Math.min(least, barGap(b, ds, l - b.lat, ms + ((ds + d) / v) * 1000))
          return Math.min(least, 2.4) - Math.abs(l - k.lat) * (d < 14 ? 0.12 : 0.03)
        }
        return [-6.6, -5.2, -3.8, 3.8, 5.2, 6.6].reduce((a, l) => (clear(l) > clear(a) ? l : a))
      }
      case 'press': {
        const d = gap(x.at)
        if (d < -2 || d > 55) break
        const open = x.lats.filter((_, i) => [-300, 0, 300].every((e) => pressAt(x, i, then(d) + e) >= x.down))
        if (open.length) return nearest(open, (l) => l, k.lat)
        break
      }
      case 'plates': {
        const d = gap(x.at)
        if (d > 50 || d < -x.len) break
        const first = Math.max(0, Math.floor(-d / x.row)), rows = Array.from({ length: 9 }, (_, i) => first + i).filter((r) => r * x.row < x.len)
        const worth = (col: number) => rows.reduce((n, r, i) => n + ([-200, 150, 400].every((e) => plateAt(x, r, col, then(d + r * x.row) + e) >= x.gone) ? 0 : -12 + i), 0) - Math.abs(x.cols[col] - k.lat) * 0.4
        return x.cols[x.cols.reduce((a, _, i) => (worth(i) > worth(a) ? i : a), 0)]
      }
      case 'launch': {
        const p = x.spots.find((p) => gap(p.at) > 0 && gap(p.at) < 40 && Math.abs(p.lat - k.lat) < 4.5)
        if (p) return p.lat
        break
      }
      case 'toll': {
        const d = gap(x.at)
        if (d < -4 || d > 55) break
        const open = d < 12 ? x.lats : x.lats.filter((_, i) => gateUp(x, i, then(d)) && gateUp(x, i, then(d) + 250))
        return nearest(open.length ? open : x.lats, (l) => l, k.lat)
      }
      case 'ferry':
        if (gap(x.at) < 55 && gap(x.at) > -x.len) return nearest(x.boats.map((b) => boatAt(b, then(gap(x.at)) + 300)), (l) => l, k.lat)
        break
      case 'cheese': {
        const next = x.walls.find((w) => gap(w.at) > -1 && gap(w.at) < 55)
        if (next) return nearest(next.holes, (h) => h.lat, k.lat).lat
        break
      }
      case 'vat':
        if (gap(x.at) < 60 && gap(x.at) > -x.len) return nearest(x.planks, (p) => p.lat, k.lat).lat
        break
      case 'jaws': {
        const d = gap(x.at)
        if (d < 0 || d > 60) break
        const open = x.lats.filter((_, i) => [-250, 0, 250].every((e) => bite(x, i, then(d) + e) >= x.shut))
        if (open.length) return nearest(open, (l) => l, k.lat)
        break
      }
      case 'stream':
        if (gap(x.at) < 50 && gap(x.at) > -x.len) return crest(then(gap(x.at) + x.len / 2))
        break
      case 'disc':
        if (Math.abs(gap(x.at)) < 45 && gap(x.at) > -x.r) return Math.sign(x.spin) * 4.6
        break
      case 'belt':
        if (gap(x.from) < 40 && gap(x.to) > 0) return nearest(x.lanes.filter((l) => l.v > 0), (l) => l.lat, k.lat).lat
    }
  return lat
}

/** Will the main road beside this side road be under water before they are through? */
export const drowned = (track: Track, f: Fork, k: Kart, ms: number) =>
  track.def.specials.some((x) => {
    if (x.kind !== 'flood' || x.lat || x.from > f.to || x.to < f.from) return false
    // Not only when they get there: also halfway across.
    const v = Math.max(20, k.v), there = Math.max(0, track.gapS(k.s, x.from * track.len)) / v, across = ((x.to - x.from) * track.len) / v
    return [0.05, 0.4, 0.75].some((u) => level(x, ms + (there + across * u) * 1000) > AWASH)
  })

/** Would a bot get through the side road, if it drove into it now? */
export function passable(track: Track, f: Fork, k: Kart, ms: number): boolean {
  return track.def.specials.every((x) => {
    if (x.kind !== 'blast' || x.at < f.from || x.at > f.to) return true
    const at = ms + (track.gapS(k.s, x.at * track.len) / Math.max(18, k.v)) * 1000
    return [-600, 0, 1400].every((d) => !fuse(x, at + d).shut)
  })
}
