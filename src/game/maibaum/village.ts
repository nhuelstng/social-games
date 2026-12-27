// A village as the rules see it: what blocks legs, what blocks the pole, what
// blocks the eye. Built from the plain data in maps.ts.
import type { VillageDef } from './maps'

/** The strip of meadow around the village. Whoever stands there is out of reach. */
export const RIM = 4
/** Half the pole. */
export const HALF = 4
export const POLE_R = 0.22
export const GRIPS = [-3.4, -1.15, 1.15, 3.4]
/** How wide people are. */
export const R = 0.3
/** The chalk ring around the pole's place. */
export const RING = 6

export interface Spot {
  x: number
  y: number
}
interface Box extends Spot {
  w: number
  h: number
  /** Houses and trees stop the pole; it passes over fences, wells and water. */
  high: boolean
}
interface Round extends Spot {
  r: number
  high: boolean
}

export class Village {
  readonly w: number
  readonly h: number
  readonly boxes: Box[]
  readonly rounds: Round[]
  readonly houses: Box[]

  constructor(readonly def: VillageDef) {
    this.w = def.w
    this.h = def.h
    const box = (high: boolean) => ([x, y, w, h]: readonly [number, number, number, number, ...unknown[]]): Box => ({ x, y, w, h, high })
    this.houses = def.houses.map(box(true))
    this.boxes = [...this.houses, ...def.low.map(box(false)), ...def.water.map(box(false))]
    this.rounds = [
      ...def.trees.map(([x, y]) => ({ x, y, r: 0.4, high: true })),
      ...def.fountains.map(([x, y]) => ({ x, y, r: 1.25, high: false })),
      ...def.lamps.map(([x, y]) => ({ x, y, r: 0.15, high: true })),
    ]
  }

  /** Inside the village border. */
  inside(x: number, y: number) {
    return x > RIM && y > RIM && x < this.w - RIM && y < this.h - RIM
  }

  /** How a circle has to move to get out of the worst thing it is stuck in; null if it is free. `all`: also low things. */
  push(x: number, y: number, r: number, all: boolean): { nx: number; ny: number; d: number } | null {
    let best: { nx: number; ny: number; d: number } | null = null
    for (const b of this.boxes) {
      if (!all && !b.high) continue
      const cx = Math.max(b.x, Math.min(b.x + b.w, x)), cy = Math.max(b.y, Math.min(b.y + b.h, y))
      const dx = x - cx, dy = y - cy, d2 = dx * dx + dy * dy
      if (d2 >= r * r) continue
      let nx: number, ny: number, d: number
      if (d2 > 1e-9) {
        const l = Math.sqrt(d2)
        ;(nx = dx / l), (ny = dy / l), (d = r - l)
      } else {
        // The middle is inside: the shortest way out.
        const out = [x - b.x, b.x + b.w - x, y - b.y, b.y + b.h - y], i = out.indexOf(Math.min(...out))
        ;(nx = [-1, 1, 0, 0][i]), (ny = [0, 0, -1, 1][i]), (d = out[i] + r)
      }
      if (!best || d > best.d) best = { nx, ny, d }
    }
    for (const c of this.rounds) {
      if (!all && !c.high) continue
      const dx = x - c.x, dy = y - c.y, m = r + c.r, d2 = dx * dx + dy * dy
      if (d2 >= m * m) continue
      const l = Math.sqrt(d2), d = m - l
      if (!best || d > best.d) best = { nx: l > 1e-6 ? dx / l : 1, ny: l > 1e-6 ? dy / l : 0, d }
    }
    return best
  }
  /** Keep a walking person out of walls and on the map. `home`: not over the border. */
  resolve(p: Spot, r: number, home: boolean) {
    for (let i = 0; i < 3; i++) {
      const o = this.push(p.x, p.y, r, true)
      if (!o) break
      p.x += o.nx * o.d
      p.y += o.ny * o.d
    }
    const m = home ? RIM + r : 0.6
    p.x = Math.max(m, Math.min(this.w - m, p.x))
    p.y = Math.max(m, Math.min(this.h - m, p.y))
  }
  /** Distance to the next obstacle, at most 9. */
  room(x: number, y: number, all: boolean) {
    let d = 9
    for (const b of this.boxes) {
      if (!all && !b.high) continue
      const dx = Math.max(b.x - x, 0, x - b.x - b.w), dy = Math.max(b.y - y, 0, y - b.y - b.h)
      d = Math.min(d, dx || dy ? Math.hypot(dx, dy) : 0)
    }
    for (const c of this.rounds) if (all || c.high) d = Math.min(d, Math.max(0, Math.hypot(x - c.x, y - c.y) - c.r))
    return d
  }
  /** Where a ray from (x, y) in direction (dx, dy) meets a house, in metres, at most `far`. */
  ray(x: number, y: number, dx: number, dy: number, far: number) {
    for (const b of this.houses) {
      let near = 0, away = far
      if (Math.abs(dx) < 1e-9) {
        if (x < b.x || x > b.x + b.w) continue
      } else {
        const a = (b.x - x) / dx, c = (b.x + b.w - x) / dx
        near = Math.max(near, Math.min(a, c))
        away = Math.min(away, Math.max(a, c))
      }
      if (Math.abs(dy) < 1e-9) {
        if (y < b.y || y > b.y + b.h) continue
      } else {
        const a = (b.y - y) / dy, c = (b.y + b.h - y) / dy
        near = Math.max(near, Math.min(a, c))
        away = Math.min(away, Math.max(a, c))
      }
      if (near < away) far = Math.min(far, near)
    }
    return far
  }
  /** Is there a clear line of sight? */
  sees(a: Spot, b: Spot) {
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy)
    return d < 0.01 || this.ray(a.x, a.y, dx / d, dy / d, d) >= d - 0.01
  }
  inBush(p: Spot) {
    return this.def.bushes.some(([x, y, w, h]) => p.x > x && p.y > y && p.x < x + w && p.y < y + h)
  }
  /** The fountain drowns out what happens next to it. */
  murmur(p: Spot) {
    return this.def.fountains.some(([x, y]) => Math.hypot(p.x - x, p.y - y) < 4)
  }
  underLamp(p: Spot) {
    return this.def.lamps.some(([x, y]) => Math.hypot(p.x - x, p.y - y) < 3)
  }
}
