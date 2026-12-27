// A siege, tick by tick. Every device runs this for itself with the same commands, so it has
// to come out the same everywhere: no clock, no Math.random, and only + - * / and sqrt.
//
// Everybody who isn't a soldier is a peasant. Peasants without work stand around the fire
// and take whatever job is free; at work they go round in circles: fetch, work, deliver.
// How many come or leave depends on the mood, and the mood on what `reasons` adds up.
import {
  BEDS, type BuildingId, BUILDING_IDS, BUILDINGS, type Cost, DARE, FIRST, FOODS, type Good, GOOD, GOODS, HZ, KEEP_ROOM, KENNEL, LINES, LOT, MEAL, MOOD_S, NEXT, raid, RATIONS, REALM, ROOM, SERVES, SOUP, type Store, TAXDAY, TAXES, UNIT_IDS, type UnitId, UNITS,
} from './catalog'
import { GRASS, IRON, landOf, STONE } from './land'
import type { Land } from './land'
import type { Outcome, Siege, Tally } from './types'
import { type Box, FREE, GATE, gap, PALE, SOLID, TOWER, TREE, WALL, Ways } from './ways'

const DT = 1 / HZ
const ORDERS = ['idle', 'go', 'run', 'hit', 'storm', 'work'] as const
export type Order = (typeof ORDERS)[number]
/** Wood in a tree, and seconds until another one has grown. */
const TREE_WOOD = 18, REGROW = 240
const ROUTES = 14
/** Never more than that from one side. */
const CROWD = 150
export const START: Cost = { wood: 60, stone: 40, bread: 40, apples: 20, gold: 160, bows: 4, spears: 4 }

export interface Unit {
  id: number
  own: number
  k: UnitId
  x: number
  y: number
  /** 0 on the ground, 1 on top of the wall. */
  l: number
  hp: number
  o: Order
  /** The post: where to stand, and to come back to. */
  ox: number
  oy: number
  ol: number
  /** `hit`: whom. `storm`: whose castle. `work`: -(n + 1) for the nth tree. */
  t: number
  /** Whom I'm fighting without having been told to. */
  f: number
  cd: number
  path: number[]
  /** Where the path leads. */
  px: number
  py: number
  pl: number
  tries: number
  hurt: number
  /** The building I work in, how far I am with it, and what I carry (index of the good + 1). */
  job: number
  st: number
  cn: number
  wait: number
  /** Tick this one goes home again; 0 = stays. */
  ends: number
}
export interface House {
  id: number
  own: number
  k: BuildingId
  x: number
  y: number
  hp: number
  /** People may work here. */
  open: boolean
  cd: number
  /** Tavern: serving until then. Kennel: the dogs are tired until then. */
  till: number
  /** A ladder leans on it. */
  lad: number
}
export interface Lord {
  /** By index in GOODS. */
  goods: number[]
  gold: number
  mood: number
  tax: number
  ration: number
  /** Share of a portion eaten in advance. */
  ate: number
  hungry: boolean
  /** Ticks until somebody comes or leaves. */
  flow: number
  mx: number
  my: number
  out: boolean
  /** Last alarm, last complaint about a full store. */
  raid: number
  full: number
  tally: Tally
}
export interface SimState {
  t: number
  next: number
  /** For the dice of the sieges. */
  rnd: number
  /** How strong the waves are: level and players at the start. */
  power: number
  units: Unit[]
  houses: House[]
  /** Wood left in every tree of the land; below 0: minus the tick it was felled. */
  trees: number[]
  lords: Lord[]
  /** Hold: waves so far, when the next one comes, and from where. */
  wave: { n: number; at: number; from: number[] }
  over: Outcome | null
}
export type SimEvent =
  | { e: 'shot'; by: number; k: UnitId; own: number; x: number; y: number; l: number; tx: number; ty: number; tl: number }
  | { e: 'blow'; by: number; k: UnitId; own: number; x: number; y: number; l: number; hard: boolean }
  | { e: 'die'; id: number; own: number; k: UnitId; x: number; y: number; l: number }
  | { e: 'fall'; id: number; own: number; k: BuildingId; x: number; y: number; razed: boolean }
  | { e: 'built'; id: number; own: number; k: BuildingId; x: number; y: number }
  | { e: 'recruit'; id: number; own: number; k: UnitId }
  | { e: 'ladder'; own: number; x: number; y: number }
  | { e: 'soup'; own: number; x: number; y: number }
  | { e: 'dogs'; own: number; x: number; y: number }
  | { e: 'alarm'; own: number; x: number; y: number }
  | { e: 'wave'; n: number; from: number[] }
  | { e: 'felled'; own: number; x: number; y: number }
  | { e: 'full'; own: number; store: Store }
  | { e: 'hungry'; own: number }
  | { e: 'leaves'; own: number }
  | { e: 'noway'; own: number }
  | { e: 'poor'; own: number }
  | { e: 'mended'; own: number }
  | { e: 'out'; own: number }

export type Reason = 'tax' | 'ration' | 'variety' | 'beer' | 'faith' | 'maypole' | 'pranger' | 'size' | 'crowd'

const whole = (x: unknown): x is number => typeof x === 'number' && Number.isInteger(x)
const real = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x)
const has = (o: object, k: unknown): k is string => typeof k === 'string' && Object.hasOwn(o, k)
const dot = (x: number, y: number): Box => ({ x0: x, y0: y, x1: x, y1: y })
export const boxOf = (b: { k: BuildingId; x: number; y: number }): Box => ({ x0: b.x, y0: b.y, x1: b.x + BUILDINGS[b.k].size, y1: b.y + BUILDINGS[b.k].size })
const KIND: Partial<Record<BuildingId, number>> = { wall: WALL, palisade: PALE, gate: GATE, tower: TOWER }
const COVER = { [WALL]: 0.5, [GATE]: 0.4, [TOWER]: 0.3 } as Record<number, number>
export const ix = (g: Good) => GOODS.indexOf(g)

/** The tiles of a line, side by side so that it is tight and one can walk along the top. */
export function cells(x: number, y: number, u: number, v: number): [number, number][] {
  const out: [number, number][] = [[x, y]], dx = Math.abs(u - x), dy = Math.abs(v - y), sx = u > x ? 1 : -1, sy = v > y ? 1 : -1
  for (let i = 0, j = 0; i < dx || j < dy; ) {
    if ((i + 0.5) * dy < (j + 0.5) * dx) (x += sx), i++
    else (y += sy), j++
    out.push([x, y])
  }
  return out
}

export class Sim {
  s: SimState
  readonly land: Land
  readonly ways: Ways
  /** Building on every tile, 0 for none. */
  readonly used: Int32Array
  events: SimEvent[] = []
  private byId = new Map<number, Unit>()
  private homes = new Map<number, House>()
  private treeAt = new Map<number, number>()
  private grid: Unit[][]
  private gw: number
  private quota = 0
  /** Who has siege engines on the way to whom: own * 8 + whose castle. */
  private crews = new Set<number>()

  constructor(readonly run: Pick<Siege, 'land' | 'seed' | 'sides' | 'minutes' | 'mode' | 'waves' | 'level'>, saved?: string | null) {
    const castles = run.sides.filter((x) => !x.horde).length
    this.land = landOf(run.land, run.seed, run.mode === 'hold' ? 1 : Math.max(2, castles))
    const { n, trees } = this.land
    this.ways = new Ways(this.land)
    this.used = new Int32Array(n * n)
    this.gw = Math.ceil(n / 2)
    this.grid = Array.from({ length: this.gw ** 2 }, () => [])
    trees.forEach((p, i) => this.treeAt.set(p.y * n + p.x, i))
    this.s = saved ? unpack(saved) : this.found()
    this.s.trees.forEach((left, i) => left > 0 && this.ways.set(trees[i].y * n + trees[i].x, TREE))
    for (const b of this.s.houses) this.stand(b)
    for (const u of this.s.units) this.byId.set(u.id, u)
  }

  private found(): SimState {
    const { run, land } = this, people = run.sides[0].ids.length, level = { easy: 0.6, normal: 1, hard: 1.5 }[run.level]
    const s: SimState = {
      t: 0, next: 1, rnd: run.seed, power: level * (1 + 0.4 * Math.max(0, people - 1)), units: [], houses: [], trees: land.trees.map(() => TREE_WOOD), lords: [], over: null,
      wave: { n: 0, at: FIRST * HZ, from: [] },
    }
    this.s = s
    run.sides.forEach((side, own) => {
      const p: Lord = { goods: GOODS.map((g) => START[g] ?? 0), gold: START.gold!, mood: 62, tax: 1, ration: 2, ate: 0, hungry: false, flow: 0, mx: 0, my: 0, out: false, raid: -9999, full: -9999, tally: { made: 0, raised: 0, beaten: 0, lost: 0, folk: 0, score: 0 } }
      s.lords.push(p)
      if (side.horde) return
      const at = land.starts[cornerOf(run, own)]
      s.houses.push(this.house(own, 'keep', at.x, at.y), this.house(own, 'stockpile', at.x + 5, at.y), this.house(own, 'granary', at.x - 3, at.y + 1))
      const fire = { x: at.x + 2, y: at.y + 6 }
      p.mx = fire.x
      p.my = fire.y + 2.5
      s.units.push(this.person(own, 'lord', fire.x, at.y + 4.6))
      for (let i = 0; i < 10; i++) s.units.push(this.person(own, 'folk', fire.x - 1.8 + (i % 5) * 0.9, fire.y + (i > 4 ? 0.9 : 0)))
      for (let i = 0; i < 4; i++) s.units.push(this.person(own, i < 2 ? 'bow' : 'spear', fire.x - 1.2 + i * 0.8, p.my))
    })
    if (run.mode === 'hold') s.wave.from = this.where(1)
    return s
  }
  private roll() {
    this.s.rnd = (((this.s.rnd % 2147483646) + 1) * 16807) % 2147483647
    return this.s.rnd / 2147483647
  }
  private where(w: number) {
    const all = this.land.entries.map((_, i) => i), first = Math.floor(this.roll() * all.length)
    if (w < 5) return [first]
    // Later from two sides at once.
    return [first, (first + 1 + Math.floor(this.roll() * (all.length - 1))) % all.length]
  }
  private house(own: number, k: BuildingId, x: number, y: number): House {
    return { id: this.s.next++, own, k, x, y, hp: BUILDINGS[k].hp, open: true, cd: 0, till: 0, lad: 0 }
  }
  private person(own: number, k: UnitId, x: number, y: number): Unit {
    return { id: this.s.next++, own, k, x, y, l: 0, hp: UNITS[k].hp, o: 'idle', ox: x, oy: y, ol: 0, t: 0, f: 0, cd: 0, path: [], px: 0, py: 0, pl: 0, tries: 0, hurt: -999, job: 0, st: 0, cn: 0, wait: 0, ends: 0 }
  }

  // ---------- questions ----------

  team = (own: number) => this.run.sides[own].team
  foes = (a: number, b: number) => this.team(a) !== this.team(b)
  unit = (id: number) => this.byId.get(id)
  building = (id: number) => this.homes.get(id)
  private tiles(b: { k: BuildingId; x: number; y: number }, f: (i: number) => void) {
    const { size } = BUILDINGS[b.k]
    for (let y = b.y; y < b.y + size; y++) for (let x = b.x; x < b.x + size; x++) f(y * this.land.n + x)
  }
  keep = (own: number) => this.s.houses.find((b) => b.own === own && b.k === 'keep')
  count = (own: number, k: BuildingId) => this.s.houses.reduce((a, b) => a + (b.own === own && b.k === k ? 1 : 0), 0)
  folk = (own: number) => this.s.units.reduce((a, u) => a + (u.own === own && u.k === 'folk' ? 1 : 0), 0)
  idle = (own: number) => this.s.units.reduce((a, u) => a + (u.own === own && u.k === 'folk' && !u.job ? 1 : 0), 0)
  beds = (own: number) => 10 + this.count(own, 'house') * BEDS
  crew = (id: number) => this.s.units.reduce((a, u) => a + (u.job === id ? 1 : 0), 0)
  food = (own: number) => FOODS.reduce((a, g) => a + this.s.lords[own].goods[ix(g)], 0)
  holds(own: number, store: Store) {
    return GOODS.reduce((a, g, i) => a + (GOOD[g].store === store ? this.s.lords[own].goods[i] : 0), 0)
  }
  room(own: number, store: Store) {
    const k: BuildingId = store === 'stock' ? 'stockpile' : store === 'larder' ? 'granary' : 'barracks'
    return KEEP_ROOM[store] + this.count(own, k) * ROOM[store]
  }
  can(own: number, cost: Cost) {
    const p = this.s.lords[own]
    return Object.entries(cost).every(([g, n]) => (g === 'gold' ? p.gold : p.goods[ix(g as Good)]) >= n)
  }
  private pay(own: number, cost: Cost, k = 1) {
    const p = this.s.lords[own]
    for (const [g, n] of Object.entries(cost)) g === 'gold' ? (p.gold -= n * k) : (p.goods[ix(g as Good)] -= n * k)
  }
  /** Why people come or leave; the sum moves the mood. */
  reasons(own: number): [Reason, number][] {
    const p = this.s.lords[own], folk = Math.max(1, this.folk(own)), { t } = this.s
    const inns = this.s.houses.reduce((a, b) => a + (b.own === own && b.k === 'tavern' && b.till > t ? 1 : 0), 0)
    const priests = this.s.units.reduce((a, u) => a + (u.own === own && u.st >= 2 && u.job && this.homes.get(u.job)?.k === 'chapel' ? 1 : 0), 0)
    const kinds = p.ration && !p.hungry ? FOODS.filter((g) => p.goods[ix(g)] >= 1).length : 0
    const list: [Reason, number][] = [
      ['tax', TAXES[p.tax].mood], ['ration', p.hungry ? RATIONS[0].mood : RATIONS[p.ration].mood], ['variety', Math.max(0, kinds - 1) * 1.5],
      ['beer', Math.round(Math.min(1, (inns * SERVES.tavern) / folk) * 6)], ['faith', Math.round(Math.min(1, (priests * SERVES.chapel) / folk) * 3)],
      ['maypole', Math.min(3, this.count(own, 'maypole'))], ['pranger', -Math.min(3, this.count(own, 'pranger'))], ['size', -Math.round(folk / 14)], ['crowd', this.folk(own) > this.beds(own) ? -4 : 0],
    ]
    return list.filter(([, n]) => n)
  }
  /** How long work takes, compared to normal. */
  pace(own: number) {
    return 1 + 0.08 * Math.min(3, this.count(own, 'maypole')) - 0.09 * Math.min(3, this.count(own, 'pranger')) + (this.s.lords[own].hungry ? 0.25 : 0)
  }
  /** Why a building can't stand there, or null. */
  why(own: number, k: BuildingId, x: number, y: number): 'edge' | 'far' | 'taken' | 'ground' | 'rock' | 'foe' | null {
    const { size, on } = BUILDINGS[k], { n, tiles } = this.land, home = this.keep(own)
    if (!home || x < 2 || y < 2 || x + size > n - 2 || y + size > n - 2) return 'edge'
    const cx = x + size / 2, cy = y + size / 2
    if ((cx - home.x - 2) ** 2 + (cy - home.y - 2) ** 2 > REALM ** 2) return 'far'
    let bad: 'taken' | 'ground' | null = null, ore = 0
    this.tiles({ k, x, y }, (i) => {
      const t = tiles[i], tree = this.treeAt.get(i)
      if (this.used[i] || (tree !== undefined && this.s.trees[tree] > 0)) bad = 'taken'
      else if (t === (on === 'stone' ? STONE : IRON) && on) ore++
      else if (t !== GRASS && !((on || KIND[k]) && (t === STONE || t === IRON))) bad ??= 'ground'
    })
    if (bad) return bad
    if (on && ore < size * size * 0.45) return 'rock'
    for (const u of this.s.units) if (UNITS[u.k].cls !== 'folk' && this.foes(u.own, own) && Math.abs(u.x - cx) < 4.5 && Math.abs(u.y - cy) < 4.5) return 'foe'
    for (const b of this.s.houses) if (b.k === 'keep' && this.foes(b.own, own) && (b.x + 2 - cx) ** 2 + (b.y + 2 - cy) ** 2 < 15 ** 2) return 'foe'
    return null
  }
  /** The closest building of that kind. */
  closest(own: number, k: BuildingId, x: number, y: number): House | undefined {
    let best = Infinity, out
    for (const b of this.s.houses) {
      if (b.own !== own || b.k !== k) continue
      const d = gap(x, y, boxOf(b))
      if (d < best) (best = d), (out = b)
    }
    return out
  }
  /** How far this one can shoot from where they stand. */
  reach(u: Unit) {
    const b = u.l ? this.homes.get(this.used[this.ways.tile(u.x, u.y)]) : undefined
    return (UNITS[u.k].range ?? 0) + (b ? (BUILDINGS[b.k].far ?? 0) : 0)
  }

  // ---------- orders ----------

  private order(own: number, raw: unknown) {
    const c = raw as Record<string, unknown> | null, { s } = this, p = s.lords[own]
    if (!c || typeof c !== 'object' || !p || p.out || this.run.sides[own].horde) return
    const team = () => (Array.isArray(c.ids) ? [...new Set(c.ids.slice(0, CROWD))] : []).map((i) => this.byId.get(i as number)).filter((u): u is Unit => !!u && u.own === own && u.k !== 'folk' && u.k !== 'lord' && u.k !== 'dackl')
    switch (c.c) {
      case 'build': {
        if (!has(BUILDINGS, c.k) || !BUILDINGS[c.k as BuildingId].tab || !whole(c.x) || !whole(c.y)) return
        const k = c.k as BuildingId
        if (this.why(own, k, c.x, c.y)) return
        if (!this.can(own, BUILDINGS[k].cost)) return void this.events.push({ e: 'poor', own })
        this.pay(own, BUILDINGS[k].cost)
        return this.raise(own, k, c.x, c.y)
      }
      case 'line': {
        if (!LINES.includes(c.k as BuildingId) || ![c.x, c.y, c.u, c.v].every((v) => whole(v) && v >= 0 && v < this.land.n)) return
        const k = c.k as BuildingId
        for (const [x, y] of cells(c.x as number, c.y as number, c.u as number, c.v as number)) {
          // Gaps where something stands already are fine: usually it's a tower.
          if (this.why(own, k, x, y)) continue
          if (!this.can(own, BUILDINGS[k].cost)) return void this.events.push({ e: 'poor', own })
          this.pay(own, BUILDINGS[k].cost)
          this.raise(own, k, x, y)
        }
        return
      }
      case 'raze': {
        const b = this.homes.get(c.id as number)
        if (!b || b.own !== own || b.k === 'keep') return
        this.pay(own, BUILDINGS[b.k].cost, -Math.floor((b.hp / BUILDINGS[b.k].hp) * 50) / 100)
        p.goods = p.goods.map((x) => Math.floor(x))
        return this.fell(b, -1)
      }
      case 'mend':
        return this.mend(own)
      case 'rest': {
        const b = this.homes.get(c.id as number)
        if (!b || b.own !== own || !BUILDINGS[b.k].job) return
        b.open = !b.open
        if (!b.open) for (const u of s.units) if (u.job === b.id) this.quit(u)
        return
      }
      case 'recruit':
        return this.recruit(own, c.k)
      case 'go': {
        if (!real(c.x) || !real(c.y)) return
        const all = team()
        if (whole(c.t) && c.t > 0) {
          const foe = this.byId.get(c.t) ?? this.homes.get(c.t)
          if (foe && this.foes(foe.own, own)) {
            for (const u of all) this.set(u, 'hit', foe.id)
            return
          }
        }
        const { n } = this.land, l = c.l === 1 ? 1 : 0
        const x = Math.max(0.5, Math.min(n - 0.5, c.x)), y = Math.max(0.5, Math.min(n - 0.5, c.y)), engines = all.filter((u) => UNITS[u.k].cls === 'engine'), feet = all.filter((u) => !engines.includes(u))
        const places = this.ways.spots(x, y, l, this.team(own), feet.length), below = engines.length ? this.ways.spots(x, y, 0, this.team(own), engines.length) : []
        feet.forEach((u, i) => places.length && this.set(u, c.run ? 'run' : 'go', 0, places[i % places.length], l))
        engines.forEach((u, i) => below.length && this.set(u, c.run ? 'run' : 'go', 0, below[i % below.length], 0))
        return
      }
      case 'storm':
        if (!whole(c.own) || !this.run.sides[c.own] || !this.foes(c.own, own) || s.lords[c.own].out || !this.keep(c.own)) return
        for (const u of team()) this.set(u, 'storm', c.own)
        return
      case 'stop':
        for (const u of team()) this.set(u, 'idle')
        return
      case 'muster':
        if (real(c.x) && real(c.y) && this.ways.inside(c.x, c.y)) (p.mx = c.x), (p.my = c.y)
        return
      case 'tax':
        if (whole(c.n) && TAXES[c.n]) p.tax = c.n
        return
      case 'ration':
        if (whole(c.n) && RATIONS[c.n]) p.ration = c.n
        return
      case 'trade': {
        if (!has(GOOD, c.g) || !this.count(own, 'market')) return
        const g = c.g as Good, i = ix(g), price = GOOD[g].price * LOT
        if (c.sell) {
          if (p.goods[i] < LOT) return
          p.goods[i] -= LOT
          p.gold += Math.floor(price / 2)
        } else {
          if (p.gold < price) return void this.events.push({ e: 'poor', own })
          if (this.holds(own, GOOD[g].store) + LOT > this.room(own, GOOD[g].store)) return void this.events.push({ e: 'full', own, store: GOOD[g].store })
          p.gold -= price
          p.goods[i] += LOT
        }
        return
      }
      case 'dogs':
        for (const b of s.houses) if (b.own === own && b.k === 'kennel' && b.till <= s.t) {
          b.till = s.t + KENNEL.rest * HZ
          const places = this.ways.spots(b.x + 1, b.y + 2.5, 0, this.team(own), KENNEL.dogs)
          for (const at of places) {
            const u = this.join(own, 'dackl', at.x, at.y)
            u.ends = s.t + KENNEL.out * HZ
          }
          this.events.push({ e: 'dogs', own, x: b.x + 1, y: b.y + 1 })
        }
        return
      case 'dare': {
        const { wave } = s, left = (wave.at - s.t) / HZ
        if (this.run.mode !== 'hold' || wave.n >= this.run.waves || left < 8) return
        p.gold += Math.round(left * DARE)
        wave.at = s.t + 3 * HZ
        return
      }
      case 'resign':
        return this.lose(own)
    }
  }
  private set(u: Unit, o: Order, t = 0, at: { x: number; y: number } = u, l = u.l) {
    Object.assign(u, { o, t, ox: at.x, oy: at.y, ol: l, f: 0, path: [], tries: 0 })
  }
  private join(own: number, k: UnitId, x: number, y: number) {
    const u = this.person(own, k, x, y)
    this.s.units.push(u)
    this.byId.set(u.id, u)
    return u
  }
  private raise(own: number, k: BuildingId, x: number, y: number) {
    const b = this.house(own, k, x, y)
    this.s.houses.push(b)
    this.stand(b)
    this.events.push({ e: 'built', id: b.id, own, k, x, y })
    // Nobody gets walled in alive.
    for (const u of this.s.units) if (!u.l && this.ways.blocked(u.x, u.y, 0, this.team(u.own))) {
      const at = this.ways.nearest(u.x, u.y, 0, this.team(u.own))
      if (at) (u.x = at.x), (u.y = at.y), (u.path = [])
    }
  }
  private stand(b: House) {
    this.homes.set(b.id, b)
    const kind = BUILDINGS[b.k].open ? FREE : (KIND[b.k] ?? SOLID), team = this.team(b.own)
    this.tiles(b, (i) => {
      this.used[i] = b.id
      this.ways.set(i, kind, team)
      if (b.lad) this.ways.lean(i)
    })
  }
  private mend(own: number) {
    let did = false
    for (const b of this.s.houses) {
      const { hp, cost, size } = BUILDINGS[b.k]
      if (b.own !== own || b.hp >= hp) continue
      let foe = false
      this.near(b.x + size / 2, b.y + size / 2, size / 2 + 2.5, (u) => (foe ||= this.foes(u.own, own)))
      if (foe) continue
      const share = 1 - b.hp / hp, bill: Cost = {}
      for (const [g, n] of Object.entries(cost)) if (g !== 'gold') bill[g as Good] = Math.ceil(n * share * 0.6)
      if (!this.can(own, bill)) {
        this.events.push({ e: 'poor', own })
        break
      }
      this.pay(own, bill)
      b.hp = hp
      if (b.lad) {
        b.lad = 0
        this.stand(b)
      }
      did = true
    }
    if (did) this.events.push({ e: 'mended', own })
  }
  /** Those without work first, but if need be somebody drops their hammer. */
  private recruit(own: number, k: unknown) {
    if (!has(UNITS, k)) return
    const { from, cost } = UNITS[k as UnitId], p = this.s.lords[own], id = k as UnitId
    if (!from || !cost) return
    const home = this.s.houses.find((b) => b.own === own && b.k === from), all = this.s.units.filter((u) => u.own === own && u.k === 'folk'), who = all.find((u) => !u.job) ?? all[all.length - 1]
    if (!home || all.length < 3 || !who || this.s.units.filter((u) => u.own === own).length - all.length >= CROWD - 50) return
    if (!this.can(own, cost)) return void this.events.push({ e: 'poor', own })
    this.pay(own, cost)
    this.remove(who)
    const { size } = BUILDINGS[home.k], at = this.ways.nearest(home.x + size / 2, home.y + size + 0.4, 0, this.team(own)) ?? { x: who.x, y: who.y }, u = this.join(own, id, at.x, at.y)
    p.tally.raised++
    const spot = this.ways.spots(p.mx, p.my, 0, this.team(own), 14)
    this.set(u, 'go', 0, spot.length ? spot[u.id % spot.length] : at, 0)
    this.events.push({ e: 'recruit', id: u.id, own, k: id })
  }

  // ---------- one tick ----------

  step(orders: readonly [number, unknown][] = []) {
    const { s } = this
    this.events = []
    if (s.over) return
    for (const [own, c] of orders) this.order(own, c)
    s.t++
    this.quota = ROUTES
    for (const c of this.grid) c.length = 0
    for (const u of s.units) this.grid[this.slot(u.x, u.y)].push(u)
    if (s.t % 5 === 0) this.employ()
    this.crews.clear()
    for (const u of s.units) if (u.o === 'storm' && (UNITS[u.k].cls === 'engine' || u.k === 'ladder')) this.crews.add(u.own * 8 + u.t)
    for (const u of [...s.units]) if (u.hp > 0 && this.byId.has(u.id)) this.act(u)
    for (const b of s.houses) if (b.k === 'gate') this.pour(b)
    this.spread()
    if (s.t % HZ === 0) for (let own = 0; own < s.lords.length; own++) if (!s.lords[own].out && !this.run.sides[own].horde) this.reign(own)
    if (s.t % 50 === 0) this.grow()
    if (this.run.mode === 'hold') this.waves()
    this.verdict()
  }
  private slot = (x: number, y: number) => Math.min(this.gw - 1, Math.floor(y / 2)) * this.gw + Math.min(this.gw - 1, Math.floor(x / 2))
  near(x: number, y: number, r: number, f: (u: Unit, d: number) => void) {
    const { gw } = this, a0 = Math.max(0, Math.floor((x - r) / 2)), a1 = Math.min(gw - 1, Math.floor((x + r) / 2)), b0 = Math.max(0, Math.floor((y - r) / 2)), b1 = Math.min(gw - 1, Math.floor((y + r) / 2))
    for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) for (const u of this.grid[b * gw + a]) {
      if (u.hp <= 0) continue
      const d = Math.sqrt((u.x - x) ** 2 + (u.y - y) ** 2)
      if (d <= r) f(u, d)
    }
  }

  // ---------- the economy ----------

  /** Once a second: food, taxes, mood, who comes and who leaves. */
  private reign(own: number) {
    const { s } = this, p = s.lords[own], folk = this.folk(own)
    p.tally.folk = Math.max(p.tally.folk, folk)
    // Everybody at the table, whatever there is most of.
    p.ate += (folk * RATIONS[p.ration].eats) / MEAL
    const was = p.hungry
    p.hungry = false
    while (p.ate >= 1) {
      const g = FOODS.reduce((a, b) => (p.goods[ix(b)] > p.goods[ix(a)] ? b : a))
      if (p.goods[ix(g)] < 1) {
        p.ate = 1
        p.hungry = true
        break
      }
      p.goods[ix(g)]--
      p.ate--
    }
    if (p.hungry && !was) this.events.push({ e: 'hungry', own })
    p.gold += (folk * TAXES[p.tax].gold) / TAXDAY
    if (p.gold < 0) (p.gold = 0), (p.tax = Math.max(p.tax, 1))
    const drift = this.reasons(own).reduce((a, [, n]) => a + n, 0)
    p.mood = Math.max(0, Math.min(100, p.mood + drift / MOOD_S))
    p.flow++
    if (p.mood >= 50 && folk < this.beds(own)) {
      if (p.flow < 9 - (p.mood - 50) / 10) return
      p.flow = 0
      const k = this.keep(own)
      if (!k) return
      const at = this.ways.nearest(k.x + 0.6 + (s.next % 5) * 0.7, k.y + 6 + (s.next % 2) * 0.8, 0, this.team(own))
      if (at) this.join(own, 'folk', at.x, at.y)
    } else if (p.mood < 50 && folk > 4) {
      if (p.flow < 5 + p.mood / 10) return
      p.flow = 0
      const all = s.units.filter((u) => u.own === own && u.k === 'folk')
      this.remove(all.find((u) => !u.job) ?? all[all.length - 1])
      this.events.push({ e: 'leaves', own })
    }
  }
  private grow() {
    const { s, land } = this
    s.trees.forEach((left, i) => {
      if (left > 0 || s.t + left < REGROW * HZ) return
      const q = land.trees[i].y * land.n + land.trees[i].x
      let free = !this.used[q]
      this.near(land.trees[i].x + 0.5, land.trees[i].y + 0.5, 1, () => (free = false))
      if (!free) return
      s.trees[i] = TREE_WOOD
      this.ways.set(q, TREE)
    })
  }
  private employ() {
    const { s } = this, crew = new Map<number, number>(), free = s.lords.map(() => [] as Unit[])
    for (const u of s.units) if (u.job) crew.set(u.job, (crew.get(u.job) ?? 0) + 1)
    else if (u.k === 'folk') free[u.own].push(u)
    for (const b of s.houses) {
      const { job } = BUILDINGS[b.k], list = free[b.own]
      if (!job || !b.open || !list.length || (crew.get(b.id) ?? 0) >= job.hands) continue
      const at = list.reduce((a, u, i) => ((u.x - b.x) ** 2 + (u.y - b.y) ** 2 < (list[a].x - b.x) ** 2 + (list[a].y - b.y) ** 2 ? i : a), 0), [u] = list.splice(at, 1)
      Object.assign(u, { job: b.id, o: 'work', st: 0, cn: 0, wait: 0, t: 0, path: [], tries: 0 })
    }
  }
  private quit(u: Unit) {
    const k = this.keep(u.own)
    Object.assign(u, { job: 0, st: 0, cn: 0, wait: 0, t: 0 })
    this.set(u, 'run', 0, k ? { x: k.x + 0.3 + (u.id % 6) * 0.7, y: k.y + 5.6 + (u.id % 4) * 0.55 } : u, 0)
  }
  /** Round and round: fetch, work, deliver. */
  private toil(u: Unit) {
    const b = this.homes.get(u.job), p = this.s.lords[u.own]
    if (!b) return this.quit(u)
    const j = BUILDINGS[b.k].job!, { size, open } = BUILDINGS[b.k]
    if (u.wait > 0 && --u.wait > 0) return
    const stay = () => void (u.wait = 15)
    switch (u.st) {
      case 0: {
        if (!j.needs) return void (u.st = 1)
        const [g, n] = j.needs, from = this.closest(u.own, 'stockpile', u.x, u.y)
        if (!from) return stay()
        const r = this.walk(u, boxOf(from), 0.1, 0)
        if (r === 2) return stay()
        if (!r) return
        if (p.goods[ix(g)] < n) return stay()
        p.goods[ix(g)] -= n
        u.cn = ix(g) + 1
        u.st = 1
        return
      }
      case 1: {
        let r: 0 | 1 | 2
        if (j.trees) {
          let i = -u.t - 1
          if (i < 0 || this.s.trees[i] <= 0 || u.tries > 3) {
            i = this.tree(b, u)
            u.t = -(i + 1)
            u.tries = 0
            if (i < 0) return void (u.wait = 40)
          }
          const o = this.land.trees[i]
          r = this.walk(u, { x0: o.x, y0: o.y, x1: o.x + 1, y1: o.y + 1 }, 0.55, 0)
          if (r === 2) return void (u.tries = 9), stay()
        } else {
          // Fields are worked from the middle, everything else from the door.
          const m = size / 2, side = ((u.id % 3) - 1) * 0.6
          r = open ? this.walk(u, dot(b.x + m + side, b.y + m), 0.3, 0) : this.walk(u, boxOf(b), 0.75, 0)
          if (r === 2) return stay()
        }
        if (!r) return
        u.st = 2
        u.wait = Math.round(j.secs * HZ * this.pace(u.own))
        return
      }
      case 2: {
        u.cn = 0
        if (j.trees) {
          const i = -u.t - 1
          if (this.s.trees[i] <= 0) return void (u.st = 1)
          this.s.trees[i] -= j.makes![1]
          if (this.s.trees[i] <= 0) {
            const { x, y } = this.land.trees[i]
            this.s.trees[i] = -this.s.t
            this.ways.set(y * this.land.n + x, FREE)
            this.events.push({ e: 'felled', own: u.own, x, y })
          }
        }
        if (b.k === 'tavern') b.till = this.s.t + 34 * HZ
        if (!j.makes) return void (u.st = 0)
        u.cn = ix(j.makes[0]) + 1
        u.st = 3
        return
      }
      case 3: {
        const [g, n] = j.makes!, { store } = GOOD[g], to: BuildingId = store === 'stock' ? 'stockpile' : store === 'larder' ? 'granary' : this.count(u.own, 'barracks') ? 'barracks' : 'keep', home = this.closest(u.own, to, u.x, u.y)
        if (!home) return stay()
        const r = this.walk(u, boxOf(home), BUILDINGS[to].open ? 0.1 : 0.75, 0)
        if (r === 2) return stay()
        if (!r) return
        const left = this.room(u.own, store) - this.holds(u.own, store)
        if (left < 1) {
          if (this.s.t - p.full > 60 * HZ) (p.full = this.s.t), this.events.push({ e: 'full', own: u.own, store })
          return stay()
        }
        const got = Math.min(n, left)
        p.goods[ix(g)] += got
        p.tally.made += got
        u.cn = 0
        u.st = 0
      }
    }
  }
  /** A tree for this woodcutter: close to the hut, and not everybody at the same one. */
  private tree(b: House, u: Unit) {
    let best = 17, out = -1
    const busy = new Set(this.s.units.filter((o) => o !== u && o.t < 0).map((o) => -o.t - 1))
    this.land.trees.forEach((o, i) => {
      if (this.s.trees[i] <= 0 || busy.has(i) || i === -u.t - 1) return
      const d = Math.sqrt((o.x - b.x - 0.5) ** 2 + (o.y - b.y - 0.5) ** 2) + Math.sqrt((o.x - u.x) ** 2 + (o.y - u.y) ** 2) * 0.2
      if (d < best) (best = d), (out = i)
    })
    return out
  }

  // ---------- walking ----------

  private speed(u: Unit) {
    let v = UNITS[u.k].speed
    if (!u.l && this.ways.ford(u.x, u.y)) v *= 0.6
    return v
  }
  private shift(u: Unit, dx: number, dy: number) {
    const { ways } = this, team = this.team(u.own)
    if (!ways.blocked(u.x + dx, u.y + dy, u.l, team)) (u.x += dx), (u.y += dy)
    else if (Math.abs(dx) > 0.001 && !ways.blocked(u.x + dx, u.y, u.l, team)) u.x += dx
    else if (Math.abs(dy) > 0.001 && !ways.blocked(u.x, u.y + dy, u.l, team)) u.y += dy
    else return false
    u.x = Math.round(u.x * 1024) / 1024
    u.y = Math.round(u.y * 1024) / 1024
    return true
  }
  /** A tick's worth towards a point next door, up or down if need be. True on arrival. */
  private toward(u: Unit, x: number, y: number, l: number): boolean | null {
    const dx = x - u.x, dy = y - u.y, d = Math.sqrt(dx * dx + dy * dy)
    if (l !== u.l) {
      const v = Math.min(d, this.speed(u) * 0.3 * DT)
      if (d > 0.001) (u.x += (dx / d) * v), (u.y += (dy / d) * v)
      if (this.ways.tile(u.x, u.y) === this.ways.tile(x, y)) {
        u.l = l
        if (this.ways.blocked(u.x, u.y, l, this.team(u.own))) return (u.l = 1 - l), null
      }
      return false
    }
    const v = this.speed(u) * DT
    if (d <= v) return this.shift(u, dx, dy) ? true : null
    return this.shift(u, (dx / d) * v, (dy / d) * v) ? false : null
  }
  /** 0: still walking, 1: there, 2: can't get there. */
  private walk(u: Unit, box: Box, reach: number, l: number): 0 | 1 | 2 {
    if (u.l === l && gap(u.x, u.y, box) <= reach) {
      if (u.path.length) u.path = []
      return 1
    }
    const gx = (box.x0 + box.x1) / 2, gy = (box.y0 + box.y1) / 2, team = this.team(u.own)
    if (!u.path.length || Math.abs(u.px - gx) + Math.abs(u.py - gy) > 1.5 || u.pl !== l) {
      const spot = box.x0 === box.x1
      if (spot && u.l === l && this.ways.clear(u.x, u.y, gx, gy, l, team)) u.path = [gx, gy, l]
      else {
        if (this.quota <= 0) return 0
        this.quota--
        if (u.px === gx && u.py === gy && ++u.tries > 6) return 2
        const path = this.ways.route(u.x, u.y, u.l, box, spot ? Math.max(reach, 0.72) : reach < 0.5 ? 0 : reach, l, team)
        if (!path) return 2
        u.path = path
        const n = path.length, ax = n ? path[n - 3] : u.x, ay = n ? path[n - 2] : u.y
        if (spot && (ax - gx) ** 2 + (ay - gy) ** 2 < 2 && this.ways.clear(ax, ay, gx, gy, l, team)) path.push(gx, gy, l)
        if (!path.length) path.push(Math.floor(u.x) + 0.5, Math.floor(u.y) + 0.5, u.l)
      }
      u.px = gx
      u.py = gy
      u.pl = l
    }
    const r = this.toward(u, u.path[0], u.path[1], u.path[2])
    if (r === null) u.path = []
    else if (r) u.path.splice(0, 3), (u.tries = 0)
    return 0
  }
  /** Through everything towards a spot. False if there is nothing left to do. */
  private march(u: Unit, x: number, y: number): boolean {
    const { ways } = this, { n } = this.land, m = n * n, engine = UNITS[u.k].cls === 'engine', f = ways.field(x, y, this.team(u.own), engine), here = u.l * m + ways.tile(u.x, u.y), to = f.next[here]
    if (to < 0) return false
    const l = to >= m ? 1 : 0, i = to % m, b = this.homes.get(this.used[i]), kind = ways.kind[i]
    if (UNITS[u.k].range && b && !l && kind !== FREE && u.k !== 'bow') return this.fight(u, b) !== 2
    if (!l && b && kind !== FREE && !ways.stands(i, 0, this.team(u.own))) {
      if (u.k === 'ladder' && kind !== PALE && kind !== SOLID) return this.lean(u, b), true
      // Others are better at this. Left alone, they scratch at it all the same.
      if (u.k === 'bow' || u.k === 'ladder') {
        if (!u.cd) (u.cd = 2 * HZ), this.batter(b, 3, u.own)
        return true
      }
      return this.fight(u, b) !== 2
    }
    // While rams, ladders and trebuchets make a way in, everybody else keeps out of the archers' reach.
    if (u.o === 'storm' && !engine && u.k !== 'ladder' && u.k !== 'wurm' && this.crews.has(u.own * 8 + u.t)) {
      const wall = this.obstacle(f.next, here)
      if (wall && !wall.lad) {
        const d = gap(u.x, u.y, boxOf(wall))
        if (d < 14 && d > 9) return true
      }
    }
    // A trebuchet starts as soon as the first obstacle on its way is in reach.
    if (u.k === 'trebuchet') {
      const wall = this.obstacle(f.next, here)
      if (wall && gap(u.x, u.y, boxOf(wall)) <= UNITS.trebuchet.range!) return this.fight(u, wall) !== 2
    }
    const wob = l === u.l ? (((u.id * 7) % 5) - 2) * 0.09 : 0
    if (this.toward(u, (i % n) + 0.5 + wob, Math.floor(i / n) + 0.5 - wob, l) === null) {
      // Stuck at a corner: straight to the middle of my own tile first.
      const cx = Math.floor(u.x) + 0.5, cy = Math.floor(u.y) + 0.5
      this.shift(u, (cx - u.x) * 0.3, (cy - u.y) * 0.3)
    }
    return true
  }
  private obstacle(next: Int32Array, from: number): House | undefined {
    const { n } = this.land, m = n * n
    for (let q = next[from], k = 0; q >= 0 && k < 40; q = next[q], k++) {
      const kind = this.ways.kind[q % m]
      if (q < m && kind !== FREE && kind !== TREE) return this.homes.get(this.used[q])
    }
  }
  private lean(u: Unit, b: House) {
    if (b.lad) return
    b.lad = 1
    this.tiles(b, (i) => this.ways.lean(i))
    this.events.push({ e: 'ladder', own: u.own, x: b.x, y: b.y })
    this.remove(u)
  }
  /** Nobody stands on somebody else's feet; those at work don't mind. */
  private spread() {
    const { gw } = this
    for (const u of this.s.units) {
      if (u.o === 'work' || u.o === 'run' || (u.path.length && u.path[2] !== u.l)) continue
      const r = UNITS[u.k].cls === 'engine' ? 0.55 : u.k === 'wurm' ? 0.8 : u.l ? 0.16 : 0.25, a = Math.floor(u.x / 2), b = Math.floor(u.y / 2)
      let dx = 0, dy = 0
      for (let j = Math.max(0, b - 1); j <= Math.min(gw - 1, b + 1); j++) for (let i = Math.max(0, a - 1); i <= Math.min(gw - 1, a + 1); i++) for (const o of this.grid[j * gw + i]) {
        if (o === u || o.hp <= 0 || o.l !== u.l || o.o === 'work' || o.o === 'run') continue
        const min = r + (UNITS[o.k].cls === 'engine' ? 0.55 : o.k === 'wurm' ? 0.8 : o.l ? 0.16 : 0.25), ex = u.x - o.x, ey = u.y - o.y
        if (Math.abs(ex) >= min || Math.abs(ey) >= min) continue
        const d = Math.sqrt(ex * ex + ey * ey)
        if (d >= min) continue
        const push = (min - d) * 0.35
        if (d < 0.01) (dx += u.id < o.id ? push : -push), (dy += u.id % 2 ? push : -push)
        else (dx += (ex / d) * push), (dy += (ey / d) * push)
      }
      if (dx || dy) this.shift(u, Math.max(-0.15, Math.min(0.15, dx)), Math.max(-0.15, Math.min(0.15, dy)))
    }
  }

  // ---------- fighting ----------

  private act(u: Unit) {
    const { t } = this.s
    if (u.ends && t >= u.ends) return this.remove(u)
    if (u.cd > 0) u.cd--
    if (u.k === 'lord' && t - u.hurt > 10 * HZ) u.hp = Math.min(UNITS.lord.hp, u.hp + 6 * DT)
    switch (u.o) {
      case 'work':
        return this.toil(u)
      case 'idle': {
        if (this.brawl(u, true)) return
        if (u.l !== u.ol || (u.x - u.ox) ** 2 + (u.y - u.oy) ** 2 > (u.l ? 0.2 : 2.2)) {
          if (this.walk(u, dot(u.ox, u.oy), 0.25, u.ol) > 0) (u.ox = u.x), (u.oy = u.y), (u.ol = u.l)
        } else if (u.path.length) u.path = []
        return
      }
      case 'go':
      case 'run': {
        if (u.o === 'go' && this.brawl(u, false)) return
        const r = this.walk(u, dot(u.ox, u.oy), 0.2, u.ol), close = u.l === u.ol && (u.x - u.ox) ** 2 + (u.y - u.oy) ** 2 < 1.4
        if (r === 2 && u.k !== 'folk') this.events.push({ e: 'noway', own: u.own })
        if (r || (close && u.o === 'go' && ++u.wait > 25)) (u.wait = 0), this.set(u, 'idle')
        return
      }
      case 'hit': {
        const foe = this.byId.get(u.t) ?? this.homes.get(u.t)
        if (!foe || foe.hp <= 0) return this.set(u, 'idle')
        if (this.fight(u, foe) === 2) {
          // No way there: make one.
          const { size } = 'job' in foe ? { size: 0 } : BUILDINGS[foe.k]
          if (!this.march(u, foe.x + size / 2, foe.y + size / 2)) this.set(u, 'idle')
        }
        return
      }
      case 'storm': {
        if (this.brawl(u, false)) return
        const lord = this.s.units.find((o) => o.k === 'lord' && o.own === u.t)
        if (!lord) return this.after(u)
        if (!this.march(u, lord.ox, lord.oy) && UNITS[u.k].dmg && this.fight(u, lord) === 2) this.shift(u, (lord.x - u.x) * 0.02, (lord.y - u.y) * 0.02)
      }
    }
  }
  /** The castle has fallen: on to the next one, or home. */
  private after(u: Unit) {
    this.set(u, 'idle')
  }
  /** Look for trouble without being told to. True while busy with it. */
  private brawl(u: Unit, post: boolean): boolean {
    const def = UNITS[u.k], { t } = this.s
    if (!def.dmg || u.k === 'ram') return false
    let foe = u.f ? this.byId.get(u.f) : undefined
    if (foe && (foe.hp <= 0 || !this.fits(u, foe, post, 1.25))) foe = undefined
    if (!foe && (t + u.id) % 4 === 0) foe = this.pick(u, post)
    u.f = foe?.id ?? 0
    if (!foe) return false
    const r = this.fight(u, foe)
    if (r === 2) u.f = 0
    return r !== 2
  }
  private sight(u: Unit, post: boolean) {
    const def = UNITS[u.k]
    if (def.range) return this.reach(u)
    return u.k === 'dackl' ? 16 : u.k === 'lord' ? 5 : u.k === 'wurm' ? 1.9 : post ? 4.5 : 2.6
  }
  private fits(u: Unit, foe: Unit, post: boolean, k: number) {
    const def = UNITS[u.k], d = Math.sqrt((u.x - foe.x) ** 2 + (u.y - foe.y) ** 2)
    if (d > this.sight(u, post) * (def.range ? 1 : k)) return false
    return def.range ? u.k !== 'trebuchet' || d > 4 : u.l === foe.l
  }
  private pick(u: Unit, post: boolean): Unit | undefined {
    let best = Infinity, out: Unit | undefined
    this.near(u.x, u.y, this.sight(u, post), (o, d) => {
      if (!this.foes(u.own, o.own) || !this.fits(u, o, post, 1)) return
      // Archers waste no arrows on rams while there is somebody softer.
      const v = d + (o.k === 'folk' ? 5 : 0) + (UNITS[u.k].range && UNITS[o.k].skin < 0.3 ? 9 : 0) + (o.k === 'lord' && u.k === 'bow' ? 6 : 0)
      if (v < best) (best = v), (out = o)
    })
    return out
  }
  /** 0: on the way, 1: at it, 2: can't. */
  private fight(u: Unit, foe: Unit | House): 0 | 1 | 2 {
    const def = UNITS[u.k], person = 'job' in foe
    if (def.range) {
      if (!person && !def.siege) return 2
      const box = person ? dot(foe.x, foe.y) : boxOf(foe), d = gap(u.x, u.y, box)
      if (d > this.reach(u)) return this.walk(u, box, this.reach(u) - 0.5, 0) === 2 ? 2 : 0
      u.path = []
      if (u.cd) return 1
      u.cd = Math.round(def.cool * HZ)
      const x = (box.x0 + box.x1) / 2, y = (box.y0 + box.y1) / 2, l = person ? foe.l : 0
      this.events.push({ e: 'shot', by: u.id, k: u.k, own: u.own, x: u.x, y: u.y, l: u.l, tx: x, ty: y, tl: l })
      if (person) this.wound(foe, def.dmg * (u.k === 'bow' ? UNITS[foe.k].skin * (foe.l ? COVER[this.ways.kind[this.ways.tile(foe.x, foe.y)]] ?? 1 : 1) : 1), u.own)
      else this.batter(foe, def.dmg * def.siege, u.own)
      if (def.splash) this.near(x, y, def.splash, (o) => o !== foe && this.foes(o.own, u.own) && this.wound(o, def.dmg * 0.7, u.own))
      return 1
    }
    if (!def.dmg) return 2
    if (person) {
      const arm = 0.95 + (u.k === 'wurm' || foe.k === 'wurm' ? 0.75 : 0) + (UNITS[foe.k].cls === 'engine' ? 0.35 : 0), d = Math.sqrt((u.x - foe.x) ** 2 + (u.y - foe.y) ** 2)
      if (d > arm || u.l !== foe.l) return this.walk(u, dot(foe.x, foe.y), arm * 0.85, foe.l) === 2 ? 2 : 0
    } else if (u.l || gap(u.x, u.y, boxOf(foe)) > 0.95) return this.walk(u, boxOf(foe), 0.75, 0) === 2 ? 2 : 0
    u.path = []
    if (u.cd) return 1
    u.cd = Math.round(def.cool * HZ)
    this.events.push({ e: 'blow', by: u.id, k: u.k, own: u.own, x: person ? foe.x : foe.x + BUILDINGS[foe.k].size / 2, y: person ? foe.y : foe.y + BUILDINGS[foe.k].size / 2, l: person ? foe.l : 0, hard: !person })
    if (person) this.wound(foe, def.dmg, u.own)
    else this.batter(foe, def.dmg * def.siege, u.own)
    if (def.splash) this.near(foe.x, foe.y, def.splash, (o) => o !== foe && o.l === u.l && this.foes(o.own, u.own) && this.wound(o, def.dmg * 0.6, u.own))
    return 1
  }
  private wound(u: Unit, dmg: number, by: number) {
    u.hp -= dmg
    u.hurt = this.s.t
    this.alarm(u.own, u.x, u.y)
    if (u.hp <= 0) this.kill(u, by)
  }
  private batter(b: House, dmg: number, by: number) {
    b.hp -= dmg
    this.alarm(b.own, b.x, b.y)
    if (b.hp <= 0) this.fell(b, by)
  }
  private alarm(own: number, x: number, y: number) {
    const p = this.s.lords[own]
    if (this.run.sides[own].horde || p.out || this.s.t - p.raid < 25 * HZ) return
    p.raid = this.s.t
    this.events.push({ e: 'alarm', own, x, y })
  }
  /** Hot beer soup over everybody at the gate. */
  private pour(b: House) {
    if (b.cd > 0) return void b.cd--
    if (this.s.t % 3) return
    const g = this.s.lords[b.own].goods, i = ix('beer'), x = b.x + 1, y = b.y + 1, hit: Unit[] = []
    if (g[i] < 1) return
    this.near(x, y, 1 + SOUP.reach, (u) => !u.l && this.foes(u.own, b.own) && gap(u.x, u.y, boxOf(b)) < SOUP.reach && hit.push(u))
    if (!hit.length) return
    g[i]--
    b.cd = SOUP.every * HZ
    this.events.push({ e: 'soup', own: b.own, x, y })
    for (const u of hit) this.wound(u, SOUP.dmg, b.own)
  }
  private remove(u: Unit) {
    this.s.units = this.s.units.filter((o) => o !== u)
    this.byId.delete(u.id)
    u.hp = 0
  }
  private kill(u: Unit, by: number) {
    if (!this.byId.has(u.id)) return
    this.remove(u)
    if (u.k !== 'dackl') this.s.lords[u.own].tally.lost++
    if (by >= 0 && u.k !== 'folk') this.s.lords[by].tally.beaten++
    this.events.push({ e: 'die', id: u.id, own: u.own, k: u.k, x: u.x, y: u.y, l: u.l })
    if (u.k === 'lord') this.lose(u.own)
  }
  private fell(b: House, by: number) {
    if (!this.homes.delete(b.id)) return
    this.s.houses = this.s.houses.filter((o) => o !== b)
    this.tiles(b, (i) => {
      this.used[i] = 0
      this.ways.set(i, FREE)
    })
    this.events.push({ e: 'fall', id: b.id, own: b.own, k: b.k, x: b.x, y: b.y, razed: by < 0 })
    // Whoever stood on top is on the ground now, and sore.
    for (const u of [...this.s.units]) if (u.l && this.ways.blocked(u.x, u.y, 1, this.team(u.own))) {
      u.l = 0
      u.path = []
      if (u.ol) u.ol = 0
      if (by >= 0) this.wound(u, 14, by)
    }
    for (const u of this.s.units) if (u.job === b.id) this.quit(u)
  }
  private lose(own: number) {
    const p = this.s.lords[own]
    if (p.out) return
    p.out = true
    this.events.push({ e: 'out', own })
    for (const u of this.s.units.filter((o) => o.own === own)) this.kill(u, -1)
    for (const b of this.s.houses.filter((o) => o.own === own)) this.fell(b, -1)
  }

  // ---------- waves, and the end ----------

  private waves() {
    const { s, run } = this, { wave } = s, horde = run.sides.findIndex((x) => x.horde)
    if (horde < 0 || wave.n >= run.waves || s.t < wave.at) return
    wave.n++
    const last = wave.n === run.waves, w = run.waves < 8 ? 1 + ((wave.n - 1) * 7) / (run.waves - 1) : wave.n * (run.waves > 8 ? 0.85 : 1)
    const list = raid(w, last).flatMap(([k, n]) => Array.from({ length: Math.round(k === 'wurm' ? n : n * s.power) }, () => k)).slice(0, CROWD)
    const { from } = wave
    from.forEach((e, side) => {
      const mine = list.filter((k, i) => (k === 'wurm' ? side === 0 : i % from.length === side)), at = this.land.entries[e], places = this.ways.spots(at.x, at.y, 0, run.sides[horde].team, mine.length)
      mine.forEach((k, i) => {
        const p = places[i % Math.max(1, places.length)] ?? at, u = this.join(horde, k, p.x, p.y)
        if (k === 'wurm') u.hp *= Math.sqrt(s.power)
        this.set(u, 'storm', 0)
      })
    })
    this.events.push({ e: 'wave', n: wave.n, from })
    wave.at = s.t + NEXT * HZ
    wave.from = this.where(wave.n + 1)
  }
  private verdict() {
    const { s, run } = this
    if (run.mode === 'hold') {
      if (s.lords[0].out) return this.finish(1, 'fell')
      if (s.wave.n < run.waves) return
      // Whoever still wanders about after that long has lost interest.
      if (!s.units.some((u) => run.sides[u.own].horde) || s.t > s.wave.at + 240 * HZ) this.finish(0, 'held')
      return
    }
    const alive = [...new Set(run.sides.filter((_, i) => !s.lords[i].out).map((x) => x.team))]
    if (alive.length <= 1) return this.finish(alive[0] ?? null, 'last')
    if (run.minutes && s.t >= run.minutes * 60 * HZ) this.finish(this.leader(), 'time')
  }
  private score = (p: Lord, own: number) => Math.round(p.tally.made * 0.25 + p.tally.folk * 4 + p.tally.beaten * 6 + (this.run.mode === 'hold' && !own ? this.s.wave.n * 50 : 0))
  leader() {
    const sums = new Map<number, number>()
    this.run.sides.forEach((x, i) => !this.s.lords[i].out && sums.set(x.team, (sums.get(x.team) ?? 0) + this.score(this.s.lords[i], i)))
    return [...sums].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0] ?? null
  }
  finish(team: number | null, how: Outcome['how']) {
    const { s } = this
    if (s.over) return
    s.over = { team, how, seconds: Math.round(s.t / HZ), waves: how === 'held' ? s.wave.n : Math.max(0, s.wave.n - 1), tally: s.lords.map((p, i) => ({ ...p.tally, made: Math.round(p.tally.made), score: this.score(p, i) })) }
  }

  /** A short number that is the same on two devices as long as their sieges are. */
  sum() {
    let h = this.s.t | 0
    const mix = (x: number) => (h = (Math.imul(h, 31) + Math.round(x * 64)) | 0)
    for (const u of this.s.units) mix(u.id), mix(u.x), mix(u.y), mix(u.l), mix(u.hp), mix(u.st)
    for (const b of this.s.houses) mix(b.id), mix(b.hp)
    for (const p of this.s.lords) p.goods.forEach(mix), mix(p.gold), mix(p.mood)
    return h
  }
  pack = () => pack(this.s)
}

/** Which corner of the land a castle gets: opposite ones for two. */
export function cornerOf(run: Pick<Siege, 'mode' | 'sides'>, own: number) {
  if (run.mode === 'hold') return 0
  const order = run.sides.map((_, i) => i).sort((a, b) => run.sides[a].team - run.sides[b].team || a - b), at = order.indexOf(own)
  return run.sides.length === 2 ? at * 2 : at
}

// ---------- saving ----------

const U: (keyof Unit)[] = ['id', 'own', 'k', 'x', 'y', 'l', 'hp', 'o', 'ox', 'oy', 'ol', 't', 'f', 'cd', 'path', 'px', 'py', 'pl', 'tries', 'hurt', 'job', 'st', 'cn', 'wait', 'ends']
const B: (keyof House)[] = ['id', 'own', 'k', 'x', 'y', 'hp', 'open', 'cd', 'till', 'lad']
export function pack(s: SimState): string {
  return JSON.stringify({
    ...s,
    units: s.units.map((u) => U.map((k) => (k === 'k' ? UNIT_IDS.indexOf(u.k) : k === 'o' ? ORDERS.indexOf(u.o) : u[k]))),
    houses: s.houses.map((b) => B.map((k) => (k === 'k' ? BUILDING_IDS.indexOf(b.k) : k === 'open' ? +b.open : b[k]))),
  })
}
export function unpack(raw: string): SimState {
  const s = JSON.parse(raw), row = (keys: string[], a: unknown[]) => Object.fromEntries(keys.map((k, i) => [k, a[i]]))
  return {
    ...s,
    units: s.units.map((a: unknown[]) => {
      const u = row(U, a)
      return { ...u, k: UNIT_IDS[u.k as number], o: ORDERS[u.o as number] }
    }),
    houses: s.houses.map((a: unknown[]) => {
      const b = row(B, a)
      return { ...b, k: BUILDING_IDS[b.k as number], open: !!b.open }
    }),
  }
}
