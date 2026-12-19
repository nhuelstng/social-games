import { describe, expect, it } from 'vitest'
import type { Env } from '../imposter'
import { type Card, DECK, sumPoints, trickWinner, trumpOrder } from './cards'
import {
  createSchafkopfRoom,
  laufende,
  legalCards,
  playTurn,
  reduce,
  trumpRule,
  viewFor,
} from './schafkopf'
import type { Contract, Hand, SkIntent, SkState } from './types'

const IDS = ['a', 'b', 'c', 'd']

function seeded(seed = 42) {
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
}

function room(patch: Partial<SkState['settings']> = {}, seed = 42) {
  const env: Env = { now: 1000, rng: seeded(seed) }
  let s = createSchafkopfRoom('WIRT', 'a', 'Anna')
  s = { ...s, settings: { ...s.settings, ...patch } }
  for (const [i, id] of IDS.slice(1).entries()) s = reduce(s, intent(id, { type: 'join', name: ['Bert', 'Cilli', 'Done'][i] }), env)
  return { s, env }
}

const intent = (by: string, i: SkIntent) => ({ type: 'intent' as const, by, intent: i })

function act(s: SkState, env: Env, by: string, i: SkIntent) {
  return reduce(s, intent(by, i), env)
}

/** Start a hand and replace the deal with fixed cards (seat order a, b, c, d; dealer d so a is Vorhand). */
function fixed(hands: Card[][], patch: Partial<SkState['settings']> = {}) {
  const { s: s0, env } = room({ klopfen: false, ...patch })
  let s = act({ ...s0, nextDealer: 3 }, env, 'a', { type: 'start' })
  const cards = Object.fromEntries(IDS.map((id, i) => [id, hands[i]]))
  s = { ...s, hand: { ...s.hand!, cards, dealt: cards } }
  return { s, env }
}

/** Play the rest of the hand with each player's first legal card. */
function playOut(s: SkState, env: Env) {
  let guard = 0
  while (s.hand!.phase === 'play' && guard++ < 40) {
    const p = playTurn(s.hand!)!
    s = act(s, env, p, { type: 'play', card: legalCards(s.hand!, p)[0] })
  }
  return s
}

describe('cards', () => {
  it('has 32 cards worth 120 points', () => {
    expect(new Set(DECK).size).toBe(32)
    expect(sumPoints(DECK)).toBe(120)
  })

  it('orders trumps Ober, Unter, then Herz in a Sauspiel', () => {
    const order = trumpOrder(trumpRule({ kind: 'sauspiel', suit: 'E' }))
    expect(order.slice(0, 9)).toEqual(['EO', 'GO', 'HO', 'SO', 'EU', 'GU', 'HU', 'SU', 'HA'])
    expect(order).toHaveLength(14)
  })

  it('in a Wenz only the Unter are trumps and the Ober sits under the König', () => {
    const t = trumpRule({ kind: 'wenz' })
    expect(trumpOrder(t)).toEqual(['EU', 'GU', 'HU', 'SU'])
    expect(trickWinner(['EK', 'EO', 'E9', 'GA'], t)).toBe(0)
    expect(trickWinner(['EO', 'E9', 'SU', 'EA'], t)).toBe(2)
  })

  it('a higher card of the led suit wins, other suits never do', () => {
    const t = trumpRule({ kind: 'sauspiel', suit: 'G' })
    expect(trickWinner(['G9', 'GA', 'EA', 'GK'], t)).toBe(1)
    expect(trickWinner(['G9', 'GA', 'H7', 'GK'], t)).toBe(2) // Herz is trump
  })
})

describe('room', () => {
  it('seats four, turns the fifth away', () => {
    const { s, env } = room()
    expect(s.players.map((p) => p.id)).toEqual(IDS)
    expect(act(s, env, 'e', { type: 'join', name: 'Eve' }).players).toHaveLength(4)
  })

  it('deals 8 different cards to each player', () => {
    const { s, env } = room()
    const h = act(s, env, 'a', { type: 'start' }).hand!
    const all = IDS.flatMap((id) => h.cards[id])
    expect(new Set(all).size).toBe(32)
    for (const id of IDS) expect(h.cards[id]).toHaveLength(8)
  })

  it('needs four connected players to deal', () => {
    const { s, env } = room()
    const off = reduce(s, { type: 'connection', playerId: 'c', connected: false }, env)
    expect(act(off, env, 'a', { type: 'start' }).hand).toBeNull()
  })

  it('only the host changes house rules, and only valid ones', () => {
    const { s, env } = room()
    expect(act(s, env, 'b', { type: 'settings', settings: { nobodyPlays: 'ramsch' } }).settings.nobodyPlays).toBe('redeal')
    const t = act(s, env, 'a', { type: 'settings', settings: { nobodyPlays: 'ramsch', tariff: { base: 1, solo: 2 } } })
    expect(t.settings.nobodyPlays).toBe('ramsch')
    expect(t.settings.tariff).toEqual({ base: 10, solo: 50 })
  })
})

describe('knocking', () => {
  it('shows only four cards until everyone has decided, then doubles per knock', () => {
    const { s: s0, env } = room({ klopfen: true })
    let s = act(s0, env, 'a', { type: 'start' })
    expect(s.hand!.phase).toBe('knock')
    expect(viewFor(s, 'b').hand!.myCards).toHaveLength(4)
    s = act(s, env, 'a', { type: 'knock', knock: true })
    s = act(s, env, 'a', { type: 'knock', knock: true }) // twice counts once
    for (const id of ['b', 'c', 'd']) s = act(s, env, id, { type: 'knock', knock: false })
    expect(s.hand!.phase).toBe('bid')
    expect(s.hand!.knocks).toEqual(['a'])
    expect(viewFor(s, 'b').hand!.myCards).toHaveLength(8)
  })
})

// a: Vorhand. Hands built so the bidding options are known.
const HANDS: Card[][] = [
  ['EO', 'GO', 'HO', 'SO', 'EU', 'GU', 'G7', 'S9'], // a: strong; can call Gras or Schellen
  ['HU', 'SU', 'HA', 'HX', 'GA', 'GX', 'GK', 'G9'], // b: holds the Gras-Sau
  ['HK', 'H9', 'H8', 'H7', 'EA', 'EX', 'EK', 'E9'], // c
  ['SA', 'SX', 'SK', 'S8', 'S7', 'E8', 'E7', 'G8'], // d
]

describe('bidding', () => {
  it('goes round from Vorhand; a later seat must beat, an outbid earlier seat may match', () => {
    let { s, env } = fixed(HANDS)
    const sau: Contract = { kind: 'sauspiel', suit: 'G' }
    expect(viewFor(s, 'a').hand!.turn).toBe('a')
    s = act(s, env, 'b', { type: 'bid', bid: { pass: true } }) // not b's turn
    expect(s.hand!.bids).toEqual({})
    s = act(s, env, 'a', { type: 'bid', bid: { contract: sau } })
    // b may not announce a Sauspiel (equal rank, later seat)
    expect(viewFor(s, 'b').hand!.bidOptions.some((c) => c.kind === 'sauspiel')).toBe(false)
    s = act(s, env, 'b', { type: 'bid', bid: { contract: { kind: 'wenz' } } })
    s = act(s, env, 'c', { type: 'bid', bid: { pass: true } })
    s = act(s, env, 'd', { type: 'bid', bid: { pass: true } })
    // back to a, who may now match the Wenz
    expect(s.hand!.phase).toBe('bid')
    expect(viewFor(s, 'a').hand!.turn).toBe('a')
    expect(viewFor(s, 'a').hand!.bidOptions).toContainEqual({ kind: 'wenz' })
    s = act(s, env, 'a', { type: 'bid', bid: { contract: { kind: 'solo', suit: 'E' } } })
    // b has to go higher than a Solo or give way
    expect(viewFor(s, 'b').hand!.bidOptions.every((c) => c.tout || c.kind === 'sie')).toBe(true)
    s = act(s, env, 'b', { type: 'bid', bid: { pass: true } })
    expect(s.hand!.phase).toBe('play')
    expect(s.hand!.contract).toEqual({ kind: 'solo', suit: 'E' })
    expect(s.hand!.declarer).toBe('a')
  })

  it('a Sauspiel needs a card of the called suit and not its Sau', () => {
    const { s } = fixed(HANDS)
    const opts = viewFor(s, 'a').hand!.bidOptions.filter((c) => c.kind === 'sauspiel').map((c) => c.suit)
    expect(opts).toEqual(['G', 'S']) // no Eichel card except Ober/Unter
  })

  it('finds the partner by the called Sau', () => {
    let { s, env } = fixed(HANDS)
    s = act(s, env, 'a', { type: 'bid', bid: { contract: { kind: 'sauspiel', suit: 'G' } } })
    for (const id of ['b', 'c', 'd']) s = act(s, env, id, { type: 'bid', bid: { pass: true } })
    expect(s.hand!.partner).toBe('b')
    expect(viewFor(s, 'b').hand!.partner).toBe('b')
    expect(viewFor(s, 'a').hand!.partner).toBeNull() // secret until the Sau is played
    expect(viewFor(s, 'c').hand!.partner).toBeNull()
  })

  it('all pass: thrown in, or Ramsch when the table plays it', () => {
    let { s, env } = fixed(HANDS)
    for (const id of IDS) s = act(s, env, id, { type: 'bid', bid: { pass: true } })
    expect(s.hand!.phase).toBe('result')
    expect(s.hand!.result!.contract).toBeNull()
    expect(Object.values(s.scores).every((v) => v === 0)).toBe(true)

    let r = fixed(HANDS, { nobodyPlays: 'ramsch' })
    for (const id of IDS) r.s = act(r.s, r.env, id, { type: 'bid', bid: { pass: true } })
    expect(r.s.hand!.phase).toBe('play')
    expect(r.s.hand!.contract).toEqual({ kind: 'ramsch' })
  })
})

describe('the called Sau', () => {
  function sauspiel(hands: Card[][]) {
    let { s, env } = fixed(hands)
    s = act(s, env, 'a', { type: 'bid', bid: { contract: { kind: 'sauspiel', suit: 'G' } } })
    for (const id of ['b', 'c', 'd']) s = act(s, env, id, { type: 'bid', bid: { pass: true } })
    return { s, env }
  }

  it('must be played the first time its suit is led', () => {
    let { s, env } = sauspiel(HANDS)
    s = act(s, env, 'a', { type: 'play', card: 'G7' })
    expect(legalCards(s.hand!, 'b')).toEqual(['GA'])
  })

  it('may not be thrown away on another suit', () => {
    const hands: Card[][] = [
      ['EO', 'GO', 'HO', 'SO', 'EU', 'GU', 'G7', 'EA'],
      ['HU', 'SU', 'HA', 'HX', 'GA', 'GX', 'GK', 'G9'], // no Eichel
      ['HK', 'H9', 'H8', 'H7', 'S9', 'EX', 'EK', 'E9'],
      ['SA', 'SX', 'SK', 'S8', 'S7', 'E8', 'E7', 'G8'],
    ]
    let { s, env } = sauspiel(hands)
    s = act(s, env, 'a', { type: 'play', card: 'EA' })
    const legal = legalCards(s.hand!, 'b')
    expect(legal).not.toContain('GA')
    expect(legal).toContain('HA')
  })

  it('its holder may not lead the suit with a small card, unless holding four (davonlaufen)', () => {
    const three: Card[][] = [
      ['EO', 'GO', 'HO', 'SO', 'EU', 'GU', 'G7', 'EA'],
      ['HU', 'SU', 'HA', 'HX', 'GA', 'GX', 'GK', 'E9'],
      ['HK', 'H9', 'H8', 'H7', 'S9', 'EX', 'EK', 'G9'],
      ['SA', 'SX', 'SK', 'S8', 'S7', 'E8', 'E7', 'G8'],
    ]
    let { s } = sauspiel(three)
    // b wins trick 1 and leads
    s = { ...s, hand: { ...s.hand!, trick: { leader: 'b', cards: [] } } }
    let legal = legalCards(s.hand!, 'b')
    expect(legal).toContain('GA')
    expect(legal).not.toContain('GX')

    const four = three.map((h) => [...h])
    four[1] = ['HU', 'SU', 'HA', 'HX', 'GA', 'GX', 'GK', 'G9']
    four[2] = ['HK', 'H9', 'H8', 'H7', 'S9', 'EX', 'EK', 'E9']
    ;({ s } = sauspiel(four))
    s = { ...s, hand: { ...s.hand!, trick: { leader: 'b', cards: [] } } }
    legal = legalCards(s.hand!, 'b')
    expect(legal).toContain('GX')
  })
})

describe('Kontra and Re', () => {
  it('opponents may double during the first trick, then the players may redouble', () => {
    let { s, env } = fixed(HANDS)
    s = act(s, env, 'a', { type: 'bid', bid: { contract: { kind: 'sauspiel', suit: 'G' } } })
    for (const id of ['b', 'c', 'd']) s = act(s, env, id, { type: 'bid', bid: { pass: true } })
    expect(viewFor(s, 'b').hand!.canKontra).toBe(false) // partner
    expect(viewFor(s, 'c').hand!.canKontra).toBe(true)
    s = act(s, env, 'b', { type: 'kontra' })
    expect(s.hand!.kontra).toBeNull()
    s = act(s, env, 'c', { type: 'kontra' })
    expect(viewFor(s, 'a').hand!.canRe).toBe(true)
    s = act(s, env, 'a', { type: 're' })
    expect(s.hand!.re).toBe('a')
    s = playOut(s, env)
    expect(s.hand!.result!.multiplier).toBe(4)
  })

  it('closes once the first trick is done', () => {
    let { s, env } = fixed(HANDS)
    s = act(s, env, 'a', { type: 'bid', bid: { contract: { kind: 'sauspiel', suit: 'G' } } })
    for (const id of ['b', 'c', 'd']) s = act(s, env, id, { type: 'bid', bid: { pass: true } })
    for (let i = 0; i < 4; i++) {
      const p = playTurn(s.hand!)!
      s = act(s, env, p, { type: 'play', card: legalCards(s.hand!, p)[0] })
    }
    expect(act(s, env, 'c', { type: 'kontra' }).hand!.kontra).toBeNull()
  })
})

describe('scoring', () => {
  it('a Sauspiel: 120 points in play, scores balance, Laufende counted', () => {
    let { s, env } = fixed(HANDS)
    s = act(s, env, 'a', { type: 'bid', bid: { contract: { kind: 'sauspiel', suit: 'G' } } })
    for (const id of ['b', 'c', 'd']) s = act(s, env, id, { type: 'bid', bid: { pass: true } })
    // a + b hold all eight Ober and Unter: 8 Laufende, plus Herz-Sau and Zehn
    expect(laufende(s.hand!)).toBe(10)
    s = playOut(s, env)
    const r = s.hand!.result!
    expect(Object.values(r.points).reduce((a, b) => a + b, 0)).toBe(120)
    expect(Object.values(r.deltas).reduce((a, b) => a + b, 0)).toBe(0)
    expect(r.won).toBe(true)
    expect(r.deltas.a).toBe(r.deltas.b)
    expect(r.deltas.a).toBe(r.value)
    expect(r.value).toBe(10 + 10 * r.laufende + (r.schneider ? 10 : 0) + (r.schwarz ? 10 : 0))
    expect(s.scores.a).toBe(r.deltas.a)
    expect(s.history).toHaveLength(1)
  })

  it('a solo is paid by all three', () => {
    let { s, env } = fixed(HANDS)
    s = act(s, env, 'a', { type: 'bid', bid: { contract: { kind: 'solo', suit: 'H' } } })
    for (const id of ['b', 'c', 'd']) s = act(s, env, id, { type: 'bid', bid: { pass: true } })
    s = playOut(s, env)
    const r = s.hand!.result!
    const sign = r.won ? 1 : -1
    expect(r.deltas.a).toBe(sign * 3 * r.value)
    for (const id of ['b', 'c', 'd']) expect(r.deltas[id]).toBe(-sign * r.value)
  })

  it('a Tout ends as soon as the player loses a trick', () => {
    let { s, env } = fixed(HANDS)
    s = act(s, env, 'a', { type: 'bid', bid: { contract: { kind: 'solo', suit: 'S', tout: true } } })
    for (const id of ['b', 'c', 'd']) s = act(s, env, id, { type: 'bid', bid: { pass: true } })
    // a leads a Schellen 9; d's Schellen-Sau takes it (Schellen are trumps, but SA beats S9)
    s = act(s, env, 'a', { type: 'play', card: 'S9' })
    for (const p of ['b', 'c', 'd']) s = act(s, env, p, { type: 'play', card: legalCards(s.hand!, p).includes('SA') ? 'SA' : legalCards(s.hand!, p)[0] })
    expect(s.hand!.phase).toBe('result')
    expect(s.hand!.result!.won).toBe(false)
    expect(s.hand!.result!.note).toBe('tout-lost')
  })

  it('Ramsch: most points pays everyone else', () => {
    let { s, env } = fixed(HANDS, { nobodyPlays: 'ramsch' })
    for (const id of IDS) s = act(s, env, id, { type: 'bid', bid: { pass: true } })
    s = playOut(s, env)
    const r = s.hand!.result!
    expect(Object.values(r.deltas).reduce((a, b) => a + b, 0)).toBe(0)
    if (!r.durchmarsch) {
      const max = Math.max(...Object.values(r.points))
      expect(r.losers.every((p) => r.points[p] === max)).toBe(true)
      for (const l of r.losers) expect(r.deltas[l]).toBeLessThan(0)
    }
  })

  it('random full hands always balance', () => {
    for (let seed = 1; seed < 40; seed++) {
      const { s: s0, env } = room({ klopfen: false, nobodyPlays: 'ramsch' }, seed)
      let s = act(s0, env, 'a', { type: 'start' })
      // first player to speak announces the first game offered, the rest pass
      while (s.hand!.phase === 'bid') {
        const v = viewFor(s, s.hand!.seats[0])
        const p = viewFor(s, 'a').hand!.turn!
        const opts = viewFor(s, p).hand!.bidOptions
        s = act(s, env, p, { type: 'bid', bid: seed % 3 === 0 || !opts.length || Object.keys(s.hand!.bids).length ? { pass: true } : { contract: opts[0] } })
        void v
      }
      s = playOut(s, env)
      const r = s.hand!.result!
      expect(Object.values(r.deltas).reduce((a, b) => a + b, 0)).toBe(0)
      if (s.hand!.tricks.length === 8) expect(Object.values(r.points).reduce((a, b) => a + b, 0)).toBe(120)
    }
  })
})

describe('robustness', () => {
  it('nobody sees another player\'s cards', () => {
    const { s: s0, env } = room({ klopfen: false })
    const s = act(s0, env, 'a', { type: 'start' })
    const v = viewFor(s, 'b')
    expect(JSON.stringify(v)).not.toContain('"dealt"')
    expect(v.hand!.myCards.sort()).toEqual([...s.hand!.cards.b].sort())
    for (const id of ['a', 'c', 'd']) {
      for (const c of s.hand!.cards[id]) expect(v.hand!.myCards).not.toContain(c)
    }
  })

  it('a double tap on "next" deals only once', () => {
    let { s, env } = fixed(HANDS)
    for (const id of IDS) s = act(s, env, id, { type: 'bid', bid: { pass: true } })
    const n = s.hand!.n
    s = act(s, env, 'b', { type: 'next', n })
    const dealt = s.hand!.n
    s = act(s, env, 'c', { type: 'next', n })
    expect(s.hand!.n).toBe(dealt)
    expect(dealt).toBe(n + 1)
  })

  it('a finished trick stays on the table until swept, then the winner leads', () => {
    let { s, env } = fixed(HANDS)
    s = act(s, env, 'a', { type: 'bid', bid: { contract: { kind: 'sauspiel', suit: 'G' } } })
    for (const id of ['b', 'c', 'd']) s = act(s, env, id, { type: 'bid', bid: { pass: true } })
    for (let i = 0; i < 4; i++) {
      const p = playTurn(s.hand!)!
      s = act(s, env, p, { type: 'play', card: legalCards(s.hand!, p)[0] })
    }
    const winner = s.hand!.tricks[0].winner
    expect(s.hand!.trick.cards).toHaveLength(4)
    expect(viewFor(s, 'a').hand!.collecting).toBe(true)
    expect(playTurn(s.hand!)).toBe(winner)
    s = reduce(s, { type: 'tick' }, { ...env, now: env.now + 5000 })
    expect(s.hand!.trick).toEqual({ leader: winner, cards: [] })
  })

  it('the host can move for an offline player', () => {
    let { s, env } = fixed(HANDS)
    s = act(s, env, 'a', { type: 'autoplay', target: 'a' })
    expect(s.hand!.bids).toEqual({}) // a is online
    s = act(s, env, 'a', { type: 'bid', bid: { pass: true } })
    s = reduce(s, { type: 'connection', playerId: 'b', connected: false }, env)
    s = act(s, env, 'c', { type: 'autoplay', target: 'b' }) // only the host
    expect(s.hand!.bids.b).toBeUndefined()
    s = act(s, env, 'a', { type: 'autoplay', target: 'b' })
    expect(s.hand!.bids.b).toEqual({ pass: true })
  })

  it('kicking a seated player abandons the hand without scoring', () => {
    const { s: s0, env } = room({ klopfen: false })
    let s = act(s0, env, 'a', { type: 'start' })
    s = act(s, env, 'a', { type: 'kick', target: 'd' })
    expect(s.hand).toBeNull()
    expect(s.players).toHaveLength(3)
  })

  it('a rejoin (same id) returns to the same seat and cards', () => {
    const { s: s0, env } = room({ klopfen: false })
    let s = act(s0, env, 'a', { type: 'start' })
    const before = s.hand!.cards.c
    s = act(s, env, 'c', { type: 'leave' })
    expect(s.players.find((p) => p.id === 'c')!.connected).toBe(false)
    s = act(s, env, 'c', { type: 'join', name: 'Cilli' })
    expect(s.players.find((p) => p.id === 'c')!.connected).toBe(true)
    expect(viewFor(s, 'c').hand!.myCards.sort()).toEqual([...before].sort())
  })
})

// keep the Hand type import used for editors
export type { Hand }
