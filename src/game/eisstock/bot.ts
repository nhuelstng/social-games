// Computer players. They see the ice like everybody else and think a few throws through,
// but their arm is only human: what they do is their plan plus scatter.
import { distance, FAR, type Lay, type Point, round, type Shot, Slide, standing, STOCK_R, TAN } from './ice'
import { CROSS, type Rink } from './rinks'

export const LEVELS = ['easy', 'normal', 'hard'] as const
export type Level = (typeof LEVELS)[number]
export interface Arm {
  /** Scatter in metres at the house, along and across. */
  long: number
  wide: number
  /** Throws considered. */
  ideas: number
}
export const ARMS: Record<Level, Arm> = {
  easy: { long: 1.35, wide: 0.5, ideas: 14 },
  normal: { long: 0.8, wide: 0.3, ideas: 30 },
  hard: { long: 0.45, wide: 0.17, ideas: 50 },
}

export interface Peek {
  rink: Rink
  lay: Lay
  sides: number
  side: number
  seat: number
  wind: number
  sweeps: Point[]
  /** Throws all others still have. */
  left: number
}

const cap = (x: number, a: number, b: number) => Math.min(b, Math.max(a, round(x)))
export const legal = (s: Shot): Shot => ({ a: cap(s.a, -1000, 1000), p: cap(s.p, FAR.min, FAR.max), w: cap(s.w, -1000, 1000) })

/** Roughly normal, -3 to 3. */
const wobble = (rng: () => number) => (rng() + rng() + rng() + rng() - 2) * 1.73
export const scatter = (s: Shot, arm: Pick<Arm, 'long' | 'wide'>, rng: () => number): Shot =>
  legal({ a: s.a + (wobble(rng) * arm.wide * 1000) / (CROSS * TAN), p: s.p + wobble(rng) * arm.long * 100, w: s.w + wobble(rng) * 60 })

/** How good this lies for `side`. */
export function worth(lay: Lay, sides: number, side: number, left: number): number {
  const { order, best, points } = standing(lay, sides)
  let v = 0
  points.forEach((p, i) => (v += i === side ? p : -p / (sides > 2 ? sides - 1 : 1)))
  const own = order.find((o) => o.stock.side === side), other = order.find((o) => o.stock.side !== side)
  // Near is good even if it isn't best yet, and the more is still to come, the more it matters.
  if (own) v += 1.6 / (0.6 + own.d)
  if (other) v -= 1.2 / (0.6 + other.d)
  if (best === side && left) v -= 0.12 * left
  return v
}

export function plan(p: Peek, level: Level, rng: () => number): Shot {
  const arm = ARMS[level], { daube, stocks } = p.lay
  const at = (t: Point, extra: number, w: number): Shot => legal({ a: ((t.x / t.y) * 1000) / TAN - w * 0.28 - p.wind * 4, p: (distance(t, { x: 0, y: 0 }) + extra) * 100, w })
  const rate = (s: Shot) => worth(new Slide(p.rink, { lay: p.lay, shot: s, id: 99, side: p.side, seat: p.seat, wind: p.wind, sweeps: p.sweeps }).run().lay(), p.sides, p.side, p.left)
  const enemies = stocks.filter((s) => s.side !== p.side).sort((a, b) => distance(a, daube) - distance(b, daube)).slice(0, 2)
  const ideas: Shot[] = []
  for (let i = 0; i < arm.ideas; i++) {
    const r = rng(), w = i % 3 ? (rng() * 2 - 1) * 900 : 0
    if (enemies.length && r < 0.4) {
      // Away with it.
      const e = enemies[Math.floor(rng() * enemies.length)]
      ideas.push(at({ x: e.x + (rng() - 0.5) * STOCK_R * 2, y: e.y }, 0.4 + rng() * 6, w))
    } else ideas.push(at({ x: daube.x + (rng() - 0.5) * 0.7, y: daube.y + (rng() - 0.6) * 0.6 }, 0, w))
  }
  const top = ideas.map((s) => ({ s, v: rate(s) })).sort((a, b) => b.v - a.v).slice(0, 5)
  // The best on paper is no good if it only works with luck.
  const sure = top.map(({ s, v }) => ({ s, v: v + rate(scatter(s, arm, rng)) + rate(scatter(s, arm, rng)) + rate(scatter(s, arm, rng)) })).sort((a, b) => b.v - a.v)
  return sure[0].s
}

export const botShot = (p: Peek, level: Level, rng: () => number): Shot => scatter(plan(p, level, rng), ARMS[level], rng)
