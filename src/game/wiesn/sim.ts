// What the host decides during a shift: orders, beer, food, drunks, money.
// The waiters walk by themselves (shift.ts) and report where they are and what
// their hands do. The whole state is plain JSON, so the host can put it away and
// go on after a reload.
import { type Deed, deedAt, fits, VERBS, wanted } from './act'
import { CAREFUL, MAX_WEIGHT, R, turn, WEIGHT, weightOf } from './move'
import { nearest, type Tent, WAYS } from './tents'
import { type Crowd, type Deeds, type Drunk, GOODS, type Good, type Load, noLoad, noOrder, type Report, type Table, type Waiter, type World, type WzEvent } from './types'

export const PRICE: Record<Good, number> = { beer: 15, brezn: 7, radi: 8, hendl: 17 }
export const KEG = 20
export const SPIT = 4
const GLASSES = 44
const ROAST_S = 13
const KEEP_S = 17
const WASH_S = 0.9
const TIP_S = 22
const PUDDLE_S = 24
export const PROSIT_S = 7
const PROSIT_EVERY = 52
const WHISTLE_R = 3.4
export const WHISTLE_S = 6
export const MAX_STREAK = 5
/** Thanks from the landlord for everybody who finds the door with your help. */
export const OUT_EURO = 12

const CROWD: Record<Crowd, { guests: number; patience: number; drunks: number; thirst: number }> = {
  gentle: { guests: 0.85, patience: 1.35, drunks: 2, thirst: 0.22 },
  regular: { guests: 1.15, patience: 0.95, drunks: 4, thirst: 0.4 },
  wild: { guests: 1.5, patience: 0.75, drunks: 7, thirst: 0.6 },
}

export interface HostWaiter extends Waiter {
  vx: number
  vy: number
  act: boolean
  /** The press that has not been dealt with yet. */
  press: boolean
  job: { verb: Deed['verb']; n: number; s: number } | null
  /** Shift time in ms until which nothing can knock them again. */
  safe: number
  stun: number
}
interface HostTable extends Table {
  /** Seconds left in this phase, where it has an end by itself. */
  left: number
  /** Seconds a full patience lasts. */
  span: number
  rounds: number
  /** Beer inside them. */
  drunk: number
  bill: number
  mood: number
  tipLeft: number
}
interface HostDrunk extends Drunk {
  tx: number
  ty: number
  /** Seconds they stay in this mood. */
  left: number
  rage: number
  by: number
}
export interface SimState extends World {
  waiters: HostWaiter[]
  drunks: HostDrunk[]
  tables: HostTable[]
  seed: number
  nextId: number
  washed: number
  /** Glasses in pieces; the cellar sends new ones. */
  broken: number
  mended: number
  lastGuest: number
  nextProsit: number
  report: Report
}

export interface Member {
  slot: number
  bot: boolean
}
export const newDeeds = (): Deeds => ({ beer: 0, food: 0, tips: 0, thrown: 0, spilled: 0 })

export class Sim {
  s: SimState
  private out: WzEvent[] = []

  constructor(
    readonly tent: Tent,
    readonly crowd: Crowd,
    /** How long the shift lasts, seconds. */
    readonly length: number,
    seed: number,
    saved?: SimState | null,
  ) {
    this.s = saved ?? {
      t: 0, sales: 0, tips: 0, streak: 0, clean: GLASSES, dirty: 0, prosit: 0,
      waiters: [], drunks: [], puddles: [],
      tables: tent.tables.map(() => ({ phase: 'free', size: 0, want: noOrder(), patience: 1, empty: 0, tip: 0, kind: 0, left: 0, span: 1, rounds: 0, drunk: 0, bill: 0, mood: 1, tipLeft: 0 })),
      taps: tent.of('T').map(() => ({ level: KEG, fresh: false })),
      spits: tent.of('K').map(() => ({ phase: 'cold', at: 0, n: 0 })),
      counters: tent.of('C').map(noLoad),
      seed: seed % 2147483646 || 1, nextId: 1, washed: 0, broken: 0, mended: 0, lastGuest: -9, nextProsit: PROSIT_EVERY,
      report: { sales: 0, tips: 0, served: 0, angry: 0, thrown: 0, spilled: 0, deeds: {} },
    }
  }

  private rnd = () => (this.s.seed = (this.s.seed * 16807) % 2147483647) / 2147483647
  /** Hands over what happened since the last call. */
  events(): WzEvent[] {
    const e = this.out
    this.out = []
    return e
  }
  waiter = (slot: number) => this.s.waiters.find((w) => w.slot === slot)
  private deeds = (slot: number) => (this.s.report.deeds[slot] ??= newDeeds())

  /** Who is on their feet right now. New faces start at a `P`; what leavers carried goes with them. */
  setCrew(crew: Member[]) {
    const { s, tent } = this
    for (const w of s.waiters)
      if (!crew.some((c) => c.slot === w.slot)) {
        for (const d of s.drunks) if (d.by === w.slot) this.release(d)
        s.clean += w.load.beer + w.load.empty
      }
    s.waiters = s.waiters.filter((w) => crew.some((c) => c.slot === w.slot))
    for (const { slot } of crew) {
      if (this.waiter(slot)) continue
      const p = tent.spawns[slot % tent.spawns.length], a = slot * 2.4
      const at = tent.resolve({ x: p.x + Math.sin(a) * 0.8, y: p.y + Math.cos(a) * 0.5 }, R)
      s.waiters.push({
        slot, ...at, dir: 0, v: 0, vx: 0, vy: 0, load: noLoad(), drag: 0, knock: 0, kx: 0, ky: 0, epoch: 1 + Math.floor(this.rnd() * 250), ack: 0, prog: 0,
        stunned: false, breath: 0, act: false, press: false, job: null, safe: 0, stun: 0,
      })
      this.deeds(slot)
    }
  }

  /** A device says where its waiter is and what the thumb does. `presses` counts up, so a lost packet loses nothing. */
  report(slot: number, r: { x: number; y: number; vx: number; vy: number; dir: number; act: boolean; presses: number; whistles: number }, lastWhistle: number): number {
    const w = this.waiter(slot)
    if (!w) return lastWhistle
    const at = this.tent.resolve({ x: Math.max(0.5, Math.min(this.tent.w - 0.5, r.x)), y: Math.max(0.5, Math.min(this.tent.h - 0.5, r.y)) }, R)
    w.x = at.x
    w.y = at.y
    w.vx = r.vx
    w.vy = r.vy
    w.v = Math.hypot(r.vx, r.vy)
    w.dir = r.dir
    w.act = r.act
    if ((r.presses & 255) !== w.ack) {
      w.ack = r.presses & 255
      w.press = true
    }
    if (r.whistles !== lastWhistle && lastWhistle >= 0) this.whistle(w)
    return r.whistles
  }

  // ---------- one step ----------

  step(dt: number) {
    const { s } = this
    s.t += dt * 1000
    const now = s.t / 1000
    this.glasses(dt)
    this.song(now, dt)
    for (const p of s.spits) this.roast(p, dt)
    s.puddles = s.puddles.filter((p) => (p.wet -= dt / PUDDLE_S) > 0)
    this.arrivals(now)
    s.tables.forEach((t, i) => this.table(t, i, dt))
    for (const d of s.drunks) this.stagger(d, dt)
    for (const w of s.waiters) this.serve(w, dt)
  }

  private glasses(dt: number) {
    const { s } = this
    if (s.dirty > 0 && (s.washed += dt) >= WASH_S) {
      s.washed = 0
      s.dirty--
      s.clean++
    }
    if (s.broken > 0 && (s.mended += dt) >= 5) {
      s.mended = 0
      s.broken--
      s.clean++
    }
  }

  private song(now: number, dt: number) {
    const { s } = this
    s.prosit = Math.max(0, s.prosit - dt)
    if (now < s.nextProsit || now > this.length - 12) return
    s.nextProsit = now + PROSIT_EVERY
    s.prosit = PROSIT_S
    this.out.push({ t: 'prosit' })
    // Everybody raises their glass, and then it is empty.
    for (const t of s.tables) if (t.phase === 'eat') t.left = Math.min(t.left, PROSIT_S)
    for (const d of s.drunks) if (d.mood === 'sway') (d.mood = 'sing'), (d.left = PROSIT_S)
  }

  private roast(p: SimState['spits'][number], dt: number) {
    const i = this.s.spits.indexOf(p)
    if (p.phase === 'roast' && (p.at += dt / ROAST_S) >= 1) {
      Object.assign(p, { phase: 'done', at: 1 })
      this.out.push({ t: 'done', spit: i })
    } else if (p.phase === 'done' && (p.at -= dt / KEEP_S) <= 0) {
      Object.assign(p, { phase: 'burnt', at: 0 })
      this.out.push({ t: 'burnt', spit: i })
    }
  }

  // ---------- guests ----------

  /** How many tables should be busy: more hands, more guests, and it fills up during the shift. */
  private busy(now: number) {
    const hands = Math.max(1, this.s.waiters.length)
    const ramp = 0.65 + 0.35 * Math.min(1, now / (this.length * 0.45))
    return Math.min(this.tent.tables.length, (1.6 + 1.05 * hands) * ramp * CROWD[this.crowd].guests)
  }
  private arrivals(now: number) {
    const { s } = this
    if (now - s.lastGuest < 2.2 || now > this.length - 20) return
    const seated = s.tables.filter((t) => t.phase !== 'free').length
    if (seated >= this.busy(now)) return
    // Nobody sits down between dirty glasses.
    const free = s.tables.filter((t) => t.phase === 'free' && !t.empty && !t.tip && t.left <= 0)
    if (!free.length) return
    s.lastGuest = now
    const t = free[Math.floor(this.rnd() * free.length)]
    const late = Math.min(1, now / this.length)
    const size = 2 + Math.floor(this.rnd() * (2.4 + 2.6 * late))
    Object.assign(t, { phase: 'look', size, left: 1.5 + this.rnd() * 2, rounds: 1 + Math.floor(this.rnd() * 2.6), drunk: 0, kind: 1 + Math.floor(this.rnd() * 250), want: noOrder(), patience: 1 })
  }
  private order(t: HostTable, i: number) {
    t.want = noOrder()
    for (let g = 0; g < t.size; g++) {
      if (g < 1 || this.rnd() < 0.86) t.want.beer++
      if (this.rnd() < 0.4) {
        const r = this.rnd()
        t.want[r < 0.42 ? 'brezn' : r < 0.68 ? 'radi' : 'hendl']++
      }
    }
    const food = t.want.brezn + t.want.radi + t.want.hendl
    t.bill = GOODS.reduce((a, g) => a + t.want[g] * PRICE[g], 0)
    t.span = (34 + 3 * t.want.beer + 5 * food + t.want.hendl * 3) * CROWD[this.crowd].patience * (this.s.waiters.length < 2 ? 1.25 : 1)
    t.patience = 1
    t.phase = 'order'
    this.out.push({ t: 'order', table: i })
  }
  private table(t: HostTable, i: number, dt: number) {
    const { s, tent } = this, b = tent.tables[i]
    if (t.tip && (t.tipLeft -= dt) <= 0) t.tip = 0 // well, if nobody wants it
    if (t.tip)
      for (const w of s.waiters)
        if (nearest(b, w.x, w.y).d < 0.75) {
          s.tips += t.tip
          this.deeds(w.slot).tips += t.tip
          this.out.push({ t: 'tip', by: w.slot, table: i, euro: t.tip })
          t.tip = 0
          break
        }
    if (t.phase === 'free') return void (t.left = Math.max(0, t.left - dt))
    if (t.phase === 'order') {
      if (s.prosit > 0) return // nobody is cross during a song
      const trouble = s.drunks.some((d) => d.mood === 'rowdy' && nearest(b, d.x, d.y).d < 2)
      t.patience -= (dt / t.span) * (trouble ? 2.2 : 1)
      if (t.patience > 0) return
      this.out.push({ t: 'angry', table: i })
      s.report.angry++
      s.streak = 0
      this.leave(t, 3)
      return
    }
    if ((t.left -= dt) > 0) return
    if (t.phase === 'look') return this.order(t, i)
    // Finished: money on the table, and maybe one more.
    t.empty += t.drunk
    const heads = t.drunk / Math.max(1, t.size)
    t.drunk = 0
    t.tip += Math.max(1, Math.round(t.bill * (0.05 + 0.15 * t.mood) * (1 + 0.2 * s.streak)))
    t.tipLeft = TIP_S
    const { drunks, thirst } = CROWD[this.crowd]
    if (t.size > 1 && s.drunks.length < Math.min(drunks, 1 + s.waiters.length + (this.crowd === 'wild' ? 2 : 0)) && this.rnd() < thirst + heads * 0.2) {
      this.getUp(b, t.kind)
      t.size--
    }
    if (--t.rounds > 0) Object.assign(t, { phase: 'look', left: 2 + this.rnd() * 3 })
    else this.leave(t, 4)
  }
  private leave(t: HostTable, pause: number) {
    Object.assign(t, { phase: 'free', size: 0, left: pause, want: noOrder(), patience: 1 })
  }

  // ---------- drunks ----------

  private getUp(b: { x: number; y: number; w: number; h: number }, kind: number) {
    const { s, tent } = this, spots: [number, number][] = []
    for (let x = b.x - 1; x <= b.x + b.w; x++) for (let y = b.y - 1; y <= b.y + b.h; y++) if (!tent.isSolid(x, y)) spots.push([x, y])
    if (!spots.length) return
    const [x, y] = spots[Math.floor(this.rnd() * spots.length)]
    s.drunks.push({ id: s.nextId, x: x + 0.5, y: y + 0.5, dir: this.rnd() * 6, mood: 'sway', kind: (kind + s.nextId) % 250, tx: x, ty: y, left: 0, rage: 0, by: 0 })
    s.nextId = (s.nextId % 250) + 1
    this.out.push({ t: 'drunk', x: x + 0.5, y: y + 0.5 })
  }
  private release(d: HostDrunk) {
    d.by = 0
    d.mood = 'sway'
    d.tx = Math.floor(d.x)
    d.ty = Math.floor(d.y)
  }
  private stagger(d: HostDrunk, dt: number) {
    const { s, tent } = this
    if (d.mood === 'held') {
      const w = this.waiter(d.by)
      if (!w) return this.release(d)
      const gx = w.x - Math.sin(w.dir) * 0.72, gy = w.y - Math.cos(w.dir) * 0.72, e = 1 - Math.exp(-dt * 9)
      d.x += (gx - d.x) * e
      d.y += (gy - d.y) * e
      d.dir = Math.atan2(w.x - d.x, w.y - d.y)
      tent.resolve(d, 0.2)
      return
    }
    d.left -= dt
    d.rage += dt / (this.crowd === 'wild' ? 32 : 48)
    if (d.mood === 'sing') {
      d.dir += Math.sin(s.t / 300 + d.id) * dt * 2
      if (d.left > 0) return
      d.mood = 'sway'
    }
    if (d.mood === 'flee' && d.left <= 0) this.release(d)
    if (d.mood === 'sway' && d.rage >= 1) {
      d.mood = 'rowdy'
      this.out.push({ t: 'rowdy', x: d.x, y: d.y })
    }
    const gx = d.tx + 0.5, gy = d.ty + 0.5, far = Math.hypot(gx - d.x, gy - d.y)
    if (far < 0.25) {
      if (d.mood === 'sway' && this.rnd() < 0.09) return void Object.assign(d, { mood: 'sing', left: 1.5 + this.rnd() * 2.5 })
      return this.wander(d)
    }
    const speed = d.mood === 'flee' ? 3 : d.mood === 'rowdy' ? 1.75 : 0.95
    d.dir = turn(d.dir, Math.atan2(gx - d.x, gy - d.y), dt * 4)
    const sway = d.mood === 'flee' ? 0 : Math.sin(s.t / 480 + d.id * 1.7) * 0.75
    d.x += (((gx - d.x) / far) * speed + Math.cos(d.dir) * sway) * dt
    d.y += (((gy - d.y) / far) * speed - Math.sin(d.dir) * sway) * dt
    tent.resolve(d, R)
  }
  /** The next metre. Mostly straight on, never behind the bar; the rowdy ones go where the beer is. */
  private wander(d: HostDrunk) {
    const { s, tent } = this, x = d.tx, y = d.ty
    if (d.mood === 'rowdy') {
      const prey = s.waiters.filter((w) => weightOf(w.load) > 0).sort((a, b) => Math.hypot(a.x - d.x, a.y - d.y) - Math.hypot(b.x - d.x, b.y - d.y))[0]
      const p = prey && tent.towards(tent.field({ x: Math.floor(prey.x), y: Math.floor(prey.y), w: 1, h: 1 }), x + 0.5, y + 0.5)
      if (p) return void ((d.tx = Math.floor(p.x)), (d.ty = Math.floor(p.y)))
    }
    const ways = WAYS.filter(([dx, dy]) => !tent.isSolid(x + dx, y + dy)).map(([dx, dy]) => {
      const ahead = dx * Math.sin(d.dir) + dy * Math.cos(d.dir)
      const others = s.drunks.some((o) => o !== d && o.tx === x + dx && o.ty === y + dy)
      return { dx, dy, w: (ahead > 0.5 ? 5 : ahead < -0.5 ? 0.15 : 1.3) * (tent.isStaff(x + dx, y + dy) ? 0.02 : 1) * (others ? 0.05 : 1) }
    })
    let r = this.rnd() * ways.reduce((a, q) => a + q.w, 0)
    const go = ways.find((q) => (r -= q.w) <= 0) ?? ways[0]
    if (go) (d.tx += go.dx), (d.ty += go.dy)
  }
  private whistle(w: HostWaiter) {
    if (w.breath > 0) return
    w.breath = WHISTLE_S
    this.out.push({ t: 'whistle', by: w.slot, x: w.x, y: w.y })
    const { tent } = this
    for (const d of this.s.drunks) {
      if (d.mood === 'held' || Math.hypot(d.x - w.x, d.y - w.y) > WHISTLE_R) continue
      // Out of the way: a free metre further off, and off the waiter's path if there is one.
      const x = Math.floor(d.x), y = Math.floor(d.y), here = Math.hypot(d.x - w.x, d.y - w.y)
      const score = (tx: number, ty: number) => {
        const ox = tx + 0.5 - w.x, oy = ty + 0.5 - w.y
        return Math.hypot(ox, oy) - here + Math.abs(ox * Math.cos(w.dir) - oy * Math.sin(w.dir)) * 1.4
      }
      const spots = [-2, -1, 0, 1, 2].flatMap((dy) => [-2, -1, 0, 1, 2].map((dx) => [x + dx, y + dy] as const))
        .filter(([tx, ty]) => !tent.isSolid(tx, ty) && !(Math.abs(tx - x) === 2 && tent.isSolid((tx + x) / 2, ty)) && !(Math.abs(ty - y) === 2 && tent.isSolid(tx, (ty + y) / 2)))
        .sort((a, b) => score(...b) - score(...a))
      if (spots[0]) Object.assign(d, { mood: 'flee', left: 1.1, tx: spots[0][0], ty: spots[0][1], rage: Math.max(0, Math.min(0.8, d.rage) - 0.25) })
    }
  }

  // ---------- waiters ----------

  private serve(w: HostWaiter, dt: number) {
    const { s } = this
    w.breath = Math.max(0, w.breath - dt)
    w.stun = Math.max(0, w.stun - dt)
    w.stunned = w.stun > 0
    this.collide(w)
    if (w.stunned) {
      w.job = null
      w.press = false
      w.prog = 0
      return
    }
    if (w.drag) {
      const door = this.tent.exits.find((e) => Math.hypot(e.x - w.x, e.y - w.y) < 1.35)
      if (door) this.throwOut(w, door)
    }
    if (w.press) {
      w.press = false
      const deed = deedAt(this.tent, s, w)
      w.job = deed && VERBS[deed.verb] > 0 ? { verb: deed.verb, n: deed.n, s: 0 } : null
      if (deed && !w.job) this.perform(w, deed.verb, deed.n)
    }
    const j = w.job
    if (!j) return void (w.prog = 0)
    const still = deedAt(this.tent, s, w)
    if (!w.act || !still || still.verb !== j.verb || still.n !== j.n) {
      w.job = null
      w.prog = 0
      return
    }
    const secs = VERBS[j.verb], before = j.s
    j.s += dt
    // Many hands: the hammer and the mop go faster with two.
    if (j.verb === 'hammer' || j.verb === 'mop') j.s += dt * s.waiters.filter((o) => o !== w && o.job?.verb === j.verb && o.job.n === j.n).length * 0.6
    if (j.verb === 'hammer' && Math.floor(before / 0.44) !== Math.floor(j.s / 0.44)) this.out.push({ t: 'hammer', by: w.slot })
    if (j.s >= secs) {
      j.s = 0
      this.perform(w, j.verb, j.n)
    }
    w.prog = Math.min(1, j.s / secs)
  }

  private perform(w: HostWaiter, verb: Deed['verb'], n: number) {
    const { s } = this, l = w.load, mine = this.deeds(w.slot)
    const take = (k: keyof Load, by: WzEvent['t'] = 'take') => {
      l[k]++
      this.out.push({ t: by, by: w.slot } as WzEvent)
    }
    switch (verb) {
      case 'fill': {
        const tap = s.taps[n]
        s.clean--
        if (--tap.level <= 0) this.out.push({ t: 'dry', tap: n })
        return take('beer', 'fill')
      }
      case 'hammer':
        s.taps[n] = { level: KEG, fresh: false }
        for (const o of s.waiters) if (o.job?.verb === 'hammer' && o.job.n === n) o.job = null
        return void this.out.push({ t: 'tapped', by: w.slot })
      case 'keg':
        return take('keg')
      case 'stow':
        l.keg = 0
        return void this.out.push({ t: 'put', by: w.slot })
      case 'mount':
        l.keg = 0
        s.taps[n].fresh = true
        return void this.out.push({ t: 'put', by: w.slot })
      case 'brezn':
      case 'radi':
        return take(verb)
      case 'skewer':
        Object.assign(s.spits[n], { phase: 'roast', at: 0, n: SPIT })
        return void this.out.push({ t: 'put', by: w.slot })
      case 'scrape':
        return void Object.assign(s.spits[n], { phase: 'cold', at: 0, n: 0 })
      case 'hendl':
        if (--s.spits[n].n <= 0) Object.assign(s.spits[n], { phase: 'cold', at: 0, n: 0 })
        return take('hendl')
      case 'wash':
        s.dirty += l.empty
        l.empty = 0
        return void this.out.push({ t: 'put', by: w.slot })
      case 'put':
        for (const k of Object.keys(l) as (keyof Load)[]) (s.counters[n][k] += l[k]), (l[k] = 0)
        return void this.out.push({ t: 'put', by: w.slot })
      case 'take':
        w.load = { ...s.counters[n] }
        s.counters[n] = noLoad()
        return void this.out.push({ t: 'take', by: w.slot })
      case 'clear': {
        const t = s.tables[n]
        while (t.empty > 0 && fits(l, 'empty')) t.empty--, l.empty++
        return void this.out.push({ t: 'take', by: w.slot })
      }
      case 'serve': {
        const t = s.tables[n]
        if (!wanted(t, l)) return
        let euro = 0
        for (const g of GOODS) {
          const k = Math.min(l[g], t.want[g])
          l[g] -= k
          t.want[g] -= k
          euro += k * PRICE[g]
          if (g === 'beer') (t.drunk += k), (mine.beer += k)
          else mine.food += k
        }
        s.sales += euro
        this.out.push({ t: 'serve', by: w.slot, table: n, euro })
        if (GOODS.some((g) => t.want[g] > 0)) return
        s.report.served++
        t.mood = t.patience
        s.streak = t.patience > 0.3 ? Math.min(MAX_STREAK, s.streak + 1) : s.streak
        t.phase = 'eat'
        t.left = 8 + this.rnd() * 5
        return
      }
      case 'grab': {
        const d = s.drunks.find((x) => x.id === n)
        if (!d || d.mood === 'held') return
        d.mood = 'held'
        d.by = w.slot
        w.drag = d.id
        return void this.out.push({ t: 'grab', by: w.slot })
      }
      case 'letgo': {
        const d = s.drunks.find((x) => x.id === n)
        if (d) this.release(d)
        w.drag = 0
        return
      }
      case 'mop':
        s.puddles = s.puddles.filter((p) => p.id !== n)
        return void this.out.push({ t: 'put', by: w.slot })
    }
  }

  private throwOut(w: HostWaiter, door: { x: number; y: number }) {
    const { s } = this, d = s.drunks.find((x) => x.id === w.drag)
    w.drag = 0
    if (!d) return
    s.drunks = s.drunks.filter((x) => x !== d)
    s.tips += OUT_EURO
    s.report.thrown++
    const mine = this.deeds(w.slot)
    mine.thrown++
    mine.tips += OUT_EURO
    this.out.push({ t: 'out', by: w.slot, euro: OUT_EURO, ...door, kind: d.kind })
  }

  private collide(w: HostWaiter) {
    const { s } = this
    if (s.t < w.safe) return
    const weight = weightOf(w.load)
    for (const d of s.drunks) {
      const dx = w.x - d.x, dy = w.y - d.y, far = Math.hypot(dx, dy)
      if (d.mood === 'held' || d.mood === 'flee' || far > R * 2 + 0.09 || (w.v < CAREFUL && d.mood !== 'rowdy')) continue
      // Walking away from somebody is not walking into them.
      if (d.mood !== 'rowdy' && w.vx * dx + w.vy * dy > 0) continue
      const nx = far > 0.01 ? dx / far : 1, ny = far > 0.01 ? dy / far : 0
      // A rowdy one has made his point and is all smiles for a while.
      if (d.mood === 'rowdy') Object.assign(d, { mood: 'sing', left: 2.5, rage: 0.3, tx: Math.floor(d.x), ty: Math.floor(d.y) })
      else Object.assign(d, { rage: d.rage + 0.15, mood: 'sing', left: 0.9 })
      return this.shove(w, nx * 4.5, ny * 4.5, weight)
    }
    if (weight > 0 && w.v > 2)
      for (const p of s.puddles)
        if (Math.hypot(w.x - p.x, w.y - p.y) < 0.55) {
          // Most of it is on the apron now. No new puddle either, or one spill would lead to the next all night.
          p.wet -= 0.4
          return this.shove(w, (w.vx / w.v) * 5, (w.vy / w.v) * 5, weight, false)
        }
  }
  /** Three Maß or fewer: one is lost. More: half of everything. */
  private shove(w: HostWaiter, kx: number, ky: number, weight: number, mess = true) {
    const { s } = this
    w.knock = (w.knock + 1) & 255
    w.kx = kx
    w.ky = ky
    w.stun = weight ? 0.5 : 0.25
    w.stunned = true
    w.safe = s.t + 1700
    if (w.load.keg || !weight) return void this.out.push({ t: 'bump', by: w.slot, x: w.x, y: w.y })
    const kinds = ['beer', 'empty', 'hendl', 'radi', 'brezn'] as const
    let n = weight <= 3 ? 1 : Math.ceil(kinds.reduce((a, k) => a + w.load[k], 0) / 2), lost = 0
    for (const k of kinds)
      while (n > 0 && w.load[k] > 0) {
        w.load[k]--
        n--
        lost++
        if (k === 'beer' || k === 'empty') s.broken++
      }
    s.report.spilled += lost
    this.deeds(w.slot).spilled += lost
    s.streak = Math.max(0, s.streak - 1)
    if (mess && s.puddles.length < 24) {
      s.puddles.push({ id: s.nextId, x: w.x, y: w.y, wet: 1 })
      s.nextId = (s.nextId % 250) + 1
    }
    this.out.push({ t: 'spill', by: w.slot, n: lost, x: w.x, y: w.y })
  }

  result(): Report {
    const { report, sales, tips } = this.s
    return { ...report, sales, tips }
  }
}
export { MAX_WEIGHT, WEIGHT }
