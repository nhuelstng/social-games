// One deal of Watten: who names what, which card beats which, bidding, folding,
// and the signs across the table. Knows seats 0 to 3 (partners sit opposite,
// so 0 and 2 against 1 and 3) but nothing of rooms, people or phones.
// The variant is described in game.ts.
import { type Card, DECK, type Rank, rankOf, type Suit, suitOf } from '../schafkopf/cards'
import { shuffle } from '../party/party'

export type { Card, Rank, Suit }
export type Team = 0 | 1
export const teamOf = (seat: number) => (seat % 2) as Team
export const partnerOf = (seat: number) => (seat + 2) % 4
export const otherTeam = (t: Team) => (1 - t) as Team

/** In this order they beat everything else, whatever has been named. */
export const KRITISCHE: readonly Card[] = ['HK', 'S7', 'E7']
/** Plain order in Watten: the ten is a small card here. */
export const ORDER: readonly Rank[] = ['A', 'K', 'O', 'U', 'X', '9', '8', '7']
export const SUIT_LIST: readonly Suit[] = ['E', 'G', 'H', 'S']

export interface Call {
  schlag: Rank
  farbe: Suit
}
export type Level = 'maxi' | 'belli' | 'spitz' | 'rechte' | 'schlag' | 'trump' | 'plain'

/** What a card is worth being called, once Schlag and Farbe are known. */
export function levelOf(c: Card, call: Call): Level {
  const k = KRITISCHE.indexOf(c)
  if (k >= 0) return (['maxi', 'belli', 'spitz'] as const)[k]
  if (rankOf(c) === call.schlag) return suitOf(c) === call.farbe ? 'rechte' : 'schlag'
  return suitOf(c) === call.farbe ? 'trump' : 'plain'
}
export const isKritisch = (c: Card) => KRITISCHE.includes(c)

/** Strength without looking at the trick. Schläge are equal; the first one played wins. */
export function power(c: Card, call: Call): number {
  const byRank = 8 - ORDER.indexOf(rankOf(c))
  switch (levelOf(c, call)) {
    case 'maxi': return 60
    case 'belli': return 59
    case 'spitz': return 58
    case 'rechte': return 50
    case 'schlag': return 40
    case 'trump': return 20 + byRank
    default: return byRank
  }
}
/** Strength within a trick: a plain card of another suit than the first one can't win. */
const force = (c: Card, first: Card, call: Call) => (levelOf(c, call) === 'plain' && suitOf(c) !== suitOf(first) ? 0 : power(c, call))

export interface Play {
  seat: number
  card: Card
}
/** Who has the trick so far. */
export function leading(trick: readonly Play[], call: Call): Play {
  let best = trick[0]
  for (const p of trick) if (force(p.card, trick[0].card, call) > force(best.card, trick[0].card, call)) best = p
  return best
}
export const beats = (c: Card, trick: readonly Play[], call: Call) =>
  !trick.length || force(c, trick[0].card, call) > force(leading(trick, call).card, trick[0].card, call)

/**
 * "Trumpf oder Kritisch!" Nobody ever has to follow in Watten, with one exception:
 * if the very first card of a deal is the Rechte, the others have to play a trump or a
 * Kritischer if they hold one, until a Kritischer has beaten it.
 */
export const pressed = (trick: readonly Play[], tricksDone: number, call: Call) =>
  tricksDone === 0 && trick.length > 0 && trick.length < 4 && levelOf(trick[0].card, call) === 'rechte' && !trick.some((p) => isKritisch(p.card))

export function legalCards(hand: readonly Card[], trick: readonly Play[], tricksDone: number, call: Call): Card[] {
  if (!pressed(trick, tricksDone, call)) return [...hand]
  const must = hand.filter((c) => isKritisch(c) || suitOf(c) === call.farbe)
  return must.length ? must : [...hand]
}

/** The whole deck from the strongest card down, plain suits left out. */
export const ladder = (call: Call): Card[] => DECK.filter((c) => levelOf(c, call) !== 'plain').sort((a, b) => power(b, call) - power(a, call))

export const sorted = (hand: readonly Card[], call: Call | null): Card[] =>
  [...hand].sort((a, b) =>
    call ? power(b, call) - power(a, call) || SUIT_LIST.indexOf(suitOf(a)) - SUIT_LIST.indexOf(suitOf(b))
    // Nothing named yet: Kritische first, then by rank, because pairs are what matters now.
    : Number(isKritisch(b)) - Number(isKritisch(a)) || ORDER.indexOf(rankOf(a)) - ORDER.indexOf(rankOf(b)))

// ---------- signs ----------

/** `scratch` means nothing at all. That is what it is for. */
export const SIGNS = ['maxi', 'belli', 'spitz', 'rechte', 'schlag', 'trumps', 'blank', 'scratch'] as const
export type SignKind = (typeof SIGNS)[number]
export interface Sign {
  n: number
  seat: number
  kind: SignKind
  /** During which trick, 0 to 4. */
  trick: number
  until: number
  /** Opponents who were looking. */
  caught: number[]
}
export interface Look {
  seat: number
  at: number
  trick: number
  until: number
}
/** So long a face stays pulled: the opponents' chance to look up. */
export const SIGN_MS = 1900
export const LOOK_MS = 2400

// ---------- the deal ----------

export interface Bid {
  team: Team
  /** Who said it. `null`: nobody, it follows from the other side being gespannt. */
  by: number | null
  to: number
  /** Who of the other side wants to fold. */
  folds: number[]
  endsAt: number
}
export interface Result {
  team: Team
  points: number
  how: 'tricks' | 'fold'
}
export interface Deal {
  dealer: number
  stage: 'schlag' | 'farbe' | 'play' | 'done'
  hands: Card[][]
  /** What was not dealt. Only needed for "Schönere". */
  rest: Card[]
  /** Forehand asked for new cards; the dealer has to answer. */
  asked: 'open' | 'yes' | 'no' | null
  schlag: Rank | null
  farbe: Suit | null
  turn: number
  /** The trick on the table. A full one stays until the next card is led. */
  trick: Play[]
  /** All full tricks in order, the one still lying there included. */
  past: { by: number; cards: Play[] }[]
  stake: number
  /** The side that raised last; the next raise has to come from the other one. */
  raised: Team | null
  bid: Bid | null
  signs: Sign[]
  looks: Look[]
  result: Result | null
}

export const forehand = (d: Deal) => (d.dealer + 1) % 4
export const callOf = (d: Pick<Deal, 'schlag' | 'farbe'>): Call | null => (d.schlag && d.farbe ? { schlag: d.schlag, farbe: d.farbe } : null)
export const won = (d: Pick<Deal, 'past'>, t: Team) => d.past.filter((x) => teamOf(x.by) === t).length
export const BID_MS = 15_000

export function newDeal(dealer: number, rng: () => number): Deal {
  const deck = shuffle(DECK, rng)
  return {
    dealer,
    stage: 'schlag',
    hands: [0, 1, 2, 3].map((i) => deck.slice(i * 5, i * 5 + 5)),
    rest: deck.slice(20),
    asked: null, schlag: null, farbe: null,
    turn: (dealer + 1) % 4,
    trick: [], past: [], stake: 2, raised: null, bid: null, signs: [], looks: [], result: null,
  }
}

/** Forehand asks the dealer for new cards for both ("Schönere?"). Once per deal. */
export const askFresh = (d: Deal, seat: number): Deal => (d.stage === 'schlag' && seat === forehand(d) && !d.asked ? { ...d, asked: 'open', turn: d.dealer } : d)
export function answerFresh(d: Deal, seat: number, yes: boolean): Deal {
  if (d.stage !== 'schlag' || d.asked !== 'open' || seat !== d.dealer) return d
  const back = { ...d, asked: yes ? ('yes' as const) : ('no' as const), turn: forehand(d) }
  if (!yes) return back
  const hands = [...d.hands]
  hands[forehand(d)] = d.rest.slice(0, 5)
  hands[d.dealer] = d.rest.slice(5, 10)
  return { ...back, hands, rest: [] }
}

export const nameSchlag = (d: Deal, seat: number, r: Rank): Deal =>
  d.stage === 'schlag' && d.asked !== 'open' && seat === forehand(d) && ORDER.includes(r) ? { ...d, stage: 'farbe', schlag: r, turn: d.dealer } : d

export const gespannt = (points: number, target: number) => points >= target - 2

export function nameFarbe(d: Deal, seat: number, s: Suit, scores: readonly number[], target: number, now: number): Deal {
  if (d.stage !== 'farbe' || seat !== d.dealer || !SUIT_LIST.includes(s)) return d
  const tight = ([0, 1] as const).filter((t) => gespannt(scores[t], target))
  // One side has nothing to lose any more and would always raise. So the table does it for them.
  const bid: Bid | null = tight.length === 1 ? { team: otherTeam(tight[0]), by: null, to: 3, folds: [], endsAt: now + BID_MS } : null
  return { ...d, stage: 'play', farbe: s, turn: forehand(d), bid }
}

/** Decided as soon as one side has three tricks. */
export function playCard(d: Deal, seat: number, card: Card): Deal {
  const call = callOf(d)
  if (d.stage !== 'play' || !call || d.bid || d.turn !== seat || !d.hands[seat].includes(card)) return d
  const table = d.trick.length === 4 ? [] : d.trick
  if (!legalCards(d.hands[seat], table, d.past.length, call).includes(card)) return d
  const trick = [...table, { seat, card }]
  const next: Deal = { ...d, hands: d.hands.map((h, i) => (i === seat ? h.filter((c) => c !== card) : h)), trick, turn: (seat + 1) % 4 }
  if (trick.length < 4) return next
  const by = leading(trick, call).seat
  next.past = [...d.past, { by, cards: trick }]
  next.turn = by
  return won(next, teamOf(by)) === 3 ? { ...next, stage: 'done', result: { team: teamOf(by), points: d.stake, how: 'tricks' } } : next
}

/**
 * What this side could raise to right now, or null. A side whom the points on the table already
 * take to the target has nothing to raise for. At 2 points, that is what being gespannt means.
 */
export function raiseTo(d: Deal, team: Team, scores: readonly number[], target: number): number | null {
  if (d.stage !== 'play') return null
  if (d.bid) return d.bid.team !== team && scores[team] + d.bid.to < target ? d.bid.to + 1 : null
  return d.raised !== team && scores[team] + d.stake < target ? d.stake + 1 : null
}
/** Raising back takes the open bid along: whoever says four plays for three at least. */
export function raise(d: Deal, seat: number, to: number, scores: readonly number[], target: number, now: number): Deal {
  const team = teamOf(seat)
  if (raiseTo(d, team, scores, target) !== to) return d
  return { ...d, stake: d.bid ? d.bid.to : d.stake, raised: team, bid: { team, by: seat, to, folds: [], endsAt: now + BID_MS } }
}
export const stay = (d: Deal): Deal => (d.bid ? { ...d, stake: d.bid.to, raised: d.bid.team, bid: null } : d)
export const fold = (d: Deal): Deal => (d.bid ? { ...d, stage: 'done', bid: null, raised: d.bid.team, result: { team: d.bid.team, points: d.stake, how: 'fold' } } : d)

// ---------- signs across the table ----------

export const maySign = (d: Pick<Deal, 'stage' | 'signs' | 'past'>, seat: number) => d.stage === 'play' && !d.signs.some((s) => s.seat === seat && s.trick === d.past.length)
export const mayLook = (d: Pick<Deal, 'stage' | 'looks' | 'past'>, seat: number) => d.stage === 'play' && !d.looks.some((l) => l.seat === seat && l.trick === d.past.length)

export function makeSign(d: Deal, seat: number, kind: SignKind, now: number): Deal {
  if (!SIGNS.includes(kind) || !maySign(d, seat)) return d
  const caught = d.looks.filter((l) => l.at === seat && now < l.until).map((l) => l.seat)
  return { ...d, signs: [...d.signs, { n: d.signs.length + 1, seat, kind, trick: d.past.length, until: now + SIGN_MS, caught }] }
}
export function lookAt(d: Deal, seat: number, at: number, now: number): Deal {
  if (![0, 1, 2, 3].includes(at) || teamOf(at) === teamOf(seat) || !mayLook(d, seat)) return d
  return {
    ...d,
    looks: [...d.looks, { seat, at, trick: d.past.length, until: now + LOOK_MS }],
    signs: d.signs.map((s) => (s.seat === at && now < s.until && !s.caught.includes(seat) ? { ...s, caught: [...s.caught, seat] } : s)),
  }
}
/** Who knows what a face meant: whoever made it, their partner, and whoever was looking. */
export const knows = (s: Sign, seat: number) => teamOf(seat) === teamOf(s.seat) || s.caught.includes(seat)
