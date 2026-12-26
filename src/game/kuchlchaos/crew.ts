// A crew of simulated cooks, to find out how hard the kitchen is (see the numbers
// in kuchlchaos.test.ts). They read, shout, listen, search their panel and work at
// human speed, talk over each other, mishear things and press the wrong button.
import { ctlOf, phraseText } from './controls'
import { game } from './game'
import type { KcIntent, KcState, Pace } from './types'

export interface Skill {
  /** Everything takes this many times as long as for an average cook. */
  slow: number
  /** Chance that a shout goes unheard although nobody else is shouting. */
  deaf: number
  /** Chance to do the wrong thing. */
  clumsy: number
}
export const SKILLS = {
  good: { slow: 0.75, deaf: 0.06, clumsy: 0.02 },
  average: { slow: 1, deaf: 0.14, clumsy: 0.05 },
  poor: { slow: 1.5, deaf: 0.28, clumsy: 0.12 },
} satisfies Record<string, Skill>

const WORK = { button: 350, switch: 400, slider: 750, dial: 950, hold: 1_650, tap: 1_300, swipe: 650, pull: 600 }
const STEP = 100

interface Job {
  ctl: number
  want: number
  at: number
}

export interface Outcome {
  shift: number
  orders: number
  seconds: number
  /** How long each shift lasted, in seconds. */
  lengths: number[]
}

/** Plays one run to the end. `mash`: nobody listens, everybody just hits everything. */
export function playRun(players: number, skill: Skill, rng: () => number, pace: Pace = 'regular', mash = false): Outcome {
  let now = 1_000_000
  let s: KcState = game.createRoom('SIMU', 'c0', 'C0') as KcState
  const send = (by: string, i: KcIntent) => {
    s = game.reduce(s, { type: 'intent', by, intent: i }, { now, rng }) as KcState
  }
  const ids = Array.from({ length: players }, (_, i) => `c${i}`)
  for (const id of ids.slice(1)) send(id, { type: 'join', name: id } as unknown as KcIntent)
  send('c0', { type: 'settings', settings: { pace } })
  send('c0', { type: 'start' })

  // Human times scatter a lot, mostly upwards.
  const time = (ms: number) => ms * skill.slow * (0.7 + 0.9 * rng() ** 1.6)
  interface Cook {
    slip: number
    /** When this cook shouts the slip (again), and until when they are shouting. */
    shoutAt: number
    shouting: number
    /** Heard and not done yet. */
    todo: Job[]
    job: Job | null
    busy: number
    n: number
    event: number
    eventAt: number
  }
  const cooks = ids.map((): Cook => ({ slip: 0, shoutAt: 0, shouting: 0, todo: [], job: null, busy: 0, n: 0, event: 0, eventAt: 0 }))
  const lengths: number[] = []
  let began = 0
  let shift = 0
  const t0 = now
  for (let step = 0; step < 60 * 60 * 10; step++) {
    now += STEP
    if (step % 5 === 0) s = game.reduce(s, { type: 'tick' }, { now, rng }) as KcState
    const r = s.run!
    if (r.phase === 'report') {
      lengths.push((now - began) / 1000)
      break
    }
    if (r.phase === 'break') {
      if (began) lengths.push((now - began) / 1000)
      began = 0
      for (const id of ids) send(id, { type: 'ready' })
      cooks.forEach((c) => ((c.todo = []), (c.job = null), (c.busy = 0)))
      continue
    }
    if (r.shift !== shift) (shift = r.shift), (began = now)
    for (let k = 0; k < ids.length; k++) {
      const me = cooks[k]
      const seat = s.run!.seats.find((x) => x.id === ids[k])
      if (!seat || s.run!.phase !== 'shift') continue
      const e = s.run!.event
      if (mash) {
        const c = seat.panel[Math.floor(rng() * seat.panel.length)]
        const steps = ctlOf(c.key).steps.length
        if (now >= me.busy) (me.busy = now + 250), send(ids[k], { type: 'do', ctl: c.id, v: steps ? Math.floor(rng() * steps) : 0, n: ++me.n })
        continue
      }
      if (e) {
        if (me.event !== e.id) {
          me.event = e.id
          // The inspector's wish has to be told first, a churn takes a while to shake.
          const ms = { prosit: 1_800, band: 900, swap: 0, whisper: 0, steam: 4_000, shake: 5_500, inspector: 3_500 + 500 * players }[e.kind]
          me.eventAt = now + time(ms)
          me.busy = Math.max(me.busy, e.kind === 'steam' ? me.eventAt : now)
        }
        if (now >= me.eventAt) {
          me.eventAt = Infinity
          if (e.kind === 'inspector') send(ids[k], { type: 'set', id: e.id, v: e.want })
          else if (e.kind === 'band') rng() < skill.clumsy && now >= e.live && send(ids[k], { type: 'touch', id: e.id })
          else send(ids[k], { type: 'part', id: e.id, on: true })
        }
        if (e.kind !== 'whisper' && e.kind !== 'steam') continue
      }
      const o = seat.order
      if (o && me.slip !== o.id) {
        me.slip = o.id
        me.shoutAt = Math.max(now, o.from) + time(900)
      }
      if (o && now >= me.shoutAt && me.busy <= now) {
        const own = seat.panel.some((c) => c.id === o.ctl)
        const say = 500 + 45 * phraseText(ctlOf(s.run!.seats.flatMap((x) => x.panel).find((c) => c.id === o.ctl)!.key), o.want).length
        const others = cooks.filter((c) => c !== me && c.shouting > now).length
        if (!own) me.shouting = now + say
        const heard = own || rng() < (1 - skill.deaf) * 0.86 ** others
        const owner = cooks[s.run!.seats.filter((x) => ids.includes(x.id)).findIndex((x) => x.panel.some((c) => c.id === o.ctl))]
        if (heard && owner && owner.job?.ctl !== o.ctl && !owner.todo.some((t) => t.ctl === o.ctl)) owner.todo.push({ ctl: o.ctl, want: o.want, at: now + (own ? 0 : say) })
        // Nothing happened? Again, louder.
        me.shoutAt = now + say + time(3_300)
      }
      if (me.job && now >= me.busy) {
        const job = me.job
        me.job = null
        const c = seat.panel.find((c) => c.id === job.ctl)
        if (!c) continue // it has moved on to another phone meanwhile
        const wrong = rng() < skill.clumsy
        const x = wrong && rng() < 0.5 ? seat.panel[Math.floor(rng() * seat.panel.length)] : c
        const steps = ctlOf(x.key).steps.length
        send(ids[k], { type: 'do', ctl: x.id, v: steps ? (wrong ? Math.floor(rng() * steps) : job.want) : 0, n: ++me.n })
      }
      if (!me.job && me.todo.length && now >= me.todo[0].at && now >= me.busy) {
        const job = me.todo.shift()!
        const c = seat.panel.find((c) => c.id === job.ctl)
        // Find it on the panel, then do it.
        me.busy = now + time(650 + 110 * seat.panel.length + (c ? WORK[ctlOf(c.key).kind] : 0))
        me.job = job
      }
    }
  }
  return { shift: s.run!.shift, orders: s.run!.total, seconds: (now - t0) / 1000, lengths }
}
