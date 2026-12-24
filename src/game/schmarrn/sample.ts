// What a player who taps at random would send, see party/party.test.ts.
import type { Sample } from '../party/party.test'
import type { SchmarrnIntent, SchmarrnView } from './game'
import { QUESTIONS } from './questions'

const LIES = ['a goat in a hat', 'Seven weeks', 'the "mayor"', 'a small ladder.', 'cheese', 'To Whistle', '42', 'my aunt', 'gold']

export const sample: Sample = (view, rng): SchmarrnIntent | null => {
  const v = view as SchmarrnView
  const m = v.match
  const host = v.me === v.hostId
  const any = <T>(list: readonly T[]) => list[Math.floor(rng() * list.length)]
  if (!m) {
    if (!host) return null
    return rng() < 0.3 ? { type: 'settings', settings: { rounds: 4, cats: [any(['boarisch', 'wirklich', 'sprueche'] as const)] } } : { type: 'start' }
  }
  if (host && rng() < 0.02) return { type: 'skip' }
  if (m.phase === 'podium') return host ? (rng() < 0.5 ? { type: 'lobby' } : { type: 'start', seen: [QUESTIONS[0].id] }) : null
  if (m.phase === 'score') return host ? { type: 'next' } : null
  if (!m.ids.includes(v.me)) return null
  if (m.phase === 'write' && m.myLie === null) {
    if (rng() < 0.2 && !m.myTip) return { type: 'tip' }
    // now and then the truth, by accident
    const truth = QUESTIONS.find((q) => q.q === m.q)!.a
    return { type: 'lie', text: m.myTip && rng() < 0.5 ? m.myTip : rng() < 0.1 ? truth : `${any(LIES)}${rng() < 0.5 ? '' : ` ${any(LIES)}`}` }
  }
  if (m.phase === 'pick' && m.myPick === null) return { type: 'pick', index: any(m.options.map((_, i) => i).filter((i) => i !== m.mine)) }
  return null
}
