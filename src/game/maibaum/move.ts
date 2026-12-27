// Legs and the pole. The same on every device: each moves its own person at once
// and guesses the pole ahead; the host has the last word.
import { GRIPS, HALF, POLE_R, R, RING, type Spot, type Village } from './village'

export const DT = 1 / 60
export const RUN = { thief: 3.9, watch: 3.7 }
/** Slower than this nobody hears your steps. */
export const QUIET = 2
/** Stick for sneaking with the keyboard. */
export const SNEAK = 0.48
/** How fast the pole goes with so many people under it. One alone can only drag it. */
export const HAUL = [0, 0.35, 1.05, 1.35, 1.4]

export interface Body extends Spot {
  vx: number
  vy: number
  dir: number
}
export const newBody = (x: number, y: number, dir = 0): Body => ({ x, y, vx: 0, vy: 0, dir })
/** Direction of a step: 0 looks right, a quarter turn looks down. */
export const wrapA = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
export function turn(from: number, to: number, most: number) {
  const d = wrapA(to - from)
  return wrapA(from + Math.max(-most, Math.min(most, d)))
}

export interface Around {
  village: Village
  watch: boolean
  /** The chalk ring is shut: as far as this side knows, the pole lies at home. */
  ring: boolean
  others: Iterable<Spot>
}
export function walk(b: Body, stick: { x: number; y: number }, a: Around, dt = DT) {
  let { x: sx, y: sy } = stick
  const len = Math.hypot(sx, sy)
  if (len > 1) (sx /= len), (sy /= len)
  if (len > 0.08) b.dir = turn(b.dir, Math.atan2(sy, sx), dt * 9)
  const top = a.watch ? RUN.watch : RUN.thief, dx = sx * top - b.vx, dy = sy * top - b.vy, d = Math.hypot(dx, dy), grip = 26 * dt
  const k = d > grip ? grip / d : 1
  b.vx += dx * k
  b.vy += dy * k
  b.x += b.vx * dt
  b.y += b.vy * dt
  for (const o of a.others) {
    const ox = b.x - o.x, oy = b.y - o.y, m = Math.hypot(ox, oy)
    if (m < R * 1.8 && m > 1e-4) (b.x += (ox / m) * (R * 1.8 - m) * 0.4), (b.y += (oy / m) * (R * 1.8 - m) * 0.4)
  }
  if (a.watch && a.ring) keepOut(b, a.village)
  a.village.resolve(b, R, a.watch)
}
/** Gently, for whoever stands inside when the pole comes home. */
export function keepOut(b: Spot, v: Village) {
  const { x, y } = v.def.home, dx = b.x - x, dy = b.y - y, d = Math.hypot(dx, dy)
  if (d >= RING) return
  const go = Math.min(RING - d, 0.12)
  b.x += (d > 0.01 ? dx / d : 1) * go
  b.y += (d > 0.01 ? dy / d : 0) * go
}

// ---------- the pole ----------

export interface Pole extends Spot {
  /** Angle; it looks the same from both ends apart from the wreath. */
  a: number
  vx: number
  vy: number
  w: number
}
export const newPole = (h: { x: number; y: number; a: number }): Pole => ({ x: h.x, y: h.y, a: h.a, vx: 0, vy: 0, w: 0 })
export const at = (p: { x: number; y: number; a: number }, off: number): Spot => ({ x: p.x + Math.cos(p.a) * off, y: p.y + Math.sin(p.a) * off })
/** People walk beside the pole, the even grips on one side, the odd on the other. */
export function standAt(p: { x: number; y: number; a: number }, grip: number): Spot {
  const s = at(p, GRIPS[grip] ?? 0), k = grip % 2 ? 0.28 : -0.28
  return { x: s.x - Math.sin(p.a) * k, y: s.y + Math.cos(p.a) * k }
}
/** Distance from a point to the pole. */
export function toPole(p: { x: number; y: number; a: number }, q: Spot) {
  const c = Math.cos(p.a), s = Math.sin(p.a), dx = q.x - p.x, dy = q.y - p.y
  const along = Math.max(-HALF, Math.min(HALF, dx * c + dy * s))
  return Math.hypot(dx - c * along, dy - s * along)
}

export interface Push {
  grip: number
  x: number
  y: number
}
/** Resistance to being swung around, relative to being moved. */
const SWING = 5.5
/**
 * One step with everybody pushing where their stick points. Who stands still
 * holds their end back, so the other end swings around them. Returns how hard
 * it hit something.
 */
export function carry(p: Pole, pushes: Push[], v: Village, dt = DT): number {
  const n = Math.min(4, pushes.length)
  if (!n) {
    p.vx = p.vy = p.w = 0
    return 0
  }
  // Turning is quicker than hauling: the less they all want the same way, the lighter their feet.
  const most = Math.max(0.1, ...pushes.map((h) => Math.min(1, Math.hypot(h.x, h.y)))), same = Math.hypot(pushes.reduce((s, h) => s + h.x, 0), pushes.reduce((s, h) => s + h.y, 0)) / pushes.length / most
  const top = HAUL[n] * (1 + 0.9 * (1 - Math.min(1, same)))
  const c = Math.cos(p.a), s = Math.sin(p.a)
  let fx = 0, fy = 0, tq = 0
  for (const h of pushes) {
    const rx = c * GRIPS[h.grip], ry = s * GRIPS[h.grip], len = Math.max(1, Math.hypot(h.x, h.y)), idle = Math.hypot(h.x, h.y) < 0.1
    const k = (idle ? 3 : 7) / n
    const dx = ((h.x / len) * top - (p.vx - p.w * ry)) * k, dy = ((h.y / len) * top - (p.vy + p.w * rx)) * k
    fx += dx
    fy += dy
    tq += rx * dy - ry * dx
  }
  p.vx += fx * dt
  p.vy += fy * dt
  p.w += (tq / SWING) * dt
  p.w = Math.max(-1.25, Math.min(1.25, p.w)) * Math.exp(-dt * 0.8)
  p.x += p.vx * dt
  p.y += p.vy * dt
  p.a = wrapA(p.a + p.w * dt)
  let hit = 0
  for (let it = 0; it < 3; it++) {
    let any = false
    const fix = (off: number, side: number, r: number, all: boolean) => {
      const c = Math.cos(p.a), s = Math.sin(p.a), rx = c * off - s * side, ry = s * off + c * side
      const o = v.push(p.x + rx, p.y + ry, r, all)
      if (!o) return
      any = true
      const rn = rx * o.ny - ry * o.nx, inv = 1 + (rn * rn) / SWING, l = o.d / inv
      p.x += o.nx * l
      p.y += o.ny * l
      p.a = wrapA(p.a + (rn * l) / SWING)
      const vn = (p.vx - p.w * ry) * o.nx + (p.vy + p.w * rx) * o.ny
      if (vn < 0) {
        hit = Math.max(hit, -vn)
        const j = (-1.1 * vn) / inv
        p.vx += o.nx * j
        p.vy += o.ny * j
        p.w += (rn * j) / SWING
      }
    }
    for (let off = -HALF; off <= HALF + 0.01; off += 0.5) fix(off, 0, POLE_R, false)
    for (const h of pushes) fix(GRIPS[h.grip], h.grip % 2 ? 0.28 : -0.28, R, true)
    if (!any) break
  }
  return hit
}
