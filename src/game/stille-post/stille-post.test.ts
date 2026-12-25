import { describe, expect, it, vi } from 'vitest'
import type { PlayerId } from '../party/party'
import { giveAwards, survived } from './awards'
import { FILLER_TEXTS } from './fillers'
import { CLOSING, game, GRACE, HOST_GRACE, kindOf, PACE, PAGE_FREE, pageKey, type StilleIntent, type StilleState, stopsFor, taskKey } from './game'
import { IDEAS } from './ideas'
import { decodeInk, encodeInk, inkOk, MAX_INK } from './ink'
import { scribble } from './sample'

// Whole games need longer than the usual 5 s on a busy machine.
vi.setConfig({ testTimeout: 60_000 })

const seeded = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646

function table(players: number, seed = 7) {
  const rng = seeded(seed)
  let now = 1_000_000
  let s: StilleState = game.createRoom('ABCD', 'p0', 'Ann')
  const env = () => ({ now, rng })
  const t = {
    rng,
    get s() {
      return s
    },
    get r() {
      return s.round!
    },
    get now() {
      return now
    },
    ids: () => s.players.map((p) => p.id),
    do: (by: PlayerId, i: StilleIntent | { type: string; [k: string]: unknown }) => (s = game.reduce(s, { type: 'intent', by, intent: i }, env())),
    link: (id: PlayerId, connected: boolean) => (s = game.reduce(s, { type: 'connection', playerId: id, connected }, env())),
    /** Time goes by in half seconds, as on the host. */
    wait: (ms: number) => {
      for (let left = ms; left > 0; left -= 500) {
        now += Math.min(500, left)
        s = game.reduce(s, { type: 'tick' }, env())
      }
    },
    /** The host's phone sleeps: one tick after a long time. */
    sleep: (ms: number) => {
      now += ms
      s = game.reduce(s, { type: 'tick' }, env())
    },
    view: (id: PlayerId) => game.viewFor(s, id).round!,
    /** Hand in something that says who did it and when. */
    hand: (id: PlayerId, type: 'done' | 'draft' = 'done') =>
      t.do(id, { type, key: taskKey(s.round!), ...(kindOf(s.round!.step) === 'draw' ? { ink: scribble(rng) } : { text: `${id} in step ${s.round!.step}` }) }),
    page: (by = 'p0') => t.do(by, { type: 'next', at: pageKey(s.round!, s.round!.show) }),
    toReveal: () => {
      for (let i = 0; i < 1000 && s.round!.phase === 'work'; i++) {
        const id = s.round!.seats.find((_, k) => !s.round!.drafts[k]?.done)!.id
        t.hand(id)
      }
    },
  }
  for (let i = 1; i < players; i++) t.do(`p${i}`, { type: 'join', name: `P${i}` })
  return t
}
const started = (players: number, seed?: number, settings = {}) => {
  const t = table(players, seed)
  t.do('p0', { type: 'settings', settings })
  t.do('p0', { type: 'start' })
  return t
}

describe('the way of a letter', () => {
  it.each([3, 4, 5, 6, 7, 8, 9, 10])('%i players: everybody has one task per step, never the same letter twice', (n) => {
    const t = started(n)
    t.toReveal()
    const { chains, seats, stops } = t.r
    expect(chains).toHaveLength(n)
    for (const [c, links] of chains.entries()) {
      expect(links).toHaveLength(stops)
      expect(links.length).toBeGreaterThanOrEqual(3)
      expect(new Set(links.map((l) => l.by)).size).toBe(stops)
      expect(links[0].by).toBe(seats[c].id)
      links.forEach((l, k) => expect(k % 2 ? l.ink : l.text).toBeTruthy())
      if (n !== 4) expect(links.at(-1)!.text).toBeTruthy()
    }
    for (let k = 0; k < stops; k++) expect(new Set(chains.map((c) => c[k].by)).size).toBe(n)
    // not always from the same neighbour
    if (n > 4) {
      const from = chains.flatMap((c) => c.slice(1).flatMap((l, k) => (l.by === 'p1' ? [c[k].by] : [])))
      expect(new Set(from).size).toBeGreaterThan(1)
    }
  })

  it('has a short trip for big tables', () => {
    expect([3, 4, 5, 6, 7, 8, 9, 10].map((n) => stopsFor(n))).toEqual([3, 4, 5, 5, 7, 7, 9, 9])
    expect([3, 4, 5, 6, 7, 8, 9, 10].map((n) => stopsFor(n, 'short'))).toEqual([3, 4, 5, 5, 5, 5, 5, 5])
  })

  it('gives everybody exactly what the one before made, and says who is next', () => {
    const t = started(5)
    for (let step = 0; step < 5; step++) {
      const next = new Map(t.ids().map((id) => [id, t.view(id).work!.task!.next]))
      const made = new Map<string, string>()
      for (const id of t.ids()) {
        if (step) {
          const { task } = t.view(id).work!
          expect(task!.kind).toBe(step % 2 ? 'draw' : 'describe')
          if (step % 2) expect(task!.text).toBe(`${t.r.chains.find((c) => c.at(-1)!.text === task!.text)!.at(-1)!.by} in step ${step - 1}`)
        }
        made.set(id, '')
      }
      const before = t.r.seats.map((s) => s.id)
      before.forEach((id) => t.hand(id))
      if (step < 4)
        for (const id of before) {
          const to = next.get(id)!
          const c = t.r.chains.find((c) => c.at(-1)!.by === id)!
          if (step % 2 === 0) expect(t.view(to).work!.task!.text).toBe(c.at(-1)!.text)
        }
      else expect([...next.values()]).toEqual(Array(5).fill(null))
    }
    expect(t.r.phase).toBe('reveal')
  })
})

describe('secrets', () => {
  it('shows nobody more than their one task while people work', () => {
    const t = started(5, 3)
    while (t.r.phase === 'work') {
      for (const id of t.ids()) {
        t.hand(id, 'draft')
        const json = JSON.stringify(t.view(id))
        const task = t.view(id).work!.task!
        for (const l of t.r.chains.flat()) {
          if (l.text && l.text !== task.text) expect(json).not.toContain(l.text)
          if (l.ink && l.ink !== task.ink) expect(json).not.toContain(l.ink)
        }
        for (const [i, d] of t.r.drafts.entries()) if (d && t.r.seats[i].id !== id) expect(json).not.toContain(d.text ?? d.ink)
      }
      for (const id of t.r.seats.map((s) => s.id)) t.hand(id)
    }
  })

  it('shows guests who came late nothing of the letters', () => {
    const t = started(4)
    t.ids().forEach((id) => t.hand(id))
    t.do('late', { type: 'join', name: 'Late' })
    t.do('late', { type: 'resend' })
    const v = t.view('late')
    expect(v.work!.task).toBe(null)
    expect(JSON.stringify(v)).not.toContain('in step 0')
    t.hand('late')
    expect(t.r.drafts.every((d) => !d)).toBe(true)
  })

  it('unrolls a letter link by link', () => {
    const t = started(3)
    t.toReveal()
    expect(t.view('p1').show!.links).toEqual([])
    expect(JSON.stringify(t.view('p1'))).not.toContain('in step')
    t.page()
    expect(t.view('p1').show!.links).toHaveLength(1)
    expect(JSON.stringify(t.view('p1'))).not.toContain('in step 2')
    for (const c of t.r.chains.slice(1)) expect(JSON.stringify(t.view('p1'))).not.toContain(c[0].text)
  })
})

describe('time', () => {
  it('takes drafts when it runs out, and the postman fills the gaps', () => {
    const t = started(4)
    t.hand('p1')
    t.hand('p2', 'draft')
    t.wait(PACE.normal!.write * 1000 + CLOSING - 1000)
    expect(t.r.step).toBe(0)
    t.wait(1500)
    expect(t.r.step).toBe(1)
    const first = t.r.chains.map((c) => c[0])
    expect(first.find((l) => l.by === 'p1')).toMatchObject({ text: 'p1 in step 0' })
    expect(first.find((l) => l.by === 'p2')!.auto).toBeUndefined()
    const filled = first.filter((l) => l.auto)
    expect(filled.map((l) => l.by).sort()).toEqual(['p0', 'p3'])
    for (const l of filled) expect(IDEAS as readonly string[]).toContain(l.text)
    // pictures and descriptions as well
    t.wait(PACE.normal!.draw * 1000 + 2000)
    for (const c of t.r.chains) expect(inkOk(c[1].ink)).toBe(true)
    t.wait(PACE.normal!.describe * 1000 + 2000)
    for (const c of t.r.chains) expect(FILLER_TEXTS).toContain(c[2].text)
    expect(new Set(t.r.chains.map((c) => c[2].text)).size).toBe(4)
  })

  it('ignores work for a step that is over, junk, and second thoughts after handing in', () => {
    const t = started(3)
    const old = taskKey(t.r)
    t.ids().forEach((id) => t.hand(id))
    const seq = t.s.seq
    t.do('p1', { type: 'done', key: old, text: 'too late', ink: scribble(t.rng) })
    t.do('p1', { type: 'done', key: taskKey(t.r), ink: 'x'.repeat(MAX_INK * 2) })
    t.do('p1', { type: 'done', key: taskKey(t.r), ink: '"nonsense' })
    t.do('p1', { type: 'done', key: taskKey(t.r), text: 'words, not a picture' })
    expect(t.s.seq).toBe(seq)
    t.hand('p1')
    const mine = JSON.stringify(t.r.drafts)
    t.hand('p1')
    expect(JSON.stringify(t.r.drafts)).toBe(mine)
    t.do('p1', { type: 'reopen', key: taskKey(t.r) })
    expect(t.view('p1').work!.task!.done).toBe(false)
    expect(t.view('p1').work!.task!.saved).toBe(true)
    t.hand('p1')
    expect(JSON.stringify(t.r.drafts)).not.toBe(mine)
  })

  it('lets the host close the post office early, with a moment for the phones to hand in', () => {
    const t = started(3, 1, { pace: 'none' })
    expect(t.r.endsAt).toBe(null)
    t.do('p1', { type: 'skip' })
    expect(t.r.endsAt).toBe(null)
    t.do('p0', { type: 'skip' })
    expect(t.r.step).toBe(0)
    t.hand('p2', 'draft')
    t.wait(2 * CLOSING)
    expect(t.r.step).toBe(1)
    expect(t.r.chains.map((c) => c[0]).filter((l) => !l.auto)).toHaveLength(1)
    t.do('p0', { type: 'skip' })
    t.do('p0', { type: 'skip' })
    expect(t.r.step).toBe(2)
  })

  it('gives the phones a moment when the host was asleep past the end', () => {
    const t = started(3)
    t.sleep(400_000)
    expect(t.r.step).toBe(0)
    t.hand('p1', 'draft')
    t.wait(8000 + 2 * CLOSING)
    expect(t.r.step).toBe(1)
    expect(t.r.chains.some((c) => c[0].text === 'p1 in step 0')).toBe(true)
  })
})

describe('lost phones', () => {
  it('waits a little for a phone that just dropped out, then uses its draft', () => {
    const t = started(4, 1, { pace: 'none' })
    t.hand('p3', 'draft')
    t.link('p3', false)
    for (const id of ['p0', 'p1', 'p2']) t.hand(id)
    t.wait(GRACE - 1000)
    expect(t.r.step).toBe(0)
    t.wait(2000)
    expect(t.r.step).toBe(1)
    expect(t.r.chains.map((c) => c[0].text)).toContain('p3 in step 0')
    // and does not wait again in the next step
    for (const id of ['p0', 'p1', 'p2']) t.hand(id)
    expect(t.r.step).toBe(2)
  })

  it('stops the countdown when the phone is back', () => {
    const t = started(3, 1, { pace: 'none' })
    t.link('p2', false)
    t.hand('p0')
    t.hand('p1')
    t.wait(GRACE / 2)
    t.link('p2', true)
    t.wait(GRACE * 3)
    expect(t.r.step).toBe(0)
    t.hand('p2')
    expect(t.r.step).toBe(1)
  })

  it('waits longer when everybody but the host is gone: that is a reload of the host', () => {
    const t = started(3, 1, { pace: 'none' })
    t.hand('p0')
    t.link('p1', false)
    t.link('p2', false)
    t.wait(GRACE + 5000)
    expect(t.r.step).toBe(0)
    t.wait(HOST_GRACE)
    expect(t.r.step).toBe(1)
  })

  it('goes on without players the host removed, and keeps their name on the letters', () => {
    const t = started(4, 1, { pace: 'none' })
    for (const id of ['p0', 'p1', 'p2']) t.hand(id)
    t.do('p0', { type: 'kick', target: 'p3' })
    expect(t.r.step).toBe(1)
    t.toReveal()
    expect(t.view('p1').seats.find((s) => s.id === 'p3')!.name).toBe('P3')
  })

  it('has players with impossible ids', () => {
    const t = table(3)
    t.do('__proto__', { type: 'join', name: 'X' })
    t.do('constructor', { type: 'join', name: 'Y' })
    t.do('p0', { type: 'start' })
    t.toReveal()
    while (t.r.phase === 'reveal') t.page()
    expect(t.r.awards.map((a) => a.to)).toContain('__proto__')
  })
})

describe('the reveal', () => {
  const opened = (n = 4) => {
    const t = started(n)
    t.toReveal()
    return t
  }

  it('is turned by the owner or the host, and by anybody once a page was up for long', () => {
    const t = opened()
    const owner = t.r.seats[0].id
    const [guest] = t.ids().filter((id) => id !== owner && id !== 'p0')
    t.page(guest)
    expect(t.r.show.shown).toBe(0)
    t.page(owner)
    expect(t.r.show.shown).toBe(1)
    t.page('p0')
    expect(t.r.show.shown).toBe(2)
    t.wait(PAGE_FREE)
    t.page(guest)
    expect(t.r.show.shown).toBe(3)
    if (owner !== 'p0') {
      t.link(owner, false)
      t.page(guest)
      expect(t.r.show.shown).toBe(4)
    }
  })

  it('turns one page when two people tap at the same time', () => {
    const t = opened()
    const at = pageKey(t.r, t.r.show)
    t.do('p0', { type: 'next', at })
    t.do(t.r.seats[0].id, { type: 'next', at })
    expect(t.r.show.shown).toBe(1)
  })

  it('counts one stamp per letter and player, not for yourself and not before it is open', () => {
    const t = opened()
    const like = (by: string, link: unknown, chain: unknown = 0) => t.do(by, { type: 'like', chain, link })
    t.page()
    like('p1', 0)
    expect(t.r.likes).toEqual([])
    for (let i = 0; i < 3; i++) t.page()
    const by = t.r.chains[0].map((l) => l.by)
    like(by[0], 0)
    for (const junk of [-1, 4, 1.5, '1', null, 'length', NaN]) like(by[0], junk)
    like(by[0], 1, 1)
    expect(t.r.likes).toEqual([])
    like(by[0], 1)
    like(by[0], 2)
    like(by[1], 2)
    expect(t.r.likes).toHaveLength(2)
    expect(t.view(by[0]).show!.links.map((l) => [l.likes, l.liked])).toEqual([[0, false], [0, false], [2, true], [0, false]])
    like(by[0], 2)
    expect(t.r.likes).toHaveLength(1)
  })

  it('ends with a stamp for everybody, and another round starts from there', () => {
    const t = opened(6)
    t.page()
    t.do('p0', { type: 'skip' })
    expect(t.r.show).toMatchObject({ chain: 1, shown: 0 })
    while (t.r.phase === 'reveal') t.page()
    expect(new Set(t.r.awards.map((a) => a.to)).size).toBe(6)
    expect(t.view('p1').end!.letters).toHaveLength(6)
    t.do('p1', { type: 'start' })
    expect(t.r.phase).toBe('awards')
    t.do('p0', { type: 'start' })
    expect(t.r).toMatchObject({ phase: 'work', n: 2 })
  })
})

it('gives the right prizes', () => {
  const ink = (n: number, colour = 0) => encodeInk(Array.from({ length: n }, (_, i) => ({ colour: colour ? (i % colour) : 0, size: 0, pts: [0, 0, 1000, 1000] })))
  const got = giveAwards(
    ['a', 'b', 'c', 'd'],
    [
      { owner: 'a', links: [{ by: 'a', text: 'A cow on a bike', ms: 5000 }, { by: 'b', ink: ink(20, 5), ms: 50_000 }, { by: 'c', text: 'The cow rides a bike', ms: 9000 }] },
      { owner: 'b', links: [{ by: 'b', text: 'Two ducks move house', ms: 60_000 }, { by: 'c', ink: ink(2), ms: 9000 }, { by: 'd', text: 'x', auto: true, ms: 0 }] },
    ],
    [{ to: 'c' }, { to: 'c' }, { to: 'a' }],
  )
  expect(got).toContainEqual({ to: 'c', kind: 'horn', n: 2 })
  expect(got).toContainEqual({ to: 'd', kind: 'lunch', n: 1 })
  expect(got).toContainEqual({ to: 'a', kind: 'intact', n: 1 })
  expect(got.filter((a) => a.to === 'b')).toHaveLength(1)
  expect(survived('A cow on a bike', 'Potato')).toBe(0)
})

it('has enough ideas, short enough to fit', () => {
  expect(new Set(IDEAS).size).toBe(IDEAS.length)
  expect(IDEAS.length).toBeGreaterThanOrEqual(150)
  for (const t of [...IDEAS, ...FILLER_TEXTS]) expect(t.length).toBeLessThanOrEqual(70)
})

describe('weight, with ten players who fill every sheet to the last drop', () => {
  /** A picture right at the budget. */
  const full = (rng: () => number) => {
    let ink = scribble(rng, 1, 40)
    for (let more = ink; more.length <= MAX_INK; more = `${ink}|${scribble(rng, 1, 40)}`) ink = more
    return ink
  }
  const bytes = (x: unknown) => new TextEncoder().encode(JSON.stringify(x)).length

  it('keeps the state, the views and the traffic small', () => {
    const t = table(10)
    t.do('p0', { type: 'start' })
    const size = { state: 0, quiet: 0, parcel: 0, page: 0 }
    const look = (parcel: 'parcel' | 'page' | null) => {
      size.state = Math.max(size.state, bytes(t.s))
      for (const id of t.ids()) {
        const b = bytes(game.viewFor(t.s, id))
        size[parcel ?? 'quiet'] = Math.max(size[parcel ?? 'quiet'], b)
      }
    }
    while (t.r.phase === 'work') {
      const draw = kindOf(t.r.step) === 'draw'
      const step = t.r.step
      for (const { id } of t.r.seats) {
        const what = draw ? { ink: full(t.rng) } : { text: 'ü'.repeat(100) }
        t.do(id, { type: 'draft', key: taskKey(t.r), ...what })
        look(null)
        t.do(id, { type: 'done', key: taskKey(t.r), ...what })
        look(t.r.step !== step && draw ? 'parcel' : null)
      }
    }
    while (t.r.phase === 'reveal') {
      t.page()
      look('page')
      t.do('p1', { type: 'like', chain: t.r.show.chain, link: 0 })
      if (t.r.phase === 'reveal' && t.r.likes.at(-1)?.chain === t.r.show.chain) look(null)
    }
    t.do('p3', { type: 'resend', chain: 2 })
    const letter = bytes(game.viewFor(t.s, 'p3'))
    expect(decodeInk(game.viewFor(t.s, 'p3').round!.end!.letters[2].links[1].ink!)).toBeTruthy()
    expect(game.viewFor(t.s, 'p3').round!.end!.letters[1].links[1].ink).toBeUndefined()
    console.log('bytes at most:', { ...size, letter })
    expect(size.state).toBeLessThan(800_000)
    expect(size.quiet, 'a view without new drawings').toBeLessThan(5000)
    expect(size.parcel, 'a view with one drawing to describe').toBeLessThan(MAX_INK + 3000)
    expect(size.page, 'a view with the newest link').toBeLessThan(MAX_INK + 5000)
    expect(letter, 'a whole letter for one phone').toBeLessThan(4 * MAX_INK + 20_000)
  })

  it('sends drawings once, and again only to who asks', () => {
    const t = started(4)
    t.ids().forEach((id) => t.hand(id))
    t.ids().forEach((id) => t.hand(id))
    expect(t.r.step).toBe(2)
    const [a, b] = t.ids()
    const ink = t.view(a).work!.task!.ink
    expect(inkOk(ink)).toBe(true)
    t.do(b, { type: 'draft', key: taskKey(t.r), text: 'hm' })
    expect(t.view(a).work!.task!.ink).toBeUndefined()
    t.do(a, { type: 'resend' })
    expect(t.view(a).work!.task!.ink).toBe(ink)
    expect(t.view(b).work!.task!.ink).toBeUndefined()
    t.do(b, { type: 'resend' })
    expect(t.view(b).work!.task).toMatchObject({ saved: true, draft: 'hm' })
    t.do(b, { type: 'done', key: taskKey(t.r), text: 'hm' })
    expect(t.view(a).work!.task!.ink).toBeUndefined()
  })
})
