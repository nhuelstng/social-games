import type { PartyIntent, PartyView } from '../party/party'
import { chooseCard, chooseFarbe, chooseSchlag, chooseSign, reply, wantsRaise } from './bot'
import { peekView, type WattenIntent, type WattenView } from './game'
import { DECK } from '../schafkopf/cards'
import { ORDER, SIGNS, SUIT_LIST, teamOf } from './rules'

/** Mostly plays sensibly, sometimes just taps on something. */
export function sample(view: PartyView, rng: () => number): PartyIntent | null {
  const v = view as WattenView, t = v.table, host = v.me === v.hostId
  const act = (i: WattenIntent) => i as PartyIntent, pick = <T>(a: readonly T[]) => a[Math.floor(rng() * a.length)]
  if (!t || t.over !== null) {
    if (rng() < 0.2) return act(rng() < 0.5 ? { type: 'sit', seat: Math.floor(rng() * 4) } : { type: 'face', face: Math.floor(rng() * 6) })
    if (!host) return null
    if (rng() < 0.2) return act({ type: 'settings', settings: { target: 11, fresh: rng() < 0.5 } })
    return { type: t && rng() < 0.4 ? 'lobby' : 'start' }
  }
  const p = peekView(t, v.settings.target)
  if (t.stage === 'done') return act({ type: rng() < 0.1 ? 'show' : 'next' })
  if (host && rng() < 0.05) return { type: 'skip' }
  if (rng() < 0.05)
    return act(pick<WattenIntent>([
      { type: 'raise', to: 3 }, { type: 'card', card: pick(DECK) }, { type: 'look', at: Math.floor(rng() * 4) }, { type: 'sign', kind: pick(SIGNS) },
      { type: 'schlag', rank: pick(ORDER) }, { type: 'farbe', suit: pick(SUIT_LIST) }, { type: 'answer', to: 3, yes: false }, { type: 'freshly', yes: true },
    ]))
  if (!p) return null
  const me = p.seat
  if (t.bid && t.bid.team !== teamOf(me)) {
    const a = reply(p, t.canRaise !== null, rng)
    return act(a === 'raise' ? { type: 'raise', to: t.canRaise! } : { type: 'answer', to: t.bid.to, yes: a === 'stay' })
  }
  if (t.maySign && rng() < 0.2) {
    const kind = chooseSign(p, rng)
    if (kind) return act({ type: 'sign', kind })
  }
  if (t.bid || t.turn !== me) return null
  if (t.stage === 'schlag') return act(t.asked === 'open' ? { type: 'freshly', yes: rng() < 0.5 } : t.canAsk && rng() < 0.3 ? { type: 'fresh' } : { type: 'schlag', rank: chooseSchlag(p, rng) })
  if (t.stage === 'farbe') return act({ type: 'farbe', suit: chooseFarbe(p, rng) })
  if (t.canRaise !== null && wantsRaise(p, rng)) return act({ type: 'raise', to: t.canRaise })
  return act({ type: 'card', card: chooseCard(p, rng) })
}
