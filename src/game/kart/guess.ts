// Where a kart is by now, going by the last we heard of it. For a moment it is
// taken to keep turning as it did; after that it is taken to follow the road,
// which is what people do. So a silent player neither freezes nor leaves the course.
import type { KartNet } from './codec'
import { KART_R, wrapA } from './physics'
import type { Track } from './track'

/** Seconds in which the last turn still says more than the road does. */
const TURNING = 0.25
/** After this long nobody can say. */
export const GUESS_S = 3

export function guess(track: Track, n: KartNet, turn: number, secs: number): { x: number; z: number; dir: number; s: number; lat: number } {
  let { x, z, dir } = n, left = Math.min(GUESS_S, Math.max(0, secs))
  if (n.hung) left = 0
  // Whoever spins comes to a stop.
  const v = n.spinning ? n.v * Math.exp(-1.3 * left) : n.v
  for (let t = Math.min(left, TURNING); t > 0; t -= 0.05) {
    const h = Math.min(t, 0.05)
    dir += turn * h
    x += Math.sin(dir) * v * h
    z += Math.cos(dir) * v * h
  }
  const at = track.locate(x, z, n.s)
  if (left <= TURNING || Math.abs(v) < 1) return { x, z, dir, ...at }
  const from = track.along(at.s, at.lat), off = wrapA(dir - from), s = track.wrapS(at.s + Math.cos(off) * v * (left - TURNING))
  const lane = track.laneAt(s, at.lat), lat = Math.max(lane.lo + KART_R, Math.min(lane.hi - KART_R, at.lat)), p = track.spotAt(s, lat)
  return { x: p.x, z: p.z, dir: wrapA(track.along(s, lat) + off * Math.exp(-3 * (left - TURNING))), s, lat }
}
