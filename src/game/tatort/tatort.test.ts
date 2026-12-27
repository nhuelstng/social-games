import { describe, expect, it, vi } from 'vitest'
import { AWAY_MS, AWAY_WITH_IT, game, GRACE_MS, type Intent, MATS, type State, type View } from './game'
import { has, PEOPLE, type Person, STORIES } from './data'
import { CATS, type Clue, deduce, type Row } from './logic'
import { about, type Case, HANDS, type Level, makeCase, suspects } from './make'

vi.setConfig({ testTimeout: 60_000 })

const seeded = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const COUNTS = [3, 4, 5, 6, 7, 8]
const BOTH: Level[] = ['cosy', 'tricky']
const cases = (n: number, level: Level, many: number) => Array.from({ length: many }, (_, i) => makeCase(n, level, seeded(i * 101 + n)))

// ---------- a second opinion, written differently on purpose: it tries everything ----------

/** Does a clue agree with this person's evening, if `culprit` did it? */
function agrees(c: Clue, r: Row, culprit: number, cast: Person[]): boolean {
  const did = r.s === culprit
  switch (c.k) {
    case 'link':
      return c.no ? !(r[c.a] === c.x && r[c.b] === c.y) : (r[c.a] === c.x) === (r[c.b] === c.y)
    case 'trait':
      return r[c.a] !== c.x || has(cast[r.s], c.trait) === !c.no
    case 'pair':
      return r[c.a] !== c.x || c.s.includes(r.s)
    case 'not':
      return !did || r[c.a] !== c.x
    case 'few':
      return !did || c.xs.includes(r[c.a])
    case 'who':
      return !did || has(cast[r.s], c.trait) === !c.no
  }
}

/** Every answer (who, where, with what, why) for which the whole evening can be filled in. Stops after `max`. */
function answers(cast: Person[], clues: Clue[], said: (number | null)[], max = 2): string[] {
  const m = cast.length
  const found: string[] = []
  const options = (s: number, did: boolean) => {
    const ok: Row[] = []
    for (let p = 0; p < m; p++) {
      if (!did && (said[s] ?? p) !== p) continue
      for (let t = 0; t < m; t++) for (let q = 0; q < m; q++) if (clues.every((c) => agrees(c, { s, p, t, q }, did ? s : -1, cast))) ok.push({ s, p, t, q })
    }
    return ok
  }
  const innocent = cast.map((_, s) => options(s, false))
  for (let culprit = 0; culprit < m && found.length < max; culprit++) {
    const others = innocent.filter((_, s) => s !== culprit).sort((a, b) => a.length - b.length)
    // Dead ends, so that each is only tried once.
    const dead = new Set<number>()
    const fill = (i: number, used: number): boolean => {
      if (i === others.length) return true
      if (dead.has(used)) return false
      for (const r of others[i]) {
        const bit = (1 << r.p) | (1 << (r.t + 8)) | (1 << (r.q + 16))
        if (!(used & bit) && fill(i + 1, used | bit)) return true
      }
      dead.add(used)
      return false
    }
    for (const r of options(culprit, true)) {
      if (fill(0, (1 << r.p) | (1 << (r.t + 8)) | (1 << (r.q + 16)))) found.push([r.s, r.p, r.t, r.q].join())
      if (found.length >= max) break
    }
  }
  return found
}

const answer = (k: Case) => CATS.map((c) => k.rows[k.culprit][c]).join()
const good = (k: Case, n: number) => k.rows.slice(0, n).filter((r) => r.s !== k.culprit)
const cluesOf = (k: Case, seats: number[]) => k.cards.filter((c) => seats.includes(c.by)).map((c) => c.c)
const saidBy = (k: Case, seats: number[]) => k.rows.map((r) => (seats.includes(r.s) ? r.p : null))

describe('cases', () => {
  it.each(COUNTS.flatMap((n) => BOTH.map((l) => [n, l] as const)))('%i players, %s: true, complete, and exactly one answer without the culprit', (n, level) => {
    for (const k of cases(n, level, 40)) {
      const m = suspects(n)
      expect([k.cast, k.places, k.things, k.quarrels].map((x) => new Set<unknown>(x).size)).toEqual([m, m, m, m])
      for (const c of k.cards) for (const r of k.rows) expect(agrees(c.c, r, k.culprit, k.cast)).toBe(true)
      for (let s = 0; s < n; s++) expect(k.cards.filter((c) => c.by === s)).toHaveLength(HANDS[n].reduce((a, b) => a + b))
      const them = good(k, n).map((r) => r.s)
      // Missing: nothing the culprit has or says is used.
      expect(answers(k.cast, cluesOf(k, them), saidBy(k, them))).toEqual([answer(k)])
      // And it doesn't take guessing.
      const found = deduce(k.cast, { clues: cluesOf(k, them), said: saidBy(k, them) })
      expect(found.solved).toBe(true)
      expect(found.open[0].s).toBe(k.culprit)
      // The core shown at the end really is enough, and none of it is spare.
      const core = k.core.map((i) => k.cards[i].c)
      expect(answers(k.cast, core, saidBy(k, them))).toEqual([answer(k)])
      for (const c of core) expect(deduce(k.cast, { clues: core.filter((x) => x !== c), said: saidBy(k, them) }).solved).toBe(false)
    }
  })

  it('is still solved whatever the culprit claims about where they were', () => {
    for (const n of COUNTS)
      for (const k of cases(n, 'tricky', 12)) {
        if (k.culprit >= n) continue
        const them = good(k, n).map((r) => r.s)
        for (let lie = 0; lie < k.cast.length; lie++) {
          const said = saidBy(k, them)
          said[k.culprit] = lie
          expect(answers(k.cast, cluesOf(k, them), said)).toEqual([answer(k)])
          expect(deduce(k.cast, { clues: cluesOf(k, them), said }).solved).toBe(true)
        }
      }
  })

  it('nobody can know it alone, and round one is not enough for all together', () => {
    for (const n of COUNTS)
      for (const level of BOTH)
        for (const k of cases(n, level, 25)) {
          for (const r of good(k, n)) {
            const mine = k.cards.filter((c) => c.by === r.s)
            // `r` knows their own evening for sure, and that it wasn't them.
            const know: Clue[] = [...cluesOf(k, [r.s]), ...(['p', 't', 'q'] as const).flatMap((b): Clue[] => [{ k: 'link', a: 's', x: r.s, b, y: r[b], no: false, v: 0 }, { k: 'not', a: b, x: r[b], v: 0 }])]
            expect(answers(k.cast, know, []).length).toBeGreaterThan(1)
            for (const c of mine) expect(about(c.c, r)).toBe(false)
          }
          expect(answers(k.cast, k.cards.filter((c) => c.act === 1 && c.by >= 0).map((c) => c.c), []).length).toBeGreaterThan(1)
        }
  })

  it('needs clues from several people, and is not too quick to make on a phone', () => {
    const t = performance.now()
    let made = 0
    for (const n of COUNTS)
      for (const level of BOTH) {
        const ks = cases(n, level, 30)
        made += ks.length
        const needed = ks.reduce((a, k) => a + k.core.length, 0) / ks.length
        const all = HANDS[n].reduce((a, b) => a + b) * (n - 1)
        // cosy: about half of what the innocent hold, tricky: about two thirds
        expect(needed / all).toBeGreaterThan(level === 'cosy' ? 0.35 : 0.5)
        expect(needed / all).toBeLessThan(level === 'cosy' ? 0.65 : 0.85)
        for (const k of ks) expect(new Set(k.core.map((i) => k.cards[i].by)).size).toBeGreaterThan(1)
      }
    expect((performance.now() - t) / made).toBeLessThan(400)
  })

  it('sometimes it was somebody who is not here, if there is anybody missing', () => {
    const away = (n: number) => cases(n, 'cosy', 200).filter((k) => k.culprit >= n).length / 200
    expect(away(3)).toBeGreaterThan(0.12)
    expect(away(3)).toBeLessThan(0.38)
    expect(away(6)).toBe(0)
  })

  it('has a village in which every sign comes in every mix', () => {
    const mixes = Object.values(PEOPLE).map((t) => t.join())
    for (const x of mixes) expect(mixes.filter((y) => y === x)).toHaveLength(2)
  })

  it('tells every story before one comes again', () => {
    const told: string[] = []
    for (let i = 0; i < 20; i++) told.push(makeCase(4, 'cosy', seeded(i), told).story)
    expect(new Set(told.slice(0, 8)).size).toBe(STORIES.length)
    expect(told[8]).toBe(told[0])
  })
})

// ---------- the game around it ----------

function table(n: number, seed = 1) {
  const rng = seeded(seed)
  let now = 1_000_000
  let s: State = game.createRoom('ABCD', 'p0', 'P0')
  const act = (a: Parameters<typeof game.reduce>[1]) => (s = JSON.parse(JSON.stringify(game.reduce(s, a, { now, rng }))))
  const send = (by: string, intent: Intent | { type: 'leave' } | { type: 'join'; name: string } | { type: 'kick'; target: string }) => act({ type: 'intent', by, intent })
  for (let i = 1; i < n; i++) send(`p${i}`, { type: 'join', name: `P${i}` })
  const t = {
    send, act,
    get s() {
      return s
    },
    get m() {
      return s.match!
    },
    v: (id: string): View => game.viewFor(s, id),
    mv: (id: string) => game.viewFor(s, id).match!,
    wait: (ms: number) => {
      now += ms
      act({ type: 'tick' })
    },
    skip: () => send('p0', { type: 'skip', phase: s.match!.phase, act: s.match!.act, step: s.match!.step }),
    to: (phase: string, a?: number) => {
      for (let i = 0; i < 40 && !(s.match!.phase === phase && (a === undefined || s.match!.act === a)); i++) t.skip()
    },
    seat: (i: number) => `p${i}`,
  }
  send('p0', { type: 'start' })
  return t
}
/** A table where the culprit sits at the table and is not the host. */
function guilty(n: number) {
  for (let seed = 1; ; seed++) {
    const t = table(n, seed)
    if (t.m.culprit < n && t.m.culprit > 0) return { t, c: t.m.culprit, id: `p${t.m.culprit}`, other: t.m.culprit === 1 ? 'p2' : 'p1' }
  }
}

describe('a game', () => {
  it('goes through all rounds when everybody is done, and over', () => {
    const t = table(4)
    const all = ['p0', 'p1', 'p2', 'p3']
    const ready = () => all.forEach((id) => t.send(id, { type: 'ready', on: true }))
    expect(t.m.phase).toBe('case')
    ready()
    expect([t.m.phase, t.m.act]).toEqual(['talk', 1])
    ready()
    expect(t.m.phase).toBe('search')
    all.forEach((id, i) => t.send(id, { type: 'look', place: i }))
    expect([t.m.phase, t.m.act]).toEqual(['talk', 2])
    ready()
    expect(t.m.phase).toBe('alibi')
    all.forEach((id) => t.send(id, { type: 'say', place: 0 }))
    expect([t.m.phase, t.m.act]).toEqual(['talk', 3])
    ready()
    expect(t.m.phase).toBe('accuse')
    all.forEach((id) => t.send(id, { type: 'accuse', row: [0, 0, 0, 0] }))
    expect(t.m.phase).toBe('reveal')
    for (let i = 0; i < 5; i++) t.skip()
    expect(t.mv('p1').end).not.toBeNull()
    expect(t.mv('p1').cleared).toHaveLength(4)
    t.skip()
    expect(t.m.phase).toBe('over')
    t.send('p0', { type: 'start' })
    expect(t.m.n).toBe(2)
  })

  it('goes on when the time is up, and the host can give more', () => {
    const t = table(3)
    t.skip()
    t.send('p1', { type: 'more' })
    t.wait(5 * 60_000)
    t.send('p0', { type: 'more' })
    t.wait(2 * 60_000)
    expect(t.m.phase).toBe('talk')
    t.wait(60_000)
    expect(t.m.phase).toBe('search')
  })

  it('a second tap on skip does not skip a second thing', () => {
    const t = table(3)
    t.send('p0', { type: 'skip', phase: 'case', act: 0, step: 0 })
    t.send('p0', { type: 'skip', phase: 'case', act: 0, step: 0 })
    expect([t.m.phase, t.m.act]).toEqual(['talk', 1])
  })

  it('hands clues out round by round and limits what goes on the table', () => {
    const t = table(4)
    expect(t.mv('p1').hand).toHaveLength(0)
    t.skip()
    const [a, b] = t.mv('p1').hand
    expect(t.mv('p1').hand).toHaveLength(HANDS[4][0])
    t.send('p2', { type: 'lay', id: a.id })
    expect(t.m.table).toHaveLength(0)
    t.send('p1', { type: 'lay', id: a.id })
    t.send('p1', { type: 'lay', id: b.id })
    expect(t.mv('p2').table.map((x) => x.id)).toEqual([a.id])
    t.to('talk', 3)
    for (const c of t.mv('p1').hand) t.send('p1', { type: 'lay', id: c.id })
    expect(t.mv('p2').table).toHaveLength(1 + MATS[3])
  })

  it('one place, one person: what is found belongs to whoever looked', () => {
    const t = table(5)
    t.to('search')
    t.send('p1', { type: 'look', place: 2 })
    t.send('p2', { type: 'look', place: 2 })
    t.send('p1', { type: 'look', place: 3 })
    expect(t.mv('p0').seats.map((x) => x.looked)).toEqual([null, 2, null, null, null])
    const find = t.m.cards.find((c) => c.at === 2)
    expect(find?.by).toBe(1)
    expect(t.mv('p1').hand.map((c) => c.at)).toContain(2)
    expect(t.mv('p2').hand.map((c) => c.at)).not.toContain(2)
  })

  it('makes the innocent tell the truth and lets the culprit lie', () => {
    const { t, c, id } = guilty(5)
    t.to('alibi')
    const lie = (t.m.rows[c].p + 1) % t.m.cast.length
    for (let i = 0; i < 4; i++) t.send(`p${i === c ? 4 : i}`, { type: 'say', place: lie })
    expect(t.mv('p0').seats.every((x) => x.said === null)).toBe(true)
    t.send(id, { type: 'say', place: lie })
    expect(t.m.act).toBe(3)
    t.mv('p0').seats.forEach((x, i) => expect(x.said).toBe(i === c ? lie : t.m.rows[i].p))
  })

  it('nothing gives the culprit away who does not answer', () => {
    const { t, c } = guilty(4)
    t.to('talk', 3)
    const said = t.mv('p0').seats.map((x) => x.said)
    expect(said.every((x) => x !== null)).toBe(true)
    expect(said[c]).not.toBe(t.m.rows[c].p)
  })

  it('coming out with it early costs a point, and is final', () => {
    const { t, id, other } = guilty(4)
    t.skip()
    const truth = t.mv(other).mine!.p
    t.send(other, { type: 'confess', place: (truth + 1) % 5 })
    const seat = t.mv(other).seat
    expect(t.mv(id).seats[seat]).toMatchObject({ said: truth, early: true })
    t.to('over')
    expect(t.mv(id).end!.points[seat]).toBe(0)
    expect(t.mv(id).end!.points.filter((_, i) => i !== seat && i !== t.m.culprit)).toEqual([1, 1])
  })

  it('scores the accusations', () => {
    const { t, c } = guilty(5)
    const it = t.m.rows[c]
    const no = (x: number) => (x + 1) % t.m.cast.length
    t.to('accuse')
    const seats = [0, 1, 2, 3, 4].filter((i) => i !== c)
    t.send(`p${seats[0]}`, { type: 'accuse', row: [it.s, it.p, it.t, it.q] })
    t.send(`p${seats[1]}`, { type: 'accuse', row: [it.s, no(it.p), it.t, no(it.q)] })
    t.send(`p${seats[2]}`, { type: 'accuse', row: [no(it.s), it.p, no(it.t), no(it.q)] })
    t.send(`p${c}`, { type: 'accuse', row: [seats[0], 0, 0, 0] })
    t.to('over')
    const end = t.mv('p0').end!
    // two of three who said something: caught. The culprit gets one for the one who was fooled.
    expect(end.solved).toBe(true)
    expect(seats.map((i) => end.points[i])).toEqual([7, 5, 2, 1])
    expect(end.points[c]).toBe(1)
    expect(t.s.scores[`p${seats[0]}`]).toBe(7)
  })

  it('a culprit whom only half of them name gets away', () => {
    const { t, c } = guilty(3)
    t.to('accuse')
    const seats = [0, 1, 2].filter((i) => i !== c)
    t.send(`p${seats[0]}`, { type: 'accuse', row: [c, 0, 0, 0] })
    t.send(`p${seats[1]}`, { type: 'accuse', row: [seats[0], 0, 0, 0] })
    t.to('over')
    expect(t.mv('p0').end!.solved).toBe(false)
    expect(t.mv('p0').end!.points[c]).toBe(AWAY_WITH_IT)
  })
})

describe('who leaves', () => {
  const kept = (t: ReturnType<typeof table>, n: number, out: number) => {
    // What the others can bring together by the last round: the table, their own mats, and what everybody says.
    const m = t.m
    const ids = new Set([...m.table.map((x) => x.id), ...m.cards.flatMap((c, i) => (c.by >= 0 && c.by !== out && c.by !== m.culprit && c.by < n ? [i] : []))])
    return answers(m.cast, [...ids].map((i) => m.cards[i].c), t.mv('p0').seats.map((x) => x.said))
  }
  it.each(COUNTS)('leaves the clues behind, so that it can still be solved (%i players)', (n) => {
    for (let seed = 1; seed <= 8; seed++)
      for (const [phase, act] of [['case', 0], ['talk', 1], ['search', 1], ['talk', 2], ['alibi', 2], ['talk', 3]] as const) {
        const t = table(n, seed)
        const out = 1 + (seed % (n - 1))
        t.to(phase, act)
        if (seed % 2) t.send('p0', { type: 'kick', target: `p${out}` })
        else {
          t.send(`p${out}`, { type: 'leave' })
          t.wait(AWAY_MS + 1)
        }
        t.to('talk', 3)
        const m = t.m
        expect(m.cards.flatMap((c, i) => (c.by === out ? [i] : [])).every((i) => m.table.some((x) => x.id === i))).toBe(true)
        expect(kept(t, n, out)).toEqual([CATS.map((c) => m.rows[m.culprit][c]).join()])
      }
  })

  it('a short break costs nothing, and who comes back gets the next clues again', () => {
    const t = table(4)
    t.skip()
    t.send('p1', { type: 'leave' })
    t.wait(AWAY_MS - 1000)
    t.send('p1', { type: 'join', name: 'P1' })
    t.wait(AWAY_MS)
    expect(t.mv('p1').hand).toHaveLength(2)
    t.send('p1', { type: 'leave' })
    t.wait(AWAY_MS + 1)
    expect(t.mv('p0').table).toHaveLength(2)
    expect(t.mv('p0').seats[1].left).toBe(true)
    t.send('p1', { type: 'join', name: 'P1' })
    t.to('talk', 2)
    expect(t.mv('p1').hand).toHaveLength(2)
  })

  it('never holds up the others', () => {
    const t = table(3)
    t.send('p2', { type: 'leave' })
    t.send('p0', { type: 'ready', on: true })
    t.send('p1', { type: 'ready', on: true })
    t.wait(GRACE_MS)
    expect(t.m.phase).toBe('talk')
  })

  it('waits a moment for the last one who reloads, so that their accusation counts', () => {
    const t = table(3)
    t.to('accuse')
    t.send('p0', { type: 'accuse', row: [1, 0, 0, 0] })
    t.send('p2', { type: 'accuse', row: [1, 0, 0, 0] })
    t.act({ type: 'connection', playerId: 'p1', connected: false })
    t.wait(GRACE_MS - 1000)
    expect(t.m.phase).toBe('accuse')
    t.act({ type: 'connection', playerId: 'p1', connected: true })
    t.wait(GRACE_MS)
    expect(t.m.phase).toBe('accuse')
    t.send('p1', { type: 'accuse', row: [0, 0, 0, 0] })
    expect(t.m.phase).toBe('reveal')
    expect(t.m.accused.every(Boolean)).toBe(true)
  })
})

describe('secrets', () => {
  const flat = (x: unknown) => JSON.stringify(x)
  it('no view says who did it before the end, except to them', () => {
    const { t, id, other } = guilty(6)
    t.send('late', { type: 'join', name: 'Late' })
    for (let i = 0; i < 30 && !t.mv(other).end; i++) {
      for (const who of [other, 'late', 'p0']) {
        const v = t.mv(who)
        expect(v.guilty).toBe(false)
        for (const word of ['culprit', 'rows', 'lies', 'core', 'cards']) expect(flat(v)).not.toContain(`"${word}"`)
        expect(v.cleared.some((r) => r.s === t.m.culprit)).toBe(false)
        if (v.phase !== 'reveal') expect(v.accused).toBeNull()
      }
      expect(t.mv(id).guilty).toBe(true)
      expect(t.mv(id).mine).toEqual(t.m.rows[t.m.culprit])
      t.skip()
    }
    expect(t.mv('late').end!.row.s).toBe(t.m.culprit)
  })

  it('no view shows mats, finds, alibis or accusations of others', () => {
    const t = table(5)
    t.to('search')
    t.send('p1', { type: 'look', place: 1 })
    t.to('alibi')
    t.send('p1', { type: 'say', place: 1 })
    const v = t.mv('p2')
    const theirs = t.m.cards.flatMap((c, i) => (c.by !== v.seat ? [i] : []))
    expect([...v.hand, ...v.table].some((x) => theirs.includes(x.id))).toBe(false)
    expect(v.seats[1].said).toBeNull()
    expect(v.seats[1].held).toBeGreaterThan(0)
    t.to('accuse')
    t.send('p1', { type: 'accuse', row: [1, 2, 3, 0] })
    expect(t.mv('p2').accused).toBeNull()
    expect(t.mv('p2').ready).toEqual([1])
    expect(t.mv('p1').myAccusation).toEqual([1, 2, 3, 0])
  })
})

it('ignores what does not make sense', () => {
  const t = table(3)
  const before = t.s.seq
  const bad = [
    { type: 'lay', id: 0 }, { type: 'look', place: 1 }, { type: 'say', place: 1 }, { type: 'accuse', row: [0, 0, 0, 0] },
    { type: 'confess', place: 0 }, { type: 'settings', settings: { talk: 9 } }, { type: 'start' }, { type: 'skip' },
  ]
  for (const i of bad) t.send('p1', i as unknown as Intent)
  expect(t.s.seq).toBe(before)
  t.to('accuse')
  const at = t.s.seq
  for (const row of [null, [], [0, 0, 0], [0, 0, 0, 9], [0, 0, 0, -1], [0, 0, 0, 0.5], ['0', 0, 0, 0]]) t.send('p1', { type: 'accuse', row } as unknown as Intent)
  expect(t.s.seq).toBe(at)
})
