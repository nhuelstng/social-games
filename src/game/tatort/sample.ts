// What a player who taps at random would do. See ../party/party.test.ts.
import type { PartyIntent, PartyView } from '../party/party'
import type { Intent, View } from './game'

export function sample(view: PartyView, rng: () => number): PartyIntent | null {
  return choose(view as View, rng)
}

function choose(v: View, rng: () => number): Intent | null {
  const m = v.match
  const host = v.me === v.hostId
  if (!m) return host ? { type: 'start' } : null
  if (m.phase === 'over') return host ? { type: rng() < 0.5 ? 'start' : 'lobby' } : null
  if (host && (m.phase === 'reveal' || rng() < 0.02)) return { type: 'skip', phase: m.phase, act: m.act, step: m.step }
  if (m.seat < 0) return null
  const any = () => Math.floor(rng() * m.cast.length)
  switch (m.phase) {
    case 'talk':
      if (m.may && m.hand.length && rng() < 0.6) return { type: 'lay', id: m.hand[Math.floor(rng() * m.hand.length)].id }
      if (m.act < 3 && rng() < 0.05) return { type: 'confess', place: any() }
      return m.ready.includes(m.seat) ? null : { type: 'ready', on: true }
    case 'case':
      return m.ready.includes(m.seat) ? null : { type: 'ready', on: true }
    case 'search':
      return m.seats[m.seat].looked === null ? { type: 'look', place: any() } : null
    case 'alibi':
      return m.mySaid === null ? { type: 'say', place: any() } : null
    case 'accuse':
      return m.myAccusation ? null : { type: 'accuse', row: [any(), any(), any(), any()] }
    default:
      return null
  }
}
