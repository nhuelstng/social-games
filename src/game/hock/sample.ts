// What a player who taps at random would send, see party/party.test.ts.
import type { Sample } from '../party/party.test'
import { GLASSES, type HockIntent, type HockView } from './game'

export const sample: Sample = (view, rng): HockIntent | null => {
  const v = view as HockView, m = v.match, host = v.me === v.hostId
  const any = <T>(list: readonly T[]) => list[Math.floor(rng() * list.length)]
  if (rng() < 0.03) return { type: 'glass', glass: any(GLASSES) }
  if (!m) {
    if (!host) return null
    return rng() < 0.4 ? { type: 'settings', settings: { crowd: any(['new', 'friends'] as const), cheeky: rng() < 0.5, cards: 12 } } : { type: 'start', seen: ['nia0'] }
  }
  if (m.over) return host ? (rng() < 0.5 ? { type: 'lobby' } : { type: 'start' }) : null
  const r = m.round
  if (r.phase === 'show') return m.rule && rng() < 0.1 ? { type: 'caught', who: any(v.players).id } : { type: 'next', n: r.n, phase: 'show' }
  if (rng() < 0.02) return { type: 'swap', n: r.n }
  if (host && rng() < 0.02) return { type: 'next', n: r.n, phase: 'ask' }
  if (r.mine !== undefined || !r.ids.includes(v.me)) return null
  const answer = {
    wer: any(r.ids), nia: rng() < 0.4, schwindel: rng() < 0.5, oder: any([0, 1]), kennst: any([0, 1, 2, 3]),
    zahl: [rng() < 0.5, Math.floor(rng() * (r.ids.length + 1))] as [boolean, number],
    schnell: rng() < 0.1 ? -1 : Math.floor(200 + rng() * 600), paar: rng() < 0.6, regel: any(r.offer), wasser: null,
  }[r.kind]
  return { type: 'answer', n: r.n, answer: r.kind !== 'paar' && r.kind !== 'regel' && r.kind !== 'schnell' && rng() < 0.05 ? null : answer }
}
