// The computer at the table. It gets a `Peek`: what somebody in that seat could know, and
// nothing else. It imagines the hidden cards many times over (`imagine`), leaning on what has been
// said, shown and signed, plays each version through in its head and counts how often
// its side takes the deal. Bidding and folding follow from that number and from what the match is worth.
import { DECK, rankOf, suitOf } from '../schafkopf/cards'
import {
  beats, type Bid, type Call, type Card, gespannt, isKritisch, leading, legalCards, levelOf, ORDER, otherTeam, type Play, power, type Rank, type Sign,
  type SignKind, SUIT_LIST, type Suit, type Team, teamOf,
} from './rules'

export interface Peek {
  seat: number
  dealer: number
  hand: Card[]
  schlag: Rank | null
  farbe: Suit | null
  turn: number
  trick: Play[]
  past: { by: number; cards: Play[] }[]
  stake: number
  raised: Team | null
  bid: Bid | null
  /** Only the signs this seat understood. */
  signs: Sign[]
  scores: readonly number[]
  target: number
}

type Rng = () => number
/** Hidden hands dreamt up per question. More hardly changes the answers, only the time. */
const DREAMS = 70

const weight = (hand: readonly Card[], call: Call) =>
  hand.reduce((n, c) => {
    const l = levelOf(c, call)
    return n + (isKritisch(c) ? 5 : l === 'rechte' ? 4 : l === 'schlag' ? 3 : l === 'trump' ? 1.2 - ORDER.indexOf(rankOf(c)) / 12 : rankOf(c) === 'A' ? 0.4 : 0)
  }, 0)

/** The cards a sign speaks of. */
function meant(kind: SignKind, call: Call): (c: Card) => boolean {
  if (kind === 'maxi' || kind === 'belli' || kind === 'spitz' || kind === 'rechte' || kind === 'schlag') return (c) => levelOf(c, call) === kind
  return (c) => levelOf(c, call) === 'trump'
}

/** One way the hidden cards may lie. */
function imagine(p: Peek, call: Call | null, rng: Rng): Card[][] {
  const played = [...p.past.flatMap((x) => x.cards), ...(p.trick.length < 4 ? p.trick : [])]
  const seen = new Set<Card>([...p.hand, ...played.map((x) => x.card)])
  const hidden = DECK.filter((c) => !seen.has(c))
  const left = (seat: number) => 5 - played.filter((x) => x.seat === seat).length
  let best: Card[][] = [], most = -Infinity
  // The more there is to go by, the more often to think again.
  const tries = p.raised !== null || p.bid ? 5 : 3
  for (let t = 0; t < tries; t++) {
    const pool = [...hidden]
    const draw = () => pool.splice(Math.floor(rng() * pool.length), 1)[0]
    const hands: Card[][] = [[], [], [], []]
    if (call)
      for (const s of p.signs) {
        if (s.seat === p.seat || s.kind === 'scratch' || s.kind === 'blank') continue
        // A partner is believed. What the others show each other may be meant for us.
        if (teamOf(s.seat) !== teamOf(p.seat) && rng() > 0.75) continue
        const fits = meant(s.kind, call)
        // They may have played what they showed.
        const out = played.filter((x) => x.seat === s.seat && fits(x.card)).length
        for (let k = (s.kind === 'trumps' ? 2 : 1) - out; k > 0 && hands[s.seat].length < left(s.seat); k--) {
          const at = pool.findIndex(fits)
          if (at >= 0) hands[s.seat].push(...pool.splice(at, 1))
        }
      }
    for (const seat of [0, 1, 2, 3]) if (seat !== p.seat) while (hands[seat].length < left(seat)) hands[seat].push(draw())
    hands[p.seat] = [...p.hand]
    if (!call) return hands
    // People name what they hold, and mostly raise when they are strong.
    let score = rng() * 1.6
    const all = (seat: number) => [...hands[seat], ...played.filter((x) => x.seat === seat).map((x) => x.card)]
    const first = (p.dealer + 1) % 4
    if (first !== p.seat && all(first).some((c) => rankOf(c) === call.schlag)) score += 1.6
    if (p.dealer !== p.seat) score += Math.min(3, all(p.dealer).filter((c) => suitOf(c) === call.farbe).length) * 0.6
    const loud = p.bid ? (p.bid.by === null ? null : p.bid.team) : p.raised
    if (loud !== null) score += (weight(hands[loud], call) + weight(hands[loud + 2], call)) * (loud === teamOf(p.seat) ? 0 : 0.2)
    for (const s of p.signs) if (s.kind === 'blank' && s.seat !== p.seat) score -= weight(hands[s.seat], call) * 0.7
    if (score > most) [best, most] = [hands, score]
  }
  return best
}

/** Quick common sense for a single card; both the dreams and the real play lean on it. */
function sensible(hand: readonly Card[], trick: readonly Play[], done: number, call: Call, seat: number, mine: number, theirs: number): Card {
  const cards = legalCards(hand, trick, done, call).sort((a, b) => power(a, call) - power(b, call))
  const low = cards[0], high = cards[cards.length - 1]
  if (cards.length === 1) return low
  if (!trick.length) {
    // The Rechte first pulls everybody's trumps. Otherwise from the top while it decides things.
    const right = cards.find((c) => levelOf(c, call) === 'rechte')
    if (done === 0 && right) return right
    if (mine === 2 || theirs === 2) return high
    const small = cards.filter((c) => power(c, call) < 40)
    return power(high, call) >= 40 && small.length < cards.length - 1 ? cards[cards.length - 2] : small.length ? small[small.length - 1] : high
  }
  const best = leading(trick, call)
  const winners = cards.filter((c) => beats(c, trick, call))
  const last = trick.length === 3
  if (!winners.length) return low
  if (teamOf(best.seat) === teamOf(seat) && (last || power(best.card, call) >= 40)) return low
  if (last || theirs === 2) return last ? winners[0] : winners[winners.length - 1]
  // In the middle: something solid, but not the best if less will do.
  return winners.find((c) => power(c, call) >= 26) ?? winners[winners.length - 1]
}

/** Plays a dream to the end. Does this side take three tricks? */
function playOut(hands: Card[][], p: Peek, call: Call, first: Card | null): boolean {
  const h = hands.map((x) => [...x])
  const count = [0, 0]
  for (const x of p.past) count[teamOf(x.by)]++
  let trick = p.trick.length === 4 ? [] : [...p.trick], turn = p.turn, done = p.past.length, card = first
  while (count[0] < 3 && count[1] < 3) {
    const c = card ?? sensible(h[turn], trick, done, call, turn, count[teamOf(turn)], count[1 - teamOf(turn)])
    card = null
    h[turn].splice(h[turn].indexOf(c), 1)
    trick.push({ seat: turn, card: c })
    turn = (turn + 1) % 4
    if (trick.length === 4) {
      turn = leading(trick, call).seat
      count[teamOf(turn)]++
      trick = []
      done++
    }
  }
  return count[teamOf(p.seat)] === 3
}

/** Did the others start the raising, of their own accord? */
function theyOpened(p: Peek): boolean {
  const last = p.bid ? p.bid.team : p.raised, us = teamOf(p.seat)
  if (last === null || p.bid?.by === null || gespannt(p.scores[us], p.target)) return false
  // Raises alternate, starting at three.
  return ((p.bid ? p.bid.to : p.stake) % 2 ? last : otherTeam(last)) !== us
}

/**
 * How likely this side takes the deal, 0 to 1. Measured over thousands of deals, the dreams come true about as
 * often as they say, except once the others have raised first: then things are worse than they look. The
 * correction is from the same measurement.
 */
export function chance(p: Peek, rng: Rng, n = DREAMS): number {
  const call = p.schlag && p.farbe ? { schlag: p.schlag, farbe: p.farbe } : null
  if (!call) return 0.5
  let good = 0
  for (let i = 0; i < n; i++) if (playOut(imagine(p, call, rng), p, call, null)) good++
  const c = good / n
  return theyOpened(p) ? c / (c + (1 - c) * 2.6) : c
}

/** The best card: every legal one is tried in the same dreams. */
export function chooseCard(p: Peek, rng: Rng, n = DREAMS): Card {
  const call = { schlag: p.schlag!, farbe: p.farbe! }
  const table = p.trick.length === 4 ? [] : p.trick
  const cards = legalCards(p.hand, table, p.past.length, call)
  if (cards.length === 1) return cards[0]
  const good = cards.map(() => 0)
  for (let i = 0; i < n; i++) {
    const hands = imagine(p, call, rng)
    cards.forEach((c, k) => {
      if (playOut(hands, p, call, c)) good[k]++
    })
  }
  // Nothing in it? Then rather keep the stronger card.
  const value = (k: number) => good[k] - power(cards[k], call) * 0.012 * (n / 70)
  return cards[cards.reduce((b, _, k) => (value(k) > value(b) ? k : b), 0)]
}

const farbeFor = (hand: readonly Card[], schlag: Rank): Suit =>
  SUIT_LIST.reduce((b, s) => (weight(hand, { schlag, farbe: s }) > weight(hand, { schlag, farbe: b }) ? s : b))

export function chooseSchlag(p: Peek, rng: Rng): Rank {
  const good = ORDER.map((r) => {
    // Only what is in the hand is worth a thought. A Schlag that nobody has helps nobody.
    if (!p.hand.some((c) => rankOf(c) === r && !isKritisch(c))) return -1
    let n = 0
    for (let i = 0; i < 40; i++) {
      const hands = imagine(p, null, rng)
      const call = { schlag: r, farbe: farbeFor(hands[p.dealer], r) }
      if (playOut(hands, p, call, null)) n++
    }
    return n
  })
  const top = Math.max(...good)
  return top < 0 ? 'A' : ORDER[good.indexOf(top)]
}

export function chooseFarbe(p: Peek, rng: Rng): Suit {
  const first = (p.dealer + 1) % 4
  const good = SUIT_LIST.map((farbe) => chance({ ...p, farbe, turn: first }, rng, 50) + weight(p.hand, { schlag: p.schlag!, farbe }) * 0.004)
  return SUIT_LIST[good.indexOf(Math.max(...good))]
}

// ---------- what the match is worth ----------

const books = new Map<number, number[][]>()
/** Chance to win the match with `a` points against `b`, between equals. */
export function worth(a: number, b: number, target: number): number {
  if (a >= target) return 1
  if (b >= target) return 0
  let book = books.get(target)
  if (!book) {
    book = Array.from({ length: target }, () => Array<number>(target).fill(0))
    // Roughly how deals end: two points, three, now and then four.
    const share = [[2, 0.55], [3, 0.35], [4, 0.1]] as const
    for (let sum = 2 * target - 2; sum >= 0; sum--)
      for (let x = Math.max(0, sum - target + 1); x <= Math.min(sum, target - 1); x++) {
        const y = sum - x
        const at = (i: number, j: number) => (i >= target ? 1 : j >= target ? 0 : book![i][j])
        book[x][y] = share.reduce((n, [pts, s]) => n + (s / 2) * (at(x + pts, y) + at(x, y + pts)), 0)
      }
    books.set(target, book)
  }
  return book[a][b]
}
/** Match chance if the deal is played out for `stake`. */
function played(p: Peek, chance: number, stake: number): number {
  const t = teamOf(p.seat), us = p.scores[t], them = p.scores[otherTeam(t)]
  return chance * worth(us + stake, them, p.target) + (1 - chance) * worth(us, them + stake, p.target)
}

/** Answer to an open bid: fold, stay, or raise back. `more`: is raising allowed? */
export function reply(p: Peek, more: boolean, rng: Rng): 'fold' | 'stay' | 'raise' {
  const bid = p.bid!, t = teamOf(p.seat)
  const c = chance(p, rng, 110)
  // Every step up takes better cards: the others mean it, too.
  if (more && c > 0.62 + (bid.to - 2) * 0.07 + rng() * 0.06) return 'raise'
  const out = worth(p.scores[t], p.scores[otherTeam(t)] + p.stake, p.target)
  // In doubt it stays: that is more fun, and costs next to nothing.
  return played(p, c + 0.03, bid.to) >= out ? 'stay' : 'fold'
}

/** Raise out of nowhere? With good cards, or now and then with very bad ones. */
export function wantsRaise(p: Peek, rng: Rng): boolean {
  const c = chance(p, rng, 90)
  if (c > 0.63 + (p.stake - 2) * 0.07 + rng() * 0.08) return true
  // Bluffing is for the beginning, while nobody knows better, and where losing doesn't end it all.
  const them = p.scores[otherTeam(teamOf(p.seat))]
  return c < 0.33 && p.past.length < 2 && them + p.stake + 1 < p.target && rng() < 0.09
}

// ---------- signs ----------

/** What to show the partner next. The computer scratches its nose now and then, but it never lies. */
export function chooseSign(p: Peek, rng: Rng): SignKind | null {
  if (!p.schlag || !p.farbe) return null
  const call = { schlag: p.schlag, farbe: p.farbe }
  const said = new Set(p.signs.filter((s) => s.seat === p.seat).map((s) => s.kind))
  const news = (['maxi', 'belli', 'spitz', 'rechte', 'schlag'] as const).filter((k) => !said.has(k) && p.hand.some((c) => levelOf(c, call) === k))
  if (rng() < 0.12) return 'scratch'
  if (news.length) return news[0]
  if (!said.has('trumps') && p.hand.filter((c) => levelOf(c, call) === 'trump').length > 1) return 'trumps'
  if (!said.size && p.past.length === 0 && weight(p.hand, call) < 1.2) return 'blank'
  return null
}
