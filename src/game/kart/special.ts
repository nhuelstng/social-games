// What happens on a course besides driving. A map lists as many of these as it
// likes; the first is what it is known for.
// They run inside the driving step on each device and depend on nothing but the
// kart and the race time, so everybody sees the same without a word on the wire.
import { fall } from './fall'
import { boost, KART_R, type Kart, type Moment, spinOut } from './physics'
import type { Track } from './track'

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
export type SpecialMoment = 'bounce' | 'surf' | 'disc' | 'telemark' | 'cheese' | 'crunch' | 'thump' | 'pad' | 'rolled' | 'swung' | 'gust'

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
/** Where the rolling things are right now: metres along the course, and how far through their run (0 … 1). */
export function rollers(track: Track, x: Extract<Special, { kind: 'roll' }>, ms: number): { s: number; lat: number; u: number }[] {
  const long = (x.to - x.from) * track.len
  return x.lats.map((lat, i) => {
    const u = (((ms / 1000) * x.v) / long + i / x.lats.length) % 1, v = u < 0 ? u + 1 : u
    return { s: track.wrapS(x.to * track.len - v * long), lat, u: v }
  })
}

const within = (track: Track, s: number, from: number, metres: number) => track.wrapS(s - from * track.len) < metres
const inside = (track: Track, s: number, x: { from: number; to: number }) => within(track, s, x.from, (x.to - x.from) * track.len)

export const onIce = (track: Track, k: Kart) => !k.air && track.def.specials.some((x) => x.kind === 'ice' && inside(track, k.s, x))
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
    if (k.air) continue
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
  for (const x of track.def.specials) {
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
      if (bite(x, lane, ms) < x.shut) {
        spinOut(k, 0.9)
        k.v *= 0.2
        out.push('crunch')
      }
    }
  }
  return to
}

/** What the road does to whoever has just been put on it. `landed`: this very moment. */
export function touch(k: Kart, track: Track, ms: number, dt: number, landed: boolean, out: Moment[]) {
  for (const x of track.def.specials) one(x, k, track, ms, dt, landed, out)
}
function one(x: Special, k: Kart, track: Track, ms: number, dt: number, landed: boolean, out: Moment[]) {
  const height = k.air ? k.y - track.spotAt(k.s).y : 0
  // Big things also catch you just off the ground.
  if (x.kind === 'roll' && k.spin <= 0 && k.star <= 0 && height < x.r * 1.5 && rollers(track, x, ms).some((o) => Math.abs(track.gapS(o.s, k.s)) < (x.l ?? x.r) + KART_R * 0.7 && Math.abs(o.lat - k.lat) < x.r + KART_R * 0.6)) {
    spinOut(k, 0.9)
    k.v *= 0.35
    out.push('rolled')
  }
  if (x.kind === 'pendulum' && k.spin <= 0 && k.star <= 0 && height < 2.5 && Math.abs(track.gapS(x.at * track.len, k.s)) < 1.9 && Math.abs(swingAt(x, ms) - k.lat) < x.r + KART_R * 0.6) {
    // It takes you along the way it swings.
    const way = Math.sign(swingAt(x, ms + 30) - swingAt(x, ms)) || 1, p = track.spotAt(k.s)
    spinOut(k, 0.8)
    k.v *= 0.6
    k.kx -= p.tz * way * 17
    k.kz += p.tx * way * 17
    out.push('swung')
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
    case 'vat':
      if (k.star > 0 || !within(track, k.s, x.at, x.len) || x.planks.some((p) => Math.abs(p.lat - k.lat) < p.w / 2)) break
      fall(k, 0.2)
      out.push('fall')
  }
}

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
        if (d > 0 && meet < reach) out.push({ s: k.s + meet, lat: o.lat, w: x.r + 1.8 })
      }
    if (x.kind === 'pendulum') {
      const d = track.gapS(k.s, x.at * len)
      if (d > 0 && d < reach) out.push({ s: k.s + d, lat: swingAt(x, ms + (d / Math.max(10, k.v)) * 1000), w: x.r + 2 })
    }
  }
  return out
}

/** Where a bot should steer, given where it would like to. */
export function aim(track: Track, k: Kart, lat: number, ms: number): number {
  const gap = (f: number) => track.gapS(k.s, f * track.len), then = (d: number) => ms + (Math.max(0, d) / Math.max(10, k.v)) * 1000
  for (const x of track.def.specials)
    switch (x.kind) {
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
