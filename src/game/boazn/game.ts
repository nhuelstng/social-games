// Oane geht no: a week behind the bar of a Boazn.
//
// A bar has a crew. In `rivals` every player has their own, and they fight over the
// same twelve regulars; in `crew` all stand behind one, against the rent and a lounge
// run by the computer. The rules of a night are the same in both.
//
// Phases: day (everybody plans in secret) → night (live, half a second at a time) → day … → final.
// The host's tick drives the nights. A bar nobody stands behind is tended by the computer.
import { defineParty, onlineIds, shuffle, type Env, type PlayerId } from '../party/party'
import { planFor, tend } from './bot'
import { affordable, CREDIT, drawOccasion, freshPlan, GEARS, isRegular, LURE, MAX_PACKS, openUp, planCost, regularsOf, SHOP, TRICK } from './day'
import { act, SPERRSTUND, STEP, step } from './night'
import { REGULARS } from './people'
import { type Bar, type BzIntent, type BzSettings, type BzState, type BzView, type Final, type NightIntent, type Run, type RunView } from './types'


export const MIN = 1
export const MAX = 6
export const NIGHTS = [3, 5, 7] as const
export const BOTS = [0, 1, 2, 3] as const
export const DAY_MS = 60_000
export const FIRST_DAY_MS = 90_000
/** Between the last closing door and the next morning. */
export const DAWN_MS = 5000
export const OPENING_MS = 2500
/** What a regular who calls your place home is worth in the end. */
export const REGULAR_EURO = 40
export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
/** The last night is always a Sunday. */
export const dayName = (r: { nights: number; day: number }) => DAYS[7 - r.nights + r.day - 1]

const NAMES = ['Zum Blauen Eck', 'Bei Traudl', 'Zur letzten Halben', 'Stüberl 48', 'Zum schiefen Hirschen', 'Beim Wastl', 'Pilsstube Venezia', 'Zur Endhaltestelle']
const LOUNGE = 'Sprizz Lounge'

/** For the crew: what a place like this has to be worth by Sunday. */
export const goalFor = (nights: number, stools: number) => Math.round(((130 + nights * 95) * (stools / 6)) / 10) * 10
export const stoolsFor = (mode: string, people: number) => (mode === 'crew' ? (people > 4 ? 10 : people > 2 ? 8 : 6) : 6)

function makeBar(id: number, name: string, crew: PlayerId[], rng: () => number, stools: number, bars: number): Bar {
  const loyal: Record<string, number> = {}
  for (const p of REGULARS) loyal[p.id] = 20 + Math.floor(rng() * 16)
  // Everybody starts with somebody who already likes it there.
  REGULARS.forEach((p, i) => i % bars === id && i < bars * 2 && (loyal[p.id] = 45))
  const k = stools / 6
  return {
    id, name, crew, money: Math.round(70 * k), gear: [], loyal, debts: {}, plan: freshPlan(), night: null, last: null, heard: null, history: [],
    stock: { helles: Math.round(10 * k), weiss: Math.round(5 * k), schnaps: Math.round(5 * k), spezi: 3, leberkas: 2 },
  }
}

function start(s: BzState, env: Env): BzState {
  const ids = onlineIds(s), { mode, nights } = s.settings, rng = env.rng, stools = stoolsFor(mode, ids.length)
  const names = shuffle(NAMES, rng)
  // Alone on the street would be no contest.
  const bots = mode === 'crew' ? 1 : Math.min(MAX - ids.length, Math.max(s.settings.bots, ids.length < 2 ? 1 : 0))
  const crews = mode === 'crew' ? [ids, []] : [...ids.map((id) => [id]), ...Array.from({ length: bots }, () => [])]
  const first = drawOccasion(rng)
  const run: Run = {
    n: s.games + 1, mode, nights, day: 1, phase: 'day', startAt: env.now, endsAt: env.now + FIRST_DAY_MS, stools,
    bars: crews.map((c, i) => makeBar(i, mode === 'crew' && i ? LOUNGE : names[i], c, rng, stools, crews.length)),
    ...first, next: drawOccasion(rng, first.occasion), final: null,
  }
  return { ...s, games: s.games + 1, run }
}

const awake = (s: BzState, b: Bar) => b.crew.filter((id) => s.players.some((p) => p.id === id && p.connected))

function open(s: BzState, env: Env): BzState {
  const r = s.run!
  const planned = r.bars.map((b) =>
    awake(s, b).length || (b.crew.length && planCost(b.plan) > 0) ? b : { ...b, plan: planFor(b, r.bars.filter((x) => x.id !== b.id).map((x) => x.id), r.maybe, r.stools, env.rng) },
  )
  return { ...s, run: { ...r, phase: 'night', startAt: env.now + OPENING_MS, endsAt: 0, bars: openUp(planned, r.occasion, r.stools, env.rng, SPERRSTUND) } }
}

export const TOLD: Record<string, string> = {
  rumour: 'Somebody said you water down the beer.',
  report: 'Somebody had a word with the neighbour.',
  send: 'Somebody sent you Kare.',
}
function morning(s: BzState, env: Env): BzState {
  const r = s.run!
  const bars = r.bars.map((b): Bar => {
    const n = b.night!
    const told = r.bars.filter((x) => x.plan.trick?.target === b.id).map((x) => TOLD[x.plan.trick!.kind])
    // What didn't sell is dry by tomorrow.
    return {
      ...b, night: null, plan: freshPlan(), history: [...b.history, b.money], stock: { ...b.stock, leberkas: Math.floor(b.stock.leberkas / 2) },
      last: { ...n.sum, closed: n.closed ?? 'calls', occasion: n.occasion, trick: [...new Set(told)] },
    }
  })
  if (r.day >= r.nights) return { ...s, run: { ...r, bars, phase: 'final', endsAt: 0, final: count(r, bars) } }
  return { ...s, run: { ...r, bars, day: r.day + 1, phase: 'day', startAt: env.now, endsAt: env.now + DAY_MS, ...r.next, next: drawOccasion(env.rng, r.next.occasion) } }
}
function count(r: Run, bars: Bar[]): Final {
  const rows = bars.map((b) => {
    const debts = Object.values(b.debts).reduce((a, x) => a + x, 0), regulars = regularsOf(bars, b.id)
    return { bar: b.id, money: b.money, debts, regulars, worth: b.money + Math.floor(debts / 2) + regulars.length * REGULAR_EURO }
  })
  return { rows: rows.sort((a, b) => b.worth - a.worth), goal: r.mode === 'crew' ? goalFor(r.nights, r.stools) : null }
}

/** Lets the nights catch up with the clock. */
function live(s: BzState, env: Env): BzState {
  const r = s.run!, due = env.now - r.startAt
  const behind = (b: Bar) => !b.night!.closed && b.night!.t + STEP <= due
  if (!r.bars.some(behind)) {
    if (r.bars.some((b) => !b.night!.closed)) return s
    if (!r.endsAt) return { ...s, run: { ...r, endsAt: env.now + DAWN_MS } }
    return env.now >= r.endsAt ? morning(s, env) : s
  }
  const tomorrow = r.day < r.nights ? r.next : null
  const bars = r.bars.map((b) => {
    if (!behind(b)) return b
    const c = structuredClone(b), alone = !awake(s, b).length
    // After a long sleep of the host's phone, don't race through the whole night.
    for (let k = 0; k < 6 && !c.night!.closed && c.night!.t + STEP <= due; k++) {
      step(c, r.stools, env.rng)
      if (alone) tend(c, r.stools, env.rng, 0.62 * (r.stools / 6), tomorrow)
    }
    return c
  })
  const max = Math.max(...bars.filter((b) => !b.night!.closed).map((b) => due - b.night!.t), 0)
  return { ...s, run: { ...r, bars, startAt: max > 3000 ? r.startAt + max : r.startAt } }
}

const patch = (s: BzState, id: number, f: (b: Bar) => Bar): BzState => ({ ...s, run: { ...s.run!, bars: s.run!.bars.map((b) => (b.id === id ? f(b) : b)) } })
const ready = (s: BzState) => s.run!.bars.every((b) => awake(s, b).every((id) => b.plan.ready.includes(id)))
const isIn = <T extends string>(x: unknown, all: Record<T, unknown>): x is T => typeof x === 'string' && Object.hasOwn(all, x)

function byDay(s: BzState, by: PlayerId, bar: Bar, i: BzIntent, env: Env): BzState {
  if (i.type === 'ready') {
    if (typeof i.on !== 'boolean' || bar.plan.ready.includes(by) === i.on) return s
    const next = patch(s, bar.id, (b) => ({ ...b, plan: { ...b.plan, ready: i.on ? [...b.plan.ready, by] : b.plan.ready.filter((x) => x !== by) } }))
    return ready(next) ? open(next, env) : next
  }
  const p = { ...bar.plan }
  if (i.type === 'buy') {
    if (!isIn(i.good, SHOP) || !Number.isInteger(i.n) || i.n < 0 || i.n > MAX_PACKS || p.buy[i.good] === i.n) return s
    p.buy = { ...p.buy, [i.good]: i.n }
  } else if (i.type === 'gear') {
    if (i.gear !== null && (!isIn(i.gear, GEARS) || bar.gear.includes(i.gear))) return s
    p.gear = i.gear
  } else if (i.type === 'lure') {
    if (!isIn(i.lure, LURE)) return s
    p.lure = i.lure
  } else if (i.type === 'trick') {
    if (i.trick !== null && (!isIn(i.trick, TRICK) || i.target === bar.id || !s.run!.bars.some((b) => b.id === i.target))) return s
    p.trick = i.trick && { kind: i.trick, target: i.target }
  } else return s
  // Cheaper is always fine, even deep in debt.
  if (!affordable(bar, p) && planCost(p) > planCost(bar.plan)) return s
  return patch(s, bar.id, (b) => ({ ...b, plan: p }))
}

function settings(s: BzState, x: unknown): BzState {
  const n = (typeof x === 'object' && x ? x : {}) as Partial<BzSettings>, o = { ...s.settings }
  if (n.mode === 'rivals' || n.mode === 'crew') o.mode = n.mode
  if (NIGHTS.includes(n.nights as 3)) o.nights = n.nights!
  if (BOTS.includes(n.bots as 0)) o.bots = n.bots!
  return { ...s, settings: o }
}

export const game = defineParty<BzState, BzView, BzIntent>({
  id: 'boazn',
  min: MIN,
  max: MAX,
  create: () => ({ settings: { mode: 'rivals', nights: 3, bots: 1 }, run: null, games: 0 }),
  intent: (s, by, i, env) => {
    const r = s.run, host = by === s.hostId
    if (i.type === 'settings') return host && !r ? settings(s, i.settings) : s
    if (i.type === 'start') return host && (!r || r.phase === 'final') ? start(s, env) : s
    if (i.type === 'lobby') return host && r?.phase === 'final' ? { ...s, run: null } : s
    if (!r || r.phase === 'final') return s
    if (i.type === 'skip') return host && r.phase === 'day' ? open(s, env) : s
    const bar = r.bars.find((b) => b.crew.includes(by))
    if (!bar) return s
    if (r.phase === 'day') return byDay(s, by, bar, i, env)
    if (env.now < r.startAt) return s
    const c = structuredClone(bar)
    return act(c, i as NightIntent, r.stools, env.rng, r.day < r.nights ? r.next : null) ? patch(s, bar.id, () => c) : s
  },
  tick: (s, env) => {
    const r = s.run
    if (!r || r.phase === 'final') return s
    if (r.phase === 'day') return env.now >= r.endsAt ? open(s, env) : s
    return live(s, env)
  },
  inRound: (s, id) => !!s.run && s.run.phase !== 'final' && s.run.bars.some((b) => b.crew.includes(id)),
  removed: (s, id) =>
    s.run ? { ...s, run: { ...s.run, bars: s.run.bars.map((b) => ({ ...b, crew: b.crew.filter((x) => x !== id), plan: { ...b.plan, ready: b.plan.ready.filter((x) => x !== id) } })) } } : s,
  roster: (s, env) => {
    let r = s.run
    if (!r || r.phase === 'final') return s
    if (r.mode === 'crew') {
      // There is always a spare apron.
      const extra = s.players.map((p) => p.id).filter((id) => !r!.bars[0].crew.includes(id))
      if (extra.length) r = { ...r, bars: r.bars.map((b, i) => (i ? b : { ...b, crew: [...b.crew, ...extra] })) }
    }
    const next = r === s.run ? s : { ...s, run: r }
    return r.phase === 'day' && onlineIds(next).length && ready(next) && r.bars.some((b) => b.plan.ready.length) ? open(next, env) : next
  },
  view: (s, me) => {
    const r = s.run
    if (!r) return { settings: s.settings, run: null }
    const { bars, occasion, next: _, ...rest } = r
    const run: RunView = {
      ...rest,
      occasion: r.phase === 'day' ? null : occasion,
      bar: bars.find((b) => b.crew.includes(me)) ?? null,
      street: bars.map((b) => ({
        id: b.id, name: b.name, crew: b.crew, money: b.money, gear: b.gear, regulars: regularsOf(bars, b.id),
        ready: awake(s, b).every((id) => b.plan.ready.includes(id)),
        open: b.night && { guests: b.night.guests.length, noise: Math.round(b.night.noise), closed: b.night.closed },
      })),
    }
    // Reported or not, that is for the landlord to find out.
    if (run.bar?.night) run.bar = { ...run.bar, night: { ...run.bar.night, watched: false, nerves: 1, sent: false, queue: [] } }
    return { settings: s.settings, run }
  },
})
export { CREDIT, isRegular }
