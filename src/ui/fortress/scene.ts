// Draws a siege. Reads the SiegeRuntime, never writes to it. Walls are put together tile by
// tile here: teeth only where nothing of the castle comes after it.
import * as THREE from 'three'
import { BUILDINGS, type BuildingId, GOOD, type Good, GOODS, HZ, LINES, REALM, SOUP, type UnitId, UNITS } from '../../game/fortress/catalog'
import { IRON, STONE } from '../../game/fortress/land'
import type { SiegeRuntime } from '../../game/fortress/siege'
import { cells, type House, ix, type SimEvent, type Unit } from '../../game/fortress/sim'
import { buildGround, stump, tree } from '../bavaria/ground'
import { Pool } from '../bavaria/pools'
import { COLORS, FOE, GOOD as GREEN, PICK, type Pose, Stage, TINT } from '../bavaria/stage'
import { bake, box, cyl, G, L, M, S } from '../kart/kit'
import { buildHouse, FOLK, HEAPS, ladderModel, LOADS, merlon, ROCK, sails, TROOPS, WALL_H } from './models'

const CASTLE: readonly BuildingId[] = ['wall', 'gate', 'tower']
const SIDES = [[0, 1, 0], [1, 0, Math.PI / 2], [0, -1, Math.PI], [-1, 0, -Math.PI / 2]] as const
/** Units that fill one square of the stockpile. */
const HEAP = 14
/** Work one can watch; everybody else does it indoors. */
const OUTDOORS: readonly BuildingId[] = ['quarry', 'mine', 'woodcutter', 'orchard', 'dairy', 'wheatfield', 'hopfield']
const SMOKE: Partial<Record<BuildingId, [number, number, number]>> = { bakery: [0.68, 1.3, 0.05], brewery: [-0.6, 2, -0.5], smithy: [0.62, 1.75, -0.55] }
/** How high a finger still touches a building: roofs hide what is behind them. */
const touchable = (k: BuildingId) => BUILDINGS[k].top ?? (BUILDINGS[k].open ? 0.1 : k === 'keep' ? 3.2 : k === 'palisade' ? 1.1 : k === 'chapel' || k === 'mill' ? 2 : k === 'mine' ? 0.8 : 1.3)

export interface Ghost {
  k: BuildingId
  x: number
  y: number
  ok: boolean
  /** Other end of a wall. */
  to?: { x: number; y: number }
}
export interface Hit {
  b: House
  x: number
  y: number
}

export class SiegeScene extends Stage {
  ghost: Ghost | null = null
  /** Where new soldiers gather. */
  muster: { x: number; y: number } | null = null

  private houses = new Map<BuildingId, { body: Pool; team: Pool | null; tall: number }>()
  private loads = new Map<Good, Pool>()
  private heaps = new Map<Good, Pool>()
  private woods: Pool[]
  private stumps: Pool
  private rubble: Pool[]
  private spots: { x: number; y: number; k: 0 | 1 }[] = []
  private teeth: Pool
  private ladders: Pool
  private sails: Pool
  private fire: Pool
  private plots: Pool
  private pads: Pool
  private border: Pool
  private falling: { k: BuildingId; x: number; y: number; own: number; t: number }[] = []
  private ghosts = new Map<BuildingId, THREE.Group>()
  private flag: THREE.Object3D

  constructor(canvas: HTMLCanvasElement, private rt: SiegeRuntime, low: boolean) {
    const { land } = rt.sim!, { n, tiles } = land
    super(canvas, { n, low, levelKey: 'sg:ft:level' })
    const { scene } = this
    const near = (x: number, y: number, k: number) => [[0, 0], [-1, 0], [0, -1], [-1, -1]].some(([i, j]) => tiles[(y + j) * n + x + i] === k)
    scene.add(buildGround({ n, tiles, nodes: land.trees }, low, (x, y) => (near(x, y, STONE) ? '#a5a297' : near(x, y, IRON) ? '#a35f43' : null)))
    this.woods = [0, 1].map((k) => new Pool(scene, tree(k), land.trees.length))
    this.stumps = new Pool(scene, stump(), 300, false, false)
    this.rubble = [ROCK[0], L('#a4482e')].map((m, k) => {
      const o = G()
      for (const [x, z, r] of [[0, 0, 0.24], [0.27, 0.16, 0.15], [-0.22, 0.24, 0.13]]) M(o, new THREE.IcosahedronGeometry(r, 0), k ? m : ROCK[r > 0.2 ? 0 : 1], [x, r * 0.5, z], [x * 5, z * 6, 0])
      return new Pool(scene, bake(o), 260)
    })
    tiles.forEach((t, i) => (t === STONE || t === IRON) && this.spots.push({ x: i % n, y: Math.floor(i / n), k: t === IRON ? 1 : 0 }))
    this.teeth = new Pool(scene, merlon(), 2600)
    this.ladders = new Pool(scene, ladderModel(), 60)
    this.sails = new Pool(scene, sails(), 20)
    const fire = G()
    for (let i = 0; i < 4; i++) M(fire, cyl(0.06, 0.07, 0.7, 6), L('#6b3f1d'), [0, 0.08, 0], [Math.PI / 2 - 0.15, (i * Math.PI) / 4, 0])
    for (let i = 0; i < 8; i++) M(fire, new THREE.IcosahedronGeometry(0.1, 0), ROCK[i % 3], [Math.sin(i * 0.785) * 0.45, 0.05, Math.cos(i * 0.785) * 0.45])
    this.fire = new Pool(scene, bake(fire), 4)
    const plot = new THREE.RingGeometry(1.36, 1.44, 4, 1, Math.PI / 4)
    plot.rotateX(-Math.PI / 2)
    this.plots = new Pool(scene, this.flat(plot, 2, 0.95, true), 24, true, false)
    const tile = new THREE.PlaneGeometry(1, 1)
    tile.rotateX(-Math.PI / 2)
    this.pads = new Pool(scene, this.flat(tile, 12, 0.45), 260, true, false)
    const line = new THREE.RingGeometry(0.992, 1, 96)
    line.rotateX(-Math.PI / 2)
    this.border = new Pool(scene, this.flat(line, 2, 0.8, true), 1, true, false)
    this.flag = G()
    M(this.flag, cyl(0.03, 0.03, 1.1, 5), S('#4a2e1a'), [0, 0.55, 0]), M(this.flag, box(0.5, 0.3, 0.03), S('#ffffff'), [0.27, 0.92, 0]), M(this.flag, cyl(0.13, 0.16, 0.06, 8), L('#c9ccd0'), [0, 0.03, 0])
    scene.add(this.flag)
    this.reset()
  }
  /** The simulation was exchanged: start the picture over, but keep the camera. */
  reset() {
    this.poses.clear()
    this.dying = []
    this.falling = []
    this.shots = []
    if (!this.at.x) this.home(this.rt.slot)
  }
  home(slot: number) {
    const h = this.rt.sim!.keep(slot)
    this.go(h ? h.x + 2 : this.n / 2, h ? h.y + 3.5 : this.n / 2)
  }

  // ---------- what is where ----------

  private top = (b: House) => BUILDINGS[b.k].top ?? 0
  /** Peasants only count when asked for: they are everywhere. */
  unitAt(px: number, py: number, mine: boolean | null, slot: number, folk = false): Unit | null {
    let best = Infinity, out: Unit | null = null
    for (const u of this.rt.sim!.s.units) {
      if ((mine !== null && (u.own === slot) !== mine) || (u.k === 'folk' && !folk) || this.indoors(u)) continue
      const p = this.poses.get(u.id), tall = u.k === 'wurm' ? 1.1 : 0.5, [x, y] = this.project(p?.x ?? u.x, tall + (p?.h ?? 0), p?.y ?? u.y)
      const r = Math.max(17, this.at.px * tall * 1.05), d = Math.hypot(x - px, (y - py) * 0.85)
      if (d < r && d < best) (best = d), (out = u)
    }
    return out
  }
  /** The first building a line from the eye meets, and where. */
  hit(px: number, py: number): Hit | null {
    const sim = this.rt.sim!, { n } = this
    for (let h = 3.3; h > -0.01; h -= 0.1) {
      const p = this.ground(px, py, h)
      if (p.x < 0 || p.y < 0 || p.x >= n || p.y >= n) continue
      const b = sim.building(sim.used[Math.floor(p.y) * n + Math.floor(p.x)])
      if (b && touchable(b.k) >= h - 0.05) return { b, ...p }
    }
    return null
  }
  inBox(x0: number, y0: number, x1: number, y1: number, slot: number): Unit[] {
    return this.rt.sim!.s.units.filter((u) => {
      if (u.own !== slot || !UNITS[u.k].from) return false
      const [x, y] = this.project(u.x, 0.4 + (this.poses.get(u.id)?.h ?? 0), u.y)
      return x >= x0 && x <= x1 && y >= y0 && y <= y1
    })
  }

  // ---------- things that happen ----------

  happen(e: SimEvent) {
    const { bits } = this, sim = this.rt.sim!
    switch (e.e) {
      case 'blow': case 'shot': {
        const p = this.poses.get(e.by), floor = this.height(e.x, e.y, e.l)
        if (p) {
          p.strike = 1
          const [x, y] = e.e === 'shot' ? [e.tx, e.ty] : [e.x, e.y]
          if (Math.hypot(x - p.x, y - p.y) > 0.05) p.dir = Math.atan2(x - p.x, y - p.y)
        }
        if (e.e === 'blow') return void (e.hard ? bits.burst(e.x, 0.8, e.y, e.k === 'ram' ? 14 : 5, ['#c9c4b6', '#a08a68'], { size: 0.09 }) : bits.burst(e.x, 0.6 + floor, e.y, 2, ['#e8e0d0', '#c0392b'], { size: 0.04, speed: 1 }))
        const rock = e.k === 'trebuchet', d = Math.hypot(e.tx - e.x, e.ty - e.y)
        this.shots.push({ from: new THREE.Vector3(e.x, rock ? 2.6 : 0.7 + floor, e.y), to: new THREE.Vector3(e.tx, (rock ? 0.8 : 0.5) + this.height(e.tx, e.ty, e.tl), e.ty), t: rock ? -0.25 : 0, dur: rock ? 1 : 0.12 + d * 0.035, arc: rock ? 4.5 : 0.5, kind: rock ? 'ball' : 'bolt' })
        return
      }
      case 'die': {
        const pose = this.poses.get(e.id)
        if (!pose) return
        this.dying.push({ k: this.lookOf(e.id, e.k), pose: { ...pose }, own: e.own, t: 0 })
        if (e.k === 'wurm') bits.burst(e.x, 1, e.y, 60, ['#f0b429', '#fff3c4', '#5f9a4a'], { speed: 3, up: 4, size: 0.12, life: 1.8, g: 3 })
        return
      }
      case 'fall': {
        const { size } = BUILDINGS[e.k], c = size / 2, many = this.low ? 5 : 11
        if (e.k !== 'wall' && e.k !== 'palisade') this.falling.push({ k: e.k, x: e.x + c, y: e.y + c, own: e.own, t: 0 })
        for (let i = 0; i < size * many; i++) bits.add(e.x + Math.random() * size, 0.3 + Math.random() * size * 0.5, e.y + Math.random() * size, (Math.random() - 0.5) * 2, 1 + Math.random() * 2.5, (Math.random() - 0.5) * 2, 0.08 + Math.random() * 0.16, 1 + Math.random(), ['#b9b6ac', '#97958d', '#6b3f1d', '#d8d0bc'][i % 4], 5)
        if (size > 3) this.shake = 0.6
        return
      }
      case 'built':
        return void bits.burst(e.x + BUILDINGS[e.k].size / 2, 0.3, e.y + BUILDINGS[e.k].size / 2, LINES.includes(e.k) ? 3 : 16, ['#d8cdb0', '#ffffff', COLORS[e.own]], { speed: 2, up: 2.4 })
      case 'ladder':
        return void bits.burst(e.x + 0.5, 1, e.y + 0.5, 6, ['#d9a765'], { size: 0.05 })
      case 'soup': {
        for (let i = 0; i < (this.low ? 24 : 60); i++) {
          const a = Math.random() * 6.3, v = 1.2 + Math.random() * SOUP.reach * 1.3
          bits.add(e.x, 2.2, e.y, Math.sin(a) * v, 0.6 + Math.random(), Math.cos(a) * v, 0.07 + Math.random() * 0.1, 0.9, i % 4 ? '#d9963a' : '#fff3d0', 7)
        }
        return
      }
      case 'felled':
        return void bits.burst(e.x + 0.5, 0.7, e.y + 0.5, 8, ['#1f5c40', '#4d8a35', '#6b3f1d'], { size: 0.09 })
      case 'mended':
        for (const b of sim.s.houses) if (b.own === e.own && b.k !== 'wall' && b.k !== 'palisade') bits.burst(b.x + BUILDINGS[b.k].size / 2, 1.2, b.y + BUILDINGS[b.k].size / 2, 2, ['#ffe27a'], { size: 0.05, up: 1.5 })
        return
      case 'recruit': {
        const u = sim.unit(e.id)
        if (u) bits.burst(u.x, 0.2, u.y, 4, ['#e8dcc0'], { size: 0.05, speed: 0.8, up: 0.8 })
      }
    }
  }

  protected figure(key: string) {
    if (key.startsWith('folk')) return { fig: FOLK[Number(key[4])](), max: 160 }
    const k = key as UnitId
    return { fig: TROOPS[k](), max: UNITS[k].cls === 'engine' ? 40 : k === 'wurm' || k === 'lord' ? 6 : 260 }
  }
  private lookOf = (id: number, k: UnitId) => (k === 'folk' ? `folk${id % 3}` : k)
  private height(x: number, y: number, l: number) {
    if (!l) return 0
    const { sim } = this.rt, b = sim!.building(sim!.used[Math.floor(y) * this.n + Math.floor(x)])
    return b ? this.top(b) : WALL_H
  }
  private indoors(u: Unit) {
    if (u.o !== 'work' || u.st !== 2) return false
    const b = this.rt.sim!.building(u.job)
    return !!b && !OUTDOORS.includes(b.k)
  }

  // ---------- frame ----------

  frame(dt: number) {
    this.t += dt
    this.shake = Math.max(0, this.shake - dt * 1.4)
    this.tune(dt)
    for (const p of this.all()) p.start()
    this.nature()
    this.castle(dt)
    this.stores()
    this.people(dt)
    this.fly(dt)
    this.plans()
    // Pools may have been added on the way.
    for (const p of this.all()) p.done()
    this.bits.step(dt)
    this.light()
    this.r.render(this.scene, this.cam)
  }
  private *all() {
    yield* this.crowd()
    for (const h of this.houses.values()) {
      yield h.body
      if (h.team) yield h.team
    }
    yield* this.loads.values()
    yield* this.heaps.values()
    yield* this.woods
    yield* this.rubble
    yield* [this.stumps, this.teeth, this.ladders, this.sails, this.fire, this.plots, this.pads, this.border]
  }
  /** Puts a copy of something down. */
  private set(p: Pool, x: number, h: number, y: number, yaw = 0, size = 1, color?: THREE.Color) {
    const { o } = this
    o.position.set(x, h, y)
    o.rotation.set(0, yaw, 0)
    o.scale.setScalar(size)
    o.updateMatrix()
    p.put(o.matrix, color)
  }
  private nature() {
    const { at } = this, { land, s, used } = this.rt.sim!, [half, deep] = this.sight()
    land.trees.forEach((p, i) => {
      if (Math.abs(p.x - at.x) > half || Math.abs(p.y - at.z) > deep) return
      if (s.trees[i] > 0) this.set(this.woods[(p.x * 7 + p.y * 13) % 5 < 2 ? 1 : 0], p.x + 0.5, 0, p.y + 0.5, (p.x * 5 + p.y * 3) % 6, 0.92 + ((p.x * 31 + p.y * 17) % 10) * 0.035)
      else if (!used[p.y * this.n + p.x]) this.set(this.stumps, p.x + 0.5, 0, p.y + 0.5, p.x + p.y)
    })
    for (const p of this.spots) {
      if (used[p.y * this.n + p.x] || Math.abs(p.x - at.x) > half || Math.abs(p.y - at.z) > deep) continue
      const a = (p.x * 13 + p.y * 7) % 6
      this.set(this.rubble[p.k], p.x + 0.3 + a * 0.07, 0, p.y + 0.35 + (a % 3) * 0.12, a, 0.7 + (a % 4) * 0.2)
    }
  }
  private houseOf(k: BuildingId) {
    let h = this.houses.get(k)
    if (!h) {
      const m = buildHouse(k), line = LINES.includes(k)
      this.houses.set(k, (h = { body: new Pool(this.scene, m.body, line ? 1500 : k === 'house' || k === 'tower' ? 80 : 40), team: line ? null : new Pool(this.scene, m.team, 80, true), tall: m.tall }))
    }
    return h
  }
  private castle(dt: number) {
    const { rt, at, bits } = this, sim = rt.sim!, { n } = this, [half, deep] = this.sight(), busy = new Set<number>()
    for (const u of sim.s.units) if (u.job && u.st === 2) busy.add(u.job)
    const part = (x: number, y: number) => {
      const b = sim.building(sim.used[y * n + x])
      return !!b && CASTLE.includes(b.k)
    }
    for (const b of sim.s.houses) {
      const { size, hp, top } = BUILDINGS[b.k], x = b.x + size / 2, y = b.y + size / 2
      if (Math.abs(x - at.x) > half + size || Math.abs(y - at.z) > deep + size) continue
      const h = this.houseOf(b.k)
      this.set(h.body, x, 0, y, b.k === 'palisade' ? (((b.x * 3 + b.y * 5) % 4) * Math.PI) / 2 : 0)
      if (h.team) h.team.put(this.o.matrix, TINT[b.own])
      if (b.k === 'wall') for (const [i, j, yaw] of SIDES) if (!part(b.x + i, b.y + j)) this.set(this.teeth, x, 0, y, yaw)
      if (b.lad) this.ladder(b, sim.keep(b.own))
      if (b.k === 'mill') {
        const { o } = this
        o.position.set(x, 1.75, y + 0.72)
        o.rotation.set(0, 0, busy.has(b.id) ? -this.t * 1.4 : 0.3)
        o.scale.setScalar(0.85)
        o.updateMatrix()
        this.sails.put(o.matrix)
      }
      if (b.k === 'keep' && !sim.used[(b.y + 6) * n + b.x + 2]) {
        this.set(this.fire, b.x + 2, 0, b.y + 6.3)
        if (!rt.still && Math.random() < dt * 22) bits.add(b.x + 2 + (Math.random() - 0.5) * 0.3, 0.15, b.y + 6.3 + (Math.random() - 0.5) * 0.3, 0, 0.9 + Math.random() * 0.5, 0, 0.1, 0.6, Math.random() < 0.6 ? '#ff8a2a' : '#ffd95e', -0.5)
      }
      const puff = SMOKE[b.k]
      if (puff && busy.has(b.id) && !rt.still && Math.random() < dt * 3) bits.add(x + puff[0], puff[1], y + puff[2], 0.2, 0.7, 0, 0.12, 1.8, '#d9d6ce', -0.2)
      if (b.hp < hp * 0.55 && Math.random() < dt * 5) bits.add(x + (Math.random() - 0.5) * size * 0.6, h.tall * 0.5, y, 0.15, 0.9, 0, 0.12 + Math.random() * 0.1, 1.5, b.hp < hp * 0.3 && Math.random() < 0.5 ? '#ff8a2a' : '#6a655f', -0.4)
      const on = this.selected.has(b.id)
      if (on) this.set(this.plots, x, (top ?? 0) + 0.06, y, 0, size * 0.52, b.own === rt.slot ? PICK : FOE)
      if (on || b.hp < hp - 1) this.bar(x, Math.min(h.tall + 0.3, 4.6), y, Math.max(0.8, size * 0.5), b.hp / hp)
    }
    this.falling = this.falling.filter((f) => {
      f.t += dt
      const h = this.houseOf(f.k), { o } = this
      o.position.set(f.x, -f.t * 0.6, f.y)
      o.rotation.set(0, 0, f.t * 0.12)
      o.scale.set(1, Math.max(0.02, 1 - f.t * 1.2), 1)
      o.updateMatrix()
      h.body.put(o.matrix)
      h.team?.put(o.matrix, TINT[f.own])
      return f.t < 0.85
    })
  }
  /** Leans on the side away from the keep where there is room for it. */
  private ladder(b: House, keep: House | undefined) {
    const sim = this.rt.sim!, { size, top } = BUILDINGS[b.k], x = b.x + size / 2, y = b.y + size / 2, { o } = this
    let best = -Infinity, yaw = 0
    for (const [i, j, a] of SIDES) {
      const tx = Math.floor(x + i * (size / 2 + 0.5)), ty = Math.floor(y + j * (size / 2 + 0.5)), v = (sim.used[ty * this.n + tx] ? -1000 : 0) + (keep ? i * (x - keep.x - 2) + j * (y - keep.y - 2) : 0)
      if (v > best) (best = v), (yaw = a)
    }
    const out = size / 2 - 0.5
    o.position.set(x + Math.sin(yaw) * out, 0, y + Math.cos(yaw) * out)
    o.rotation.set(0, yaw, 0)
    o.scale.set(1, (top ?? WALL_H) / WALL_H, 1)
    o.updateMatrix()
    this.ladders.put(o.matrix)
  }
  /** What a castle owns lies on its stockpiles, for everybody to see. */
  private stores() {
    const sim = this.rt.sim!
    sim.s.lords.forEach((p, own) => {
      const piles = sim.s.houses.filter((b) => b.own === own && b.k === 'stockpile')
      let i = 0
      for (const g of GOODS) if (GOOD[g].store === 'stock') for (let left = p.goods[ix(g)]; left > 0 && i < piles.length * 9; left -= HEAP, i++) {
        const b = piles[Math.floor(i / 9)]
        let pool = this.heaps.get(g)
        if (!pool) this.heaps.set(g, (pool = new Pool(this.scene, HEAPS[g]!(), 60)))
        this.set(pool, b.x + 0.5 + (i % 3), 0.07, b.y + 0.5 + (Math.floor(i / 3) % 3), 0, 0.6 + 0.5 * Math.min(1, left / HEAP))
      }
    })
  }
  private people(dt: number) {
    const { rt } = this, sim = rt.sim!, still = rt.still || rt.waiting, turn = Math.min(1, dt * 11), [half, deep] = this.sight()
    for (const id of this.poses.keys()) if (!sim.unit(id)) this.poses.delete(id)
    for (const u of sim.s.units) {
      const a = rt.before.get(u.id) ?? u, x = a.x + (u.x - a.x) * rt.alpha, y = a.y + (u.y - a.y) * rt.alpha, v = Math.hypot(u.x - a.x, u.y - a.y) * HZ, floor = this.height(u.x, u.y, u.l), def = UNITS[u.k]
      let p = this.poses.get(u.id)
      if (!p) this.poses.set(u.id, (p = { x, y, h: floor, dir: (u.id * 1.7) % 6, phase: u.id, v: 0, strike: 0 }))
      p.v += (v - p.v) * Math.min(1, dt * 12)
      p.x = x
      p.y = y
      p.h = (p.h ?? 0) + (floor - (p.h ?? 0)) * Math.min(1, dt * 5)
      const goal = v > 0.25 ? Math.atan2(u.x - a.x, u.y - a.y) : this.facing(u, p)
      if (goal !== null) p.dir += Math.atan2(Math.sin(goal - p.dir), Math.cos(goal - p.dir)) * turn
      if (!still) p.phase += dt * (def.cls === 'engine' || u.k === 'wurm' ? 2.4 : 5) * Math.min(p.v, 4)
      p.strike = Math.max(0, p.strike - dt * (u.k === 'trebuchet' ? 1.1 : 3.2))
      if (Math.abs(x - this.at.x) > half || Math.abs(y - this.at.z) > deep || this.indoors(u)) continue
      const busy = !still && u.o === 'work' && u.st === 2, t = this.troop(this.lookOf(u.id, u.k))
      if (u.k === 'ram' && p.strike > 0) {
        const k = Math.sin(p.strike * Math.PI) * 0.35
        this.pose(t, { ...p, x: x + Math.sin(p.dir) * k, y: y + Math.cos(p.dir) * k }, u.own, 0, false, 0)
      } else this.pose(t, p, u.own, Math.min(1, p.v / 1.2), busy, 0)
      if (u.cn) this.load(GOODS[u.cn - 1])
      const on = this.selected.has(u.id)
      if (on) this.set(this.rings, x, 0.05 + (p.h ?? 0), y, 0, t.fig.wide * 1.35, u.own === rt.slot ? PICK : FOE)
      if (on || (u.hp < def.hp - 1 && u.k !== 'dackl' && u.k !== 'folk')) this.bar(x, t.fig.tall + (p.h ?? 0), y, Math.max(0.5, t.fig.wide * 1.7), u.hp / def.hp)
    }
    this.sink(dt)
  }
  /** On the back of whoever was drawn last. */
  private load(g: Good) {
    let pool = this.loads.get(g)
    if (!pool) this.loads.set(g, (pool = new Pool(this.scene, LOADS[g](), 90)))
    pool.put(this.m)
  }
  /** Which way somebody looks who isn't walking. */
  private facing(u: Unit, p: Pose): number | null {
    const sim = this.rt.sim!, foe = u.f || (u.o === 'hit' ? u.t : 0)
    if (foe) {
      const to = sim.unit(foe) ?? sim.building(foe)
      if (!to) return null
      const s = 'job' in to ? 0 : BUILDINGS[to.k].size / 2, x = to.x + s - p.x, y = to.y + s - p.y
      return Math.hypot(x, y) < 0.3 ? null : Math.atan2(x, y)
    }
    const home = sim.keep(u.own)
    if (u.o === 'work') {
      if (u.t < 0) {
        const o = sim.land.trees[-u.t - 1]
        return o ? Math.atan2(o.x + 0.5 - p.x, o.y + 0.5 - p.y) : null
      }
      const b = sim.building(u.job)
      return u.st !== 2 || !b ? null : BUILDINGS[b.k].open ? Math.sin(this.t * 0.4 + u.id) * 3 : Math.atan2(b.x + BUILDINGS[b.k].size / 2 - p.x, b.y + BUILDINGS[b.k].size / 2 - p.y)
    }
    if (!home || u.o !== 'idle') return null
    // Soldiers look outwards, peasants at the fire.
    return u.k === 'folk' ? Math.atan2(home.x + 2 - p.x, home.y + 6.3 - p.y) : UNITS[u.k].from ? Math.atan2(p.x - home.x - 2, p.y - home.y - 2) : null
  }
  /** What is about to be built, and where new soldiers go. */
  private plans() {
    const { ghost, muster, flag, rt } = this, sim = rt.sim!, slot = Math.max(0, rt.slot)
    for (const [k, g] of this.ghosts) g.visible = !!ghost && ghost.k === k && !ghost.to
    flag.visible = !!muster
    if (muster) flag.position.set(muster.x, 0, muster.y)
    if (!ghost) return
    const { size, cost } = BUILDINGS[ghost.k], home = sim.keep(slot)
    if (home) this.set(this.border, home.x + 2, 0.05, home.y + 2, 0, REALM, PICK)
    if (ghost.to) {
      // As far as the stones last.
      const [[g, each]] = Object.entries(cost) as [Good, number][]
      let left = Math.floor(sim.s.lords[slot].goods[ix(g)] / each)
      for (const [x, y] of cells(ghost.x, ghost.y, ghost.to.x, ghost.to.y)) {
        const taken = !!sim.used[y * this.n + x], bad = !taken && !!sim.why(slot, ghost.k, x, y)
        this.set(this.pads, x + 0.5, 0.06, y + 0.5, 0, 0.94, taken ? PICK : bad || left-- <= 0 ? FOE : GREEN)
      }
      return
    }
    let g = this.ghosts.get(ghost.k)
    if (!g) {
      const h = buildHouse(ghost.k)
      g = new THREE.Group()
      g.add(h.body, h.team)
      ;(h.team.children as THREE.Mesh[]).forEach((c) => (c.material = new THREE.MeshLambertMaterial({ color: COLORS[slot] })))
      this.ghosts.set(ghost.k, g)
      this.scene.add(g)
    }
    g.position.set(ghost.x + size / 2, 0.02, ghost.y + size / 2)
    this.set(this.pads, ghost.x + size / 2, 0.05, ghost.y + size / 2, 0, size, ghost.ok ? GREEN : FOE)
  }

  /** Compile the shaders before the first picture, so it doesn't stutter. */
  async warm() {
    for (const k of ['folk0', 'folk1', 'folk2', 'spear', 'bow', 'sword']) this.troop(k)
    this.frame(0.016)
    await Promise.race([this.r.compileAsync(this.scene, this.cam), new Promise((r) => setTimeout(r, 4000))]).catch(() => {})
  }
}
