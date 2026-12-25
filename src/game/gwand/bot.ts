// The Wirt: plays when you are alone, when the table is odd, and for anybody
// whose phone has gone. Looks one move ahead and knows only what a player in
// that seat would know: never the other hand, never the order of a deck.
import type { Env } from '../party/party'
import { card, SKY, VEREIN } from './cards'
import { comebacks, type Duel, leaderReady, type Move, move, needs, other, playable, recallable, roastable, rowsFor, type Seat, total } from './rules'

/** Every move that is allowed right now. */
export function moves(d: Duel, seat: Seat): Move[] {
  const me = d.sides[seat]
  const they = d.sides[other(seat)]
  const out: Move[] = [{ type: 'pass' }]
  const seen = new Set<string>()
  for (const { k, c } of me.hand) {
    // The second Schuhplattler has nothing new to offer.
    if (seen.has(c)) continue
    seen.add(c)
    const def = card(c)
    if (!playable(def, me, they)) continue
    const need = needs(def)
    if (need === 'row') for (const row of rowsFor(def, me)) out.push({ type: 'play', k, row })
    else if (need === 'mine') for (const u of recallable(me)) out.push({ type: 'play', k, target: u.k })
    else if (need === 'theirs') for (const u of roastable(they)) out.push({ type: 'play', k, target: u.k })
    else if (need === 'comeback' && comebacks(me).length) for (const u of comebacks(me)) out.push({ type: 'play', k, target: u.k })
    else out.push({ type: 'play', k })
  }
  if (leaderReady({ ...me, deckLeft: me.deck.length })) {
    const need = VEREIN[me.verein].leader.needs
    if (need === 'row') for (const row of [0, 1, 2] as const) me.prosit[row] || out.push({ type: 'leader', row })
    else if (need === 'gone') for (const u of comebacks(me)) out.push({ type: 'leader', target: u.k })
    else if (need === 'sky') for (let sky = 0; sky < SKY.length; sky++) out.push({ type: 'leader', sky })
    else out.push({ type: 'leader' })
  }
  return out
}

/** What a card is worth while it is still in the hand. */
function worth(c: string): number {
  const d = card(c)
  if (d.kind === 'guest') {
    const extra = { spy: 11, medic: 7, bond: 4, muster: 3, cheer: 3, slap: 4 }
    return (d.ability === 'spy' ? 0 : d.power) + (d.ability ? extra[d.ability] : 0)
  }
  return { prosit: 9, watschn: 8, roast: 9, brotzeit: 6, weather: 6, clear: 4 }[d.kind]
}
/** An unknown card, on average. */
const CARD = 7

export function think(d: Duel, seat: Seat, env: Env): Move {
  const me = d.sides[seat]
  const they = d.sides[other(seat)]
  const lead = (x: Duel) => total(x.sides[seat], x.weather) - total(x.sides[other(seat)], x.weather)
  const now = lead(d)
  const wins = (l: number) => l > 0 || (l === 0 && me.verein === 'minga' && they.verein !== 'minga')
  const last = me.buttons === 1
  if (they.passed && wins(now)) return { type: 'pass' }

  const before = me.hand.reduce((a, h) => a + worth(h.c), 0)
  const options = moves(d, seat)
    .filter((m) => m.type !== 'pass')
    .map((m) => {
      // Look at the table after the move, before anybody counts or cleans up.
      const x = move({ ...d, sides: withoutPass(d, seat) }, seat, m, { now: env.now, rng: () => 0.5 })
      const drew = x.log[x.log.length - 1]?.drew ?? 0
      const hand = x.sides[seat].hand
      // Cards drawn are unknown until they are drawn.
      const known = hand.filter((h) => me.hand.some((o) => o.k === h.k) || me.gone.some((o) => o.k === h.k) || me.rows.flat().some((o) => o.k === h.k))
      const cost = before - known.reduce((a, h) => a + worth(h.c), 0) - drew * CARD + (m.type === 'leader' ? 5 : 0)
      return { m, gain: lead(x) - now, cost }
    })
  if (!options.length) return { type: 'pass' }

  if (they.passed) {
    // They are done: the cheapest move that turns it around, or the best step towards it.
    const enough = options.filter((o) => wins(now + o.gain)).sort((a, b) => a.cost - b.cost)[0]
    if (enough) return enough.m
    const reach = options.map((o) => o.gain).filter((g) => g > 0).sort((a, b) => b - a).slice(0, last ? 9 : 3).reduce((a, b) => a + b, 0)
    if (!last && !wins(now + reach)) return { type: 'pass' }
    return options.sort((a, b) => b.gain - a.gain)[0].m
  }

  const best = options.map((o) => ({ ...o, v: o.gain - 0.55 * o.cost + env.rng() * 1.5 })).sort((a, b) => b.v - a.v)[0]
  if (!last) {
    const spare = me.hand.length - they.hand.length
    // Far ahead, or far behind: keep the rest for the next round.
    if (now > 22 + env.rng() * 8 && spare <= 2) return { type: 'pass' }
    if (now < -24 - env.rng() * 10) return { type: 'pass' }
    // One round up already: make them pay for this one, but not at any price.
    if (they.buttons === 1 && spare < -1 && best.gain < 12) return { type: 'pass' }
    if (me.hand.length <= 4 && they.buttons === 2 && best.gain < 14) return { type: 'pass' }
    // An empty hand in the last round is a sad sight.
    if (me.hand.length <= 2 && best.gain < 20) return { type: 'pass' }
  } else if (they.buttons === 2 && wins(now) && now > 25 && me.hand.length <= they.hand.length) {
    // Must win this one and the next.
    return { type: 'pass' }
  }
  if (best.v < -4 && !last) return { type: 'pass' }
  return best.m
}

/** For looking ahead: the other side has not passed, so the move never ends the round. */
function withoutPass(d: Duel, seat: Seat): Duel['sides'] {
  const sides = [...d.sides] as Duel['sides']
  const o = other(seat)
  // Someone with an empty hand would pass by themselves; a dummy card keeps them in.
  sides[o] = { ...sides[o], passed: false, hand: [{ k: 0, c: 'himmel' }] }
  return sides
}

/** Which cards to exchange before the game: doubles of a procession, too much weather, weak singles. */
export function reject(d: Duel, seat: Seat): number | null {
  const { hand, swaps } = d.sides[seat]
  if (swaps < 1) return null
  const seen = new Set<string>()
  for (const { k, c } of hand) {
    const def = card(c)
    const twice = seen.has(c)
    seen.add(c)
    if (twice && def.ability === 'muster') return k
  }
  const weather = hand.filter((h) => ['weather', 'clear'].includes(card(h.c).kind))
  if (weather.length > 1) return weather[0].k
  const weak = hand.filter((h) => card(h.c).kind === 'guest' && worth(h.c) < 5).sort((a, b) => worth(a.c) - worth(b.c))[0]
  return weak?.k ?? null
}
