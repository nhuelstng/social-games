// What the one button does right now. The label on the phone and the host's
// decision come from the same function.
import { standAt, toPole } from './move'
import { type Mate, THIEF, type World } from './types'
import { GRIPS, type Village } from './village'

/** Seconds a hand has to stay on the pole until it is saved. */
export const SAVE_S = 3.2
export const TICKLE_S = 0.6
export const REACH = { lift: 1.1, hand: 1.15, grab: 1.35, tickle: 1.7 }
export const PEBBLE = 7

export type Verb = 'lift' | 'drop' | 'tickle' | 'pebble' | 'hand' | 'grab' | 'whistle'
export interface Deed {
  verb: Verb
  /** Grip or slot. */
  target: number
}
/** Verbs that need the button held. */
export const HOLD: Verb[] = ['tickle', 'hand']

/** Has the pole been moved, as far as this side can tell? Only then a hand on it means something. */
export const away = (w: World, v: Village) => w.pole.know !== 'home' && (w.pole.up || Math.hypot(w.pole.x - v.def.home.x, w.pole.y - v.def.home.y) > 0.8)

export function deedAt(v: Village, w: World, me: Mate): Deed | null {
  if (me.doing === 'caught' || me.doing === 'giggle' || w.stolen) return null
  const near = (f: { x: number; y: number }) => Math.hypot(f.x - me.x, f.y - me.y), { pole } = w
  if (w.side === THIEF) {
    if (me.doing === 'hold') return { verb: 'drop', target: me.grip }
    if (pole.hand >= 0) {
      const guard = w.foes.find((f) => f.slot === pole.hand)
      if (guard && near(guard) < REACH.tickle) return pole.tough ? null : { verb: 'tickle', target: guard.slot }
    } else if (toPole(pole, me) < REACH.lift) {
      const taken = w.mates.filter((m) => m !== me && m.doing === 'hold').map((m) => m.grip)
      const free = GRIPS.map((_, g) => g).filter((g) => !taken.includes(g)).sort((a, b) => near(standAt(pole, a)) - near(standAt(pole, b)))
      if (free.length) return { verb: 'lift', target: free[0] }
    }
    return me.cool > 0 ? null : { verb: 'pebble', target: -1 }
  }
  if (me.doing === 'hand') return { verb: 'hand', target: -1 }
  if (me.wait > 0) return null
  if (pole.know === 'seen' && pole.hand < 0 && away(w, v) && toPole(pole, me) < REACH.hand) return { verb: 'hand', target: -1 }
  const thief = w.foes.filter((f) => f.doing !== 'caught' && near(f) < REACH.grab && v.sees(me, f)).sort((a, b) => near(a) - near(b))[0]
  if (thief) return { verb: 'grab', target: thief.slot }
  return me.cool > 0 ? null : { verb: 'whistle', target: -1 }
}
