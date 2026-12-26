import { describe, expect, it } from 'vitest'
import type { PartyIntent } from '../party/party'
import { moves, reject, think } from './bot'
import { card, CARDS, doing, SKY, VEREIN, VEREINE, type VereinId } from './cards'
import { BREAK, game, type GwandIntent, type GwandState } from './game'
import { deal, type Duel, HAND, keep, type Move, move, nextRound, playable, type Seat, strengths, swap, total, winnerOf } from './rules'

const seeded = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const env = (seed = 1) => ({ now: 1_000_000, rng: seeded(seed) })
const E = env()

/** A duel in its first round with exactly these hands; seat 0 begins, the decks are what you say. */
function table(hands: [string[], string[]], clubs: [VereinId, VereinId] = ['oberland', 'oberland'], decks: [string[], string[]] = [[], []]): Duel {
  const d = deal(clubs, env())
  let k = 100
  const held = (ids: string[]) => ids.map((c) => ({ k: ++k, c }))
  return {
    ...d, phase: 'play', turn: 0, first: 0,
    sides: d.sides.map((s, i) => ({ ...s, hand: held(hands[i]), deck: held(decks[i]), swaps: -1 })) as Duel['sides'],
  }
}
/** Plays the first card of that kind from the hand of whoever is on. */
function play(d: Duel, c: string, more: Partial<Extract<Move, { type: 'play' }>> = {}): Duel {
  const h = d.sides[d.turn].hand.find((x) => x.c === c)
  if (!h) throw new Error(`${c} is not in the hand`)
  const next = move(d, d.turn, { type: 'play', k: h.k, ...more }, E)
  expect(next, `${c} may be played`).not.toBe(d)
  return next
}
const onTable = (d: Duel, seat: Seat, c: string) => d.sides[seat].rows.flat().find((u) => u.c === c)
const score = (d: Duel, seat: Seat) => total(d.sides[seat], d.weather)
const pass = (d: Duel) => move(d, d.turn, { type: 'pass' }, E)

describe('cards', () => {
  it('has only decks of known cards, about the same size', () => {
    for (const v of VEREINE) {
      const deck = Object.entries(VEREIN[v].deck)
      for (const [c] of deck) expect(CARDS[c], c).toBeDefined()
      const n = deck.reduce((a, [, n]) => a + n, 0)
      expect(n).toBeGreaterThanOrEqual(22)
      expect(n).toBeLessThanOrEqual(24)
      // Specials alone don't make a party.
      expect(deck.filter(([c]) => card(c).kind === 'guest').reduce((a, [, n]) => a + n, 0)).toBeGreaterThanOrEqual(16)
    }
  })
  it('tells the truth about weather when Franken are at the table', () => {
    expect(doing(card('regen'), ['oberland', 'minga'])).toContain('drops to 1,')
    expect(doing(card('regen'), ['oberland', 'franken'])).toContain('Franken only to half')
    expect(doing(card('regen'), ['franken', 'franken'])).toContain('counts only half')
  })
  it('uses every card somewhere, and can say what each one does', () => {
    const used = new Set(VEREINE.flatMap((v) => Object.keys(VEREIN[v].deck)))
    for (const c of Object.values(CARDS)) {
      expect(used, c.id).toContain(c.id)
      if (c.kind !== 'guest' || c.ability || c.star) expect(doing(c), c.id).toBeTruthy()
      expect(c.line).toBeTruthy()
    }
  })
  it('has spezln and processions only where there are several', () => {
    for (const v of VEREINE)
      for (const [c, n] of Object.entries(VEREIN[v].deck))
        if (['bond', 'muster'].includes(card(c).ability ?? '')) expect(n, c).toBeGreaterThan(1)
  })
})

describe('strength', () => {
  const u = (...ids: string[]) => ids.map((c, k) => ({ k, c }))
  const calm = { weather: false, prosit: false, verein: 'oberland' as const }
  it('multiplies spezln, adds cheers and doubles with a Prosit, in that order', () => {
    expect(strengths(u('plattler', 'plattler', 'plattler'), calm)).toEqual([12, 12, 12])
    expect(strengths(u('plattler', 'plattler', 'schneiderin'), calm)).toEqual([9, 9, 3])
    expect(strengths(u('plattler', 'plattler', 'schneiderin'), { ...calm, prosit: true })).toEqual([18, 18, 6])
  })
  it('drops everybody to 1 in bad weather, except Prominenz, and Franken by half', () => {
    const row = u('holzknecht', 'plattler', 'plattler', 'kini')
    expect(strengths(row, { ...calm, weather: true })).toEqual([1, 2, 2, 10])
    expect(strengths(u('winzer', 'winzer', 'duerer'), { ...calm, weather: true, verein: 'franken' })).toEqual([6, 6, 10])
  })
  it('leaves Prominenz alone until they are roasted', () => {
    expect(strengths(u('kini', 'schneiderin'), { ...calm, prosit: true })).toEqual([10, 6])
    expect(strengths([{ k: 1, c: 'kini', roasted: true }, { k: 2, c: 'schneiderin' }], { ...calm, prosit: true })).toEqual([4, 6])
  })
})

describe('moves', () => {
  it('takes turns and refuses what is not allowed', () => {
    const d = table([['holzknecht', 'bergfuehrer'], ['tuba']])
    const [a, b] = d.sides[0].hand
    expect(move(d, 1, { type: 'pass' }, E)).toBe(d)
    expect(move(d, 0, { type: 'play', k: 999 }, E)).toBe(d)
    expect(move(d, 0, { type: 'play', k: d.sides[1].hand[0].k }, E)).toBe(d)
    // a guest who may sit in two places needs to be told where
    expect(move(d, 0, { type: 'play', k: b.k }, E)).toBe(d)
    expect(move(d, 0, { type: 'play', k: b.k, row: 2 }, E)).toBe(d)
    const x = move(d, 0, { type: 'play', k: a.k }, E)
    expect(x.turn).toBe(1)
    expect(score(x, 0)).toBe(6)
  })
  it('lets the other one go on after a pass, until they pass too', () => {
    let d = table([['holzknecht'], ['tuba', 'tuba', 'alphorn']])
    d = pass(d)
    d = play(d, 'tuba')
    expect(d.turn).toBe(1)
    d = play(d, 'tuba')
    expect(score(d, 1)).toBe(20)
    d = pass(d)
    expect(d.phase).toBe('round')
    expect(d.rounds[0]).toMatchObject({ totals: [0, 20], winner: 1 })
    expect(d.sides.map((s) => s.buttons)).toEqual([1, 2])
  })
  it('passes by itself for someone with nothing left to do', () => {
    let d = table([['holzknecht'], ['tuba', 'alphorn']])
    d.sides[0].leader = false
    d = play(d, 'holzknecht')
    d = play(d, 'tuba')
    expect(d.sides[0].passed).toBe(true)
    expect(d.turn).toBe(1)
  })
  it('spy: sits over there and brings two cards', () => {
    const d = play(table([['preiss'], ['tuba']], undefined, [['zenzi', 'regen', 'tuba'], []]), 'preiss')
    expect(score(d, 1)).toBe(5)
    expect(d.sides[0].hand.map((h) => h.c).sort()).toEqual(['regen', 'zenzi'])
    expect(d.log.at(-1)).toMatchObject({ side: 1, drew: 2 })
  })
  it('procession: everybody from hand and deck comes along', () => {
    const d = play(table([['schuetz', 'schuetz', 'tuba'], ['tuba']], undefined, [['zenzi', 'schuetz'], []]), 'schuetz')
    expect(d.sides[0].rows[0].map((u) => u.c)).toEqual(['schuetz', 'schuetz', 'schuetz'])
    expect(d.sides[0].hand).toHaveLength(1)
    expect(d.sides[0].deck.map((h) => h.c)).toEqual(['zenzi'])
    expect(d.log.at(-1)?.along).toBe(2)
  })
  it('pick-me-up: fetches one back, with all they can do, but no Prominenz', () => {
    let d = table([['sennerin'], ['tuba']], undefined, [['zenzi', 'regen'], []])
    d.sides[0].gone = [{ k: 1, c: 'kini' }, { k: 2, c: 'preiss' }, { k: 3, c: 'holzknecht' }]
    const k = d.sides[0].hand[0].k
    expect(move(d, 0, { type: 'play', k }, E), 'has to say whom').toBe(d)
    expect(move(d, 0, { type: 'play', k, target: 1 }, E)).toBe(d)
    d = play(d, 'sennerin', { target: 2 })
    expect(onTable(d, 1, 'preiss')).toBeDefined()
    expect(d.sides[0].hand).toHaveLength(2)
    expect(d.sides[0].gone.map((h) => h.c)).toEqual(['kini', 'holzknecht'])
  })
  it('a medic brought back by a medic brings the best there is', () => {
    let d = table([['sennerin'], ['tuba']])
    d.sides[0].gone = [{ k: 1, c: 'sennerin' }, { k: 2, c: 'schuetz' }, { k: 3, c: 'holzknecht' }]
    d = play(d, 'sennerin', { target: 1 })
    expect(d.sides[0].rows.flat().map((u) => u.c).sort()).toEqual(['holzknecht', 'sennerin', 'sennerin'])
  })
  it('a medic without anybody to bring back simply sits down', () => {
    expect(score(play(table([['sennerin'], ['tuba']]), 'sennerin'), 0)).toBe(4)
  })
  it('Watschnbaum: hits all of the strongest, on both sides, never Prominenz', () => {
    let d = table([['zenzi', 'watschn'], ['holzknecht', 'alphorn', 'tuba']])
    d = play(d, 'zenzi')
    d = play(d, 'holzknecht')
    d = pass(d)
    d = play(d, 'alphorn')
    d = { ...d, turn: 0, sides: [{ ...d.sides[0], passed: false }, d.sides[1]] }
    d = play(d, 'watschn')
    expect(score(d, 0)).toBe(8)
    expect(score(d, 1)).toBe(0)
    expect(d.log.at(-1)?.hit).toHaveLength(2)
    // used up, not lying with the guests
    expect(d.sides[0].gone).toHaveLength(0)
  })
  it('Watschnbaum on an empty table hits nobody', () => {
    const d = play(table([['watschn'], ['tuba']]), 'watschn')
    expect(d.log.at(-1)?.hit).toEqual([])
  })
  it('bouncer: only from a row worth 10 or more', () => {
    const start = (n: number) => {
      let d = table([['kontrolleur'], Array(3).fill('tuba')], ['minga', 'oberland'])
      d.sides[1].rows[2] = Array.from({ length: n }, (_, i) => ({ k: i + 1, c: 'alphorn' }))
      d = play(d, 'kontrolleur')
      return d
    }
    expect(start(1).sides[1].rows[2]).toHaveLength(1)
    expect(start(2).sides[1].rows[2]).toHaveLength(0)
  })
  it('Brotzeit: takes one back into the hand, a foreign spy included', () => {
    let d = table([['tuba', 'brotzeit'], ['preiss']])
    d = play(d, 'tuba')
    d = play(d, 'preiss')
    const spy = onTable(d, 0, 'preiss')!
    d = play(d, 'brotzeit', { target: spy.k })
    expect(d.sides[0].hand.map((h) => h.c)).toEqual(['preiss'])
    expect(score(d, 0)).toBe(5)
  })
  it('Derblecken: works on Prominenz, once per guest', () => {
    let d = table([['roast', 'roast', 'tuba'], ['kini', 'tuba']])
    expect(playable(card('roast'), d.sides[0], d.sides[1])).toBe(false)
    d = play(d, 'tuba')
    d = play(d, 'kini')
    const k = onTable(d, 1, 'kini')!.k
    d = play(d, 'roast', { target: k })
    expect(score(d, 1)).toBe(1)
    expect(playable(card('roast'), d.sides[0], d.sides[1])).toBe(false)
  })
  it('weather and a clear sky', () => {
    let d = table([['foehn', 'himmel'], ['alphorn', 'tuba']])
    d = play(d, 'foehn')
    d = play(d, 'alphorn')
    expect(score(d, 1)).toBe(1)
    d = play(d, 'himmel')
    expect(score(d, 1)).toBe(6)
  })
  it('one Prosit per row', () => {
    let d = table([['prosit', 'prosit'], ['tuba', 'tuba']])
    d = play(d, 'prosit', { row: 1 })
    d = play(d, 'tuba')
    expect(move(d, 0, { type: 'play', k: d.sides[0].hand[0].k, row: 1 }, E)).toBe(d)
    play(d, 'prosit', { row: 2 })
  })
})

describe('leaders', () => {
  const lead = (d: Duel, m: Omit<Extract<Move, { type: 'leader' }>, 'type'> = {}) => move(d, d.turn, { type: 'leader', ...m }, E)
  it('come once, and it costs the turn', () => {
    const d = table([['tuba'], ['tuba']], ['oberland', 'minga'], [['tuba'], ['tuba']])
    expect(lead(d)).toBe(d)
    const x = lead(d, { row: 2 })
    expect(x.sides[0].prosit).toEqual([false, false, true])
    expect(x.turn).toBe(1)
    const y = lead(x)
    expect(y.sides[1].hand).toHaveLength(2)
    expect(lead(y, { row: 1 })).toBe(y)
  })
  it('the Abbot takes a guest back, the Wine Queen makes the weather', () => {
    let d = table([['tuba'], ['tuba']], ['kloster', 'franken'])
    expect(lead(d)).toBe(d)
    d.sides[0].gone = [{ k: 1, c: 'oberin' }]
    d = lead(d, { target: 1 })
    expect(d.sides[0].hand).toHaveLength(2)
    for (const [i, c] of SKY.entries()) expect(lead(d, { sky: i }).log.at(-1)?.c).toBe(c)
    expect(lead(d, { sky: 9 })).toBe(d)
    expect(lead(d, { sky: 1 }).weather).toEqual([false, true, false])
  })
})

describe('rounds', () => {
  it('a draw costs both a button, but Minga wins it', () => {
    const both = (clubs: [VereinId, VereinId]) => pass(pass(table([['tuba'], ['tuba']], clubs)))
    expect(both(['oberland', 'franken']).sides.map((s) => s.buttons)).toEqual([1, 1])
    expect(both(['oberland', 'minga']).sides.map((s) => s.buttons)).toEqual([1, 2])
    expect(both(['minga', 'minga']).sides.map((s) => s.buttons)).toEqual([1, 1])
  })
  it('sends everybody home, gives Oberland its card, and the winner opens', () => {
    let d = table([['tuba', 'tuba'], ['alphorn', 'tuba']], undefined, [['zenzi'], ['zenzi']])
    d = play(d, 'tuba')
    d = play(d, 'alphorn')
    d = pass(pass(d))
    expect(d.phase).toBe('round')
    d = nextRound(d, E)
    expect(d).toMatchObject({ phase: 'play', round: 2, turn: 1 })
    expect(d.sides.map((s) => s.hand.length)).toEqual([1, 2])
    expect(d.sides.map((s) => s.gone.map((h) => h.c))).toEqual([['tuba'], ['alphorn']])
    expect(score(d, 0) + score(d, 1)).toBe(0)
  })
  it('one of the monastery stays, never Prominenz', () => {
    let d = table([['oberin', 'barnabas', 'tuba'], ['alphorn', 'tuba', 'tuba']], ['kloster', 'oberland'])
    d = play(d, 'oberin')
    d = play(d, 'alphorn')
    d = play(d, 'barnabas')
    d = pass(pass(d))
    expect(d.rounds[0].stays).toEqual(['oberin', null])
    d = nextRound(d, E)
    expect(d.sides[0].rows.flat()).toEqual([{ k: expect.any(Number), c: 'oberin' }])
    expect(d.sides[0].gone.map((h) => h.c)).toEqual(['barnabas'])
  })
  it('ends when someone has no buttons left', () => {
    let d = table([['tuba', 'tuba', 'tuba'], ['holzknecht']])
    d = pass(pass(play(d, 'tuba')))
    expect(d.sides.map((s) => s.buttons)).toEqual([2, 1])
    d = nextRound(d, E)
    d = pass(pass(play(d, 'tuba')))
    expect(d.phase).toBe('over')
    expect(winnerOf(d)).toBe(0)
    expect(nextRound(d, E)).toBe(d)
  })
})

describe('exchange', () => {
  it('swaps from the deck; whoever opens gets one more', () => {
    let d = deal(['oberland', 'minga'], env(3))
    expect(d.sides[d.first].swaps).toBe(3)
    const s: Seat = d.first ? 0 : 1
    expect(d.sides[s].swaps).toBe(2)
    for (let i = 0; i < 4; i++) d = swap(d, s, d.sides[s].hand[0].k, env(i))
    expect(d.sides[s].swaps).toBe(0)
    expect(d.sides[s].hand).toHaveLength(HAND)
    const all = [...d.sides[s].hand, ...d.sides[s].deck].map((h) => h.k)
    expect(new Set(all).size).toBe(all.length)
    expect(keep(keep(d, 0), 1).phase).toBe('play')
  })
})

// ---------- the Wirt ----------

function bots(a: VereinId, b: VereinId, seed: number, random?: Seat) {
  const e = env(seed)
  let d = deal([a, b], e)
  for (const s of [0, 1] as const) {
    for (let k = reject(d, s); k !== null; k = reject(d, s)) d = swap(d, s, k, e)
    d = keep(d, s)
  }
  for (let n = 0; d.phase !== 'over'; n++) {
    expect(n).toBeLessThan(120)
    const all = moves(d, d.turn)
    const before = d
    d = d.phase === 'round' ? nextRound(d, e) : move(d, d.turn, d.turn === random ? all[Math.floor(e.rng() * all.length)] : think(d, d.turn, e), e)
    expect(d, 'every move the Wirt thinks of is allowed').not.toBe(before)
  }
  return d
}

describe('the Wirt', () => {
  it('beats somebody who plays at random', () => {
    let won = 0
    for (let i = 0; i < 80; i++) if (winnerOf(bots(VEREINE[i % 4], VEREINE[(i >> 2) % 4], i, 1)) === 0) won++
    expect(won).toBeGreaterThan(64)
  })
  it('decides without knowing the other hand or any deck', () => {
    const d = keep(keep(deal(['minga', 'kloster'], env(5)), 0), 1)
    const t = d.turn
    const o: Seat = t ? 0 : 1
    const other = { ...d, sides: d.sides.map((s, i) => (i === o ? { ...s, hand: s.hand.map((h) => ({ ...h, c: 'tuba' })) } : { ...s, deck: s.deck.map((h) => ({ ...h, c: 'tuba' })) })) as Duel['sides'] }
    expect(think(other, t, env(1))).toEqual(think(d, t, env(1)))
  })
  const all = VEREINE.flatMap((a, i) => VEREINE.slice(i + 1).map((b) => [a, b] as const))
  it.each(all)('%s against %s is a fair match', (a, b) => {
    let won = 0
    let played = 0
    for (let i = 0; i < 200; i++) {
      const d = i % 2 ? bots(a, b, i * 7 + 1) : bots(b, a, i * 7 + 1)
      const w = winnerOf(d)
      if (w === null) continue
      played++
      if (d.sides[w].verein === a) won++
    }
    expect(won / played).toBeGreaterThan(0.33)
    expect(won / played).toBeLessThan(0.67)
  })
})

// ---------- the evening ----------

function room(n: number) {
  const rng = seeded(4)
  let now = 1_000_000
  let s: GwandState = game.createRoom('ABCD', 'p0', 'P0')
  const act = (a: Parameters<typeof game.reduce>[1]) => (s = game.reduce(s, a, { now, rng }))
  const send = (by: string, i: GwandIntent | PartyIntent) => act({ type: 'intent', by, intent: i })
  for (let i = 1; i < n; i++) send(`p${i}`, { type: 'join', name: `P${i}` } as PartyIntent)
  return {
    send, act,
    get s() {
      return s
    },
    view: (id: string) => game.viewFor(s, id),
    wait: (ms: number) => {
      for (let t = 0; t < ms; t += 500) {
        now += 500
        act({ type: 'tick' })
      }
    },
    finish: () => {
      for (let i = 0; i < 400 && s.evening!.tables.some((t) => t.phase !== 'over'); i++) for (const t of s.evening!.tables.keys()) send('p0', { type: 'skip', table: t })
    },
  }
}

describe('the evening', () => {
  it('seats everybody in pairs, and the Wirt with whoever is left', () => {
    const r = room(5)
    r.send('p0', { type: 'start' })
    const who = r.s.evening!.tables.flatMap((t) => t.who)
    expect(who.filter((w) => w === null)).toHaveLength(1)
    expect(new Set(who).size).toBe(6)
  })
  it('never shows the other hand, a deck, or the hand of someone you watch', () => {
    const r = room(4)
    for (const i of [0, 1, 2, 3]) r.send(`p${i}`, { type: 'club', club: 'kloster' })
    r.send('p0', { type: 'start' })
    r.send('late', { type: 'join', name: 'Late' } as PartyIntent)
    const t = r.s.evening!.tables[0]
    const [a] = t.who as [string, string]
    const mine = r.view(a)
    expect(mine.table!.hand).toEqual(t.sides[0].hand)
    const text = JSON.stringify({ ...mine, table: { ...mine.table, hand: [] } })
    // Nobody has played yet, so no card at all may be in there.
    for (const c of Object.keys(CARDS)) expect(text).not.toContain(`"c":"${c}"`)
    r.send('late', { type: 'watch', table: 1 })
    expect(r.view('late').table!.id).toBe(1)
    const seen = JSON.stringify(r.view('late'))
    for (const c of Object.keys(CARDS)) expect(seen).not.toContain(`"c":"${c}"`)
  })
  it('does not let you study the neighbours during your own duel', () => {
    const r = room(4)
    r.send('p0', { type: 'start' })
    const own = r.view('p1').mine!
    r.send('p1', { type: 'watch', table: 1 - own })
    expect(r.view('p1').table!.id).toBe(own)
  })
  it('alone against the Wirt: he moves by himself, and nobody has to wait for the break', () => {
    const r = room(1)
    r.send('p0', { type: 'start' })
    r.send('p0', { type: 'keep' })
    r.wait(1000)
    expect(r.s.evening!.tables[0].phase).toBe('play')
    for (let i = 0; i < 100 && r.s.evening!.tables[0].phase === 'play'; i++) {
      r.send('p0', { type: 'pass' })
      r.wait(4000)
    }
    r.wait(BREAK + 5000)
    expect(r.s.evening!.tables[0].phase, 'time to read the result').toBe('round')
    r.send('p0', { type: 'on' })
    expect(r.s.evening!.tables[0].round).toBe(2)
  })
  it('two people: the break between rounds ends by itself, not by one of them', () => {
    const r = room(2)
    r.send('p0', { type: 'start' })
    for (const p of ['p0', 'p1']) r.send(p, { type: 'keep' })
    for (const p of ['p0', 'p1', 'p0']) r.send(p, { type: 'pass' })
    expect(r.s.evening!.tables[0].phase).toBe('round')
    r.send('p0', { type: 'on' })
    expect(r.s.evening!.tables[0].phase).toBe('round')
    r.wait(BREAK + 500)
    expect(r.s.evening!.tables[0]).toMatchObject({ phase: 'play', round: 2 })
  })
  it('plays for someone who is gone or too slow, but not after a short break', () => {
    const r = room(2)
    r.send('p0', { type: 'settings', settings: { clock: 0 } })
    r.send('p0', { type: 'start' })
    r.act({ type: 'connection', playerId: 'p1', connected: false })
    r.wait(5000)
    r.act({ type: 'connection', playerId: 'p1', connected: true })
    r.wait(30_000)
    expect(r.view('p1').table!.sides[r.view('p1').table!.seat!].busy).toBe(true)
    r.act({ type: 'connection', playerId: 'p1', connected: false })
    r.wait(15_000)
    r.send('p0', { type: 'keep' })
    expect(r.s.evening!.tables[0].phase).toBe('play')
    // from now on he plays at his usual pace, not after a full wait each time
    for (let i = 0; i < 6; i++) {
      const { n, turn, who, phase } = r.s.evening!.tables[0]
      if (phase !== 'play') break
      if (who[turn] === 'p0') r.send('p0', { type: 'pass' })
      else r.wait(4000)
      expect(r.s.evening!.tables[0].n).toBeGreaterThan(n)
    }
  })
  it('gives a removed player’s seat to the Wirt', () => {
    const r = room(2)
    r.send('p0', { type: 'start' })
    r.send('p0', { type: 'kick', target: 'p1' } as PartyIntent)
    expect(r.s.evening!.tables[0].who.filter((w) => w === null)).toHaveLength(1)
    r.send('p0', { type: 'keep' })
    r.wait(1000)
    expect(r.s.evening!.tables[0].phase).toBe('play')
  })
  it('counts wins over the heats and mixes the pairs', () => {
    const r = room(4)
    r.send('p0', { type: 'start' })
    const met = () => r.s.evening!.tables.map((t) => [...t.who].sort().join())
    const seen = [...met()]
    for (let h = 0; h < 2; h++) {
      r.send('p1', { type: 'next' })
      r.send('p0', { type: 'next' })
      expect(r.s.evening!.heat, 'not before everybody is done').toBe(h + 1)
      r.finish()
      r.send('p0', { type: 'next' })
      seen.push(...met())
    }
    expect(new Set(seen).size, 'three heats, six different pairs').toBe(6)
    expect(Object.values(r.s.scores).every((x) => x.played === 2)).toBe(true)
    r.send('p0', { type: 'lobby' })
    expect(r.s.evening).toBeNull()
  })
  it('keeps views small', () => {
    const r = room(8)
    r.send('p0', { type: 'start' })
    r.finish()
    expect(JSON.stringify(r.view('p3')).length).toBeLessThan(6000)
  })
})
