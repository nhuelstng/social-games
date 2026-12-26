import { describe, expect, it } from 'vitest'
import { DRAFTS, sideOf, textOf } from './decrees'
import { game, type GeheimratIntent, type GeheimratState, helpers, powers } from './game'

const seeded = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
type Round = NonNullable<GeheimratState['round']>
const L = DRAFTS.filter((d) => sideOf(d) === 'local')
const P = DRAFTS.filter((d) => sideOf(d) === 'prussian')

/** A council of n in its first nomination: p0 is mayor, p1 the Geheimrat, p2 (and p3, p4) Preißn. */
function council(n = 5, patch: Partial<Round> = {}) {
  let now = 1_000_000
  const rng = seeded(3)
  let s: GeheimratState = game.createRoom('ABCD', 'p0', 'P0')
  const act = (a: Parameters<typeof game.reduce>[1]) => (s = game.reduce(s, a, { now, rng }))
  const send = (by: string, i: GeheimratIntent | { type: string; name?: string; target?: string }) => act({ type: 'intent', by, intent: i })
  for (let i = 1; i < n; i++) send(`p${i}`, { type: 'join', name: `P${i}` })
  send('p0', { type: 'start' })
  const roles = Object.fromEntries(s.players.map((p, i) => [p.id, i === 1 ? 'geheimrat' : i >= 2 && i < 2 + helpers(n) ? 'preiss' : 'local'])) as Round['roles']
  s = { ...s, round: { ...s.round!, phase: 'nominate', endsAt: null, turn: 0, mayor: 'p0', roles, ...patch } }
  const wait = (ms: number) => {
    for (let t = 0; t < ms; t += 500) {
      now += 500
      act({ type: 'tick' })
    }
  }
  const all = (yes: boolean) => {
    for (const p of s.players) send(p.id, { type: 'vote', yes })
    send('p0', { type: 'skip' }) // the result has been seen
  }
  const r = {
    send, act, wait, all,
    get s() {
      return s
    },
    get g() {
      return s.round!
    },
    view: (id: string) => game.viewFor(s, id).round!,
    /** The mayor proposes, all say ja, and this draft gets passed. */
    pass(clerk: string, draft: number) {
      const mayor = r.g.mayor
      const rest = r.g.drawer.filter((d) => d !== draft)
      s = { ...s, round: { ...r.g, drawer: [draft, ...rest] } }
      send(mayor, { type: 'nominate', target: clerk })
      all(true)
      send(mayor, { type: 'drop', draft: r.g.hand.find((d) => d !== draft)! })
      send(clerk, { type: 'pass', draft })
      expect(r.g.phase).toBe('decree')
      send('p0', { type: 'skip' })
    },
  }
  return r
}

describe('casting', () => {
  it.each([[5, 1], [6, 1], [7, 2], [8, 2], [9, 3], [10, 3]])('%i players: the Geheimrat and %i helpers', (n, k) => {
    let s: GeheimratState = game.createRoom('ABCD', 'p0', 'P0')
    const env = { now: 1, rng: seeded(n) }
    for (let i = 1; i < n; i++) s = game.reduce(s, { type: 'intent', by: `p${i}`, intent: { type: 'join', name: 'x' } as never }, env)
    s = game.reduce(s, { type: 'intent', by: 'p0', intent: { type: 'start' } }, env)
    const roles = Object.values(s.round!.roles)
    expect(roles.filter((r) => r === 'geheimrat')).toHaveLength(1)
    expect(roles.filter((r) => r === 'preiss')).toHaveLength(k)
    expect(roles).toHaveLength(n)
  })
  it('has 6 white-blue and 11 Prussian drafts, each with a text of its own', () => {
    expect([L.length, P.length]).toEqual([6, 11])
    expect(new Set(DRAFTS.map(textOf)).size).toBe(17)
  })
})

describe('secrets', () => {
  it('Preißn know each other; the Geheimrat knows his helper only at a small table', () => {
    const small = council(6)
    expect(Object.keys(small.view('p1').known).sort()).toEqual(['p1', 'p2'])
    const big = council(8)
    expect(Object.keys(big.view('p1').known)).toEqual(['p1'])
    expect(big.view('p2').known).toEqual({ p1: 'geheimrat', p2: 'preiss', p3: 'preiss' })
  })
  it('a local learns nobody’s role, and no view carries roles, drafts or votes that are not theirs', () => {
    const r = council(7)
    expect(r.view('p0').known).toEqual({ p0: 'local' })
    r.send('p0', { type: 'nominate', target: 'p4' })
    r.send('p1', { type: 'vote', yes: true })
    r.send('p2', { type: 'vote', yes: false })
    const v = r.view('p5')
    expect(v.voted.sort()).toEqual(['p1', 'p2'])
    expect(v).not.toHaveProperty('votes')
    expect(r.view('p1').myVote).toBe(true)
    r.all(true)
    expect(r.g.phase).toBe('mayor')
    const hand = r.g.hand
    for (const p of r.s.players) {
      const w = r.view(p.id)
      expect(w.hand).toEqual(p.id === 'p0' ? hand : [])
      for (const k of ['roles', 'drawer', 'waste', 'read']) expect(w).not.toHaveProperty(k)
      const text = JSON.stringify(w)
      if (p.id !== 'p1' && p.id !== 'p2' && p.id !== 'p3') expect(text).not.toMatch(/"(geheimrat|preiss)"/)
    }
    r.send('p0', { type: 'drop', draft: hand[0] })
    expect(r.view('p0').hand).toEqual([])
    expect(r.view('p4').hand).toEqual(hand.slice(1))
    r.send('p4', { type: 'pass', draft: hand[1] })
  })
  it('someone who watches knows nothing', () => {
    const r = council(5)
    r.send('late', { type: 'join', name: 'Late' })
    expect(r.view('late')).toMatchObject({ role: null, known: {}, papers: {}, hand: [] })
    r.send('late', { type: 'vote', yes: true })
    expect(r.g.votes).toEqual({})
  })
})

describe('elections', () => {
  it('more than half elects, half does not', () => {
    const r = council(6)
    r.send('p1', { type: 'nominate', target: 'p2' })
    expect(r.g.phase, 'only the mayor proposes').toBe('nominate')
    r.send('p0', { type: 'nominate', target: 'p0' })
    expect(r.g.phase, 'not themselves').toBe('nominate')
    r.send('p0', { type: 'nominate', target: 'p4' })
    for (const [i, p] of r.s.players.entries()) r.send(p.id, { type: 'vote', yes: i < 3 })
    expect(r.g.terms[0]).toMatchObject({ elected: false, yes: ['p0', 'p1', 'p2'], no: ['p3', 'p4', 'p5'] })
    r.wait(8000)
    expect(r.g).toMatchObject({ phase: 'nominate', mayor: 'p1', fails: 1 })
  })
  it('after three failures the Stammtisch passes the top draft, without a power, and everybody is electable again', () => {
    const r = council(9, { last: { mayor: 'p5', clerk: 'p6' } })
    r.s.round!.drawer = [P[0], ...DRAFTS.filter((d) => d !== P[0])]
    for (let i = 0; i < 3; i++) {
      expect(r.view(r.g.mayor).choice).not.toContain('p6')
      r.send(r.g.mayor, { type: 'nominate', target: 'p8' })
      r.all(false)
    }
    expect(r.g).toMatchObject({ phase: 'decree', prussian: [P[0]], fails: 0 })
    r.wait(9000)
    expect(r.g).toMatchObject({ phase: 'nominate', power: null, last: null })
    expect(r.view(r.g.mayor).choice).toContain('p6')
  })
  it('the last clerk can’t be proposed again, the last mayor only at a table of five', () => {
    const big = council(6)
    big.pass('p4', L[0])
    expect(big.view('p1').choice.sort()).toEqual(['p2', 'p3', 'p5'])
    const small = council(5)
    small.pass('p4', L[0])
    expect(small.view('p1').choice.sort()).toEqual(['p0', 'p2', 'p3'])
  })
  it('does not wait for someone offline, but gives them a moment', () => {
    const r = council(5)
    r.send('p0', { type: 'nominate', target: 'p4' })
    r.act({ type: 'connection', playerId: 'p3', connected: false })
    for (const p of ['p0', 'p1', 'p2', 'p4']) r.send(p, { type: 'vote', yes: true })
    expect(r.g.phase).toBe('vote')
    r.wait(16_000)
    expect(r.g.phase).toBe('counted')
    expect(r.g.terms[0].yes).toHaveLength(4)
  })
  it('chance moves for a mayor who is gone', () => {
    const r = council(5)
    r.act({ type: 'connection', playerId: 'p0', connected: false })
    r.wait(16_000)
    expect(r.g.phase).toBe('vote')
  })
})

describe('powers', () => {
  it('come with the right decree for the size of the table', () => {
    expect(powers(5)).toEqual([null, null, 'drawer', 'ticket', 'ticket', null])
    expect(powers(7)).toEqual([null, 'papers', 'chain', 'ticket', 'ticket', null])
    expect(powers(10)).toEqual(['papers', 'papers', 'chain', 'ticket', 'ticket', null])
  })
  it('drawer: the mayor alone sees the next three, and they stay the next three', () => {
    const r = council(5, { prussian: P.slice(0, 2), drawer: DRAFTS.filter((d) => ![P[0], P[1]].includes(d)) })
    r.pass('p3', P[5])
    expect(r.g).toMatchObject({ phase: 'power', power: 'drawer' })
    const seen = r.view('p0').hand
    expect(seen).toHaveLength(3)
    expect(r.view('p3').hand).toEqual([])
    r.send('p0', { type: 'on' })
    r.send('p1', { type: 'nominate', target: 'p4' })
    r.all(true)
    expect(r.view('p1').hand).toEqual(seen)
  })
  it('papers: tell the mayor the side, not that it is the Geheimrat, and nobody else anything', () => {
    const r = council(7, { prussian: [P[0]] })
    r.pass('p5', P[5])
    r.send('p5', { type: 'target', target: 'p1' })
    expect(r.g.phase).toBe('power')
    r.send('p0', { type: 'target', target: 'p1' })
    expect(r.view('p0').papers).toEqual({ p1: 'prussian' })
    expect(r.view('p0').known).toEqual({ p0: 'local' })
    expect(r.view('p5').papers).toEqual({})
    expect(r.view('p5').terms.at(-1)!.power).toEqual({ kind: 'papers', target: 'p1' })
    r.wait(20_000)
    expect(r.g.phase, 'the mayor reads in peace').toBe('powered')
    r.send('p0', { type: 'on' })
    expect(r.g).toMatchObject({ phase: 'nominate', mayor: 'p1' })
  })
  it('chain: hands the office over once, then it goes on where it was', () => {
    const r = council(7, { prussian: P.slice(0, 2), drawer: DRAFTS.filter((d) => ![P[0], P[1]].includes(d)) })
    r.pass('p5', P[5])
    r.send('p0', { type: 'target', target: 'p4' })
    r.wait(8000)
    expect(r.g.mayor).toBe('p4')
    r.pass('p6', L[0])
    expect(r.g.mayor).toBe('p1')
  })
  it('ticket: someone leaves; if it was the Geheimrat, the locals win', () => {
    const start = () => {
      const r = council(7, { prussian: P.slice(0, 3), drawer: DRAFTS.filter((d) => !P.slice(0, 3).includes(d)) })
      r.pass('p5', P[5])
      return r
    }
    const a = start()
    a.send('p0', { type: 'target', target: 'p1' })
    a.wait(8000)
    expect(a.g).toMatchObject({ phase: 'over', winner: 'local', ending: 'train' })
    expect(a.s.wins).toEqual({ p0: 1, p4: 1, p5: 1, p6: 1 })
    expect(Object.keys(a.view('p0').known)).toHaveLength(7)
    const b = start()
    b.send('p0', { type: 'target', target: 'p2' })
    b.wait(8000)
    expect(b.g).toMatchObject({ phase: 'nominate', out: ['p2'], mayor: 'p1' })
    expect(b.view('p0').known, 'nobody learns what they were').toEqual({ p0: 'local' })
    b.send('p1', { type: 'nominate', target: 'p2' })
    expect(b.g.phase).toBe('nominate')
    // the office skips them
    b.send('p1', { type: 'nominate', target: 'p4' })
    b.all(false)
    expect(b.g.mayor).toBe('p3')
  })
})

describe('the stove', () => {
  const start = () => {
    const five = P.slice(0, 5)
    const r = council(5, { prussian: five, drawer: DRAFTS.filter((d) => !five.includes(d)) })
    r.send('p0', { type: 'nominate', target: 'p3' })
    r.all(true)
    r.send('p0', { type: 'drop', draft: r.g.hand[0] })
    return r
  }
  it('burns both drafts if the mayor agrees, which counts as a failure', () => {
    const r = start()
    r.send('p3', { type: 'stove' })
    expect(r.g.phase).toBe('veto')
    r.send('p3', { type: 'answer', yes: true })
    expect(r.g.phase).toBe('veto')
    r.send('p0', { type: 'answer', yes: true })
    expect(r.g).toMatchObject({ phase: 'nominate', fails: 1, mayor: 'p1' })
    expect(r.g.terms[0]).toMatchObject({ burnt: true, decree: null })
    expect(r.g.drawer.length + r.g.waste.length + 5).toBe(17)
  })
  it('if the mayor refuses, the clerk has to choose and can’t ask again', () => {
    const r = start()
    r.send('p3', { type: 'stove' })
    r.send('p0', { type: 'answer', yes: false })
    r.send('p3', { type: 'stove' })
    expect(r.g.phase).toBe('clerk')
    r.send('p3', { type: 'pass', draft: r.g.hand[0] })
    expect(r.g.phase).toBe('decree')
  })
  it('is cold before the fifth Prussian decree', () => {
    const r = council(5)
    r.send('p0', { type: 'nominate', target: 'p3' })
    r.all(true)
    r.send('p0', { type: 'drop', draft: r.g.hand[0] })
    r.send('p3', { type: 'stove' })
    expect(r.g.phase).toBe('clerk')
  })
})

describe('the end', () => {
  it('five white-blue or six Prussian decrees', () => {
    const a = council(5, { local: L.slice(0, 4) })
    a.pass('p3', L[5])
    expect(a.g).toMatchObject({ phase: 'over', winner: 'local', ending: 'decrees' })
    const b = council(5, { prussian: P.slice(0, 5) })
    b.pass('p3', P[7])
    expect(b.g).toMatchObject({ phase: 'over', winner: 'prussian', ending: 'decrees' })
    expect(b.s.wins).toEqual({ p1: 1, p2: 1 })
  })
  it('the Geheimrat elected clerk: only from the third Prussian decree on; anybody else is cleared', () => {
    const early = council(5, { prussian: P.slice(0, 2) })
    early.send('p0', { type: 'nominate', target: 'p1' })
    early.all(true)
    expect(early.g.phase).toBe('mayor')
    expect(early.g.cleared).toEqual([])
    const late = council(5, { prussian: P.slice(0, 3) })
    late.send('p0', { type: 'nominate', target: 'p1' })
    late.all(true)
    expect(late.g).toMatchObject({ phase: 'over', winner: 'prussian', ending: 'elected' })
    const other = council(5, { prussian: P.slice(0, 3) })
    other.send('p0', { type: 'nominate', target: 'p2' })
    other.all(true)
    expect(other.g.cleared).toEqual(['p2'])
  })
  it('the host removes somebody: the game goes on, unless it was the Geheimrat', () => {
    const r = council(7)
    r.send('p0', { type: 'nominate', target: 'p4' })
    r.all(true)
    r.send('p0', { type: 'kick', target: 'p4' })
    expect(r.g).toMatchObject({ phase: 'nominate', mayor: 'p1', out: ['p4'] })
    expect(r.g.drawer.length + r.g.waste.length).toBe(17)
    r.send('p0', { type: 'kick', target: 'p1' })
    expect(r.g).toMatchObject({ phase: 'over', winner: 'local', ending: 'left' })
  })
})
