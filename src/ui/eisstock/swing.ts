// From thumb to throw. The hand does three things in one go:
//
//   pull back    aims (away from the finger, like a sling) and sets how far a calm flick goes
//   flick        lets go: quicker goes further, gentler less far, within SPAN either way
//   bend it      a flick that hooks to one side gives the Stock a spin to that side
//
// The picture shows direction and reach while pulling. The rest is up to the thumb.
// All in CSS pixels, which are about the same size on every phone, y downwards.
import { FAR, round, type Shot } from '../../game/eisstock/ice'

export interface Dot {
  x: number
  y: number
  /** ms */
  t: number
}
/** Pulled back so far, in pixels: the least that counts, and the most. */
export const PULL = { min: 26, max: 175 }
/** How much of the reach the flick decides, up and down. */
export const SPAN = 0.13
/** A calm flick, px/s. */
export const CALM = 1150
/** Slower than this is putting it back down. */
const SLOWEST = 260
/** How far the aim follows the finger. */
const AIM = 2150
/** Degrees of hook that mean nothing, and that are a full spin. */
const HOOK = { none: 9, full: 42 }

export interface Aim {
  a: number
  /** Reach of a calm flick, cm. */
  p: number
}
const cap = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))

/** What the finger at `d` aims at, having taken hold at `from`. Null: not pulled back far enough. */
export function aimAt(from: Dot, d: Dot): Aim | null {
  const back = d.y - from.y
  if (back < PULL.min) return null
  const u = (Math.min(back, PULL.max) - PULL.min) / (PULL.max - PULL.min)
  // Pulling further back must not turn the aim, so it goes by the angle.
  return { a: round(cap(((from.x - d.x) / Math.max(back, 60)) * AIM, -1000, 1000)), p: round(700 + u * 2500) }
}

export interface Flick {
  shot: Shot
  /** -1 as gentle as can be, 0 calm, 1 with all your might. */
  tempo: number
  /** -1 to the left, 1 to the right. */
  spin: number
}

/**
 * The way without the quirks of screens: several dots in the same few milliseconds count
 * as one, and the moment a finger rests at the end before it lifts off is not part of it.
 */
function clean(dots: readonly Dot[]): Dot[] {
  const out: Dot[] = []
  for (const d of dots) {
    if (out.length > 1 && d.t - out.at(-1)!.t < 4) out.pop()
    out.push(d)
  }
  const last = out.at(-1)!
  let n = out.length
  while (n > 2 && last.t - out[n - 2].t < 120 && Math.abs(out[n - 2].y - last.y) < 3 && Math.abs(out[n - 2].x - last.x) < 3) n--
  return out.slice(0, n)
}
/** Where the last forward stroke began. */
function strokeStart(dots: readonly Dot[]): number {
  let i = dots.length - 1
  while (i > 0) {
    // Over two dots, so that one that stands still in between doesn't end the stroke.
    const a = dots[i - 1], b = dots[i], c = dots[Math.max(0, i - 2)]
    const on = (p: Dot, q: Dot) => ((p.y - q.y) / Math.max(1, q.t - p.t)) * 1000 > 110
    if (!on(a, b) && !(i < dots.length - 1 && a.y >= b.y && b.t - a.t < 20 && on(c, a))) break
    i--
  }
  return i
}

/** The finger's way so far: is it on its way forward, and quickly? Then the aim stands. */
export function flicking(raw: readonly Dot[]): Dot | null {
  if (raw.length < 2) return null
  const dots = clean(raw), i = strokeStart(dots), a = dots[i], b = dots.at(-1)!
  return a.y - b.y > 14 && ((a.y - b.y) / Math.max(1, b.t - a.t)) * 1000 > SLOWEST ? a : null
}

/** The throw, once the finger is off. Null: no throw, it was put back down. */
export function release(from: Dot, raw: readonly Dot[]): Flick | null {
  if (raw.length < 3) return null
  const dots = clean(raw), hold = dots[strokeStart(dots)], end = dots.at(-1)!, aim = aimAt(from, hold)
  if (!aim || hold.y - end.y < 22) return null
  // Quickest 60 ms of the stroke: the start is still slow, and some lift off slowly.
  const stroke = dots.filter((d) => d.t >= hold.t)
  let v = 0
  for (let i = 0, j = 0; j < stroke.length; j++) {
    while (i < j - 1 && stroke[j].t - stroke[i + 1].t >= 60) i++
    const dt = stroke[j].t - stroke[i].t
    if (dt >= 24) v = Math.max(v, (Math.hypot(stroke[j].x - stroke[i].x, stroke[j].y - stroke[i].y) / dt) * 1000)
  }
  if (!v) v = (Math.hypot(end.x - hold.x, end.y - hold.y) / Math.max(8, end.t - hold.t)) * 1000
  if (v < SLOWEST) return null
  const tempo = cap(Math.log2(v / CALM) / 1.5, -1, 1)
  // The hook: which way the last part of the stroke went, against where it set out to go.
  const half = stroke.find((d) => hold.y - d.y > (hold.y - end.y) * 0.55) ?? end
  const way = (a: Dot, b: Dot) => (Math.atan2(b.x - a.x, Math.max(1, a.y - b.y)) * 180) / Math.PI
  const bend = half === end ? 0 : way(half, end) - way(hold, half)
  const spin = Math.sign(bend) * cap((Math.abs(bend) - HOOK.none) / (HOOK.full - HOOK.none), 0, 1) + 0
  return { shot: { a: aim.a, p: round(cap(aim.p * (1 + SPAN * tempo), FAR.min, FAR.max)), w: round(spin * 1000) }, tempo, spin }
}
