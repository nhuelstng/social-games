// A course as plain numbers, shared by physics, bots, items and the 3D scene.
// Every map is a MapDef (see maps/); Track turns it into something to drive on.
// Right-hand side is positive `lat`; a yaw of 0 looks along +z.

import type { Special } from './special'

/** Half the width of the road. The same everywhere, so karts and items feel the same on every map. */
export const HALF = 8
/** Grass between the road and the fence. */
export const VERGE = 2.4
const N = 1200

export interface MapDef {
  id: string
  name: string
  note: string
  /** Centre line as a closed loop of [x, height, z]; the finish line is at the first point. Metres after `scale`. */
  points: [number, number, number][]
  scale?: number
  // Everything below is placed by `at`: how far round the lap, 0 … 1.
  /** Ramps: rise over `len` metres to `h`, then end in mid-air. `kick` throws you up at that speed (m/s, 3 without). */
  ramps: { at: number; len: number; h: number; kick?: number }[]
  /** Rows of item boxes across the road. */
  boxes: number[]
  /** Trails of six flowers. */
  flowers: number[]
  /** Somebody who wanders across the road and has right of way. */
  crossing?: { from: number; every: number; count: number }
  /** The one thing no other course has. */
  special: Special
}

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

export class Track {
  readonly n = N
  readonly len: number
  readonly x = new Float32Array(N)
  readonly y = new Float32Array(N)
  readonly z = new Float32Array(N)
  readonly tx = new Float32Array(N)
  readonly tz = new Float32Array(N)
  /** Curvature, 1/m. Positive bends right. */
  readonly k = new Float32Array(N)
  /** Height change per metre. */
  readonly slope = new Float32Array(N)
  readonly boxes: Place[]
  readonly flowers: Place[]
  /** How many are crossing the road. */
  readonly crossers: number

  constructor(readonly def: MapDef) {
    const pts = def.points.map((p) => p.map((c) => c * (def.scale ?? 1)) as P)
    const M = 6000
    const raw = Array.from({ length: M + 1 }, (_, i) => spline(pts, (i / M) * pts.length))
    const acc = [0]
    for (let i = 1; i <= M; i++) acc.push(acc[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][2] - raw[i - 1][2]))
    const len = (this.len = acc[M])
    for (let i = 0, j = 0; i < N; i++) {
      const s = (i / N) * len
      while (acc[j + 1] < s) j++
      const w = (s - acc[j]) / (acc[j + 1] - acc[j] || 1)
      this.x[i] = raw[j][0] + (raw[j + 1][0] - raw[j][0]) * w
      this.y[i] = raw[j][1] + (raw[j + 1][1] - raw[j][1]) * w
      this.z[i] = raw[j][2] + (raw[j + 1][2] - raw[j][2]) * w
    }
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
    this.boxes = def.boxes.flatMap((f) => [-5.6, -2.8, 0, 2.8, 5.6].map((lat) => ({ s: f * len, lat })))
    this.flowers = def.flowers.flatMap((f, g) => Array.from({ length: 6 }, (_, i) => ({ s: this.wrapS(f * len + i * 4.2), lat: Math.sin(i * 0.55 + g * 2.1) * 4.6 })))
    this.crossers = def.crossing?.count ?? 0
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
  /** Height a ramp adds to the road. */
  rampAt(s: number): number {
    for (const r of this.def.ramps) {
      const u = (this.wrapS(s) - r.at * this.len) / r.len
      if (u > 0 && u < 1) return r.h * u * u * (3 - 2 * u) * (0.35 + 0.65 * u)
    }
    return 0
  }
  /** Upward speed for whoever has just left the ramp behind `s`. */
  kickAt(s: number): number {
    const r = this.def.ramps.find((r) => Math.abs(this.gapS(r.at * this.len + r.len, s)) < 4)
    return r?.kick ?? 3
  }
  spotAt(s: number, lat = 0): Spot {
    const f = (this.wrapS(s) / this.len) * N, i = Math.floor(f) % N, j = (i + 1) % N, w = f - Math.floor(f), v = 1 - w
    const tx0 = this.tx[i] * v + this.tx[j] * w, tz0 = this.tz[i] * v + this.tz[j] * w, l = Math.hypot(tx0, tz0), tx = tx0 / l, tz = tz0 / l
    return {
      x: this.x[i] * v + this.x[j] * w - tz * lat,
      y: this.y[i] * v + this.y[j] * w + this.rampAt(s),
      z: this.z[i] * v + this.z[j] * w + tx * lat,
      tx,
      tz,
      k: this.k[i] * v + this.k[j] * w,
      slope: this.slope[i] * v + this.slope[j] * w,
    }
  }
  /** Spot by share of the lap. */
  at(f: number, lat = 0) {
    return this.spotAt(f * this.len, lat)
  }
  /** Road coordinates of a point. `hint` is a nearby s; without it the whole course is searched. */
  locate(x: number, z: number, hint?: number): Place {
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
    const dx = x - this.x[best], dz = z - this.z[best]
    const along = dx * this.tx[best] + dz * this.tz[best]
    return { s: this.wrapS((best / N) * this.len + along), lat: -dx * this.tz[best] + dz * this.tx[best] }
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
