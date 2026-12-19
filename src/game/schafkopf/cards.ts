// The Bavarian 32-card deck and the pure card logic of Schafkopf:
// which cards are trumps, who wins a trick, and which cards may be played.
// Cards are two-letter strings ('EO' = Eichel-Ober, 'HX' = Herz-Zehn) so they
// travel over the wire and into storage as plain JSON.

export type Suit = 'E' | 'G' | 'H' | 'S'
export type Rank = 'A' | 'X' | 'K' | 'O' | 'U' | '9' | '8' | '7'
export type Card = `${Suit}${Rank}`

export const SUITS: Suit[] = ['E', 'G', 'H', 'S']
export const RANKS: Rank[] = ['A', 'X', 'K', 'O', 'U', '9', '8', '7']
export const DECK: Card[] = SUITS.flatMap((s) => RANKS.map((r) => `${s}${r}` as Card))

export const SUIT_NAME: Record<Suit, string> = { E: 'Eichel', G: 'Gras', H: 'Herz', S: 'Schellen' }
export const RANK_NAME: Record<Rank, string> = {
  A: 'Sau',
  X: 'Zehn',
  K: 'König',
  O: 'Ober',
  U: 'Unter',
  9: 'Neun',
  8: 'Acht',
  7: 'Sieben',
}

export const suitOf = (c: Card) => c[0] as Suit
export const rankOf = (c: Card) => c[1] as Rank
export const cardName = (c: Card) => `${SUIT_NAME[suitOf(c)]}-${RANK_NAME[rankOf(c)]}`

const POINTS: Record<Rank, number> = { A: 11, X: 10, K: 4, O: 3, U: 2, 9: 0, 8: 0, 7: 0 }
export const points = (c: Card) => POINTS[rankOf(c)]
export const sumPoints = (cs: readonly Card[]) => cs.reduce((n, c) => n + points(c), 0)

/**
 * What makes a game's trumps. Sauspiel, Solo and Ramsch use Ober + Unter + a
 * trump suit; Wenz only Unter; Geier only Ober; Farbwenz Unter + a suit.
 */
export interface TrumpRule {
  ober: boolean
  unter: boolean
  suit: Suit | null
}

const SUIT_ORDER: Suit[] = ['E', 'G', 'H', 'S']

/** Trumps from highest to lowest. */
export function trumpOrder(t: TrumpRule): Card[] {
  const out: Card[] = []
  if (t.ober) out.push(...SUIT_ORDER.map((s) => `${s}O` as Card))
  if (t.unter) out.push(...SUIT_ORDER.map((s) => `${s}U` as Card))
  if (t.suit) out.push(...plainOrder(t).map((r) => `${t.suit}${r}` as Card))
  return out
}

/** Ranks of a plain (non-trump) suit from highest to lowest. */
function plainOrder(t: TrumpRule): Rank[] {
  return (['A', 'X', 'K', 'O', 'U', '9', '8', '7'] as Rank[]).filter(
    (r) => !(r === 'O' && t.ober) && !(r === 'U' && t.unter),
  )
}

export function isTrump(c: Card, t: TrumpRule): boolean {
  const r = rankOf(c)
  return (r === 'O' && t.ober) || (r === 'U' && t.unter) || suitOf(c) === t.suit
}

/** 'T' for trump, otherwise the suit. Following suit means matching this. */
export function group(c: Card, t: TrumpRule): Suit | 'T' {
  return isTrump(c, t) ? 'T' : suitOf(c)
}

/** Strength of a card in a trick where `led` was led. Higher wins; 0 = can't win. */
function strength(c: Card, led: Suit | 'T', t: TrumpRule): number {
  if (isTrump(c, t)) {
    const order = trumpOrder(t)
    return 100 + (order.length - order.indexOf(c))
  }
  if (suitOf(c) !== led) return 0
  const order = plainOrder(t)
  return 1 + (order.length - order.indexOf(rankOf(c)))
}

/** Index (into `cards`) of the card that wins the trick. */
export function trickWinner(cards: readonly Card[], t: TrumpRule): number {
  const led = group(cards[0], t)
  let best = 0
  for (let i = 1; i < cards.length; i++) {
    if (strength(cards[i], led, t) > strength(cards[best], led, t)) best = i
  }
  return best
}

/** Sort a hand for display: trumps first (high to low), then suits. */
export function sortHand(cards: readonly Card[], t: TrumpRule): Card[] {
  const trumps = trumpOrder(t)
  const plain = plainOrder(t)
  // alternate colours so neighbouring suits are easy to tell apart
  const suitSeq: Suit[] = ['E', 'H', 'G', 'S']
  const key = (c: Card) =>
    isTrump(c, t) ? trumps.indexOf(c) : 100 + suitSeq.indexOf(suitOf(c)) * 10 + plain.indexOf(rankOf(c))
  return [...cards].sort((a, b) => key(a) - key(b))
}

/** Fisher-Yates with an injected rng, so the host's deal is reproducible in tests. */
export function shuffle<T>(arr: readonly T[], rng: () => number): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
