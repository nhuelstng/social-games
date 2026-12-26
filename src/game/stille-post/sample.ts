// A player who taps at random, for party.test.ts.
import type { PartyIntent, PartyView } from '../party/party'
import { IDEAS } from './ideas'
import { encodeInk } from './ink'
import { pageKey, type StilleIntent, type StilleView, taskKey } from './game'

export function scribble(rng: () => number, strokes = 3, points = 8): string {
  const at = () => Math.floor(rng() * 1001)
  return encodeInk(
    Array.from({ length: strokes }, (_, i) => ({
      colour: i ? Math.floor(rng() * 8) : Math.floor(rng() * 7),
      size: Math.floor(rng() * 3),
      pts: Array.from({ length: points * 2 }, at),
    })),
  )
}

export function sample(view: PartyView, rng: () => number): PartyIntent | null {
  const v = view as StilleView
  const r = v.round
  const luck = rng()
  const act = (i: StilleIntent) => i
  if (!r) {
    if (luck < 0.1) return act({ type: 'settings', settings: { pace: (['relaxed', 'normal', 'quick', 'none'] as const)[Math.floor(rng() * 4)], trip: rng() < 0.5 ? 'short' : 'whole' } })
    return act({ type: 'start' })
  }
  if (r.work) {
    const { task } = r.work
    if (luck < 0.01) return act({ type: 'skip' })
    if (luck < 0.03) return act({ type: 'resend' })
    if (!task) return null
    const key = taskKey(r)
    if (task.done) return luck < 0.05 ? act({ type: 'reopen', key }) : null
    const type = luck < 0.3 ? 'draft' : 'done'
    return act(task.kind === 'draw' ? { type, key, ink: scribble(rng) } : { type, key, text: IDEAS[Math.floor(rng() * IDEAS.length)] })
  }
  if (r.show) {
    if (r.show.shown === r.stops && luck < 0.4) return act({ type: 'like', chain: r.show.chain, link: Math.floor(rng() * r.stops) })
    return act(luck < 0.42 ? { type: 'resend' } : { type: 'next', at: pageKey(r, r.show) })
  }
  return act(luck < 0.3 ? { type: 'resend', chain: Math.floor(rng() * r.seats.length) } : { type: 'lobby' })
}
