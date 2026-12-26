// A battle, tick by tick. Every device runs this same simulation from the same commands
// (battle.ts), so it has to come out the same everywhere: no clock, no Math.random, no
// sin or hypot, and nothing that depends on anything but the state and the commands.
import {
  AGES, ageCost, bedsIn, BUILDING_IDS, buildingCost, buildingHp, type BuildingId, BUILDINGS, type Cost, type Fx, POP_MAX, POWER_AGE, POWER_COST, POWER_REST, POWERS,
  PEOPLES, raises, RES, STORYTELLERS, TAKES_IN, techAge, techCost, TECHS, type TechId, UNIT_IDS, unitCost, type UnitId, UNITS, WONDER_S,
} from './catalog'
import { GRASS, type Land, landOf } from './land'
import { type Box, gap, Grid } from './path'
import type { Battle, Outcome, Side, Tally } from './types'

/** Ticks per second of the simulation. */
export const HZ = 10
const DT = 1 / HZ
export const CARRY = 12
/** Per second and villager. */
const RATE = { wood: 0.88, food: 1, salt: 0.78, field: 0.8, lore: 0.18 }
const SHRINE_LORE = 0.22
export const SHRINE_R = 3
const SHRINE_TICKS = 5 * HZ
const ROUTES_PER_TICK = 14
export const QUEUE = 5
/** How much of a blow gets through a wall. */
const WALL = { folk: 0.3, foot: 0.35, horse: 0.3, shot: 0.12, holy: 0.12, siege: 1, myth: 0.8 }
const RADIUS = { folk: 0.28, foot: 0.3, shot: 0.3, holy: 0.3, horse: 0.42, siege: 0.5, myth: 0.6 }

/** What somebody has been told: stand here, go and fight on the way, just go, hit that, work there, build that. */
const ORDERS = ['idle', 'go', 'run', 'hit', 'work', 'build'] as const
type Order = (typeof ORDERS)[number]
export interface Unit {
  id: number
  own: number
  k: UnitId
  x: number
  y: number
  hp: number
  o: Order
  /** Where to; for `idle` the post to come back to. */
  ox: number
  oy: number
  /** Target of the order: an id, or -(n + 1) for node n. */
  t: number
  /** Whom I'm fighting on my own account. */
  f: number
  /** Ticks until the next blow. */
  cd: number
  path: number[]
  /** Where that path leads. */
  px: number
  py: number
  /** How often I ran into something. */
  tries: number
  /** What I carry: index in RES, and how much. */
  cr: number
  cn: number
  /** On the way to drop it off. */
  home: boolean
  /** What to go back to after building something. */
  job: number
  /** Not faster than the slowest of the group; 0 = as fast as I can. */
  pace: number
  /** Tick of the last wound, and of the last blow dealt. */
  hurt: number
  struck: number
  /** Whom or what to run from while `fx.flee`. */
  fx: Partial<Record<Fx, number>>
  sx: number
  sy: number
}
export type QueueKey = UnitId | TechId | 'age'
export interface Building {
  id: number
  own: number
  k: BuildingId
  /** Top left tile. */
  x: number
  y: number
  hp: number
  /** Ticks of work put in; done at `work * HZ`. */
  made: number
  queue: { k: QueueKey; left: number }[]
  rx: number
  ry: number
  rt: number
  cd: number
  /** Can't shoot until then. */
  wet: number
  /** Tick a wonder was finished. */
  since: number
}
export interface Player {
  res: [number, number, number, number]
  age: number
  tech: Record<TechId, number>
  /** Tick the power can be called again. */
  power: number
  out: boolean
  raid: number
  tally: Tally
  seen: Uint8Array
}
export interface SimState {
  t: number
  next: number
  units: Unit[]
  buildings: Building[]
  /** What is left in every node of the land. */
  nodes: number[]
  /** Owner, who is taking it, for how many ticks. */
  shrines: { own: number; by: number; for: number }[]
  players: Player[]
  over: Outcome | null
}

export type SimEvent =
  | { e: 'shot'; by: number; k: UnitId | BuildingId; own: number; x: number; y: number; to: number; tx: number; ty: number }
  | { e: 'blow'; by: number; k: UnitId; own: number; to: number; x: number; y: number; hard: boolean }
  | { e: 'die'; id: number; own: number; k: UnitId; x: number; y: number }
  | { e: 'fall'; id: number; own: number; k: BuildingId; x: number; y: number }
  | { e: 'built'; id: number; own: number; k: BuildingId; x: number; y: number }
  | { e: 'raised'; id: number; own: number; k: UnitId }
  | { e: 'age'; own: number; age: number }
  | { e: 'tech'; own: number; k: TechId; level: number }
  | { e: 'beds'; own: number }
  | { e: 'raid'; own: number; x: number; y: number }
  | { e: 'power'; own: number; k: keyof typeof POWERS; x: number; y: number }
  | { e: 'shrine'; own: number; x: number; y: number }
  | { e: 'gone'; own: number; k: number; x: number; y: number }
  | { e: 'out'; own: number }
  | { e: 'heal'; x: number; y: number; id: number }

const RINGS: [number, number][] = []
for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) RINGS.push([x, y])
RINGS.sort((a, b) => a[0] ** 2 + a[1] ** 2 - b[0] ** 2 - b[1] ** 2 || a[1] - b[1] || a[0] - b[0])

const whole = (x: unknown): x is number => typeof x === 'number' && Number.isInteger(x)
const real = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x)
const has = (o: object, k: unknown): k is string => typeof k === 'string' && Object.hasOwn(o, k)
export const boxOf = (b: { k: BuildingId; x: number; y: number }): Box => ({ x0: b.x, y0: b.y, x1: b.x + BUILDINGS[b.k].size, y1: b.y + BUILDINGS[b.k].size })
export const isMade = (b: Building) => b.made >= BUILDINGS[b.k].work * HZ
export const emptyTally = (): Tally => ({ gathered: 0, raised: 0, beaten: 0, lost: 0, razed: 0, age: 1, score: 0 })

export class Sim {
  readonly land: Land
  readonly grid: Grid
  s: SimState
  events: SimEvent[] = []
  /** Which building stands on a tile; fields included, though one can walk over them. */
  readonly used: Int32Array
  private units = new Map<number, Unit>()
  private houses = new Map<number, Building>()
  private nodeAt = new Map<number, number>()
  private cells: Unit[][] = []
  private cw: number
  private quota = 0
  private hands = new Map<number, number>()

  constructor(readonly run: Pick<Battle, 'map' | 'seed' | 'sides' | 'minutes'>, saved?: string | null) {
    this.land = landOf(run.map, run.seed, run.sides.length)
    this.grid = new Grid(this.land)
    this.used = new Int32Array(this.land.n ** 2)
    this.cw = Math.ceil(this.land.n / 2)
    this.cells = Array.from({ length: this.cw ** 2 }, () => [])
    this.s = saved ? unpack(saved) : this.found()
    this.index()
    if (!saved) this.look()
  }

  // ---------- beginnings ----------

  private found(): SimState {
    const { land, run } = this, s: SimState = {
      t: 0, next: 1, units: [], buildings: [], nodes: land.nodes.map((o) => o.amount), players: [], over: null,
      shrines: land.shrines.map(() => ({ own: -1, by: -1, for: 0 })),
    }
    run.sides.forEach((_, own) => {
      s.players.push({
        res: [200, 200, 100, 0], age: 1, tech: { tools: 0, arms: 0, armour: 0 }, power: 0, out: false, raid: -999, tally: emptyTally(), seen: new Uint8Array(land.n ** 2),
      })
      const p = land.starts[cornerOf(run.sides, own)], hof = this.house(s, own, 'hof', p.x - 2, p.y - 2)
      hof.made = BUILDINGS.hof.work * HZ
      hof.hp = this.hpOf(hof)
      const mid = land.n / 2, sx = p.x < mid ? 1 : -1, sy = p.y < mid ? 1 : -1
      for (let i = 0; i < 4; i++) this.person(s, own, 'leit', p.x + sx * 2.8, p.y + (i - 1.5) * 0.8)
      this.person(s, own, 'dackl', p.x + sx * 3.5, p.y + sy * 3)
    })
    return s
  }
  private house(s: SimState, own: number, k: BuildingId, x: number, y: number): Building {
    const size = BUILDINGS[k].size, b: Building = { id: s.next++, own, k, x, y, hp: 1, made: 0, queue: [], rx: x + size / 2, ry: y + size + 1.2, rt: 0, cd: 0, wet: 0, since: 0 }
    s.buildings.push(b)
    return b
  }
  private person(s: SimState, own: number, k: UnitId, x: number, y: number): Unit {
    const u: Unit = {
      id: s.next++, own, k, x, y, hp: this.maxHp(own, k, s), o: 'idle', ox: x, oy: y, t: 0, f: 0, cd: 0, path: [], px: 0, py: 0, tries: 0,
      cr: 0, cn: 0, home: false, job: 0, pace: 0, hurt: -999, struck: -999, fx: {}, sx: 0, sy: 0,
    }
    s.units.push(u)
    return u
  }
  /** Everything that follows from the state. */
  private index() {
    const { s, land, grid } = this
    land.nodes.forEach((o, i) => {
      if (s.nodes[i] <= 0) return
      this.nodeAt.set(o.y * land.n + o.x, i)
      grid.solid[o.y * land.n + o.x] = 1
    })
    for (const u of s.units) this.units.set(u.id, u)
    for (const b of s.buildings) this.stand(b)
    for (const p of land.shrines) grid.solid[p.y * land.n + p.x] = 1
  }
  private stand(b: Building) {
    this.houses.set(b.id, b)
    this.tiles(b, (i) => {
      this.used[i] = b.id
      if (b.k !== 'acker') this.grid.solid[i] = 1
    })
  }
  private tiles(b: { k: BuildingId; x: number; y: number }, f: (i: number) => void) {
    const { size } = BUILDINGS[b.k]
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) f((b.y + y) * this.land.n + b.x + x)
  }

  // ---------- questions ----------

  unit = (id: number) => this.units.get(id)
  building = (id: number) => this.houses.get(id)
  side = (own: number): Side => this.run.sides[own]
  people = (own: number) => PEOPLES[this.run.sides[own].people]
  foes = (a: number, b: number) => this.run.sides[a].team !== this.run.sides[b].team
  maxHp(own: number, k: UnitId, s = this.s) {
    const { cls, hp } = UNITS[k], lv = cls === 'folk' ? 0 : (s.players[own]?.tech.armour ?? 0)
    return Math.round(hp * (this.people(own).hp?.[cls] ?? 1) * (1 + 0.05 * lv))
  }
  hpOf = (b: Building) => buildingHp(this.side(b.own).people, b.k)
  rangeOf(own: number, k: UnitId) {
    const { cls, range } = UNITS[k]
    return range + (cls === 'shot' ? (this.people(own).range ?? 0) : 0)
  }
  nodeOn(x: number, y: number) {
    return this.nodeAt.get(Math.floor(y) * this.land.n + Math.floor(x)) ?? -1
  }
  pop(own: number) {
    let n = 0
    for (const u of this.s.units) if (u.own === own && !u.fx.brief) n += UNITS[u.k].pop
    return n
  }
  beds(own: number) {
    let n = 0
    for (const b of this.s.buildings) if (b.own === own && isMade(b)) n += bedsIn(this.side(own).people, b.k)
    return Math.min(POP_MAX, n)
  }
  can(own: number, cost: Cost) {
    const { res } = this.s.players[own]
    return cost.every((c, i) => res[i] >= c)
  }
  private pay(own: number, cost: Cost, k = 1) {
    const { res } = this.s.players[own]
    cost.forEach((c, i) => (res[i] -= c * k))
  }
  costOf(own: number, k: QueueKey): Cost {
    const { people } = this.side(own), p = this.s.players[own]
    if (k === 'age') return ageCost(people, Math.min(AGES.length, p.age + 1))
    return has(TECHS, k) ? techCost(people, k as TechId, Math.min(2, p.tech[k as TechId])) : unitCost(people, k as UnitId)
  }
  /** Is this being worked on somewhere already? */
  queued = (own: number, k: QueueKey) => this.s.buildings.some((b) => b.own === own && b.queue.some((q) => q.k === k))
  /** How many work at (or are on their way to) this. */
  workers = (t: number) => this.s.units.reduce((n, u) => n + (u.o === 'work' && u.t === t ? 1 : 0), 0)

  /** Could this be built here? */
  fits(own: number, k: BuildingId, x: number, y: number): boolean {
    const { n, tiles } = this.land, { size } = BUILDINGS[k], { seen } = this.s.players[own]
    if (!(x > 0 && y > 0 && x + size < n && y + size < n)) return false
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
      const q = (y + j) * n + x + i
      if (tiles[q] !== GRASS || this.grid.solid[q] || this.used[q] || !seen[q]) return false
    }
    // Nobody gets to brick up a shrine.
    return !this.land.shrines.some((p) => x < p.x + 3 && x + size > p.x - 2 && y < p.y + 3 && y + size > p.y - 2)
  }

  // ---------- commands ----------

  /** Whatever came over the wire. Everything that makes no sense is dropped, the same way everywhere. */
  private order(own: number, raw: unknown) {
    const p = this.s.players[own]
    if (!p || p.out || this.s.over || !raw || typeof raw !== 'object') return
    const c = raw as Record<string, unknown>
    const x = real(c.x) ? Math.round(Math.max(0.5, Math.min(this.land.n - 0.5, c.x)) * 16) / 16 : 0, y = real(c.y) ? Math.round(Math.max(0.5, Math.min(this.land.n - 0.5, c.y)) * 16) / 16 : 0
    const b = whole(c.b) ? this.houses.get(c.b) : undefined, mine = b && b.own === own && isMade(b) ? b : undefined
    const team: Unit[] = []
    if (Array.isArray(c.ids)) for (const id of c.ids.slice(0, 100)) {
      const u = whole(id) ? this.units.get(id) : undefined
      if (u && u.own === own && !team.includes(u)) team.push(u)
    }
    switch (c.c) {
      case 'go':
        return this.send(team, x, y, whole(c.t) ? c.t : 0, c.run === true)
      case 'stop':
        for (const u of team) this.rest(u)
        return
      case 'build': {
        const k = c.k as BuildingId, crew = team.filter((u) => u.k === 'leit')
        if (!has(BUILDINGS, k) || !crew.length || !whole(c.x) || !whole(c.y) || BUILDINGS[k].age > p.age || !this.fits(own, k, c.x, c.y)) return
        const cost = buildingCost(this.side(own).people, k)
        if (!this.can(own, cost)) return
        if (k === 'wunder' && this.s.buildings.some((o) => o.own === own && o.k === 'wunder')) return
        this.pay(own, cost)
        const site = this.house(this.s, own, k, c.x, c.y)
        this.stand(site)
        // Whoever stands in the way steps aside.
        if (k !== 'acker') for (const u of this.s.units) if (this.grid.blocked(u.x, u.y)) {
          const at = this.grid.nearest(u.x, u.y)
          if (at) (u.x = at.x), (u.y = at.y), (u.path = [])
        }
        for (const u of crew) this.set(u, 'build', site.id)
        return
      }
      case 'train': {
        const k = c.k as UnitId
        if (!mine || !has(UNITS, k) || mine.queue.length >= QUEUE || !raises(this.side(own).people, mine.k).includes(k) || UNITS[k].age > p.age) return
        const cost = this.costOf(own, k)
        if (!this.can(own, cost)) return
        this.pay(own, cost)
        mine.queue.push({ k, left: UNITS[k].time * HZ })
        return
      }
      case 'tech': {
        const k = c.k as TechId
        if (!mine || !has(TECHS, k) || TECHS[k].from !== mine.k || mine.queue.length >= QUEUE || p.tech[k] >= 3 || techAge(p.tech[k]) > p.age || this.queued(own, k)) return
        const cost = this.costOf(own, k)
        if (!this.can(own, cost)) return
        this.pay(own, cost)
        mine.queue.push({ k, left: TECHS[k].time * HZ })
        return
      }
      case 'age': {
        if (!mine || mine.k !== 'hof' || p.age >= AGES.length || mine.queue.length >= QUEUE || this.queued(own, 'age')) return
        const cost = this.costOf(own, 'age')
        if (!this.can(own, cost)) return
        this.pay(own, cost)
        mine.queue.push({ k: 'age', left: AGES[p.age].time * HZ })
        return
      }
      case 'cancel': {
        const q = mine && whole(c.i) ? mine.queue[c.i] : undefined
        if (!q) return
        this.pay(own, this.costOf(own, q.k), -1)
        mine!.queue.splice(c.i as number, 1)
        return
      }
      case 'rally':
        if (!mine) return
        mine.rx = x
        mine.ry = y
        mine.rt = whole(c.t) ? c.t : 0
        return
      case 'power':
        return this.call(own, x, y)
      case 'trade': {
        const a = RES.indexOf(c.give as never), g = RES.indexOf(c.get as never)
        if (a < 0 || g < 0 || a === g || a === 3 || g === 3 || p.age < 2 || p.res[a] < 100) return
        p.res[a] -= 100
        p.res[g] += this.people(own).trade ?? 70
        return
      }
      case 'raze':
        for (const u of team) this.kill(u, -1)
        if (Array.isArray(c.ids) && whole(c.ids[0])) {
          const h = this.houses.get(c.ids[0])
          if (h?.own === own && !(h.k === 'hof' && this.squares(own) <= 1)) this.fell(h, -1)
        }
        return
      case 'resign':
        return this.lose(own)
    }
  }

  private set(u: Unit, o: Order, t = 0, x = u.x, y = u.y) {
    if (u.o === 'work') u.job = u.t
    u.o = o
    u.t = t
    u.ox = x
    u.oy = y
    u.f = 0
    u.path = []
    u.tries = 0
    u.pace = 0
  }
  private rest(u: Unit) {
    this.set(u, 'idle')
  }

  /** The one command for everything one can point at. */
  private send(team: Unit[], x: number, y: number, t: number, run: boolean) {
    if (!team.length) return
    const own = team[0].own, b = t > 0 ? this.houses.get(t) : undefined, foe = t > 0 ? (this.units.get(t) ?? b) : undefined
    if (foe && this.foes(own, foe.own)) {
      for (const u of team) this.set(u, 'hit', t)
      return
    }
    const folk = team.filter((u) => u.k === 'leit'), rest = team.filter((u) => u.k !== 'leit')
    if (t < 0 && this.s.nodes[-t - 1] > 0) {
      for (const u of folk) this.employ(u, t)
      if (rest.length) this.march(rest, x, y, run)
      return
    }
    if (b && b.own === own && folk.length) {
      if (!isMade(b) || (b.hp < this.hpOf(b) && !(b.k === 'acker' || b.k === 'wirtshaus'))) for (const u of folk) this.set(u, 'build', b.id)
      else if (b.k === 'acker' || b.k === 'wirtshaus') for (const u of folk) this.employ(u, b.id)
      else if (TAKES_IN.includes(b.k)) for (const u of folk) {
        if (u.cn > 0 && u.o === 'work') u.home = true
        else this.march([u], x, y, true)
      }
      else this.march(folk, x, y, true)
      if (rest.length) this.march(rest, x, y, run)
      return
    }
    this.march(team, x, y, run)
  }
  private march(team: Unit[], x: number, y: number, run: boolean) {
    const at = this.grid.nearest(x, y)
    if (!at) return
    const pace = !run && team.length > 1 ? Math.min(...team.map((u) => UNITS[u.k].speed)) : 0
    const big = team.some((u) => UNITS[u.k].cls === 'myth' || UNITS[u.k].cls === 'siege') ? 1.05 : 0.8
    team.forEach((u, i) => {
      const [a, b] = RINGS[i % RINGS.length], tx = at.x + a * big, ty = at.y + b * big
      const ok = !this.grid.blocked(tx, ty) && this.grid.clear(at.x, at.y, tx, ty)
      this.set(u, run || u.k === 'leit' || u.k === 'dackl' ? 'run' : 'go', 0, ok ? tx : at.x, ok ? ty : at.y)
      u.pace = pace
    })
  }
  /** Send a villager to work somewhere, or next door if that is full. */
  private employ(u: Unit, t: number) {
    if (t > 0) {
      const b = this.houses.get(t)!, max = b.k === 'acker' ? 1 : STORYTELLERS
      if (u.o === 'work' && u.t === t) return
      if (this.workers(t) >= max) {
        const other = b.k === 'acker' ? this.closest(b.x, b.y, (o) => o.own === u.own && o.k === 'acker' && isMade(o) && !this.workers(o.id), 14) : undefined
        if (!other) return
        t = other.id
      }
    }
    if (t < 0 && !this.open(-t - 1)) {
      const o = this.land.nodes[-t - 1]
      t = this.node(o.x, o.y, (k) => k === o.k, 9) || t
    }
    this.set(u, 'work', t)
    u.job = t
    const kind = this.kindOf(t)
    if (u.cr !== kind) (u.cr = kind), (u.cn = 0)
    u.home = u.cn >= CARRY
  }
  /** Index in RES of what one gets there. */
  private kindOf(t: number) {
    if (t < 0) return [1, 0, 2][this.land.nodes[-t - 1].k]
    return this.houses.get(t)?.k === 'wirtshaus' ? 3 : 0
  }
  closest(x: number, y: number, ok: (b: Building) => boolean, max = Infinity): Building | undefined {
    let best = max, out: Building | undefined
    for (const b of this.s.buildings) {
      if (!ok(b)) continue
      const d = gap(x, y, boxOf(b))
      if (d < best) (best = d), (out = b)
    }
    return out
  }
  /** Nearest tree, patch or rock that is left. Returns its target number, 0 for none. */
  node(x: number, y: number, ok: (kind: number, i: number) => boolean, max: number): number {
    let best = max * max, out = 0
    this.land.nodes.forEach((o, i) => {
      if (this.s.nodes[i] <= 0 || !ok(o.k, i) || !this.open(i)) return
      const d = (o.x + 0.5 - x) ** 2 + (o.y + 0.5 - y) ** 2
      if (d < best) (best = d), (out = -(i + 1))
    })
    return out
  }
  /** Can one get at it, or is it in the thick of the wood? */
  open(i: number) {
    const { x, y } = this.land.nodes[i]
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if ((a || b) && !this.grid.blocked(x + a, y + b)) return true
    return false
  }
  private squares = (own: number) => this.s.buildings.filter((b) => b.own === own && b.k === 'hof' && isMade(b)).length

  // ---------- one tick ----------

  /** `orders`: who wants what, in the order the host has put them. */
  step(orders: readonly [number, unknown][] = []) {
    const { s } = this
    this.events = []
    if (s.over) return
    for (const [own, c] of orders) this.order(own, c)
    s.t++
    this.quota = ROUTES_PER_TICK
    for (const c of this.cells) c.length = 0
    for (const u of s.units) this.cells[this.cell(u.x, u.y)].push(u)
    this.hands.clear()
    // Copies: people and houses may go while everybody takes their turn.
    for (const u of [...s.units]) if (u.hp > 0) this.act(u)
    for (const b of [...s.buildings]) if (b.hp > 0) this.keep(b)
    this.spread()
    if (s.t % 5 === 0) {
      this.pray()
      this.look()
    }
    this.verdict()
  }
  private cell = (x: number, y: number) => Math.min(this.cw - 1, Math.floor(y / 2)) * this.cw + Math.min(this.cw - 1, Math.floor(x / 2))
  /** Everybody within `r` tiles. */
  near(x: number, y: number, r: number, f: (u: Unit, d: number) => void) {
    const { cw } = this, a0 = Math.max(0, Math.floor((x - r) / 2)), a1 = Math.min(cw - 1, Math.floor((x + r) / 2)), b0 = Math.max(0, Math.floor((y - r) / 2)), b1 = Math.min(cw - 1, Math.floor((y + r) / 2))
    for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) for (const u of this.cells[b * cw + a]) {
      if (u.hp <= 0) continue
      const d = Math.sqrt((u.x - x) ** 2 + (u.y - y) ** 2)
      if (d <= r) f(u, d)
    }
  }

  private act(u: Unit) {
    const { t } = this.s, def = UNITS[u.k], fx = u.fx
    for (const k in fx) if (fx[k as Fx]! <= t) {
      delete fx[k as Fx]
      if (k === 'brief') return this.kill(u, -1)
    }
    const max = this.maxHp(u.own, u.k)
    if (fx.venom) {
      u.hp -= 4 * DT
      u.hurt = t
      if (u.hp <= 0) return this.kill(u, -1)
    }
    if (def.heals) u.hp = Math.min(max, u.hp + def.heals * DT)
    const mends = this.people(u.own).mends
    if (mends && def.cls !== 'folk' && t - u.hurt > 8 * HZ) u.hp = Math.min(max, u.hp + mends * DT)
    if (fx.cheer) u.hp = Math.min(max, u.hp + max * 0.045 * DT)
    if (u.cd > 0) u.cd--
    if (fx.stun) return
    if (fx.flee) {
      const dx = u.x - u.sx, dy = u.y - u.sy, d = Math.sqrt(dx * dx + dy * dy) || 1
      this.shift(u, (dx / d) * this.speed(u) * 1.2 * DT, (dy / d) * this.speed(u) * 1.2 * DT)
      u.path = []
      return
    }
    switch (u.o) {
      case 'idle':
        if (this.brawl(u, true)) return
        // Back to the post after a chase.
        if ((u.x - u.ox) ** 2 + (u.y - u.oy) ** 2 > 2.5) {
          if (this.walk(u, dot(u.ox, u.oy), 0.4) > 0) (u.ox = u.x), (u.oy = u.y)
        } else if (u.path.length) u.path = []
        return
      case 'go':
      case 'run': {
        if (u.o === 'go' && this.brawl(u, false)) return
        const close = (u.x - u.ox) ** 2 + (u.y - u.oy) ** 2
        if (close < 2.3) u.tries++
        if (this.walk(u, dot(u.ox, u.oy), 0.2) > 0 || (close < 2.3 && u.tries > 18)) this.rest(u)
        return
      }
      case 'hit': {
        const foe = this.units.get(u.t) ?? this.houses.get(u.t)
        if (!foe || foe.hp <= 0 || !this.foes(u.own, foe.own)) {
          // As `idle` they take on whoever is next by themselves.
          this.rest(u)
          return
        }
        if (this.fight(u, foe) === 2) this.rest(u)
        return
      }
      case 'work':
        return this.toil(u)
      case 'build':
        return this.raise(u)
    }
  }

  private speed(u: Unit) {
    const { speed } = UNITS[u.k]
    let v = u.pace ? Math.min(u.pace, speed) : speed
    if (u.fx.oil) v *= 0.3
    else if (u.fx.slow || u.fx.rain) v *= 0.55
    if (this.grid.ford(u.x, u.y)) v *= 0.6
    return v
  }
  /** Move by that much, along the wall if there is one. False if there is no way at all. */
  private shift(u: Unit, dx: number, dy: number) {
    const { grid } = this
    if (!grid.blocked(u.x + dx, u.y + dy)) (u.x += dx), (u.y += dy)
    else if (Math.abs(dx) > 0.001 && !grid.blocked(u.x + dx, u.y)) u.x += dx
    else if (Math.abs(dy) > 0.001 && !grid.blocked(u.x, u.y + dy)) u.y += dy
    else return false
    u.x = Math.round(u.x * 1024) / 1024
    u.y = Math.round(u.y * 1024) / 1024
    return true
  }
  /** A tick's worth of the way to a box. 0: still walking, 1: there, 2: can't get there. */
  private walk(u: Unit, box: Box, reach: number): 0 | 1 | 2 {
    if (gap(u.x, u.y, box) <= reach) {
      if (u.path.length) u.path = []
      return 1
    }
    const gx = (box.x0 + box.x1) / 2, gy = (box.y0 + box.y1) / 2, moved = Math.abs(u.px - gx) + Math.abs(u.py - gy)
    if (!u.path.length || moved > 1.5) {
      const spot = box.x0 === box.x1
      if (spot && this.grid.clear(u.x, u.y, gx, gy)) u.path = [gx, gy]
      else {
        // After a dead end, a short rest: searching in vain is what takes longest.
        if (this.quota <= 0 || (u.tries > 1 && u.cd > 0)) return 0
        if (u.path.length || u.px !== gx || u.py !== gy) u.tries = Math.min(u.tries, 1)
        else if (++u.tries > 4) return 2
        this.quota--
        u.path = this.grid.route(u.x, u.y, box, Math.max(reach, 0.72))
        // On the right tile already, only not in the middle of it.
        const mx = Math.floor(u.x) + 0.5, my = Math.floor(u.y) + 0.5
        if (!u.path.length && gap(mx, my, box) <= Math.max(reach, 0.72)) u.path.push(mx, my)
        // The last bit to a spot is inside the tile.
        if (spot) {
          const n = u.path.length, ax = n ? u.path[n - 2] : u.x, ay = n ? u.path[n - 1] : u.y
          if ((ax - gx) ** 2 + (ay - gy) ** 2 < 2 && this.grid.clear(ax, ay, gx, gy)) u.path.push(gx, gy)
        }
        if (!u.path.length) {
          u.px = gx
          u.py = gy
          u.cd = Math.max(u.cd, 6)
          return ++u.tries > 4 ? 2 : 0
        }
      }
      u.px = gx
      u.py = gy
    }
    let left = this.speed(u) * DT
    while (left > 0 && u.path.length) {
      const dx = u.path[0] - u.x, dy = u.path[1] - u.y, d = Math.sqrt(dx * dx + dy * dy)
      if (d <= left) {
        if (!this.shift(u, dx, dy)) {
          u.path = []
          break
        }
        u.path.splice(0, 2)
        u.tries = 0
        left -= d
      } else {
        if (!this.shift(u, (dx / d) * left, (dy / d) * left)) u.path = []
        break
      }
    }
    return 0
  }

  // ---------- fighting ----------

  /** Look for trouble without being told to. True while busy with it. */
  private brawl(u: Unit, post: boolean): boolean {
    const def = UNITS[u.k], { t } = this.s
    if (def.cls === 'folk' || u.k === 'dackl') return false
    if (def.cls === 'holy' && this.tend(u)) return true
    let foe: Unit | Building | undefined = u.f ? (this.units.get(u.f) ?? this.houses.get(u.f)) : undefined
    if (foe && (foe.hp <= 0 || !this.foes(u.own, foe.own))) foe = undefined
    // The nearest one now may be a better idea than the one from before.
    if ((t + u.id) % (foe ? 10 : 4) === 0) foe = this.pick(u, post) ?? (foe && 'made' in foe ? foe : undefined)
    if (foe && post && (u.x - u.ox) ** 2 + (u.y - u.oy) ** 2 > 90) foe = undefined
    u.f = foe?.id ?? 0
    if (!foe) return false
    if (this.fight(u, foe) === 2) u.f = 0
    return true
  }
  private pick(u: Unit, post: boolean): Unit | Building | undefined {
    const def = UNITS[u.k], reach = Math.max(this.rangeOf(u.own, u.k) + 1, post ? 6.5 : 7.5), holy = def.cls === 'holy'
    let best = Infinity, out: Unit | Building | undefined
    this.near(u.x, u.y, reach, (o, d) => {
      if (!this.foes(u.own, o.own) || (holy && UNITS[o.k].cls !== 'myth')) return
      const cls = UNITS[o.k].cls, v = d + (cls === 'folk' || o.k === 'dackl' ? 3 : 0) - ((def.versus?.[cls] ?? 1) - 1) * 1.2
      if (v < best) (best = v), (out = o)
    })
    if ((out && def.cls !== 'siege') || holy) return out
    for (const b of this.s.buildings) {
      if (!this.foes(u.own, b.own)) continue
      const d = gap(u.x, u.y, boxOf(b)) + (b.k === 'acker' ? 4 : BUILDINGS[b.k].atk ? -1 : 0)
      if (d < reach && (d < best || def.cls === 'siege')) (best = def.cls === 'siege' ? Math.min(d, best) : d), (out = b)
    }
    return out
  }
  /** A priest looks after whoever is worst off. */
  private tend(u: Unit): boolean {
    let worst = 0.98, who: Unit | undefined
    this.near(u.x, u.y, 6.5, (o) => {
      if (o === u || this.foes(u.own, o.own)) return
      const share = o.hp / this.maxHp(o.own, o.k)
      if (share < worst) (worst = share), (who = o)
    })
    if (!who) return false
    if (this.walk(u, dot(who.x, who.y), 3.5) === 1) {
      who.hp = Math.min(this.maxHp(who.own, who.k), who.hp + 4 * DT)
      if ((this.s.t + u.id) % 12 === 0) this.events.push({ e: 'heal', x: who.x, y: who.y, id: u.id })
    }
    return true
  }
  /** Get within reach and strike. Same answers as `walk`. */
  private fight(u: Unit, foe: Unit | Building): 0 | 1 | 2 {
    const { t } = this.s, def = UNITS[u.k], house = 'made' in foe, range = this.rangeOf(u.own, u.k)
    const box = house ? boxOf(foe) : dot(foe.x, foe.y), reach = house ? Math.max(range, 0.75) : range + RADIUS[UNITS[foe.k].cls]
    const got = this.walk(u, box, reach)
    if (got !== 1 || u.cd > 0) return got
    if (u.fx.rain && (def.cls === 'shot' || def.cls === 'siege')) return 1
    u.cd = Math.round(def.cool * HZ * (u.fx.cheer ? 0.7 : 1))
    const x = house ? (box.x0 + box.x1) / 2 : foe.x, y = house ? (box.y0 + box.y1) / 2 : foe.y, hard = !!def.charge && t - u.struck > 5 * HZ
    u.struck = t
    if (range > 2) this.events.push({ e: 'shot', by: u.id, k: u.k, own: u.own, x: u.x, y: u.y, to: foe.id, tx: x, ty: y })
    else this.events.push({ e: 'blow', by: u.id, k: u.k, own: u.own, to: foe.id, x, y, hard })
    const base = def.atk * (1 + (def.cls === 'folk' ? 0 : 0.15 * this.s.players[u.own].tech.arms)) * (hard ? def.charge! : 1) * (u.fx.weak ? 0.45 : 1)
    if (house) this.batter(foe, base * WALL[def.cls] * (def.versus?.building ?? 1), u.own)
    else this.wound(foe, base * (def.versus?.[UNITS[foe.k].cls] ?? 1), range > 2, !!def.pierce, u.own, def.leaves)
    if (def.splash) {
      const hit: Unit[] = []
      this.near(x, y, def.splash + (house ? 1 : 0), (o) => o !== foe && this.foes(u.own, o.own) && hit.push(o))
      for (const o of hit) this.wound(o, base * 0.5 * (def.versus?.[UNITS[o.k].cls] ?? 1), range > 2, !!def.pierce, u.own, def.leaves)
    }
    return 1
  }
  private wound(u: Unit, dmg: number, flying: boolean, pierce: boolean, by: number, leaves?: { fx: Fx; for: number }) {
    if (u.hp <= 0) return
    const def = UNITS[u.k], { t } = this.s
    if (!pierce) dmg -= def.armour[flying ? 1 : 0] + (def.cls === 'folk' ? 0 : this.s.players[u.own].tech.armour + (this.people(u.own).armour ?? 0))
    u.hp = Math.round((u.hp - Math.max(1, dmg) * (u.fx.oil ? 1.33 : 1)) * 64) / 64
    u.hurt = t
    if (leaves) u.fx[leaves.fx] = Math.max(u.fx[leaves.fx] ?? 0, t + leaves.for * HZ * (def.cls === 'myth' ? 0.5 : 1))
    if (u.k !== 'dackl') this.alarm(u.own, u.x, u.y) // it sniffs at everybody and is chased off by most
    if (u.hp <= 0) this.kill(u, by)
  }
  private batter(b: Building, dmg: number, by: number) {
    if (b.hp <= 0) return
    b.hp = Math.round((b.hp - Math.max(0.5, dmg)) * 64) / 64
    this.alarm(b.own, b.x + 1, b.y + 1)
    if (b.hp <= 0) this.fell(b, by)
  }
  private alarm(own: number, x: number, y: number) {
    const p = this.s.players[own]
    if (this.s.t - p.raid > 12 * HZ) this.events.push({ e: 'raid', own, x, y })
    p.raid = this.s.t
  }
  private kill(u: Unit, by: number) {
    const i = this.s.units.indexOf(u)
    if (i < 0) return
    u.hp = 0
    this.s.units.splice(i, 1)
    this.units.delete(u.id)
    this.events.push({ e: 'die', id: u.id, own: u.own, k: u.k, x: u.x, y: u.y })
    if (by < 0) return
    this.s.players[u.own].tally.lost++
    const { tally } = this.s.players[by], cost = unitCost(this.side(u.own).people, u.k)
    tally.beaten++
    tally.score += Math.round(sum(cost) / 8)
  }
  private fell(b: Building, by: number) {
    const i = this.s.buildings.indexOf(b)
    if (i < 0) return
    b.hp = 0
    this.s.buildings.splice(i, 1)
    this.houses.delete(b.id)
    this.tiles(b, (q) => {
      this.used[q] = 0
      if (b.k !== 'acker') this.grid.solid[q] = 0
    })
    this.events.push({ e: 'fall', id: b.id, own: b.own, k: b.k, x: b.x, y: b.y })
    if (by >= 0) {
      const { tally } = this.s.players[by]
      tally.razed++
      tally.score += Math.round(sum(BUILDINGS[b.k].cost) / 8)
    }
    if (b.k === 'hof' && isMade(b) && !this.squares(b.own)) this.lose(b.own)
  }
  private lose(own: number) {
    const p = this.s.players[own]
    if (p.out) return
    p.out = true
    this.events.push({ e: 'out', own })
    for (const u of this.s.units.filter((u) => u.own === own)) this.kill(u, -1)
    for (const b of this.s.buildings.filter((b) => b.own === own)) this.fell(b, -1)
    for (const h of this.s.shrines) if (h.own === own) h.own = -1
  }

  // ---------- working ----------

  private toil(u: Unit) {
    const { s } = this, p = s.players[u.own], { people } = this
    if (u.home) {
      const drop = this.closest(u.x, u.y, (b) => b.own === u.own && TAKES_IN.includes(b.k) && isMade(b))
      if (!drop) return
      const got = this.walk(u, boxOf(drop), 0.75)
      if (got === 2) return this.rest(u)
      if (got !== 1) return
      const n = u.cn * (people(u.own).gather?.[RES[u.cr]] ?? 1)
      p.res[u.cr] += n
      p.tally.gathered += n
      p.tally.score += n / 10
      u.cn = 0
      u.home = false
      u.path = []
      u.tries = 0
      return
    }
    const tools = 1 + 0.15 * p.tech.tools
    if (u.t < 0) {
      const i = -u.t - 1, o = this.land.nodes[i]
      if (s.nodes[i] <= 0) return this.move(u, o)
      const got = this.walk(u, { x0: o.x, y0: o.y, x1: o.x + 1, y1: o.y + 1 }, 0.75)
      if (got === 2) return this.move(u, o)
      if (got !== 1) return
      const rate = [RATE.wood, RATE.food, RATE.salt][o.k] * tools * DT, take = Math.min(rate, s.nodes[i], CARRY - u.cn)
      u.cn += take
      s.nodes[i] = Math.round((s.nodes[i] - take) * 1024) / 1024
      if (s.nodes[i] <= 0.01) {
        s.nodes[i] = 0
        const q = o.y * this.land.n + o.x
        this.grid.solid[q] = 0
        this.nodeAt.delete(q)
        this.events.push({ e: 'gone', own: u.own, k: o.k, x: o.x, y: o.y })
      }
      if (u.cn >= CARRY - 0.001) (u.home = true), (u.path = []), (u.tries = 0)
      return
    }
    const b = this.houses.get(u.t)
    if (!b || b.own !== u.own) return this.rest(u)
    if (b.k === 'acker') {
      // Up and down the rows, so it looks like work.
      const spot = dot(b.x + 1, b.y + 1)
      if (this.walk(u, spot, 0.35) !== 1) return
      u.cn += RATE.field * tools * DT
      if (u.cn >= CARRY) (u.home = true), (u.tries = 0)
      return
    }
    const got = this.walk(u, boxOf(b), 0.75)
    if (got === 2) return this.rest(u)
    if (got !== 1) return
    const n = RATE.lore * tools * DT * (people(u.own).gather?.lore ?? 1)
    p.res[3] += n
    p.tally.score += n / 5
  }
  /** Nothing left here: on to the next of the same kind. */
  private move(u: Unit, from: { x: number; y: number; k: number }) {
    const old = u.t, t = this.node(from.x + 0.5, from.y + 0.5, (k, i) => k === from.k && -(i + 1) !== old, 12)
    if (t) {
      u.t = u.job = t
      u.path = []
      u.tries = 0
    } else if (u.cn > 1 && !u.home) u.home = true
    else this.rest(u), (u.job = 0)
  }
  private raise(u: Unit) {
    const b = this.houses.get(u.t)
    if (!b || b.own !== u.own) return this.after(u)
    const got = this.walk(u, b.k === 'acker' ? dot(b.x + 1, b.y + 1) : boxOf(b), b.k === 'acker' ? 1.1 : 0.75)
    if (got === 2) return this.after(u)
    if (got !== 1) return
    const max = this.hpOf(b), full = BUILDINGS[b.k].work * HZ, n = this.hands.get(b.id) ?? 0, share = n ? 0.65 : 1
    this.hands.set(b.id, n + 1)
    if (!isMade(b)) {
      b.made = Math.min(full, b.made + share)
      b.hp = Math.min(max, b.hp + (max / full) * share)
      if (!isMade(b)) return
      b.hp = Math.round(b.hp)
      this.events.push({ e: 'built', id: b.id, own: b.own, k: b.k, x: b.x, y: b.y })
      this.s.players[b.own].tally.score += Math.round(sum(BUILDINGS[b.k].cost) / 20)
      if (b.k === 'wunder') b.since = this.s.t
      return this.after(u, b)
    }
    if (b.hp >= max) return this.after(u, b)
    b.hp = Math.min(max, b.hp + (max / full) * 0.3 * share)
  }
  /** Done building. A good villager finds something to do. */
  private after(u: Unit, b?: Building) {
    const next = this.closest(u.x, u.y, (o) => o.own === u.own && !isMade(o), 12)
    if (next) return this.set(u, 'build', next.id)
    const { job } = u
    this.rest(u)
    if (b && (b.k === 'acker' || b.k === 'wirtshaus')) {
      this.employ(u, b.id)
      if (u.o === 'work') return
    }
    if (b && TAKES_IN.includes(b.k)) {
      const t = this.node(b.x + 1, b.y + 1, () => true, 7)
      if (t) return this.employ(u, t)
    }
    if (job < 0 && this.s.nodes[-job - 1] > 0) this.employ(u, job)
    else if (job < 0) (u.o = 'work'), (u.t = job), (u.home = false)
    else if (job > 0 && this.houses.get(job)?.own === u.own) this.employ(u, job)
  }

  // ---------- houses ----------

  private keep(b: Building) {
    if (!isMade(b)) return
    const { s } = this, def = BUILDINGS[b.k], p = s.players[b.own]
    if (b.cd > 0) b.cd--
    if (def.atk && !b.cd && b.wet <= s.t) {
      const cx = b.x + def.size / 2, cy = b.y + def.size / 2, r = def.range! + (this.people(b.own).range ?? 0) + def.size / 2 - 0.5
      let best = Infinity, foe: Unit | undefined
      this.near(cx, cy, r, (u, d) => {
        if (this.foes(b.own, u.own) && d < best) (best = d), (foe = u)
      })
      if (foe) {
        b.cd = Math.round(def.cool! * HZ)
        this.events.push({ e: 'shot', by: b.id, k: b.k, own: b.own, x: cx, y: cy, to: foe.id, tx: foe.x, ty: foe.y })
        this.wound(foe, def.atk * (1 + 0.15 * p.tech.arms) * (this.people(b.own).towers ?? 1), true, false, b.own)
      }
    }
    const q = b.queue[0]
    if (!q) return
    const unit = has(UNITS, q.k) ? UNITS[q.k as UnitId] : null
    if (q.left > 0) return void (q.left = Math.max(0, q.left - (unit ? (this.people(b.own).quick?.[unit.cls] ?? 1) : 1)))
    if (unit) {
      if (this.pop(b.own) + unit.pop > this.beds(b.own)) {
        if (s.t % (10 * HZ) === 0) this.events.push({ e: 'beds', own: b.own })
        return
      }
      const cx = b.x + def.size / 2, cy = b.y + def.size / 2, dx = b.rx - cx, dy = b.ry - cy, d = Math.max(Math.abs(dx), Math.abs(dy)) || 1, h = def.size / 2 + 0.5
      const at = this.grid.nearest(cx + (dx / d) * h, cy + (dy / d) * h)
      if (!at) return
      const u = this.person(s, b.own, q.k as UnitId, at.x, at.y)
      this.units.set(u.id, u)
      p.tally.raised++
      this.events.push({ e: 'raised', id: u.id, own: b.own, k: u.k })
      const gone = b.rt < 0 && !(s.nodes[-b.rt - 1] > 0)
      if (gone && u.k === 'leit') {
        // The rally point was a tree that isn't there any more.
        const o = this.land.nodes[-b.rt - 1]
        b.rt = o ? this.node(o.x, o.y, (k) => k === o.k, 12) : 0
      }
      this.send([u], b.rx, b.ry, b.rt, false)
    } else if (q.k === 'age') {
      p.age = Math.min(AGES.length, p.age + 1)
      p.tally.age = p.age
      p.tally.score += 50 * p.age
      this.events.push({ e: 'age', own: b.own, age: p.age })
    } else {
      const k = q.k as TechId
      // Everybody grows into the new armour.
      const old = k === 'armour' ? s.units.filter((u) => u.own === b.own).map((u) => [u, this.maxHp(u.own, u.k)] as const) : []
      p.tech[k] = Math.min(3, p.tech[k] + 1)
      for (const [u, m] of old) u.hp += this.maxHp(u.own, u.k) - m
      this.events.push({ e: 'tech', own: b.own, k, level: p.tech[k] })
    }
    b.queue.shift()
  }

  /** Nobody stands on somebody else's feet; those at work don't mind. */
  private spread() {
    const { cw } = this
    for (const u of this.s.units) {
      if (u.o === 'work' || u.o === 'build') continue
      const r = RADIUS[UNITS[u.k].cls], a = Math.floor(u.x / 2), b = Math.floor(u.y / 2)
      let dx = 0, dy = 0
      for (let j = Math.max(0, b - 1); j <= Math.min(cw - 1, b + 1); j++) for (let i = Math.max(0, a - 1); i <= Math.min(cw - 1, a + 1); i++)
        for (const o of this.cells[j * cw + i]) {
          if (o === u || o.hp <= 0 || o.o === 'work' || o.o === 'build') continue
          const min = r + RADIUS[UNITS[o.k].cls], ex = u.x - o.x, ey = u.y - o.y
          if (Math.abs(ex) >= min || Math.abs(ey) >= min) continue
          const d = Math.sqrt(ex * ex + ey * ey)
          if (d >= min) continue
          const push = (min - d) * 0.35
          if (d < 0.01) (dx += u.id < o.id ? push : -push), (dy += u.id % 2 ? push : -push)
          else (dx += (ex / d) * push), (dy += (ey / d) * push)
        }
      if (dx || dy) this.shift(u, Math.max(-0.2, Math.min(0.2, dx)), Math.max(-0.2, Math.min(0.2, dy)))
    }
  }

  // ---------- shrines, powers, the end ----------

  private pray() {
    this.land.shrines.forEach((p, i) => {
      const h = this.s.shrines[i]
      let who = -1, best = Infinity, mixed = false
      this.near(p.x + 0.5, p.y + 0.5, SHRINE_R, (u, d) => {
        if (UNITS[u.k].cls === 'folk') return
        if (who >= 0 && this.foes(who, u.own)) mixed = true
        if (d < best) (best = d), (who = u.own)
      })
      if (who >= 0 && !mixed && (h.own < 0 || this.foes(h.own, who))) {
        h.for = h.by >= 0 && !this.foes(h.by, who) ? h.for + 5 : 5
        h.by = who
        if (h.for >= SHRINE_TICKS) {
          h.own = who
          h.for = 0
          h.by = -1
          this.events.push({ e: 'shrine', own: who, x: p.x, y: p.y })
        }
      } else if (!mixed && h.for > 0) h.for = Math.max(0, h.for - 5)
      if (h.own >= 0) this.s.players[h.own].res[3] += SHRINE_LORE * 5 * DT * (this.people(h.own).gather?.lore ?? 1)
    })
  }
  private call(own: number, x: number, y: number) {
    const { s } = this, p = s.players[own], k = this.people(own).power, def = POWERS[k]
    if (p.age < POWER_AGE || s.t < p.power || p.res[3] < POWER_COST) return
    if (def.radius && !p.seen[Math.floor(y) * this.land.n + Math.floor(x)]) return
    p.res[3] -= POWER_COST
    p.power = s.t + POWER_REST * HZ
    this.events.push({ e: 'power', own, k, x, y })
    const till = s.t + def.for * HZ, foes: Unit[] = [], friends: Unit[] = []
    // Commands come before the tick, so the cells may be a tick old; good enough for a circle.
    for (const u of s.units) if ((u.x - x) ** 2 + (u.y - y) ** 2 <= def.radius ** 2) (this.foes(own, u.own) ? foes : friends).push(u)
    const houses = s.buildings.filter((b) => this.foes(own, b.own) && gap(x, y, boxOf(b)) <= def.radius)
    const tough = (u: Unit) => (UNITS[u.k].cls === 'myth' ? s.t + (def.for * HZ) / 2 : till)
    switch (k) {
      case 'freibier':
        for (const u of friends) (u.fx.cheer = till), (u.hp = Math.min(this.maxHp(u.own, u.k), u.hp + this.maxHp(u.own, u.k) * 0.25))
        return
      case 'wolfauslassen':
        for (const u of foes) (u.fx.flee = tough(u)), (u.sx = x), (u.sy = y)
        return
      case 'kirchweih': {
        const at = this.grid.nearest(x, y)
        if (at) for (let i = 0; i < 8; i++) {
          const [a, b] = RINGS[i], ok = !this.grid.blocked(at.x + a * 0.8, at.y + b * 0.8)
          const u = this.person(s, own, 'wehr', ok ? at.x + a * 0.8 : at.x, ok ? at.y + b * 0.8 : at.y)
          u.fx.brief = till
          this.units.set(u.id, u)
        }
        return
      }
      case 'fugger':
        ;[80, 80, 50].forEach((n, i) => (p.res[i] += n))
        return
      case 'lawine':
        for (const u of foes) this.wound(u, UNITS[u.k].cls === 'myth' ? 90 : 75, false, true, own)
        for (const b of houses) this.batter(b, 280, own)
        return
      case 'schnuerlregen':
        for (const u of foes) u.fx.rain = tough(u)
        for (const b of houses) b.wet = till
        return
      case 'kernoel':
        for (const u of foes) u.fx.oil = tough(u)
        return
      case 'walzer':
        for (const u of foes) u.fx.stun = tough(u)
    }
  }

  /** Mark what everybody sees. */
  private look() {
    this.s.players.forEach((p, own) => p.out || this.watch((o) => o === own, p.seen))
  }
  /** Writes 1 wherever one of those players' people or houses can see. */
  watch(who: (own: number) => boolean, out: Uint8Array) {
    const { n } = this.land
    const circle = (x: number, y: number, r: number) => {
      const j0 = Math.max(0, Math.ceil(y - r - 0.5)), j1 = Math.min(n - 1, Math.floor(y + r - 0.5))
      for (let j = j0; j <= j1; j++) {
        const dy = j + 0.5 - y, w = Math.sqrt(Math.max(0, r * r - dy * dy))
        const a = Math.max(0, Math.ceil(x - w - 0.5)), b = Math.min(n - 1, Math.floor(x + w - 0.5))
        if (a <= b) out.fill(1, j * n + a, j * n + b + 1)
      }
    }
    for (const u of this.s.units) if (who(u.own)) circle(u.x, u.y, UNITS[u.k].sight)
    for (const b of this.s.buildings) if (who(b.own)) {
      const { sight, size } = BUILDINGS[b.k]
      circle(b.x + size / 2, b.y + size / 2, isMade(b) ? sight + size / 2 : size)
    }
    this.s.shrines.forEach((h, i) => h.own >= 0 && who(h.own) && circle(this.land.shrines[i].x + 0.5, this.land.shrines[i].y + 0.5, 5))
  }

  private verdict() {
    const { s, run } = this
    const alive = [...new Set(run.sides.filter((_, i) => !s.players[i].out).map((x) => x.team))]
    if (alive.length <= 1) return this.finish(alive[0] ?? null, 'last')
    for (const b of s.buildings) if (b.k === 'wunder' && isMade(b) && s.t - b.since >= WONDER_S * HZ) return this.finish(this.side(b.own).team, 'wonder')
    if (run.minutes && s.t >= run.minutes * 60 * HZ) this.finish(this.leader(), 'time')
  }
  /** The team with the most points. */
  leader() {
    const sums = new Map<number, number>()
    this.run.sides.forEach((x, i) => sums.set(x.team, (sums.get(x.team) ?? 0) + this.s.players[i].tally.score))
    return [...sums].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0] ?? null
  }
  finish(team: number | null, how: Outcome['how']) {
    const { s } = this
    if (s.over) return
    s.over = { team, how, seconds: Math.round(s.t / HZ), tally: s.players.map((p) => ({ ...p.tally, gathered: Math.round(p.tally.gathered), score: Math.round(p.tally.score) })) }
  }

  /** A short number that is the same on two devices as long as their battles are. */
  sum() {
    let h = this.s.t | 0
    const mix = (x: number) => (h = (Math.imul(h, 31) + Math.round(x * 64)) | 0)
    for (const u of this.s.units) mix(u.id), mix(u.x), mix(u.y), mix(u.hp), mix(u.cn)
    for (const b of this.s.buildings) mix(b.id), mix(b.hp), mix(b.made)
    for (const p of this.s.players) p.res.forEach(mix)
    return h
  }
  pack = () => pack(this.s)
}

const dot = (x: number, y: number): Box => ({ x0: x, y0: y, x1: x, y1: y })
const sum = (c: Cost) => c[0] + c[1] + c[2] + c[3]

/** Which corner of the land a village gets: opposite ones for two, teams side by side. */
export function cornerOf(sides: Side[], own: number): number {
  const order = sides.map((_, i) => i).sort((a, b) => sides[a].team - sides[b].team || a - b), at = order.indexOf(own)
  return sides.length === 2 ? at * 2 : at
}

// ---------- saving ----------

const U: (keyof Unit)[] = ['id', 'own', 'k', 'x', 'y', 'hp', 'o', 'ox', 'oy', 't', 'f', 'cd', 'path', 'px', 'py', 'tries', 'cr', 'cn', 'home', 'job', 'pace', 'hurt', 'struck', 'fx', 'sx', 'sy']
const B: (keyof Building)[] = ['id', 'own', 'k', 'x', 'y', 'hp', 'made', 'queue', 'rx', 'ry', 'rt', 'cd', 'wet', 'since']
/** Runs of the same digit, as lengths: 0s first. */
function runs(a: Uint8Array) {
  const out: number[] = []
  let v = 0, n = 0
  for (const x of a) x === v ? n++ : (out.push(n), (v = x), (n = 1))
  out.push(n)
  return [a.length, ...out]
}
function unruns([size, ...r]: number[]) {
  const a = new Uint8Array(size)
  let i = 0
  r.forEach((n, k) => (k % 2 && a.fill(1, i, i + n), (i += n)))
  return a
}
export function pack(s: SimState): string {
  return JSON.stringify({
    t: s.t, next: s.next, nodes: s.nodes, shrines: s.shrines, over: s.over,
    players: s.players.map((p) => ({ ...p, seen: runs(p.seen) })),
    units: s.units.map((u) => U.map((k) => (k === 'k' ? UNIT_IDS.indexOf(u.k) : k === 'o' ? ORDERS.indexOf(u.o) : k === 'home' ? +u.home : u[k]))),
    buildings: s.buildings.map((b) => B.map((k) => (k === 'k' ? BUILDING_IDS.indexOf(b.k) : b[k]))),
  })
}
export function unpack(raw: string): SimState {
  const s = JSON.parse(raw), row = (keys: string[], a: unknown[]) => Object.fromEntries(keys.map((k, i) => [k, a[i]]))
  return {
    ...s,
    players: s.players.map((p: Player & { seen: number[] }) => ({ ...p, seen: unruns(p.seen) })),
    units: s.units.map((a: unknown[]) => {
      const u = row(U, a)
      return { ...u, k: UNIT_IDS[u.k as number], o: ORDERS[u.o as number], home: !!u.home }
    }),
    buildings: s.buildings.map((a: unknown[]) => {
      const b = row(B, a)
      return { ...b, k: BUILDING_IDS[b.k as number] }
    }),
  }
}
