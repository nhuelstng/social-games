import { describe, expect, it, vi } from 'vitest'
import { CATS, FELL_FOR_ZENZI, FOOLED, FOOLED_WITH_HELP, game, langOf, type SchmarrnIntent, type SchmarrnState, type SchmarrnView, TRUTH } from './game'
import { MAX_DECK, question, type Question, QUESTIONS, readDeck } from './questions'
import { dish, isTruth, MAX_LIE, same } from './text'

// Whole games need longer than the usual 5 s on a busy machine.
vi.setConfig({ testTimeout: 60_000 })

const rngOf = (seed: number) => () => {
  seed = (seed * 1103515245 + 12345) & 0x7fffffff
  return seed / 0x7fffffff
}

function table(n: number, settings: SchmarrnState['settings'] | object = {}, seed = 7) {
  const rng = rngOf(seed)
  let now = 1000
  let s = game.createRoom('ABCD', 'p0', 'P0') as SchmarrnState
  const act = (a: Parameters<typeof game.reduce>[1]) => (s = game.reduce(s, a, { now, rng }) as SchmarrnState)
  const send = (by: string, i: SchmarrnIntent) => act({ type: 'intent', by, intent: i })
  const join = (id: string) => act({ type: 'intent', by: id, intent: { type: 'join', name: id } as never })
  for (let i = 1; i < n; i++) join(`p${i}`)
  send('p0', { type: 'settings', settings })
  const ids = () => s.players.map((p) => p.id)
  const t = {
    send, join,
    get s() { return s },
    get m() { return s.match! },
    view: (id: string) => game.viewFor(s, id) as SchmarrnView,
    offline: (id: string) => act({ type: 'connection', playerId: id, connected: false }),
    wait: (ms: number) => ((now += ms), act({ type: 'tick' })),
    q: () => question(s.match!.q),
    /** Everybody writes a lie of their own. */
    write: () => ids().forEach((id, i) => send(id, { type: 'lie', text: LIES[i] })),
    /** Index of the option with this text, cook or kind. */
    at: (x: string) => s.match!.options.findIndex((o) => o.text === dish(x) || o.by.includes(x) || o.kind === x),
    pick: (id: string, x: string) => send(id, { type: 'pick', index: t.at(x) }),
    toScore: () => {
      for (let i = 0; i < 60 && s.match!.phase !== 'score'; i++) t.send('p0', { type: 'skip' })
    },
  }
  return t
}
const LIES = ['purple umbrella', 'seventeen monks', 'wooden trombone', 'velvet curtain', 'angry librarian', 'broken satellite', 'frozen lasagne', 'invisible ink', 'marble staircase', 'wandering minstrel']

describe('the questions', () => {
  it('are many, with unique ids and texts', () => {
    expect(QUESTIONS.length).toBeGreaterThanOrEqual(160)
    expect(new Set(QUESTIONS.map((q) => q.id)).size).toBe(QUESTIONS.length)
    expect(new Set(QUESTIONS.map((q) => q.q)).size).toBe(QUESTIONS.length)
    for (const c of CATS) expect(QUESTIONS.filter((q) => q.cat === c).length).toBeGreaterThanOrEqual(40)
  })

  it.each(QUESTIONS.map((q) => [q.id, q] as const))('%s has a short truth and lies that are none', (_, q) => {
    expect(q.a.split(' ').length).toBeLessThanOrEqual(6)
    expect(q.house.length).toBeGreaterThanOrEqual(5)
    for (const x of [q.a, ...q.house]) {
      expect(dish(x).length, x).toBeGreaterThan(0)
      expect([...dish(x)].length, x).toBeLessThanOrEqual(MAX_LIE)
    }
    for (const h of q.house) expect(isTruth(h, [q.a, ...q.ok]), h).toBe(false)
    q.house.forEach((h, i) => q.house.slice(i + 1).forEach((g) => expect(same(h, g), `${h} / ${g}`).toBe(false)))
    if (q.cat !== 'boarisch') expect(q.q.split('___').length, 'one blank').toBe(2)
    expect(q.why.length).toBeGreaterThan(15)
    expect(q.why.length, q.why).toBeLessThanOrEqual(170)
    // the question must not give it away
    if (q.cat !== 'boarisch' && q.id !== 's-miasan') expect(q.q.toLowerCase().split('___').join(' ')).not.toContain(` ${q.a.toLowerCase()} `)
  })
})

describe('texts', () => {
  it('all look the same on the plate', () => {
    for (const x of ['a small ladder', 'A Small Ladder.', ' "small  ladder" ', '„Small ladder…“', 'the small ladder!', '‘small ladder’', 'small ladder 😀'])
      expect(dish(x)).toBe('SMALL LADDER')
    expect(dish("a squirrel's tail")).toBe("SQUIRREL'S TAIL")
    expect(dish('to suck')).toBe('SUCK')
    expect(dish('-ator')).toBe('ATOR')
    expect(dish('Seven weeks')).toBe('7 WEEKS')
    expect(dish('Größe')).toBe('GRÖSSE')
    for (const x of ['', '...', '😀', '" "']) expect(dish(x)).toBe('')
  })

  it('knows the truth when it sees it', () => {
    const yes: [string, string][] = [
      ['Potatoes', 'potato'], ['the potatos', 'potatoes'], ['harmonika', 'a harmonica'], ['tail of a squirrel', "a squirrel's tail"],
      ['3 years', 'three years'], ['fresh yeast', 'yeast'], ['cherrys', 'cherries'], ['goodbey', 'goodbye'], ['Fuer Elise', 'Für Elise'], ['hide and seek', 'hide-and-seek'],
    ]
    for (const [x, t] of yes) expect(isTruth(x, [t]), `${x} = ${t}`).toBe(true)
    const no: [string, string][] = [
      ['house', 'horse'], ['1517', '1516'], ['four years', 'three years'], ['beer', 'bear'], ['a dog', 'a small dog'], ['two old sleepy cats', 'cats'], ['', 'x'],
    ]
    for (const [x, t] of no) expect(isTruth(x, [t]), `${x} ≠ ${t}`).toBe(false)
  })
})

describe('texts in German and Bavarian', () => {
  it('all look the same on the plate', () => {
    for (const x of ['Der kleine Hund.', '„kleine  Hund“', '’ne kleine Hund']) expect(dish(x, 'de')).toBe('KLEINE HUND')
    expect(dish('einem Müller', 'de')).toBe('MÜLLER')
    expect(dish('sieben Wochen', 'de')).toBe('7 WOCHEN')
    expect(dish('zwölf Straßen', 'de')).toBe('12 STRASSEN')
    expect(dish('Derbes', 'de')).toBe('DERBES')
    expect(dish('an der Wand', 'de')).toBe('AN DER WAND')
    for (const x of ['a Hund', 'an Hund', 'am Hund', 'da Hund', 'der Hund', 'd’Hund', "d'Hund", 's’Hund', 'oa Hund']) expect(dish(x, 'bar'), x).toBe('HUND')
    expect(dish('zwoa Zentilita', 'bar')).toBe('2 ZENTILITA')
    expect(dish('Darm', 'bar')).toBe('DARM')
    // and in English nothing of that is an article
    expect(dish('die hard', 'en')).toBe('DIE HARD')
    expect(dish('am Hund', 'en')).toBe('AM HUND')
  })

  it.each<['de' | 'bar', [string, string][], [string, string][]]>([
    ['de',
      [['Muskelkraft', 'die Muskelkraft'], ['ein Pferd', 'Pferde'], ['DIE PFERDE', 'einem Pferd'], ['Kuerbis', 'ein Kürbis'], ['Haeuser', 'Häuser'], ['Tuer', 'die Tür'],
        ['Zaehne', 'Zähne'], ['Strasse', 'Straße'], ['7 Wochen', 'sieben Wochen'], ['fünf', '5'], ['fuenf Uhr', 'fünf Uhr'], ['frische Hefe', 'die Hefe'], ['Steine', 'ein Stein'],
        ['Kartofel', 'Kartoffeln'], ['Auto fahren', 'ein Auto zu fahren'], ['den Hund', 'der Hund'], ['seinen Kopf', 'der Kopf'], ['alter Hund', 'ein alter Hund'], ['Hip Hop', 'Hip-Hop']],
      [['Hase', 'Hose'], ['Hund', 'Hand'], ['kein Fleisch', 'Fleisch und Brot'], ['drei Jahre', 'vier Jahre'], ['ein Hund', 'ein kleiner Hund'], ['Bauer', 'Bär'], ['Mäuse', 'Mus'], ['Tasse', 'Kasse'], ['', 'x']]],
    ['bar',
      [['da Deifi', 'vom Deifi'], ['d’Muskelkraft', 'Muskelkraft'], ["d'Haxn", 'Haxn'], ['Brezn', 'a Breze'], ['am Goaßbock', 'a Goaßbock'], ['siebn Johr', '7 Johr'], ['sieben Wochen', 'siebn Wochen'],
        ['auf’m Buckl', 'am Buckl'], ['an Gaensbratn', 'da Gänsbratn'], ['zwei Köpfe', 'zwoa Köpfe']],
      [['Hosn', 'Hasn'], ['Kini', 'Kine'], ['drei Johr', 'vier Johr'], ['a Goaß', 'a Gans'], ['da Bauer', 'a Bäur']]],
  ])('knows the truth in %s when it sees it', (l, yes, no) => {
    for (const [x, t] of yes) expect(isTruth(x, [t], l), `${x} = ${t}`).toBe(true)
    for (const [x, t] of no) expect(isTruth(x, [t], l), `${x} ≠ ${t}`).toBe(false)
  })
})

describe('questions from the host’s phone', () => {
  const row = (id: string, n: number): Question => ({
    id, cat: question(id).cat, q: `Frage ${n}: ___?`, a: `die Wahrheit ${n}`, ok: [`das Wahre ${n}`], house: ['Käse', 'Holz', 'Regen', 'Musik', 'Zorn'].map((x) => `${x} ${n}`), why: 'Weil es so ist.',
  })
  const some = CATS.flatMap((c) => QUESTIONS.filter((q) => q.cat === c).slice(0, 4)).map((q, i) => row(q.id, i + 20))
  const deck = { lang: 'de' as const, questions: some }

  it('are what is asked, in every round', () => {
    const t = table(3, { rounds: 4, lang: 'de' })
    t.send('p0', { type: 'start', deck })
    for (let n = 1; n <= 4; n++) {
      const q = some.find((x) => x.id === t.m.q)!
      expect(t.view('p1').match).toMatchObject({ q: q.q, lang: 'de' })
      t.send('p1', { type: 'lie', text: q.a.replace('die ', '') })
      expect(t.view('p1').match!.myClose).toBe(1)
      t.toScore()
      expect(t.view('p1').match!.answer!.a).toBe(q.a)
      expect(t.m.options.some((o) => o.text.startsWith('WAHRHEIT'))).toBe(true)
      t.send('p0', { type: 'next' })
    }
    // the next game without any is English again
    t.send('p0', { type: 'start' })
    expect(t.view('p1').match).toMatchObject({ lang: 'en', q: t.q().q })
  })

  it('come again if there are fewer than rounds', () => {
    const t = table(3, { rounds: 12, cats: ['boarisch'] })
    t.send('p0', { type: 'start', seen: some.map((q) => q.id), deck: { lang: 'bar', questions: some.slice(0, 2) } })
    for (let n = 1; n < 12; n++) {
      expect(some.slice(0, 2).map((q) => q.id)).toContain(t.m.q)
      t.toScore()
      t.send('p0', { type: 'next' })
    }
  })

  it('are thrown away if anything about them is odd', () => {
    const [q] = some
    const bad: unknown[] = [
      null, 5, 'de', [], {}, { lang: 'de' }, { lang: 'fr', questions: some }, { lang: 'de', questions: [] }, { lang: 'de', questions: {} },
      { lang: 'de', questions: Array.from({ length: MAX_DECK + 1 }, () => q) },
      ...[null, 7, { ...q, id: 'nope' }, { ...q, q: 5 }, { ...q, q: 'x'.repeat(301) }, { ...q, q: '___ and ___' }, { ...q, a: '...' }, { ...q, a: 'ein Wort '.repeat(6) }, { ...q, ok: 'x' },
        { ...q, ok: [4] }, { ...q, house: q.house.slice(1) }, { ...q, house: [...q.house, '!'] }, { ...q, why: '' }, { ...q, why: undefined }]
        .map((x) => ({ lang: 'de', questions: [x, ...some.slice(1)] })),
      { lang: 'de', questions: [...some, q] }, // twice the same
      { lang: 'de', questions: some.filter((x) => x.cat !== 'sprueche') }, // nothing in one of the categories
    ]
    for (const x of bad) expect(readDeck(x, CATS), JSON.stringify(x)?.slice(0, 200)).toBeNull()
    expect(readDeck(deck, CATS)).toEqual(deck)
    // a category off the wire doesn't count, nor does anything extra
    expect(readDeck({ lang: 'de', questions: some.map((x) => ({ ...x, cat: 'wirklich', extra: 1 })) }, CATS)).toEqual(deck)
    const t = table(3)
    t.send('p0', { type: 'start', deck: bad.at(-1) as never })
    expect(t.view('p1').match).toMatchObject({ phase: 'write', lang: 'en', q: t.q().q })
  })
})

describe('writing', () => {
  it('tells only the one who typed the truth', () => {
    const t = table(4)
    t.send('p0', { type: 'start' })
    const before = ['p0', 'p2', 'p3'].map((id) => JSON.stringify({ ...t.view(id), seq: 0 }))
    t.send('p1', { type: 'lie', text: t.q().a.toUpperCase() })
    expect(t.view('p1').match).toMatchObject({ myClose: 1, myLie: null, done: [] })
    expect(['p0', 'p2', 'p3'].map((id) => JSON.stringify({ ...t.view(id), seq: 0 }))).toEqual(before)
    t.send('p1', { type: 'lie', text: 'purple umbrella' })
    expect(t.view('p1').match!.myLie).toBe('PURPLE UMBRELLA')
    expect(t.view('p0').match!.done).toEqual(['p1'])
  })

  it('starts the vote as soon as everybody is done', () => {
    const t = table(3)
    t.send('p0', { type: 'start' })
    t.send('p0', { type: 'lie', text: LIES[0] })
    t.send('p1', { type: 'lie', text: LIES[1] })
    expect(t.m.phase).toBe('write')
    t.send('p2', { type: 'lie', text: LIES[2] })
    expect(t.m.phase).toBe('pick')
    expect(t.m.options).toHaveLength(5)
    expect(t.m.options.filter((o) => o.kind === 'house')).toHaveLength(1)
    expect(t.m.options.filter((o) => o.kind === 'truth')).toHaveLength(1)
  })

  it('waits a moment for people who dropped out, not forever', () => {
    const t = table(3)
    t.send('p0', { type: 'start' })
    t.offline('p2')
    t.send('p0', { type: 'lie', text: LIES[0] })
    t.send('p1', { type: 'lie', text: LIES[1] })
    expect(t.m.phase).toBe('write')
    expect(t.view('p0').match!.endsAt).toBe(9000)
    t.join('p2') // back in time
    t.wait(10_000)
    expect(t.m.phase).toBe('write')
    t.offline('p2')
    t.wait(8_000)
    expect(t.m.phase).toBe('pick')
  })

  it('goes on when the time is up, with lies from the house', () => {
    const t = table(5)
    t.send('p0', { type: 'start' })
    t.wait(74_000)
    expect(t.m.phase).toBe('write')
    t.wait(1_000)
    expect(t.m.phase).toBe('pick')
    expect(t.m.options.length).toBeGreaterThanOrEqual(5)
    expect(new Set(t.m.options.map((o) => o.text)).size).toBe(t.m.options.length)
    t.wait(35_000)
    expect(t.m.phase).toBe('reveal')
    expect(t.m.queue).toHaveLength(1) // nobody took anything: only the truth
  })

  it('ignores guests who came too late, until the next question', () => {
    const t = table(3)
    t.send('p0', { type: 'start' })
    t.join('late')
    t.send('late', { type: 'lie', text: 'me too' })
    expect(t.m.lies).toEqual({})
    expect(t.view('late').match!.ids).not.toContain('late')
    t.toScore()
    t.send('p0', { type: 'next' })
    expect(t.m.ids).toContain('late')
    expect(t.m.scores.late).toBe(0)
  })
})

describe('points', () => {
  it('for the truth, for everybody fooled, and a plum back to Zenzi', () => {
    const t = table(5)
    t.send('p0', { type: 'start' })
    for (const i of [0, 1, 2]) t.send(`p${i}`, { type: 'lie', text: LIES[i] })
    t.send('p0', { type: 'skip' })
    t.pick('p0', 'truth')
    t.pick('p1', 'p0')
    t.pick('p2', 'p0')
    t.pick('p3', 'house')
    t.pick('p4', 'p2')
    expect(t.m.phase).toBe('reveal')
    t.toScore()
    expect(t.m.gains).toEqual({ p0: TRUTH + 2 * FOOLED, p1: 0, p2: FOOLED, p3: 0, p4: 0 }) // p3 has nothing to lose yet
    expect(t.m.tally.p0).toMatchObject({ truth: 1, fooled: 2, fell: 0 })
    expect(t.m.tally.p3).toMatchObject({ fell: 1, zenzi: 1 })
    expect(t.m.best).toMatchObject({ text: 'PURPLE UMBRELLA', by: ['p0'], fooled: 2 })
    // second round: now p0 has plums to lose
    t.send('p0', { type: 'next' })
    t.send('p0', { type: 'skip' })
    t.pick('p0', 'house')
    t.toScore()
    expect(t.m.gains.p0).toBe(FELL_FOR_ZENZI)
  })

  it('nobody can take their own piece, and one may change one\'s mind', () => {
    const t = table(3)
    t.send('p0', { type: 'start' })
    t.write()
    t.pick('p0', 'p0')
    expect(t.m.picks).toEqual({})
    t.pick('p0', 'p1')
    t.pick('p0', 'truth')
    expect(t.m.picks).toEqual({ p0: t.at('truth') })
    for (const index of [-1, 99, 0.5, '0', null] as never[]) t.send('p1', { type: 'pick', index })
    expect(Object.keys(t.m.picks)).toEqual(['p0'])
  })

  it('merges equal lies, and both cooks get everything', () => {
    const t = table(4)
    t.send('p0', { type: 'start' })
    t.send('p0', { type: 'lie', text: 'a purple umbrella' })
    t.send('p1', { type: 'lie', text: 'Purple Umbrellas!' })
    t.send('p2', { type: 'lie', text: LIES[2] })
    t.send('p3', { type: 'lie', text: LIES[3] })
    expect(t.m.options.filter((o) => /UMBRELLA/.test(o.text))).toMatchObject([{ by: ['p0', 'p1'] }])
    t.pick('p1', 'p0')
    expect(t.m.picks).toEqual({})
    t.pick('p2', 'p0')
    t.toScore()
    expect(t.m.gains).toMatchObject({ p0: FOOLED, p1: FOOLED })
  })

  it('a whispered lie brings half, unless it was cooked over', () => {
    const t = table(4)
    t.send('p0', { type: 'start' })
    t.send('p0', { type: 'tip' })
    t.send('p1', { type: 'tip' })
    const [a, b] = ['p0', 'p1'].map((id) => t.view(id).match!.myTip!)
    expect(a).not.toBe(b)
    expect(t.view('p2').match!.myTip).toBeNull()
    t.send('p0', { type: 'tip' })
    expect(t.view('p0').match!.myTip).toBe(a) // one each
    t.send('p0', { type: 'lie', text: a.toUpperCase() })
    t.send('p1', { type: 'lie', text: LIES[1] })
    t.send('p2', { type: 'lie', text: LIES[2] })
    t.send('p3', { type: 'lie', text: LIES[3] })
    t.pick('p2', 'p0')
    t.pick('p3', 'p1')
    t.toScore()
    expect(t.m.gains).toMatchObject({ p0: FOOLED_WITH_HELP, p1: FOOLED })
    const earned = t.view('p2').match!.answer!.options.flatMap((o) => o.by.map((id, i) => [id, o.earned[i]]))
    expect(Object.fromEntries(earned)).toMatchObject({ p0: FOOLED_WITH_HELP, p1: FOOLED })
  })

  it('doubles the last question and ends on the podium', () => {
    const t = table(3, { rounds: 4 })
    t.send('p0', { type: 'start' })
    for (let n = 1; n <= 4; n++) {
      expect(t.m).toMatchObject({ n, of: 4, phase: 'write' })
      expect(t.view('p1').match!.double).toBe(n === 4)
      t.write()
      t.pick('p1', 'truth')
      t.toScore()
      expect(t.m.gains.p1).toBe(n === 4 ? 2 * TRUTH : TRUTH)
      t.send('p1', { type: 'next' }) // not the host
      expect(t.m.phase).toBe('score')
      t.send('p0', { type: 'next' })
    }
    expect(t.m.phase).toBe('podium')
    expect(t.m.scores).toEqual({ p0: 0, p1: 5 * TRUTH, p2: 0 })
    expect(t.view('p2').match!.podium!.awards).toEqual([{ id: 'nose', ids: ['p1'], n: 4 }])
    t.send('p0', { type: 'start' })
    expect(t.m).toMatchObject({ n: 1, scores: { p0: 0, p1: 0, p2: 0 } })
  })

  it('survives somebody being removed in the middle of the reveal', () => {
    const t = table(5)
    t.send('p0', { type: 'start' })
    t.write()
    for (const id of ['p0', 'p1', 'p2', 'p4']) t.pick(id, 'p3')
    t.pick('p3', 'truth')
    t.send('p0', { type: 'kick', target: 'p3' } as never)
    expect(t.m.options.some((o) => o.by.includes('p3'))).toBe(false)
    t.toScore()
    expect(Object.keys(t.m.gains)).toEqual(['p0', 'p1', 'p2', 'p4'])
    expect(JSON.stringify(t.view('p1').match)).not.toContain('p3')
  })
})

describe('secrets', () => {
  it('no view says which piece is true or who cooked what, before its beat', () => {
    for (let seed = 1; seed < 12; seed++) {
      const t = table(5, {}, seed)
      t.send('p0', { type: 'start' })
      const watch = () => {
        const truth = t.at('truth')
        for (const me of ['p0', 'p1', 'p2', 'p3', 'p4']) {
          const v = t.view(me)
          const json = JSON.stringify(v)
          const m = v.match!
          expect(m.answer).toBeNull()
          expect(json).not.toContain(t.m.q) // the id says it all
          expect(json).not.toContain(t.q().why)
          for (const word of ['truth', 'house', 'graceAt', 'queue', 'lies']) {
            const told = m.shown.some((x) => x.kind === word)
            if (!told) expect(json, word).not.toContain(`"${word}"`)
          }
          if (t.m.phase === 'write') {
            expect(m.options).toEqual([])
            expect(json).not.toContain(dish(t.q().a))
            LIES.slice(0, 5).forEach((l, i) => `p${i}` !== me && expect(json).not.toContain(dish(l)))
          }
          if (t.m.phase === 'pick') expect(m.shown).toEqual([])
          if (m.drumroll) expect(m.shown.map((x) => x.index)).not.toContain(truth)
          const open = m.shown.at(-1)
          if (t.m.phase === 'reveal' && t.m.step % 2 === 0 && open && !m.drumroll) expect(open).toMatchObject({ kind: null, by: [], earned: [] })
        }
      }
      watch()
      for (let i = 0; i < 4; i++) t.send(`p${i}`, { type: 'lie', text: LIES[i] }), watch()
      t.send('p4', { type: 'tip' })
      watch()
      t.send('p4', { type: 'lie', text: LIES[4] })
      watch()
      const others = (i: number) => t.m.options.map((_, k) => k).filter((k) => !t.m.options[k].by.includes(`p${i}`))
      for (let i = 0; i < 5; i++) t.send(`p${i}`, { type: 'pick', index: others(i)[(seed + i) % others(i).length] }), t.m.phase === 'pick' && watch()
      expect(t.m.phase).toBe('reveal')
      let steps = 0
      while (t.m.phase === 'reveal') {
        if (t.m.step < t.m.queue.length * 2 - 1) watch()
        t.wait(10_000)
        expect(++steps).toBeLessThan(20)
      }
      expect(t.view('p2').match!.answer!.a).toBe(t.q().a)
    }
  })

  it('a guest who watches sees no more than the players', () => {
    const t = table(3)
    t.send('p0', { type: 'start' })
    t.join('late')
    t.write()
    expect(t.view('late').match).toMatchObject({ mine: null, myLie: null, answer: null, shown: [] })
  })
})

describe('which question comes', () => {
  it('never the same one twice until all have been asked', () => {
    const t = table(3, { rounds: 12, cats: ['sprueche'] })
    const all = QUESTIONS.filter((q) => q.cat === 'sprueche')
    const seen: string[] = []
    for (let n = 0; n < all.length; n++) {
      t.send('p0', { type: 'start' })
      seen.push(t.m.q)
      t.send('p0', { type: 'lobby' })
    }
    expect(new Set(seen).size).toBe(all.length)
    // the next one is an old one, but not one of the latest
    t.send('p0', { type: 'start' })
    expect(seen.slice(0, Math.ceil(all.length / 2))).toContain(t.m.q)
  })

  it('leaves out what this phone has hosted before, and nonsense in that list', () => {
    const t = table(3, { cats: ['boarisch'] })
    const all = QUESTIONS.filter((q) => q.cat === 'boarisch').map((q) => q.id)
    t.send('p0', { type: 'start', seen: [...all.slice(1), 'nope', null, 5] as string[] })
    expect(t.m.q).toBe(all[0])
    expect(t.s.used).toHaveLength(all.length)
  })

  it('changes the category when several are chosen', () => {
    const t = table(3, { rounds: 12 })
    t.send('p0', { type: 'start' })
    let last = ''
    for (let i = 0; i < 12; i++) {
      expect(t.q().cat).not.toBe(last)
      last = t.q().cat
      t.toScore()
      t.send('p0', { type: 'next' })
    }
  })

  it('takes settings only from the list, and only from the host', () => {
    const t = table(3)
    const was = t.s
    t.send('p1', { type: 'settings', settings: { rounds: 12 } })
    t.send('p0', { type: 'settings', settings: { rounds: 7, write: 1e9, pick: '35', cats: [] } as never })
    expect(t.s).toBe(was)
    t.send('p0', { type: 'settings', settings: { cats: ['sprueche', 'nope', 'boarisch', 'boarisch'] as never } })
    expect(t.s.settings.cats).toEqual(['boarisch', 'sprueche'])
    t.send('p0', { type: 'settings', settings: { lang: 'fr', phone: null } as never })
    expect(langOf(t.s.settings)).toBe('en')
    t.send('p0', { type: 'settings', settings: { phone: 'bar' } })
    expect(langOf(t.s.settings)).toBe('bar')
    t.send('p0', { type: 'settings', settings: { lang: 'de' } })
    t.send('p0', { type: 'settings', settings: { phone: 'en' } })
    expect(langOf(t.s.settings)).toBe('de')
  })
})
