import type { Input, Kart } from './physics'
import { tierOf, wrapA } from './physics'
import { aim } from './special'
import type { Track } from './track'
import type { BotLevel } from './types'

export interface Mind {
  lane: number
  /** Race time at which to pick a new lane, and to use the held item. */
  laneAt: number
  useAt: number
  drifting: boolean
}
export const newMind = (rnd: () => number): Mind => ({ lane: (rnd() - 0.5) * 7, laneAt: 0, useAt: 0, drifting: false })

const SKILL: Record<BotLevel, { drift: number; pace: number }> = {
  off: { drift: 1, pace: 0.95 },
  easy: { drift: 0, pace: 0.88 },
  normal: { drift: 1, pace: 0.955 },
  wild: { drift: 3, pace: 1.0 },
}

/** Speed factor that keeps the pack together: bots ahead of the best human ease off, bots behind push. */
export function pace(level: BotLevel, ahead: number): number {
  const band = Math.max(-0.07, Math.min(0.07, -ahead / 1100))
  return SKILL[level].pace + band
}

/** `dodge` are road spots to stay away from (lard, cows). */
export function think(track: Track, k: Kart, m: Mind, ms: number, level: BotLevel, rnd: () => number, dodge: { s: number; lat: number }[] = []): Input {
  if (ms > m.laneAt) {
    m.lane = (rnd() - 0.5) * 9
    m.laneAt = ms + 1500 + rnd() * 4000
  }
  const reach = 6 + k.v * 0.5
  const ahead = track.spotAt(k.s + reach), far = track.spotAt(k.s + reach + 14)
  // Take corners on the inside.
  const bend = (ahead.k + far.k) / 2
  let lat = m.lane * (1 - Math.min(0.8, Math.abs(bend) * 18)) + Math.max(-5, Math.min(5, bend * 110))
  for (const d of dodge) {
    const gap = d.s - k.s
    if (gap > 0 && gap < reach + 12 && Math.abs(d.lat - lat) < 2.4) lat = d.lat + (lat >= d.lat ? 2.8 : -2.8)
  }
  lat = Math.max(-6.4, Math.min(6.4, aim(track, k, lat, ms)))
  const t = track.spotAt(k.s + reach, lat)
  const off = wrapA(k.dir - Math.atan2(t.x - k.x, t.z - k.z))
  const steer = Math.max(-1, Math.min(1, off * 2.6))
  const max = SKILL[level].drift
  if (!m.drifting) m.drifting = max > 0 && Math.abs(ahead.k) > 0.026 && Math.abs(far.k) > 0.018 && Math.sign(steer) === Math.sign(ahead.k) && Math.abs(steer) > 0.3
  else if (Math.abs(far.k) < 0.014 || tierOf(k.charge) >= max || (k.drift !== 0 && steer * k.drift < -0.5)) m.drifting = false
  return { steer, drift: m.drifting, gas: true, brake: false }
}
