// What a player who taps at random would do. See ../party/party.test.ts.
import type { PartyIntent, PartyView } from '../party/party'
import type { Intent, View } from './game'

export function sample(view: PartyView, rng: () => number): PartyIntent | null {
  return choose(view as View, rng)
}

function choose(v: View, rng: () => number): Intent | null {
  const r = v.round
  const host = v.me === v.hostId
  if (!r) return host ? { type: 'start' } : null
  const one = <T>(xs: T[]) => xs[Math.floor(rng() * xs.length)]
  if (r.phase === 'end') return host ? { type: rng() < 0.5 ? 'start' : 'lobby' } : null
  if (host && rng() < 0.02) return { type: 'skip', phase: r.phase }
  if (r.status === 'watching') return null
  const others = r.alive.filter((id) => id !== v.me)
  if (!others.length) return null
  if (r.phase === 'shot' && r.shooter === v.me) return { type: 'shoot', target: rng() < 0.1 ? null : one(others) }
  if (r.status === 'ghost') {
    if (r.phase === 'night' && r.offers?.length) return { type: 'ask', choice: Math.floor(rng() * r.offers.length) }
    return r.phase === 'day' ? { type: 'bet', target: one(others) } : null
  }
  switch (r.phase) {
    case 'reveal':
      return { type: 'ready' }
    case 'night':
      if (!r.myAnswer) return { type: 'answer', target: one(others) }
      return r.myAct ? null : { type: 'act', target: one(others.filter((id) => id !== r.notAgain && !(r.role === 'wolpi' && r.roles[id] === 'wolpi'))) }
    case 'day':
      return rng() < 0.3 ? { type: 'enough', on: rng() < 0.9 } : null
    case 'vote':
      if (r.myVote !== undefined) return null
      return { type: 'vote', target: rng() < 0.1 ? null : one(r.runoff ? others.filter((id) => r.runoff!.includes(id)) : others) }
    default:
      return null
  }
}
