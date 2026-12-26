// One button for everything: what it would do right now. Used by the host to do
// it and by every device to write it on the button.
import { MAX_WEIGHT, WEIGHT, weightOf } from './move'
import { nearest, type Tent } from './tents'
import { GOODS, type Load, type Table, type World } from './types'

/** Verbs and how long to hold the button, in seconds (0 = a tap). Holding on repeats the ones that can be repeated. */
export const VERBS = {
  fill: 0.42, brezn: 0.28, hendl: 0.3, radi: 1.3, hammer: 2.2, mop: 0.8, scrape: 1.2,
  keg: 0, stow: 0, mount: 0, skewer: 0, wash: 0, put: 0, take: 0, serve: 0, clear: 0, grab: 0, letgo: 0,
} as const
export type Verb = keyof typeof VERBS
export interface Deed {
  verb: Verb
  /** What it is done to: index into the list the verb belongs to, or the id of a drunk or puddle. */
  n: number
  /** Where that is, for the marker. */
  x: number
  y: number
}
export interface Doer {
  slot: number
  x: number
  y: number
  dir: number
  load: Load
  drag: number
}
const REACH = 0.85
const REACH_FOLK = 1.25

export const fits = (l: Load, k: keyof Load) => weightOf(l) + WEIGHT[k] <= MAX_WEIGHT
/** Something of ours is something they ordered. */
export const wanted = (t: Table, l: Load) => t.phase === 'order' && GOODS.some((g) => t.want[g] > 0 && l[g] > 0)

function atStation(w: World, me: Doer, kind: string, n: number): Verb | null {
  const { load } = me, weight = weightOf(load)
  switch (kind) {
    case 'T': {
      const tap = w.taps[n]
      if (!tap) return null
      if (tap.level > 0) return w.clean > 0 && fits(load, 'beer') ? 'fill' : null
      if (tap.fresh) return weight === 0 ? 'hammer' : null
      return load.keg ? 'mount' : null
    }
    case 'F':
      // Only when one is needed: nobody wants a barrel in their arms by mistake.
      return load.keg ? 'stow' : weight === 0 && w.taps.some((t) => t.level <= 0 && !t.fresh) ? 'keg' : null
    case 'K': {
      const s = w.spits[n]
      if (!s || load.keg) return null
      if (s.phase === 'cold') return 'skewer'
      if (s.phase === 'burnt') return 'scrape'
      return s.phase === 'done' && fits(load, 'hendl') ? 'hendl' : null
    }
    case 'R':
      return fits(load, 'radi') ? 'radi' : null
    case 'B':
      return fits(load, 'brezn') ? 'brezn' : null
    case 'S':
      return load.empty ? 'wash' : null
    case 'C': {
      const c = w.counters[n]
      if (!c || load.keg) return null
      const there = weightOf(c)
      if (weight === 0) return there ? 'take' : null
      return there + weight <= MAX_WEIGHT ? 'put' : null
    }
  }
  return null
}

/** The best use of the button from where `me` stands, or null. */
export function deedAt(tent: Tent, w: World, me: Doer): Deed | null {
  let best: Deed | null = null, low = Infinity
  const offer = (verb: Verb, n: number, p: { x: number; y: number }, d: number, bonus: number, mark: { x: number; y: number }) => {
    const ahead = d > 0.01 ? ((p.x - me.x) * Math.sin(me.dir) + (p.y - me.y) * Math.cos(me.dir)) / d : 1
    const cost = d - 0.45 * ahead - bonus
    if (cost < low) (low = cost), (best = { verb, n, x: mark.x, y: mark.y })
  }
  if (me.drag) return { verb: 'letgo', n: me.drag, x: me.x, y: me.y }
  for (const s of tent.stations) {
    const p = nearest(s, me.x, me.y)
    if (p.d > REACH) continue
    const verb = atStation(w, me, s.kind, s.n)
    if (verb) offer(verb, s.n, p, p.d, verb === 'put' || verb === 'take' ? -0.1 : 0, { x: s.x + 0.5, y: s.y + 0.5 })
  }
  tent.tables.forEach((b, n) => {
    const t = w.tables[n], p = nearest(b, me.x, me.y)
    if (!t || p.d > REACH) return
    const mark = { x: b.x + 1.5, y: b.y + 1 }
    if (wanted(t, me.load)) offer('serve', n, p, p.d, 0.7, mark)
    else if (t.empty > 0 && fits(me.load, 'empty')) offer('clear', n, p, p.d, 0, mark)
  })
  if (weightOf(me.load) === 0) {
    for (const d of w.drunks) {
      const far = Math.hypot(d.x - me.x, d.y - me.y)
      if (d.mood !== 'held' && far < REACH_FOLK) offer('grab', d.id, d, far, 0.55, d)
    }
    for (const q of w.puddles) {
      const far = Math.hypot(q.x - me.x, q.y - me.y)
      if (far < REACH) offer('mop', q.id, q, far, 0.1, q)
    }
  }
  return best
}
