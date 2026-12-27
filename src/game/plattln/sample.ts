import type { PartyIntent, PartyView } from '../party/party'
import { emptyReport, LOOKS, type PlView, slapsOf } from './game'
import { figSlots, LEVELS, SONGS } from './songs'

/** Someone who slaps at random and now and then says how it went. */
export function sample(view: PartyView, rng: () => number): PartyIntent | null {
  const v = view as PlView, d = v.dance, host = v.me === v.hostId
  const act = (i: object) => i as PartyIntent, pick = <T>(a: readonly T[]) => a[Math.floor(rng() * a.length)]
  if (!d || d.result) {
    const x = rng()
    if (x < 0.1) return act({ type: 'level', level: pick(LEVELS) })
    if (x < 0.2) return act({ type: 'look', look: pick(LOOKS) })
    if (!host) return null
    if (x < 0.3) return act({ type: 'settings', settings: { song: pick(SONGS).id, bots: Math.floor(rng() * 4) } })
    return { type: d && x < 0.5 ? 'lobby' : 'start' }
  }
  if (host && rng() < 0.002) return { type: 'skip' }
  const fig = d.figs.findIndex((f) => f.leader === v.me && !f.fixed)
  if (fig >= 0 && rng() < 0.3)
    return act({ type: 'figure', n: d.n, fig, pattern: Array.from({ length: figSlots(d.song) }, () => pick([...'0123c....'])).join('') })
  if (!d.dancers.includes(v.me)) return null
  const n = slapsOf(d, v.me).length, k = Math.floor(rng() * n)
  const report = { ...emptyReport(), hits: [k, 0, 0, Math.floor(rng() * (n - k))], stray: Math.floor(rng() * 9), best: k, figs: [50, 80, null] }
  return act({ type: 'report', n: d.n, report, done: rng() < 0.5 })
}
