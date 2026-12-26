import type { PartyIntent, PartyView } from '../party/party'
import { PEOPLE_IDS } from './catalog'
import { LEVELS, MINUTES, MODES, RIVALS } from './game'
import { MAPS } from './land'
import type { BvView } from './types'

/** People who can't decide on a village, and a host who does; the battle itself isn't part of the room. */
export function sample(view: PartyView, rng: () => number): PartyIntent | null {
  const v = view as BvView, any = <T,>(xs: readonly T[]) => xs[Math.floor(rng() * xs.length)]
  if (!v.run && rng() < 0.4) return { type: 'pick', people: any(PEOPLE_IDS) } as PartyIntent
  if (v.me !== v.hostId) return null
  if (!v.run) return rng() < 0.4 ? ({ type: 'settings', settings: { map: any(MAPS).id, mode: any(MODES), rivals: any(RIVALS), level: any(LEVELS), minutes: any(MINUTES), brisk: rng() < 0.5 } } as PartyIntent) : { type: 'start' }
  if (v.run.phase === 'over') return rng() < 0.5 ? { type: 'start' } : { type: 'lobby' }
  if (rng() < 0.002) return { type: 'skip' }
  if (rng() > 0.05) return null
  const tally = v.run.sides.map(() => ({ gathered: 900, raised: 20, beaten: 9, lost: 5, razed: 1, age: 3, score: 400 }))
  return { type: 'report', n: v.run.n, outcome: { team: 0, how: 'last', seconds: 900, tally } } as PartyIntent
}
