// Going over the edge, through a hole or into the beer, and being hooked back by
// Aloisius, the angel with the fishing rod. Runs inside the driving step, so
// everybody falls on their own device without asking anyone.
import { G, type Kart, type Moment, SAFE_S, wrapA } from './physics'
import { type Track } from './track'

/** Seconds of falling, then of hanging on the hook. */
export const FALL_S = 0.9
export const LIFT_S = 1.25
/** How high above the road you are let go. */
const DROP = 2.2
/** Speed you are put back with. */
const AGAIN_V = 10

const nearest = (list: number[], to: number) => list.reduce((a, b) => (Math.abs(b - to) < Math.abs(a - to) ? b : a))

/** What is down there where this kart left the road. */
export function pit(track: Track, s: number, lat: number): { deep: number; wet: boolean } {
  const o = track.dropAt(s, lat)
  return o ? { deep: o.deep, wet: !!o.wet } : { deep: 1.6, wet: true }
}

export function fall(k: Kart, keep = 1) {
  // The speed goes on as a shove, so that `v` can stand for driving alone.
  Object.assign(k, { kx: (k.kx + Math.sin(k.dir) * k.v) * keep, kz: (k.kz + Math.cos(k.dir) * k.v) * keep, v: 0 })
  Object.assign(k, { sunk: FALL_S + LIFT_S, air: true, drift: 0, charge: 0, boost: 0, spin: 0, trick: false, vy: Math.min(k.vy, 2) })
}

/** A little before the place where it went wrong, with firm ground underneath and ahead. */
export function rescue(track: Track, s: number, lat: number): { s: number; lat: number } {
  // Each basin of beer or water, with the ways across it.
  const vat = track.def.specials.flatMap((x) => (x.kind === 'vat' ? [{ at: x.at, len: x.len, lats: x.planks.map((p) => p.lat) }] : x.kind === 'ferry' ? [{ at: x.at, len: x.len, lats: x.boats.map((b) => b.lat) }] : x.kind === 'plates' ? [{ at: x.at, len: x.len, lats: x.cols }] : [])).find((x) => Math.abs(track.gapS(x.at * track.len, s)) < 120)
  const bad = (q: number) =>
    track.rampAt(q, lat) > 0 || track.rampAt(q + 2, lat) > 0 || (vat && track.wrapS(q + 7 - vat.at * track.len) < vat.len + 7) || track.def.holes?.some((h) => Math.abs(track.gapS(q, h.at * track.len)) < 9)
  let back = 5
  while (back < 90 && bad(track.wrapS(s - back))) back++
  const at = track.wrapS(s - back)
  if (vat && Math.abs(track.gapS(at, vat.at * track.len)) < 12) return { s: at, lat: nearest(vat.lats, lat) }
  // On the side road, or beside where it will part: back to where you came from.
  const { branch } = track.laneAt(s, lat), here = track.branchAt(at, lat)
  if (branch) return { s: at, lat: here && here.fork === branch.fork ? here.mid * here.fork.side : branch.fork.side * 3 }
  const lanes = [-4, 0, 4].filter((l) => [2, 8, 14, 20].every((d) => !track.holeAt(at + d, l, -1.2) && !track.softAt(at + d, l)))
  return { s: at, lat: nearest(lanes.length ? lanes : [0], lat * 0.5) }
}

/** True while the kart is falling or on the hook; nothing else happens to it then. */
export function falling(k: Kart, track: Track, dt: number, out: Moment[]): boolean {
  if (k.sunk <= 0) return false
  const before = k.sunk, road = track.spotAt(k.s, k.lat).y
  k.sunk -= dt
  if (k.sunk > LIFT_S) {
    const { deep, wet } = pit(track, k.s, k.lat), floor = road - deep, above = k.y > floor
    k.vy -= G * dt
    k.y += k.vy * dt
    if (k.y <= floor) {
      if (above) out.push(wet ? 'splash' : 'plop')
      k.y = floor
      k.vy = 0
      k.kx *= 1 - Math.min(1, dt * 8)
      k.kz *= 1 - Math.min(1, dt * 8)
    }
    k.x += k.kx * dt
    k.z += k.kz * dt
    return true
  }
  const to = rescue(track, k.s, k.lat), p = track.spotAt(to.s, to.lat), dir = Math.atan2(p.tx, p.tz)
  if (before > LIFT_S) out.push('hooked')
  if (k.sunk > 0) {
    // Up first, then across.
    const u = 1 - k.sunk / LIFT_S, across = Math.min(1, dt * 9 * u), up = Math.min(1, dt * 6)
    k.x += (p.x - k.x) * across
    k.z += (p.z - k.z) * across
    k.y += (p.y + DROP - k.y) * up
    k.dir = wrapA(k.dir + wrapA(dir - k.dir) * across)
    k.slip *= 1 - up
    return true
  }
  if (track.gapS(k.s, to.s) < 0 && to.s > k.s) k.lap--
  Object.assign(k, { x: p.x, z: p.z, y: Math.max(k.y, p.y + 0.5), s: to.s, lat: to.lat, dir, slip: 0, v: AGAIN_V, vy: 0, kx: 0, kz: 0, air: true, sunk: 0, safe: SAFE_S })
  out.push('back')
  return true
}
