// People the computer plays. A bot gets the same World a player would, nothing else.
import { R, type Spot } from '../maibaum/village'
import { FIRES, village } from './map'
import { BALL, deedFor, HEX, isSafe, LOOK_REACH } from './sim'
import type { Input, World } from './types'

// ---------- finding the way: metre by metre ----------

const W = village.w, H = village.h
const free = Array.from({ length: W * H }, (_, i) => {
  const x = (i % W) + 0.5, y = Math.floor(i / W) + 0.5
  return village.inside(x, y) && !village.push(x, y, R + 0.08, true)
})
const cell = (p: Spot) => {
  const cx = Math.floor(p.x), cy = Math.floor(p.y)
  let best = cy * W + cx, d = free[best] ? 0 : 99
  for (let y = cy - 2; y <= cy + 2 && d; y++) for (let x = cx - 2; x <= cx + 2; x++) {
    const m = Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y)
    if (x >= 0 && y >= 0 && x < W && y < H && free[y * W + x] && m < d) (d = m), (best = y * W + x)
  }
  return best
}
const fields = new Map<number, Int16Array>()
/** Steps to `goal` from everywhere. */
function field(goal: number) {
  let f = fields.get(goal)
  if (f) return f
  if (fields.size > 200) fields.clear()
  f = new Int16Array(W * H).fill(-1)
  f[goal] = 0
  for (let q = [goal], i = 0; i < q.length; i++)
    for (const d of [1, -1, W, -W]) if (free[q[i] + d] && f[q[i] + d] < 0) (f[q[i] + d] = f[q[i]] + 1), q.push(q[i] + d)
  fields.set(goal, f)
  return f
}
export const reachable = (a: Spot, b: Spot) => field(cell(b))[cell(a)] >= 0
function toward(from: Spot, to: Spot): Spot {
  const straight = (q: Spot) => {
    const l = Math.hypot(q.x - from.x, q.y - from.y) || 1
    return { x: (q.x - from.x) / l, y: (q.y - from.y) / l }
  }
  const at = cell(from), f = field(cell(to))
  if (f[at] <= 1) return straight(to)
  let next = at
  for (const d of [1, -1, W, -W]) if (free[next + d] && f[at + d] >= 0 && f[at + d] < f[at]) { next = at + d; break }
  for (const [a, b] of [[1, W], [1, -W], [-1, W], [-1, -W]]) if (free[at + a] && free[at + b] && free[at + a + b] && f[at + a + b] === f[at] - 2) next = at + a + b
  return straight({ x: (next % W) + 0.5, y: Math.floor(next / W) + 0.5 })
}

// ---------- making up their mind ----------

export interface Mind {
  goal: Spot | null
  until: number
  /** Whom they have seen doing it, and until when they are sure. */
  foes: Map<number, number>
  heard: number
  /** Lets a button go now and then. */
  tap: number
  brave: number
}
export const newMind = (rng: () => number): Mind => ({ goal: null, until: 0, foes: new Map(), heard: -1, tap: 0, brave: 0.5 + rng() * 0.5 })
const dist = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.y - b.y)

export function think(m: Mind, w: World, rng: () => number): Input {
  const { me } = w, bad = me.role === 'percht', rest: Input = { x: 0, y: 0, ball: false, use: false }
  if (!me.alive || w.over) return rest
  for (const n of w.news) {
    if (m.heard >= 0 && ((n.id - m.heard) & 0xffff) - 1 > 0x7fff) continue
    if (n.id === m.heard) continue
    m.heard = n.id
    // Struck, or saw somebody fall right next to whoever did it.
    if (n.by >= 0 && n.by !== me.slot && !w.pack.includes(n.by) && (n.to === me.slot || (n.kind === 'straw' && !bad))) m.foes.set(n.by, w.t + 25_000)
  }
  if (!bad) {
    for (const p of w.people) if (p.deed === 'hex') m.foes.set(p.slot, w.t + 60_000)
    // Fresh hot tracks with somebody standing in them.
    const hot = w.tracks.find((q) => q.hot), who = hot && hot.age < 0.06 && w.people.find((p) => dist(p, hot) < 1.2)
    if (who) m.foes.set(who.slot, w.t + 60_000)
  }
  for (const [slot, until] of m.foes) if (until < w.t || w.found.some((f) => f.slot === slot)) m.foes.delete(slot)
  const go = (to: Spot, more: Partial<Input> = {}): Input => ({ ...rest, ...toward(me, to), ...more })
  const pressed = m.tap++ % 4 < 2

  const foe = w.people.filter((p) => m.foes.has(p.slot)).sort((a, b) => dist(a, me) - dist(b, me))[0]
  if (foe) {
    const d = dist(foe, me), ball = me.cool <= 0 && d < BALL.range - 1 && pressed && rng() < 0.5
    const to = toward(me, foe)
    // Not too close: they may still have their touch.
    if (d < 3 && !bad) return { x: ball ? to.x * 0.3 : -to.x, y: ball ? to.y * 0.3 : -to.y, ball, use: false }
    return { ...to, ball, use: false }
  }
  if (bad && me.hex <= 0) {
    const others = w.people.filter((p) => !w.pack.includes(p.slot)), prey = others.sort((a, b) => dist(a, me) - dist(b, me))[0]
    if (prey && others.length <= (m.brave > 0.85 ? 2 : 1) && !isSafe(prey, w.fires)) return go(prey, { use: dist(prey, me) < HEX.reach })
  }
  const doll = w.dolls.find((d) => d.slot < 0)
  // A Percht who has just been busy doesn't hurry to report it.
  if (doll && (!bad || w.people.length > 1)) return dist(doll, me) < LOOK_REACH - 0.3 ? { ...rest, use: true } : go(doll)
  const hot = me.role === 'gendarm' && w.tracks.find((q) => q.hot)
  if (hot) return go(hot)

  if (m.goal && dist(m.goal, me) < 1.2) {
    if (deedFor(me, w).deed === 'fire') return { ...rest, use: true }
    if (m.until > w.t + 4000) m.until = w.t + rng() * 4000
  }
  if (!m.goal || w.t > m.until) {
    const out = FIRES.map((_, i) => i).filter((i) => !(w.fires & (1 << i)))
    if (out.length && rng() < 0.7) {
      const [x, y] = FIRES[out[Math.floor(rng() * out.length)]]
      m.goal = { x: x + 0.9 * (rng() < 0.5 ? 1 : -1), y: y + 0.2 }
    } else
      do m.goal = { x: 5 + rng() * (W - 10), y: 5 + rng() * (H - 10) }
      while (!free[Math.floor(m.goal.y) * W + Math.floor(m.goal.x)])
    m.until = w.t + 25_000
  }
  return dist(m.goal, me) < 0.5 ? rest : go(m.goal)
}
