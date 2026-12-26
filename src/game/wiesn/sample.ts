import type { PartyIntent, PartyView } from '../party/party'
import { CROWDS, HELPERS, MINUTES } from './game'
import { TENTS } from './tents'
import type { WzView } from './types'

/** A host who changes their mind, opens, sometimes closes early; the tent itself isn't part of the room. */
export function sample(view: PartyView, rng: () => number): PartyIntent | null {
  const v = view as WzView, any = <T,>(xs: readonly T[]) => xs[Math.floor(rng() * xs.length)]
  if (v.me !== v.hostId) return null
  if (!v.run) return rng() < 0.3 ? ({ type: 'settings', settings: { tent: any(TENTS).id, crowd: any(CROWDS), minutes: any(MINUTES), helpers: any(HELPERS) } } as PartyIntent) : { type: 'start' }
  if (v.run.phase === 'report') return rng() < 0.5 ? { type: 'start' } : { type: 'lobby' }
  if (rng() < 0.002) return { type: 'skip' }
  const deeds = Object.fromEntries(v.run.crew.map((c) => [c.slot, { beer: 9, food: 3, tips: 20, thrown: 1, spilled: 2 }]))
  return { type: 'report', report: { sales: 900, tips: 80, served: 9, angry: 1, thrown: 1, spilled: 2, deeds } } as PartyIntent
}
