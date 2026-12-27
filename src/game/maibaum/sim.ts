// The night as it really is. Runs on the host's device only; every village gets
// just what its own people can see and hear (`world`).
import { deedAt, HOLD, PEBBLE, SAVE_S, TICKLE_S } from './act'
import { at, carry, newPole, type Pole, type Push, QUIET, RUN, standAt, toPole, wrapA } from './move'
import { routesOf } from './route'
import { type Deeds, type Doing, type Foe, type Mate, type NightResult, type Noise, type NoiseKind, type PoleSeen, type Side, THIEF, WATCH, type World } from './types'
import { RIM, type Spot, type Village } from './village'

export const CRATES = 15
/** The least a pole is worth once it is over the border. */
export const LEAST = 3
/** So long a thief sits in the Wirtshaus. The bigger the gang, the less it is missed, so it sits longer. */
export const caughtFor = (gang: number) => (gang > 3 ? 18 : 12)
/** After grabbing somebody a watchman has to write down the name. */
const NOTE_S = 0.9
const GIGGLE_S = 2.2
/** So long he keeps a straight face afterwards. */
const TOUGH_S = 7
const PEBBLE_S = 9
const WHISTLE_S = 6
/** How long a full lantern lasts. */
export const OIL_S = 45
export const LAMP_R = 2
/** Half the angle of the light. */
export const CONE = 0.56
export const beam = (oil: number) => 3 + 5.5 * Math.min(1, oil * 2)
/** The pale trunk is seen without a lantern, too; washing on it makes it worse. */
export const glimpse = (dressed: number) => 4.2 + 1.6 * Math.min(3, bits(dressed))
const bits = (x: number) => {
  let n = 0
  for (; x; x &= x - 1) n++
  return n
}
/** Longer than this without news, and the computer plays for somebody. */
export const SILENT_S = 2.5

export interface Person extends Mate {
  side: Side
  /** The computer plays. */
  bot: boolean
  act: boolean
  tough: number
  steps: number
  /** ms when their device was last heard of. */
  heard: number
}
interface Ears {
  next: number
  list: (Noise & { t: number })[]
}
export interface SimState {
  t: number
  seed: number
  people: Person[]
  pole: Pole
  up: boolean
  dressed: number
  hand: number
  save: number
  crates: number
  caught: number
  saves: number
  stolen: number
  down: number
  mess: number
  /** Best progress so far, 0 … 1. */
  far: number
  geese: number[]
  dogs: number[]
  creak: number
  bump: number
  /** What each side knows about the pole, the pots and the noises. */
  known: [PoleSeen, PoleSeen]
  knownDown: [number, number]
  ears: [Ears, Ears]
  deeds: Record<number, Deeds>
}
export interface Report {
  x: number
  y: number
  dir: number
  v: number
  sx: number
  sy: number
  act: boolean
  presses: number
}
const dist = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.y - b.y)

export class Sim {
  s: SimState
  private views: [World | null, World | null] = [null, null]

  constructor(readonly v: Village, seed: number, crew: { slot: number; side: Side; bot: boolean }[], old?: SimState | null) {
    if (old) {
      this.s = old
      return
    }
    const h = v.def.home, home = (): PoleSeen => ({ know: 'home', x: h.x, y: h.y, a: h.a, up: false, dressed: 0, hand: -1, save: 0, tough: false })
    this.s = {
      t: 0, seed, people: [], pole: newPole(h), up: false, dressed: 0, hand: -1, save: 0, crates: CRATES, caught: 0, saves: 0, stolen: 0, down: 0, mess: 0, far: 0,
      geese: v.def.geese.map(() => -9), dogs: v.def.dogs.map(() => -9), creak: 0, bump: 0,
      known: [home(), home()], knownDown: [0, 0], ears: [{ next: 0, list: [] }, { next: 0, list: [] }], deeds: {},
    }
    const start = Math.floor(this.rng() * v.def.exits.length), lamp = Math.floor(this.rng() * v.def.lamps.length)
    let n = 0
    for (const c of crew) {
      let x: number, y: number
      if (c.side === THIEF) {
        const e = this.outside(start), k = (n++ - 1) * 0.9
        x = e.x + (Math.abs(e.dx) ? 0 : k)
        y = e.y + (Math.abs(e.dx) ? k : 0)
      } else {
        const l = v.def.lamps[(lamp + n++) % v.def.lamps.length]
        x = l[0] + 0.6
        y = l[1] + 0.6
      }
      const p: Person = {
        slot: c.slot, side: c.side, bot: c.bot, x, y, dir: Math.atan2(h.y - y, h.x - x), v: 0, doing: 'walk', grip: -1, sx: 0, sy: 0, wait: 0, prog: 0, cool: 3, oil: 1,
        epoch: 1, ack: 0, act: false, tough: 0, steps: 0, heard: 0,
      }
      v.resolve(p, 0.3, c.side === WATCH)
      this.s.people.push(p)
      this.s.deeds[c.slot] = { carried: 0, caught: 0, saved: 0, tickled: 0, noise: 0 }
    }
  }
  private rng = () => {
    let t = (this.s.seed = (this.s.seed + 0x6d2b79f5) | 0)
    t = Math.imul(t ^ (t >>> 15), 1 | t)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  /** A place in the meadow at a road, and which way leads out. */
  private outside(exit: number) {
    const e = this.v.def.exits[exit], { w } = this.v
    const dx = e.x <= RIM ? -1 : e.x >= w - RIM ? 1 : 0, dy = dx ? 0 : e.y <= RIM ? -1 : 1
    return { x: e.x + dx * 2.2, y: e.y + dy * 2.2, dx, dy }
  }
  person(slot: number) {
    return this.s.people.find((p) => p.slot === slot)
  }
  private of(side: Side) {
    return this.s.people.filter((p) => p.side === side)
  }

  /**
   * What a device (or a bot) says about its person. Walking is believed as long as it is
   * possible; everybody else gets put back where they belong.
   */
  report(slot: number, r: Report) {
    const p = this.person(slot), { s } = this
    if (!p) return
    const secs = Math.min(1, (s.t - p.heard) / 1000)
    p.heard = s.t
    p.sx = r.sx
    p.sy = r.sy
    p.act = r.act
    if (p.doing === 'walk') {
      if (dist(p, r) > (RUN.thief + 0.6) * secs + 1.3) p.epoch = (p.epoch + 1) & 255
      else {
        const to = { x: r.x, y: r.y }
        this.v.resolve(to, 0.28, p.side === WATCH)
        p.x = to.x
        p.y = to.y
        p.dir = r.dir
        p.v = Math.min(RUN.thief, r.v)
      }
    } else if (p.doing !== 'hold') p.v = 0
    if (((r.presses - p.ack) & 255) !== 0) {
      p.ack = r.presses & 255
      this.press(p)
    }
  }
  /** The computer takes over for somebody who went silent, or hands back. */
  steer(p: Person, bot: boolean) {
    if (p.bot === bot) return
    p.bot = bot
    if (bot) p.epoch = (p.epoch + 1) & 255
  }

  // ---------- the button ----------

  private press(p: Person) {
    const { s, v } = this
    // Decided by where people are now, not by where they were a step ago.
    this.views = [null, null]
    const me = this.world(p.side).mates.find((m) => m.slot === p.slot)
    if (!me) return
    const d = deedAt(v, this.world(p.side), me)
    if (!d || HOLD.includes(d.verb)) return
    if (d.verb === 'lift') {
      if (this.s.people.some((q) => q.doing === 'hold' && q.grip === d.target)) return
      p.doing = 'hold'
      p.grip = d.target
      if (this.holders().length === 2) this.noise('lift', p, 4, THIEF)
      s.up = true
    } else if (d.verb === 'drop') this.letGo(p, false)
    else if (d.verb === 'pebble') {
      p.cool = PEBBLE_S
      const dx = Math.cos(p.dir), dy = Math.sin(p.dir), far = this.v.ray(p.x, p.y, dx, dy, PEBBLE)
      this.noise('clatter', { x: p.x + dx * (far - 0.2), y: p.y + dy * (far - 0.2) }, 12, THIEF)
    } else if (d.verb === 'whistle') {
      p.cool = WHISTLE_S
      this.noise('whistle', p, 40, WATCH, p.slot)
    } else if (d.verb === 'grab') {
      const t = this.person(d.target)
      if (!t || t.doing === 'caught') return
      if (t.doing === 'hold') this.letGo(t, true)
      s.caught++
      s.crates = Math.max(LEAST, s.crates - 1)
      s.deeds[p.slot].caught++
      this.noise('caught', t, 60, WATCH, t.slot)
      Object.assign(t, { doing: 'caught' as Doing, wait: caughtFor(this.of(THIEF).length), prog: 0, v: 0, grip: -1 })
      p.wait = NOTE_S
    }
    this.views = [null, null]
  }
  private holders = () => this.s.people.filter((p) => p.doing === 'hold')
  /** `torn`: not of their own free will. */
  private letGo(p: Person, torn: boolean) {
    const { s } = this, speed = Math.hypot(s.pole.vx, s.pole.vy) + Math.abs(s.pole.w) * 2
    p.doing = 'walk'
    p.grip = -1
    const left = this.holders().length
    if (left === 1) this.noise('drop', s.pole, torn || speed > 0.5 ? 13 : 3.5, THIEF)
    if (!left) {
      s.up = false
      s.pole.vx = s.pole.vy = s.pole.w = 0
    }
  }

  // ---------- sound and sight ----------

  /** `side` made it (null: nobody in particular). It carries `reach` metres, less through walls and next to a fountain. */
  noise(kind: NoiseKind, where: Spot, reach: number, side: Side | null, by = -1) {
    const { s, v } = this
    if (v.murmur(where)) reach *= reach < 30 ? 0.6 : 1
    for (const to of [THIEF, WATCH] as const) {
      const mine = side === to, ears = s.ears[to]
      const near = Math.min(...this.of(to).filter((p) => p.doing !== 'caught').map((p) => dist(p, where) * (v.sees(p, where) ? 1 : 1.25)))
      if (!mine && near > reach) continue
      // The further away, the less sure where it came from.
      const off = mine || reach > 30 ? 0 : Math.min(2.5, near * 0.16), a = this.rng() * 7
      ears.next = (ears.next + 1) & 0xffff
      ears.list.push({ id: ears.next, kind, x: where.x + Math.cos(a) * off, y: where.y + Math.sin(a) * off, mine, reach: mine || side === null ? Math.min(25, reach) : 0, by: mine || reach > 30 ? by : -1, t: s.t })
    }
  }
  private blame(where: Spot) {
    const { s } = this, by = this.of(THIEF).filter((p) => p.doing !== 'caught').sort((a, b) => dist(a, where) - dist(b, where))[0]
    s.mess++
    if (by) s.deeds[by.slot].noise++
  }
  /** Can this side see somebody of the other? */
  private spotted(side: Side, q: Person) {
    const { v } = this, still = q.v < QUIET, hidden = q.side === THIEF && still && q.doing !== 'hold' && v.inBush(q)
    return this.of(side).some((p) => {
      if (p.doing === 'caught') return false
      const d = dist(p, q)
      if (d > 15) return false
      if (side === THIEF) return v.sees(p, q)
      if (d < (hidden ? 1 : 1.9)) return v.sees(p, q)
      if (hidden) return false
      const lit = d < beam(p.oil) && Math.abs(wrapA(Math.atan2(q.y - p.y, q.x - p.x) - p.dir)) < CONE
      return (lit || (d < 11 && v.underLamp(q))) && v.sees(p, q)
    })
  }
  /** Does a watchman see this piece of wood, or the place where it should be? */
  private looksAt(l: { x: number; y: number; a: number }, dressed: number) {
    const { v } = this
    return this.of(WATCH).some((p) => [-3.6, -1.8, 0, 1.8, 3.6].some((o) => {
      const q = at(l, o), d = dist(p, q)
      return (d < glimpse(dressed) || (d < beam(p.oil) && Math.abs(wrapA(Math.atan2(q.y - p.y, q.x - p.x) - p.dir)) < CONE)) && v.sees(p, q)
    }))
  }
  private look() {
    const { s, v } = this, { pole } = s, atHome = !s.up && this.isHome()
    const now: PoleSeen = { know: atHome ? 'home' : 'seen', x: pole.x, y: pole.y, a: pole.a, up: s.up, dressed: s.dressed, hand: s.hand, save: s.save / SAVE_S, tough: (this.person(s.hand)?.tough ?? 0) > 0 }
    s.known[THIEF] = now
    const old = s.known[WATCH]
    if (this.looksAt(pole, s.dressed) || s.stolen) s.known[WATCH] = now
    else if (old.know !== 'gone') s.known[WATCH] = { ...old, know: this.looksAt(old, 0) ? 'gone' : old.know === 'seen' ? 'last' : old.know, hand: -1, save: 0 }
    for (const [i, [x, y]] of v.def.cans.entries())
      for (const side of [THIEF, WATCH] as const)
        if ((s.down ^ s.knownDown[side]) & (1 << i) && this.of(side).some((p) => dist(p, { x, y }) < 8 && v.sees(p, { x, y }))) s.knownDown[side] ^= 1 << i
  }
  private isHome() {
    const h = this.v.def.home
    return dist(this.s.pole, h) < 0.8
  }

  /** Everything `side` may know at this moment. */
  world(side: Side): World {
    const old = this.views[side]
    if (old) return old
    const { s } = this, near = (n: number) => Math.round(n * 100) / 100
    return (this.views[side] = {
      side, t: s.t, crates: s.crates, stolen: s.stolen, down: s.knownDown[side],
      mates: this.of(side).map(({ slot, x, y, dir, v, doing, grip, sx, sy, wait, prog, cool, oil, epoch, ack }) => ({ slot, x: near(x), y: near(y), dir, v, doing, grip, sx, sy, wait, prog, cool, oil, epoch, ack })),
      foes: this.of(side === THIEF ? WATCH : THIEF).filter((q) => q.doing !== 'caught' && this.spotted(side, q)).map(({ slot, x, y, dir, v, doing, oil }): Foe => ({ slot, x: near(x), y: near(y), dir, v, doing, oil })),
      pole: { ...s.known[side] },
      noises: s.ears[side].list.slice(-24).map(({ t: _, ...n }) => n),
    })
  }

  // ---------- time passes ----------

  step(dt: number) {
    const { s, v } = this
    s.t += dt * 1000
    this.views = [null, null]
    for (const e of s.ears) e.list = e.list.filter((n) => s.t - n.t < 700)
    if (s.stolen) return
    for (const p of s.people) {
      p.cool = Math.max(0, p.cool - dt)
      p.tough = Math.max(0, p.tough - dt)
      p.wait = Math.max(0, p.wait - dt)
      if (p.side === WATCH) {
        const lamp = v.def.lamps.some(([x, y]) => dist(p, { x, y }) < LAMP_R)
        if (lamp && p.oil < 0.8) this.noise('refill', p, 0, WATCH, p.slot)
        p.oil = lamp ? 1 : Math.max(0, p.oil - dt / OIL_S)
      }
      if (p.doing === 'giggle' && !p.wait) p.doing = 'walk'
      if (p.doing === 'caught' && !p.wait) this.comeBack(p)
      this.held(p, dt)
    }
    this.haul(dt)
    this.steps(dt)
    this.wake()
    this.look()
    this.views = [null, null]
  }

  /** Buttons that take a while. */
  private held(p: Person, dt: number) {
    const { s, v } = this
    const d = p.act ? deedAt(v, this.world(p.side), p) : null
    if (!d || !HOLD.includes(d.verb)) {
      if (p.doing === 'hand' || p.doing === 'tickle') {
        p.doing = 'walk'
        p.prog = 0
      }
      if (s.hand === p.slot) (s.hand = -1), (s.save = 0)
      return
    }
    if (d.verb === 'hand') {
      if (s.hand >= 0 && s.hand !== p.slot) return
      if (s.hand < 0) {
        s.hand = p.slot
        s.save = 0
        p.doing = 'hand'
        // By custom nobody carries it any further.
        for (const t of this.holders()) this.letGo(t, true)
        this.views = [null, null]
      }
      s.save += dt
      p.prog = s.save / SAVE_S
      if (s.save >= SAVE_S) this.bringHome(p)
    } else {
      const guard = this.person(d.target)
      p.doing = 'tickle'
      p.prog += dt / TICKLE_S
      if (p.prog < 1 || !guard) return
      Object.assign(guard, { doing: 'giggle' as Doing, wait: GIGGLE_S, prog: 0, tough: GIGGLE_S + TOUGH_S })
      s.hand = -1
      s.save = 0
      p.doing = 'walk'
      p.prog = 0
      s.deeds[p.slot].tickled++
      this.noise('giggle', guard, 12, null)
      this.views = [null, null]
    }
  }
  private bringHome(p: Person) {
    const { s } = this
    s.saves++
    s.crates = Math.max(LEAST, s.crates - 2)
    s.deeds[p.slot].saved++
    s.pole = newPole(this.v.def.home)
    s.up = false
    s.hand = -1
    s.save = 0
    p.doing = 'walk'
    p.prog = 0
    const home: PoleSeen = { know: 'home', ...this.v.def.home, up: false, dressed: s.dressed, hand: -1, save: 0, tough: false }
    s.known = [home, { ...home }]
    this.noise('saved', p, 60, WATCH, p.slot)
    this.views = [null, null]
  }
  private comeBack(p: Person) {
    const { v } = this, watch = this.of(WATCH)
    // Anywhere on the border, but not into somebody's arms.
    const all = v.def.exits.map((_, i) => this.outside(i)), far = all.filter((e) => watch.every((w) => dist(w, e) > 9)), e = (far.length ? far : all)[Math.floor(this.rng() * (far.length || all.length))]
    Object.assign(p, { x: e.x, y: e.y, dir: Math.atan2(-e.dy, -e.dx), doing: 'walk' as Doing, epoch: (p.epoch + 1) & 255, v: 0 })
  }

  private haul(dt: number) {
    const { s, v } = this, { pole } = s, who = this.holders()
    if (who.length && s.hand < 0) {
      const push: Push[] = who.map((p) => ({ grip: p.grip, x: p.sx, y: p.sy }))
      let hit = 0
      for (let i = 0; i < 2; i++) hit = Math.max(hit, carry(pole, push, v, dt / 2))
      const speed = Math.hypot(pole.vx, pole.vy)
      for (const p of who) {
        const to = standAt(pole, p.grip)
        p.v = dist(p, to) / dt
        p.x = to.x
        p.y = to.y
        p.dir = p.sx || p.sy ? Math.atan2(p.sy, p.sx) : p.dir
        s.deeds[p.slot].carried += speed * dt
      }
      s.creak -= dt
      s.bump -= dt
      if (hit > 0.45 && s.bump <= 0) {
        s.bump = 0.7
        const ends = [at(pole, -4), at(pole, 4)].sort((a, b) => v.room(a.x, a.y, false) - v.room(b.x, b.y, false))
        this.noise('bump', ends[0], 5 + hit * 5, THIEF)
        this.blame(ends[0])
      }
      if (s.creak <= 0 && speed + Math.abs(pole.w) > 0.25) {
        s.creak = 0.65
        this.noise('creak', pole, who.length < 2 ? 9 : 1.2 + who.length * 0.9 + speed * 3, THIEF)
      }
      if (!v.inside(pole.x, pole.y)) s.stolen = Math.max(1, Math.round(s.t))
      else if (Math.floor(s.t / 1000) !== Math.floor((s.t - dt * 1000) / 1000)) s.far = Math.max(s.far, this.progress())
      if (s.stolen) {
        s.far = 1
        this.noise('stolen', pole, 60, THIEF)
        this.look()
      }
    }
  }
  private progress() {
    const r = routesOf(this.v), best = (l: { x: number; y: number; a: number }) => Math.min(...this.v.def.exits.map((_, i) => r.left(i, l)))
    const all = best(this.v.def.home), now = best(this.s.pole)
    return now < all ? 1 - now / all : 0
  }

  private steps(dt: number) {
    for (const p of this.s.people) {
      if (p.doing !== 'walk' || p.v <= QUIET) {
        p.steps = Math.min(p.steps, 0.15)
        continue
      }
      p.steps -= dt
      if (p.steps > 0) continue
      p.steps = 0.42
      this.noise('step', p, p.side === THIEF ? 6.5 : 8, p.side, p.slot)
    }
  }
  /** Geese, dogs, pots and washing: whoever or whatever comes too close. */
  private wake() {
    const { s, v } = this, { pole } = s, t = s.t / 1000, walking = s.people.filter((p) => p.doing !== 'caught' && v.inside(p.x, p.y))
    for (const [i, [x, y]] of v.def.geese.entries()) {
      if (t - s.geese[i] < 3.5) continue
      const g = { x, y }
      // Geese don't care who it is.
      if (walking.some((p) => dist(p, g) < (p.v > QUIET ? 2.6 : 1.1)) || (s.up && toPole(pole, g) < 1.1)) {
        s.geese[i] = t
        this.noise('geese', g, 15, null)
        if (walking.some((p) => p.side === THIEF && dist(p, g) < 4)) this.blame(g)
      }
    }
    for (const [i, [x, y]] of v.def.dogs.entries()) {
      if (t - s.dogs[i] < 1.3) continue
      // He knows the watchmen.
      if (walking.some((p) => p.side === THIEF && dist(p, { x, y }) < (p.v > QUIET ? 4.2 : 2.3))) {
        s.dogs[i] = t
        this.noise('dog', { x, y }, 13, null)
      }
    }
    for (const [i, [x, y]] of v.def.cans.entries()) {
      if (s.down & (1 << i)) continue
      const c = { x, y }
      if (walking.some((p) => p.v > QUIET && dist(p, c) < 0.55) || (s.up && toPole(pole, c) < 0.35)) {
        s.down |= 1 << i
        this.noise('clatter', c, 12, null)
        if (walking.some((p) => p.side === THIEF && dist(p, c) < 5)) this.blame(c)
      }
    }
    if (!s.up) return
    const a = at(pole, -4), b = at(pole, 4)
    for (const [i, l] of v.def.lines.entries()) {
      if (s.dressed & (1 << i) || !cross(a, b, { x: l[0], y: l[1] }, { x: l[2], y: l[3] })) continue
      s.dressed |= 1 << i
      this.noise('flap', pole, 8, THIEF)
      this.blame(pole)
    }
  }

  result(): NightResult {
    const { s } = this
    const deeds = Object.fromEntries(Object.entries(s.deeds).map(([k, d]) => [k, { ...d, carried: Math.round(d.carried) }]))
    return {
      stolen: s.stolen > 0, crates: s.stolen ? s.crates : Math.min(3, Math.floor(s.far * 4)), caught: s.caught, saves: s.saves, far: Math.round(s.far * 100),
      secs: Math.round((s.stolen || s.t) / 1000), mess: s.mess, deeds,
    }
  }
}

/** Do two lines cross? */
function cross(a: Spot, b: Spot, c: Spot, d: Spot) {
  const side = (p: Spot, q: Spot, r: Spot) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x)
  return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0
}
