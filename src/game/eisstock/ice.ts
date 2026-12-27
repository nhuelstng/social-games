// One slide over the ice. Every device works it out by itself from the throw, so it has
// to come out the same everywhere: fixed steps, and only + - * / and sqrt. No sin, no
// hypot, no clock, no randomness.
import { type Bump, CROSS, HOUSE_L, HOUSE_W, type Patch, type Rink } from './rinks'

/** Seconds per step. */
export const DT = 1 / 100
export const STOCK_R = 0.17
export const DAUBE_R = 0.09
export const DUCK_R = 0.17
/** How hard plain ice brakes, m/s². */
export const DRAG = 2
/** Sideways pull of a full spin; it bites more the slower the Stock is. */
const CURL = 0.5
const WIND = 0.13
const G = 9.8
/** Longest slide, in steps. */
const LONGEST = 2000

/** Never -0: JSON doesn't know it. */
export const round = (x: number, by = 1) => Math.round(x * by) / by + 0

export interface Point {
  x: number
  y: number
}
export interface Stock extends Point {
  /** The how-manieth throw of this end. */
  id: number
  side: number
  seat: number
}
/** What lies on the ice. */
export interface Lay {
  daube: Point
  stocks: Stock[]
  duck: Point | null
}
/** A throw, as it goes over the wire: whole numbers. */
export interface Shot {
  /** Aim, thousandths: ±1000 is 16 cm to the side per metre. */
  a: number
  /** How far it would go on plain ice, in cm. */
  p: number
  /** Spin, thousandths. Positive pulls to the right. */
  w: number
}
export const FAR = { min: 500, max: 3400 }
export const TAN = 0.16

/** A broom makes the ice faster along the way, for one throw. */
export const SWEEP = { rx: 0.32, ry: 1.1, k: 0.7 }
export const swept = (p: Point): Patch => ({ ...SWEEP, x: p.x, y: p.y })

export type Kind = 'stock' | 'daube' | 'duck'
export interface Mover extends Point {
  kind: Kind
  id: number
  side: number
  seat: number
  vx: number
  vy: number
  w: number
  r: number
  m: number
  /** Off the ice, or the duck: up and away. */
  gone: boolean
}
export type Bang =
  | { k: 'hit'; a: Kind; b: Kind; ia: number; ib: number; x: number; y: number; v: number }
  | { k: 'wall'; x: number; y: number; v: number }
  | { k: 'post'; x: number; y: number; v: number }
  | { k: 'out'; kind: Kind; id: number; x: number; y: number }

const still = (kind: Kind, p: Point, id: number, side: number, seat: number, r: number, m: number): Mover =>
  ({ kind, id, side, seat, x: p.x, y: p.y, vx: 0, vy: 0, w: 0, r, m, gone: false })

const tilt = (bumps: Bump[], x: number, y: number): [number, number] => {
  let gx = 0, gy = 0
  for (const b of bumps) {
    const dx = x - b.x, dy = y - b.y, q = (dx * dx + dy * dy) / (b.r * b.r)
    if (q >= 1) continue
    const c = (4 * b.h * (1 - q)) / (b.r * b.r)
    gx += c * dx
    gy += c * dy
  }
  return [gx * G, gy * G]
}
/** Height of the ice, for the picture. */
export const height = (rink: Rink, x: number, y: number) => {
  let h = 0
  for (const b of rink.bumps) {
    const q = ((x - b.x) * (x - b.x) + (y - b.y) * (y - b.y)) / (b.r * b.r)
    if (q < 1) h += b.h * (1 - q) * (1 - q)
  }
  return h
}

export interface Throw {
  lay: Lay
  shot: Shot
  id: number
  side: number
  seat: number
  /** -100 (to the left) to 100. */
  wind: number
  sweeps: Point[]
}

export class Slide {
  readonly all: Mover[] = []
  /** The one that was thrown. */
  readonly own: Mover
  steps = 0
  done = false
  /** What happened in the last step. */
  bangs: Bang[] = []
  private patches: Patch[]
  private wind: number

  constructor(readonly rink: Rink, t: Throw) {
    this.patches = [...rink.patches, ...t.sweeps.map(swept)]
    this.wind = (t.wind / 100) * WIND
    this.all.push(still('daube', t.lay.daube, -1, -1, -1, DAUBE_R, 0.25))
    for (const s of t.lay.stocks) this.all.push(still('stock', s, s.id, s.side, s.seat, STOCK_R, 1))
    if (t.lay.duck) this.all.push(still('duck', t.lay.duck, -2, -1, -1, DUCK_R, 0.16))
    const own = still('stock', { x: 0, y: 0 }, t.id, t.side, t.seat, STOCK_R, 1)
    const tan = (t.shot.a / 1000) * TAN, v = Math.sqrt((2 * DRAG * t.shot.p) / 100), l = Math.sqrt(1 + tan * tan)
    own.vx = (v * tan) / l
    own.vy = v / l
    own.w = t.shot.w / 1000
    this.all.push(own)
    this.own = own
  }

  step() {
    const { rink, all } = this
    this.bangs = []
    let moving = false
    for (const b of all) {
      if (b.gone || (b.vx === 0 && b.vy === 0)) continue
      moving = true
      let k = 1
      for (const p of this.patches) {
        const dx = (b.x - p.x) / p.rx, dy = (b.y - p.y) / p.ry
        if (dx * dx + dy * dy < 1) k *= p.k
      }
      const v = Math.sqrt(b.vx * b.vx + b.vy * b.vy), brake = DRAG * (k < 0.35 ? 0.35 : k) * DT
      const [gx, gy] = rink.bumps.length ? tilt(rink.bumps, b.x, b.y) : [0, 0]
      if (v <= brake) {
        b.vx = b.vy = b.w = 0
        continue
      }
      const ux = b.vx / v, uy = b.vy / v, side = (b.w * CURL * 3 * DT) / (3 + v)
      b.vx += -ux * brake + uy * side + (this.wind - gx) * DT
      b.vy += -uy * brake - ux * side - gy * DT
      b.x += b.vx * DT
      b.y += b.vy * DT
      this.edge(b)
      for (const p of rink.posts) {
        const dx = b.x - p.x, dy = b.y - p.y, d = Math.sqrt(dx * dx + dy * dy)
        if (b.gone || d >= p.r + b.r || d === 0) continue
        const nx = dx / d, ny = dy / d, vn = b.vx * nx + b.vy * ny
        b.x = p.x + nx * (p.r + b.r)
        b.y = p.y + ny * (p.r + b.r)
        if (vn >= 0) continue
        b.vx -= 1.5 * vn * nx
        b.vy -= 1.5 * vn * ny
        this.bangs.push({ k: 'post', x: b.x, y: b.y, v: -vn })
      }
    }
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) this.meet(all[i], all[j])
    this.steps++
    if (!moving || this.steps >= LONGEST) this.done = true
  }

  private edge(b: Mover) {
    const { half, end, boards } = this.rink
    if (!boards) {
      if (b.x < -half || b.x > half || b.y > end || b.y < -1) this.lose(b)
      return
    }
    // The boards run along both sides and behind the house; towards the thrower it is open.
    const lim = half - b.r
    if (b.x < -lim || b.x > lim) {
      const s = b.x < 0 ? -1 : 1, vn = b.vx * s
      b.x = s * lim
      if (vn > 0) {
        b.vx = -b.vx * 0.6
        if (vn > 0.05) this.bangs.push({ k: 'wall', x: s * half, y: b.y, v: vn })
      }
    }
    if (b.y > end - b.r) {
      const vn = b.vy
      b.y = end - b.r
      if (vn > 0) {
        b.vy = -vn * 0.45
        if (vn > 0.05) this.bangs.push({ k: 'wall', x: b.x, y: end, v: vn })
      }
    }
    if (b.y < -1) this.lose(b)
  }
  private lose(b: Mover) {
    b.gone = true
    this.bangs.push({ k: 'out', kind: b.kind, id: b.id, x: b.x, y: b.y })
  }

  private meet(a: Mover, b: Mover) {
    if (a.gone || b.gone) return
    const dx = b.x - a.x, dy = b.y - a.y, far = a.r + b.r
    if (dx > far || dx < -far || dy > far || dy < -far) return
    const d2 = dx * dx + dy * dy
    if (d2 >= far * far || d2 === 0) return
    const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, sum = a.m + b.m, over = far - d
    a.x -= (nx * over * b.m) / sum
    a.y -= (ny * over * b.m) / sum
    b.x += (nx * over * a.m) / sum
    b.y += (ny * over * a.m) / sum
    const vn = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny
    if (vn <= 0) return
    const j = (1.72 * vn * a.m * b.m) / sum
    a.vx -= (j * nx) / a.m
    a.vy -= (j * ny) / a.m
    b.vx += (j * nx) / b.m
    b.vy += (j * ny) / b.m
    this.bangs.push({ k: 'hit', a: a.kind, b: b.kind, ia: a.id, ib: b.id, x: a.x + nx * a.r, y: a.y + ny * a.r, v: vn })
    // The duck has seen enough.
    if (a.kind === 'duck') a.gone = true
    if (b.kind === 'duck') b.gone = true
  }

  run(): this {
    while (!this.done) this.step()
    return this
  }

  /** How it lies once everything has come to rest and the Daube is back where it belongs. */
  lay(): Lay {
    const cut = (p: Point): Point => ({ x: round(p.x, 1e4), y: round(p.y, 1e4) })
    const stocks = this.all.filter((b) => b.kind === 'stock' && !b.gone).map((b) => ({ ...cut(b), id: b.id, side: b.side, seat: b.seat }))
    const d = this.all[0], duck = this.all.find((b) => b.kind === 'duck')
    return { stocks, daube: d.gone || !inHouse(d, DAUBE_R) ? daubeSpot(stocks) : cut(d), duck: duck && !duck.gone ? cut(duck) : null }
  }
}

/** Does it touch the house? */
export const inHouse = (p: Point, r = STOCK_R) =>
  p.x > -HOUSE_W - r && p.x < HOUSE_W + r && p.y > CROSS - HOUSE_L - r && p.y < CROSS + HOUSE_L + r

/** On the cross, or as near to it as the Stöcke leave room. */
export function daubeSpot(stocks: readonly Point[]): Point {
  const far = STOCK_R + DAUBE_R + 0.01
  const free = (x: number, y: number) => stocks.every((s) => (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y) >= far * far)
  for (let ring = 0; ring < 40; ring++)
    for (let i = -ring; i <= ring; i++)
      for (let j = -ring; j <= ring; j++) {
        if ((i !== ring && i !== -ring && j !== ring && j !== -ring) || !free(i * 0.05, CROSS - j * 0.05)) continue
        return { x: round(i * 0.05, 100), y: round(CROSS - j * 0.05, 100) }
      }
  return { x: 0, y: CROSS }
}

export const distance = (a: Point, b: Point) => Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y))

export interface Standing {
  /** Stöcke in the house, nearest to the Daube first. */
  order: { stock: Stock; d: number }[]
  /** Who lies best; -1 if nobody is in the house. */
  best: number
  /** What each side would get if this were the end of it. */
  points: number[]
}
/** 3 for the nearest Stock, 2 for each further one of that side before the first of another. */
export function standing(lay: Lay, sides: number): Standing {
  const order = lay.stocks.filter((s) => inHouse(s)).map((stock) => ({ stock, d: distance(stock, lay.daube) })).sort((a, b) => a.d - b.d || a.stock.id - b.stock.id)
  const points = Array.from({ length: sides }, () => 0)
  if (!order.length) return { order, best: -1, points }
  const best = order[0].stock.side
  let n = 0
  while (n < order.length && order[n].stock.side === best) n++
  points[best] = 3 + 2 * (n - 1)
  // Among many, second best is worth something too. In a duel it would only blur things.
  if (sides > 2 && order[n]) points[order[n].stock.side] = 1
  return { order, best, points }
}
