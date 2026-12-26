// A course as plain numbers, shared by physics, bots, items and the 3D scene.
// Every map is a MapDef (see maps/); Track turns it into something to drive on.
// Right-hand side is positive `lat`; a yaw of 0 looks along +z.

import type { Special } from './special'

/** Half the width of the road. The same everywhere, so karts and items feel the same on every map. */
export const HALF = 8
/** Grass between the road and the fence. */
export const VERGE = 2.4
/** Distance of the fence from the middle, wherever a map doesn't move it. */
export const FENCE = HALF + VERGE
/** Samples along the middle line: this many, or one every `STEP` metres on a long course. */
const SAMPLES = 1200
const STEP = 1.6
/** Metres to either side over which kinks in the middle line are rounded. */
const ROUND = 12
/** Metres over which the fence moves out and back in. */
const TAPER = 18
/** Metres one road has to be above another where they cross: a kart in mid-air, and the camera above it. */
export const CLEAR = 7.5

/** No fence here: whoever crosses the edge falls. `side` 0 means both. */
export interface Open {
  from: number
  to: number
  side: -1 | 0 | 1
  /** Metres down to the bottom, or to the water. */
  deep: number
  wet?: boolean
}
/** A piece of rough land beside the road that belongs to the course: the fence stands `w` metres out. Slow, but shorter. */
export interface Wide {
  from: number
  to: number
  side: -1 | 1
  w: number
}
/** Slow ground on the road, `lat` from left to right. */
export interface Soft {
  from: number
  to: number
  lat: [number, number]
}
/** Hole in the road, `len` metres long and `w` wide. */
export interface Hole {
  at: number
  len: number
  lat: number
  w: number
}

/**
 * A second road that leaves the first one, runs beside it and comes back. It shares the
 * lap with the main road: its places are the same `s` at a bigger `lat`, so laps, ranking
 * and items need no idea of it.
 */
export interface Fork {
  from: number
  to: number
  side: -1 | 1
  /** Metres from the middle of one road to the middle of the other, once they are apart. */
  off: number
  /** Half its width. */
  w: number
  /** How far it climbs above the main road, or dips below it. */
  rise?: number
  /** Nothing between the two but a drop. */
  gap?: { deep: number; wet?: boolean }
  /** Share of the bots that take it, 0.4 without. */
  bots?: number
}
/** The fork at one place along the lap, distances counted towards its side. */
export interface Branch {
  fork: Fork
  /** Middle of the side road, and its height above the main road. */
  mid: number
  up: number
  /** The strip between the two roads. Empty where they still are one. */
  island: [number, number] | null
}
/** The road somebody is on: from fence to fence, and the drop where there is none. */
export interface Lane {
  lo: number
  hi: number
  left?: Drop
  right?: Drop
  /** On the side road of this fork. */
  branch?: Branch
}
export type Drop = { deep: number; wet?: boolean }
/** Where the course runs across itself at the same height. `a` and `b` are the metres along the lap where it does. */
export interface Cross {
  a: number
  b: number
  x: number
  y: number
  z: number
}

/** How hard a course is: one road and a joke or two; something to look out for all the time; several roads at once. */
export type Level = 'simple' | 'medium' | 'complex'

export interface MapDef {
  id: string
  name: string
  note: string
  level: Level
  /** Centre line as a closed loop of [x, height, z]; the finish line is at the first point. Metres after `scale`. */
  points: [number, number, number][]
  scale?: number
  // Everything below is placed by `at`: how far round the lap, 0 … 1.
  /** Ramps: rise over `len` metres to `h`, then end in mid-air. `kick` throws you up at that speed (m/s, 3 without). */
  ramps: { at: number; len: number; h: number; kick?: number; /** Only on the side road of a fork, `-1` or `1` to pick one of two; without it only on the main one. */ fork?: true | -1 | 1 }[]
  /** Rows of item boxes across the road; with a `lat`, three around that. */
  boxes: (number | [at: number, lat: number])[]
  /** Trails of six flowers, around `lat`. */
  flowers: (number | [at: number, lat: number])[]
  /** Somebody who wanders across the road and has right of way. */
  crossing?: { from: number; every: number; count: number }
  open?: Open[]
  wide?: Wide[]
  soft?: Soft[]
  holes?: Hole[]
  /** One on each side at the same place makes three roads. */
  forks?: Fork[]
  /** Here the road stands on pillars and the land below does as it likes. Wherever the course crosses itself, the upper road needs one. */
  bridges?: { from: number; to: number }[]
  /** What happens on this course. The first one is what it is known for; no other course may start with the same. */
  specials: Special[]
}

/** Metres a fork takes to swing out, and then to get to its height. */
const swing = (f: Fork) => 30 + (f.off - HALF) * 2
const CLIMB = 60

type P = [number, number, number]
function spline(pts: P[], t: number): P {
  const n = pts.length
  const i = Math.floor(t) % n
  const u = t - Math.floor(t)
  const p = [-1, 0, 1, 2].map((d) => pts[(i + d + n) % n])
  // Centripetal Catmull-Rom: no loops or overshoot in the hairpins.
  const d = (a: P, b: P) => Math.max(1e-4, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])) ** 0.5
  const t1 = d(p[0], p[1]), t2 = t1 + d(p[1], p[2]), t3 = t2 + d(p[2], p[3]), q = t1 + u * (t2 - t1)
  const mix = (a: P, b: P, ta: number, tb: number): P => {
    const w = (q - ta) / (tb - ta)
    return [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w, a[2] + (b[2] - a[2]) * w]
  }
  const a1 = mix(p[0], p[1], 0, t1), a2 = mix(p[1], p[2], t1, t2), a3 = mix(p[2], p[3], t2, t3)
  return mix(mix(a1, a2, 0, t2), mix(a2, a3, t1, t3), t1, t2)
}

export interface Spot {
  x: number
  y: number
  z: number
  tx: number
  tz: number
  k: number
  slope: number
}
export interface Place {
  s: number
  lat: number
}

/** `n` points evenly spaced along a closed line (the last point is the first again), and its length. */
function spread(line: P[], n: number): { pts: P[]; len: number } {
  const acc = [0]
  for (let i = 1; i < line.length; i++) acc.push(acc[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][2] - line[i - 1][2]))
  const len = acc[line.length - 1], pts: P[] = []
  for (let i = 0, j = 0; i < n; i++) {
    const s = (i / n) * len
    while (acc[j + 1] < s) j++
    const w = (s - acc[j]) / (acc[j + 1] - acc[j] || 1)
    pts.push(line[j].map((c, q) => c + (line[j + 1][q] - c) * w) as P)
  }
  return { pts, len }
}

export class Track {
  readonly n: number
  readonly len: number
  readonly x: Float32Array
  readonly y: Float32Array
  readonly z: Float32Array
  readonly tx: Float32Array
  readonly tz: Float32Array
  /** Curvature, 1/m. Positive bends right. */
  readonly k: Float32Array
  /** Height change per metre. */
  readonly slope: Float32Array
  readonly boxes: Place[]
  readonly flowers: Place[]
  /** How many are crossing the road. */
  readonly crossers: number
  /** Level crossings with itself. */
  readonly crossings: Cross[]

  constructor(readonly def: MapDef) {
    const pts = def.points.map((p) => p.map((c) => c * (def.scale ?? 1)) as P)
    const M = 6000
    const raw = Array.from({ length: M + 1 }, (_, i) => spline(pts, (i / M) * pts.length))
    const N = (this.n = Math.max(SAMPLES, Math.ceil(spread(raw, 1).len / STEP)))
    ;[this.x, this.y, this.z, this.tx, this.tz, this.k, this.slope] = Array.from({ length: 7 }, () => new Float32Array(N))
    // The spline has a kink at every point it goes through. Rounded over a few metres, the bends steer
    // evenly and the inside of a tight one stays in order.
    const { pts: even, len: long } = spread(raw, N), near = Math.round((ROUND / long) * N)
    const soft = even.map((p, i): P => {
      let x = 0, z = 0, sum = 0
      for (let j = -near; j <= near; j++) {
        const q = even[(i + j + N) % N], w = near + 1 - Math.abs(j)
        ;(x += q[0] * w), (z += q[2] * w), (sum += w)
      }
      return [x / sum, p[1], z / sum]
    })
    const { pts: line, len } = spread([...soft, soft[0]], N)
    this.len = len
    line.forEach((p, i) => ((this.x[i] = p[0]), (this.y[i] = p[1]), (this.z[i] = p[2])))
    this.crossings = this.meets()
    this.level()
    const at = (i: number) => (i + N) % N
    const ds = len / N
    for (let i = 0; i < N; i++) {
      const dx = this.x[at(i + 1)] - this.x[at(i - 1)], dz = this.z[at(i + 1)] - this.z[at(i - 1)], l = Math.hypot(dx, dz)
      this.tx[i] = dx / l
      this.tz[i] = dz / l
      this.slope[i] = (this.y[at(i + 1)] - this.y[at(i - 1)]) / (2 * ds)
    }
    const { tx, tz } = this
    const bend = Float32Array.from({ length: N }, (_, i) => {
      const a = at(i - 4), b = at(i + 4)
      return Math.atan2(tx[a] * tz[b] - tz[a] * tx[b], tx[a] * tx[b] + tz[a] * tz[b]) / (8 * ds)
    })
    for (let i = 0; i < N; i++) {
      let sum = 0
      for (let j = -8; j <= 8; j++) sum += bend[at(i + j)]
      this.k[i] = sum / 17
    }
    this.boxes = def.boxes.flatMap((b) => (typeof b === 'number' ? [-5.6, -2.8, 0, 2.8, 5.6].map((lat) => ({ s: b * len, lat })) : [-2.6, 0, 2.6].map((d) => ({ s: b[0] * len, lat: b[1] + d }))))
    this.flowers = def.flowers.flatMap((f, g) => {
      const [at, mid, sway] = typeof f === 'number' ? [f, 0, 4.6] : [...f, 1.8]
      return Array.from({ length: 6 }, (_, i) => ({ s: this.wrapS(at * len + i * 4.2), lat: mid + Math.sin(i * 0.55 + g * 2.1) * sway }))
    })
    this.crossers = def.crossing?.count ?? 0
  }
  private meets(): Cross[] {
    const { n: N, x, y, z } = this, step = 6, out: Cross[] = [], m = this.len / N
    for (let i = 0; i < N; i += step)
      for (let j = i + step * 6; j < N; j += step) {
        // Too far apart to meet for a while.
        const d = Math.abs(x[i] - x[j]) + Math.abs(z[i] - z[j])
        if (d > 60) {
          j += Math.floor((d - 60) / 1.5 / m / step) * step
          continue
        }
        const i2 = (i + step) % N, j2 = (j + step) % N, ax = x[i2] - x[i], az = z[i2] - z[i], bx = x[j2] - x[j], bz = z[j2] - z[j], det = ax * bz - az * bx
        if (Math.abs(det) < 1e-6) continue
        const u = ((x[j] - x[i]) * bz - (z[j] - z[i]) * bx) / det, v = ((x[j] - x[i]) * az - (z[j] - z[i]) * ax) / det
        if (u < 0 || u >= 1 || v < 0 || v >= 1 || Math.abs(y[i] - y[j]) > 1.5 || Math.abs(this.gapS(i * m, j * m)) < 60) continue
        out.push({ a: (i + u * step) * m, b: (j + v * step) * m, x: x[i] + ax * u, y: (y[i] + y[j]) / 2, z: z[i] + az * u })
      }
    return out
  }
  /** Two roads that lean different ways can't share a surface: where they meet, both are flat. */
  private level() {
    const { n: N, y } = this, m = this.len / N, reach = Math.ceil(45 / m)
    for (const c of this.crossings) for (const s of [c.a, c.b]) {
      const mid = Math.round(s / m)
      for (let j = -reach; j <= reach; j++) {
        const i = (mid + j + N) % N, u = Math.min(1, Math.max(0, (45 - Math.abs(j) * m) / 31))
        y[i] += (c.y - y[i]) * u * u * (3 - 2 * u)
      }
    }
  }
  /** The other road runs across this one here, `more` metres further than its fences. */
  crossAt(s: number, more = 0): boolean {
    return this.crossings.some((c) => Math.min(Math.abs(this.gapS(c.a, s)), Math.abs(this.gapS(c.b, s))) < FENCE + 1.5 + more)
  }

  wrapS(s: number) {
    return ((s % this.len) + this.len) % this.len
  }
  /** Signed distance from a to b along the road, the short way round. */
  gapS(a: number, b: number) {
    const d = this.wrapS(b - a)
    return d > this.len / 2 ? d - this.len : d
  }
  /** Distance driven since the start line, for ranking. */
  progress(k: { lap: number; s: number }) {
    return (k.lap - 1) * this.len + k.s
  }
  near(k: Place, p: Place, r: number) {
    return Math.abs(k.lat - p.lat) < r && Math.abs(this.gapS(p.s, k.s)) < r
  }
  /** Metres past `from`, or -1 outside the stretch. */
  private into(x: { from: number; to: number }, s: number) {
    const d = this.wrapS(s - x.from * this.len)
    return d < (x.to - x.from) * this.len ? d : -1
  }
  private inside(x: { from: number; to: number }, s: number) {
    return this.into(x, s) >= 0
  }
  /** The fork beside this place, if there is one. With a `lat`, only one on that side. */
  branchAt(s: number, lat = 0): Branch | undefined {
    for (const fork of this.def.forks ?? []) {
      if (fork.side * lat < 0) continue
      const d = this.into(fork, s)
      if (d < 0) continue
      const { off, w } = fork, long = (fork.to - fork.from) * this.len, t = Math.min(d, long - d), turn = swing(fork), ease = (u: number) => (u = Math.max(0, Math.min(1, u))) * u * (3 - 2 * u)
      const mid = HALF - w + (off - HALF + w) * ease(t / turn), gap = mid - w - HALF, verge = Math.min(VERGE, gap * 0.3)
      return { fork, mid, up: (fork.rise ?? 0) * ease((t - turn) / Math.min(CLIMB, long / 2 - turn)), island: gap > 1.2 ? [HALF + verge, mid - w - verge] : null }
    }
  }
  /** Every fork beside this place: none, one, or one on each side. */
  forksAt(s: number): Fork[] {
    return this.def.forks?.filter((f) => this.inside(f, s)) ?? []
  }
  /** The road under `lat`: which of the two at a fork, and how far it reaches. */
  laneAt(s: number, lat: number): Lane {
    const main: Lane = { lo: -this.edge(s, -1), hi: this.edge(s, 1), left: this.openAt(s, -1), right: this.openAt(s, 1) }
    if (!this.def.forks) return main
    for (const side of [-1, 1]) {
      const branch = this.branchAt(s, side)
      if (!branch?.island) continue
      const { gap } = branch.fork, [a, b] = branch.island, there = lat * side > (a + b) / 2
      if (side > 0) {
        if (there) return { lo: b, hi: main.hi, left: gap, right: main.right, branch }
        ;(main.hi = a), (main.right = gap)
      } else {
        if (there) return { lo: main.lo, hi: -b, left: main.left, right: gap, branch }
        ;(main.lo = -a), (main.left = gap)
      }
    }
    return main
  }
  /** Which way the edge of the road runs at a place: along the road, or out to where a fork goes. */
  along(s: number, lat: number): number {
    const p = this.spotAt(s), straight = Math.atan2(p.tx, p.tz), b = this.branchAt(s, lat)
    if (!b || lat * b.fork.side <= 0 || (b.island && lat * b.fork.side < b.island[1] - 0.5)) return straight
    const next = this.branchAt(s + 1, lat)
    return next ? straight - Math.atan((next.mid - b.mid) * b.fork.side) : straight
  }
  /** What the wheels are on. */
  groundAt(s: number, lat: number): 'road' | 'grass' | 'wild' {
    const b = this.branchAt(s, lat), q = b ? lat * b.fork.side : 0
    if (b && q > 0 && q < b.mid + b.fork.w && (!b.island || q < HALF || q > b.mid - b.fork.w)) return 'road'
    if (b && q > 0) return q < HALF ? 'road' : 'grass'
    return Math.abs(lat) <= HALF ? 'road' : Math.abs(lat) <= FENCE ? 'grass' : 'wild'
  }
  /** The road here is a bridge. */
  bridgeAt(s: number): boolean {
    return !!this.def.bridges?.some((b) => this.inside(b, s))
  }
  /** How far out the outermost fence stands on the side of `lat`. */
  edge(s: number, lat: number): number {
    let e = FENCE
    const b = this.branchAt(s, lat)
    if (b && b.fork.side * lat > 0) e = Math.max(e, b.mid + b.fork.w + VERGE)
    for (const w of this.def.wide ?? []) {
      const d = w.side * lat > 0 ? this.into(w, s) : -1
      if (d < 0) continue
      const u = Math.min(1, Math.min(d, (w.to - w.from) * this.len - d) / TAPER)
      e = Math.max(e, FENCE + (w.w - FENCE) * u * u * (3 - 2 * u))
    }
    return e
  }
  /** The drop beside the road on the side of `lat`, if there is no fence. */
  openAt(s: number, lat: number): Open | undefined {
    return this.def.open?.find((o) => o.side * lat >= 0 && this.into(o, s) >= 0)
  }
  /** What is down there for somebody who has left the road at this place. */
  dropAt(s: number, lat: number): Drop | undefined {
    const b = this.branchAt(s, lat), q = b ? lat * b.fork.side : 0
    if (b?.island && b.fork.gap && q > b.island[0] - 1 && q < b.island[1] + 1) return b.fork.gap
    return Math.abs(lat) > HALF ? this.openAt(s, lat) : undefined
  }
  softAt(s: number, lat: number): boolean {
    return !!this.def.soft?.some((p) => lat > p.lat[0] && lat < p.lat[1] && this.into(p, s) >= 0)
  }
  /** The hole under somebody at this place, `r` metres smaller all round than it looks. */
  holeAt(s: number, lat: number, r = 0): Hole | undefined {
    return this.def.holes?.find((h) => ((lat - h.lat) / (h.w / 2 - r)) ** 2 + (this.gapS(h.at * this.len + h.len / 2, s) / (h.len / 2 - r)) ** 2 < 1)
  }
  /** Height a ramp adds to the road. */
  rampAt(s: number, lat = 0): number {
    for (const r of this.def.ramps) {
      const u = (this.wrapS(s) - r.at * this.len) / r.len
      if (u > 0 && u < 1 && this.onIt(r, s, lat)) return r.h * u * u * (3 - 2 * u) * (0.35 + 0.65 * u)
    }
    return 0
  }
  /** Is a ramp on the road that `lat` belongs to? */
  private onIt(r: { fork?: true | -1 | 1 }, s: number, lat: number) {
    return !!r.fork === this.offMain(s, lat) && (typeof r.fork !== 'number' || r.fork * lat > 0)
  }
  /** On the side road of a fork. */
  offMain(s: number, lat: number): boolean {
    return Math.abs(lat) > HALF && !!this.laneAt(s, lat).branch
  }
  /** Upward speed for whoever has just left the ramp behind `s`. */
  kickAt(s: number, lat = 0): number {
    const r = this.def.ramps.find((r) => Math.abs(this.gapS(r.at * this.len + r.len, s)) < 4 && this.onIt(r, s, lat))
    return r?.kick ?? 3
  }
  spotAt(s: number, lat = 0): Spot {
    const { n: N } = this, f = (this.wrapS(s) / this.len) * N, i = Math.floor(f) % N, j = (i + 1) % N, w = f - Math.floor(f), v = 1 - w
    const tx0 = this.tx[i] * v + this.tx[j] * w, tz0 = this.tz[i] * v + this.tz[j] * w, l = Math.hypot(tx0, tz0), tx = tx0 / l, tz = tz0 / l
    return {
      x: this.x[i] * v + this.x[j] * w - tz * lat,
      y: this.y[i] * v + this.y[j] * w + this.rampAt(s, lat) + this.climb(s, lat),
      z: this.z[i] * v + this.z[j] * w + tx * lat,
      tx,
      tz,
      k: this.k[i] * v + this.k[j] * w,
      slope: this.slope[i] * v + this.slope[j] * w + (Math.abs(lat) > HALF && this.def.forks ? this.climb(s + 0.5, lat) - this.climb(s - 0.5, lat) : 0),
    }
  }
  /** How far the side road of a fork is above the main one; in between, the bank from one to the other. */
  private climb(s: number, lat: number): number {
    if (Math.abs(lat) <= HALF || !this.def.forks) return 0
    const b = this.branchAt(s, lat)
    if (!b?.island || !b.up) return 0
    const [from, to] = b.island
    return b.up * Math.max(0, Math.min(1, (lat * b.fork.side - from) / (to - from)))
  }
  /** Spot by share of the lap. */
  at(f: number, lat = 0) {
    return this.spotAt(f * this.len, lat)
  }
  /** Road coordinates of a point. `hint` is a nearby s; without it the whole course is searched. */
  locate(x: number, z: number, hint?: number): Place {
    const { n: N } = this
    let best = 0, bd = Infinity
    const scan = (from: number, to: number, step: number) => {
      for (let q = from; q <= to; q += step) {
        const i = ((q % N) + N) % N, dx = this.x[i] - x, dz = this.z[i] - z, d = dx * dx + dz * dz
        if (d < bd) (bd = d), (best = i)
      }
    }
    if (hint === undefined) scan(0, N - 1, 4), scan(best - 4, best + 4, 1)
    else {
      const h = Math.round((this.wrapS(hint) / this.len) * N)
      scan(h - 14, h + 14, 1)
    }
    return this.seen(best, x, z)
  }
  private seen(i: number, x: number, z: number): Place {
    const dx = x - this.x[i], dz = z - this.z[i], along = dx * this.tx[i] + dz * this.tz[i]
    return { s: this.wrapS((i / this.n) * this.len + along), lat: -dx * this.tz[i] + dz * this.tx[i] }
  }
  /** Every stretch of road within `r` metres of a point, nearest first. More than one where the course passes or crosses itself. */
  around(x: number, z: number, r: number): (Place & { d: number })[] {
    const { n: N } = this, step = 4, ds = this.len / N, out: (Place & { d: number })[] = []
    const far = (i: number) => {
      const q = (i + N) % N, dx = this.x[q] - x, dz = this.z[q] - z
      return Math.sqrt(dx * dx + dz * dz)
    }
    for (let i = 0; i < N; i += step) {
      const b = far(i)
      // Too far away for the next few metres of road to matter.
      if (b > r + 8) {
        i += Math.floor((b - r - 8) / ds / step) * step
        continue
      }
      if (b >= far(i - step) || b > far(i + step)) continue
      let best = i, bd = b
      for (let q = i - step + 1; q < i + step; q++) {
        const d = far(q)
        if (d < bd) (bd = d), (best = q)
      }
      if (bd < r) out.push({ ...this.seen((best + N) % N, x, z), d: bd })
    }
    return out.sort((p, q) => p.d - q.d)
  }
  /** Whoever crosses the road ambles along by race time alone, the same on every device. */
  crosser(i: number, ms: number) {
    const c = this.def.crossing!
    const f = c.from + i * c.every, ph = (ms / 1000) * (0.16 + i * 0.013) + i * 1.9, lat = Math.sin(ph) * (HALF + 0.5)
    return { s: f * this.len, lat, facing: Math.cos(ph) >= 0 ? 1 : -1 }
  }
  allCrossers(ms: number) {
    return Array.from({ length: this.crossers }, (_, i) => this.crosser(i, ms))
  }
}
