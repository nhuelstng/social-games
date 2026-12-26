// Walking. The same on every device: each moves its own waiter at once, the host
// moves the temps and the drunks.
import type { Tent } from './tents'
import type { Load } from './types'

export const DT = 1 / 60
/** How wide people are, drunk or not. */
export const R = 0.34
export const MAX_WEIGHT = 10
export const WEIGHT: Record<keyof Load, number> = { beer: 1, hendl: 1, brezn: 0.5, radi: 0.5, empty: 0.5, keg: 10 }
export const weightOf = (l: Load) => (Object.keys(WEIGHT) as (keyof Load)[]).reduce((a, k) => a + l[k] * WEIGHT[k], 0)
/** Slower than this you squeeze past a drunk without spilling. */
export const CAREFUL = 1.5

export interface Body {
  x: number
  y: number
  vx: number
  vy: number
  dir: number
  /** Being shoved, m/s. */
  kx: number
  ky: number
  /** Seconds until the legs obey again. */
  stun: number
}
export const newBody = (x: number, y: number): Body => ({ x, y, vx: 0, vy: 0, dir: 0, kx: 0, ky: 0, stun: 0 })

export interface Around {
  tent: Tent
  weight: number
  /** Somebody by the collar who would rather go the other way. */
  dragging: boolean
  /** People who don't step aside. */
  crowd: { x: number; y: number }[]
  /** Colleagues: you slide past each other. */
  mates: { x: number; y: number }[]
  /** Shift time in seconds, for the swaying. */
  t: number
}
export const topSpeed = (weight: number, dragging: boolean) => (dragging ? 2.5 : 4.4 * (1 - 0.045 * Math.min(MAX_WEIGHT, weight)))

export function walk(b: Body, stick: { x: number; y: number }, a: Around, dt = DT) {
  let { x: sx, y: sy } = stick
  const len = Math.hypot(sx, sy)
  if (len > 1) (sx /= len), (sy /= len)
  b.stun = Math.max(0, b.stun - dt)
  if (b.stun > 0) sx = sy = 0
  else if (len > 0.08) b.dir = turn(b.dir, Math.atan2(sx, sy), dt * 14)
  const top = topSpeed(a.weight, a.dragging)
  let wx = sx * top, wy = sy * top
  if (a.dragging && len > 0.2) {
    const pull = Math.sin(a.t * 2.1) * 1.1
    wx += -sy * pull
    wy += sx * pull
  }
  // Ten Maß take a while to get going, and longer to stop.
  const grip = (24 / (1 + 0.38 * a.weight)) * dt, dx = wx - b.vx, dy = wy - b.vy, d = Math.hypot(dx, dy)
  const k = d > grip ? grip / d : 1
  b.vx += dx * k
  b.vy += dy * k
  const fade = Math.exp(-dt * 7)
  b.kx *= fade
  b.ky *= fade
  b.x += (b.vx + b.kx) * dt
  b.y += (b.vy + b.ky) * dt
  for (const o of a.crowd) apart(b, o, R * 2, 1)
  for (const o of a.mates) apart(b, o, R * 1.7, 0.25)
  a.tent.resolve(b, R)
}
function apart(b: Body, o: { x: number; y: number }, min: number, how: number) {
  const dx = b.x - o.x, dy = b.y - o.y, d = Math.hypot(dx, dy)
  if (d >= min) return
  // Exactly on top of each other: any direction will do.
  const nx = d > 1e-4 ? dx / d : 1, ny = d > 1e-4 ? dy / d : 0
  b.x += nx * (min - d) * how
  b.y += ny * (min - d) * how
}
export const wrapA = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
export function turn(from: number, to: number, most: number) {
  const d = wrapA(to - from)
  return wrapA(from + Math.max(-most, Math.min(most, d)))
}
