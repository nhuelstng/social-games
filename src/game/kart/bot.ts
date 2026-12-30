import type { Input, Kart } from './physics'
import { tierOf, wrapA } from './physics'
import { aim, type Dodge, drowned, hazards, passable } from './special'
import type { Fork, Track } from './track'
import type { BotLevel } from './types'

export interface Mind {
  lane: number
  /** Race time at which to pick a new lane, and to use the held item. */
  laneAt: number
  useAt: number
  drifting: boolean
  /** The fork ahead, and whether to leave the main road there. */
  fork?: Fork
  leave: boolean
}
export const newMind = (rnd: () => number): Mind => ({ lane: (rnd() - 0.5) * 7, laneAt: 0, useAt: 0, drifting: false, leave: false })

const SKILL: Record<BotLevel, { drift: number; pace: number; start: number }> = {
  off: { drift: 1, pace: 0.95, start: 0 },
  easy: { drift: 0, pace: 0.88, start: 0 },
  normal: { drift: 1, pace: 0.955, start: 0.35 },
  wild: { drift: 3, pace: 1.0, start: 0.7 },
}

/** Seconds of boost off the line; the better ones manage a flying start more often. */
export const launch = (level: BotLevel, rnd: () => number) => (rnd() < SKILL[level].start ? 0.5 + rnd() * 0.7 : 0)

/** Speed factor that keeps the pack together: bots ahead of the best human ease off, bots behind push. */
export function pace(level: BotLevel, ahead: number): number {
  const band = Math.max(-0.07, Math.min(0.07, -ahead / 1100))
  return SKILL[level].pace + band
}

/** `dodge` are road spots to stay away from (lard, cows). */
export function think(track: Track, k: Kart, m: Mind, ms: number, level: BotLevel, rnd: () => number, dodge: Dodge[] = []): Input {
  if (ms > m.laneAt) {
    m.lane = (rnd() - 0.5) * 9
    m.laneAt = ms + 1500 + rnd() * 4000
  }
  const reach = 6 + k.v * 0.5, ahead40 = track.forksAt(k.s + 40), forks = ahead40.length ? ahead40 : track.forksAt(k.s)
  if (!m.fork || !forks.includes(m.fork)) {
    // Of three roads each side road gets its share, the middle one the rest.
    const roll = forks.length ? rnd() : 1
    let sum = 0
    const pick = forks.find((f) => roll < (sum += f.bots ?? 0.4))
    const dry = pick ?? forks.find((f) => drowned(track, f, k, ms))
    m.leave = !!dry && passable(track, dry, k, ms)
    m.fork = dry ?? forks[0]
  }
  const fork = m.fork
  // The middle of the road ahead, and how far from it there is room.
  const side = fork && m.leave ? track.branchAt(k.s + reach, fork.side) : undefined
  const mid = side && side.fork === fork ? side.mid * fork.side : 0, room = mid && fork ? fork.w - 1.6 : 6.4
  const ahead = track.spotAt(k.s + reach), far = track.spotAt(k.s + reach + 14)
  // Take corners on the inside.
  const bend = (ahead.k + far.k) / 2
  let lat = mid + (m.lane * (1 - Math.min(0.8, Math.abs(bend) * 18)) + Math.max(-5, Math.min(5, bend * 110))) * (room / 6.4)
  // Of all lanes, the one with the least trouble ahead that doesn't lie far off.
  const near = [...dodge.map((d) => ({ ...d, s: k.s + track.gapS(k.s, d.s) })).filter((d) => d.s - k.s > 0 && d.s - k.s < reach + 12), ...hazards(track, k, ms, reach + 22)]
  if (near.length) {
    const want = lat
    let best = Infinity
    for (let c = mid - room; c <= mid + room + 0.1; c += 0.8) {
      let cost = Math.abs(c - want) + 0.4 * Math.abs(c - k.lat)
      for (const { s, lat: at, w = 2.8 } of near) {
        const over = w - Math.abs(c - at), soon = 1.4 - (s - k.s) / (reach + 22)
        if (over > 0) cost += (12 + 6 * over) * soon
        // Changing sides right in front of it is too late.
        else if (s - k.s < 14 && (c - at) * (k.lat - at) < 0) cost += 14
      }
      if (cost < best) (best = cost), (lat = c)
    }
  }
  lat = Math.max(mid - room, Math.min(mid + room, lat))
  if (!mid) lat = aim(track, k, lat, ms)
  const t = track.spotAt(k.s + reach, lat)
  const off = wrapA(k.dir - Math.atan2(t.x - k.x, t.z - k.z))
  const steer = Math.max(-1, Math.min(1, off * 2.6))
  const max = SKILL[level].drift
  if (!m.drifting) m.drifting = max > 0 && Math.abs(ahead.k) > 0.026 && Math.abs(far.k) > 0.018 && Math.sign(steer) === Math.sign(ahead.k) && Math.abs(steer) > 0.3
  // Not in the middle of a tight bend: the boost would carry them out of it.
  else if (Math.abs(far.k) < 0.014 || (tierOf(k.charge) >= max && Math.abs(far.k) < 0.032) || (k.drift !== 0 && steer * k.drift < -0.5)) m.drifting = false
  return { steer, drift: m.drifting, gas: true, brake: false }
}
