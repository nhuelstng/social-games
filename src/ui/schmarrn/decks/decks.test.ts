import { describe, expect, it } from 'vitest'
import { game, type SchmarrnIntent, type SchmarrnState, type SchmarrnView } from '../../../game/schmarrn/game'
import { CATS, type Question, QUESTIONS, readDeck } from '../../../game/schmarrn/questions'
import { dish, isTruth, type Lang, MAX_LIE, same } from '../../../game/schmarrn/text'
import { deckFor, handful, questionsIn } from './index'

const [de, bar] = await Promise.all((['de', 'bar'] as const).map(async (l) => (await questionsIn(l))!))

describe.each([['de', de], ['bar', bar]] as [Lang, Question[]][])('the questions in %s', (l, all) => {
  it('are the same ones as in English', () => {
    expect(all.map((q) => q.id).sort()).toEqual(QUESTIONS.map((q) => q.id).sort())
    expect(new Set(all.map((q) => q.q)).size).toBe(all.length)
  })

  it.each(all.map((q) => [q.id, q] as const))('%s has a short truth and lies that are none', (_, q) => {
    expect(q.a.split(' ').length).toBeLessThanOrEqual(6)
    expect(q.house).toHaveLength(5)
    for (const x of [q.a, ...q.house]) {
      expect(dish(x, l).length, x).toBeGreaterThan(0)
      expect([...dish(x, l)].length, x).toBeLessThanOrEqual(MAX_LIE)
    }
    for (const t of [q.a, ...q.ok]) expect(isTruth(dish(t, l), [q.a, ...q.ok], l), t).toBe(true)
    for (const h of q.house) expect(isTruth(h, [q.a, ...q.ok], l), h).toBe(false)
    q.house.forEach((h, i) => q.house.slice(i + 1).forEach((g) => expect(same(h, g, l), `${h} / ${g}`).toBe(false)))
    expect(q.q.split('___').length).toBe(q.cat === 'boarisch' && !q.q.includes('___') ? 1 : 2)
    expect(q.q.length, q.q).toBeLessThanOrEqual(190)
    expect(q.why.length, q.why).toBeLessThanOrEqual(170)
    expect(q.why.length).toBeGreaterThan(15)
    // the question must not give it away
    expect(isTruth(q.q, [q.a], l)).toBe(false)
    expect(` ${dish(q.q.replace(/[„“,.:?!]/g, ' '), l)} `).not.toContain(` ${dish(q.a, l)} `)
    // straight quotes and dashes don't belong in there
    expect(q.q + q.a + q.house.join() + q.why).not.toMatch(/['"–—]/)
    expect(readDeck({ lang: l, questions: [q] }, [q.cat]), 'the host takes it').not.toBeNull()
  })
})

describe('a handful', () => {
  it('is enough for the game, new ones first, then the oldest', () => {
    const own = de.filter((q) => q.cat === 'sprueche').map((q) => q.id)
    const some = handful(de, ['sprueche'], 12, own.slice(4))
    expect(some).toHaveLength(12)
    expect(some.slice(0, 4).map((q) => q.id).sort()).toEqual(own.slice(0, 4).sort())
    expect(some.slice(4).map((q) => q.id)).toEqual(own.slice(4, 12))
    expect(handful(de, CATS, 6, []).map((q) => q.cat)).toEqual(CATS.flatMap((c) => Array(6).fill(c)))
  })
  it('is not sent for English', async () => {
    const s = (game.createRoom('ABCD', 'p0', 'P0') as SchmarrnState).settings
    expect(await deckFor(s, [])).toBeUndefined()
    expect((await deckFor({ ...s, phone: 'bar' }, []))!.lang).toBe('bar')
    expect((await deckFor({ ...s, phone: 'bar', lang: 'de' }, []))!.lang).toBe('de')
    expect(await deckFor({ ...s, phone: 'bar', lang: 'en' }, [])).toBeUndefined()
  })
  it('stays small', async () => {
    const s = (game.createRoom('ABCD', 'p0', 'P0') as SchmarrnState).settings
    const deck = await deckFor({ ...s, phone: 'bar', rounds: 12 }, [])
    expect(JSON.stringify(deck).length).toBeLessThan(40_000)
  })
})

describe.each(['de', 'bar'] as const)('a whole game in %s', (lang) => {
  it('asks only from the deck, and the truth never reaches a phone too early', async () => {
    let n = 5
    const rng = () => (n = (n * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff
    let s = game.createRoom('ABCD', 'p0', 'P0') as SchmarrnState
    const send = (by: string, intent: SchmarrnIntent) => (s = game.reduce(s, { type: 'intent', by, intent }, { now: 1000, rng }) as SchmarrnState)
    const view = (id: string) => (game.viewFor(s, id) as SchmarrnView).match!
    for (const id of ['p1', 'p2']) send(id, { type: 'join', name: id } as never)
    send('p0', { type: 'settings', settings: { lang, rounds: 12 } })
    const deck = (await deckFor(s.settings, []))!
    send('p1', { type: 'start', deck })
    expect(s.match).toBeNull()
    send('p0', { type: 'start', deck })
    for (let round = 1; round <= 12; round++) {
      const q = deck.questions.find((x) => x.id === s.match!.q)!
      expect(q, s.match!.q).toBeTruthy()
      for (const id of ['p0', 'p1', 'p2']) {
        expect(view(id)).toMatchObject({ lang, q: q.q, options: [] })
        const json = JSON.stringify(game.viewFor(s, id))
        for (const secret of [q.why, ...(dish(q.a, lang).length > 4 ? [dish(q.a, lang)] : []), `"${dish(q.a, lang)}"`, `"${q.a}"`, ...q.house.map((h) => `"${h}"`), 'deck']) expect(json).not.toContain(secret)
      }
      send('p1', { type: 'lie', text: q.a.toLowerCase() })
      expect(view('p1')).toMatchObject({ myClose: 1, myLie: null })
      send('p2', { type: 'tip' })
      expect(q.house).toContain(view('p2').myTip)
      while (s.match!.phase !== 'score') {
        const last = s.match!.step === s.match!.queue.length * 2 - 1 && s.match!.phase === 'reveal'
        if (!last) for (const id of ['p0', 'p1', 'p2']) expect(JSON.stringify(view(id))).not.toContain('"truth"')
        send('p0', { type: 'skip' })
      }
      expect(view('p1').answer).toMatchObject({ id: q.id, a: q.a, why: q.why })
      expect(view('p1').options).toContain(dish(q.a, lang))
      send('p0', { type: 'next' })
    }
    expect(s.match!.phase).toBe('podium')
    expect(new Set(s.used).size).toBe(12)
  })
})
