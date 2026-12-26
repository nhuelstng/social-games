import { describe, expect, it, vi } from 'vitest'
import { idea, planFor } from './bot'
import { CREDIT, freshPlan, homeOf, OCCASION, openUp, planCost, pull, RENT, SHOP } from './day'
import { DAWN_MS, FIRST_DAY_MS, game, goalFor, OPENING_MS } from './game'
import { act, DAMAGE, drinkPrice, FINE, HARD_END, LAST_FROM, neighbours, nextTo, SPERRSTUND, step } from './night'
import { isRegular, person, REGULARS, STRANGERS } from './people'
import { GOODS, LURES, type Bar, type BzIntent, type BzState, type Guest, type NightIntent } from './types'

vi.setConfig({ testTimeout: 60_000 })
const seeded = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const bar = (o: Partial<Bar> = {}): Bar => ({
  id: 0, name: 'Test', crew: ['p0'], money: 100, stock: { helles: 30, weiss: 20, schnaps: 20, spezi: 20, leberkas: 20 }, gear: [],
  loyal: Object.fromEntries(REGULARS.map((p) => [p.id, 38])), debts: {}, plan: freshPlan(), night: null, last: null, heard: null, history: [], ...o,
})
/** An open bar with exactly these guests on stools 0, 1, 2 … and nobody else coming. */
function evening(who: (string | Partial<Guest>)[], o: Partial<Bar> = {}) {
  const b = openUp([bar(o)], 'quiet', 6, seeded(1), SPERRSTUND)[0], n = b.night!
  n.queue = []
  n.nerves = 1
  n.guests = who.map((w, i) => ({
    id: 100 + i, who: typeof w === 'string' ? w : 'post', seat: i, mood: 60, pegel: 20, tab: 0, want: null, next: 1e9, asleep: false, song: 0, ...(typeof w === 'string' ? {} : w),
  }))
  return { b, n, g: n.guests, do: (i: NightIntent, rng: () => number = () => 0.5) => act(b, i, 6, rng, null) }
}
const asks = (item: 'helles' | 'weiss' | 'schnaps') => ({ kind: 'item' as const, item, from: 0, until: 1e9 })
const after = (b: Bar, ms: number, rng = seeded(3)) => {
  for (let i = 0; i < ms / 500; i++) step(b, 6, rng)
}

describe('behind the bar', () => {
  it('serves what was asked for: the tab, the mood and the Pegel rise, the shelf empties', () => {
    const e = evening([{ want: asks('helles') }])
    expect(e.do({ type: 'serve', g: 100, item: 'helles' })).toBe(true)
    expect(e.g[0]).toMatchObject({ tab: SHOP.helles.price, want: null })
    expect(e.g[0].mood).toBeGreaterThan(60)
    expect(e.g[0].pegel).toBeGreaterThan(35)
    expect(e.b.stock.helles).toBe(29)
    expect(e.b.money, 'nobody pays before going home').toBe(100 - RENT)
    expect(e.do({ type: 'serve', g: 100, item: 'helles' }), 'nobody asked').toBe(false)
  })
  it('takes something else with a grumble, and nothing from an empty shelf', () => {
    const e = evening([{ want: asks('helles') }, { want: asks('weiss') }], { stock: { helles: 0, weiss: 1, schnaps: 0, spezi: 0, leberkas: 0 } })
    expect(e.do({ type: 'serve', g: 100, item: 'helles' })).toBe(false)
    expect(e.do({ type: 'serve', g: 100, item: 'weiss' })).toBe(true)
    expect(e.g[0].mood).toBeLessThan(60)
  })
  it('water and Leberkas bring somebody down again', () => {
    const e = evening([{ pegel: 80 }, { pegel: 80, want: asks('helles') }, { pegel: 10 }])
    expect(e.do({ type: 'serve', g: 100, item: 'wasser' })).toBe(true)
    expect(e.do({ type: 'serve', g: 101, item: 'leberkas' })).toBe(true)
    expect(e.g[0].pegel).toBeLessThan(65)
    expect(e.g[1].pegel).toBeLessThan(70)
    expect(e.do({ type: 'serve', g: 102, item: 'wasser' }), 'a sober one laughs at you').toBe(false)
  })
  it('one too many and he sleeps: the stool is blocked, half the bill is gone, a taxi too', () => {
    const e = evening([{ pegel: 90, tab: 20, want: asks('helles') }])
    e.do({ type: 'serve', g: 100, item: 'helles' })
    after(e.b, 500)
    expect(e.g[0].asleep).toBe(true)
    const before = e.b.money
    e.do({ type: 'home', g: 100 })
    expect(e.b.money).toBe(before + 12 - 8)
  })
  it('Zenz drives a sleeper home for free', () => {
    const e = evening([{ asleep: true, pegel: 100, tab: 20 }, 'zenz']), before = e.b.money
    e.do({ type: 'home', g: 100 })
    expect(e.b.money).toBe(before + 10)
  })
  it('going home merry pays better than being thrown out sober, and regulars remember', () => {
    const sober = evening([{ who: 'huber', tab: 20, mood: 70, pegel: 20 }]), merry = evening([{ who: 'huber', tab: 20, mood: 70, pegel: 60 }])
    for (const e of [sober, merry]) e.do({ type: 'home', g: 100 })
    expect(merry.b.money).toBeGreaterThan(sober.b.money)
    expect(merry.b.loyal.huber).toBeGreaterThan(sober.b.loyal.huber)
  })
  it('a Deckel is a gamble: loyalty now, the money perhaps later', () => {
    const e = evening([{ who: 'girgl', tab: 15, want: { kind: 'tab', from: 0, until: 1e9 } }])
    e.do({ type: 'answer', g: 100, yes: true })
    expect(e.b.debts.girgl).toBe(15)
    expect(e.g[0].tab).toBe(0)
    expect(e.b.loyal.girgl).toBeGreaterThan(38)
    const before = e.b.money
    e.do({ type: 'home', g: 100 }, () => 0.9)
    expect(e.b.money, 'Girgl forgot').toBe(before)
    const f = evening([{ who: 'girgl', mood: 70 }], { debts: { girgl: 15 } })
    f.n.occasion = 'payday'
    f.do({ type: 'home', g: 100 }, () => 0.9)
    expect(f.b.debts.girgl).toBeUndefined()
    expect(f.b.money).toBe(100 - RENT + 15)
  })
  it('knowing people pays: the fitting answer, whichever side it stands on', () => {
    for (const flip of [true, false]) {
      const e = evening([{ who: 'sepp', want: { kind: 'talk', line: 0, flip, from: 0, until: 1e9 } }, { who: 'kare', want: { kind: 'talk', line: 0, flip, from: 0, until: 1e9 } }])
      e.do({ type: 'answer', g: 100, yes: !flip })
      e.do({ type: 'answer', g: 101, yes: flip })
      expect(e.g[0].mood).toBeGreaterThan(60)
      expect(e.g[1].mood).toBeLessThan(60)
    }
  })
  it('Rosi always tells the truth about tomorrow; the drunk ones mix it up', () => {
    const tomorrow = { occasion: 'heat' as const, maybe: ['rain', 'heat'] as ['rain', 'heat'] }
    const ask = (who: string, pegel: number, seed: number) => {
      const e = evening([{ who, pegel, want: { kind: 'talk', line: 0, flip: false, from: 0, until: 1e9 } }])
      act(e.b, { type: 'answer', g: 100, yes: true }, 6, seeded(seed), tomorrow)
      return e.b.heard?.occasion
    }
    const seeds = Array.from({ length: 80 }, (_, i) => i)
    expect(new Set(seeds.map((s) => ask('rosi', 90, s)))).toEqual(new Set(['heat']))
    expect(new Set(seeds.map((s) => ask('sepp', 20, s)))).toEqual(new Set(['heat', undefined]))
    expect(new Set(seeds.map((s) => ask('sepp', 90, s)))).toEqual(new Set(['heat', 'rain', undefined]))
  })
  it('a round for everybody lands on one bill', () => {
    const e = evening([{ who: 'luggi', want: { kind: 'round', from: 0, until: 1e9 } }, 'sepp', 'zenz'])
    e.do({ type: 'answer', g: 100, yes: true })
    expect(e.g[0].tab).toBe(3 * SHOP.helles.price)
    expect(e.g[1].pegel).toBeGreaterThan(35)
    expect(e.g[2].pegel, 'Zenz drives').toBe(20)
  })
  it('whoever waits too long gets cross and finally leaves', () => {
    const e = evening([{ who: 'huber', mood: 20, tab: 8, want: { kind: 'item', item: 'weiss', from: 0, until: 600 } }])
    after(e.b, 1000)
    expect(e.n.guests[0]?.mood ?? 0).toBeLessThan(5)
    after(e.b, 6000)
    expect(e.n.guests).toHaveLength(0)
    expect(e.b.loyal.huber).toBeLessThan(38)
  })
})

describe('trouble', () => {
  it('stools have neighbours in their own row only', () => {
    expect(nextTo(2, 6)).toEqual([1])
    expect(nextTo(3, 6)).toEqual([4])
    expect(nextTo(4, 6)).toEqual([3, 5])
    const e = evening(['kare', 'luggi', 'sepp'])
    expect(neighbours(e.n, e.g[1], 6).map((g) => g.who)).toEqual(['kare', 'sepp'])
  })
  it('Kare and Luggi side by side, both full: that goes wrong; with the priest there far less often', () => {
    const count = (extra: string[]) =>
      Array.from({ length: 200 }, (_, s) => {
        const e = evening([{ who: 'kare', pegel: 85, next: 0 }, { who: 'luggi', pegel: 85 }, ...extra])
        step(e.b, 6, seeded(s))
        return Number(!!e.n.fight)
      }).reduce((a, x) => a + x, 0)
    const alone = count([]), blessed = count(['alois'])
    expect(alone).toBeGreaterThan(90)
    expect(blessed).toBeLessThan(alone / 2)
  })
  it('a fight can be settled with Obstler, by throwing one out, or with luck by talking', () => {
    const row = () => {
      const e = evening([{ who: 'kare', tab: 9 }, 'luggi', 'sepp'])
      e.n.fight = { a: 100, b: 101, until: 11_000 }
      return e
    }
    let e = row()
    expect(e.do({ type: 'serve', g: 100, item: 'wasser' }), 'not now').toBe(false)
    e.do({ type: 'fight', how: 'shot' })
    expect(e.n.fight).toBeNull()
    expect(e.b.stock.schnaps).toBe(18)
    e = row()
    e.do({ type: 'fight', how: 'out' })
    expect(e.n.guests.map((g) => g.who)).toEqual(['luggi', 'sepp'])
    e = row()
    e.do({ type: 'fight', how: 'calm' }, () => 0)
    expect(e.n.fight).toBeNull()
    e = row()
    e.do({ type: 'fight', how: 'calm' }, () => 0.99)
    expect(e.n.fight!.until).toBeLessThan(11_000)
    const before = e.b.money
    after(e.b, 12_000)
    expect(e.b.money).toBe(before - DAMAGE)
    expect(e.n.guests.map((g) => g.who)).toEqual(['sepp'])
  })
  it('loud after closing time brings the police, and later for a padded door', () => {
    const end = (gear: Bar['gear'], watched = false) => {
      const e = evening(Array.from({ length: 6 }, () => ({ pegel: 90, mood: 100 })), { gear })
      e.n.watched = watched
      let t = 0
      while (!e.n.closed) {
        for (const g of e.n.guests) (g.pegel = 85), (g.mood = 100)
        step(e.b, 6, seeded(1))
        t = e.n.t
      }
      return { t, closed: e.n.closed, lost: e.n.sum.lost }
    }
    const thin = end([]), thick = end(['door']), watched = end([], true)
    expect(thin).toMatchObject({ closed: 'police', lost: FINE })
    expect(thick.t).toBeGreaterThan(thin.t)
    expect(watched.t).toBeLessThan(thin.t)
  })
  it('last orders only from a certain hour; a quiet place closes by itself in the end', () => {
    const e = evening([{ tab: 10 }])
    expect(e.do({ type: 'close' })).toBe(false)
    e.n.t = LAST_FROM
    expect(e.do({ type: 'close' })).toBe(true)
    expect(e.n).toMatchObject({ closed: 'calls', guests: [] })
    expect(e.b.money).toBeGreaterThanOrEqual(100 - RENT + 10)
    const q = evening([{ pegel: 5 }])
    after(q.b, HARD_END + 1000)
    expect(q.n.closed).toBe('calls')
  })
  it('oane geht no costs extra', () => {
    expect(drinkPrice('helles', SPERRSTUND)).toBeGreaterThan(drinkPrice('helles', SPERRSTUND - 1))
  })
})

describe('the day', () => {
  it('a lure, a rumour and a TV move people', () => {
    const b = bar()
    expect(pull({ ...b, plan: { ...b.plan, lure: 'cards' } }, 'sepp', 'quiet', false)).toBeGreaterThan(pull(b, 'sepp', 'quiet', false))
    expect(pull(b, 'sepp', 'quiet', true)).toBeLessThan(pull(b, 'sepp', 'quiet', false))
    expect(pull({ ...b, gear: ['tv'] }, 'sepp', 'football', false)).toBeGreaterThan(pull(b, 'sepp', 'football', false))
  })
  it('sends Kare where he was sent, and every regular sits in one place only', () => {
    for (let s = 0; s < 40; s++) {
      const bars = [bar({ plan: { ...freshPlan(), trick: { kind: 'send', target: 2 } } }), bar({ id: 1 }), bar({ id: 2 })]
      const open = openUp(bars, 'quiet', 6, seeded(s), SPERRSTUND), all = open.flatMap((b) => b.night!.queue.map((q) => q.who)).filter(isRegular)
      expect(new Set(all).size).toBe(all.length)
      expect(open[2].night!.queue.some((q) => q.who === 'kare')).toBe(true)
      for (const b of open) expect(b.night!.queue.length).toBeGreaterThan(3)
    }
  })
  it('somebody is at home only where they like it best, and well enough', () => {
    const a = bar(), b = bar({ id: 1, loyal: { ...a.loyal, sepp: 60, gerda: 45 } })
    expect(homeOf([a, b], 'sepp')).toBe(1)
    expect(homeOf([a, b], 'gerda')).toBeNull()
  })
  it('the computer never plans more than it can pay', () => {
    for (let s = 0; s < 200; s++) {
      const rng = seeded(s), b = bar({ money: Math.floor(rng() * 300) - 60, stock: { helles: 0, weiss: 0, schnaps: 0, spezi: 0, leberkas: 0 } })
      expect(planCost(planFor(b, [1, 2], ['heat', 'rain'], 6, rng))).toBeLessThanOrEqual(Math.max(0, b.money + CREDIT))
    }
  })
  it('people, lures and lines fit together', () => {
    const ids = new Set(REGULARS.map((p) => p.id))
    expect(new Set([...REGULARS, ...STRANGERS].map((p) => p.id)).size).toBe(REGULARS.length + STRANGERS.length)
    for (const p of REGULARS) {
      expect(p.lines.length, p.id).toBeGreaterThanOrEqual(3)
      for (const x of [...p.friends, ...p.foes]) expect(ids, `${p.id} → ${x}`).toContain(x)
      for (const l of p.lines) expect(l.right).not.toBe(l.wrong)
      expect(person(p.id)).toBe(p)
    }
    for (const l of LURES) if (l !== 'none') expect(REGULARS.some((p) => p.lures.includes(l)), l).toBe(true)
  })
})

/** A whole room on a fake clock. */
function room(names: string[], settings: object = {}, seed = 5) {
  const rng = seeded(seed)
  let now = 1e6, s: BzState = game.createRoom('ABCD', 'p0', names[0])
  const say = (by: string, i: BzIntent | { type: 'join'; name: string }) => void (s = game.reduce(s, { type: 'intent', by, intent: i }, { now, rng }))
  const link = (id: string, connected: boolean) => void (s = game.reduce(s, { type: 'connection', playerId: id, connected }, { now, rng }))
  const wait = (ms: number) => {
    for (let t = 0; t < ms; t += 500) (now += 500), (s = game.reduce(s, { type: 'tick' }, { now, rng }))
  }
  names.slice(1).forEach((n, i) => say(`p${i + 1}`, { type: 'join', name: n }))
  say('p0', { type: 'settings', settings })
  say('p0', { type: 'start' })
  return { say, link, wait, view: (id: string) => game.viewFor(s, id).run!, get r() { return s.run! }, get s() { return s } }
}

describe('a week', () => {
  it('goes from day to night when everybody is ready, and to the final after the last night', () => {
    const t = room(['A', 'B'], { nights: 3, bots: 0 })
    expect(t.r.bars.map((b) => b.crew)).toEqual([['p0'], ['p1']])
    for (let d = 1; d <= 3; d++) {
      expect(t.r).toMatchObject({ day: d, phase: 'day' })
      t.say('p0', { type: 'ready', on: true })
      expect(t.r.phase).toBe('day')
      t.say('p1', { type: 'ready', on: true })
      expect(t.r.phase).toBe('night')
      t.wait(OPENING_MS + LAST_FROM + 1000)
      for (const p of ['p0', 'p1']) t.say(p, { type: 'close' })
      expect(t.r.bars.every((b) => b.night!.closed)).toBe(true)
      t.wait(DAWN_MS + 1000)
    }
    expect(t.r.phase).toBe('final')
    expect(t.r.final!.rows).toHaveLength(2)
    expect(t.r.final!.rows[0].worth).toBeGreaterThanOrEqual(t.r.final!.rows[1].worth)
  })
  it('opens when the day is over, ready or not', () => {
    const t = room(['A', 'B'], { bots: 0 })
    t.wait(FIRST_DAY_MS + 500)
    expect(t.r.phase).toBe('night')
  })
  it('pays for the plan, not a cent beyond the credit', () => {
    const t = room(['A'], { bots: 1 })
    const buy = (n: number) => t.say('p0', { type: 'buy', good: 'helles', n })
    buy(4)
    expect(t.r.bars[0].plan.buy.helles).toBe(4)
    t.say('p0', { type: 'gear', gear: 'jukebox' })
    expect(t.r.bars[0].plan.gear, 'too much').toBeNull()
    const had = t.r.bars[0]
    t.say('p0', { type: 'ready', on: true })
    expect(t.r.bars[0].money).toBe(had.money - 4 * SHOP.helles.cost - RENT)
    expect(t.r.bars[0].stock.helles).toBe(had.stock.helles + 48)
  })
  it('keeps the evening, the neighbour and the others’ plans secret', () => {
    const t = room(['A', 'B'], { bots: 0 })
    t.say('p1', { type: 'trick', trick: 'report', target: 0 })
    let v = t.view('p0')
    expect(v.occasion).toBeNull()
    expect(v).not.toHaveProperty('next')
    expect(v).not.toHaveProperty('bars')
    expect(v.maybe).toContain(t.r.occasion)
    expect(JSON.stringify(v)).not.toContain('"report"')
    for (const p of ['p0', 'p1']) t.say(p, { type: 'ready', on: true })
    v = t.view('p0')
    expect(OCCASION).toHaveProperty(v.occasion!)
    expect(t.r.bars[0].night!.watched).toBe(true)
    expect(v.bar!.night).toMatchObject({ watched: false, queue: [], nerves: 1 })
    t.wait(HARD_END + OPENING_MS + DAWN_MS + 2000)
    expect(t.view('p0').bar!.last!.trick[0]).toMatch(/neighbour/)
  })
  it('one crew stands behind one bar: anybody serves, newcomers get an apron, all have to be ready', () => {
    const t = room(['A', 'B', 'C'], { mode: 'crew' })
    expect(t.r.bars.map((b) => b.crew)).toEqual([['p0', 'p1', 'p2'], []])
    expect(t.r.stools).toBe(8)
    t.say('late', { type: 'join', name: 'L' })
    expect(t.r.bars[0].crew).toContain('late')
    for (const p of ['p0', 'p1', 'p2']) t.say(p, { type: 'ready', on: true })
    expect(t.r.phase).toBe('day')
    t.link('late', false)
    expect(t.r.phase).toBe('night')
    t.wait(8000)
    const door = t.r.bars[0].night!.guests.find((g) => g.seat < 0)!
    t.say('p2', { type: 'seat', g: door.id, seat: 5 })
    expect(t.r.bars[0].night!.guests.find((g) => g.id === door.id)!.seat).toBe(5)
  })
  it('somebody who drops out loses nothing: the computer pours meanwhile', () => {
    const t = room(['A', 'B'], { bots: 0 })
    t.link('p1', false)
    t.say('p0', { type: 'ready', on: true })
    t.wait(OPENING_MS + HARD_END + 1000)
    const [idle, tended] = t.r.bars.map((b) => b.night!.sum.taken)
    expect(tended).toBeGreaterThan(60)
    expect(tended).toBeGreaterThan(idle)
  })
  it('the crew’s goal is within reach of the computer, but not a gift', () => {
    const worth = Array.from({ length: 12 }, (_, i) => {
      const t = room(['A'], { mode: 'crew', nights: 3 }, i)
      t.link('p0', false)
      t.wait(FIRST_DAY_MS + 3 * (HARD_END + 60_000 + 10_000))
      return t.r.final!.rows.find((x) => x.bar === 0)!.worth
    })
    const mean = worth.reduce((a, x) => a + x, 0) / worth.length, goal = goalFor(3, 6)
    expect(goal).toBeLessThan(mean)
    expect(goal).toBeGreaterThan(mean * 0.65)
  })
  it('judgement beats pouring for everybody', () => {
    const night = (careful: boolean) =>
      Array.from({ length: 60 }, (_, s) => {
        const rng = seeded(s), b = openUp([bar({ money: 0 }), bar({ id: 1 })], 'quiet', 6, rng, SPERRSTUND)[0], n = b.night!
        while (!n.closed) {
          step(b, 6, rng)
          let i = n.closed ? null : idea(b, 6, rng)
          if (!careful) {
            if (i?.type === 'close') i = null
            const g = n.guests.find((x) => x.want?.kind === 'item')
            if (g?.want?.kind === 'item' && i?.type !== 'fight' && i?.type !== 'seat') i = { type: 'serve', g: g.id, item: g.want.item }
          }
          if (i && rng() < 0.65) act(b, i, 6, rng, null)
        }
        return b.money
      }).reduce((a, x) => a + x, 0) / 60
    expect(night(true)).toBeGreaterThan(night(false) * 1.15)
  })
  it('has something in every crate', () => {
    for (const g of GOODS) expect(SHOP[g].n * SHOP[g].price).toBeGreaterThan(SHOP[g].cost * 1.5)
  })
})
