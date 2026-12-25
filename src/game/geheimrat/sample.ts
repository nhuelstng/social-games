import type { PartyIntent, PartyView } from '../party/party'
import { type GeheimratIntent, type GeheimratView, STOVE } from './game'

/** Somebody who taps on whatever is allowed. */
export const sample = (view: PartyView, rng: () => number): PartyIntent | null => act(view as GeheimratView, rng)

function act(v: GeheimratView, rng: () => number): GeheimratIntent | null {
  const any = <T,>(a: readonly T[]): T => a[Math.floor(rng() * a.length)]
  const host = v.me === v.hostId
  const r = v.round
  if (!r) return host ? { type: 'start' } : null
  if (r.phase === 'over') return host ? { type: rng() < 0.7 ? 'again' : 'lobby' } : null
  if (host && rng() < 0.04) return { type: 'skip' }
  if (!r.role || r.out.includes(v.me)) return null
  const mayor = v.me === r.mayor
  switch (r.phase) {
    case 'reveal':
      return r.ready.includes(v.me) ? null : { type: 'ready' }
    case 'nominate':
      return mayor ? { type: 'nominate', target: any(r.choice) } : null
    case 'vote':
      return r.myVote === null ? { type: 'vote', yes: rng() < 0.65 } : null
    case 'mayor':
      return mayor ? { type: 'drop', draft: any(r.hand) } : null
    case 'clerk':
      if (v.me !== r.clerk) return null
      return r.prussian.length >= STOVE && !r.refused && rng() < 0.5 ? { type: 'stove' } : { type: 'pass', draft: any(r.hand) }
    case 'veto':
      return mayor ? { type: 'answer', yes: rng() < 0.5 } : null
    case 'power':
      if (!mayor) return null
      return r.power === 'drawer' ? { type: 'on' } : { type: 'target', target: any(r.choice) }
    case 'powered':
      return mayor ? { type: 'on' } : null
    default:
      return null
  }
}
