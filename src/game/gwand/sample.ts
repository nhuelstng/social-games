import type { PartyIntent, PartyView } from '../party/party'
import { card, SKY, VEREIN, VEREINE } from './cards'
import type { GwandIntent, GwandView } from './game'
import { comebacks, leaderReady, needs, other, playable, recallable, roastable, rowsFor } from './rules'

/** Somebody who taps on whatever is allowed; the test and the e2e play whole evenings with it. */
export const sample = (view: PartyView, rng: () => number): PartyIntent | null => act(view as GwandView, rng)

function act(v: GwandView, rng: () => number): GwandIntent | { type: 'start' } | null {
  const any = <T,>(a: readonly T[]): T => a[Math.floor(rng() * a.length)]
  const host = v.me === v.hostId
  const t = v.table
  if (!t) return rng() < 0.3 ? { type: 'club', club: any(VEREINE) } : host ? { type: 'start' } : null
  if (v.mine === null || v.tables[v.mine].over) {
    if (host && v.tables.every((x) => x.over)) return rng() < 0.7 ? { type: 'next' } : { type: 'lobby' }
    // A host on their own has to push those who have left.
    if (host && rng() < 0.2) return { type: 'skip', table: any(v.tables.filter((x) => !x.over)).id }
    return { type: 'watch', table: Math.floor(rng() * v.tables.length) }
  }
  const seat = t.seat!
  const me = t.sides[seat]
  const they = t.sides[other(seat)]
  if (t.phase === 'swap') return !me.busy ? null : me.swaps > 0 && rng() < 0.6 ? { type: 'swap', k: any(t.hand).k } : { type: 'keep' }
  if (t.phase === 'round') return { type: 'on' }
  if (t.phase !== 'play' || t.turn !== seat) return null
  const target = (from: { k: number }[]) => (from.length ? any(from).k : undefined)
  if (rng() < 0.1 && leaderReady(me)) {
    const need = VEREIN[me.verein].leader.needs
    if (need === 'row') return { type: 'leader', row: any(([0, 1, 2] as const).filter((r) => !me.prosit[r])) }
    return { type: 'leader', target: target(comebacks(me)), sky: Math.floor(rng() * SKY.length) }
  }
  const can = t.hand.filter((h) => playable(card(h.c), me, they))
  if (!can.length || rng() < 0.12) return { type: 'pass' }
  const h = any(can)
  const c = card(h.c)
  const need = needs(c)
  const rows = rowsFor(c, me)
  return {
    type: 'play',
    k: h.k,
    ...(rows.length ? { row: any(rows) } : {}),
    ...(need === 'comeback' ? { target: target(comebacks(me)) } : need === 'mine' ? { target: target(recallable(me)) } : need === 'theirs' ? { target: target(roastable(they)) } : {}),
  }
}
