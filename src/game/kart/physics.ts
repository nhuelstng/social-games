// Arcade kart handling. One fixed step at a time, no randomness: every device
// runs this for its own kart, the host runs it for the bots.
import type { Stats } from './catalog'
import { fall, falling } from './fall'
import { block, carry, flooded, gravity, onIce, type SpecialMoment, touch } from './special'
import type { Track } from './track'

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
  /** Seconds until you are back on the road after falling off it. */
  sunk: number
  /** Seconds left in which nothing on the course can stun you again, after a spin or a fall. */
  safe: number
  /** Slipstream: how long somebody has been right ahead, 0 … 1. At 1 it pulls. */
  tow: number
  /** Seconds left on the Radi, which steers itself. */
  ride: number
  s: number
  lat: number
  /** Times the line was crossed; 0 on the grid. */
  lap: number
}
export interface Input {
  /** -1 left … 1 right. */
  steer: number
  drift: boolean
  /** Without it the kart rolls to a stop. */
  gas: boolean
  brake: boolean
}
export interface Road {
  track: Track
  stats: Stats
  flowers: number
  /** Bots get a nudge here to stay near the players. */
  pace?: number
  /** Somebody's mustard is on the road here. */
  sticky?: boolean
  /** Race time, ms: some courses have something that moves by it. */
  ms: number
}
/** Long enough to get going again and out of the way of whatever it was. */
export const SAFE_S = 1.6
/** What happened during a step, for sounds and rumble. */
export type Moment = 'hop' | 'bell1' | 'bell2' | 'bell3' | 'boost' | 'fence' | 'air' | 'land' | 'yodel' | 'slow' | 'tow' | FallMoment | SpecialMoment
/** Over the edge, on or in what is down there, caught by the hook, let go above the road. */
export type FallMoment = 'fall' | 'splash' | 'plop' | 'hooked' | 'back'

export const TIERS = [0.75, 1.65, 2.8]
/** Speed lost per second while leaning on the fence. */
const SCRAPE = 8
/** Top speed beside the road, on rough land behind it, and on soft ground. */
const GRASS = 0.55
const WILD = 0.45
const SOFT = 0.5
/** Through water that is over the road. */
const WET = 0.68
/** Slipstream: from how near to how far behind, how far to the side, the seconds it takes, and what it adds to the top speed. */
const TOW = { near: 2.6, far: 15, aside: 1.7, secs: 1.1, top: 0.07 }
const TIER_BOOST = [0.7, 1.25, 2.0]
/** How tight a drift turns, as a share of the turn rate, by how far you steer into it (-1 … 1). With the
 * wheel straight it follows a middling bend, against it the kart runs all but straight, and into it a drift
 * turns tighter than plain steering. Anything sharper ends in the fence before a person can react (human.ts). */
const arc = (into: number) => 0.35 + (into > 0 ? 0.55 : 0.4) * into
export const FLOWER_TOP = 0.008
export const MAX_FLOWERS = 10

export const tierOf = (charge: number) => (charge >= TIERS[2] ? 3 : charge >= TIERS[1] ? 2 : charge >= TIERS[0] ? 1 : 0)
export const wrapA = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))

export function gridKart(track: Track, slot: number): Kart {
  const s = track.len - 5 - slot * 3.6, lat = slot % 2 ? 3 : -3, p = track.spotAt(s, lat)
  return { x: p.x, y: p.y, z: p.z, vy: 0, dir: Math.atan2(p.tx, p.tz), slip: 0, v: 0, kx: 0, kz: 0, drift: 0, charge: 0, boost: 0, power: 1.3, spin: 0, star: 0, air: false, trick: false, steer: 0, sunk: 0, safe: 0, tow: 0, ride: 0, s, lat, lap: 0 }
}

export function boost(k: Kart, seconds: number, power = 1.32) {
  k.boost = Math.max(k.boost, seconds)
  k.power = Math.max(power, k.boost > 0 ? k.power : 0)
}
/** A flying start: how long the boost lasts for whoever went on the gas at `ms`. The last second counts,
 * and the closer to the start, the better. Too early or too late is no harm, just no boost. */
export const START_MS = 1000
export const flyingStart = (ms: number | null) => (ms !== null && ms >= -START_MS && ms < 0 ? 0.5 + 0.9 * (1 + ms / START_MS) : 0)
export function spinOut(k: Kart, seconds = 1.25) {
  if (k.star > 0 || k.sunk > 0) return
  k.spin = seconds
  k.drift = 0
  k.charge = 0
  k.boost = 0
}

export function step(k: Kart, i: Input, r: Road, dt = DT): Moment[] {
  const out: Moment[] = []
  const { stats, track, ms } = r
  if (falling(k, track, dt, out)) return out
  if (k.ride > 0) return fly(k, i, track, dt), out
  const icy = onIce(track, k)
  const spinning = k.spin > 0
  k.spin = Math.max(0, k.spin - dt)
  k.safe = spinning ? SAFE_S : Math.max(0, k.safe - dt)
  k.star = Math.max(0, k.star - dt)
  const steer = spinning ? 0 : clamp(i.steer, -1, 1)
  k.steer += (steer - k.steer) * Math.min(1, dt * (icy ? 4 : 14))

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
  const grip = Math.min(1, k.v / 9) * (k.air ? 0.35 : icy ? 0.62 : 1)
  let turn: number
  if (k.drift) {
    const into = k.steer * k.drift
    turn = k.drift * stats.turn * arc(into)
    if (!k.air) {
      const before = tierOf(k.charge)
      k.charge += dt * (icy ? 2 : 1) * stats.drift * (0.95 + 0.15 * Math.max(0, into))
      const now = tierOf(k.charge)
      if (now > before) out.push(`bell${now}` as Moment)
    }
  } else turn = k.steer * stats.turn * (1 - 0.18 * clamp(k.v / stats.top, 0, 1))
  k.dir = wrapA(k.dir - turn * grip * dt)
  const slip = k.drift ? -k.drift * (0.42 + 0.16 * k.steer * k.drift) : -k.steer * 0.1
  k.slip += (slip - k.slip) * Math.min(1, dt * 9)

  // ---- speed
  const mire = !k.air && (r.sticky || track.softAt(k.s, k.lat)), floor = track.groundAt(k.s, k.lat), wet = !k.air && !mire && flooded(track, k.s, k.lat, ms), grass = !k.air && (mire || wet || floor !== 'road')
  const rough = mire ? SOFT : wet && floor === 'road' ? WET : floor === 'wild' ? WILD : GRASS
  let top = stats.top * (1 + FLOWER_TOP * Math.min(MAX_FLOWERS, r.flowers)) * (r.pace ?? 1)
  if (k.star > 0) top *= 1.16
  if (k.tow >= 1) top *= 1 + TOW.top
  if (k.boost > 0) {
    top *= k.power
    k.boost -= dt
  } else if (grass && k.star <= 0) top *= rough
  const here = track.spotAt(k.s, k.lat)
  if (!k.air) top *= 1 - here.slope * (0.55 + 0.5 * stats.weight)
  if (spinning) k.v *= Math.exp(-dt * 2.6)
  else if (i.brake) k.v += ((k.v > 0.5 ? -26 : -9) * dt)
  else if (!i.gas && k.boost <= 0) k.v = Math.sign(k.v) * Math.max(0, Math.abs(k.v) - (2.2 + 0.32 * Math.abs(k.v)) * (grass ? 2 : 1) * dt)
  else if (k.v > top) k.v += (top - k.v) * Math.min(1, dt * 1.7)
  else k.v += (top - k.v) * Math.min(1, dt * stats.accel * (k.boost > 0 ? 3.2 : 1)) * (1 - 0.12 * Math.abs(k.steer))
  k.v = Math.max(-6, k.v)

  // ---- move
  k.x += (Math.sin(k.dir) * k.v + k.kx) * dt
  k.z += (Math.cos(k.dir) * k.v + k.kz) * dt
  const fade = Math.exp(-dt * 5)
  k.kx *= fade
  k.kz *= fade
  carry(k, track, ms, dt, out)
  let at = track.locate(k.x, k.z, k.s)

  // ---- fence: slide along it, lose speed by how squarely you hit it
  const lane = track.laneAt(at.s, at.lat), side = at.lat > (lane.lo + lane.hi) / 2 ? 1 : -1, end = side > 0 ? lane.hi : lane.lo, gone = side > 0 ? lane.right : lane.left
  if (gone && (at.lat - end) * side > 0) {
    fall(k)
    out.push('fall')
    enter(k, track, at)
    return out
  }
  const edge = end - side * KART_R * 0.6
  if (!gone && (at.lat - edge) * side > 0) {
    const p = track.spotAt(at.s, edge)
    k.x = p.x
    k.z = p.z
    const along = track.along(at.s, edge), off = wrapA(k.dir - along), into = -Math.sin(off) * side * Math.sign(k.v || 1)
    if (into > 0) {
      // A real hit costs speed once, because it leaves the kart parallel to the fence …
      if (into > 0.08) k.v *= 1 - 0.55 * into
      const dir = Math.cos(off) >= 0 ? along : wrapA(along + Math.PI)
      // … and the nose swings round after it instead of snapping.
      k.slip = clamp(k.slip + wrapA(k.dir - dir), -1.2, 1.2)
      k.dir = dir
      // Scraping along costs speed too, or the fence would do the steering for you.
      if (k.v > 5) k.v -= SCRAPE * dt
      // Brushing it is no reason to lose a drift.
      if (into > 0.6) k.drift = 0
      if (into > 0.22 && k.v > 7) out.push('fence')
    }
    k.kx *= 0.3
    k.kz *= 0.3
    at = { s: at.s, lat: edge }
  }
  at = block(k, track, at, ms, out)
  if (mire !== (r.sticky || track.softAt(at.s, at.lat)) && !mire && !k.air && k.boost <= 0 && k.star <= 0 && k.v > 10) out.push('slow')
  enter(k, track, at)

  // ---- height
  const ground = track.spotAt(k.s, k.lat).y, wasAir = k.air
  if (k.air) {
    k.vy -= G * gravity(track, k.s) * dt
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
      const kick = track.kickAt(k.s, k.lat)
      k.vy = Math.max(k.vy, kick)
      // Nobody drops down right behind the edge of a big one, out of their own sight.
      if (kick > 5) k.v = Math.max(k.v, 13)
      out.push('air')
    } else {
      k.vy = clamp(rise, -14, 11)
      k.y = ground
    }
  }
  if (!k.air && track.holeAt(k.s, k.lat, 0.6)) {
    fall(k, 0.35)
    out.push('fall')
    return out
  }
  touch(k, track, ms, dt, wasAir && !k.air, out)
  return out
}
/** How fast the Radi is, and how high above the road. */
const RADI = { v: 44, land: 27, up: 1.3 }
/** How long it burns for somebody `gap` metres behind the leader: enough to be among the others again, not to win. */
export const rideSecs = (gap: number) => clamp(gap / 24, 2.5, 6)
export function mount(k: Kart, secs: number) {
  Object.assign(k, { ride: secs, star: Math.max(k.star, secs + 0.8), spin: 0, drift: 0, charge: 0, boost: 0, slip: 0, kx: 0, kz: 0, vy: 0, air: true, trick: false })
}
/** Is there road to come down on? */
function footing(track: Track, s: number, lat: number): boolean {
  return [0, 4, 8, 12, 16, 20].every((d) => !track.holeAt(s + d, lat, -2.2)) && !track.def.specials.some((x) => (x.kind === 'vat' || x.kind === 'ferry' || x.kind === 'plates') && track.wrapS(s + 18 - x.at * track.len) < x.len + 20)
}
/** On the Radi you follow the road by yourself and can only lean a little to either side. */
function fly(k: Kart, i: Input, track: Track, dt: number) {
  k.star = Math.max(0, k.star - dt)
  // It runs out of puff before it lands, so that the next bend is not a surprise.
  k.v += ((k.ride > 0.5 ? RADI.v : RADI.land) - k.v) * Math.min(1, dt * 4)
  k.steer += (clamp(i.steer, -1, 1) - k.steer) * Math.min(1, dt * 8)
  const s = track.wrapS(k.s + k.v * dt), { branch: b, lo, hi } = track.laneAt(s, k.lat)
  const want = (b ? b.mid * b.fork.side : 0) + k.steer * 4, lat = clamp(k.lat + clamp(want - k.lat, -14 * dt, 14 * dt), lo + KART_R, hi - KART_R), p = track.spotAt(s, lat)
  enter(k, track, { s, lat })
  k.x = p.x
  k.z = p.z
  k.y = Math.max(p.y + 0.3, k.y + (p.y + RADI.up - k.y) * Math.min(1, dt * 9))
  k.dir = track.along(s, lat)
  k.slip = k.kx = k.kz = k.vy = 0
  k.ride -= dt
  // Over water or a hole it burns a little longer.
  if (k.ride <= 0) (k.ride = footing(track, s, lat) ? 0 : 0.05), (k.star = Math.max(k.star, 0.8))
}
/** Move on along the road, counting laps. */
function enter(k: Kart, track: Track, at: { s: number; lat: number }) {
  const ds = track.gapS(k.s, at.s)
  if (ds > 0 && at.s < k.s) k.lap++
  if (ds < 0 && at.s > k.s) k.lap--
  k.s = at.s
  k.lat = at.lat
}

/** Right behind somebody the air is easier. Each device sees to its own karts, like with bumps. True when it starts to pull. */
export function draft(k: Kart, others: Iterable<{ x: number; y: number; z: number; dir: number; v: number }>, dt = DT): boolean {
  const sin = Math.sin(k.dir), cos = Math.cos(k.dir), was = k.tow
  let behind = false
  if (k.v > 16 && !k.air && k.spin <= 0 && k.sunk <= 0)
    for (const o of others) {
      const dx = o.x - k.x, dz = o.z - k.z, ahead = dx * sin + dz * cos
      if (ahead > TOW.near && ahead < TOW.far && Math.abs(dx * cos - dz * sin) < TOW.aside && Math.abs(o.y - k.y) < 3 && o.v > 14 && Math.cos(o.dir - k.dir) > 0.8) behind = true
    }
  // It lasts a moment longer than you are behind them, for the way past.
  k.tow = behind ? Math.min(1.35, k.tow + dt / TOW.secs) : Math.max(0, k.tow - dt * (k.tow >= 1 ? 0.5 : 2))
  return k.tow >= 1 && was < 1
}

export interface Body {
  x: number
  y: number
  z: number
  weight: number
}
/** Push my kart out of another one. Each device does this for itself, so a bump needs no agreement. */
export function bump(k: Kart, weight: number, o: Body): number {
  if (k.sunk > 0) return 0
  const dx = k.x - o.x, dz = k.z - o.z, d = Math.hypot(dx, dz)
  if (d >= KART_R * 2 || Math.abs(k.y - o.y) > 1.8) return 0
  const nx = d > 0.01 ? dx / d : 1, nz = d > 0.01 ? dz / d : 0, share = o.weight / (o.weight + weight), deep = KART_R * 2 - d
  // Ease out over a few ticks: moving the whole way at once looks like a twitch. The shove does
  // the rest, gently when karts only rub against each other.
  const out = Math.min(deep * share, 0.1), hit = (5 + 9 * share) * clamp(deep / 0.4, 0.3, 1)
  k.x += nx * out
  k.z += nz * out
  k.kx = nx * hit
  k.kz = nz * hit
  return deep
}
