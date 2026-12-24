// The course as plain numbers, shared by physics, bots, items and the 3D scene.
// Right-hand side is positive `lat`; a yaw of 0 looks along +z.

const POINTS: [number, number, number][] = [
  [0, 0, 62], [-50, 0, 64], [-96, 2, 46], [-112, 6, 6], [-80, 11, -22], [-98, 16, -62], [-58, 20, -96], [-6, 17, -82],
  [12, 13, -46], [46, 10, -42], [72, 8, -82], [114, 4, -62], [110, 2, -10], [80, 1, 18], [86, 0, 50], [45, 0, 66],
]
const SCALE = 1.4
export const HALF = 8
/** Grass between the road and the fence. */
export const VERGE = 2.4
const N = 1200

export interface Course {
  n: number
  len: number
  x: Float32Array
  y: Float32Array
  z: Float32Array
  tx: Float32Array
  tz: Float32Array
  /** Curvature, 1/m. Positive bends right. */
  k: Float32Array
  /** Height change per metre. */
  slope: Float32Array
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

/** Wooden ramp behind the barn: rises, then ends in mid-air. */
export const RAMP = { from: 0.662, len: 11, h: 1.9 }

function build(): Course {
  const pts = POINTS.map((p) => p.map((c) => c * SCALE) as P)
  const M = 6000
  const raw = Array.from({ length: M + 1 }, (_, i) => spline(pts, (i / M) * pts.length))
  const acc = [0]
  for (let i = 1; i <= M; i++) acc.push(acc[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][2] - raw[i - 1][2]))
  const len = acc[M]
  const c: Course = { n: N, len, x: new Float32Array(N), y: new Float32Array(N), z: new Float32Array(N), tx: new Float32Array(N), tz: new Float32Array(N), k: new Float32Array(N), slope: new Float32Array(N) }
  for (let i = 0, j = 0; i < N; i++) {
    const s = (i / N) * len
    while (acc[j + 1] < s) j++
    const w = (s - acc[j]) / (acc[j + 1] - acc[j] || 1)
    c.x[i] = raw[j][0] + (raw[j + 1][0] - raw[j][0]) * w
    c.y[i] = raw[j][1] + (raw[j + 1][1] - raw[j][1]) * w
    c.z[i] = raw[j][2] + (raw[j + 1][2] - raw[j][2]) * w
  }
  const at = (i: number) => (i + N) % N
  const ds = len / N
  for (let i = 0; i < N; i++) {
    const dx = c.x[at(i + 1)] - c.x[at(i - 1)], dz = c.z[at(i + 1)] - c.z[at(i - 1)], l = Math.hypot(dx, dz)
    c.tx[i] = dx / l
    c.tz[i] = dz / l
    c.slope[i] = (c.y[at(i + 1)] - c.y[at(i - 1)]) / (2 * ds)
  }
  const bend = Float32Array.from({ length: N }, (_, i) => {
    const a = at(i - 4), b = at(i + 4)
    return Math.atan2(c.tx[a] * c.tz[b] - c.tz[a] * c.tx[b], c.tx[a] * c.tx[b] + c.tz[a] * c.tz[b]) / (8 * ds)
  })
  for (let i = 0; i < N; i++) {
    let sum = 0
    for (let j = -8; j <= 8; j++) sum += bend[at(i + j)]
    c.k[i] = sum / 17
  }
  return c
}
export const COURSE = build()

export const wrapS = (s: number) => ((s % COURSE.len) + COURSE.len) % COURSE.len
/** Signed distance from a to b along the road, the short way round. */
export const gapS = (a: number, b: number) => {
  const d = wrapS(b - a)
  return d > COURSE.len / 2 ? d - COURSE.len : d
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
export function rampAt(s: number): number {
  const u = (wrapS(s) - RAMP.from * COURSE.len) / RAMP.len
  return u > 0 && u < 1 ? RAMP.h * u * u * (3 - 2 * u) * (0.35 + 0.65 * u) : 0
}
export function spotAt(s: number, lat = 0): Spot {
  const c = COURSE, f = (wrapS(s) / c.len) * c.n, i = Math.floor(f) % c.n, j = (i + 1) % c.n, w = f - Math.floor(f)
  const m = (a: Float32Array) => a[i] + (a[j] - a[i]) * w
  const tx0 = m(c.tx), tz0 = m(c.tz), l = Math.hypot(tx0, tz0), tx = tx0 / l, tz = tz0 / l
  return { x: m(c.x) - tz * lat, y: m(c.y) + rampAt(s), z: m(c.z) + tx * lat, tx, tz, k: m(c.k), slope: m(c.slope) }
}
export const yawAt = (s: number) => {
  const p = spotAt(s)
  return Math.atan2(p.tx, p.tz)
}

/** Road coordinates of a point. `hint` is a nearby s; without it the whole course is searched. */
export function locate(x: number, z: number, hint?: number): { s: number; lat: number } {
  const c = COURSE
  let best = 0, bd = Infinity
  const scan = (from: number, to: number, step: number) => {
    for (let q = from; q <= to; q += step) {
      const i = ((q % c.n) + c.n) % c.n, d = (c.x[i] - x) ** 2 + (c.z[i] - z) ** 2
      if (d < bd) (bd = d), (best = i)
    }
  }
  if (hint === undefined) scan(0, c.n - 1, 4), scan(best - 4, best + 4, 1)
  else {
    const h = Math.round((wrapS(hint) / c.len) * c.n)
    scan(h - 14, h + 14, 1)
  }
  const dx = x - c.x[best], dz = z - c.z[best]
  const along = dx * c.tx[best] + dz * c.tz[best]
  return { s: wrapS((best / c.n) * c.len + along), lat: -dx * c.tz[best] + dz * c.tx[best] }
}

// ---------- things on the road, the same on every device ----------
const row = (f: number, lats: number[]) => lats.map((lat) => ({ s: f * COURSE.len, lat }))
export const BOXES = [0.075, 0.29, 0.5, 0.745, 0.88].flatMap((f) => row(f, [-5.6, -2.8, 0, 2.8, 5.6]))
export const FLOWERS = [0.02, 0.13, 0.2, 0.36, 0.45, 0.57, 0.8, 0.93].flatMap((f, g) =>
  Array.from({ length: 6 }, (_, i) => ({ s: f * COURSE.len + i * 4.2, lat: Math.sin(i * 0.55 + g * 2.1) * 4.6 })),
)
export const COWS = 4
/** Cows amble across the pasture stretch, driven by race time alone. */
export function cowAt(i: number, ms: number) {
  const f = 0.415 + i * 0.014, ph = ms / 1000 * (0.16 + i * 0.013) + i * 1.9, lat = Math.sin(ph) * (HALF + 0.5)
  return { s: f * COURSE.len, lat, facing: Math.cos(ph) >= 0 ? 1 : -1 }
}
