// Ozapft: a crew of waiters keeps a beer tent happy, all together. 1 to 6 people.
//
// The reducer only knows the room: settings, who is on shift, when it opens and
// closes, and how it went. The shift itself runs in real time next to it
// (shift.ts, sim.ts), like the race in kart/, and reports back with `report`.
//
// lobby → shift → report → shift … (or back to the lobby)
import { defineParty, type Env, onlineIds, type PlayerId, shuffle } from '../party/party'
import { isTentId, TENTS } from './tents'
import type { Crew, Crowd, Deeds, Report, Run, WzIntent, WzSettings, WzState, WzView } from './types'

export const MIN = 1
export const MAX = 6
export const COUNTDOWN_MS = 4000
/** So long after closing time the room stops waiting for the host's count. */
export const GRACE_MS = 8000
export const MINUTES = [2, 3, 5]
export const HELPERS = [0, 1, 2, 3]
export const CROWDS: Crowd[] = ['gentle', 'regular', 'wild']
export const LOOKS = 9
const TEMPS = ['Xaver', 'Vroni', 'Girgl', 'Resi', 'Schorsch', 'Kathi', 'Burgi', 'Korbi']

/**
 * Takings for one, two and three hearts. `all` is about what temps make, who never
 * hesitate and never get in each other's way (see "the goals are fair" in the tests):
 * the first heart is there for everybody, the third takes a crew that talks to each other.
 */
export function goalsFor(crew: number, minutes: number): [number, number, number] {
  const all = 265 * crew ** 0.8 * (minutes - 0.15)
  return [0.35, 0.7, 1.1].map((k) => Math.round((all * k) / 50) * 50) as [number, number, number]
}
export const heartsFor = (takings: number, goals: number[]) => goals.filter((g) => takings >= g).length
export const takings = (r: Report) => r.sales + r.tips
export const bestKey = (r: { tent: string; crowd: string; startAt: number; endsAt: number }, s: WzSettings) => `${r.tent}/${r.crowd}/${s.minutes}`

const count = (x: unknown, max = 1e6) => (typeof x === 'number' && Number.isFinite(x) ? Math.max(0, Math.min(max, Math.round(x))) : 0)
const DEEDS = ['beer', 'food', 'tips', 'thrown', 'spilled'] as const
function cleanReport(x: unknown, crew: Crew[]): Report {
  const r = (x && typeof x === 'object' ? x : {}) as Partial<Report>, all = (r.deeds && typeof r.deeds === 'object' ? r.deeds : {}) as Record<number, Partial<Deeds>>
  const deeds = Object.fromEntries(crew.map((c) => [c.slot, Object.fromEntries(DEEDS.map((k) => [k, count(all[c.slot]?.[k])]))]))
  return { sales: count(r.sales), tips: count(r.tips), served: count(r.served), angry: count(r.angry), thrown: count(r.thrown), spilled: count(r.spilled), deeds: deeds as unknown as Report['deeds'] }
}

const hire = (s: WzState, id: PlayerId, crew: Crew[]): Crew => {
  const slot = Math.max(0, ...crew.map((c) => c.slot + 1)), used = crew.map((c) => c.look)
  const look = Array.from({ length: LOOKS }, (_, i) => (i + slot) % LOOKS).find((l) => !used.includes(l)) ?? slot % LOOKS
  return { slot, id, name: s.players.find((p) => p.id === id)?.name ?? '', bot: false, look }
}

function start(s: WzState, env: Env): WzState {
  const { tent, crowd, minutes, helpers } = s.settings
  let crew: Crew[] = []
  for (const id of onlineIds(s)) crew = [...crew, hire(s, id, crew)]
  const names = shuffle(TEMPS, env.rng)
  for (let i = 0; i < helpers; i++) crew = [...crew, { ...hire(s, '', crew), id: `bot:${i}`, name: names[i], bot: true }]
  const startAt = env.now + COUNTDOWN_MS
  const run: Run = {
    n: s.shifts + 1, phase: 'shift', tent, crowd, startAt, endsAt: startAt + minutes * 60_000,
    seed: Math.floor(env.rng() * 2 ** 30) + 1, crew, goals: goalsFor(crew.length, minutes), report: null,
  }
  return { ...s, shifts: run.n, run }
}

function close(s: WzState, run: Run, raw: unknown): WzState {
  const report = cleanReport(raw, run.crew), key = bestKey(run, s.settings)
  return { ...s, run: { ...run, phase: 'report', report }, best: { ...s.best, [key]: Math.max(Object.hasOwn(s.best, key) ? s.best[key] : 0, takings(report)) } }
}

const oneOf = <T,>(x: unknown, list: readonly T[], old: T): T => (list.includes(x as T) ? (x as T) : old)

export const game = defineParty<WzState, WzView, WzIntent>({
  id: 'wiesn',
  min: MIN,
  max: MAX,
  create: () => ({ settings: { tent: TENTS[0].id, crowd: 'regular', minutes: 3, helpers: 0 }, run: null, shifts: 0, best: {} }),
  intent(s, by, i, env) {
    if (by !== s.hostId) return s
    const { run } = s
    switch (i.type) {
      case 'settings': {
        if (run || !i.settings || typeof i.settings !== 'object') return s
        const { tent, crowd, minutes, helpers } = i.settings, old = s.settings
        return {
          ...s,
          settings: { tent: isTentId(tent) ? tent : old.tent, crowd: oneOf(crowd, CROWDS, old.crowd), minutes: oneOf(minutes, MINUTES, old.minutes), helpers: oneOf(helpers, HELPERS, old.helpers) },
        }
      }
      case 'start':
        return run?.phase === 'shift' ? s : start(s, env)
      case 'skip':
        // The host's runtime sees the new closing time and hands in the report.
        return run?.phase === 'shift' && run.endsAt > env.now ? { ...s, run: { ...run, endsAt: Math.max(run.startAt + 1000, env.now) } } : s
      case 'report':
        return run?.phase === 'shift' && env.now >= run.endsAt - 500 ? close(s, run, i.report) : s
      case 'lobby':
        return run ? { ...s, run: null } : s
    }
    return s
  },
  tick: (s, env) => (s.run?.phase === 'shift' && env.now > s.run.endsAt + GRACE_MS ? close(s, s.run, null) : s),
  inRound: (s, id) => s.run?.phase === 'shift' && s.run.crew.some((c) => c.id === id),
  removed: (s, id) => (s.run?.phase === 'shift' ? { ...s, run: { ...s.run, crew: s.run.crew.filter((c) => c.id !== id) } } : s),
  // Whoever turns up in the middle of it gets an apron.
  roster(s) {
    const { run } = s
    if (run?.phase !== 'shift') return s
    let crew = run.crew.map((c) => {
      const name = s.players.find((p) => p.id === c.id)?.name
      return name && name !== c.name ? { ...c, name } : c
    })
    for (const id of onlineIds(s)) if (!crew.some((c) => c.id === id)) crew = [...crew, hire(s, id, crew)]
    return crew.length === run.crew.length && crew.every((c, i) => c === run.crew[i]) ? s : { ...s, run: { ...run, crew } }
  },
  view: ({ settings, run, shifts, best }) => ({ settings, run, shifts, best }),
})