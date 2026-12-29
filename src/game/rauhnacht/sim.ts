// The night itself. Runs on the host's device only; everybody else gets their
// own `world(slot)`, which holds what that person can see, hear or know.
import { R, type Spot } from '../maibaum/village'
import { wrapA } from '../maibaum/move'
import { type Place, startAt } from './map'
import { type Ball, type Deed, type Doll, type Fate, type News, type NewsKind, type Report, type Role, type Seen, type Side, sideOf, type Track, type World } from './types'

export const WARMTH = 3
export const SIGHT = 8.5
/** How far a hazel bush lets you be seen. */
export const NEAR = 1.7
export const BALL = { speed: 12, range: 8.5, cool: 1.3, aim: 0.5 }
export const HEX = { reach: 1.35, cool: 40, first: 28 }
export const LOOK_REACH = 1.5
export const FIRE = { reach: 1.7, safe: 2.6, burns: 45 }
/** Seconds the button has to be held. */
export const HOLD: Record<Deed, number> = { none: 1, look: 1.1, hex: 0.7, fire: 2 }
/** A lost villager keeps the sun away for longer, a lit fire brings it closer. Seconds. */
export const LATER = 20
export const SOONER = 5
/** Nobody can do any harm at first. */
export const TRUCE = 8
/** How long footprints last, and how long the Gendarm can tell whose they are. Seconds. */
export const TRACK = { life: 24, hot: 18, step: 0.85, most: 70 }
const HEAR: Record<NewsKind, number> = { throw: 9, hit: 12, straw: 4, found: 99, fire: 7 }

interface Person extends Spot {
  slot: number
  role: Role
  dir: number
  v: number
  alive: boolean
  warm: number
  cool: number
  hex: number
  use: boolean
  deed: Deed
  target: number
  held: number
  /** Has to let go of the button before it does something else. */
  spent: boolean
  epoch: number
  ack: number
  heardAt: number
  stepAt: Spot
  harm: number
}
interface Print extends Spot {
  dir: number
  slot: number
  t: number
}
interface Straw extends Spot {
  slot: number
  by: number
  t: number
  found: boolean
}
export interface SimState {
  t: number
  dawn: number
  over: 0 | Side
  overAt: number
  people: Person[]
  prints: Print[]
  straws: Straw[]
  balls: (Ball & { by: number; left: number })[]
  /** ms until which each fire burns. */
  fires: number[]
  hot: { slot: number; until: number }
  fates: Fate[]
  news: Record<number, News[]>
  count: Record<number, number>
  ids: number
}
export interface Steps extends Spot {
  dir: number
  v: number
  use: boolean
  /** Counts throws. */
  balls: number
}
const dist = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.y - b.y)

/** What the hold button would do. The same question on the device, for its label. */
export function deedFor(place: Place, me: Spot & { slot: number; role: Role; hex: number; alive: boolean }, w: { people: (Spot & { slot: number })[]; dolls: Doll[]; pack: number[]; fires: number; t: number }): { deed: Deed; target: number } {
  const best = <T extends Spot>(xs: T[], reach: number) => xs.reduce((b, x, i) => (dist(x, me) < reach && (b < 0 || dist(x, me) < dist(xs[b], me)) ? i : b), -1)
  const none = { deed: 'none' as const, target: -1 }
  if (!me.alive) return none
  if (me.role === 'percht' && me.hex <= 0 && w.t > TRUCE * 1000) {
    const prey = w.people.filter((p) => p.slot !== me.slot && !w.pack.includes(p.slot) && !isSafe(place, p, w.fires)), i = best(prey, HEX.reach)
    if (i >= 0) return { deed: 'hex', target: prey[i].slot }
  }
  const doll = best(w.dolls.map((d) => (d.slot < 0 ? d : { ...d, x: -99 })), LOOK_REACH)
  if (doll >= 0) return { deed: 'look', target: doll }
  const fire = best(place.fires.map(([x, y], i) => (w.fires & (1 << i) ? { x: -99, y: 0 } : { x, y })), FIRE.reach)
  return fire >= 0 ? { deed: 'fire', target: fire } : none
}
export const isSafe = (place: Place, p: Spot, fires: number) => place.fires.some(([x, y], i) => fires & (1 << i) && Math.hypot(p.x - x, p.y - y) < FIRE.safe)

export class Sim {
  readonly s: SimState
  constructor(readonly place: Place, roles: Record<number, Role>, warm: Record<number, number>, minutes: number, old: SimState | null = null) {
    const slots = Object.keys(roles).map(Number)
    this.s = old ?? {
      t: 0, dawn: minutes * 60_000, over: 0, overAt: 0, prints: [], straws: [], balls: [], fires: place.fires.map(() => 0), hot: { slot: -1, until: 0 }, fates: [], news: {}, count: {}, ids: 0,
      people: slots.map((slot, i) => {
        const at = startAt(place, i, slots.length)
        return { slot, role: roles[slot], ...at, v: 0, alive: true, warm: warm[slot] ?? WARMTH, cool: TRUCE, hex: HEX.first, use: false, deed: 'none', target: -1, held: 0, spent: false, epoch: 1, ack: 0, heardAt: 0, stepAt: { x: at.x, y: at.y }, harm: 0 }
      }),
    }
  }
  person(slot: number) {
    return this.s.people.find((p) => p.slot === slot)
  }
  private get lit() {
    return this.s.fires.reduce((m, until, i) => (until > this.s.t ? m | (1 << i) : m), 0)
  }

  /** What somebody's device, or their bot, says they do. Nobody gets further than legs carry. */
  report(slot: number, i: Steps) {
    const p = this.person(slot), { s } = this
    if (!p) return
    const far = 0.8 + (5 * Math.min(1500, s.t - p.heardAt)) / 1000
    p.heardAt = s.t
    if (dist(p, i) > far) p.epoch = (p.epoch % 250) + 1
    else {
      const to = { x: i.x, y: i.y }
      this.place.village.resolve(to, R, true)
      Object.assign(p, to, { dir: i.dir, v: Math.min(4, i.v) })
    }
    p.use = i.use
    const more = (i.balls - p.ack) & 255
    if (more && more < 128) {
      p.ack = i.balls & 255
      this.throwBall(p)
    }
  }
  /** Out of touch: stands still until a bot or the device speaks again. */
  rest(slot: number) {
    const p = this.person(slot)
    if (p) (p.v = 0), (p.use = false)
  }

  private throwBall(p: Person) {
    const { s } = this
    if (!p.alive || p.cool > 0 || s.over) return
    p.cool = BALL.cool
    // A thumb can't aim that well: whoever is nearly ahead is meant.
    let dir = p.dir, best = BALL.aim
    for (const o of s.people) {
      if (o === p || !o.alive || dist(o, p) > BALL.range || !this.sees(p, o)) continue
      const off = Math.abs(wrapA(Math.atan2(o.y - p.y, o.x - p.x) - p.dir))
      if (off < best) (best = off), (dir = Math.atan2(o.y - p.y, o.x - p.x))
    }
    p.dir = dir
    s.balls.push({ id: (s.ids = (s.ids + 1) & 255), x: p.x + Math.cos(dir) * 0.4, y: p.y + Math.sin(dir) * 0.4, dir, by: p.slot, left: BALL.range })
    this.tell('throw', p, p.slot)
  }

  private sees(a: Person, b: Spot, hide = true) {
    const d = dist(a, b)
    return d < SIGHT && (!hide || d < NEAR || !this.place.village.inBush(b)) && this.place.village.sees(a, b)
  }
  private tell(kind: NewsKind, at: Spot, by = -1, to = -1) {
    const { s } = this, doer = this.person(by)
    for (const p of s.people) {
      if (dist(p, at) > HEAR[kind] && p.alive) continue
      const n = (s.count[p.slot] = ((s.count[p.slot] ?? 0) + 1) & 0xffff), seen = !p.alive || p.slot === by || (!!doer && this.sees(p, doer))
      const list = (s.news[p.slot] ??= [])
      list.push({ id: n, kind, x: at.x, y: at.y, by: seen ? by : -1, to: kind === 'found' || p.slot === to || !p.alive || this.sees(p, at) ? to : -1 })
      if (list.length > 6) list.shift()
    }
  }
  private fall(p: Person, by: Person) {
    const { s } = this
    p.alive = false
    p.warm = 0
    p.deed = 'none'
    s.straws.push({ x: p.x, y: p.y, slot: p.slot, by: by.slot, t: s.t, found: false })
    s.fates.push({ slot: p.slot, by: by.slot, secs: Math.round(s.t / 1000) })
    if (sideOf(p.role) === 1) s.dawn += LATER * 1000
    this.tell('straw', p, by.slot, p.slot)
  }

  step(dt: number) {
    const { s } = this
    s.t += dt * 1000
    if (s.over) return
    for (const p of s.people) {
      p.cool = Math.max(0, p.cool - dt)
      p.hex = Math.max(0, p.hex - dt)
      if (!p.alive) continue
      if (dist(p, p.stepAt) > TRACK.step) {
        s.prints.push({ x: p.x, y: p.y, dir: Math.atan2(p.y - p.stepAt.y, p.x - p.stepAt.x), slot: p.slot, t: s.t })
        p.stepAt = { x: p.x, y: p.y }
      }
      this.busy(p, dt)
    }
    while (s.prints.length && s.t - s.prints[0].t > TRACK.life * 1000) s.prints.shift()
    this.fly(dt)
    const left = (side: Side) => s.people.some((p) => p.alive && sideOf(p.role) === side)
    s.over = !left(2) ? 1 : !left(1) ? 2 : s.t >= s.dawn ? 1 : 0
    if (s.over) s.overAt = s.t
  }
  private busy(p: Person, dt: number) {
    const { s } = this
    if (!p.use) p.spent = false
    if (!p.use || p.spent) return void ((p.deed = 'none'), (p.held = 0))
    const { deed, target } = deedFor(this.place, p, {
      t: s.t, fires: this.lit, pack: s.people.filter((o) => o.role === 'percht').map((o) => o.slot),
      people: s.people.filter((o) => o.alive && this.place.village.sees(p, o)), dolls: s.straws.map((d) => ({ x: d.x, y: d.y, slot: d.found ? d.slot : -1 })),
    })
    if (deed !== p.deed || target !== p.target) (p.deed = deed), (p.target = target), (p.held = 0)
    if (deed === 'none') return
    p.held += dt
    if (p.held < HOLD[deed]) return
    p.deed = 'none'
    p.held = 0
    p.spent = true
    if (deed === 'hex') {
      p.hex = HEX.cool
      this.fall(this.person(target)!, p)
    } else if (deed === 'look') {
      const d = s.straws[target]
      d.found = true
      // Fresh enough, and he reads the way they went.
      if (p.role === 'gendarm') s.hot = { slot: d.by, until: s.t + TRACK.hot * 1000 }
      this.tell('found', d, p.slot, d.slot)
    } else {
      s.fires[target] = s.t + FIRE.burns * 1000
      // Perchten may play along. It just doesn't help anybody.
      if (p.role !== 'percht') s.dawn = Math.max(s.t + 1000, s.dawn - SOONER * 1000)
      this.tell('fire', { x: this.place.fires[target][0], y: this.place.fires[target][1] }, p.slot)
    }
  }
  private fly(dt: number) {
    const { s } = this
    s.balls = s.balls.filter((b) => {
      // In small steps, or it would jump over people.
      for (let k = 0; k < 2; k++) {
        const go = (BALL.speed * dt) / 2
        b.x += Math.cos(b.dir) * go
        b.y += Math.sin(b.dir) * go
        if ((b.left -= go) <= 0 || this.place.village.push(b.x, b.y, 0.05, false)) return false
        const hit = s.people.find((p) => p.alive && p.slot !== b.by && dist(p, b) < R + 0.18)
        if (!hit) continue
        const by = this.person(b.by)!
        hit.warm--
        if (sideOf(by.role) === sideOf(hit.role)) by.harm++
        this.tell('hit', hit, by.slot, hit.slot)
        if (hit.warm <= 0) this.fall(hit, by)
        return false
      }
      return true
    })
  }

  /** Everything this person may know, and not a thing more. */
  world(slot: number): World {
    const { s } = this, p = this.person(slot)!, all = !p.alive || s.over > 0, see = (q: Spot, hide = true) => all || this.sees(p, q, hide)
    const gendarm = p.role === 'gendarm' && p.alive && s.hot.until > s.t
    const tracks: Track[] = []
    for (let i = s.prints.length - 1; i >= 0 && tracks.length < TRACK.most; i--) {
      const q = s.prints[i], hot = gendarm && q.slot === s.hot.slot
      // Once dead, only what is around: there are too many to send.
      if (dist(q, p) < SIGHT && (all || this.place.village.sees(p, q))) tracks.push({ x: q.x, y: q.y, dir: q.dir, age: (s.t - q.t) / 1000 / TRACK.life, hot })
    }
    return {
      t: s.t, dawn: s.dawn, over: s.over,
      me: { slot, role: p.role, x: p.x, y: p.y, dir: p.dir, alive: p.alive, warm: p.warm, cool: p.cool, hex: p.hex, deed: p.deed, prog: p.deed === 'none' ? 0 : p.held / HOLD[p.deed], epoch: p.epoch, ack: p.ack },
      pack: p.role === 'percht' ? s.people.filter((o) => o.role === 'percht').map((o) => o.slot) : [],
      people: s.people.filter((o) => o !== p && o.alive && see(o)).map((o): Seen => ({ slot: o.slot, x: o.x, y: o.y, dir: o.dir, v: o.v, deed: o.deed })),
      dolls: s.straws.filter((d) => see(d)).map((d) => ({ x: d.x, y: d.y, slot: d.found ? d.slot : -1 })),
      found: s.straws.filter((d) => d.found).map((d) => ({ slot: d.slot, role: this.person(d.slot)!.role })),
      tracks,
      balls: s.balls.filter((b) => see(b, false)).map(({ id, x, y, dir }) => ({ id, x, y, dir })),
      fires: this.lit,
      news: s.news[slot] ?? [],
    }
  }
  result(): Report {
    const { s } = this
    return { winner: s.over || null, secs: Math.round((s.over ? s.overAt : s.t) / 1000), fates: s.fates, harm: Object.fromEntries(s.people.map((p) => [p.slot, p.harm])) }
  }
}
