import type { PartyIntent, PartyView } from '../party/party'
import { LEVELS } from './bot'
import { type EsView, MODES } from './game'
import { CROSS, RINKS } from './rinks'

/** Throws more or less towards the house, sweeps and shouts now and then. */
export function sample(view: PartyView, rng: () => number): PartyIntent | null {
  const v = view as EsView, m = v.match, host = v.me === v.hostId
  const act = (i: object) => i as PartyIntent, pick = <T>(a: readonly T[]) => a[Math.floor(rng() * a.length)]
  if (!m || m.stage === 'over') {
    if (rng() < 0.2) return act({ type: 'team', team: pick([0, 1]) })
    if (!host) return null
    if (v.settings.ends !== 3 || rng() < 0.3)
      return act({ type: 'settings', settings: { ends: 3, clock: 15, rink: pick(RINKS).id, mode: pick(MODES), bots: pick([0, 1, 2]), level: pick(LEVELS) } })
    return { type: m && rng() < 0.3 ? 'lobby' : 'start' }
  }
  if (host && rng() < 0.03) return { type: 'skip' }
  if (rng() < 0.05) return act({ type: 'shout', k: pick([0, 1, 2, 3]) })
  if (m.stage !== 'aim') return null
  if (m.seats[m.turn.seat].id === v.me) {
    if (rng() < 0.3) return null
    return act({ type: 'throw', n: m.turn.n, seen: m.turn.sweeps.length, shot: { a: Math.round((rng() - 0.5) * 500), p: Math.round((CROSS + (rng() - 0.5) * 6) * 100), w: Math.round((rng() - 0.5) * 800) } })
  }
  return rng() < 0.2 ? act({ type: 'sweep', n: m.turn.n, x: rng() * 2 - 1, y: 5 + rng() * 14 }) : null
}
