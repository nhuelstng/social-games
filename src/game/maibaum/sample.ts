import type { PartyIntent, PartyView } from '../party/party'
import { MINUTES, SIZES } from './game'
import { MAPS } from './maps'
import type { MbView } from './types'

/** People pick a village, the host sends them out twice; the nights themselves aren't part of the room. */
export function sample(view: PartyView, rng: () => number): PartyIntent | null {
  const v = view as MbView, any = <T,>(xs: readonly T[]) => xs[Math.floor(rng() * xs.length)]
  if (!v.match && rng() < 0.3) return { type: 'village', team: any([0, 1]) } as PartyIntent
  if (v.me !== v.hostId) return null
  if (!v.match) return rng() < 0.3 ? ({ type: 'settings', settings: { map: any(MAPS).id, size: any(SIZES), minutes: any(MINUTES) } } as PartyIntent) : { type: 'start' }
  if (v.match.phase === 'dawn') return { type: 'next' }
  if (v.match.phase === 'final') return rng() < 0.5 ? { type: 'start' } : { type: 'lobby' }
  if (rng() < 0.002) return { type: 'skip' }
  const deeds = Object.fromEntries(v.match.crew.map((c) => [c.slot, { carried: 12, caught: 1, saved: 0, tickled: 1, noise: 2 }]))
  return { type: 'report', report: { stolen: rng() < 0.05, crates: 3, caught: 2, saves: 1, far: 60, secs: 120, mess: 4, deeds } } as PartyIntent
}
