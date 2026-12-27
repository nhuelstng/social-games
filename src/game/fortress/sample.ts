import type { PartyIntent, PartyView } from '../party/party'
import { LEVELS, MINUTES, MODES, RIVALS, WAVES } from './game'
import { LANDS } from './land'
import type { FtView } from './types'

/** A host who can't make up their mind; the siege itself isn't part of the room. */
export function sample(view: PartyView, rng: () => number): PartyIntent | null {
  const v = view as FtView, any = <T,>(xs: readonly T[]) => xs[Math.floor(rng() * xs.length)]
  if (v.me !== v.hostId) return null
  if (!v.run) return rng() < 0.4 ? ({ type: 'settings', settings: { mode: any(MODES), land: any(LANDS).id, level: any(LEVELS), waves: any(WAVES), rivals: any(RIVALS), allied: rng() < 0.5, minutes: any(MINUTES), brisk: rng() < 0.5 } } as PartyIntent) : { type: 'start' }
  if (v.run.phase === 'over') return rng() < 0.5 ? { type: 'start' } : { type: 'lobby' }
  if (rng() < 0.002) return { type: 'skip' }
  if (rng() > 0.05) return null
  const tally = v.run.sides.map(() => ({ made: 900, raised: 20, beaten: 9, lost: 5, folk: 30, score: 400 }))
  return { type: 'report', n: v.run.n, outcome: { team: 0, how: 'last', seconds: 900, waves: 3, tally } } as PartyIntent
}
