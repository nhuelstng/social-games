// Kuchlchaos: a kitchen on Oktoberfest Saturday, everybody against the clock.
//
// Every phone is a workstation: a panel of absurd controls (controls.ts) and a
// slip with an order. The thing the slip asks for is mostly on somebody else's
// panel, and nothing on the screen says whose, so it has to be shouted.
//
// Phases of a run: break → shift → break → shift … → report.
// - break: panels are dealt, what's new is explained, everybody can say "ready".
// - shift: each player online always has one open order. Done in time = progress
//   towards the goal; run out, or touching what nobody ordered = the mood falls.
//   Goal reached: next shift, faster and with new panels. Mood gone: report.
// - From shift 2 on things happen to the whole kitchen (`Happening`). Most of
//   them stop the slips' clocks: nobody loses an order to the brass band.
//
// An order can always be done: its control belongs to someone online, has no other
// open order, and doesn't already stand where it should. If its owner drops out the
// slip is replaced and costs nothing.
//
// Touches are handled the moment they arrive; only running out waits for the
// tick (or a phone's `nudge`), and even then `GRACE` ms late, because the order
// may be done and the news still on its way.
import { defineParty, onlineIds, pick, shuffle, type Env, type PlayerId } from '../party/party'
import { CONTROLS, confusable, ctlOf, isSet, type Ctl } from './controls'
import type {
  KcSettings, Speech,
  Award, AwardKey, Best, Control, Echo, Happening, KcIntent, KcState, KcView, Kind, Order, Pace, Run, RunView, Seat, SlipEnd, Stats,
} from './types'

export const MIN = 2
export const MAX = 8
export const PACES: Pace[] = ['gentle', 'regular', 'wiesn']
const SPEECH: Speech[] = ['en', 'de', 'bar']

const BREAK_MS = 25_000
const FIRST_BREAK_MS = 30_000
/** 3-2-1. */
export const COUNTDOWN_MS = 3_400
/** A slip counts this much longer than its bar: the wire takes time as well. */
export const GRACE = 250
/** Time between two slips on the same rail; the phone shows "done" meanwhile. */
const GAP = 600
/** This long after an order was closed, its control may be touched for free. */
const LATE = 1_800

/** What the health inspector looks at. He tells one player; that one has to tell everybody. */
export const INSPECTIONS: { name: string; steps: string[] }[] = [
  { name: 'Hairnet', steps: ['Loose', 'Snug', 'Tight', 'Medieval'] },
  { name: 'Smile', steps: ['None', 'Polite', 'Proud', 'Suspicious'] },
  { name: 'Dirndl bow', steps: ['Left', 'Right', 'Middle', 'Missing'] },
  { name: 'Sleeves', steps: ['Down', 'Rolled', 'Torn off', 'Whose?'] },
  { name: 'Freezer', steps: ['Cool', 'Icy', 'Arctic', 'Penguins'] },
]

// ---------- how hard it is ----------

const PACE: Record<Pace, number> = { gentle: 1.3, regular: 1, wiesn: 0.82 }

/** Everything that depends on the shift and the number of cooks. Tuned with crew.ts. */
export function shiftPlan(shift: number, crew: number, pace: Pace) {
  const n = Math.max(1, crew)
  // More voices at once mean more has to be said twice; two players do half of everything each.
  const noise = 0.77 + 0.07 * (n - 2)
  return {
    /** Time on a slip. */
    ms: Math.round((3_400 * 0.97 ** (shift - 1) + 13_600 * 0.77 ** (shift - 1)) * noise * PACE[pace]),
    goal: Math.round(n * (4.5 + 0.8 * Math.min(shift, 7))),
    panel: shift <= 1 ? 4 : shift <= 3 ? 5 : 6,
    /** How often an order is for the own panel. With two there would otherwise be no surprise at all. */
    own: n <= 1 ? 1 : n === 2 ? 0.3 : n === 3 ? 0.18 : 0.12,
    /** A table of two may miss about four slips in a row, one of eight about eight. */
    miss: 34 / (n + 0.6) ** 0.62,
    gain: 5 / (n + 1),
    /** Dear enough that hitting everything at random doesn't get a crew through the first shift. */
    fumble: 3.5,
    /** Happenings per shift. */
    events: shift < 2 ? 0 : shift < 4 ? 1 : shift < 6 ? 2 : 3,
    eventMiss: 14,
    eventGain: 8,
    eventMs: Math.max(8_000, Math.round((14_500 - 700 * shift) * PACE[pace])),
  }
}

const planOf = (s: KcState, r: Run) => shiftPlan(r.shift, r.crew, s.settings.pace)

const BASE_KINDS: Kind[] = ['prosit', 'band', 'shake']
const LATER_KINDS: Kind[] = ['steam', 'inspector', 'swap', 'whisper']
/** Slips stop while everybody is busy with this. With steam they don't: that's the point of it. */
const FREEZES: Record<Kind, boolean> = { prosit: true, band: true, shake: true, inspector: true, swap: true, steam: false, whisper: false }

/** The happening that has its first appearance in this shift. */
const newsOf = (r: Run): Kind | null => r.kinds[r.shift - 2] ?? null

// ---------- dealing ----------

const noStats = (): Stats => ({ hands: 0, own: 0, voice: 0, wind: 0, fumbles: 0, fastest: 0, closest: 0, tuba: 0 })
const newSeat = (id: PlayerId): Seat => ({
  id, panel: [], order: null, slip: null, hand: null, ack: 0, oops: 0, ready: false, stats: noStats(),
})

/**
 * Panels for these players that go with what is already on the table: no two names that
 * could be mistaken for each other, no panel with three of a kind, and preferably
 * nothing from the shift before (`stale`).
 */
function deal(r: Run, ids: PlayerId[], size: number, stale: Set<string>, env: Env): Run {
  let nextId = r.nextId
  const table = r.seats.flatMap((x) => x.panel.map((c) => ctlOf(c.key)))
  const mixed = shuffle(CONTROLS, env.rng)
  const pool = [...mixed.filter((c) => !stale.has(c.key)), ...mixed.filter((c) => stale.has(c.key))]
  const panels = new Map<PlayerId, Ctl[]>(ids.map((id) => [id, []]))
  // One each in turn, so nobody is left with what the others didn't want.
  for (let slot = 0; slot < size; slot++) {
    for (const mine of panels.values()) {
      const kinds = (k: Ctl) => mine.filter((c) => c.kind === k.kind).length
      const free = (c: Ctl) => !table.some((x) => x.key === c.key || confusable(x, c))
      const settings = mine.filter(isSet).length
      const fits = (c: Ctl) => {
        // At least a third to set and a third to press, and as many different kinds as possible.
        const third = Math.floor(size / 3)
        const left = size - mine.length
        if (settings < third && left <= third - settings && !isSet(c)) return false
        const pressed = mine.length - settings
        return !(pressed < third && left <= third - pressed && isSet(c))
      }
      const twin = (c: Ctl) => mine.some((x) => x.pic === c.pic)
      const c =
        pool.find((c) => kinds(c) === 0 && !twin(c) && fits(c) && free(c)) ??
        pool.find((c) => kinds(c) < 2 && !twin(c) && free(c)) ??
        pool.find(free)
      if (!c) continue
      mine.push(c)
      table.push(c)
    }
  }
  const seats = r.seats.map((x): Seat => {
    const mine = panels.get(x.id)
    if (!mine) return x
    const panel = mine.map((c): Control => ({ id: nextId++, key: c.key, v: isSet(c) ? Math.floor(env.rng() * c.steps.length) : 0, t: 0 }))
    return { ...x, panel, order: null, slip: null, hand: null, ready: false }
  })
  return { ...r, seats, nextId }
}

function toBreak(s: KcState, r: Run, shift: number, env: Env): KcState {
  const ids = onlineIds(s)
  const stale = new Set(r.seats.flatMap((x) => x.panel.map((c) => c.key)))
  const seats = [
    ...r.seats.map((x): Seat => ({ ...x, panel: [], order: null, slip: null, hand: null, ready: false })),
    ...ids.filter((id) => !r.seats.some((x) => x.id === id)).map(newSeat),
  ]
  const next: Run = {
    ...r, phase: 'break', shift, seats, startsAt: env.now + (shift === 1 ? FIRST_BREAK_MS : BREAK_MS),
    crew: ids.length, goal: 0, done: 0, mood: 100, plan: [], event: null, echo: null,
  }
  const plan = planOf(s, next)
  return { ...s, run: deal({ ...next, goal: plan.goal }, ids, plan.panel, stale, env) }
}

function toShift(s: KcState, r: Run, env: Env): KcState {
  // Whoever got a panel but has left meanwhile doesn't count.
  const crew = Math.max(1, r.seats.filter((x) => x.panel.length && onlineIds(s).includes(x.id)).length)
  const base: Run = { ...r, phase: 'shift', crew }
  const plan = planOf(s, base)
  // The new one first; after that anything they already know.
  const known = r.kinds.slice(0, Math.max(0, r.shift - 1))
  const news = newsOf(r)
  const kinds: Kind[] = []
  for (let i = 0; i < plan.events; i++) {
    const choice = known.filter((k) => !kinds.includes(k))
    kinds.push(i === 0 && news ? news : pick(choice.length ? choice : known, env.rng))
  }
  const events = kinds.map((kind, i) => ({ kind, at: Math.round((plan.goal * (i + 0.7)) / (kinds.length + 0.5)) }))
  return { ...s, run: { ...base, goal: plan.goal, plan: events } }
}

// ---------- orders ----------

const seatOf = (r: Run, id: PlayerId) => r.seats.find((x) => x.id === id)
const patchSeat = (r: Run, id: PlayerId, patch: Partial<Seat>): Run => ({
  ...r, seats: r.seats.map((x) => (x.id === id ? { ...x, ...patch } : x)),
})
const patchControl = (r: Run, ctl: number, patch: Partial<Control>): Run => ({
  ...r,
  seats: r.seats.map((x) =>
    x.panel.some((c) => c.id === ctl) ? { ...x, panel: x.panel.map((c) => (c.id === ctl ? { ...c, ...patch } : c)) } : x,
  ),
})
const cap = (mood: number) => Math.max(0, Math.min(100, Math.round(mood * 10) / 10))

/** Take a slip off the rail. The next one follows by itself (`fill`). */
function close(r: Run, holder: Seat, end: SlipEnd, env: Env): Run {
  const o = holder.order!
  return patchControl(patchSeat(r, holder.id, { order: null, slip: { id: o.id, end } }), o.ctl, { t: env.now })
}

/** Everybody online who has a panel and no slip gets one. */
function fill(s: KcState, r: Run, env: Env): Run {
  const online = onlineIds(s)
  const working = r.seats.filter((x) => x.panel.length && online.includes(x.id))
  const plan = planOf(s, r)
  let next = r
  for (const me of working) {
    if (me.order) continue
    const wanted = next.seats.flatMap((x) => (x.order ? [x.order.ctl] : []))
    // What was wanted a moment ago is not wanted again right away, if there's a choice.
    const free = (x: Seat) => {
      const open = x.panel.filter((c) => !wanted.includes(c.id))
      const rested = open.filter((c) => env.now - c.t > 6_000)
      return rested.length ? rested : open
    }
    const busy = (x: Seat) => x.panel.filter((c) => wanted.includes(c.id)).length
    const others = working.filter((x) => x.id !== me.id && free(x).length)
    let owner: Seat | undefined
    if (free(me).length && (!others.length || env.rng() < plan.own)) owner = me
    else if (others.length) {
      // Fewer slips for those who already have their hands full.
      const least = Math.min(...others.map(busy))
      owner = pick(others.filter((x) => busy(x) <= least + (env.rng() < 0.25 ? 1 : 0)), env.rng)
    }
    if (!owner) continue
    const c = pick(free(seatOf(next, owner.id)!), env.rng)
    const steps = ctlOf(c.key).steps.length
    // Any setting but the one it has.
    const want = steps ? (c.v + 1 + Math.floor(env.rng() * (steps - 1))) % steps : 0
    const from = env.now + GAP
    const order: Order = { id: next.nextId, ctl: c.id, want, from, until: from + plan.ms }
    next = { ...patchSeat(next, me.id, { order }), nextId: next.nextId + 1 }
  }
  return next
}

const slower = (a: number, b: number) => (a === 0 ? b : Math.min(a, b))

/** Somebody used a control on their panel. */
function use(s: KcState, r: Run, by: PlayerId, ctl: number, v: number, n: number, env: Env): KcState {
  const me = seatOf(r, by)
  const c = me?.panel.find((c) => c.id === ctl)
  if (!me || !Number.isSafeInteger(n) || n <= me.ack) return s
  if (!c) return { ...s, run: patchSeat(r, by, { ack: n }) } // from a panel that has been cleared away
  const def = ctlOf(c.key)
  if (isSet(def) && !(Number.isInteger(v) && v >= 0 && v < def.steps.length)) return s
  const value = isSet(def) ? v : 0
  if (isSet(def) && value === c.v) return { ...s, run: patchSeat(r, by, { ack: n }) }

  const plan = planOf(s, r)
  const holder = r.seats.find((x) => x.order?.ctl === ctl)
  const hand = (ok: boolean) => ({ n: (me.hand?.n ?? 0) + 1, ctl, ok })
  let next = patchControl(r, ctl, { v: value })

  if (holder && (!isSet(def) || holder.order!.want === value)) {
    const o = holder.order!
    const took = Math.max(1, env.now - o.from)
    const left = Math.max(1, o.until - env.now)
    next = close(next, holder, 'done', env)
    const stats: Stats = {
      ...me.stats,
      hands: me.stats.hands + 1,
      own: me.stats.own + (holder.id === by ? 1 : 0),
      fastest: slower(me.stats.fastest, took),
      closest: slower(me.stats.closest, left),
    }
    next = patchSeat(next, by, { ack: n, hand: hand(true), stats })
    const caller = seatOf(next, holder.id)!
    next = patchSeat(next, holder.id, { stats: { ...caller.stats, voice: caller.stats.voice + 1 } })
    return settle(s, { ...next, done: r.done + 1, total: r.total + 1, mood: cap(r.mood + plan.gain) }, env)
  }

  // Nobody asked for that. Just late is fine, otherwise the guests notice; but one
  // pair of clumsy hands can't empty the Maß by itself in a few seconds.
  if (!holder && env.now - c.t < LATE) return { ...s, run: patchSeat(next, by, { ack: n }) }
  const costs = env.now - me.oops >= 500
  next = patchSeat(next, by, {
    ack: n, hand: hand(false), oops: costs ? env.now : me.oops, stats: { ...me.stats, fumbles: me.stats.fumbles + 1 },
  })
  return settle(s, { ...next, mood: cap(r.mood - (costs ? plan.fumble : 0)) }, env)
}

// ---------- happenings ----------

/** Players the happening is about: working and online. */
const present = (s: KcState, r: Run) => r.seats.filter((x) => x.panel.length && onlineIds(s).includes(x.id)).map((x) => x.id)

/** Any setting the inspector doesn't like. */
function wrong(theme: number, want: number, env: Env): number {
  const steps = INSPECTIONS[theme].steps.length
  return (want + 1 + Math.floor(env.rng() * (steps - 1))) % steps
}

function begin(s: KcState, r: Run, kind: Kind, env: Env): Run {
  const plan = planOf(s, r)
  const ids = present(s, r)
  const lead = kind === 'band' ? 2_200 : 0
  const ms = { prosit: plan.eventMs, shake: plan.eventMs + 2_000, inspector: plan.eventMs + 5_000, steam: plan.eventMs, band: lead + 5_000, swap: 3_500, whisper: 14_000 }[kind]
  const theme = Math.floor(env.rng() * INSPECTIONS.length)
  const want = Math.floor(env.rng() * INSPECTIONS[theme].steps.length)
  const e: Happening = {
    id: r.nextId, kind, from: env.now, live: env.now + lead, until: env.now + ms, part: [], theme,
    want: kind === 'inspector' ? want : 0,
    knows: kind === 'inspector' ? pick(ids, env.rng) : null,
    set: kind === 'inspector' ? ids.map((id) => [id, wrong(theme, want, env)]) : [],
  }
  const next: Run = { ...r, event: e, nextId: r.nextId + 1 }
  if (kind !== 'swap' || ids.length < 2) return next
  // Every panel moves on by one phone. The slips stay where they are.
  const panels = ids.map((id) => seatOf(r, id)!.panel)
  return {
    ...next,
    seats: next.seats.map((x) => (ids.includes(x.id) ? { ...x, panel: panels[(ids.indexOf(x.id) + 1) % ids.length], hand: null } : x)),
  }
}

function finish(s: KcState, r: Run, ok: boolean, who: PlayerId[], env: Env): Run {
  const e = r.event!
  const plan = planOf(s, r)
  const paused = FREEZES[e.kind] ? env.now - e.from : 0
  const echo: Echo = { id: e.id, kind: e.kind, ok, who }
  // Bumping the tuba has already been paid for, one bump at a time.
  const mood = e.kind === 'swap' ? r.mood : ok ? r.mood + plan.eventGain : e.kind === 'band' ? r.mood : r.mood - plan.eventMiss
  return {
    ...r, event: null, echo, mood: cap(mood),
    seats: paused
      ? r.seats.map((x) => ({
          ...x,
          order: x.order && { ...x.order, from: x.order.from + paused, until: x.order.until + paused },
          panel: x.panel.map((c) => ({ ...c, t: c.t + paused })),
        }))
      : r.seats,
  }
}

const missing = (s: KcState, r: Run, e: Happening): PlayerId[] => {
  const ids = present(s, r)
  if (e.kind === 'inspector') return ids.filter((id) => e.set.find((x) => x[0] === id)?.[1] !== e.want)
  return ids.filter((id) => !e.part.includes(id))
}

/** Has the running happening been dealt with, or run out? */
function checkEvent(s: KcState, r: Run, env: Env): Run {
  const e = r.event
  if (!e) return r
  const over = env.now >= e.until + (e.kind === 'band' || e.kind === 'swap' || e.kind === 'whisper' ? 0 : GRACE)
  switch (e.kind) {
    case 'band':
      return over ? finish(s, r, e.part.length === 0, e.part, env) : r
    case 'swap':
    case 'whisper':
      return over ? finish(s, r, true, [], env) : r
    default: {
      const who = missing(s, r, e)
      if (!who.length) return finish(s, r, true, [], env)
      return over ? finish(s, r, false, who, env) : r
    }
  }
}

// ---------- the course of a run ----------

/** Everything that may be due after a change or as time goes by. */
function settle(s: KcState, r0: Run, env: Env): KcState {
  let r = r0
  if (r.phase !== 'shift') return r === s.run ? s : { ...s, run: r }
  r = checkEvent(s, r, env)
  const plan = planOf(s, r)
  const frozen = () => !!r.event && FREEZES[r.event.kind]
  if (!frozen()) {
    const online = onlineIds(s)
    for (const x of r.seats) {
      if (!x.order) continue
      const owner = r.seats.find((y) => y.panel.some((c) => c.id === x.order!.ctl))
      if (!online.includes(x.id) || !owner || !online.includes(owner.id)) r = close(r, x, 'gone', env)
      else if (env.now >= x.order.until + GRACE) {
        r = close(r, x, 'late', env)
        r = patchSeat(r, x.id, { stats: { ...x.stats, wind: x.stats.wind + 1 } })
        r = { ...r, mood: cap(r.mood - plan.miss) }
      }
    }
  }
  if (r.done >= r.goal) return toBreak(s, r, r.shift + 1, env)
  if (r.mood <= 0) return toReport(s, r)
  if (!r.event && r.plan.length && r.done >= r.plan[0].at) {
    const [due, ...rest] = r.plan
    r = begin(s, { ...r, plan: rest }, due.kind, env)
  }
  if (!frozen()) r = fill(s, r, env)
  return r === s.run ? s : { ...s, run: r }
}

const better = (a: Best, b: Best | null) => !b || a.shift > b.shift || (a.shift === b.shift && a.orders > b.orders)

function toReport(s: KcState, r: Run): KcState {
  const mine: Best = { shift: r.shift, orders: r.total }
  const { pace } = s.settings
  const record = r.total > 0 && better(mine, s.best[pace])
  const run: Run = {
    ...r, phase: 'report', event: null, plan: [], awards: honours(r), record,
    seats: r.seats.map((x) => ({ ...x, order: null })),
  }
  return { ...s, best: record ? { ...s.best, [pace]: mine } : s.best, run }
}

/** One award each, the clearest cases first; nobody goes home with nothing. */
export function honours(r: Run): Award[] {
  const played = r.seats.filter((x) => x.panel.length || x.stats.hands || x.stats.voice)
  const lists: [AwardKey, (x: Stats) => number, 'most' | 'least'][] = [
    ['hands', (x) => x.hands, 'most'],
    ['voice', (x) => x.voice, 'most'],
    ['tuba', (x) => x.tuba, 'most'],
    ['fumble', (x) => (x.fumbles >= 3 ? x.fumbles : 0), 'most'],
    ['fast', (x) => x.fastest, 'least'],
    ['wind', (x) => x.wind, 'most'],
    ['close', (x) => x.closest, 'least'],
    ['own', (x) => x.own, 'most'],
    ['steady', (x) => (x.hands >= 3 && x.fumbles <= 2 ? 3 - x.fumbles : 0), 'most'],
  ]
  const left = new Set(played.map((x) => x.id))
  const out: Award[] = []
  for (const [key, value, way] of lists) {
    const ranked = played
      .filter((x) => left.has(x.id) && value(x.stats) > 0)
      .sort((a, b) => (way === 'most' ? value(b.stats) - value(a.stats) : value(a.stats) - value(b.stats)))
    if (!ranked.length) continue
    left.delete(ranked[0].id)
    out.push({ id: ranked[0].id, key, n: key === 'steady' ? ranked[0].stats.fumbles : value(ranked[0].stats) })
  }
  return [...out, ...[...left].map((id): Award => ({ id, key: 'ladle', n: 0 }))]
}

function start(s: KcState, env: Env): KcState {
  const runs = s.runs + 1
  const kinds = [...shuffle(BASE_KINDS, env.rng).slice(0, 2), ...shuffle([...LATER_KINDS], env.rng)]
  const rest = BASE_KINDS.filter((k) => !kinds.includes(k))
  // The third easy one comes third or fourth, so every evening goes differently.
  kinds.splice(2 + Math.floor(env.rng() * 2), 0, ...rest)
  const r: Run = {
    n: runs, phase: 'break', shift: 1, startsAt: 0, seats: [], crew: 1, goal: 0, done: 0, mood: 100, total: 0, nextId: 1,
    kinds, plan: [], event: null, echo: null, awards: [], record: false,
  }
  return toBreak({ ...s, runs }, r, 1, env)
}

/** Everybody ready: no need to wait any longer. */
const hurry = (s: KcState, r: Run, env: Env): KcState =>
  r.startsAt > env.now + COUNTDOWN_MS ? { ...s, run: { ...r, startsAt: env.now + COUNTDOWN_MS } } : s

function checkReady(s: KcState, r: Run, env: Env): KcState {
  const ids = present(s, r)
  const next = r === s.run ? s : { ...s, run: r }
  return ids.length && ids.every((id) => seatOf(r, id)!.ready) ? hurry(next, r, env) : next
}

export const game = defineParty<KcState, KcView, KcIntent>({
  id: 'kuchlchaos',
  min: MIN,
  max: MAX,
  create: () => ({ settings: { pace: 'regular', speech: null }, best: { gentle: null, regular: null, wiesn: null }, runs: 0, run: null }),

  intent(s, by, i, env) {
    const host = by === s.hostId
    const r = s.run
    switch (i.type) {
      case 'settings': {
        if (!host || (r && r.phase !== 'report')) return s
        const x = (typeof i.settings === 'object' && i.settings) || {}, o: KcSettings = { ...s.settings }
        if (PACES.includes(x.pace!)) o.pace = x.pace!
        if (SPEECH.includes(x.speech!)) o.speech = x.speech!
        return o.pace === s.settings.pace && o.speech === s.settings.speech ? s : { ...s, settings: o }
      }
      case 'start':
        return host && (!r || r.phase === 'report') && onlineIds(s).length >= MIN ? start(s, env) : s
      case 'lobby':
        return host && r ? { ...s, run: null } : s
      case 'skip':
        if (!host || !r) return s
        return r.phase === 'break' ? hurry(s, r, env) : r.phase === 'shift' ? toReport(s, r) : s
      case 'ready': {
        const me = r?.phase === 'break' && seatOf(r, by)
        return r && me && me.panel.length && !me.ready ? checkReady(s, patchSeat(r, by, { ready: true }), env) : s
      }
      case 'nudge':
        return r?.phase === 'shift' ? settle(s, r, env) : s
    }
    if (r?.phase !== 'shift') return s
    const e = r.event
    switch (i.type) {
      case 'do':
        return use(s, r, by, i.ctl, i.v, i.n, env)
      case 'part': {
        if (!e || e.id !== i.id || typeof i.on !== 'boolean' || !present(s, r).includes(by)) return s
        if (e.kind !== 'prosit' && e.kind !== 'steam' && e.kind !== 'shake') return s
        if (e.part.includes(by) === i.on || (!i.on && e.kind !== 'prosit')) return s
        const part = i.on ? [...e.part, by] : e.part.filter((id) => id !== by)
        return settle(s, { ...r, event: { ...e, part } }, env)
      }
      case 'set': {
        if (e?.kind !== 'inspector' || e.id !== i.id || !Number.isInteger(i.v) || i.v < 0 || i.v >= INSPECTIONS[e.theme].steps.length) return s
        if (!e.set.some((x) => x[0] === by && x[1] !== i.v)) return s
        return settle(s, { ...r, event: { ...e, set: e.set.map((x) => (x[0] === by ? [by, i.v] : x)) } }, env)
      }
      case 'touch': {
        const me = seatOf(r, by)
        // Once per player: the shame is punishment enough.
        if (e?.kind !== 'band' || e.id !== i.id || env.now < e.live || !me?.panel.length || e.part.includes(by)) return s
        const caught = patchSeat(r, by, { stats: { ...me.stats, tuba: me.stats.tuba + 1 } })
        return settle(s, { ...caught, mood: cap(r.mood - 8), event: { ...e, part: [...e.part, by] } }, env)
      }
    }
    return s
  },

  tick(s, env) {
    const r = s.run
    if (r?.phase === 'break') return env.now >= r.startsAt ? settleNew(toShift(s, r, env), env) : s
    return r?.phase === 'shift' ? settle(s, r, env) : s
  },

  inRound: (s, id) => !!s.run && s.run.phase !== 'report' && !!seatOf(s.run, id),

  removed(s, id) {
    if (!s.run) return s
    const e = s.run.event
    const event = e && { ...e, part: e.part.filter((x) => x !== id), set: e.set.filter((x) => x[0] !== id) }
    const left = s.run.seats.filter((x) => x.id !== id)
    // Slips for a control that has just walked out of the kitchen.
    const there = (o: Order) => left.some((x) => x.panel.some((c) => c.id === o.ctl))
    const seats = left.map((x): Seat => (x.order && !there(x.order) ? { ...x, order: null, slip: { id: x.order.id, end: 'gone' } } : x))
    return { ...s, run: { ...s.run, event, seats, awards: s.run.awards.filter((a) => a.id !== id) } }
  },

  roster(s, env) {
    let r = s.run
    if (!r || r.phase === 'report') return s
    const online = onlineIds(s)
    if (r.phase === 'break') {
      // Whoever turns up now still gets a panel.
      const late = online.filter((id) => !seatOf(r!, id)?.panel.length)
      if (late.length) {
        r = { ...r, seats: [...r.seats, ...late.filter((id) => !seatOf(r!, id)).map(newSeat)] }
        r = deal(r, late, shiftPlan(r.shift, r.crew, s.settings.pace).panel, new Set(), env)
      }
      const crew = Math.max(1, present(s, r).length)
      if (crew !== r.crew) r = { ...r, crew, goal: shiftPlan(r.shift, crew, s.settings.pace).goal }
      return checkReady(s, r, env)
    }
    const crew = Math.max(1, present(s, r).length)
    // What is left to do is shared by those who are there; back from a reload, back to the old goal.
    if (crew !== r.crew) r = { ...r, crew, goal: r.done + Math.max(1, Math.round(((r.goal - r.done) * crew) / r.crew)) }
    const e = r.event
    if (e) {
      const knows = e.kind === 'inspector' && !online.includes(e.knows!) ? (present(s, r)[0] ?? null) : e.knows
      // Whoever has dropped out isn't holding up a Maß any more.
      const part = e.kind === 'prosit' ? e.part.filter((id) => online.includes(id)) : e.part
      // Whoever was out when the inspector came in has to be tidied up as well.
      const late = e.kind === 'inspector' ? present(s, r).filter((id) => !e.set.some((x) => x[0] === id)) : []
      const set = [...e.set, ...late.map((id): [PlayerId, number] => [id, wrong(e.theme, e.want, env)])]
      if (knows !== e.knows || part.length !== e.part.length || late.length) r = { ...r, event: { ...e, knows, part, set } }
    }
    return settle(s, r, env)
  },

  view: (s, me) => ({ settings: s.settings, best: s.best, run: s.run && viewRun(s, s.run, me) }),
})

/** The first slips of a shift. */
const settleNew = (s: KcState, env: Env): KcState => settle(s, s.run!, env)

function viewRun(s: KcState, r: Run, me: PlayerId): RunView {
  const mine = seatOf(r, me)
  const e = r.event
  const o = mine?.order
  const told = e?.kind === 'inspector' && e.knows === me
  return {
    n: r.n, phase: r.phase, shift: r.shift, startsAt: r.startsAt, goal: r.goal, done: r.done, mood: r.mood, total: r.total,
    news: newsOf(r),
    frozen: !!e && FREEZES[e.kind],
    event: e && {
      id: e.id, kind: e.kind, from: e.from, live: e.live, until: e.until, theme: e.theme,
      mine: e.part.includes(me),
      // How far the others are with the inspector would give away what he wants.
      who: e.kind === 'band' ? e.part : e.kind === 'inspector' && !told ? [] : missing(s, r, e),
      want: told ? e.want : null,
      set: told ? e.set : null,
      mySet: e.set.find((x) => x[0] === me)?.[1] ?? 0,
    },
    echo: r.echo,
    crew: r.seats.filter((x) => x.panel.length).map((x) => x.id),
    ready: r.phase === 'break' ? r.seats.filter((x) => x.ready).map((x) => x.id) : [],
    seat: mine?.panel.length
      ? {
          panel: mine.panel.map(({ id, key, v }) => ({ id, key, v })),
          order: o
            ? { id: o.id, key: ctlOf(r.seats.flatMap((x) => x.panel).find((c) => c.id === o.ctl)!.key).key, want: o.want, from: o.from, until: o.until }
            : null,
          slip: mine.slip, hand: mine.hand, ack: mine.ack, ready: mine.ready,
        }
      : null,
    awards: r.awards,
    record: r.record,
  }
}
