import { appendFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import { DECK } from '../schafkopf/cards'
import { chance, chooseCard, chooseFarbe, chooseSchlag, chooseSign, reply, wantsRaise, worth } from './bot'
import { sample } from './sample'
import { game, peek, type WattenIntent, type WattenState } from './game'
import {
  answerFresh, askFresh, beats, type Call, type Card, type Deal, fold, forehand, knows, ladder, leading, legalCards, levelOf, lookAt, makeSign, nameFarbe, nameSchlag, newDeal,
  otherTeam, playCard, raise, raiseTo, SIGN_MS, stay, type Team, teamOf, won,
} from './rules'

vi.setConfig({ testTimeout: 90_000 })

const seeded = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const plays = (...cards: Card[]) => cards.map((card, seat) => ({ seat, card }))
const GU: Call = { schlag: 'U', farbe: 'G' }

describe('which card beats which', () => {
  it('puts Kritische, Rechte, Schläge and Farbe in order', () => {
    expect(ladder(GU)).toEqual(['HK', 'S7', 'E7', 'GU', 'EU', 'HU', 'SU', 'GA', 'GK', 'GO', 'GX', 'G9', 'G8', 'G7'])
  })
  it('has no Rechte when a Kritischer would be it', () => {
    const call: Call = { schlag: '7', farbe: 'S' }
    expect(DECK.filter((c) => levelOf(c, call) === 'rechte')).toEqual([])
    expect(DECK.filter((c) => levelOf(c, call) === 'schlag')).toEqual(['G7', 'H7'])
    expect(levelOf('S7', call)).toBe('belli')
  })
  it('gives equal Schläge to whoever played first', () => {
    expect(leading(plays('EU', 'HU', 'GA', 'SU'), GU).seat).toBe(0)
    expect(leading(plays('GA', 'HU', 'EU', 'E7'), GU).seat).toBe(3)
    expect(beats('GU', plays('EU'), GU)).toBe(true)
    expect(beats('HU', plays('EU'), GU)).toBe(false)
  })
  it('lets plain cards win only in the suit led, with a small ten', () => {
    expect(leading(plays('HX', 'EA', 'HO', 'H9'), GU).seat).toBe(2)
    expect(leading(plays('H9', 'EA', 'SA', 'G7'), GU).seat).toBe(3)
  })
  it('asks for trumps or Kritische only when the Rechte opens the deal', () => {
    const hand: Card[] = ['HK', 'G8', 'EU', 'HA', 'S9']
    expect(legalCards(hand, plays('GU'), 0, GU)).toEqual(['HK', 'G8'])
    expect(legalCards(['EU', 'HA'], plays('GU'), 0, GU)).toEqual(['EU', 'HA'])
    expect(legalCards(hand, plays('GU', 'S7'), 0, GU)).toHaveLength(5)
    expect(legalCards(hand, plays('GU'), 1, GU)).toHaveLength(5)
    expect(legalCards(hand, plays('GA'), 0, GU)).toHaveLength(5)
  })
})

/** Dealer 3, seat 0 leads; G is Farbe, U is Schlag. */
const table = (over: Partial<Deal> = {}): Deal => ({
  ...newDeal(3, seeded(1)), stage: 'play', schlag: 'U', farbe: 'G', turn: 0,
  hands: [['HK', 'S7', 'E7', 'H9', 'H8'], ['GA', 'EA', 'EK', 'EO', 'EX'], ['GK', 'SA', 'SK', 'SO', 'SX'], ['GO', 'HA', 'HO', 'HX', 'H7']], ...over,
})

describe('a deal', () => {
  it('has the forehand name the Schlag and the dealer the Farbe', () => {
    const d = newDeal(1, seeded(3))
    expect(forehand(d)).toBe(2)
    expect(nameSchlag(d, 1, 'A')).toBe(d)
    const e = nameSchlag(d, 2, 'A')
    expect(nameFarbe(e, 2, 'E', [0, 0], 11, 0)).toBe(e)
    expect(nameFarbe(e, 1, 'E', [0, 0], 11, 0)).toMatchObject({ stage: 'play', turn: 2, bid: null, stake: 2 })
    expect(nameSchlag(d, 2, 'Z' as 'A')).toBe(d)
  })
  it('deals new cards to the two who name, once, and only if both want', () => {
    const d = newDeal(1, seeded(3)), a = askFresh(d, 2)
    expect(nameSchlag(a, 2, 'A')).toBe(a)
    expect(answerFresh(a, 2, true)).toBe(a)
    const yes = answerFresh(a, 1, true)
    expect(yes.hands[2]).not.toEqual(d.hands[2])
    expect(yes.hands[1]).not.toEqual(d.hands[1])
    expect(yes.hands[0]).toEqual(d.hands[0])
    expect(new Set(yes.hands.flat()).size).toBe(20)
    expect(askFresh(yes, 2)).toBe(yes)
    expect(answerFresh(a, 1, false).hands).toEqual(d.hands)
  })
  it('ends with the third trick', () => {
    let d = table()
    for (const c of ['HK', 'EX', 'SX', 'H7', 'S7', 'EO', 'SO', 'HX', 'E7', 'EK', 'SK'] as Card[]) d = playCard(d, d.turn, c)
    expect(d.stage).toBe('play')
    d = playCard(d, 3, 'HO')
    expect(d).toMatchObject({ stage: 'done', result: { team: 0, points: 2, how: 'tricks' } })
    expect(won(d, 0)).toBe(3)
    expect(playCard(d, 0, 'H9')).toBe(d)
  })
  it('raises in turns, and folding costs what was there before', () => {
    let d = table()
    expect(raise(d, 1, 4, [0, 0], 11, 0)).toBe(d)
    d = raise(d, 1, 3, [0, 0], 11, 0)
    expect(d.bid).toMatchObject({ team: 1, to: 3 })
    expect(playCard(d, 0, 'HK')).toBe(d)
    expect(raiseTo(d, 1, [0, 0], 11)).toBeNull()
    expect(fold(d).result).toEqual({ team: 1, points: 2, how: 'fold' })
    const back = raise(d, 0, 4, [0, 0], 11, 0)
    expect(back).toMatchObject({ stake: 3, bid: { team: 0, to: 4 } })
    expect(fold(back).result).toEqual({ team: 0, points: 3, how: 'fold' })
    const on = stay(back)
    expect(on).toMatchObject({ stake: 4, bid: null })
    expect(raiseTo(on, 0, [0, 0], 11)).toBeNull()
    expect(raiseTo(on, 1, [0, 0], 11)).toBe(5)
  })
  it('knows gespannt', () => {
    expect(raiseTo(table(), 0, [9, 3], 11)).toBeNull()
    expect(raiseTo(table(), 0, [8, 3], 11)).toBe(3)
    expect(raiseTo(table({ stake: 3, raised: 1 }), 0, [8, 3], 11)).toBeNull()
    const farbe = (scores: number[], target = 11) => nameFarbe({ ...newDeal(3, seeded(2)), stage: 'farbe', schlag: 'A', turn: 3 }, 3, 'E', scores, target, 0).bid
    expect(farbe([9, 4])).toMatchObject({ team: 1, by: null, to: 3 })
    expect(farbe([9, 10])).toBeNull()
    expect(farbe([9, 4], 15)).toBeNull()
  })
  it('shows signs to the partner, and to whoever looks in time', () => {
    const d = makeSign(table(), 0, 'maxi', 1000)
    expect(makeSign(d, 0, 'belli', 1100)).toBe(d)
    expect([0, 1, 2, 3].map((x) => knows(d.signs[0], x))).toEqual([true, false, true, false])
    expect(lookAt(d, 1, 3, 1100)).toBe(d)
    expect(lookAt(d, 1, 0, 1100).signs[0].caught).toEqual([1])
    expect(lookAt(d, 1, 0, 1000 + SIGN_MS).signs[0].caught).toEqual([])
    const wasted = lookAt(d, 1, 2, 1100)
    expect(lookAt(wasted, 1, 0, 1200)).toBe(wasted)
    const early = lookAt(table(), 3, 0, 0)
    expect(makeSign(early, 0, 'scratch', 500).signs[0].caught).toEqual([3])
  })
})

// ---------- the room ----------

function room(names: number, seed = 1) {
  const rng = seeded(seed)
  let now = 1_000_000, s = game.createRoom('ABCD', 'p0', 'P0')
  const act = (a: Parameters<typeof game.reduce>[1]) => (s = game.reduce(s, a, { now, rng }))
  const send = (by: string, i: WattenIntent) => act({ type: 'intent', by, intent: i })
  for (let i = 1; i < names; i++) act({ type: 'intent', by: `p${i}`, intent: { type: 'join', name: `P${i}` } as never })
  return {
    send, act,
    get s() { return s },
    set: (f: (s: WattenState) => WattenState) => void (s = f(s)),
    wait: (ms: number) => { for (const end = now + ms; now < end;) { now += 500; act({ type: 'tick' }) } },
    view: (id: string) => game.viewFor(s, id),
    until: (f: () => boolean, max = 60_000) => { for (let t = 0; !f() && t < max; t += 500) { now += 500; act({ type: 'tick' }) } expect(f()).toBe(true) },
  }
}
/** Puts a known deal on the table of a running match. */
const lay = (r: ReturnType<typeof room>, deal: Deal, scores: [number, number] = [0, 0]) =>
  r.set((s) => ({ ...s, round: { ...s.round!, deal, scores, key: 'laid', actAt: 9e12 } }))

describe('the room', () => {
  it('seats two people opposite each other, until they move apart', () => {
    const r = room(2)
    expect(r.view('p0').chairs.map((c) => c.id)).toEqual(['p0', null, 'p1', null])
    r.send('p1', { type: 'sit', seat: 1 })
    r.send('p0', { type: 'start' })
    expect(r.s.round!.chairs.map((c) => c.id)).toEqual(['p0', 'p1', null, null])
    expect(new Set(r.s.round!.chairs.map((c) => c.face)).size).toBe(4)
  })
  it('lets the computer play a whole match with one person who is asleep', () => {
    const r = room(1)
    r.send('p0', { type: 'start' })
    let guard = 0
    while (r.s.round!.over === null && guard++ < 3000) {
      r.send('p0', { type: 'skip' })
      r.wait(500)
    }
    expect(r.s.round!.over).not.toBeNull()
    expect(Math.max(...r.s.round!.scores)).toBeGreaterThanOrEqual(11)
  })
  it('gives a newcomer the computer\'s seat with the next deal, not before', () => {
    const r = room(1)
    r.send('p0', { type: 'start' })
    r.act({ type: 'intent', by: 'late', intent: { type: 'join', name: 'Late' } as never })
    expect(r.view('late').table!.me).toBeNull()
    expect(r.view('late').table!.hand).toBeNull()
    lay(r, fold(raise(table(), 1, 3, [0, 0], 11, 0)))
    r.send('p0', { type: 'skip' })
    expect(r.view('late').table!.me).toBe(2)
  })
  it('folds only when both partners want to, or when nobody else is there to ask', () => {
    const r = room(4)
    r.send('p0', { type: 'start' })
    const id = (seat: number) => r.s.round!.chairs[seat].id!
    lay(r, raise(table(), 1, 3, [0, 0], 11, 1e12))
    r.send(id(0), { type: 'answer', to: 3, yes: false })
    expect(r.s.round!.deal.bid).not.toBeNull()
    expect(r.view(id(2)).table!.folds).toEqual([0])
    expect(r.view(id(1)).table!.folds).toEqual([])
    r.send(id(2), { type: 'answer', to: 4, yes: false })
    expect(r.s.round!.deal.bid).not.toBeNull()
    r.send(id(2), { type: 'answer', to: 3, yes: false })
    expect(r.s.round!.scores).toEqual([0, 2])

    const alone = room(1)
    alone.send('p0', { type: 'start' })
    lay(alone, raise(table(), 1, 3, [0, 0], 11, 1e12))
    alone.send('p0', { type: 'answer', to: 3, yes: false })
    expect(alone.s.round!.scores).toEqual([0, 2])
  })
  it('plays on when nobody answers', () => {
    const r = room(4)
    r.send('p0', { type: 'start' })
    lay(r, raise(table(), 1, 3, [0, 0], 11, 1_000_000))
    r.wait(16_000)
    expect(r.s.round!.deal).toMatchObject({ stake: 3, bid: null, stage: 'play' })
  })
  it('counts a won match for both partners and lets the host start again', () => {
    const r = room(4)
    r.send('p0', { type: 'start' })
    const c = r.s.round!.chairs
    // With 9 points they could not have raised, but this is about the end.
    lay(r, raise(table(), 1, 3, [0, 0], 11, 1e12), [0, 9])
    for (const seat of [0, 2]) r.send(c[seat].id!, { type: 'answer', to: 3, yes: false })
    r.send('p1', { type: 'next' })
    expect(r.s.round!.over).toBeNull()
    for (const p of ['p0', 'p2', 'p3']) r.send(p, { type: 'next' })
    expect(r.s.round!.over).toBe(1)
    expect(r.s.wins).toEqual({ [c[1].id!]: 1, [c[3].id!]: 1 })
    r.send('p0', { type: 'start' })
    expect(r.s.round).toMatchObject({ n: 2, scores: [0, 0], over: null })
  })
})

describe('secrets', () => {
  const cardsIn = (x: unknown) => new Set(JSON.stringify(x).match(/(?<=")[EGHS][AXKOU987](?=")/g) ?? [])
  it('shows nobody a card they may not see, through whole matches', () => {
    const r = room(4, 7)
    r.send('p0', { type: 'start' })
    const rng = seeded(8)
    let closed = 0, folded = 0
    for (let step = 0; step < 900 && r.s.round!.over === null; step++) {
      const { deal, chairs, shown } = r.s.round!
      const open = new Set<string>([...[...deal.past.flatMap((x) => x.cards), ...deal.trick].map((x) => x.card), ...shown.flatMap((x) => deal.hands[x])])
      chairs.forEach((c, seat) => {
        const v = r.view(c.id!), see = cardsIn(v)
        const may = new Set([...open, ...deal.hands[seat]])
        for (const x of see) expect(may.has(x), `${c.id} must not see ${x}`).toBe(true)
        if (deal.stage === 'schlag' || deal.stage === 'farbe') {
          if (seat !== deal.dealer && seat !== forehand(deal)) {
            closed++
            expect(v.table!.hand).toBeNull()
            expect(see.size).toBe(0)
          }
        }
        if (deal.result?.how === 'fold') folded++
      })
      for (const c of chairs) {
        const i = sample(r.view(c.id!), rng)
        if (i && i.type !== 'skip') r.send(c.id!, i as WattenIntent)
      }
      r.wait(500)
    }
    expect(closed).toBeGreaterThan(0)
    // Folding must not lay the cards open either; the loop above has looked at those moments, too.
    expect(folded).toBeGreaterThan(0)
  })
  it('gives a sign away only to those who may know it, lie or not', () => {
    const r = room(4)
    r.send('p0', { type: 'start' })
    lay(r, table())
    const id = (seat: number) => r.s.round!.chairs[seat].id!
    r.send(id(0), { type: 'sign', kind: 'spitz' })
    const other = (kind: 'scratch' | 'spitz') => {
      const x = room(4)
      x.send('p0', { type: 'start' })
      lay(x, table())
      x.send(id(0), { type: 'sign', kind })
      return JSON.stringify(x.view(id(1)))
    }
    expect(other('scratch'), 'a scratch looks just like a real sign').toBe(other('spitz'))
    expect(r.view(id(1)).table!.signs[0]).not.toHaveProperty('kind')
    expect(JSON.stringify(r.view(id(1)))).not.toContain('spitz')
    expect(r.view(id(2)).table!.signs[0].kind).toBe('spitz')
    r.send(id(1), { type: 'look', at: 0 })
    expect(r.view(id(1)).table!.signs[0]).toMatchObject({ kind: 'spitz', caught: [1] })
    expect(r.view(id(3)).table!.signs[0]).not.toHaveProperty('kind')
    expect(r.view(id(0)).table!.signs[0].caught).toEqual([1])
    expect(r.view('nobody').table!.signs[0]).not.toHaveProperty('kind')
  })
  it('lays cards open only for whoever wants to, after the deal', () => {
    const r = room(4)
    r.send('p0', { type: 'start' })
    lay(r, table())
    const id = (seat: number) => r.s.round!.chairs[seat].id!
    r.send(id(0), { type: 'show' })
    expect(r.view(id(1)).table!.shown).toEqual([])
    lay(r, fold(raise(table(), 1, 3, [0, 0], 11, 0)))
    r.send(id(1), { type: 'show' })
    expect(r.view(id(0)).table!.shown).toEqual([{ seat: 1, cards: ['GA', 'EA', 'EK', 'EO', 'EX'] }])
  })
})

// ---------- the computer ----------

interface Brain {
  /** Plays any legal card. */
  random?: boolean
  bids?: 'never' | 'always'
  folds?: 'never' | 'often'
  mute?: boolean
}
interface Tally {
  wins: [number, number]
  deals: number
  bids: number
  folds: number
  bluffs: number
  top: number
}
/** MATCHES=80 REPORT=<file> writes down the numbers. Whole matches, only the cards: no clocks, nobody gets caught winking. */
function evening(brains: [Brain, Brain], matches: number, seed: number, target = 11): Tally {
  const rng = seeded(seed), t: Tally = { wins: [0, 0], deals: 0, bids: 0, folds: 0, bluffs: 0, top: 0 }
  for (let m = 0; m < matches; m++) {
    const scores: [number, number] = [0, 0]
    for (let dealer = m % 4; Math.max(...scores) < target; dealer = (dealer + 1) % 4) {
      let d = newDeal(dealer, rng)
      t.deals++
      const see = (seat: number) => peek(d, seat, scores, target)
      const brain = (seat: number) => brains[teamOf(seat)]
      d = nameSchlag(d, forehand(d), chooseSchlag(see(forehand(d)), rng))
      d = nameFarbe(d, dealer, chooseFarbe(see(dealer), rng), scores, target, 0)
      while (d.stage === 'play') {
        for (let seat = 0; seat < 4; seat++) {
          if (brain(seat).mute || d.trick.length % 4) continue
          const kind = chooseSign(see(seat), rng)
          if (kind) d = makeSign(d, seat, kind, 0)
        }
        const seat = d.bid ? otherTeam(d.bid.team) + (rng() < 0.5 ? 2 : 0) : d.turn, team = teamOf(seat) as Team
        const to = raiseTo(d, team, scores, target), b = brain(seat)
        if (d.bid) {
          const a = b.random ? 'stay' : reply(see(seat), to !== null && b.bids !== 'never', rng)
          if (a === 'raise') { d = raise(d, seat, to!, scores, target, 0); t.bids++ }
          else if (b.folds !== 'never' && (a === 'fold' || (b.folds === 'often' && chance(see(seat), rng) < 0.5))) { d = fold(d); t.folds++ }
          else d = stay(d)
          continue
        }
        if (to !== null && b.bids !== 'never' && (b.bids === 'always' || (!b.random && wantsRaise(see(seat), rng)))) {
          if (chance(see(seat), rng) < 0.35) t.bluffs++
          d = raise(d, seat, to, scores, target, 0)
          t.bids++
          continue
        }
        const table = d.trick.length === 4 ? [] : d.trick
        const legal = legalCards(d.hands[seat], table, d.past.length, { schlag: d.schlag!, farbe: d.farbe! })
        d = playCard(d, seat, b.random ? legal[Math.floor(rng() * legal.length)] : chooseCard(see(seat), rng, 50))
      }
      t.top = Math.max(t.top, d.result!.points)
      scores[d.result!.team] += d.result!.points
    }
    t.wins[scores[0] >= target ? 0 : 1]++
  }
  return t
}

describe('the computer', () => {
  const report = (name: string, t: Tally) => {
    const n = t.wins[0] + t.wins[1]
    if (process.env.REPORT) appendFileSync(process.env.REPORT, `${name}: ${((100 * t.wins[0]) / n).toFixed(0)}% of ${n}, ${(t.deals / n).toFixed(1)} deals, ${(t.bids / t.deals).toFixed(2)} bids and ${(t.folds / t.deals).toFixed(2)} folds a deal, ${t.bluffs} bluffs, most ${t.top}\n`)
    return t.wins[0] / n
  }
  const N = Number(process.env.MATCHES ?? 16)
  it('beats somebody who plays anything', () => {
    expect(report('against random', evening([{}, { random: true }], N, 1))).toBeGreaterThan(0.85)
  })
  it('gains from bidding', () => {
    expect(report('against one who never bids', evening([{}, { bids: 'never' }], N, 2))).toBeGreaterThan(0.25)
  })
  it('gains from folding at the right time', () => {
    expect(report('against one who never folds', evening([{}, { folds: 'never' }], N, 3))).toBeGreaterThan(0.25)
  })
  it('is not bullied by somebody who always bids', () => {
    expect(report('against one who always bids', evening([{}, { bids: 'always' }], N, 4))).toBeGreaterThan(0.25)
  })
  it('plays an even and lively match against itself', () => {
    const t = evening([{}, {}], N, 5)
    const p = report('against itself', t)
    expect(p).toBeGreaterThan(0.2)
    expect(p).toBeLessThan(0.8)
    expect(t.deals / N).toBeGreaterThan(4)
    expect(t.deals / N).toBeLessThan(10)
    expect(t.folds).toBeGreaterThan(0)
  })
  it('never lies with a sign', () => {
    const rng = seeded(9), call: Call = GU
    for (let i = 0; i < 300; i++) {
      const d: Deal = { ...newDeal(3, rng), stage: 'play', schlag: 'U', farbe: 'G' }
      const kind = chooseSign(peek(d, 0, [0, 0], 11), rng)
      if (!kind || kind === 'scratch') continue
      const levels = d.hands[0].map((c) => levelOf(c, call))
      if (kind === 'trumps') expect(levels.filter((l) => l === 'trump').length).toBeGreaterThan(1)
      else if (kind === 'blank') expect(levels.filter((l) => l !== 'plain' && l !== 'trump')).toEqual([])
      else expect(levels).toContain(kind)
    }
  })
  it('knows what the score is worth', () => {
    expect(worth(0, 0, 11)).toBeCloseTo(0.5)
    expect(worth(9, 0, 11)).toBeGreaterThan(0.95)
    expect(worth(9, 10, 11)).toBeCloseTo(0.5)
  })
  it('thinks fast enough for a phone', () => {
    const rng = seeded(4), t0 = performance.now()
    for (let i = 0; i < 20; i++) {
      const d: Deal = { ...newDeal(3, rng), stage: 'play', schlag: 'U', farbe: 'G' }
      chooseCard(peek(d, 0, [0, 0], 11), rng)
    }
    const ms = (performance.now() - t0) / 20
    if (process.env.REPORT) appendFileSync(process.env.REPORT, `${ms.toFixed(1)} ms per card\n`)
    expect(ms).toBeLessThan(120)
  })
})
