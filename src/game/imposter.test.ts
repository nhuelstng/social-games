import { describe, expect, it } from 'vitest'
import { createRoom, reduce, tally, viewFor, type Env } from './imposter'
import type { Intent, PlayerId, RoomState } from './types'
import { about, AUSWAERTS, CATEGORIES, CHOICES, gloss, MIXED } from './words'

/** Seeded PRNG (mulberry32) so rounds are reproducible. */
function seeded(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function setup(n = 4, seed = 1) {
  const env: Env = { now: 1_000, rng: seeded(seed) }
  let s = createRoom('MOTH', 'p0', 'Host')
  for (let i = 1; i < n; i++) s = reduce(s, { type: 'intent', by: `p${i}`, intent: { type: 'join', name: `P${i}` } }, env)
  const act = (by: PlayerId, intent: Intent) => (s = reduce(s, { type: 'intent', by, intent }, env))
  const ids = () => s.players.map((p) => p.id)
  return { env, act, get: () => s, set: (x: RoomState) => (s = x), ids }
}

function startAndReveal(t: ReturnType<typeof setup>) {
  t.act('p0', { type: 'start' })
  for (const id of t.ids()) t.act(id, { type: 'ready' })
  return t.get().round!
}

describe('lobby', () => {
  it('adds joiners once and treats re-joins as reconnects', () => {
    const t = setup(3)
    t.set(reduce(t.get(), { type: 'connection', playerId: 'p1', connected: false }, t.env))
    t.act('p1', { type: 'join', name: 'P1 again' })
    expect(t.get().players).toHaveLength(3)
    expect(t.get().players[1]).toMatchObject({ name: 'P1 again', connected: true })
  })

  it('bumps seq on change and returns the same object on no-op', () => {
    const t = setup(3)
    const before = t.get()
    t.act('p1', { type: 'start' }) // not host → ignored
    expect(t.get()).toBe(before)
    t.act('p0', { type: 'settings', settings: { discussSeconds: 5 } })
    expect(t.get().seq).toBe(before.seq + 1)
    expect(t.get().settings.discussSeconds).toBe(30) // clamped
  })

  it('needs three connected players to start', () => {
    const t = setup(2)
    t.act('p0', { type: 'start' })
    expect(t.get().round).toBeNull()
    t.act('p2', { type: 'join', name: 'P2' })
    t.act('p0', { type: 'start' })
    expect(t.get().round?.phase).toBe('reveal')
  })

  it('ignores intents from unknown players', () => {
    const t = setup(3)
    const before = t.get()
    t.act('stranger', { type: 'kick', target: 'p1' })
    expect(t.get()).toBe(before)
  })
})

describe('roles', () => {
  it('has exactly one imposter who does not see the word', () => {
    const t = setup(5)
    t.act('p0', { type: 'start' })
    const r = t.get().round!
    const views = t.ids().map((id) => viewFor(t.get(), id).round!)
    expect(views.filter((v) => v.role === 'imposter')).toHaveLength(1)
    for (const v of views) {
      if (v.role === 'imposter') expect(v.word).toBeNull()
      else {
        expect(v.word).toBe(r.word)
        expect(v.imposterId).toBeNull() // crew can't see who it is
      }
    }
  })

  it('is deterministic for a given seed', () => {
    const a = setup(6, 42)
    const b = setup(6, 42)
    a.act('p0', { type: 'start' })
    b.act('p0', { type: 'start' })
    expect(a.get().round).toEqual(b.get().round)
  })

  it('distributes the imposter role across players', () => {
    const seen = new Set<string>()
    for (let seed = 1; seed < 60; seed++) {
      const t = setup(4, seed)
      t.act('p0', { type: 'start' })
      seen.add(t.get().round!.imposterId)
    }
    expect(seen.size).toBe(4)
  })

  it('makes late joiners spectators until the next round', () => {
    const t = setup(3)
    t.act('p0', { type: 'start' })
    t.act('late', { type: 'join', name: 'Late' })
    const v = viewFor(t.get(), 'late').round!
    expect(v.role).toBe('spectator')
    expect(v.word).toBeNull()
  })
})

describe('phases and timers', () => {
  it('moves to discussion when everyone is ready, then to vote when the timer runs out', () => {
    const t = setup(4)
    const r = startAndReveal(t)
    expect(r.phase).toBe('discuss')
    expect(r.endsAt).toBe(1_000 + 180_000)
    t.set(reduce(t.get(), { type: 'tick' }, { ...t.env, now: 100_000 }))
    expect(t.get().round!.phase).toBe('discuss')
    t.set(reduce(t.get(), { type: 'tick' }, { ...t.env, now: 181_000 }))
    expect(t.get().round!.phase).toBe('vote')
    expect(t.get().round!.endsAt).toBe(181_000 + 60_000)
  })

  it('does not wait for disconnected players', () => {
    const t = setup(4)
    t.act('p0', { type: 'start' })
    for (const id of ['p0', 'p1', 'p2']) t.act(id, { type: 'ready' })
    expect(t.get().round!.phase).toBe('reveal')
    t.set(reduce(t.get(), { type: 'connection', playerId: 'p3', connected: false }, t.env))
    expect(t.get().round!.phase).toBe('discuss')
  })

  it('lets only the host skip', () => {
    const t = setup(3)
    startAndReveal(t)
    t.act('p1', { type: 'skip' })
    expect(t.get().round!.phase).toBe('discuss')
    t.act('p0', { type: 'skip' })
    expect(t.get().round!.phase).toBe('vote')
  })
})

describe('voting', () => {
  function toVote(n = 4, seed = 1) {
    const t = setup(n, seed)
    startAndReveal(t)
    t.act('p0', { type: 'skip' })
    return t
  }

  it('catching the imposter leads to a guess; a wrong guess means the crew wins', () => {
    const t = toVote()
    const { imposterId, word } = t.get().round!
    const crew = t.ids().filter((id) => id !== imposterId)
    for (const id of t.ids()) t.act(id, { type: 'vote', target: id === imposterId ? crew[0] : imposterId })
    const r = t.get().round!
    expect(r.phase).toBe('guess')
    expect(viewFor(t.get(), imposterId).round!.guessOptions).toContain(word)
    const wrong = r.guessOptions.find((w) => w !== word)!
    t.act(crew[0], { type: 'guess', word }) // only the imposter may guess
    expect(t.get().round!.phase).toBe('guess')
    t.act(imposterId, { type: 'guess', word: wrong })
    expect(t.get().round!.outcome).toMatchObject({ winner: 'crew', imposterCaught: true, guess: wrong })
    for (const id of crew) expect(t.get().scores[id]).toBe(1)
    expect(t.get().scores[imposterId]).toBe(0)
  })

  it('a caught imposter who guesses the word steals the win', () => {
    const t = toVote()
    const { imposterId, word } = t.get().round!
    const crew = t.ids().filter((id) => id !== imposterId)
    for (const id of t.ids()) t.act(id, { type: 'vote', target: id === imposterId ? crew[0] : imposterId })
    t.act(imposterId, { type: 'guess', word })
    expect(t.get().round!.outcome!.winner).toBe('imposter')
    expect(t.get().scores[imposterId]).toBe(2)
  })

  it('a tie lets the imposter escape', () => {
    const t = toVote(4)
    const ids = t.ids()
    // two votes each for p0 and p1
    t.act('p0', { type: 'vote', target: 'p1' })
    t.act('p1', { type: 'vote', target: 'p0' })
    t.act('p2', { type: 'vote', target: 'p0' })
    t.act('p3', { type: 'vote', target: 'p1' })
    const r = t.get().round!
    expect(r.phase).toBe('result')
    expect(r.outcome).toMatchObject({ accusedId: null, winner: 'imposter' })
    expect(ids).toContain(r.imposterId)
  })

  it('rejects self-votes and lets players change their vote until all are in', () => {
    const t = toVote(4)
    t.act('p0', { type: 'vote', target: 'p0' })
    expect(t.get().round!.votes).toEqual({})
    t.act('p0', { type: 'vote', target: 'p1' })
    t.act('p0', { type: 'vote', target: 'p2' })
    expect(t.get().round!.votes).toEqual({ p0: 'p2' })
  })

  it('hides who voted for whom until the vote is over', () => {
    const t = toVote(4)
    t.act('p0', { type: 'vote', target: 'p1' })
    const v = viewFor(t.get(), 'p2').round!
    expect(v.voted).toEqual(['p0'])
    expect(v.votes).toBeNull()
  })

  it('resolves when the vote timer runs out', () => {
    const t = toVote(4)
    t.act('p0', { type: 'vote', target: 'p1' })
    t.set(reduce(t.get(), { type: 'tick' }, { ...t.env, now: 1_000 + 61_000 }))
    expect(['guess', 'result']).toContain(t.get().round!.phase)
  })

  it('tallies with ties', () => {
    expect(tally({ a: 'x', b: 'x', c: 'y' }).top).toBe('x')
    expect(tally({ a: 'x', b: 'y' }).top).toBeNull()
    expect(tally({}).top).toBeNull()
  })
})

describe('leaving', () => {
  it('keeps the seat when a player leaves mid-round, so rejoining restores it', () => {
    const t = setup(4)
    startAndReveal(t)
    t.act('p0', { type: 'skip' })
    t.act('p2', { type: 'vote', target: 'p1' })
    t.act('p2', { type: 'leave' })
    expect(t.get().players.find((p) => p.id === 'p2')).toMatchObject({ connected: false })
    t.act('p2', { type: 'join', name: 'P2' })
    expect(t.get().round!.playerIds).toContain('p2')
    expect(viewFor(t.get(), 'p2').round!.myVote).toBe('p1')
  })

  it('removes a player who leaves in the lobby', () => {
    const t = setup(4)
    t.act('p2', { type: 'leave' })
    expect(t.get().players.map((p) => p.id)).toEqual(['p0', 'p1', 'p3'])
  })

  it('cancels the round if the host removes the imposter', () => {
    let t = setup(4)
    // find a seed where a non-host is the imposter (the host can't leave)
    for (let seed = 1; ; seed++) {
      t = setup(4, seed)
      t.act('p0', { type: 'start' })
      if (t.get().round!.imposterId !== 'p0') break
    }
    t.act('p0', { type: 'kick', target: t.get().round!.imposterId })
    expect(t.get().round).toBeNull()
  })

  it('removes a crew member and their votes but keeps the round', () => {
    const t = setup(5, 3)
    startAndReveal(t)
    t.act('p0', { type: 'skip' })
    const imp = t.get().round!.imposterId
    const leaver = t.ids().find((id) => id !== imp && id !== 'p0')!
    const other = t.ids().find((id) => id !== leaver && id !== 'p0')!
    t.act(other, { type: 'vote', target: leaver })
    t.act('p0', { type: 'kick', target: leaver })
    const r = t.get().round!
    expect(r.playerIds).not.toContain(leaver)
    expect(r.votes).toEqual({})
  })

  it('keeps counting rounds after going back to the lobby', () => {
    const t = setup(3)
    startAndReveal(t)
    t.act('p0', { type: 'lobby' })
    t.act('p0', { type: 'start' })
    expect(t.get().round!.n).toBe(2)
  })

  it('starts the next round with a fresh word', () => {
    const t = setup(4)
    startAndReveal(t)
    t.act('p0', { type: 'skip' })
    t.act('p0', { type: 'skip' })
    if (t.get().round!.phase === 'guess') t.act('p0', { type: 'skip' })
    expect(t.get().round!.phase).toBe('result')
    t.act('p0', { type: 'next' })
    expect(t.get().round).toMatchObject({ n: 2, phase: 'reveal', votes: {} })
  })
})

describe('words', () => {
  it('offers enough different words in every category to guess from', () => {
    for (const [name, words] of Object.entries(CATEGORIES)) {
      expect(new Set(words).size, name).toBe(words.length)
      expect(words.length, name).toBeGreaterThanOrEqual(20)
    }
  })

  it('explains everything Bavarian', () => {
    for (const c of CHOICES[MIXED]) {
      expect(about(c), c).toBeTruthy()
      for (const w of CATEGORIES[c]) expect(gloss(w), w).toBeTruthy()
    }
    expect(gloss('Pizza')).toBeUndefined()
    expect(gloss(null)).toBeUndefined()
  })

  it('draws from what the host chose', () => {
    const drawn = (category: string) => {
      const seen = new Set<string>()
      for (let seed = 1; seed <= 60; seed++) {
        const t = setup(3, seed)
        t.act('p0', { type: 'settings', settings: { category } })
        t.act('p0', { type: 'start' })
        const r = t.get().round!
        expect(CATEGORIES[r.category]).toContain(r.word)
        seen.add(r.category)
      }
      return [...seen].sort()
    }
    expect(drawn(MIXED)).toEqual([...CHOICES[MIXED]].sort())
    expect(drawn(AUSWAERTS)).toEqual([...CHOICES[AUSWAERTS]].sort())
    expect(drawn('Viecher')).toEqual(['Viecher'])
    expect(drawn('constructor')).toEqual([...CHOICES[MIXED]].sort()) // unknown: stays Mixed
  })

  it('still starts a room that was saved with an old category', () => {
    const t = setup(3)
    t.set({ ...t.get(), settings: { ...t.get().settings, category: 'Animals' } })
    t.act('p0', { type: 'start' })
    expect(t.get().round!.category).toBe('Animals')
  })
})
