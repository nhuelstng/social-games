// What makes a course special: every map has exactly one of these at one place.
// They run inside the driving step on each device and depend on nothing but the
// kart and the race time, so everybody sees the same without a word on the wire.
import { boost, type Kart, type Moment, spinOut } from './physics'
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
export type SpecialMoment = 'bounce' | 'surf' | 'disc' | 'telemark' | 'cheese' | 'splash' | 'fished' | 'crunch' | 'thump'

const SOAK_S = 1.5
/** How much smaller than the hole a kart has to be. */
const RIND = 0.9
const nearest = <T>(list: T[], lat: (x: T) => number, to: number) => list.reduce((a, b) => (Math.abs(lat(b) - to) < Math.abs(lat(a) - to) ? b : a))

export const crest = (ms: number) => Math.sin((ms / 1000) * 0.8) * 4.8
/** 0 … 1 through the jaw's round; it is shut from 0 to `shut`. */
export const bite = (j: { every: number; lats: number[] }, lane: number, ms: number) => (((ms / 1000 / j.every + lane / j.lats.length) % 1) + 1) % 1
/** 0 … 1 through the fist's round; it comes down at 0. */
export const swing = (f: { every: number }, ms: number) => (((ms / 1000 / f.every) % 1) + 1) % 1

const within = (track: Track, s: number, from: number, metres: number) => track.wrapS(s - from * track.len) < metres

export const onIce = (track: Track, k: Kart) => {
  const { special: x } = track.def
  return x.kind === 'ice' && !k.air && within(track, k.s, x.from, (x.to - x.from) * track.len)
}
export const gravity = (track: Track, s: number) => {
  const { special: x } = track.def
  return x.kind === 'float' && within(track, s, x.from, (x.to - x.from) * track.len) ? x.g : 1
}

/** Moving ground. Before the kart is located. */
export function carry(k: Kart, track: Track, ms: number, dt: number, out: Moment[]) {
  const { special: x } = track.def
  if (k.air) return
  if (x.kind === 'stream' && within(track, k.s, x.at, x.len)) {
    const p = track.spotAt(k.s)
    k.x -= p.tz * x.push * dt
    k.z += p.tx * x.push * dt
    if (k.boost <= 0 && k.v > 8 && Math.abs(k.lat - crest(ms)) < 2.2) boost(k, 1.2, 1.36), out.push('surf')
  }
  if (x.kind === 'disc') {
    const c = track.at(x.at), dx = k.x - c.x, dz = k.z - c.z, d = Math.hypot(dx, dz)
    if (d > x.r) return
    k.x += x.spin * dz * dt
    k.z -= x.spin * dx * dt
    k.dir += x.spin * 0.25 * dt
    // Thrown off on the side that turns your way.
    if (d > x.r - 1 && track.gapS(x.at * track.len, k.s) > 0 && k.lat * x.spin > 3 && k.boost <= 0) boost(k, 0.9, 1.34), out.push('disc')
  }
}

/** Things to run into between two places on the road. Returns where the kart ends up. */
export function block(k: Kart, track: Track, to: { s: number; lat: number }, ms: number, out: Moment[]): { s: number; lat: number } {
  const { special: x } = track.def
  const crossed = (f: number, off: number) => track.gapS(k.s, f * track.len - off) >= 0 && track.gapS(to.s, f * track.len - off) < 0
  if (k.star > 0) return to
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
  return to
}

/** What the road does to whoever has just been put on it. `landed`: this very moment. */
export function touch(k: Kart, track: Track, ms: number, dt: number, landed: boolean, out: Moment[]) {
  const { special: x } = track.def
  if (k.air) return
  const up = (vy: number, m: SpecialMoment) => {
    k.air = true
    k.vy = vy
    out.push(m)
  }
  switch (x.kind) {
    case 'hay':
      if (x.lats.some((lat) => track.near(k, { s: x.at * track.len, lat }, x.r))) k.v = Math.max(k.v, 12), up(x.up, 'bounce')
      break
    case 'kpoint':
      if (landed && within(track, k.s, x.at, x.len)) boost(k, 1.3, 1.36), out.push('telemark')
      break
    case 'fist': {
      if (!within(track, k.s, x.from, (x.to - x.from) * track.len) || Math.floor(ms / 1000 / x.every) === Math.floor((ms / 1000 - dt) / x.every)) break
      // Highest right where it lands.
      const off = Math.abs(track.gapS(((x.from + x.to) / 2) * track.len, k.s)) / (((x.to - x.from) / 2) * track.len)
      up(11 - 5 * off, 'thump')
      break
    }
    case 'vat':
      if (k.star > 0 || !within(track, k.s, x.at, x.len) || x.planks.some((p) => Math.abs(p.lat - k.lat) < p.w / 2)) break
      Object.assign(k, { sunk: SOAK_S, v: 0, kx: 0, kz: 0, drift: 0, charge: 0, boost: 0, spin: 0, trick: false })
      up(0, 'splash')
  }
}

/** Swimming in beer. True while the kart is still in there. */
export function soak(k: Kart, track: Track, dt: number, out: Moment[]): boolean {
  const { special: x } = track.def
  if (k.sunk <= 0 || x.kind !== 'vat') return false
  k.sunk -= dt
  k.y += (track.spotAt(k.s).y - 1.5 - k.y) * Math.min(1, dt * 5)
  if (k.sunk > 0) return true
  // Fished out in front of the plank they were nearest to.
  const s = track.wrapS(x.at * track.len - 7), { lat } = nearest(x.planks, (p) => p.lat, k.lat), p = track.spotAt(s, lat)
  Object.assign(k, { x: p.x, y: p.y, z: p.z, s, lat, dir: Math.atan2(p.tx, p.tz), slip: 0, v: 9, vy: 0, air: false, sunk: 0 })
  out.push('fished')
  return true
}

/** Where a bot should steer, given where it would like to. */
export function aim(track: Track, k: Kart, lat: number, ms: number): number {
  const { special: x } = track.def
  const gap = (f: number) => track.gapS(k.s, f * track.len), then = (d: number) => ms + (Math.max(0, d) / Math.max(10, k.v)) * 1000
  switch (x.kind) {
    case 'cheese': {
      const next = x.walls.find((w) => gap(w.at) > -1 && gap(w.at) < 55)
      return next ? nearest(next.holes, (h) => h.lat, k.lat).lat : lat
    }
    case 'vat':
      return gap(x.at) < 60 && gap(x.at) > -x.len ? nearest(x.planks, (p) => p.lat, k.lat).lat : lat
    case 'jaws': {
      const d = gap(x.at)
      if (d < 0 || d > 60) return lat
      const open = x.lats.filter((_, i) => [-250, 0, 250].every((e) => bite(x, i, then(d) + e) >= x.shut))
      return open.length ? nearest(open, (l) => l, k.lat) : lat
    }
    case 'stream':
      return gap(x.at) < 50 && gap(x.at) > -x.len ? crest(then(gap(x.at) + x.len / 2)) : lat
    case 'disc':
      return Math.abs(gap(x.at)) < 45 && gap(x.at) > -x.r ? Math.sign(x.spin) * 4.6 : lat
  }
  return lat
}
