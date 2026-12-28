// Pure, deterministic Schafkopf state machine. Same contract as the Imposter
// reducer: only the host runs `reduce`; everyone else gets `viewFor` projections,
// so nobody's device ever holds another player's cards.
//
// lobby → [knock] → bid → play (8 tricks) → result → next hand …

import type { Env } from '../imposter'
import { cleanName } from '../imposter'
import type { PlayerId } from '../types'
import {
  type Card,
  type Suit,
  type TrumpRule,
  DECK,
  group,
  points,
  shuffle,
  sortHand,
  sumPoints,
  trickWinner,
  trumpOrder,
} from './cards'
import type {
  Bid,
  Contract,
  DoneTrick,
  GameRecord,
  Hand,
  HandResult,
  HandView,
  SkAction,
  SkIntent,
  SkSettings,
  SkState,
  SkView,
  Trick,
} from './types'

export const SEATS = 4
export const COLLECT_MS = 1600
export const HISTORY = 30

export const DEFAULT_SETTINGS: SkSettings = {
  nobodyPlays: 'redeal',
  klopfen: true,
  kontra: true,
  extraGames: false,
  tariff: { base: 10, solo: 50 },
}

export const TARIFFS: SkSettings['tariff'][] = [
  { base: 5, solo: 20 },
  { base: 10, solo: 50 },
  { base: 20, solo: 100 },
]

export function createSchafkopfRoom(code: string, hostId: PlayerId, hostName: string): SkState {
  return {
    game: 'schafkopf',
    code,
    hostId,
    seq: 1,
    players: [{ id: hostId, name: cleanName(hostName), connected: true }],
    settings: { ...DEFAULT_SETTINGS, tariff: { ...DEFAULT_SETTINGS.tariff } },
    scores: { [hostId]: 0 },
    history: [],
    handsPlayed: 0,
    nextDealer: 0,
    hand: null,
  }
}

// ---------- contracts ----------

export function trumpRule(c: Contract | null): TrumpRule {
  switch (c?.kind) {
    case 'wenz':
      return { ober: false, unter: true, suit: null }
    case 'geier':
      return { ober: true, unter: false, suit: null }
    case 'farbwenz':
      return { ober: false, unter: true, suit: c.suit! }
    case 'solo':
      return { ober: true, unter: true, suit: c.suit! }
    default: // sauspiel, ramsch, sie, and while bidding
      return { ober: true, unter: true, suit: 'H' }
  }
}

/** Higher beats lower. Equal rank goes to the earlier seat. */
export function rank(c: Contract): number {
  if (c.kind === 'sie') return 6
  if (c.kind === 'sauspiel') return 1
  if (c.kind === 'solo') return c.tout ? 5 : 3
  return c.tout ? 4 : 2 // wenz, geier, farbwenz
}

const isSolo = (c: Contract) => c.kind !== 'sauspiel' && c.kind !== 'ramsch'
const key = (c: Contract) => `${c.kind}:${c.suit ?? ''}:${c.tout ? 1 : 0}`
export const sameContract = (a: Contract, b: Contract) => key(a) === key(b)

/** Every game this hand could announce, ignoring what others bid. */
function possibleContracts(cards: readonly Card[], settings: SkSettings): Contract[] {
  const out: Contract[] = []
  const t = trumpRule({ kind: 'sauspiel' })
  for (const s of ['E', 'G', 'S'] as Suit[]) {
    // Call a Sau you don't hold, in a suit you do hold (not counting Ober/Unter).
    if (!cards.includes(`${s}A`) && cards.some((c) => group(c, t) === s)) out.push({ kind: 'sauspiel', suit: s })
  }
  out.push({ kind: 'wenz' })
  if (settings.extraGames) {
    out.push({ kind: 'geier' })
    for (const s of ['E', 'G', 'H', 'S'] as Suit[]) out.push({ kind: 'farbwenz', suit: s })
  }
  for (const s of ['E', 'G', 'H', 'S'] as Suit[]) out.push({ kind: 'solo', suit: s })
  out.push({ kind: 'wenz', tout: true })
  if (settings.extraGames) {
    out.push({ kind: 'geier', tout: true })
    for (const s of ['E', 'G', 'H', 'S'] as Suit[]) out.push({ kind: 'farbwenz', suit: s, tout: true })
  }
  for (const s of ['E', 'G', 'H', 'S'] as Suit[]) out.push({ kind: 'solo', suit: s, tout: true })
  if (['EO', 'GO', 'HO', 'SO', 'EU', 'GU', 'HU', 'SU'].every((c) => cards.includes(c as Card))) out.push({ kind: 'sie' })
  return out
}

// ---------- reducer ----------

export function reduce(state: SkState, action: SkAction, env: Env): SkState {
  const next = apply(state, action, env)
  return next === state ? state : { ...next, seq: state.seq + 1 }
}

function apply(s: SkState, a: SkAction, env: Env): SkState {
  switch (a.type) {
    case 'connection': {
      const p = s.players.find((p) => p.id === a.playerId)
      if (!p || p.connected === a.connected) return s
      return { ...s, players: s.players.map((q) => (q.id === a.playerId ? { ...q, connected: a.connected } : q)) }
    }
    case 'tick':
      return s.hand?.collectAt != null && env.now >= s.hand.collectAt ? withHand(s, collect(s.hand)) : s
    case 'intent':
      return applyIntent(s, a.by, a.intent, env)
  }
}

function applyIntent(s: SkState, by: PlayerId, i: SkIntent, env: Env): SkState {
  if (i.type === 'join') return join(s, by, i.name)
  if (!s.players.some((p) => p.id === by)) return s
  const isHost = by === s.hostId
  const h = s.hand

  switch (i.type) {
    case 'rename':
      return { ...s, players: s.players.map((p) => (p.id === by ? { ...p, name: cleanName(i.name) } : p)) }
    case 'leave':
      if (isHost) return s
      // Mid-hand, leaving keeps the seat (like losing signal) so a rejoin restores the cards.
      if (h?.seats.includes(by)) return apply(s, { type: 'connection', playerId: by, connected: false }, env)
      return removePlayer(s, by)
    case 'kick':
      return isHost && i.target !== s.hostId ? removePlayer(s, i.target) : s
    case 'settings':
      return isHost && !h ? { ...s, settings: mergeSettings(s.settings, i.settings) } : s
    case 'seat':
      return isHost && !h ? reseat(s, i.order) : s
    case 'start':
      return isHost && !h ? startHand(s, env) : s
    case 'next':
      return h?.phase === 'result' && i.n === h.n && (isHost || h.seats.includes(by)) ? startHand(s, env) : s
    case 'lobby':
      return isHost && h ? { ...s, hand: null } : s
    case 'knock':
      return h ? knock(s, h, by, i.knock) : s
    case 'bid':
      return h ? bid(s, h, by, i.bid) : s
    case 'play':
      return h ? play(s, h, by, i.card, env) : s
    case 'kontra':
      return h && canKontra(s, h, by) ? withHand(s, { ...h, kontra: by }) : s
    case 're':
      return h && canRe(s, h, by) ? withHand(s, { ...h, re: by }) : s
    case 'autoplay':
      return isHost && h ? autoplay(s, h, i.target, env) : s
    default:
      return s // whatever else a guest may send
  }
}

const withHand = (s: SkState, hand: Hand): SkState => ({ ...s, hand })

function join(s: SkState, id: PlayerId, name: string): SkState {
  const existing = s.players.find((p) => p.id === id)
  if (existing) {
    const n = cleanName(name)
    if (existing.connected && existing.name === n) return s
    return { ...s, players: s.players.map((p) => (p.id === id ? { ...p, name: n, connected: true } : p)) }
  }
  if (s.players.length >= SEATS) return s
  return {
    ...s,
    players: [...s.players, { id, name: cleanName(name), connected: true }],
    scores: { ...s.scores, [id]: s.scores[id] ?? 0 },
  }
}

function removePlayer(s: SkState, id: PlayerId): SkState {
  if (!s.players.some((p) => p.id === id)) return s
  // A hand can't go on with three players: it's abandoned without scoring.
  const hand = s.hand?.seats.includes(id) ? null : s.hand
  return { ...s, players: s.players.filter((p) => p.id !== id), hand }
}

function reseat(s: SkState, order: PlayerId[]): SkState {
  const ids = s.players.map((p) => p.id)
  if (order.length !== ids.length || !ids.every((id) => order.includes(id))) return s
  return { ...s, players: order.map((id) => s.players.find((p) => p.id === id)!) }
}

function mergeSettings(cur: SkSettings, patch: Partial<SkSettings>): SkSettings {
  const out = { ...cur }
  if (patch.nobodyPlays === 'redeal' || patch.nobodyPlays === 'ramsch') out.nobodyPlays = patch.nobodyPlays
  if (typeof patch.klopfen === 'boolean') out.klopfen = patch.klopfen
  if (typeof patch.kontra === 'boolean') out.kontra = patch.kontra
  if (typeof patch.extraGames === 'boolean') out.extraGames = patch.extraGames
  const t = patch.tariff && TARIFFS.find((t) => t.base === patch.tariff!.base && t.solo === patch.tariff!.solo)
  if (t) out.tariff = { ...t }
  return out
}

function startHand(s: SkState, env: Env): SkState {
  if (s.players.length !== SEATS || !s.players.every((p) => p.connected)) return s
  const seats = s.players.map((p) => p.id)
  const dealer = s.nextDealer % SEATS
  const deck = shuffle(DECK, env.rng)
  const cards: Record<PlayerId, Card[]> = {}
  // Deal 4 + 4, starting left of the dealer. The first four are what you knock on.
  for (let k = 0; k < SEATS; k++) {
    const p = seats[(dealer + 1 + k) % SEATS]
    cards[p] = [...deck.slice(k * 4, k * 4 + 4), ...deck.slice(16 + k * 4, 16 + k * 4 + 4)]
  }
  const hand: Hand = {
    n: s.handsPlayed + 1,
    seats,
    dealer,
    phase: s.settings.klopfen ? 'knock' : 'bid',
    cards,
    dealt: cards,
    knocks: [],
    knockAnswered: [],
    bids: {},
    contract: null,
    declarer: null,
    partner: null,
    kontra: null,
    re: null,
    trick: { leader: seats[(dealer + 1) % SEATS], cards: [] },
    tricks: [],
    collectAt: null,
    result: null,
  }
  return { ...s, hand, handsPlayed: hand.n }
}

/** Seat order starting with Vorhand. */
const order = (h: Hand) => h.seats.map((_, k) => h.seats[(h.dealer + 1 + k) % SEATS])

// ---------- knocking ----------

function knock(s: SkState, h: Hand, by: PlayerId, yes: boolean): SkState {
  if (h.phase !== 'knock' || !h.seats.includes(by) || h.knockAnswered.includes(by)) return s
  const next: Hand = {
    ...h,
    knockAnswered: [...h.knockAnswered, by],
    knocks: yes ? [...h.knocks, by] : h.knocks,
  }
  if (next.knockAnswered.length === SEATS) next.phase = 'bid'
  return withHand(s, next)
}

// ---------- bidding ----------

function best(h: Hand): { by: PlayerId; contract: Contract } | null {
  let top: { by: PlayerId; contract: Contract } | null = null
  for (const p of order(h)) {
    const b = h.bids[p]
    if (b && 'contract' in b && (!top || rank(b.contract) > rank(top.contract))) top = { by: p, contract: b.contract }
  }
  return top
}

/**
 * Who has to speak. First everyone in turn from Vorhand; after that, anyone
 * whose game was outbid gets to go higher or give way. An earlier seat may
 * match the best game, a later one has to beat it.
 */
export function bidTurn(h: Hand): PlayerId | null {
  if (h.phase !== 'bid') return null
  const seq = order(h)
  const fresh = seq.find((p) => !h.bids[p])
  if (fresh) return fresh
  const top = best(h)
  return seq.find((p) => p !== top?.by && 'contract' in h.bids[p]) ?? null
}

function canOutbid(h: Hand, by: PlayerId, c: Contract): boolean {
  const top = best(h)
  if (!top || top.by === by) return true
  const seq = order(h)
  return rank(c) > rank(top.contract) || (rank(c) === rank(top.contract) && seq.indexOf(by) < seq.indexOf(top.by))
}

export function bidOptions(s: SkState, h: Hand, by: PlayerId): Contract[] {
  if (bidTurn(h) !== by) return []
  return possibleContracts(h.cards[by], s.settings).filter((c) => canOutbid(h, by, c))
}

function bid(s: SkState, h: Hand, by: PlayerId, b: Bid, env?: Env): SkState {
  if (bidTurn(h) !== by) return s
  if (!b || typeof b !== 'object') return s
  // Our own words for it, not the guest's: there might be anything else in there.
  const contract = 'contract' in b && b.contract ? bidOptions(s, h, by).find((c) => sameContract(c, b.contract)) : null
  if (!contract && 'contract' in b) return s
  const next: Hand = { ...h, bids: { ...h.bids, [by]: contract ? { contract } : { pass: true } } }
  return bidTurn(next) ? withHand(s, next) : endBidding(s, next, env)
}

function endBidding(s: SkState, h: Hand, _env?: Env): SkState {
  const top = best(h)
  if (!top) {
    if (s.settings.nobodyPlays === 'redeal') return finish(s, { ...h, phase: 'result' }, null)
    return withHand(s, { ...h, phase: 'play', contract: { kind: 'ramsch' } })
  }
  const c = top.contract
  const partner =
    c.kind === 'sauspiel' ? (h.seats.find((p) => h.cards[p].includes(`${c.suit!}A` as Card)) ?? null) : null
  const playing: Hand = { ...h, phase: 'play', contract: c, declarer: top.by, partner }
  // Sie wins on the spot: nobody can take a trick against all Ober and Unter.
  if (c.kind === 'sie') return finish(s, playing, null)
  return withHand(s, playing)
}

// ---------- Kontra / Re ----------

const doublingOpen = (s: SkState, h: Hand) =>
  s.settings.kontra && h.phase === 'play' && h.tricks.length === 0 && !!h.contract && h.contract.kind !== 'ramsch'

function canKontra(s: SkState, h: Hand, by: PlayerId) {
  return doublingOpen(s, h) && !h.kontra && h.seats.includes(by) && by !== h.declarer && by !== h.partner
}

function canRe(s: SkState, h: Hand, by: PlayerId) {
  return doublingOpen(s, h) && !!h.kontra && !h.re && (by === h.declarer || by === h.partner)
}

// ---------- playing ----------

/** The trick being played into (an empty one led by the winner while the last is still shown). */
function liveTrick(h: Hand): Trick {
  if (h.collectAt == null) return h.trick
  return { leader: h.tricks[h.tricks.length - 1].winner, cards: [] }
}

function collect(h: Hand): Hand {
  return h.collectAt == null ? h : { ...h, trick: liveTrick(h), collectAt: null }
}

export function playTurn(h: Hand): PlayerId | null {
  if (h.phase !== 'play') return null
  const t = liveTrick(h)
  return h.seats[(h.seats.indexOf(t.leader) + t.cards.length) % SEATS]
}

/**
 * Cards `p` may play now. Follow the led suit (trump counts as one suit). In a
 * Sauspiel the holder of the called Sau must play it the first time its suit
 * is led, may not lead that suit with another card unless holding four of it
 * ("davonlaufen"), and may not throw the Sau away on another suit.
 */
export function legalCards(h: Hand, p: PlayerId): Card[] {
  const cards = h.cards[p] ?? []
  if (!h.contract || playTurn(h) !== p) return []
  const t = trumpRule(h.contract)
  const trick = liveTrick(h)
  const called = h.contract.kind === 'sauspiel' ? h.contract.suit! : null
  const ace = called ? (`${called}A` as Card) : null
  const sauRule = !!ace && cards.includes(ace) && !h.tricks.some((tr) => group(tr.cards[0].card, t) === called)

  if (trick.cards.length === 0) {
    if (sauRule && cards.filter((c) => group(c, t) === called).length < 4) {
      return cards.filter((c) => group(c, t) !== called || c === ace)
    }
    return cards
  }
  const led = group(trick.cards[0].card, t)
  if (sauRule && led === called) return [ace!]
  const follow = cards.filter((c) => group(c, t) === led)
  if (follow.length) return follow
  if (sauRule) {
    const rest = cards.filter((c) => c !== ace)
    if (rest.length) return rest
  }
  return cards
}

function play(s: SkState, h0: Hand, by: PlayerId, card: Card, env: Env): SkState {
  if (!legalCards(h0, by).includes(card)) return s
  const h = collect(h0)
  const trick: Trick = { ...h.trick, cards: [...h.trick.cards, { by, card }] }
  const cards = { ...h.cards, [by]: h.cards[by].filter((c) => c !== card) }
  if (trick.cards.length < SEATS) return withHand(s, { ...h, cards, trick })

  const t = trumpRule(h.contract)
  const winner = trick.cards[trickWinner(trick.cards.map((c) => c.card), t)].by
  const done: DoneTrick = { ...trick, winner }
  const next: Hand = { ...h, cards, trick, tricks: [...h.tricks, done], collectAt: env.now + COLLECT_MS }
  const declaring = team(next)
  const toutLost = !!h.contract?.tout && !declaring.includes(winner)
  if (next.tricks.length === 8 || toutLost) return finish(s, { ...next, collectAt: null }, env)
  return withHand(s, next)
}

const team = (h: Hand): PlayerId[] => [h.declarer, h.partner].filter((p): p is PlayerId => !!p)

function autoplay(s: SkState, h: Hand, target: PlayerId, env: Env): SkState {
  const p = s.players.find((q) => q.id === target)
  if (!p || p.connected || !h.seats.includes(target)) return s
  if (h.phase === 'knock' && !h.knockAnswered.includes(target)) return knock(s, h, target, false)
  if (h.phase === 'bid' && bidTurn(h) === target) return bid(s, h, target, { pass: true }, env)
  if (h.phase === 'play' && playTurn(h) === target) {
    const t = trumpRule(h.contract)
    const sorted = sortHand(legalCards(h, target), t)
    // lowest value, weakest card
    const card = [...sorted].reverse().sort((a, b) => points(a) - points(b))[0]
    return play(s, h, target, card, env)
  }
  return s
}

// ---------- scoring ----------

/** Laufende: unbroken run of top trumps held by one side (counted from the dealt hands). */
export function laufende(h: Hand): number {
  const order = trumpOrder(trumpRule(h.contract))
  const side = new Set(team(h).flatMap((p) => h.dealt[p]))
  const first = side.has(order[0])
  let n = 0
  while (n < order.length && side.has(order[n]) === first) n++
  return n
}

function finish(s: SkState, h0: Hand, _env: Env | null): SkState {
  const h: Hand = { ...h0, phase: 'result', collectAt: null }
  const c = h.contract
  const { base, solo } = s.settings.tariff
  const pts: Record<PlayerId, number> = Object.fromEntries(h.seats.map((p) => [p, 0]))
  const tricksWon: Record<PlayerId, number> = Object.fromEntries(h.seats.map((p) => [p, 0]))
  for (const t of h.tricks) {
    pts[t.winner] += sumPoints(t.cards.map((c) => c.card))
    tricksWon[t.winner]++
  }
  const deltas: Record<PlayerId, number> = Object.fromEntries(h.seats.map((p) => [p, 0]))
  const r: HandResult = {
    contract: c,
    declarer: h.declarer,
    partner: h.partner,
    won: false,
    points: pts,
    declarerPoints: 0,
    schneider: false,
    schwarz: false,
    laufende: 0,
    multiplier: 2 ** (h.knocks.length + (h.kontra ? 1 : 0) + (h.re ? 1 : 0)),
    value: 0,
    deltas,
    losers: [],
    durchmarsch: null,
    jungfrau: [],
    note: '',
  }

  if (!c) {
    r.note = 'thrown-in'
  } else if (c.kind === 'ramsch') {
    r.value = base * r.multiplier
    const durch = h.seats.find((p) => tricksWon[p] === 8) ?? null
    if (durch) {
      r.durchmarsch = durch
      for (const p of h.seats) deltas[p] = p === durch ? 3 * r.value : -r.value
    } else {
      const max = Math.max(...h.seats.map((p) => pts[p]))
      r.losers = h.seats.filter((p) => pts[p] === max)
      r.jungfrau = h.seats.filter((p) => tricksWon[p] === 0)
      for (const l of r.losers) {
        for (const o of h.seats) {
          if (r.losers.includes(o)) continue
          const pay = r.value * (r.jungfrau.includes(o) ? 2 : 1)
          deltas[l] -= pay
          deltas[o] += pay
        }
      }
    }
  } else {
    const side = team(h)
    const opponents = h.seats.filter((p) => !side.includes(p))
    const dPts = side.reduce((n, p) => n + pts[p], 0)
    const dTricks = side.reduce((n, p) => n + tricksWon[p], 0)
    r.declarerPoints = dPts
    const gameValue = c.kind === 'sauspiel' ? base : solo
    if (c.kind === 'sie') {
      r.won = true
      r.value = solo * 4 * r.multiplier
      r.note = 'sie'
    } else {
      r.won = c.tout ? dTricks === 8 : dPts >= 61
      const loserPts = r.won ? 120 - dPts : dPts
      const loserTricks = r.won ? h.tricks.length - dTricks : dTricks
      // a lost Tout ends early, so Schneider/Schwarz don't apply to it
      r.schneider = !c.tout && loserPts < 31
      r.schwarz = !c.tout && loserTricks === 0
      const t = trumpRule(c)
      const min = t.ober && t.unter ? 3 : 2
      const lauf = laufende(h)
      r.laufende = lauf >= min ? lauf : 0
      let v = gameValue + (r.schneider ? base : 0) + (r.schwarz ? base : 0) + r.laufende * base
      if (c.tout) v *= 2
      r.value = v * r.multiplier
      if (c.tout && !r.won) r.note = 'tout-lost'
    }
    const sign = r.won ? 1 : -1
    if (isSolo(c)) {
      deltas[h.declarer!] = sign * 3 * r.value
      for (const p of opponents) deltas[p] = -sign * r.value
    } else {
      for (const p of side) deltas[p] = sign * r.value
      for (const p of opponents) deltas[p] = -sign * r.value
    }
  }

  const scores = { ...s.scores }
  for (const p of h.seats) scores[p] = (scores[p] ?? 0) + deltas[p]
  const record: GameRecord = { n: h.n, contract: c, declarer: h.declarer, partner: h.partner, won: r.won, deltas }
  return {
    ...s,
    scores,
    history: [...s.history, record].slice(-HISTORY),
    nextDealer: (h.dealer + 1) % SEATS,
    hand: { ...h, result: r },
  }
}

// ---------- views ----------

export function viewFor(s: SkState, me: PlayerId): SkView {
  return {
    game: 'schafkopf',
    code: s.code,
    hostId: s.hostId,
    seq: s.seq,
    me,
    players: s.players,
    settings: s.settings,
    scores: s.scores,
    history: s.history,
    handsPlayed: s.handsPlayed,
    hand: s.hand && handView(s, s.hand, me),
  }
}

function handView(s: SkState, h: Hand, me: PlayerId): HandView {
  const seated = h.seats.includes(me)
  const t = trumpRule(h.phase === 'bid' || h.phase === 'knock' ? null : h.contract)
  const mine = seated ? (h.phase === 'knock' ? h.cards[me].slice(0, 4) : h.cards[me]) : []
  const ace = h.contract?.kind === 'sauspiel' ? `${h.contract.suit}A` : null
  const played = [...h.tricks.flatMap((t) => t.cards), ...h.trick.cards].map((p) => p.card)
  const partnerKnown = h.phase === 'result' || me === h.partner || (!!ace && played.includes(ace as Card))
  const trickCounts = Object.fromEntries(h.seats.map((p) => [p, h.tricks.filter((t) => t.winner === p).length]))
  return {
    n: h.n,
    seats: h.seats,
    dealer: h.dealer,
    phase: h.phase,
    myCards: sortHand(mine, t),
    counts: Object.fromEntries(h.seats.map((p) => [p, h.phase === 'knock' ? 4 : h.cards[p].length])),
    knocks: h.knocks,
    knockAnswered: h.knockAnswered,
    bids: h.bids,
    turn: h.phase === 'bid' ? bidTurn(h) : playTurn(h),
    contract: h.contract,
    declarer: h.declarer,
    partner: partnerKnown ? h.partner : null,
    kontra: h.kontra,
    re: h.re,
    canKontra: canKontra(s, h, me),
    canRe: canRe(s, h, me),
    trick: h.trick,
    collecting: h.collectAt != null,
    lastTrick: h.tricks.length ? h.tricks[h.tricks.length - 1] : null,
    trickCounts,
    legal: seated ? sortHand(legalCards(h, me), t) : [],
    bidOptions: seated ? bidOptions(s, h, me) : [],
    result: h.result,
    tricks: h.phase === 'result' ? h.tricks : null,
  }
}
