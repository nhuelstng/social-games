import type { PartyIntent, PartyView } from '../party/party'
import { MINUTES, SIZES } from './game'
import { PLACES } from './map'
import type { RnView } from './types'

/** Only the host has anything to say to the room; the nights themselves aren't part of it. */
export function sample(view: PartyView, rng: () => number): PartyIntent | null {
  const v = view as RnView, any = <T,>(xs: readonly T[]) => xs[Math.floor(rng() * xs.length)]
  if (v.me !== v.hostId) return null
  if (!v.round) return rng() < 0.3 ? ({ type: 'settings', settings: { map: any(PLACES).id, size: any(SIZES), minutes: any(MINUTES) } } as PartyIntent) : { type: 'start' }
  if (v.round.phase === 'over') return rng() < 0.5 ? { type: 'start' } : { type: 'lobby' }
  if (rng() < 0.9) return rng() < 0.01 ? { type: 'skip' } : null
  return { type: 'report', report: { winner: any([1, 2]), secs: 120, fates: [{ slot: 0, by: 1, secs: 30 }], harm: { 1: 1 } } } as PartyIntent
}
