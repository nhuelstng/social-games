// Finding the way: for one person, and for eight metres of pole. The bots walk
// by it, and the tests use it to tell whether a village can be robbed at all.
import { GRIPS, HALF, POLE_R, R, type Spot, type Village } from './village'

/** The usual queue with the cheapest first. */
class Heap {
  private k: number[] = []
  private v: number[] = []
  get size() {
    return this.k.length
  }
  add(key: number, val: number) {
    const { k, v } = this
    let i = k.length
    k.push(key), v.push(val)
    while (i) {
      const up = (i - 1) >> 1
      if (k[up] <= key) break
      ;(k[i] = k[up]), (v[i] = v[up]), (i = up)
    }
    ;(k[i] = key), (v[i] = val)
  }
  pop(): [number, number] {
    const { k, v } = this, top: [number, number] = [k[0], v[0]], key = k.pop()!, val = v.pop()!
    if (k.length) {
      let i = 0
      for (;;) {
        let c = 2 * i + 1
        if (c >= k.length) break
        if (c + 1 < k.length && k[c + 1] < k[c]) c++
        if (k[c] >= key) break
        ;(k[i] = k[c]), (v[i] = v[c]), (i = c)
      }
      ;(k[i] = key), (v[i] = val)
    }
    return top
  }
}

// ---------- on foot ----------

const CELL = 0.5
const AROUND = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]]
interface Grid {
  w: number
  h: number
  free: Uint8Array
  /** Scratch paper for `footpath`, kept so that a night doesn't leave thousands of these to clear away. */
  cost: Float64Array
  back: Int32Array
  dear: Float32Array
}
const grids = new WeakMap<Village, Grid>()
function gridOf(v: Village): Grid {
  let g = grids.get(v)
  if (g) return g
  const w = Math.ceil(v.w / CELL), h = Math.ceil(v.h / CELL), free = new Uint8Array(w * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) free[y * w + x] = +(v.room((x + 0.5) * CELL, (y + 0.5) * CELL, true) > R + 0.03)
  grids.set(v, (g = { w, h, free, cost: new Float64Array(w * h), back: new Int32Array(w * h), dear: new Float32Array(w * h) }))
  return g
}
const cellOf = (g: { w: number; h: number }, p: Spot) =>
  Math.max(0, Math.min(g.h - 1, Math.floor(p.y / CELL))) * g.w + Math.max(0, Math.min(g.w - 1, Math.floor(p.x / CELL)))
/** The nearest cell to stand on. */
function freeCell(g: { w: number; h: number; free: Uint8Array }, p: Spot) {
  const c = cellOf(g, p)
  if (g.free[c]) return c
  let best = -1, bd = 99
  const cx = c % g.w, cy = (c / g.w) | 0
  for (let y = Math.max(0, cy - 4); y <= Math.min(g.h - 1, cy + 4); y++)
    for (let x = Math.max(0, cx - 4); x <= Math.min(g.w - 1, cx + 4); x++) {
      const d = Math.hypot(x - cx, y - cy)
      if (g.free[y * g.w + x] && d < bd) (bd = d), (best = y * g.w + x)
    }
  return best
}

/**
 * Corners of a way from a to b, b last; null if there is none. `dear` makes
 * places unattractive (0 = nothing special), `home` keeps to the village.
 */
export function footpath(v: Village, a: Spot, b: Spot, home: boolean, dear?: (x: number, y: number) => number): Spot[] | null {
  const g = gridOf(v), from = freeCell(g, a), to = freeCell(g, b)
  if (from < 0 || to < 0) return null
  const cost = g.cost.fill(Infinity), back = g.back.fill(-1), price = g.dear.fill(-1), q = new Heap()
  const tx = to % g.w, ty = (to / g.w) | 0
  cost[from] = 0
  q.add(0, from)
  while (q.size) {
    const [, c] = q.pop()
    if (c === to) break
    const x = c % g.w, y = (c / g.w) | 0
    for (let a = 0; a < 8; a++) {
      const dx = AROUND[a][0], dy = AROUND[a][1], l = AROUND[a][2], nx = x + dx, ny = y + dy, n = ny * g.w + nx
      if (nx < 1 || ny < 1 || nx >= g.w - 1 || ny >= g.h - 1 || !g.free[n]) continue
      if (dx && dy && (!g.free[y * g.w + nx] || !g.free[ny * g.w + x])) continue
      if (price[n] < 0) {
        const px = (nx + 0.5) * CELL, py = (ny + 0.5) * CELL
        price[n] = home && !v.inside(px, py) && n !== to ? 1e6 : 1 + (dear?.(px, py) ?? 0)
      }
      if (price[n] >= 1e6) continue
      const k = cost[c] + l * price[n]
      if (k < cost[n]) (cost[n] = k), (back[n] = c), q.add(k + Math.hypot(nx - tx, ny - ty), n)
    }
  }
  if (from !== to && back[to] < 0) return null
  const out: Spot[] = []
  for (let c = to; c !== from && c >= 0; c = back[c]) out.push({ x: ((c % g.w) + 0.5) * CELL, y: (((c / g.w) | 0) + 0.5) * CELL })
  return out.reverse()
}
/** Can somebody walk straight from a to b? */
export function straight(v: Village, a: Spot, b: Spot) {
  const d = Math.hypot(b.x - a.x, b.y - a.y), n = Math.ceil(d / 0.4)
  for (let i = 1; i <= n; i++) if (v.room(a.x + ((b.x - a.x) * i) / n, a.y + ((b.y - a.y) * i) / n, true) < R) return false
  return true
}
export function canStand(v: Village, p: Spot) {
  const g = gridOf(v)
  return g.free[cellOf(g, p)] > 0
}

// ---------- with the pole ----------

/** Where the pole is and which way it points. */
export interface Lie {
  x: number
  y: number
  a: number
}
/** Angles between 0 and half a turn; after that the pole looks the same again. */
const TURNS = 16
const STEP = Math.PI / TURNS

/** All ways of getting the pole out of one village: for every place and angle, how far it still is. */
export class PoleRoutes {
  private w: number
  private h: number
  private free: Uint8Array
  private fields: (Float64Array | null)[]
  /** Is there room for the pole and whoever carries it, with `more` metres to spare? */
  private fits: (x: number, y: number, a: number, more: number) => boolean

  constructor(readonly v: Village) {
    this.w = Math.ceil(v.w)
    this.h = Math.ceil(v.h)
    this.free = new Uint8Array(this.w * this.h * TURNS)
    this.fields = v.def.exits.map(() => null)
    // Looking rooms up in a table is what makes this quick enough for a phone.
    const Q = 0.25, gw = Math.ceil(v.w / Q) + 1, gh = Math.ceil(v.h / Q) + 1, high = new Float32Array(gw * gh), all = new Float32Array(gw * gh)
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) (high[y * gw + x] = v.room(x * Q, y * Q, false)), (all[y * gw + x] = v.room(x * Q, y * Q, true))
    const look = (t: Float32Array, x: number, y: number) => {
      const i = Math.round(x / Q), j = Math.round(y / Q)
      return i < 0 || j < 0 || i >= gw || j >= gh ? 9 : t[j * gw + i]
    }
    this.fits = (x, y, a, more) => {
      const c = Math.cos(a), s = Math.sin(a)
      for (let o = -HALF; o <= HALF; o += 0.5) if (look(high, x + c * o, y + s * o) <= POLE_R + more) return false
      for (const o of GRIPS) if (look(all, x + c * o, y + s * o) <= R + 0.14 + more) return false
      return true
    }
    for (let k = 0; k < TURNS; k++)
      for (let y = 0; y < this.h; y++)
        for (let x = 0; x < this.w; x++) this.free[(k * this.h + y) * this.w + x] = +this.fits(x + 0.5, y + 0.5, k * STEP, 0.16)
  }

  /** Metres to go, from every pose, to be over the border by this exit. */
  field(exit: number): Float64Array {
    const old = this.fields[exit]
    if (old) return old
    const { w, h, v } = this, f = new Float64Array(w * h * TURNS).fill(Infinity), q = new Heap(), e = v.def.exits[exit]
    for (let k = 0; k < TURNS; k++)
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const i = (k * h + y) * w + x
          if (this.free[i] && !v.inside(x + 0.5, y + 0.5) && Math.hypot(x + 0.5 - e.x, y + 0.5 - e.y) < 3) (f[i] = 0), q.add(0, i)
        }
    while (q.size) {
      const [d, i] = q.pop()
      if (d > f[i]) continue
      for (const [n, l] of this.next(i)) if (d + l < f[n]) (f[n] = d + l), q.add(d + l, n)
    }
    return (this.fields[exit] = f)
  }
  private next(i: number): [number, number][] {
    const { w, h } = this, x = i % w, y = ((i / w) | 0) % h, k = (i / (w * h)) | 0, out: [number, number][] = []
    for (const [dx, dy, l] of AROUND) {
      const nx = x + dx, ny = y + dy, n = (k * h + ny) * w + nx
      if (nx >= 0 && ny >= 0 && nx < w && ny < h && this.free[n]) out.push([n, l])
    }
    for (const d of [1, TURNS - 1]) {
      const n = (((k + d) % TURNS) * h + y) * w + x
      if (this.free[n]) out.push([n, 0.7])
    }
    return out
  }
  /** Can the pole be moved straight over there, turning on the way? */
  clear(p: Lie, to: Lie) {
    const q = { ...to, a: to.a + Math.round((p.a - to.a) / Math.PI) * Math.PI }, n = Math.ceil(Math.max(Math.hypot(q.x - p.x, q.y - p.y), 3.5 * Math.abs(q.a - p.a)) / 0.4)
    for (let k = 1; k <= n; k++) if (!this.fits(p.x + ((q.x - p.x) * k) / n, p.y + ((q.y - p.y) * k) / n, p.a + ((q.a - p.a) * k) / n, 0.07)) return false
    return true
  }
  /** Number i of the table, its angle turned to the side of `near`. */
  private pose(i: number, near: number) {
    const { w, h } = this
    let a = ((i / (w * h)) | 0) * STEP
    a += Math.round((near - a) / Math.PI) * Math.PI
    return { x: (i % w) + 0.5, y: (((i / w) | 0) % h) + 0.5, a }
  }
  /** Poses close by, the best first. */
  private near(f: Float64Array, p: Lie) {
    const { w, h } = this, k0 = Math.round(p.a / STEP), cx = Math.floor(p.x), cy = Math.floor(p.y), out: { i: number; c: number; d: number }[] = []
    for (let dk = -2; dk <= 2; dk++)
      for (let y = Math.max(0, cy - 2); y <= Math.min(h - 1, cy + 2); y++)
        for (let x = Math.max(0, cx - 2); x <= Math.min(w - 1, cx + 2); x++) {
          const k = (((k0 + dk) % TURNS) + TURNS) % TURNS, i = (k * h + y) * w + x
          const d = Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y) + 3 * Math.abs((k0 + dk) * STEP - p.a)
          if (f[i] < Infinity) out.push({ i, d, c: f[i] + 1.3 * d })
        }
    return out.sort((a, b) => a.c - b.c)
  }
  private snap(f: Float64Array, p: Lie) {
    const all = this.near(f, p)
    // Rubbing along a wall nothing counts as clear: then just get to the nearest place with some room.
    return (all.slice(0, 40).find((n) => this.clear(p, this.pose(n.i, p.a))) ?? all.sort((a, b) => a.d - b.d)[0])?.i ?? -1
  }
  /** Metres to go by this exit; Infinity if it doesn't fit. */
  left(exit: number, p: Lie) {
    const f = this.field(exit), i = this.snap(f, p)
    return i < 0 ? Infinity : f[i]
  }
  /** The way out from here, pose by pose. */
  plan(exit: number, p: Lie): Lie[] {
    const f = this.field(exit), out: Lie[] = []
    let i = this.snap(f, p), near = p.a
    while (i >= 0) {
      const q = this.pose(i, near)
      out.push(q)
      near = q.a
      if (f[i] <= 0) break
      let to = i
      for (const [m] of this.next(i)) if (f[m] < f[to]) to = m
      if (to === i) break
      i = to
    }
    const e = this.v.def.exits[exit], q = out.at(-1)
    // At the border: straight on, out into the meadow.
    if (q) out.push({ x: q.x + (e.x <= 4 ? -2 : e.x >= this.v.w - 4 ? 2 : 0), y: q.y + (e.y <= 4 ? -2 : e.y >= this.v.h - 4 ? 2 : 0), a: q.a })
    return out
  }
}

/** Leads the pole along a plan, and backs up and tries again where it gets stuck. */
export class Guide {
  exit = -1
  private path: Lie[] = []
  private i = 0
  private been: Lie[] = []
  private clock = 0
  private stuck = 0
  private back = 0
  constructor(private r: PoleRoutes) {}

  aim(exit: number, p: Lie, dt: number): Lie | null {
    if (exit !== this.exit || !this.path.length || far(p, this.path[this.i]) > 3.5) {
      this.exit = exit
      this.path = this.r.plan(exit, p)
      this.i = 0
      if (!this.path.length) return null
    }
    this.clock += dt
    if (this.clock > 0.5) {
      this.clock = 0
      const was = this.been.at(-2)
      this.stuck = was && far(was, p) < 0.12 ? this.stuck + 0.5 : 0
      this.been = [...this.been.slice(-7), { x: p.x, y: p.y, a: p.a }]
      if (this.stuck >= 1) {
        this.stuck = 0
        this.back = this.back > 0 ? 0 : 1.1
        this.path = this.r.plan(exit, p)
        this.i = 0
      }
    }
    if (this.back > 0) {
      this.back -= dt
      return this.been[0]
    }
    const { path } = this
    while (this.i < path.length - 1 && far(p, path[this.i]) < 0.45) this.i++
    // Cut the corners the way allows to.
    for (let k = Math.min(path.length - 1, this.i + 4); k > this.i; k--) if (this.r.clear(p, path[k])) return path[(this.i = k)]
    return path[this.i]
  }
}
/** How far apart two poses are, in metres the ends would have to go. */
const far = (a: Lie, b: Lie) => Math.hypot(a.x - b.x, a.y - b.y) + 3 * Math.abs(a.a - b.a - Math.round((a.a - b.a) / Math.PI) * Math.PI)
const made = new WeakMap<Village, PoleRoutes>()
export function routesOf(v: Village) {
  let r = made.get(v)
  if (!r) made.set(v, (r = new PoleRoutes(v)))
  return r
}
