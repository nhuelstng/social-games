import type { PartyIntent, PartyView } from '../party/party'
import { GOODS, none } from './board'
import { idea } from './bot'
import { type GmView, peekView } from './game'
import { FAVOURS } from './laws'
import { HOUSES } from './rules'

/** Mostly plays sensibly, sometimes just taps on something. */
export function sample(view: PartyView, rng: () => number): PartyIntent | null {
  const v = view as GmView, t = v.table, host = v.me === v.hostId
  const act = (i: object) => i as PartyIntent, pick = <T>(a: readonly T[]) => a[Math.floor(rng() * a.length)]
  if (!t || t.stage.k === 'over') {
    if (!host) return null
    if (v.settings.target !== 9 || rng() < 0.3) return act({ type: 'settings', settings: { target: 9, bots: pick([0, 1, 2]), clock: pick([0, 90]) } })
    return { type: t && rng() < 0.4 ? 'lobby' : 'start' }
  }
  const p = peekView(t)
  if (!p) return null
  if (host && rng() < 0.05) return { type: 'skip' }
  if (rng() < 0.05)
    return act(pick([
      { type: 'farm', at: Math.floor(rng() * 60) }, { type: 'road', at: Math.floor(rng() * 90) }, { type: 'house', at: Math.floor(rng() * 60), house: pick(HOUSES) },
      { type: 'bank', give: pick(GOODS), want: pick(GOODS) }, { type: 'favour', favour: pick(FAVOURS), sign: 'sun' }, { type: 'vote', law: 1, treats: 2 }, { type: 'page', i: 1 }, { type: 'kneissl', at: Math.floor(rng() * 20) },
      { type: 'offer', give: { ...none(), [pick(GOODS)]: 1 }, want: { ...none(), [pick(GOODS)]: 1 } }, { type: 'unoffer' }, { type: 'buy' }, { type: 'snack', want: pick(GOODS) },
    ]))
  const m = idea(p, rng, rng() < 0.7)
  return m && act(m)
}
