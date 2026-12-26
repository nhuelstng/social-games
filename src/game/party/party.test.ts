// Every party game has to pass these, whatever it is about. A game brings
// `sample.ts` next to its `game.ts`: what a player who taps at random would do.
import { describe, expect, it, vi } from 'vitest'
import { PARTY_GAMES } from './index'
import { cleanText, defineParty, type PartyGame, type PartyIntent, type PartyState, type PartyView } from './party'

// Whole games, hundreds of them: a busy machine needs longer than the usual 5 s.
vi.setConfig({ testTimeout: 60_000 })

export type Sample = (view: PartyView, rng: () => number) => PartyIntent | null

const samples = import.meta.glob<{ sample: Sample }>('../*/sample.ts', { eager: true })
const sampleOf = (id: string): Sample => {
  const m = samples[`../${id}/sample.ts`]
  if (!m) throw new Error(`src/game/${id}/sample.ts is missing`)
  return m.sample
}

// A tiny game, so the plumbing is tested even without any real one: first to tap wins.
interface Toy extends PartyState {
  round: { ids: string[]; winner: string | null } | null
}
const toy = defineParty<Toy, Toy & PartyView, { type: 'start' } | { type: 'tap' } | { type: 'lobby' }>({
  id: 'toy',
  min: 2,
  max: 4,
  create: () => ({ round: null }),
  intent: (s, by, i) => {
    if (i.type === 'start' && by === s.hostId && !s.round && s.players.filter((p) => p.connected).length >= 2)
      return { ...s, round: { ids: s.players.map((p) => p.id), winner: null } }
    if (i.type === 'tap' && s.round && !s.round.winner && s.round.ids.includes(by)) return { ...s, round: { ...s.round, winner: by } }
    if (i.type === 'lobby' && by === s.hostId && s.round) return { ...s, round: null }
    return s
  },
  tick: (s) => s,
  inRound: (s, id) => !!s.round && !s.round.winner && s.round.ids.includes(id),
  removed: (s, id) => (s.round ? { ...s, round: { ...s.round, ids: s.round.ids.filter((x) => x !== id) } } : s),
  roster: (s) => s,
  view: (s) => ({ round: s.round }),
})
const toySample: Sample = (v) => {
  const round = (v as Toy & PartyView).round
  if (round?.winner) return { type: 'lobby' }
  return round ? { type: 'tap' } : { type: 'start' }
}

const seeded = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

/** A room that runs on a fake clock and goes through JSON after every step, like a host reload. */
function room(g: PartyGame, players: number, seed = 1) {
  const rng = seeded(seed)
  let now = 1_000_000
  let s = g.createRoom('ABCD', 'p0', 'P0')
  const act = (a: Parameters<PartyGame['reduce']>[1]) => {
    const before = JSON.stringify(s)
    const next = g.reduce(s, a, { now, rng })
    expect(JSON.stringify(s), 'reduce must not change the state it was given').toBe(before)
    if (next !== s) expect(next.seq).toBe(s.seq + 1)
    const json = JSON.stringify(next)
    expect(JSON.parse(json), 'the state must be plain JSON').toEqual(next)
    s = JSON.parse(json)
    return next
  }
  const intent = (by: string, i: PartyIntent) => act({ type: 'intent', by, intent: i })
  const join = (id: string) => intent(id, { type: 'join', name: id.toUpperCase() } as PartyIntent)
  for (let i = 1; i < players; i++) join(`p${i}`)
  return {
    rng, act, intent, join,
    get s() {
      return s
    },
    view: (id: string) => g.viewFor(s, id),
    wait: (ms: number) => {
      now += ms
      act({ type: 'tick' })
    },
  }
}
const ids = (s: PartyState) => s.players.map((p) => p.id)
/** Is a round running, as far as the shared plumbing is concerned? Leaving keeps the seat then. */
const busy = (g: PartyGame, s: PartyState, id: string) =>
  ids(g.reduce(s, { type: 'intent', by: id, intent: { type: 'leave' } }, { now: 0, rng: () => 0 })).includes(id)

const JUNK: unknown[] = [undefined, null, 0, -1, 1e9, NaN, '', 'p1', '__proto__', 'constructor', [], {}, [[]], [null], { length: 5 }, true, 'x'.repeat(5000)]
const KEYS = ['name', 'target', 'settings', 'text', 'word', 'value', 'id', 'index', 'choice', 'strokes', 'drawing', 'order', 'answer', 'n', 'step', 'page']

describe.each([[toy as unknown as PartyGame, toySample] as const, ...PARTY_GAMES.map((g) => [g, null] as const)].map(([g, s]) => ({ g, s, name: g.id })))(
  'party game $name',
  ({ g, s: own }) => {
    const sample = own ?? sampleOf(g.id)

    it('seats players up to the maximum and lets them go again in the lobby', () => {
      const r = room(g, g.max + 2)
      expect(r.s.players).toHaveLength(g.max)
      r.intent('p1', { type: 'leave' })
      expect(ids(r.s)).not.toContain('p1')
      r.intent('p2', { type: 'kick', target: 'p0' } as PartyIntent)
      r.intent('p0', { type: 'kick', target: 'p2' } as PartyIntent)
      expect(ids(r.s)).toContain('p0')
      expect(ids(r.s)).not.toContain('p2')
    })

    it('starts only for the host and only with enough players', () => {
      const alone = room(g, 1)
      if (g.min > 1) {
        alone.intent('p0', { type: 'start' })
        expect(alone.s.seq).toBe(1)
      }
      const r = room(g, g.min)
      const before = r.s.seq
      if (g.min > 1) r.intent('p1', { type: 'start' })
      expect(r.s.seq).toBe(before)
      r.intent('p0', { type: 'start' })
      expect(r.s.seq).toBe(before + 1)
      // Everybody who was there is in, the host of a game for one included.
      expect(busy(g, r.s, `p${g.min - 1}`)).toBe(true)
    })

    it('keeps the seat of someone who drops out mid-round, and shows late guests something', () => {
      const r = room(g, Math.max(2, g.min))
      r.intent('p0', { type: 'start' })
      const mine = JSON.stringify({ ...r.view('p1'), seq: 0 })
      r.intent('p1', { type: 'leave' })
      expect(r.s.players.find((p) => p.id === 'p1')?.connected).toBe(false)
      r.join('p1')
      if (g.min > 2) expect(JSON.stringify({ ...r.view('p1'), seq: 0 })).toBe(mine)
      if (g.max > g.min) {
        r.join('late')
        expect(ids(r.s)).toContain('late')
      }
      expect(() => r.view('late')).not.toThrow()
    })

    it.each([1, 2, 3, 4, 5, 6])('random players get through games, with people coming and going (seed %i)', (seed) => {
      const n = seed % 2 ? g.min : Math.min(g.max, g.min + seed)
      const r = room(g, n, seed)
      let finished = 0
      let was = false
      for (let step = 0; step < 6000 && finished < 3; step++) {
        const all = ids(r.s)
        const id = all[Math.floor(r.rng() * all.length)]
        const luck = r.rng()
        if (luck < 0.004 && id !== 'p0') r.act({ type: 'connection', playerId: id, connected: false })
        else if (luck < 0.03) for (const p of r.s.players) p.connected || r.join(p.id)
        else if (luck < 0.032) r.intent('p0', { type: 'kick', target: id } as PartyIntent)
        else if (luck < 0.04) r.join(`new${step}`)
        else if (r.s.players.find((p) => p.id === id)!.connected) {
          const i = sample(r.view(id), r.rng)
          if (i) r.intent(id, i)
        }
        r.wait(r.rng() * 900)
        const now = busy(g, r.s, r.s.players[1]?.id ?? 'p0')
        if (was && !now) finished++
        was = now && r.s.players.length > 1
      }
      expect(finished, 'three games should end within 6000 steps').toBe(3)
    })

    it('comes to an end even if nobody does anything but the host', () => {
      const r = room(g, Math.max(2, g.min))
      r.intent('p0', { type: 'start' })
      for (let i = 1; i < r.s.players.length; i++) r.act({ type: 'connection', playerId: `p${i}`, connected: false })
      for (let step = 0; step < 4000 && busy(g, r.s, 'p1'); step++) {
        const i = sample(r.view('p0'), r.rng)
        if (i) r.intent('p0', i)
        r.wait(1000)
      }
      expect(busy(g, r.s, 'p1')).toBe(false)
    })

    it('shrugs off nonsense from the wire', () => {
      const r = room(g, Math.min(g.max, g.min + 1), 9)
      const types = new Set(['start', 'lobby', 'settings', 'skip', 'next', 'ready', 'vote', 'nope'])
      for (let step = 0; step < 1500; step++) {
        const all = ids(r.s)
        const id = all[Math.floor(r.rng() * all.length)]
        const real = sample(r.view(id), r.rng)
        if (real) types.add(real.type)
        const list = [...types]
        const type = list[Math.floor(r.rng() * list.length)]
        const junk = () => JUNK[Math.floor(r.rng() * JUNK.length)]
        const nested = Object.fromEntries(KEYS.map((k) => [k, junk()]))
        const bad = { ...(real && r.rng() < 0.5 ? real : nested), type, [KEYS[Math.floor(r.rng() * KEYS.length)]]: junk() }
        // the wire is JSON
        r.intent(id, JSON.parse(JSON.stringify(bad)))
        for (const p of ids(r.s)) r.view(p)
        if (real && step % 3 === 0) r.intent(id, real)
        r.wait(r.rng() * 400)
      }
      expect(JSON.stringify(r.s).length, 'junk must not pile up in the state').toBeLessThan(600_000)
    })
  },
)

it('cleans text', () => {
  expect(cleanText('  a \n b ', 10)).toBe('a b')
  expect(cleanText('😀😀😀', 2)).toBe('😀😀')
  expect(cleanText({}, 5)).toBe('')
})
