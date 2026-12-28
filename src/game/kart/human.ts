// A person at the keys, for tests: sees everything a fifth of a second late, and
// a key is either down or not. What feels right to this one has a chance with real thumbs.
import { DT, gridKart, type Input, type Moment, step, wrapA } from './physics'
import type { Stats } from './catalog'
import type { Track } from './track'

const LATE = 0.22

export interface Lap {
  secs: number
  /** Seconds spent beside the road or on the fence. */
  off: number
  fence: number
  bells: number[]
  drifts: number
}
/** One flying lap. `drifts`: whether they drift through the bends or only steer. */
export function humanLap(track: Track, stats: Stats, drifts: boolean): Lap {
  const k = gridKart(track, 0), seen: { dir: number; x: number; z: number; s: number; lat: number; v: number }[] = []
  const out: Lap = { secs: 0, off: 0, fence: 0, bells: [0, 0, 0], drifts: 0 }
  let key = 0, held = false, thumb = 0
  for (let t = 0; k.lap < 3 && t < 400; t += DT) {
    seen.push({ dir: k.dir, x: k.x, z: k.z, s: k.s, lat: k.lat, v: k.v })
    const e = seen[Math.max(0, seen.length - 1 - Math.round(LATE / DT))]
    // Looks a second down the road, and presses the side it lies on.
    const reach = 7 + e.v * 0.55, to = track.spotAt(e.s + reach, bendAt(track, e.s + reach) * 60), off = wrapA(e.dir - Math.atan2(to.x - e.x, to.z - e.z))
    if (Math.abs(off) > 0.13) key = Math.sign(off)
    else if (Math.abs(off) < 0.05 || Math.sign(off) !== key) key = 0
    const near = bendAt(track, e.s + 12), next = bendAt(track, e.s + 26)
    if (!held) held = drifts && Math.abs(near) > 0.016 && Math.abs(next) > 0.012 && key === Math.sign(near)
    else if (Math.abs(next) < 0.009 || next * near < 0) held = false
    thumb += Math.max(-DT * 9, Math.min(DT * 9, key - thumb))
    const i: Input = { steer: thumb, drift: held, gas: true, brake: false }, was = k.lap
    const m: Moment[] = step(k, i, { track, stats, flowers: 0, ms: 0 })
    if (was < 2) continue
    out.secs += DT
    if (Math.abs(k.lat) > 8.3) out.off += DT
    for (const x of m) x === 'fence' ? out.fence++ : x === 'hop' ? out.drifts++ : x.startsWith('bell') && out.bells[Number(x[4]) - 1]++
  }
  return out
}
const bendAt = (track: Track, s: number) => track.spotAt(s).k
