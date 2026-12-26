import type { PartyIntent, PartyView } from '../party/party'
import { ctlOf } from './controls'
import { INSPECTIONS } from './game'
import type { KcView } from './types'

// The players of a table are one after the other in the same test, so what one
// reads out the others can hear: the last few shouts per room.
let heard: { code: string; key: string; want: number }[] = []

/** A cook who shouts, mostly listens, and sometimes just presses something. */
export function sample(view: PartyView, rng: () => number): PartyIntent | null {
  const v = view as KcView
  const r = v.run
  const host = v.me === v.hostId
  if (!r) return host ? { type: 'start' } : null
  if (r.phase === 'report') return host ? (rng() < 0.3 ? { type: 'start' } : { type: 'lobby' }) : null
  const act = (i: object) => i as PartyIntent
  if (r.phase === 'break') return host && rng() < 0.05 ? { type: 'skip' } : { type: 'ready' }
  if (!r.seat) return null
  const e = r.event
  if (e) {
    if (e.kind === 'band' && rng() < 0.1) return act({ type: 'touch', id: e.id })
    if (e.kind === 'inspector') return act({ type: 'set', id: e.id, v: e.want ?? Math.floor(rng() * INSPECTIONS[e.theme].steps.length) })
    if (!e.mine && (e.kind === 'prosit' || e.kind === 'steam' || e.kind === 'shake')) return act({ type: 'part', id: e.id, on: true })
  }
  const o = r.seat.order
  if (o) heard = [...heard.filter((h) => h.key !== o.key), { code: v.code, key: o.key, want: o.want }].slice(-12)
  const n = r.seat.ack + 1
  const known = heard.find((h) => h.code === v.code && r.seat!.panel.some((c) => c.key === h.key && !(ctlOf(c.key).steps.length && c.v === h.want)))
  if (known && rng() < 0.9) {
    heard = heard.filter((h) => h !== known)
    return act({ type: 'do', ctl: r.seat.panel.find((c) => c.key === known.key)!.id, v: known.want, n })
  }
  if (rng() < 0.9) return { type: 'nudge' }
  const c = r.seat.panel[Math.floor(rng() * r.seat.panel.length)]
  return act({ type: 'do', ctl: c.id, v: Math.floor(rng() * Math.max(1, ctlOf(c.key).steps.length)), n })
}
