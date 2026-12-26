import type { PartyIntent, PartyView } from '../party/party'
import { idea } from './bot'
import { GEAR, GOODS, LURES, TRICKS, type BzView } from './types'

/** A landlord who buys at random, mostly knows what to do at night, and sometimes does something odd. */
export function sample(view: PartyView, rng: () => number): PartyIntent | null {
  const v = view as BzView, r = v.run, host = v.me === v.hostId
  const act = (i: object) => i as PartyIntent, pick = <T>(a: readonly T[]) => a[Math.floor(rng() * a.length)]
  if (!r) return host ? { type: 'start' } : null
  if (r.phase === 'final') return host ? (rng() < 0.3 ? { type: 'start' } : { type: 'lobby' }) : null
  const b = r.bar
  if (r.phase === 'day') {
    if (host && rng() < 0.03) return { type: 'skip' }
    const k = rng()
    if (k < 0.3) return act({ type: 'buy', good: pick(GOODS), n: Math.floor(rng() * 4) })
    if (k < 0.35) return act({ type: 'gear', gear: pick(GEAR) })
    if (k < 0.45) return act({ type: 'lure', lure: pick(LURES) })
    if (k < 0.5) return act({ type: 'trick', trick: pick(TRICKS), target: pick(r.street).id })
    return act({ type: 'ready', on: true })
  }
  const n = b?.night
  if (!b || !n) return null
  if (rng() < 0.1) return act({ type: 'close' })
  const g = n.guests.length ? pick(n.guests) : null
  if (g && rng() < 0.1) return act({ type: pick(['home', 'serve', 'answer']), g: g.id, item: pick([...GOODS, 'wasser']), yes: rng() < 0.5 })
  return idea(b, r.stools, rng) && act(idea(b, r.stools, rng)!)
}
