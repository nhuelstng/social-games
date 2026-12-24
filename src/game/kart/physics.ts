// Arcade kart handling. One fixed step at a time, no randomness: every device
// runs this for its own kart, the host runs it for the bots.
import type { Stats } from './catalog'
import { HALF, locate, spotAt, VERGE, gapS, COURSE } from './track'

export const DT = 1 / 60
export const G = 26
export const KART_R = 1.05

export interface Kart {
  x: number
  y: number
  z: number
  vy: number
  /** Direction of travel. */
  dir: number
  /** How far the nose points away from it. */
  slip: number
  v: number
  /** Sideways shove from bumps, fading out. */
  kx: number
  kz: number
  /** -1 left, 1 right, 0 not drifting. */
  drift: -1 | 0 | 1
  charge: number
  boost: number
  power: number
  spin: number
  /** Edelweiß seconds left. */
  star: number
  air: boolean
  /** Rang the yodel in mid-air: small boost on landing. */
  trick: boolean
  steer: number
  s: number
  lat: number
  /** Times the line was crossed; 0 on the grid. */
  lap: number
}
export interface Input {
  /** -1 left … 1 right. */
  steer: number
  drift: boolean
  brake: boolean
}
export interface Road {
  stats: Stats
  flowers: number
  /** Bots get a nudge here to stay near the players. */
  pace?: number
}
/** What happened during a step, for sounds and rumble. */
export type Moment = 'hop' | 'bell1' | 'bell2' | 'bell3' | 'boost' | 'fence' | 'air' | 'land' | 'yodel'

export const TIERS = [0.75, 1.65, 2.8]
const TIER_BOOST = [0.7, 1.25, 2.0]
export const FLOWER_TOP = 0.008
export const MAX_FLOWERS = 10

export const tierOf = (charge: number) => (charge >= TIERS[2] ? 3 : charge >= TIERS[1] ? 2 : charge >= TIERS[0] ? 1 : 0)
export const wrapA = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
/** Distance driven since the start line, for ranking. */
export const progress = (k: { lap: number; s: number }) => (k.lap - 1) * COURSE.len + k.s

export function gridKart(slot: number): Kart {
  const s = COURSE.len - 5 - slot * 4.2, lat = slot % 2 ? 3 : -3, p = spotAt(s, lat)
  return { x: p.x, y: p.y, z: p.z, vy: 0, dir: Math.atan2(p.tx, p.tz), slip: 0, v: 0, kx: 0, kz: 0, drift: 0, charge: 0, boost: 0, power: 1.3, spin: 0, star: 0, air: false, trick: false, steer: 0, s, lat, lap: 0 }
}

export function boost(k: Kart, seconds: number, power = 1.32) {
  k.boost = Math.max(k.boost, seconds)
  k.power = Math.max(power, k.boost > 0 ? k.power : 0)
}
export function spinOut(k: Kart, seconds = 1.25) {
  if (k.star > 0) return
  k.spin = seconds
  k.drift = 0
  k.charge = 0
  k.boost = 0
}

export function step(k: Kart, i: Input, r: Road, dt = DT): Moment[] {
  const out: Moment[] = []
  const { stats } = r
  const spinning = k.spin > 0
  k.spin = Math.max(0, k.spin - dt)
  k.star = Math.max(0, k.star - dt)
  const steer = spinning ? 0 : clamp(i.steer, -1, 1)
  k.steer += (steer - k.steer) * Math.min(1, dt * 14)

  // ---- drift
  if (k.drift && (!i.drift || spinning || k.v < 9)) {
    const t = tierOf(k.charge)
    if (t && !spinning && k.v >= 9) {
      boost(k, TIER_BOOST[t - 1], 1.24 + t * 0.05)
      out.push('boost')
    }
    k.drift = 0
    k.charge = 0
  } else if (!k.drift && i.drift && !spinning && !k.air && k.v > 12 && Math.abs(steer) > 0.25) {
    k.drift = steer > 0 ? 1 : -1
    k.charge = 0
    out.push('hop')
  }
  if (k.air && i.drift && !k.trick && k.vy > -9) {
    k.trick = true
    out.push('yodel')
  }

  // ---- turning
  const grip = Math.min(1, k.v / 9) * (k.air ? 0.35 : 1)
  let turn: number
  if (k.drift) {
    const into = k.steer * k.drift
    turn = k.drift * stats.turn * (0.78 + 0.68 * into)
    if (!k.air) {
      const before = tierOf(k.charge)
      k.charge += dt * stats.drift * (0.75 + 0.45 * Math.max(0, into))
      const now = tierOf(k.charge)
      if (now > before) out.push(`bell${now}` as Moment)
    }
  } else turn = k.steer * stats.turn * (1 - 0.18 * clamp(k.v / stats.top, 0, 1))
  k.dir = wrapA(k.dir - turn * grip * dt)
  const slip = k.drift ? -k.drift * (0.42 + 0.16 * k.steer * k.drift) : -k.steer * 0.1
  k.slip += (slip - k.slip) * Math.min(1, dt * 9)

  // ---- speed
  const grass = Math.abs(k.lat) > HALF && !k.air
  let top = stats.top * (1 + FLOWER_TOP * Math.min(MAX_FLOWERS, r.flowers)) * (r.pace ?? 1)
  if (k.star > 0) top *= 1.16
  if (k.boost > 0) {
    top *= k.power
    k.boost -= dt
  } else if (grass && k.star <= 0) top *= 0.55
  const here = spotAt(k.s)
  if (!k.air) top *= 1 - here.slope * (0.55 + 0.5 * stats.weight)
  if (spinning) k.v *= Math.exp(-dt * 2.6)
  else if (i.brake) k.v += ((k.v > 0.5 ? -26 : -9) * dt)
  else if (k.v > top) k.v += (top - k.v) * Math.min(1, dt * 1.7)
  else k.v += (top - k.v) * Math.min(1, dt * stats.accel * (k.boost > 0 ? 3.2 : 1)) * (1 - 0.12 * Math.abs(k.steer))
  k.v = Math.max(-6, k.v)

  // ---- move
  k.x += (Math.sin(k.dir) * k.v + k.kx) * dt
  k.z += (Math.cos(k.dir) * k.v + k.kz) * dt
  const fade = Math.exp(-dt * 5)
  k.kx *= fade
  k.kz *= fade
  let at = locate(k.x, k.z, k.s)

  // ---- fence: slide along it, lose speed by how squarely you hit it
  const edge = HALF + VERGE - KART_R * 0.6
  if (Math.abs(at.lat) > edge) {
    const side = Math.sign(at.lat), p = spotAt(at.s, side * edge)
    k.x = p.x
    k.z = p.z
    const along = Math.atan2(p.tx, p.tz), off = wrapA(k.dir - along), into = -Math.sin(off) * side * Math.sign(k.v || 1)
    if (into > 0) {
      k.v *= 1 - 0.55 * into
      // Glance off along the fence, so one touch costs speed only once.
      if (Math.cos(off) >= 0) k.dir = wrapA(along + side * 0.05)
      if (into > 0.45) k.drift = 0
      if (into > 0.22 && k.v > 7) out.push('fence')
    }
    k.kx *= 0.3
    k.kz *= 0.3
    at = { s: at.s, lat: side * edge }
  }
  const ds = gapS(k.s, at.s)
  if (ds > 0 && at.s < k.s) k.lap++
  if (ds < 0 && at.s > k.s) k.lap--
  k.s = at.s
  k.lat = at.lat

  // ---- height
  const ground = spotAt(k.s).y
  if (k.air) {
    k.vy -= G * dt
    k.y += k.vy * dt
    if (k.y <= ground) {
      k.y = ground
      k.air = false
      k.vy = 0
      out.push('land')
      if (k.trick) boost(k, 0.8, 1.28), out.push('boost')
      k.trick = false
    }
  } else {
    const rise = (ground - k.y) / dt
    // Leave the ground when the road drops away faster than gravity would pull us down. The step
    // must be a real edge: cutting a tight downhill bend can cost 15 cm in one tick.
    if (ground < k.y - 0.35 && rise < k.vy - G * dt * 4) {
      k.air = true
      k.vy = Math.max(k.vy, 3)
      out.push('air')
    } else {
      k.vy = clamp(rise, -14, 11)
      k.y = ground
    }
  }
  return out
}

export interface Body {
  x: number
  y: number
  z: number
  weight: number
}
/** Push my kart out of another one. Each device does this for itself, so a bump needs no agreement. */
export function bump(k: Kart, weight: number, o: Body): number {
  const dx = k.x - o.x, dz = k.z - o.z, d = Math.hypot(dx, dz)
  if (d >= KART_R * 2 || Math.abs(k.y - o.y) > 1.8) return 0
  const nx = d > 0.01 ? dx / d : 1, nz = d > 0.01 ? dz / d : 0, share = o.weight / (o.weight + weight), deep = KART_R * 2 - d
  k.x += nx * deep * share
  k.z += nz * deep * share
  const hit = 5 + 9 * share
  k.kx = nx * hit
  k.kz = nz * hit
  return deep
}

/** Gentle help for thumbs: steer back when the kart is about to leave the road. */
export function assist(k: Kart, i: Input, strength: number): Input {
  if (strength <= 0 || k.spin > 0) return i
  const ahead = spotAt(k.s + 5 + k.v * 0.42)
  const off = wrapA(k.dir - Math.atan2(ahead.tx, ahead.tz))
  const lat = k.lat - Math.sin(off) * k.v * 0.45
  const over = Math.max(0, Math.abs(lat) - (HALF - 2.6)) / 3
  const want = clamp(off * 1.7, -1, 1) * Math.min(1, 0.25 + over) - Math.sign(lat) * Math.min(1, over) * 0.7
  return { ...i, steer: clamp(i.steer + want * strength * (1 - 0.55 * Math.abs(i.steer)), -1, 1) }
}
