import { describe, expect, it, vi } from 'vitest'
import type { PartyIntent } from '../party/party'
import { game, type Intent, MAX, MIN, mixFor, type Role, SECONDS, type Settings, type State, type View } from './game'
import { QUESTIONS } from './questions'
import { sample } from './sample'

// Whole games need longer than the usual 5 s on a busy machine.
vi.setConfig({ testTimeout: 60_000 })

const seeded = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

/** A village with the roles of your choice: a = first player (the host), b = second … */
function village(roles: Role[], settings: Partial<Settings> = {}, seed = 1) {
  const rng = seeded(seed)
  let now = 1_000_000
  let s = game.createRoom('ABCD', 'a', 'A') as State
  const ids = roles.map((_, i) => String.fromCharCode(97 + i))
  const act = (a: Parameters<typeof game.reduce>[1]) => {
    s = JSON.parse(JSON.stringify(game.reduce(s, a, { now, rng }))) as State
  }
  const t = {
    ids,
    get s() {
      return s
    },
    get r() {
      return s.round!
    },
    set(patch: (s: State) => State) {
      s = patch(s)
    },
    do: (by: string, i: Intent) => act({ type: 'intent', by, intent: i as PartyIntent }),
    kick: (id: string) => act({ type: 'intent', by: 'a', intent: { type: 'kick', target: id } as PartyIntent }),
    online: (id: string, connected: boolean) => act({ type: 'connection', playerId: id, connected }),
    join: (id: string) => act({ type: 'intent', by: id, intent: { type: 'join', name: id.toUpperCase() } as PartyIntent }),
    wait: (seconds: number) => {
      for (let i = 0; i < seconds * 2; i++) {
        now += 500
        act({ type: 'tick' })
      }
    },
    view: (id: string) => game.viewFor(s, id) as View,
    skip: () => t.do('a', { type: 'skip' }),
    /** A whole night; whoever isn't mentioned points at a neighbour. Ends in the morning. */
    night(acts: Record<string, string> = {}) {
      expect(s.round!.phase).toBe('night')
      for (const id of s.round!.alive) {
        const other = s.round!.alive.find((x) => x !== id && !(s.round!.roles[x] === 'wolpi') && x !== s.round!.lastBed)!
        t.do(id, { type: 'answer', target: s.round!.alive.find((x) => x !== id)! })
        if (acts[id]) t.do(id, { type: 'act', target: acts[id] })
        else if (s.round!.roles[id] !== 'wolpi' && s.round!.roles[id] !== 'wirt') t.do(id, { type: 'act', target: other })
      }
      t.skip()
      expect(s.round!.phase).toBe('morning')
    },
    /** From the morning to the verdict on `out`. */
    day(out: string | null) {
      while (s.round!.phase === 'morning' || s.round!.phase === 'bang') t.skip()
      expect(s.round!.phase).toBe('day')
      t.skip()
      for (const id of s.round!.alive) t.do(id, { type: 'vote', target: id === out ? null : out })
      expect(s.round!.phase).toBe('verdict')
    },
  }
  for (const id of ids.slice(1)) t.join(id)
  t.do('a', { type: 'settings', settings: { firstNight: 'real', ...settings } })
  t.do('a', { type: 'start' })
  s = { ...s, round: { ...s.round!, roles: Object.fromEntries(ids.map((id, i) => [id, roles[i]])) } }
  return t
}
const V = 'villager'
const begin = (...a: Parameters<typeof village>) => {
  const t = village(...a)
  for (const id of t.ids) t.do(id, { type: 'ready' })
  expect(t.r.phase).toBe('night')
  return t
}

describe('dealing', () => {
  const s: Settings = { wolpis: null, specials: null, firstNight: 'tracks', openVote: true, showRoles: true, daySeconds: 180 }

  it('suits the number of players', () => {
    for (let n = MIN; n <= MAX; n++) {
      const m = mixFor(s, n)
      expect(m.wolpis * 2, `${n} players`).toBeLessThan(n)
      expect(m.wolpis + m.specials.length).toBeLessThan(n)
    }
    expect(mixFor(s, 5)).toEqual({ wolpis: 1, specials: ['kraeuter'] })
    expect(mixFor(s, 8)).toEqual({ wolpis: 2, specials: ['kraeuter', 'wirt', 'jaga', 'tandler'] })
    expect(mixFor(s, 15).wolpis).toBe(3)
  })

  it('does what the host wants, as far as there are seats', () => {
    expect(mixFor({ ...s, wolpis: 4, specials: ['tandler'] }, 5)).toEqual({ wolpis: 2, specials: ['tandler'] })
    expect(mixFor({ ...s, wolpis: 2, specials: ['tandler', 'jaga', 'wirt', 'kraeuter'] }, 5).specials).toEqual(['kraeuter', 'wirt', 'jaga'])
    expect(mixFor({ ...s, specials: [] }, 9)).toEqual({ wolpis: 2, specials: [] })
  })

  it('gives everybody one role, and exactly the ones announced', () => {
    const t = village(Array<Role>(9).fill(V))
    t.do('a', { type: 'lobby' })
    t.do('a', { type: 'start' })
    const roles = Object.values(t.r.roles).sort()
    expect(roles).toEqual(['jaga', 'kraeuter', 'tandler', V, V, V, 'wirt', 'wolpi', 'wolpi'])
    expect(t.view('b').mix).toEqual({ wolpis: 2, specials: ['kraeuter', 'wirt', 'jaga', 'tandler'] })
  })

  it('takes only sensible settings, and only from the host in the lobby', () => {
    const t = village(Array<Role>(5).fill(V))
    const before = t.s.settings
    t.do('a', { type: 'settings', settings: { daySeconds: 300 } })
    expect(t.s.settings).toEqual(before)
    t.do('a', { type: 'lobby' })
    t.do('b', { type: 'settings', settings: { daySeconds: 300 } })
    t.do('a', { type: 'settings', settings: { daySeconds: 7, wolpis: 99, specials: ['wolpi', 'jaga'], openVote: 'x' } as never })
    expect(t.s.settings).toEqual({ ...before, specials: ['jaga'] })
  })
})

describe('the night', () => {
  it('drags off whom most Wolpertingers point at, unless there is a bed at the inn', () => {
    const t = begin(['wolpi', 'wolpi', 'wolpi', 'wirt', V, V, V, V, V])
    t.night({ a: 'e', b: 'f', c: 'f', d: 'e' })
    expect(t.r.gone).toEqual([{ id: 'f', how: 'night', night: 1 }])
    t.day(null)
    t.skip()
    t.night({ a: 'g', b: 'g', c: 'g', d: 'g' })
    expect(t.r.news).toEqual({ k: 'night', dead: null, tracks: null })
    expect(t.r.alive).toContain('g')
  })

  it('settles a tie by chance and takes nobody if none of them points', () => {
    const seen = new Set<string>()
    for (let seed = 1; seed < 20; seed++) {
      const t = begin(['wolpi', 'wolpi', V, V, V, V], {}, seed)
      t.night({ a: 'c', b: 'd' })
      seen.add(t.r.gone[0].id)
    }
    expect([...seen].sort()).toEqual(['c', 'd'])
    const t = begin(['wolpi', V, V, V, V])
    t.night()
    expect(t.r.gone).toEqual([])
  })

  it('has rules: not yourself, not your own kind, not the same guest twice, not the gone', () => {
    const t = begin(['wolpi', 'wolpi', 'wirt', V, V, V, V])
    t.do('a', { type: 'act', target: 'a' })
    t.do('a', { type: 'act', target: 'b' })
    expect(t.view('a').round!.myAct).toBeNull()
    t.night({ a: 'g', b: 'g', c: 'd' })
    t.day(null)
    t.skip()
    t.do('c', { type: 'act', target: 'd' })
    expect(t.view('c').round).toMatchObject({ myAct: null, notAgain: 'd' })
    t.do('d', { type: 'act', target: 'g' })
    expect(t.view('d').round!.myAct).toBeNull()
    t.do('g', { type: 'act', target: 'a' })
    expect(t.r.acts).toEqual({})
    t.night({ c: 'e' })
    t.day(null)
    t.skip()
    t.do('c', { type: 'act', target: 'd' })
    expect(t.view('c').round!.myAct).toBe('d')
  })

  it('leaves only tracks on the first night if you want', () => {
    const t = begin(['wolpi', 'wirt', V, V, V], { firstNight: 'tracks' })
    t.night({ a: 'c', b: 'c' })
    expect(t.r.news).toEqual({ k: 'night', dead: null, tracks: 'c' })
    expect(t.r.alive).toHaveLength(5)
    t.day(null)
    t.skip()
    t.night({ a: 'c' })
    expect(t.r.alive).not.toContain('c')
  })

  it('shows antlers to the Kräuterweib, real or glued on, and tells the one who wore them', () => {
    const t = begin(['wolpi', 'kraeuter', 'tandler', V, V, V, V, V])
    t.night({ b: 'd', c: 'd' })
    expect(t.view('b').round!.notes).toEqual([{ k: 'saw', night: 1, who: 'd', antlers: true }])
    expect(t.view('c').round!.notes).toEqual([{ k: 'glue', night: 1, who: 'd' }])
    expect(t.view('d').round!.notes).toContainEqual({ k: 'glued', night: 1 })
    t.day(null)
    t.skip()
    t.night({ b: 'e', c: 'd' })
    expect(t.view('b').round!.notes[1]).toEqual({ k: 'saw', night: 2, who: 'e', antlers: false })
    t.day(null)
    t.skip()
    t.night({ b: 'a', c: 'd' })
    expect(t.view('b').round!.notes[2].k === 'saw' && t.view('b').round!.notes[2]).toMatchObject({ who: 'a', antlers: true })
  })

  it('tells nobody anything before the morning', () => {
    const t = begin(['wolpi', 'kraeuter', 'tandler', V, V, V])
    t.do('b', { type: 'act', target: 'd' })
    t.do('c', { type: 'act', target: 'd' })
    expect(t.view('b').round!.notes).toEqual([])
    expect(t.view('d').round!.notes).toEqual([])
  })

  const finish = (t: ReturnType<typeof begin>, ids: string[]) => {
    for (const id of ids) {
      t.do(id, { type: 'answer', target: t.r.alive.find((x) => x !== id)! })
      t.do(id, { type: 'act', target: t.r.alive.find((x) => x !== id && t.r.roles[x] !== 'wolpi')! })
    }
  }

  it('ends on the stroke of the bell, however quick everybody was', () => {
    const t = begin(['wolpi', 'kraeuter', 'wirt', V, V, V])
    finish(t, t.ids)
    t.wait(19)
    expect(t.r.phase).toBe('night')
    t.wait(1)
    expect(t.r.phase).toBe('morning')
  })

  it('waits for the slow ones until the bell after next, and never beyond its end', () => {
    const t = begin(['wolpi', 'kraeuter', 'wirt', V, V, V])
    finish(t, t.ids.slice(1))
    t.wait(28)
    finish(t, ['a'])
    t.wait(2.5) // the bell at 30 s: too close, everybody would see who was last
    expect(t.r.phase).toBe('night')
    t.wait(9.5)
    expect(t.r.phase).toBe('morning')
    const u = begin(['wolpi', V, V, V, V])
    u.wait(SECONDS.night - 1)
    expect(u.r.phase).toBe('night')
    u.wait(1)
    expect(u.r.phase).toBe('morning')
  })

  it('takes the same time whoever is still alive', () => {
    const lengths = [['wolpi', 'kraeuter', 'wirt', 'tandler', V, V, V], ['wolpi', V, V, V, V, V, V]].map((roles) => {
      const t = begin(roles as Role[])
      t.wait(14)
      finish(t, t.ids)
      let n = 0
      while (t.r.phase === 'night') (t.wait(0.5), n++)
      return n
    })
    expect(lengths[0]).toBe(lengths[1])
  })

  it('does not wait for people who are offline, but gives them a moment to come back', () => {
    const t = begin(['wolpi', V, V, V, V])
    t.online('e', false)
    finish(t, ['a', 'b', 'c', 'd'])
    t.wait(20)
    expect(t.r.phase).toBe('morning')
  })
})

describe('gossip and ghosts', () => {
  it('counts the question of the night over everybody and doesn’t say who said what', () => {
    const t = begin(['wolpi', V, V, V, V])
    for (const [a, b] of [['a', 'c'], ['b', 'c'], ['c', 'b'], ['d', 'c']]) t.do(a, { type: 'answer', target: b })
    t.skip()
    expect(t.view('e').round!.gossip).toEqual({ q: t.r.question, top: [['c', 3], ['b', 1]], total: 4 })
    expect(JSON.stringify(t.view('e'))).not.toContain('answers')
  })

  it('lets ghosts choose the next question and foresee the verdict', () => {
    const t = begin(['wolpi', V, V, V, V, V, V])
    t.night({ a: 'g' })
    t.skip()
    t.do('g', { type: 'bet', target: 'f' })
    t.do('f', { type: 'bet', target: 'f' })
    expect(t.r.bets).toEqual({ g: 'f' })
    t.day('f')
    expect(t.r.oracle).toEqual({ g: 1 })
    t.skip()
    const offers = t.view('g').round!.offers!
    expect(new Set([...offers, t.r.question]).size).toBe(4)
    expect(t.view('b').round!.offers).toBeNull()
    t.do('g', { type: 'ask', choice: 2 })
    t.do('b', { type: 'ask', choice: 1 })
    t.night({ a: 'e' })
    t.day(null)
    t.skip()
    expect(t.r.question).toBe(offers[2])
  })

  it('never asks the same question twice in a long evening', () => {
    const t = begin(['wolpi', V, V, V, V, V])
    const asked: number[] = []
    for (let i = 0; i < 12; i++) {
      asked.push(t.r.question)
      t.do('a', { type: 'lobby' })
      t.do('a', { type: 'start' })
      t.skip()
    }
    expect(new Set(asked).size).toBe(12)
    expect(Math.max(...asked)).toBeLessThan(QUESTIONS.length)
  })
})

describe('the vote', () => {
  const toVote = (roles: Role[], settings: Partial<Settings> = {}) => {
    const t = begin(roles, settings)
    t.night()
    t.skip()
    t.skip()
    expect(t.r.phase).toBe('vote')
    return t
  }
  const five: Role[] = ['wolpi', V, V, V, V]

  it('starts once more than half have talked enough', () => {
    const t = begin(five)
    t.night()
    t.skip()
    t.do('a', { type: 'enough', on: true })
    t.do('b', { type: 'enough', on: true })
    t.do('b', { type: 'enough', on: false })
    t.do('c', { type: 'enough', on: true })
    expect(t.r.phase).toBe('day')
    t.do('b', { type: 'enough', on: true })
    expect(t.r.phase).toBe('vote')
  })

  it('has one run-off on a tie, and sends nobody away on a second one', () => {
    const t = toVote(['wolpi', V, V, V, V, V])
    const votes = [['a', 'b'], ['b', 'c'], ['c', 'b'], ['d', 'c'], ['e', 'd'], ['f', null]] as const
    for (const [by, target] of votes) t.do(by, { type: 'vote', target })
    expect(t.r).toMatchObject({ phase: 'vote', runoff: ['b', 'c'], votes: {} })
    t.do('a', { type: 'vote', target: 'd' })
    expect(t.r.votes).toEqual({})
    for (const [by, target] of [['a', 'b'], ['b', 'c'], ['c', 'b'], ['d', 'c'], ['e', null], ['f', null]] as const) t.do(by, { type: 'vote', target })
    expect(t.r.news).toMatchObject({ k: 'vote', out: null, tie: false, nobody: 2 }) // as many for nobody
    const u = toVote(['wolpi', V, V, V, V, V])
    for (const v of ['b', 'c']) for (const by of [v === 'b' ? 'a' : 'b', v === 'b' ? 'c' : 'd']) u.do(by, { type: 'vote', target: v })
    u.skip()
    expect(u.r.runoff).toEqual(['b', 'c'])
    for (const v of ['b', 'c']) for (const by of [v === 'b' ? 'a' : 'b', v === 'b' ? 'c' : 'd']) u.do(by, { type: 'vote', target: v })
    u.skip()
    expect(u.r.news).toMatchObject({ out: null, tie: true })
  })

  it('counts "nobody" as a vote and missing votes as nothing', () => {
    const t = toVote(five)
    t.do('a', { type: 'vote', target: 'b' })
    t.do('c', { type: 'vote', target: null })
    t.do('d', { type: 'vote', target: null })
    t.wait(SECONDS.vote)
    expect(t.r.news).toMatchObject({ out: null, nobody: 2 })
    const u = toVote(five)
    u.do('a', { type: 'vote', target: 'b' })
    u.wait(SECONDS.vote)
    expect(u.r.news).toMatchObject({ out: 'b' })
    const w = toVote(five)
    w.wait(SECONDS.vote)
    expect(w.r.news).toMatchObject({ out: null, nobody: 0, tie: false })
  })

  it('stays secret if you want, before and after', () => {
    const t = toVote(['wolpi', V, V, V, V, V], { openVote: false })
    t.do('a', { type: 'vote', target: 'b' })
    expect(t.view('c').round).toMatchObject({ votes: null, voted: ['a'] })
    expect(t.view('c').round).not.toHaveProperty('myVote')
    expect(t.view('a').round!.myVote).toBe('b')
    t.skip()
    expect(t.r.news).toMatchObject({ out: 'b', votes: null })
    const u = toVote(['wolpi', V, V, V, V, V])
    u.do('a', { type: 'vote', target: 'b' })
    expect(u.view('c').round!.votes).toEqual({ a: 'b' })
  })

  it('does not close on the host alone when the host reloads', () => {
    const t = toVote(five)
    t.do('a', { type: 'vote', target: 'b' })
    for (const id of ['b', 'c', 'd', 'e']) t.online(id, false)
    t.wait(5)
    for (const id of ['b', 'c', 'd', 'e']) t.online(id, true)
    t.wait(20)
    expect(t.r.phase).toBe('vote')
    for (const id of ['b', 'c', 'd', 'e']) t.online(id, false)
    t.wait(9)
    expect(t.r.phase).toBe('verdict')
  })

  it('pays the Tandler when his antlers leave the village, once, whoever wins', () => {
    const t = begin(['wolpi', 'tandler', V, V, V, V])
    t.night({ b: 'c' })
    t.day('c')
    expect(t.r.news).toMatchObject({ out: 'c', glued: true })
    t.skip()
    t.night({ b: 'd' })
    t.day('a')
    t.skip()
    expect(t.r.ending).toMatchObject({ winner: 'village', sold: 'b' })
    expect(t.r.ending!.gain).toEqual({ b: 2, c: 1, d: 1, e: 1, f: 1 })
    const u = begin(['wolpi', 'tandler', V, V, V, V])
    u.night({ b: 'c' })
    u.day('d') // yesterday's glue doesn't count for somebody else
    u.skip()
    u.night({ b: 'd' })
    u.day('a')
    u.skip()
    expect(u.r.ending).toMatchObject({ sold: null, gain: { c: 1, d: 1 } })
    expect(u.r.ending!.gain).not.toHaveProperty('b')
  })
})

describe('who wins', () => {
  it('the village once the last Wolpertinger is gone', () => {
    const t = begin(['wolpi', 'wolpi', V, V, V, V, V, V])
    t.night()
    t.day('a')
    t.skip()
    expect(t.r.phase).toBe('night')
    t.night()
    t.day('b')
    expect(t.r.phase).toBe('verdict')
    expect(t.view('c').round!.ending).toBeNull()
    t.skip()
    expect(t.r.ending!.winner).toBe('village')
    expect(t.s.scores).toMatchObject({ a: 0, c: 1, h: 1 })
  })

  it('the Wolpertingers once they are as many as the others', () => {
    const t = begin(['wolpi', V, V, V, V])
    t.night({ a: 'b' })
    t.day('c')
    expect(t.r.alive).toEqual(['a', 'd', 'e'])
    t.skip()
    t.night({ a: 'd' })
    t.skip()
    expect(t.r.ending).toMatchObject({ winner: 'wolpi', gain: { a: 2 } })
    expect(t.s.round!.phase).toBe('end')
  })

  it('decides by the Jaga’s last shot, at night and by day', () => {
    // one against one is left, but the Jaga still has a shot
    const t = begin(['wolpi', 'jaga', V, V, V])
    t.night({ a: 'c' })
    t.day('d')
    t.skip()
    t.night({ a: 'b' })
    expect(t.r.alive).toEqual(['a', 'e'])
    t.skip()
    expect(t.r).toMatchObject({ phase: 'shot', shooter: 'b' })
    t.do('e', { type: 'shoot', target: 'a' })
    expect(t.r.phase).toBe('shot')
    t.do('b', { type: 'shoot', target: 'a' })
    expect(t.r.phase).toBe('bang')
    t.skip()
    expect(t.r.ending!.winner).toBe('village')

    const u = begin(['wolpi', 'jaga', V, V, V])
    u.night({ a: 'c' })
    u.day('b')
    expect(u.r.alive).toEqual(['a', 'd', 'e'])
    u.skip()
    u.do('b', { type: 'shoot', target: 'd' })
    u.skip()
    expect(u.r.ending!.winner).toBe('wolpi')
  })

  it('goes on with the day or the night after a shot, and into the air when nobody shoots', () => {
    const t = begin(['wolpi', 'jaga', V, V, V, V, V])
    t.night({ a: 'b' })
    t.skip()
    t.wait(SECONDS.shot)
    expect(t.r.news).toEqual({ k: 'shot', by: 'b', target: null })
    t.wait(SECONDS.bang)
    expect(t.r.phase).toBe('day')
    const u = begin(['wolpi', 'jaga', V, V, V, V, V])
    u.night()
    u.day('b')
    u.skip()
    u.do('b', { type: 'shoot', target: 'c' })
    u.skip()
    expect(u.r).toMatchObject({ phase: 'night', night: 2, alive: ['a', 'd', 'e', 'f', 'g'] })
  })

  it('nobody, if the last two take each other along', () => {
    const t = begin(['wolpi', 'jaga', V, V, V])
    t.night({ a: 'c' })
    t.day('b')
    t.skip()
    t.kick('d')
    t.kick('e')
    expect(t.r).toMatchObject({ phase: 'shot', alive: ['a'] })
    t.do('b', { type: 'shoot', target: 'a' })
    t.skip()
    expect(t.r.ending).toMatchObject({ winner: 'nobody', gain: {} })
  })

  it('nobody, if nothing happens three days in a row', () => {
    const t = begin(['wolpi', V, V, V, V])
    for (let i = 0; i < 3; i++) {
      t.night()
      t.day(null)
      t.skip()
    }
    expect(t.r.ending!.winner).toBe('nobody')
  })

  it('looks at the numbers when somebody is removed', () => {
    const t = begin(['wolpi', 'wolpi', V, V, V, V, V])
    t.kick('b')
    expect(t.r.phase).toBe('night')
    expect(t.view('c').round!.roles).toEqual({ b: 'wolpi', c: V })
    expect(t.view('c').round!.names).toEqual({ b: 'B' })
    // the host is the last one: hand the role on to be able to remove it
    t.set((s) => ({ ...s, round: { ...s.round!, roles: { ...s.round!.roles, a: V, c: 'wolpi' } } }))
    t.kick('c')
    expect(t.r.ending!.winner).toBe('village')

    const u = begin(['wolpi', V, V, V, V])
    for (const id of ['b', 'c']) u.kick(id)
    expect(u.r.phase).toBe('night')
    u.kick('d')
    expect(u.r.ending!.winner).toBe('wolpi')
  })

  it('forgets what pointed at somebody who was removed', () => {
    const t = begin(['wolpi', 'wirt', V, V, V, V])
    for (const id of ['a', 'b', 'd']) t.do(id, { type: 'act', target: 'c' })
    t.kick('c')
    expect(t.r.acts).toEqual({})
    t.skip()
    expect(t.r.gone).toEqual([{ id: 'c', how: 'left', night: 1 }])
  })

  it('skips the shot of a Jaga who was removed', () => {
    const t = begin(['wolpi', 'jaga', V, V, V, V, V])
    t.night({ a: 'b' })
    t.skip()
    expect(t.r.phase).toBe('shot')
    t.kick('b')
    expect(t.r.phase).toBe('day')
    t.do('a', { type: 'lobby' })
    expect(t.view('a').round).toBeNull()
  })

  it('keeps the tally over several games and starts again from the last page', () => {
    const t = begin(['wolpi', V, V, V, V])
    t.night()
    t.day('a')
    t.skip()
    expect(t.r.phase).toBe('end')
    t.join('z')
    expect(t.view('z').round!.status).toBe('watching')
    t.do('a', { type: 'start' })
    expect(t.r).toMatchObject({ phase: 'reveal', n: 2 })
    expect(t.r.ids).toContain('z')
    expect(t.s.scores).toEqual({ a: 0, b: 1, c: 1, d: 1, e: 1 })
  })
})

describe('secrets', () => {
  const HIDDEN = ['log', 'nose', 'oracle', 'shown', 'settledAt', 'bell', 'acts', 'answers', 'bets', 'lastBed', 'sold']

  it('ghosts see all roles, but the Jaga only after the shot', () => {
    const t = begin(['wolpi', 'jaga', V, V, V, V, V])
    t.night({ a: 'b' })
    expect(Object.keys(t.view('b').round!.roles)).toEqual(['b'])
    t.skip()
    expect(Object.keys(t.view('b').round!.roles)).toEqual(['b'])
    t.do('b', { type: 'shoot', target: null })
    expect(Object.keys(t.view('b').round!.roles)).toHaveLength(7)
  })

  it('hides what the dragged-off were if you want, except from themselves and the ghosts', () => {
    const t = begin(['wolpi', 'wirt', V, V, V, V, V, V], { showRoles: false })
    t.night({ a: 'b' })
    expect(t.view('c').round!.roles).toEqual({ c: V })
    t.day('d')
    expect(t.view('c').round!.roles).toEqual({ c: V, d: V })
    expect(t.view('d').round!.roles.b).toBe('wirt')
  })

  it('shows the pack’s choice to the pack and the ghosts only', () => {
    const t = begin(['wolpi', 'wolpi', V, V, V, V, V, V])
    t.night({ a: 'h', b: 'h' })
    t.day(null)
    t.skip()
    t.do('a', { type: 'act', target: 'c' })
    expect(t.view('b').round!.pack).toEqual({ a: 'c' })
    expect(t.view('h').round!.pack).toEqual({ a: 'c' })
    expect(t.view('c').round!.pack).toBeNull()
  })

  // The strongest check there is: if two people swap their secret roles and nothing else
  // changes, everybody who must not know has to receive exactly the same view.
  it('every view stays the same when others trade their secret roles', () => {
    let checked = 0
    for (let seed = 1; seed <= 12; seed++) {
      const roles: Role[] = ['wolpi', 'kraeuter', 'wirt', 'jaga', 'tandler', V, V, V, 'wolpi']
      const t = village(roles, { showRoles: seed % 2 === 0, openVote: seed % 3 === 0, firstNight: seed % 4 ? 'real' : 'tracks' }, seed)
      const rng = seeded(seed)
      for (let step = 0; step < 4000 && t.r.phase !== 'end'; step++) {
        const by = t.ids[Math.floor(rng() * t.ids.length)]
        const i = sample(t.view(by), rng)
        if (i && i.type !== 'skip') t.do(by, i as Intent)
        t.wait(0.5)
        if (t.s.round!.phase === ('end' as string)) break
        for (const me of [...t.r.alive, 'stranger']) {
          const mine = t.view(me)
          const json = JSON.stringify(mine)
          for (const key of HIDDEN) if (key !== 'log') expect(json, key).not.toContain(`"${key}":`)
          expect(mine.round!.log).toBeNull()
          expect(mine.round!.ending).toBeNull()
          const secret = t.ids.filter((id) => !Object.hasOwn(mine.round!.roles, id))
          // Nobody but me, my pack and the unveiled in there.
          if (mine.round!.role === 'wolpi') expect(secret.some((id) => t.r.roles[id] === 'wolpi')).toBe(false)
          if (secret.length < 2) continue
          const [x, y] = [secret[Math.floor(rng() * secret.length)], secret[Math.floor(rng() * secret.length)]]
          const swapped: State = { ...t.s, round: { ...t.r, roles: { ...t.r.roles, [x]: t.r.roles[y], [y]: t.r.roles[x] } } }
          expect(JSON.stringify(game.viewFor(swapped, me)), `${me} at ${t.r.phase} sees ${x}/${y}`).toBe(json)
          checked++
        }
      }
      expect(t.r.phase).toBe('end')
    }
    expect(checked).toBeGreaterThan(1000)
  })

  it('at night the view says how many are through, but not who', () => {
    const t = begin(['wolpi', 'kraeuter', V, V, V])
    const before = t.view('c')
    t.do('b', { type: 'answer', target: 'c' })
    expect({ ...t.view('c'), seq: 0 }).toEqual({ ...before, seq: 0 }) // half done: nothing to see
    t.do('b', { type: 'act', target: 'c' })
    expect({ ...t.view('c'), seq: 0 }).toEqual({ ...before, seq: 0, round: { ...before.round, through: 1 } })
  })

  it('tells everything at the end', () => {
    const t = begin(['wolpi', V, V, V, V])
    t.night({ b: 'a', c: 'a', d: 'b' })
    t.day('a')
    t.skip()
    const r = t.view('stranger').round!
    expect(Object.keys(r.roles)).toHaveLength(5)
    expect(r.log).toHaveLength(2)
    expect(r.ending!.nose).toEqual({ ids: ['b', 'c'], hits: 1 })
  })
})
