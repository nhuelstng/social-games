// People played by the computer. They get the same `World` as the devices of
// their side, so they see, hear and guess exactly what a player there could.
import { away, deedAt, REACH } from './act'
import { standAt, toPole, wrapA } from './move'
import { footpath, Guide, routesOf, straight } from './route'
import { beam, CONE } from './sim'
import { type Input, type Mate, type Noise, THIEF, type World } from './types'
import { RING, type Spot, type Village } from './village'

interface Mind {
  way: Spot[]
  to: Spot | null
  /** Seconds until the way is looked up again. */
  fresh: number
  /** Something is up, but it takes a moment to sink in. */
  slow: number
  flee: number
  away: Spot | null
  waited: number
  /** Last noise dealt with. */
  heard: number
  look: (Spot & { left: number }) | null
  post: Spot | null
  pause: number
  toss: number
  /** A button that was down has to come up before it counts again. */
  down: boolean
}
/** What the bots of one side share: they grew up together. */
export class Gang {
  minds = new Map<number, Mind>()
  guide: Guide
  exit = -1
  /** Where that way leads next. */
  way: Spot = { x: 0, y: 0 }
  think = 0
  /** For how long the people under the pole have pushed another way. */
  against = 0
  constructor(readonly v: Village, readonly rng: () => number) {
    this.guide = new Guide(routesOf(v))
  }
  mind(slot: number): Mind {
    let m = this.minds.get(slot)
    if (!m) this.minds.set(slot, (m = { way: [], to: null, fresh: 0, slow: 0, flee: 0, away: null, waited: 0, heard: 0, look: null, post: null, pause: 0, toss: 0, down: false }))
    return m
  }
}
const dist = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.y - b.y)
const REST: Input = { x: 0, y: 0, act: false }

/** `humans`: slots with somebody real at the stick; the others follow their lead. */
export function think(g: Gang, w: World, slot: number, humans: ReadonlySet<number>, dt: number): Input {
  const me = w.mates.find((p) => p.slot === slot)
  if (!me || me.doing === 'caught' || me.doing === 'giggle' || w.stolen) return REST
  const m = g.mind(slot)
  m.fresh -= dt
  m.flee = Math.max(0, m.flee - dt)
  const i = w.side === THIEF ? steal(g, w, me, m, humans, dt) : guard(g, w, me, m, dt)
  // Held buttons stay down, the others have to be let go in between.
  const deed = i.act ? deedAt(g.v, w, me) : null, holds = deed?.verb === 'hand' || deed?.verb === 'tickle'
  if (i.act && !holds && m.down) i.act = false
  m.down = i.act
  return i
}

/** Walk to a place around the corners. */
function go(g: Gang, me: Mate, m: Mind, to: Spot, speed: number, home: boolean, dear?: (x: number, y: number) => number): Input {
  const d = dist(me, to)
  if (d < 0.25) return { ...REST }
  if (!m.to || dist(m.to, to) > 1.2 || m.fresh <= 0) {
    m.to = { ...to }
    m.fresh = 0.9 + g.rng() * 0.5
    m.way = footpath(g.v, me, to, home, dear) ?? []
  }
  while (m.way.length > 1 && (dist(me, m.way[0]) < 0.5 || (!dear && m.way.length > 2 && straight(g.v, me, m.way[1])))) m.way.shift()
  const at = m.way.length > 1 ? m.way[Math.min(m.way.length - 1, dear ? 1 : 0)] : to, dx = at.x - me.x, dy = at.y - me.y, l = Math.hypot(dx, dy) || 1, k = m.way.length > 1 ? speed : Math.min(speed, 0.12 + d)
  return { x: (dx / l) * k, y: (dy / l) * k, act: false }
}

// ---------- thieves ----------

function steal(g: Gang, w: World, me: Mate, m: Mind, humans: ReadonlySet<number>, dt: number): Input {
  const { v } = g, { pole } = w, awake = w.foes.filter((f) => f.doing !== 'giggle'), near = awake.map((f) => ({ f, d: dist(f, me) })).sort((a, b) => a.d - b.d)
  const first = near[0], around = w.mates.filter((p) => p.doing !== 'caught')

  if (pole.hand >= 0 && !pole.tough) {
    const guard = w.foes.find((f) => f.slot === pole.hand)
    if (guard) {
      const others = awake.filter((f) => f !== guard && dist(f, guard) < 5).length, brave = around.filter((p) => dist(p, guard) < 7).length
      if (others < brave && m.flee <= 0) {
        if (dist(me, guard) < REACH.tickle - 0.2) return { x: 0, y: 0, act: true }
        return go(g, me, m, guard, 1, false)
      }
    }
  }
  if (me.doing === 'hold') return haul(g, w, me, m, humans, dt, first?.d ?? 99)

  // Run when somebody is coming, or when their light falls on me.
  const lit = near.find(({ f, d }) => d < beam(f.oil) + 0.8 && Math.abs(wrapA(Math.atan2(me.y - f.y, me.x - f.x) - f.dir)) < CONE + 0.12)
  if (m.flee <= 0 && first && v.inside(me.x, me.y) && (first.d < 3 || (lit && lit.d < 6.5 && !v.inBush(me)))) {
    m.slow += dt
    if (m.slow > 0.25) {
      m.slow = 0
      m.flee = 1.4
      m.away = refuge(v, me, awake)
    }
  } else if (!first) m.slow = 0
  if (m.flee > 0 && m.away) {
    if (dist(me, m.away) < 0.6 && first && first.d < 4) m.away = refuge(v, me, awake)
    return go(g, me, m, m.away, 1, false)
  }

  // Everybody has a place at the pole, the nearest first.
  const hands = around.filter((p) => p.doing === 'hold').length, free = [1, 2, 0, 3].filter((n) => !around.some((p) => p.doing === 'hold' && p.grip === n))
  const mine = around.filter((p) => p.doing !== 'hold' && !humans.has(p.slot)).findIndex((p) => p.slot === me.slot)
  const pick = (hands + mine) % 2 ? free.at(-1) : free[0], spot = standAt(pole, pick ?? 1)
  const dear = (x: number, y: number) => {
    let c = 0
    for (const { f } of near) {
      const d = Math.hypot(x - f.x, y - f.y)
      if (d < 8) c += (8 - d) * 0.8 + (Math.abs(wrapA(Math.atan2(y - f.y, x - f.x) - f.dir)) < 0.7 ? 3 : 0)
    }
    for (const [gx, gy] of v.def.geese) if (Math.hypot(x - gx, y - gy) < 3) c += 5
    for (const [gx, gy] of v.def.dogs) if (Math.hypot(x - gx, y - gy) < 4.4) c += 5
    for (const [gx, gy] of v.def.lamps) if (Math.hypot(x - gx, y - gy) < 3) c += 2
    return c
  }
  if (toPole(pole, me) < REACH.lift && dist(me, spot) < 0.9) {
    m.waited += dt
    const watched = awake.some((f) => dist(f, pole) < 9.5), ready = hands > 0 || around.filter((p) => p !== me && dist(p, pole) < 4.8).length > 0
    // Rather when nobody looks, but not all night.
    if (hands > 0 || (ready && (!watched || m.waited > 7)) || m.waited > 14) return { x: 0, y: 0, act: deedAt(v, w, me)?.verb === 'lift' }
    return { ...REST }
  }
  if (!hands) m.waited = 0
  // Something for them to look at, over there.
  if (m.toss > 0) {
    m.toss -= dt
    const a = Math.atan2(me.y - pole.y, me.x - pole.x) + 0.7
    return { x: Math.cos(a) * 0.15, y: Math.sin(a) * 0.15, act: m.toss <= 0.04 && deedAt(v, w, me)?.verb === 'pebble' }
  }
  if (first && first.d < 11 && first.d > 4 && !me.cool && !hands && g.rng() < dt * 0.5) m.toss = 0.45
  const quiet = v.inside(me.x, me.y) && !(hands > 0 && !first)
  return go(g, me, m, spot, quiet ? 0.49 : 1, false, dear)
}
/** Somewhere they are not, preferably in a bush or behind a corner. */
function refuge(v: Village, me: Spot, foes: Spot[]): Spot {
  let best: Spot = me, top = -1e9
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8, r = i % 2 ? 5 : 8, p = { x: me.x + Math.cos(a) * r, y: me.y + Math.sin(a) * r }
    if (p.x < 1 || p.y < 1 || p.x > v.w - 1 || p.y > v.h - 1 || v.room(p.x, p.y, true) < 0.4) continue
    const gain = foes.reduce((s, f) => s + dist(p, f) - dist(me, f) + (v.sees(p, f) ? 0 : 3), 0) + (v.inside(p.x, p.y) ? 0 : 5) + (straight(v, me, p) ? 1.5 : 0)
    if (gain > top) (top = gain), (best = p)
  }
  return best
}

function haul(g: Gang, w: World, me: Mate, m: Mind, humans: ReadonlySet<number>, dt: number, danger: number): Input {
  const { v } = g, { pole } = w, r = routesOf(v), all = w.mates.filter((p) => p.doing === 'hold')
  if (danger < 2.1) {
    m.slow += dt
    if (m.slow > 0.35 && g.exit >= 0 && r.left(g.exit, pole) > 2.5) {
      m.slow = 0
      m.flee = 1.8
      m.away = refuge(v, me, w.foes)
      return { x: 0, y: 0, act: true }
    }
  } else m.slow = 0
  if (all.length < 2) {
    m.waited += dt
    if (m.waited < 5 && w.mates.some((p) => p.doing === 'walk' && dist(p, pole) < 14)) return { ...REST }
  } else m.waited = 0
  const chief = all.find((p) => !humans.has(p.slot))?.slot === me.slot, led = all.filter((p) => humans.has(p.slot) && Math.hypot(p.sx, p.sy) > 0.25)
  g.think -= chief ? dt : 0
  if (g.exit < 0 || g.think <= 0) {
    g.think = led.length ? 0.5 : 1
    // The shortest way, unless somebody stands there. People under the pole decide by where they push.
    let best = Infinity
    for (const [i, e] of v.def.exits.entries()) {
      let c = r.left(i, pole)
      if (c === Infinity) continue
      if (i !== g.exit) c += 4
      for (const f of w.foes) c += Math.max(0, 14 - dist(f, e)) * 1.2 + Math.max(0, 6 - toLine(f, pole, e)) * 2
      const way = led.length ? heading(r.plan(i, pole), pole) : { x: 0, y: 0 }
      for (const p of led) c -= (22 * (p.sx * way.x + p.sy * way.y)) / Math.hypot(p.sx, p.sy)
      if (c < best) (best = c), (g.exit = i), (g.way = way)
    }
  }
  if (g.exit < 0) return { ...REST }
  if (chief) aims.set(g, g.guide.aim(g.exit, pole, dt))
  const to = aims.get(g)
  if (!to) return { ...REST }
  const lead = led.reduce((s, p) => s + (p.sx * g.way.x + p.sy * g.way.y) / Math.hypot(p.sx, p.sy), 0)
  // Somebody insists on going where no road goes: they will know why.
  if (chief) g.against = led.length && lead < -0.2 * led.length ? g.against + dt : Math.max(0, g.against - 3 * dt)
  if (g.against > 0.45) {
    const x = led.reduce((s, p) => s + p.sx, 0) / Math.max(1, led.length), y = led.reduce((s, p) => s + p.sy, 0) / Math.max(1, led.length)
    return { x, y, act: false }
  }
  const a = standAt(pole, me.grip), b = standAt(to, me.grip), x = b.x - a.x, y = b.y - a.y, l = Math.max(0.5, Math.hypot(x, y)), k = danger < 9 && danger > 4 ? 0.7 : 1
  return { x: (x / l) * k, y: (y / l) * k, act: false }
}
const aims = new WeakMap<Gang, { x: number; y: number; a: number } | null>()
/** Which way a plan leads over the next few metres, never mind the turning on the spot before. */
function heading(plan: Spot[], from: Spot): Spot {
  const to = plan.find((q) => dist(q, from) > 5) ?? plan.at(-1) ?? from, d = dist(to, from) || 1
  return { x: (to.x - from.x) / d, y: (to.y - from.y) / d }
}
function toLine(p: Spot, a: Spot, b: Spot) {
  const dx = b.x - a.x, dy = b.y - a.y, k = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(p.x - a.x - dx * k, p.y - a.y - dy * k)
}

// ---------- the watch ----------

/** Noises worth getting up for. */
const ODD: Partial<Record<Noise['kind'], number>> = { step: 1, creak: 1, bump: 1, drop: 1, lift: 1, flap: 1, dog: 0.95, geese: 0.75, clatter: 0.8, giggle: 1, whistle: 1 }

function guard(g: Gang, w: World, me: Mate, m: Mind, dt: number): Input {
  const { v } = g, { pole } = w, moved = away(w, v), order = w.mates.findIndex((p) => p.slot === me.slot)
  if (me.doing === 'hand') return { x: 0, y: 0, act: true }
  if (pole.know === 'seen' && moved && pole.hand < 0) {
    const d = toPole(pole, me), first = w.mates.every((p) => p === me || p.doing === 'giggle' || toPole(pole, p) >= d - 0.01)
    if (d < REACH.hand - 0.1) return { x: 0, y: 0, act: first || deedAt(v, w, me)?.verb === 'grab' }
    if (first || !w.foes.length) return go(g, me, m, nearest(pole, me), 1, true)
  }
  const thief = w.foes.map((f) => ({ f, d: dist(f, me) + (f.doing === 'hold' ? -1 : 0) })).sort((a, b) => a.d - b.d)[0]
  if (thief) {
    m.slow += dt
    if (m.slow > 0.4) {
      m.look = { x: thief.f.x, y: thief.f.y, left: 5 }
      if (dist(thief.f, me) < REACH.grab - 0.1) return { x: 0, y: 0, act: deedAt(v, w, me)?.verb === 'grab' }
      return go(g, me, m, thief.f, 1, true)
    }
  } else m.slow = Math.max(0, m.slow - dt)

  for (const n of w.noises) {
    if (((n.id - m.heard) & 0xffff) === 0 || ((n.id - m.heard) & 0xffff) > 0x7fff) continue
    m.heard = n.id
    if (n.mine && n.kind !== 'whistle') continue
    if (n.by === me.slot || g.rng() > (ODD[n.kind] ?? 0)) continue
    // One of us stepped on a goose, that's all.
    if (!n.mine && w.mates.some((p) => dist(p, n) < (n.kind === 'step' ? 1.5 : 3.5))) continue
    // The two who are closest go, the others stay where they are.
    if (w.mates.filter((p) => dist(p, n) < dist(me, n)).length >= 2) continue
    m.look = { x: n.x, y: n.y, left: 6.5 }
  }
  const dark = me.oil < (m.look ? 0.08 : 0.3)
  if (dark) {
    const l = v.def.lamps.map(([x, y]) => ({ x, y })).sort((a, b) => dist(a, me) - dist(b, me))[0]
    return go(g, me, m, { x: l.x + Math.sign(20 - l.x) * 0.8, y: l.y + Math.sign(20 - l.y) * 0.8 }, 0.62, true)
  }
  if (m.look) {
    m.look.left -= dt
    if (m.look.left <= 0) m.look = null
    else if (dist(me, m.look) > 1.2) return go(g, me, m, m.look, 0.9, true)
    else return turnAround(w.t)
  }
  if (pole.know === 'last' && dist(me, pole) > 2) return go(g, me, m, pole, 1, true)

  // Nothing going on: do the rounds. If the pole is gone, look for it on the roads, quickly.
  const gone = pole.know === 'gone'
  if (m.pause > 0) {
    m.pause -= dt
    return turnAround(w.t + order * 900)
  }
  if (!m.post || dist(me, m.post) < 1.3) {
    if (m.post) m.pause = gone ? 0.5 : 0.8 + g.rng() * 1.2
    m.post = post(g, w, order, gone)
  }
  return go(g, me, m, m.post, gone ? 0.95 : 0.5, true)
}
/** Standing and shining a light all around. */
const turnAround = (t: number): Input => ({ x: Math.cos(t / 420) * 0.1, y: Math.sin(t / 420) * 0.1, act: false })
function nearest(p: { x: number; y: number; a: number }, q: Spot): Spot {
  const c = Math.cos(p.a), s = Math.sin(p.a), o = Math.max(-3.6, Math.min(3.6, (q.x - p.x) * c + (q.y - p.y) * s))
  return { x: p.x + c * o, y: p.y + s * o }
}
function post(g: Gang, w: World, order: number, gone: boolean): Spot {
  const { v, rng } = g, h = v.def.home
  if (!gone && order % (w.mates.length > 3 ? 2 : 3) === 0 && rng() < 0.75) {
    const a = rng() * 2 * Math.PI, r = RING + 0.8 + rng() * 2
    const p = { x: h.x + Math.cos(a) * r, y: h.y + Math.sin(a) * r }
    v.resolve(p, 0.5, true)
    return p
  }
  const e = v.def.exits[gone ? (order * 2 + Math.floor(rng() * 2)) % v.def.exits.length : Math.floor(rng() * v.def.exits.length)]
  const p = { x: e.x + (h.x - e.x) * 0.22, y: e.y + (h.y - e.y) * 0.22 }
  v.resolve(p, 0.5, true)
  return p
}
