import { describe, expect, it } from 'vitest'
import { allowed, CARDS, type Deck, fitting, type Kind, type Taste } from './cards'
import { type Answer, awards, cardOf, countOf, game, type HockIntent, type HockState, type HockView, LOOK_MS, type Round, sipsFor, WATER_EVERY } from './game'

const ids = ['a', 'b', 'c', 'd', 'e']
const dice = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let x = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296
}
function table(n = 5, seed = 1) {
  const rng = dice(seed)
  const t = {
    now: 1000,
    s: game.createRoom('ABCD', 'a', 'Anna') as HockState,
    act(by: string, i: unknown) {
      t.s = game.reduce(t.s, { type: 'intent', by, intent: i as HockIntent }, { now: t.now, rng }) as HockState
      return t
    },
    tick(ms = 0) {
      t.now += ms
      t.s = game.reduce(t.s, { type: 'tick' }, { now: t.now, rng }) as HockState
      return t
    },
    view: (id: string) => game.viewFor(t.s, id) as HockView,
    r: () => t.s.match!.round,
    /** Puts a card on the table, whatever the deck says. */
    put(kind: Kind, more: Partial<Round> = {}) {
      const m = t.s.match!, seats = kind === 'paar' ? 2 : ['kennst', 'schwindel', 'regel'].includes(kind) ? 1 : 0
      t.s = { ...t.s, match: { ...m, round: { ...m.round, kind, card: 0, phase: 'ask', since: t.now, endsAt: t.now + 40_000, answers: {}, sips: {}, who: ids.slice(0, seats), offer: kind === 'regel' ? [3, 4, 5] : [], ...more } } }
      return t
    },
    say: (by: string, answer: Answer) => t.act(by, { type: 'answer', n: t.r().n, answer }),
    next(by = 'b') {
      t.now += LOOK_MS
      return t.act(by, { type: 'next', n: t.r().n, phase: 'show' })
    },
  }
  for (const id of ids.slice(1, n)) t.s = t.act(id, { type: 'join', name: id.toUpperCase() }).s
  return t
}
const playing = (n = 5, seed = 1) => table(n, seed).act('a', { type: 'start' })
const round = (kind: Kind, answers: Record<string, Answer>, more: Partial<Round> = {}): Round =>
  ({ n: 1, kind, card: 0, phase: 'ask', since: 0, endsAt: null, ids: ids.slice(0, 4), who: [], answers, lie: false, goAt: 0, offer: [], sips: {}, ...more })

describe('the cards', () => {
  it('has enough for every kind of table, so that an evening repeats nothing', () => {
    for (const crowd of ['new', 'friends'] as const)
      for (const cheeky of [false, true]) {
        for (const deck of ['wer', 'nia', 'oder', 'kennst', 'zahl', 'schwindel'] as const) expect(fitting(deck, { crowd, cheeky }).length, `${deck} ${crowd}`).toBeGreaterThanOrEqual(16)
        for (const deck of ['paar', 'regel'] as const) expect(fitting(deck, { crowd, cheeky }).length).toBeGreaterThanOrEqual(12)
      }
  })
  it('keeps cards apart that are not for everybody', () => {
    const shy: Taste = { crowd: 'new', cheeky: false }
    expect(allowed(['x', 's'], shy)).toBe(false)
    expect(allowed(['x', 'f'], shy)).toBe(false)
    expect(allowed(['x', 'n'], shy)).toBe(true)
    expect(allowed(['x', 'n'], { ...shy, crowd: 'friends' })).toBe(false)
    expect(allowed(['x', 'fs'], { ...shy, crowd: 'friends' })).toBe(false)
    expect(allowed(['x', 'fs'], { crowd: 'friends', cheeky: true })).toBe(true)
  })
  it('has no card twice, and the right number of answers on each', () => {
    for (const [deck, list] of Object.entries(CARDS)) {
      expect(new Set(list.map(([t]) => t)).size, deck).toBe(list.length)
      for (const [text, , options] of list) {
        expect(options?.length, text).toBe({ oder: 2, kennst: 4 }[deck as 'oder'])
        if (deck === 'kennst') expect(text).toContain('{X}')
        expect(text.length, text).toBeLessThan(95)
      }
    }
  })
})

describe('who gets strokes', () => {
  it('wer: whoever gets most fingers, all of them in a tie', () => {
    expect(sipsFor(round('wer', { a: 'b', b: 'b', c: 'a', d: null }))).toEqual({ b: 2 })
    expect(sipsFor(round('wer', { a: 'b', b: 'a' }))).toEqual({ a: 2, b: 2 })
    expect(sipsFor(round('wer', { a: null }))).toEqual({})
  })
  it('nia: who has done it, unless it was only one', () => {
    expect(sipsFor(round('nia', { a: true, b: true, c: false, d: null }))).toEqual({ a: 1, b: 1 })
    expect(sipsFor(round('nia', { a: true, b: false, c: false, d: null }))).toEqual({ b: 1, c: 1 })
    expect(sipsFor(round('nia', { a: false, b: false }))).toEqual({})
    expect(sipsFor(round('nia', { a: true, b: null }))).toEqual({ a: 1 })
  })
  it('oder: the smaller side, or everybody', () => {
    expect(sipsFor(round('oder', { a: 0, b: 0, c: 1 }))).toEqual({ c: 1 })
    expect(sipsFor(round('oder', { a: 0, b: 1, c: null }))).toEqual({ a: 1, b: 1 })
    expect(sipsFor(round('oder', { a: 1, b: 1, c: 1 }))).toEqual({ a: 1, b: 1, c: 1 })
  })
  it('kennst: who is wrong, or the one everybody knows too well', () => {
    expect(sipsFor(round('kennst', { a: 2, b: 2, c: 1, d: null }, { who: ['a'] }))).toEqual({ c: 1 })
    expect(sipsFor(round('kennst', { a: 2, b: 2, c: 2 }, { who: ['a'] }))).toEqual({ a: 2 })
    expect(sipsFor(round('kennst', { a: null, b: 2, c: 1 }, { who: ['a'] }))).toEqual({})
    expect(sipsFor(round('kennst', { a: 1 }, { who: ['a'] }))).toEqual({})
  })
  it('zahl: the worst guess, and nobody if all were right', () => {
    expect(sipsFor(round('zahl', { a: [true, 1], b: [true, 4], c: [false, 2] }))).toEqual({ b: 1 })
    expect(sipsFor(round('zahl', { a: [true, 1], b: [false, 1], c: [false, 1] }))).toEqual({})
  })
  it('zahl: says nothing if too few answered to stay unknown', () => {
    const r = round('zahl', { a: [true, 1], b: [true, 0], c: null })
    expect(countOf(r)).toBeNull()
    expect(sipsFor(r)).toEqual({})
  })
  it('schwindel: who believed a lie or doubted the truth', () => {
    expect(sipsFor(round('schwindel', { b: true, c: false }, { who: ['a'], lie: true }))).toEqual({ b: 1 })
    expect(sipsFor(round('schwindel', { b: true, c: false }, { who: ['a'], lie: false }))).toEqual({ c: 1 })
    expect(sipsFor(round('schwindel', { b: false, c: false }, { who: ['a'], lie: true }))).toEqual({ a: 2 })
  })
  it('schnell: the hasty, and the slowest or those who missed it', () => {
    expect(sipsFor(round('schnell', { a: 300, b: 200, c: 250, d: -1 }))).toEqual({ d: 1, a: 1 })
    expect(sipsFor(round('schnell', { a: 300, b: 200, c: 250 }))).toEqual({ d: 1 })
  })
  it('paar: the two, or everybody else', () => {
    expect(sipsFor(round('paar', { a: true }, { who: ['a', 'b'] }))).toEqual({ c: 1, d: 1 })
    expect(sipsFor(round('paar', { a: false }, { who: ['a', 'b'] }))).toEqual({ a: 1, b: 1 })
    expect(sipsFor(round('paar', {}, { who: ['a', 'b'] }))).toEqual({ a: 1, b: 1 })
  })
})

describe('an evening', () => {
  it('opens a card once everybody has answered, and goes on when anybody taps', () => {
    const t = playing()
    expect(t.r().kind).toBe('oder')
    for (const id of ids.slice(0, 4)) t.say(id, 0)
    expect(t.r().phase).toBe('ask')
    t.say('e', null)
    expect(t.r().phase).toBe('show')
    expect(t.r().sips).toEqual({ a: 1, b: 1, c: 1, d: 1 })
    expect(t.act('c', { type: 'next', n: t.r().n, phase: 'show' }).r().phase).toBe('show')
    t.next('c')
    expect(t.r()).toMatchObject({ n: 2, phase: expect.any(String) })
  })
  it('does not wait for who is offline or slow', () => {
    const t = playing()
    for (const id of ids.slice(0, 4)) t.say(id, 1)
    t.s = game.reduce(t.s, { type: 'connection', playerId: 'e', connected: false }, { now: t.now, rng: () => 0 }) as HockState
    expect(t.r().phase).toBe('show')
    const u = playing().tick(31_000)
    expect(u.r()).toMatchObject({ phase: 'show', sips: {} })
  })
  it('lets people change their mind until the card opens, but not take back a Prost', () => {
    const t = playing().put('wer')
    t.say('a', 'b').say('a', 'c')
    expect(t.r().answers.a).toBe('c')
    t.put('schnell').say('a', -1).say('a', 200)
    expect(t.r().answers.a).toBe(-1)
  })
  it('ignores a late tap that was meant for the last card', () => {
    const t = playing()
    const old = t.s
    expect(t.act('a', { type: 'answer', n: t.r().n - 1, answer: 0 }).s).toBe(old)
    expect(t.act('a', { type: 'next', n: t.r().n, phase: 'show' }).s).toBe(old)
  })
  it('never says who said yes, not even that there is something to know', () => {
    const t = playing().put('zahl')
    t.say('b', [true, 3]).say('c', [false, 0])
    const mid = t.view('a').match!.round
    expect(mid.done).toEqual(['b', 'c'])
    expect(mid.answers).toBeNull()
    expect(mid.count).toBeNull()
    t.say('a', [false, 1]).say('d', [true, 1]).say('e', null)
    const v = t.view('a').match!.round
    expect(v).toMatchObject({ phase: 'show', count: 2, answers: { b: 3, c: 0, a: 1, d: 1, e: null } })
    expect(JSON.stringify(t.view('a'))).not.toContain('[true')
    // ... and it doesn't show in who is alike.
    expect(t.view('a').match!.stats.pairs).toEqual({})
  })
  it('tells only the one who tells the story whether to lie', () => {
    const t = playing().put('schwindel', { lie: true })
    expect(t.view('a').match!.round.lie).toBe(true)
    expect(t.view('b').match!.round.lie).toBeNull()
    expect(t.say('a', true).r().answers).toEqual({})
    for (const id of ids.slice(1)) t.say(id, false)
    expect(t.view('b').match!.round).toMatchObject({ lie: true, sips: { a: 2 } })
    expect(t.view('b').match!.stats.right).toEqual({ b: 1, c: 1, d: 1, e: 1 })
  })
  it('swaps a card for whoever it is about, and for the host, but for nobody else', () => {
    const t = playing().put('kennst', { who: ['b'] })
    const n = t.r().n, card = t.r().card
    expect(t.act('c', { type: 'swap', n }).r().n).toBe(n)
    t.act('b', { type: 'swap', n })
    expect(t.r()).toMatchObject({ n: n + 1, kind: 'kennst', who: ['b'] })
    expect(t.r().card).not.toBe(card)
    expect(t.s.match!.kinds).toHaveLength(1)
  })
  it('makes one house rule at a time and lets people catch each other', () => {
    const t = playing()
    expect(t.act('a', { type: 'caught', who: 'b' }).s.match!.caught).toBeNull()
    t.put('regel').say('b', 4)
    expect(t.r().phase).toBe('ask')
    t.say('a', 5)
    expect(t.s.match!.rule).toEqual({ card: 5, by: 'a' })
    t.act('b', { type: 'caught', who: 'b' })
    expect(t.s.match!.caught).toBeNull()
    t.act('b', { type: 'caught', who: 'c' }).act('d', { type: 'caught', who: 'c' })
    expect(t.s.match!.stats.sips.c).toBe(1)
    t.now += 5000
    expect(t.act('d', { type: 'caught', who: 'c' }).s.match!.stats.sips.c).toBe(2)
  })
  it('takes whoever has had the fewest turns, brings water, and repeats no kind right away', () => {
    for (const seed of [1, 2, 3]) {
      const t = playing(5, seed)
      t.s = { ...t.s, match: { ...t.s.match!, of: 32 } }
      while (!t.s.match!.over) {
        const m = t.s.match!
        if (m.round.phase === 'ask') t.tick(200_000)
        else t.next()
      }
      const m = t.s.match!
      expect(m.kinds).toHaveLength(32)
      expect(m.kinds.filter((k) => k === 'wasser')).toHaveLength(Math.floor(32 / WATER_EVERY))
      expect(m.kinds.every((k, i) => k !== m.kinds[i + 1] && (k !== m.kinds[i + 2] || k === 'wasser'))).toBe(true)
      const turns = ids.map((id) => m.turns[id] ?? 0)
      expect(Math.max(...turns) - Math.min(...turns)).toBeLessThanOrEqual(1)
      expect(new Set(t.s.seen).size).toBe(t.s.seen.length)
    }
  })
  it('keeps two cards for four or more out of a small round', () => {
    const t = playing(3, 4)
    t.s = { ...t.s, match: { ...t.s.match!, of: 32 } }
    while (!t.s.match!.over) if (t.r().phase === 'ask') t.tick(200_000); else t.next()
    expect(t.s.match!.kinds).not.toContain('paar')
  })
  it('knows from the host’s phone what has been', () => {
    const all = fitting('oder', { crowd: 'friends', cheeky: false }), left = all[7]
    const t = table().act('a', { type: 'start', seen: all.filter((i) => i !== left).map((i) => `oder${i}`) })
    expect(t.r().card).toBe(left)
  })
  it('survives the one it is about being thrown out', () => {
    for (const kind of ['kennst', 'schwindel', 'regel', 'paar'] as const) {
      const t = playing().put(kind, { who: kind === 'paar' ? ['b', 'c'] : ['b'], lie: true })
      t.act('a', { type: 'kick', target: 'b' }).tick(200_000)
      expect(t.r().phase, kind).toBe('show')
      expect(() => t.view('c')).not.toThrow()
      expect(t.s.match!.stats.sips.b).toBeUndefined()
    }
  })
})

describe('the last page', () => {
  it('finds the two who are most alike and the two who are least', () => {
    const list = awards({ sips: { a: 4, b: 1, c: 5 }, right: { a: 1 }, fooled: { b: 3 }, fingers: {}, fast: { a: 312, c: 240 }, pairs: { 'a b': [5, 6], 'a c': [1, 6], 'b c': [2, 2] } }, ['a', 'b', 'c'])
    expect(list).toEqual([
      { id: 'alike', who: ['a', 'b'], n: 83 },
      { id: 'apart', who: ['a', 'c'], n: 17 },
      { id: 'liar', who: ['b'], n: 3 },
      { id: 'fast', who: ['c'], n: 240 },
      { id: 'dry', who: ['b'], n: 1 },
    ])
  })
  it('has nothing to say after nothing', () => {
    expect(awards({ sips: {}, right: {}, fooled: {}, fingers: {}, fast: {}, pairs: {} }, ids)).toEqual([])
  })
  it('gives every card back its text', () => {
    for (const deck of Object.keys(CARDS) as Deck[]) expect(cardOf(deck, 0)![0]).toBeTruthy()
  })
})
