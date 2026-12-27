import type { PartyIntent, PartyView } from '../party/party'
import { plan, STYLES } from './bot'
import type { BkView } from './game'
import { EDGES } from './land'
import { nothing } from './rules'

/** Mostly plans like the computer would, sometimes draws at random. */
export function sample(view: PartyView, rng: () => number): PartyIntent | null {
  const v = view as BkView, t = v.table, host = v.me === v.hostId
  const act = (i: object) => i as PartyIntent, pick = <T>(a: readonly T[]) => a[Math.floor(rng() * a.length)]
  if (!t || t.phase === 'over') {
    if (!host) return null
    if (v.settings.years !== 6 || rng() < 0.3) return act({ type: 'settings', settings: { years: 6, bots: pick([0, 1, 2]), clock: pick([0, 90]) } })
    return { type: t && rng() < 0.4 ? 'lobby' : 'start' }
  }
  if (t.me === null) return null
  if (host && rng() < 0.03) return { type: 'skip' }
  if (t.chairs[t.me].ready) return null
  if (t.phase === 'show') return rng() < 0.5 ? act({ type: 'next', year: t.year - 1 }) : null
  if (rng() < 0.2) return act({ type: 'plan', year: t.year, ready: false, plan: { ...nothing(), track: [{ e: Math.floor(rng() * EDGES.length), t: 0 }], runs: [{ order: pick(t.orders).id, fast: 1 }] } })
  return act({ type: 'plan', year: t.year, ready: rng() < 0.7, plan: plan(t, t.me, STYLES.steady, rng) })
}
