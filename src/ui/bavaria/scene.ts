// Draws a battle. Reads the BattleRuntime, never writes to it. The camera always looks
// north and down at the same angle, so what is up on the screen is up on the little map.
import * as THREE from 'three'
import type { BattleRuntime } from '../../game/bavaria/battle'
import { BUILDINGS, type BuildingId, type PeopleId, type PowerId, POWERS, type UnitId, UNITS } from '../../game/bavaria/catalog'
import { type Building, isMade, type SimEvent, type Unit } from '../../game/bavaria/sim'
import { Adapt, LEVELS } from '../kart/adapt'
import { bake, box, cyl, disposeTree, G, L, M, S, sph } from '../kart/kit'
import { buildGround, mushrooms, saltRock, shrine, stump, tree } from './ground'
import { buildHouse, scaffold } from './houses'
import { Bits, Pool } from './pools'
import { type Figure, FIGURES, LOADS, villageWoman } from './units'

/** The villages, by number. Clear against meadows and against each other, also for the colour-blind. */
export const COLORS = ['#2f86e8', '#e0402f', '#f5c02a', '#a14fd6']
const TINT = COLORS.map((c) => new THREE.Color(c))
const FOV = 26, PITCH = 0.92
/** Pixels per metre at the point looked at. */
const NEAR = 74, FAR = 15
const LEVEL_KEY = 'sg:bv:level'
const FOLK = new THREE.Color('#ffffff'), GOOD = new THREE.Color('#6fd64a'), HURT = new THREE.Color('#f2b632'), BAD = new THREE.Color('#e8402c'), DARK = new THREE.Color('#1d1a16'), PICK = new THREE.Color('#ffffff'), FOE = new THREE.Color('#ff4b33')

interface Troop {
  fig: Figure
  body: Pool
  team: Pool
  limbs: Pool[]
}
/** What only the picture knows about somebody. */
interface Pose {
  x: number
  y: number
  dir: number
  phase: number
  v: number
  strike: number
}
export interface Ghost {
  k: BuildingId
  x: number
  y: number
  ok: boolean
}
interface Spell {
  k: PowerId
  own: number
  x: number
  y: number
  left: number
}
interface Shot {
  from: THREE.Vector3
  to: THREE.Vector3
  t: number
  dur: number
  arc: number
  kind: 'bolt' | 'ball' | 'orb'
}

const FOG = {
  vertexShader: 'varying vec2 at; void main() { at = position.xz; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
  fragmentShader: `uniform sampler2D map; uniform float n; uniform float t; varying vec2 at;
    float h(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); }
    float s(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
    void main() {
      vec2 k = at / n, d = vec2(.8 / n, 0.);
      vec2 v = (texture2D(map, k).rg * 2. + texture2D(map, k + d.xy).rg + texture2D(map, k - d.xy).rg + texture2D(map, k + d.yx).rg + texture2D(map, k - d.yx).rg) / 6.;
      float cloud = s(at * .16 + t * .05) * .6 + s(at * .45 - t * .04) * .4;
      float known = smoothstep(.15, .85, v.r + (cloud - .5) * .35 * (1. - abs(v.r * 2. - 1.)));
      vec3 mist = mix(vec3(.66, .73, .78), vec3(.86, .9, .92), cloud);
      gl_FragColor = vec4(mix(mist, vec3(.07, .11, .2), known), mix(1., .46 * (1. - v.g), known));
      #include <colorspace_fragment>
    }`,
}

/** Spruce, beech, mushrooms, salt. */
const groupOf = (o: { k: number; x: number; y: number }) => (o.k === 0 ? ((o.x * 7 + o.y * 13) % 5 < 2 ? 1 : 0) : o.k + 1)

export class BattleScene {
  /** Which tiles my side sees right now; null while everything is open. */
  seeing: Uint8Array | null = null
  /** The point the camera looks at, and how close. */
  readonly at = { x: 0, z: 0, px: 34 }
  selected = new Set<number>()
  ghost: Ghost | null = null
  /** Circle under the finger while choosing a spot for the power. */
  aim: { x: number; y: number; r: number } | null = null
  rally: { x: number; y: number } | null = null

  private r: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private cam = new THREE.PerspectiveCamera(FOV, 1, 1, 400)
  private sun = new THREE.DirectionalLight('#fff0d0', 2.4)
  private troops = new Map<string, Troop>()
  private houses = new Map<string, { body: Pool; team: Pool; tall: number }>()
  private sites = new Map<BuildingId, Pool>()
  private loads: Pool[]
  private nodes: Pool[] = []
  private stumps: Pool
  private felled: [number, number][] = []
  private bars: Pool
  private rings: Pool
  private plots: Pool
  private waves: Pool
  private bolts: Pool
  private balls: Pool
  private shrineTeam: THREE.Mesh[] = []
  private poses = new Map<number, Pose>()
  private dying: { k: string; pose: Pose; own: number; t: number }[] = []
  private falling: { key: string; x: number; y: number; own: number; t: number }[] = []
  private shots: Shot[] = []
  private spells: Spell[] = []
  private bits: Bits
  private fog: THREE.DataTexture
  private fogNow: Float32Array
  private fogMesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>
  private ghosts = new Map<BuildingId, THREE.Group>()
  private pad: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>
  private circle: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>
  private flag: THREE.Object3D
  private marks: { x: number; y: number; t: number; foe: boolean }[] = []
  private seen = new Set<number>()
  private lookAt = -1
  private t = 0
  private w = 1
  private h = 1
  private lift = 0
  private adapt: Adapt
  private ratio: number
  private m = new THREE.Matrix4()
  private l = new THREE.Matrix4()
  private o = new THREE.Object3D()
  private v = new THREE.Vector3()
  private shake = 0
  readonly n: number

  constructor(canvas: HTMLCanvasElement, private rt: BattleRuntime, private low: boolean) {
    const sim = rt.sim!, { land } = sim
    this.n = land.n
    this.r = new THREE.WebGLRenderer({ canvas, antialias: !low, powerPreference: 'high-performance' })
    this.r.debug.checkShaderErrors = import.meta.env.DEV
    this.r.toneMapping = THREE.NeutralToneMapping
    this.r.shadowMap.enabled = !low
    this.r.shadowMap.type = THREE.PCFShadowMap
    this.ratio = Math.min(devicePixelRatio, low ? 1.25 : 2)
    let level = 0
    try {
      level = Number(localStorage.getItem(LEVEL_KEY)) || 0
    } catch {
      /* private window */
    }
    this.adapt = new Adapt(low ? 1 : level)
    const { scene, sun } = this
    scene.background = new THREE.Color('#a9bcc6')
    sun.castShadow = !low
    sun.shadow.mapSize.set(2048, 2048)
    sun.shadow.bias = -0.0006
    sun.shadow.normalBias = 0.05
    scene.add(new THREE.HemisphereLight('#eef6ff', '#8f9a5e', 1.7), sun, sun.target, buildGround(land, low))

    // Trees, mushrooms, salt.
    const models = [tree(0), tree(1), mushrooms(), saltRock()]
    this.nodes = models.map((m, g) => new Pool(scene, m, Math.max(1, land.nodes.filter((o) => groupOf(o) === g).length)))
    this.stumps = new Pool(scene, stump(), 160, false, false)
    this.loads = LOADS.map((f) => new Pool(scene, f(), 120))
    for (const p of land.shrines) {
      const { body, team } = shrine()
      body.position.set(p.x + 0.5, 0, p.y + 0.5)
      team.position.copy(body.position)
      const mesh = team.children[0] as THREE.Mesh
      mesh.material = new THREE.MeshLambertMaterial({ color: '#d8d2c4' })
      this.shrineTeam.push(mesh)
      scene.add(body, team)
    }

    const flat = (g: THREE.BufferGeometry, order: number, opacity = 1, depthTest = false) => {
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity, depthTest, depthWrite: false, toneMapped: false }))
      m.renderOrder = order
      return m
    }
    this.bars = new Pool(scene, flat(new THREE.PlaneGeometry(1, 1), 20), 900, true, false)
    const ring = new THREE.RingGeometry(0.86, 1.08, 28)
    ring.rotateX(-Math.PI / 2)
    this.rings = new Pool(scene, flat(ring, 2, 0.9, true), 420, true, false)
    const wave = new THREE.RingGeometry(0.95, 1, 56)
    wave.rotateX(-Math.PI / 2)
    this.waves = new Pool(scene, flat(wave, 2, 0.9, true), 24, true, false)
    const plot = new THREE.RingGeometry(1.36, 1.44, 4, 1, Math.PI / 4)
    plot.rotateX(-Math.PI / 2)
    this.plots = new Pool(scene, flat(plot, 2, 0.95, true), 24, true, false)
    const bolt = G()
    M(bolt, cyl(0.018, 0.018, 0.55, 4), S('#4a2e1a'), [0, 0, 0], [Math.PI / 2, 0, 0]), M(bolt, box(0.09, 0.09, 0.1), S('#fbf7ea'), [0, 0, -0.24])
    this.bolts = new Pool(scene, bake(bolt), 160, false, false)
    const ball = G()
    M(ball, sph(0.13, 8, 6), S('#2b2a30'))
    this.balls = new Pool(scene, bake(ball), 60, false, false)
    this.bits = new Bits(scene, low ? 220 : 520)

    this.fogNow = new Float32Array(this.n ** 2 * 2)
    this.fog = new THREE.DataTexture(new Uint8Array(this.n ** 2 * 4), this.n, this.n)
    this.fog.magFilter = this.fog.minFilter = THREE.LinearFilter
    const plane = new THREE.PlaneGeometry(this.n + 160, this.n + 160)
    plane.rotateX(-Math.PI / 2)
    plane.translate(this.n / 2, 0, this.n / 2)
    this.fogMesh = new THREE.Mesh(plane, new THREE.ShaderMaterial({ ...FOG, uniforms: { map: { value: this.fog }, n: { value: this.n }, t: { value: 0 } }, transparent: true, depthTest: false, depthWrite: false }))
    this.fogMesh.renderOrder = 10
    this.fogMesh.frustumCulled = false
    scene.add(this.fogMesh)

    const tile = new THREE.PlaneGeometry(1, 1)
    tile.rotateX(-Math.PI / 2)
    this.pad = flat(tile, 12, 0.4) as never
    const disc = new THREE.RingGeometry(0.93, 1, 56)
    disc.rotateX(-Math.PI / 2)
    this.circle = flat(disc, 12, 0.95) as never
    this.flag = G()
    M(this.flag, cyl(0.03, 0.03, 1.1, 5), S('#4a2e1a'), [0, 0.55, 0]), M(this.flag, box(0.5, 0.3, 0.03), S('#ffffff'), [0.27, 0.92, 0]), M(this.flag, cyl(0.13, 0.16, 0.06, 8), L('#c9ccd0'), [0, 0.03, 0])
    scene.add(this.pad, this.circle, this.flag)
    this.pad.visible = this.circle.visible = this.flag.visible = false
    this.reset()
  }

  /** The simulation was exchanged: start the picture over, but keep the camera. */
  reset() {
    this.poses.clear()
    this.dying = []
    this.falling = []
    this.shots = []
    this.felled = []
    this.seen.clear()
    this.lookAt = -1
    const { sim, slot } = this.rt
    sim!.land.nodes.forEach((o, i) => o.k === 0 && !sim!.s.nodes[i] && this.fell(o.x, o.y))
    // What was there when we last looked can't be told any more: whatever stands on known ground counts.
    const known = this.known()
    for (const b of sim!.s.buildings) if (!known || known[b.y * this.n + b.x]) this.seen.add(b.id)
    if (!this.at.x) this.home(slot)
  }
  home(slot: number) {
    const { s, land } = this.rt.sim!, h = s.buildings.find((b) => b.own === slot && b.k === 'hof')
    this.go(h ? h.x + 2 : land.n / 2, h ? h.y + 2.5 : land.n / 2)
  }
  go(x: number, z: number) {
    this.at.x = Math.max(2, Math.min(this.n - 2, x))
    this.at.z = Math.max(2, Math.min(this.n - 2, z))
  }
  /** Zoom by a factor, keeping the point under the finger where it is. */
  zoom(k: number, px = this.w / 2, py = this.h / 2) {
    const a = this.ground(px, py)
    this.at.px = Math.max(FAR, Math.min(NEAR, this.at.px * k))
    this.place()
    const b = this.ground(px, py)
    this.go(this.at.x + a.x - b.x, this.at.z + a.y - b.y)
    this.place()
  }
  pan(dx: number, dy: number) {
    this.go(this.at.x - dx / this.at.px, this.at.z - dy / this.at.px / Math.sin(PITCH))
  }

  private fell(x: number, y: number) {
    this.felled.push([x, y])
    if (this.felled.length > 160) this.felled.shift()
  }
  /** How far from the middle something can be and still be in the picture. */
  private sight() {
    return [this.w / this.at.px / 2 + 3, this.h / this.at.px / 1.4 + 4]
  }
  private nature() {
    const { o, at } = this, { land, s } = this.rt.sim!, [half, deep] = this.sight()
    land.nodes.forEach((node, i) => {
      const left = s.nodes[i]
      if (left <= 0 || Math.abs(node.x - at.x) > half || Math.abs(node.y - at.z) > deep) return
      o.position.set(node.x + 0.5, 0, node.y + 0.5)
      o.rotation.set(0, (node.x * 5 + node.y * 3) % 6, 0)
      o.scale.setScalar(node.k === 0 ? 0.92 + ((node.x * 31 + node.y * 17) % 10) * 0.035 : 0.7 + 0.35 * Math.min(1, left / node.amount))
      o.updateMatrix()
      this.nodes[groupOf(node)].put(o.matrix)
    })
  }
  private troop(key: string): Troop {
    let t = this.troops.get(key)
    if (!t) {
      const fig = key === 'frau' ? villageWoman() : FIGURES[key as UnitId](), max = key === 'leit' || key === 'frau' ? 150 : UNITS[key as UnitId].cls === 'myth' ? 40 : 200, { scene } = this
      this.troops.set(key, (t = { fig, body: new Pool(scene, fig.body, max), team: new Pool(scene, fig.team, max, true), limbs: fig.limbs.map((l) => new Pool(scene, l.o, max)) }))
    }
    return t
  }
  private houseOf(k: BuildingId, people: PeopleId) {
    const key = `${k}/${people}`
    let h = this.houses.get(key)
    if (!h) {
      const m = buildHouse(k, people), max = k === 'acker' || k === 'haus' ? 80 : k === 'wunder' ? 2 : 24
      this.houses.set(key, (h = { body: new Pool(this.scene, m.body, max), team: new Pool(this.scene, m.team, max, true), tall: m.tall }))
    }
    return h
  }

  // ---------- camera ----------

  /** `foot`: how much of the picture the panel at the bottom covers, in CSS pixels. */
  resize(w: number, h: number, foot: number) {
    this.w = w
    this.h = h
    this.lift = foot / 2
    this.sharp()
  }
  private sharp() {
    this.r.setPixelRatio(this.ratio * LEVELS[this.adapt.level])
    this.r.setSize(this.w, this.h, false)
    this.r.shadowMap.enabled = !this.low && this.adapt.level < 3
    this.cam.aspect = this.w / this.h
    this.place()
  }
  private place() {
    const { cam, at } = this, dist = this.h / (2 * Math.tan((FOV * Math.PI) / 360) * at.px), z = at.z + this.lift / at.px / Math.sin(PITCH), jolt = this.shake > 0 ? (Math.random() - 0.5) * this.shake : 0
    cam.position.set(at.x + jolt, dist * Math.sin(PITCH), z + dist * Math.cos(PITCH) + jolt)
    cam.lookAt(at.x + jolt, 0, z)
    cam.far = dist * 2.5 + 60
    cam.near = Math.max(1, dist * 0.3)
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
  }
  project(x: number, y: number, z: number): [number, number] {
    this.v.set(x, y, z).project(this.cam)
    return [(this.v.x * 0.5 + 0.5) * this.w, (-this.v.y * 0.5 + 0.5) * this.h]
  }
  /** The spot on the ground under a pixel. */
  ground(px: number, py: number): { x: number; y: number } {
    this.v.set((px / this.w) * 2 - 1, 1 - (py / this.h) * 2, 0.5).unproject(this.cam).sub(this.cam.position)
    const k = -this.cam.position.y / this.v.y
    return { x: this.cam.position.x + this.v.x * k, y: this.cam.position.z + this.v.z * k }
  }
  /** Corners of what can be seen, for the little map. */
  corners = () => [[0, 0], [this.w, 0], [this.w, this.h - this.lift * 2], [0, this.h - this.lift * 2]].map(([x, y]) => this.ground(x, y))

  // ---------- what is where ----------

  private known() {
    const { sim, slot, run } = this.rt
    if (slot < 0 || sim!.s.players[slot].out || sim!.s.over) return null
    const mine = run.sides.map((x, i) => (x.team === run.sides[slot].team ? sim!.s.players[i].seen : null)).filter(Boolean) as Uint8Array[]
    return mine.length === 1 ? mine[0] : mine[0].map((v, i) => (mine.some((m) => m[i]) ? 1 : v))
  }
  visible(x: number, y: number) {
    return !this.seeing || !!this.seeing[Math.floor(y) * this.n + Math.floor(x)]
  }
  shows = (b: Building) => !this.seeing || this.seen.has(b.id)
  /** Who is under the finger? People first, they are small. */
  unitAt(px: number, py: number, mine: boolean | null, slot: number): Unit | null {
    let best = Infinity, out: Unit | null = null
    for (const u of this.rt.sim!.s.units) {
      if ((mine !== null && (u.own === slot) !== mine) || !this.visible(u.x, u.y)) continue
      const p = this.poses.get(u.id), tall = UNITS[u.k].cls === 'myth' ? 1.1 : 0.5, [x, y] = this.project(p?.x ?? u.x, tall, p?.y ?? u.y)
      const r = Math.max(19, this.at.px * tall * 1.05), d = Math.hypot(x - px, (y - py) * 0.85)
      if (d < r && d < best) (best = d), (out = u)
    }
    return out
  }
  houseAt(px: number, py: number): Building | null {
    const { sim } = this.rt
    // Roofs hide the ground behind them: try a bit further down as well.
    for (const h of [0, 0.7, 1.4]) {
      const p = this.ground(px, py + h * this.at.px * Math.cos(PITCH)), id = p.x >= 0 && p.y >= 0 && p.x < this.n && p.y < this.n ? sim!.used[Math.floor(p.y) * this.n + Math.floor(p.x)] : 0, b = id ? sim!.building(id) : null
      if (b && this.shows(b) && (h === 0 || BUILDINGS[b.k].size > 1 && b.k !== 'acker')) return b
    }
    return null
  }
  /** Index of the tree, patch or rock, -1 for none. */
  nodeUnder(px: number, py: number): number {
    const { sim } = this.rt, known = this.known(), p = this.ground(px, py), q = this.ground(px, py + this.at.px * 0.45)
    let best = 0.95, out = -1
    sim!.land.nodes.forEach((o, i) => {
      if (sim!.s.nodes[i] <= 0 || (known && !known[o.y * this.n + o.x])) return
      const d = Math.min(Math.hypot(o.x + 0.5 - p.x, o.y + 0.5 - p.y), Math.hypot(o.x + 0.5 - q.x, o.y + 0.5 - q.y) + 0.1)
      if (d < best) (best = d), (out = i)
    })
    return out
  }
  inBox(x0: number, y0: number, x1: number, y1: number, slot: number): Unit[] {
    return this.rt.sim!.s.units.filter((u) => {
      if (u.own !== slot) return false
      const [x, y] = this.project(u.x, 0.4, u.y)
      return x >= x0 && x <= x1 && y >= y0 && y <= y1
    })
  }

  // ---------- things that happen ----------

  /** Shows where a command went. */
  mark(x: number, y: number, foe: boolean) {
    this.marks.push({ x, y, t: 0, foe })
  }
  happen(e: SimEvent) {
    const { bits } = this
    if ('x' in e && e.e !== 'gone' && e.e !== 'fall' && e.e !== 'power' && !this.visible(e.x, e.y)) return
    switch (e.e) {
      case 'blow': case 'shot': {
        const p = this.poses.get(e.by)
        if (p) {
          p.strike = 1
          const [x, y] = e.e === 'shot' ? [e.tx, e.ty] : [e.x, e.y]
          if (Math.hypot(x - p.x, y - p.y) > 0.05) p.dir = Math.atan2(x - p.x, y - p.y)
        }
        if (e.e === 'blow') return void (e.hard ? bits.burst(e.x, 0.7, e.y, 8, ['#ffffff', '#f0b429'], { size: 0.09 }) : bits.burst(e.x, 0.6, e.y, 2, ['#e8e0d0', '#c0392b'], { size: 0.04, speed: 1 }))
        const kind = e.k === 'boeller' ? 'ball' : e.k === 'drud' || e.k === 'basilisk' || e.k === 'pfarrer' ? 'orb' : 'bolt', d = Math.hypot(e.tx - e.x, e.ty - e.y), tall = e.k === 'turm' ? 1.9 : e.k === 'hof' ? 2 : e.k === 'boeller' ? 0.8 : 0.7
        this.shots.push({ from: new THREE.Vector3(e.x, tall, e.y), to: new THREE.Vector3(e.tx, 0.5, e.ty), t: 0, dur: kind === 'ball' ? 0.75 : 0.12 + d * 0.035, arc: kind === 'ball' ? 2.6 : kind === 'orb' ? 0.2 : 0.5, kind })
        if (e.k === 'boeller' || e.k === 'gebirgsschuetz') bits.burst(e.x, 0.8, e.y, e.k === 'boeller' ? 14 : 4, ['#ffffff', '#d8d8d8', '#ffcf5a'], { speed: 1.2, up: 1.4, size: e.k === 'boeller' ? 0.16 : 0.08, g: 0.4, life: 0.9 })
        return
      }
      case 'die': {
        const pose = this.poses.get(e.id)
        if (!pose) return
        this.dying.push({ k: this.lookOf(e.id, e.k), pose: { ...pose }, own: e.own, t: 0 })
        if (UNITS[e.k].cls === 'myth') bits.burst(e.x, 1, e.y, 34, ['#f0b429', '#fff3c4', '#8f6fd0'], { speed: 2.4, up: 3.4, size: 0.1, life: 1.5, g: 3 })
        return
      }
      case 'fall': {
        if (!this.seen.delete(e.id) && this.seeing) return
        const { size } = BUILDINGS[e.k], c = size / 2
        this.falling.push({ key: `${e.k}/${this.rt.run.sides[e.own].people}`, x: e.x + c, y: e.y + c, own: e.own, t: 0 })
        for (let i = 0; i < size * 14; i++) bits.add(e.x + Math.random() * size, 0.3 + Math.random() * size * 0.4, e.y + Math.random() * size, (Math.random() - 0.5) * 2, 1 + Math.random() * 2.5, (Math.random() - 0.5) * 2, 0.08 + Math.random() * 0.16, 1 + Math.random(), ['#b9a98e', '#8c4a2b', '#6b3f1d', '#d8d0bc'][i % 4], 5)
        if (size > 3 && this.visible(e.x, e.y)) this.shake = 0.5
        return
      }
      case 'built':
        return void bits.burst(e.x + BUILDINGS[e.k].size / 2, 1, e.y + BUILDINGS[e.k].size / 2, 16, ['#f0b429', '#ffffff', COLORS[e.own]], { speed: 2.4, up: 3.6 })
      case 'heal':
        return void bits.burst(e.x, 1, e.y, 3, ['#fff3c4', '#ffe27a'], { speed: 0.3, up: 1.1, g: -0.5, size: 0.05, life: 0.9 })
      case 'shrine':
        return void bits.burst(e.x + 0.5, 1.8, e.y + 0.5, 26, [COLORS[e.own], '#ffffff', '#f0b429'], { speed: 2, up: 3.6, life: 1.2 })
      case 'gone': {
        if (e.k === 0) this.fell(e.x, e.y)
        if (e.k === 0 && this.visible(e.x, e.y)) bits.burst(e.x + 0.5, 0.7, e.y + 0.5, 8, ['#1f5c40', '#4d8a35', '#6b3f1d'], { size: 0.09 })
        return
      }
      case 'power':
        if (POWERS[e.k].radius) this.spells.push({ k: e.k, own: e.own, x: e.x, y: e.y, left: Math.max(2.2, POWERS[e.k].for) })
        if (e.k === 'lawine') this.shake = 0.6
        return
      case 'raised': {
        const u = this.rt.sim!.unit(e.id)
        if (u && this.visible(u.x, u.y)) bits.burst(u.x, 0.2, u.y, 4, ['#e8dcc0'], { size: 0.05, speed: 0.8, up: 0.8 })
      }
    }
  }
  /** Weather and worse, as long as a power lasts. */
  private cast(dt: number) {
    const { bits } = this
    this.spells = this.spells.filter((p) => (p.left -= dt) > 0)
    for (const p of this.spells) {
      const r = POWERS[p.k].radius, total = Math.max(2.2, POWERS[p.k].for)
      if (!this.visible(p.x, p.y) && p.own !== this.rt.slot) continue
      const some = (rate: number, f: (x: number, z: number) => void) => {
        for (let n = rate * dt * (this.low ? 0.4 : 1) + Math.random(); n > 1; n--) {
          const a = Math.random() * 6.3, q = Math.sqrt(Math.random()) * r
          f(p.x + Math.cos(a) * q, p.y + Math.sin(a) * q)
        }
      }
      switch (p.k) {
        case 'schnuerlregen': some(190, (x, z) => bits.add(x, 5, z, 0.4, -13, 0, 0.035, 0.42, '#9fd0f0', 0)); break
        case 'lawine': if (p.left > total - 1.3) some(380, (x, z) => bits.add(x, 3 + Math.random() * 3, z - 3, 0, -4, 5, 0.12 + Math.random() * 0.3, 1.1, Math.random() < 0.8 ? '#f7fbff' : '#c9d6e0', 9)); break
        case 'kernoel': some(26, (x, z) => bits.add(x, 0.04, z, 0, 0, 0, 0.12 + Math.random() * 0.22, 1.6, '#1f3d1a', 0)); break
        case 'freibier': some(34, (x, z) => bits.add(x, 0.3, z, 0, 1.6, 0, 0.08, 1.1, Math.random() < 0.5 ? '#f5b52e' : '#fffaf0', -0.3)); break
        case 'walzer': some(24, (x, z) => bits.add(x, 1, z, Math.sin(this.t * 3 + x), 0.8, Math.cos(this.t * 3 + z), 0.08, 1.3, ['#ffffff', '#f0b429', '#e87aa4'][Math.floor(Math.random() * 3)], -0.2)); break
        case 'wolfauslassen': some(p.left > total - 2 ? 60 : 8, (x, z) => bits.add(p.x, 1.2, p.y, (x - p.x) * 1.6, 1, (z - p.y) * 1.6, 0.09, 0.8, '#f0b429', 1)); break
        case 'kirchweih': if (p.left > total - 1.5) some(60, (x, z) => bits.add(x, 1, z, 0, 3, 0, 0.09, 1.2, ['#e0402f', '#f5c02a', '#ffffff'][Math.floor(Math.random() * 3)], 4))
      }
      const k = Math.min(1, p.left)
      this.o.position.set(p.x, 0.06, p.y)
      this.o.rotation.set(0, this.t * 0.4, 0)
      this.o.scale.setScalar(r * 0.93)
      this.o.updateMatrix()
      if (k > 0.3) this.waves.put(this.o.matrix, TINT[p.own])
    }
  }

  // ---------- frame ----------

  private lookOf = (id: number, k: UnitId) => (k === 'leit' && id % 2 ? 'frau' : k)

  frame(dt: number) {
    const { rt } = this, sim = rt.sim!, { s } = sim
    this.t += dt
    this.shake = Math.max(0, this.shake - dt * 1.4)
    if (this.adapt.frame(dt)) {
      this.sharp()
      try {
        localStorage.setItem(LEVEL_KEY, String(this.adapt.level))
      } catch {
        /* finds out again next time */
      }
    }
    this.place()
    if (s.t !== this.lookAt && (this.lookAt < 0 || s.t < this.lookAt || s.t - this.lookAt >= 3)) this.look()
    this.mist(dt)
    const pools = this.all()
    for (const p of pools) p.start()
    this.nature()
    this.people(dt)
    this.village()
    this.extras(dt)
    this.cast(dt)
    // Pools may have been added on the way.
    for (const p of this.all()) p.done()
    this.bits.step(dt)
    const { sun, at } = this, span = Math.min(46, (this.h / at.px) * 0.75 + 4), sx = Math.round(at.x), sz = Math.round(at.z)
    if (sun.castShadow) {
      const c = sun.shadow.camera
      if (Math.abs(c.right - span) > 1) {
        Object.assign(c, { left: -span, right: span, top: span, bottom: -span, near: 1, far: 140 })
        c.updateProjectionMatrix()
      }
    }
    sun.position.set(sx - 22, 48, sz + 14)
    sun.target.position.set(sx, 0, sz)
    this.r.render(this.scene, this.cam)
  }
  private *all() {
    for (const t of this.troops.values()) {
      yield t.body
      yield t.team
      yield* t.limbs
    }
    for (const h of this.houses.values()) {
      yield h.body
      yield h.team
    }
    yield* this.sites.values()
    yield* this.loads
    yield* this.nodes
    yield* [this.bars, this.rings, this.plots, this.waves, this.bolts, this.balls, this.stumps]
  }

  /** What my side can see now, and which houses it has come to know. */
  private look() {
    const { sim, slot, run } = this.rt, { s } = sim!
    this.lookAt = s.t
    if (slot < 0 || s.players[slot].out || s.over) this.seeing = null
    else {
      const team = run.sides[slot].team
      this.seeing ??= new Uint8Array(this.n ** 2)
      this.seeing.fill(0)
      sim!.watch((own) => run.sides[own].team === team, this.seeing)
      for (const b of s.buildings) {
        if (this.seen.has(b.id)) continue
        const { size } = BUILDINGS[b.k]
        for (let i = 0; i < size * size; i++) if (this.visible(b.x + (i % size), b.y + Math.floor(i / size))) {
          this.seen.add(b.id)
          break
        }
      }
    }
    this.fogGoal = this.known()
  }
  private fogGoal: Uint8Array | null = null
  private mist(dt: number) {
    const { fogNow, fogGoal: known, seeing } = this, d = this.fog.image.data as Uint8Array, k = Math.min(1, dt * 5)
    for (let i = 0; i < this.n ** 2; i++) {
      const a = known ? known[i] : 1, b = seeing ? seeing[i] : 1
      fogNow[i * 2] += (a - fogNow[i * 2]) * k
      fogNow[i * 2 + 1] += (b - fogNow[i * 2 + 1]) * k
      d[i * 4] = fogNow[i * 2] * 255
      d[i * 4 + 1] = fogNow[i * 2 + 1] * 255
      d[i * 4 + 3] = 255
    }
    this.fog.needsUpdate = true
    this.fogMesh.material.uniforms.t.value = this.t
  }

  private people(dt: number) {
    const { rt, o } = this, sim = rt.sim!, still = rt.still || rt.waiting, turn = Math.min(1, dt * 11)
    const [half, deep] = this.sight()
    for (const id of this.poses.keys()) if (!sim.unit(id)) this.poses.delete(id)
    for (const u of sim.s.units) {
      const a = rt.before.get(u.id) ?? u, x = a.x + (u.x - a.x) * rt.alpha, y = a.y + (u.y - a.y) * rt.alpha, v = Math.hypot(u.x - a.x, u.y - a.y) * 10
      let p = this.poses.get(u.id)
      if (!p) this.poses.set(u.id, (p = { x, y, dir: (u.id * 1.7) % 6, phase: u.id, v: 0, strike: 0 }))
      p.v += (v - p.v) * Math.min(1, dt * 12)
      p.x = x
      p.y = y
      if (u.fx.stun) p.dir += dt * 5 // waltz
      else {
        const goal = v > 0.25 ? Math.atan2(u.x - a.x, u.y - a.y) : this.facing(u, p)
        if (goal !== null) p.dir += Math.atan2(Math.sin(goal - p.dir), Math.cos(goal - p.dir)) * turn
      }
      if (!still) p.phase += dt * (UNITS[u.k].cls === 'horse' ? 2.6 : UNITS[u.k].cls === 'myth' ? 2.4 : 5) * Math.min(p.v, 4)
      p.strike = Math.max(0, p.strike - dt * 3.2)
      if (Math.abs(x - this.at.x) > half || Math.abs(y - this.at.z) > deep || !this.visible(u.x, u.y)) continue
      const busy = !still && v < 0.25 && ((u.o === 'work' && !u.home && u.cr !== 3) || u.o === 'build')
      const t = this.troop(this.lookOf(u.id, u.k)), walk = Math.min(1, p.v / 1.2)
      this.pose(t, p, u.own, walk, busy, u.fx.oil ? Math.sin(this.t * 7 + u.id) * 0.4 : 0)
      if (u.cn > 1 && u.cr < 3 && u.k === 'leit' && (u.home || u.cn > 6)) this.loads[u.cr].put(this.m)
      if (u.fx.venom && Math.random() < dt * 5) this.bits.burst(x, 0.8, y, 1, ['#9fd64a'], { up: 1, speed: 0.4, g: 0 })
      if (u.fx.weak && Math.random() < dt * 4) this.bits.burst(x, 1, y, 1, ['#8f8aa8'], { up: 0.5, speed: 0.4, g: -0.3 })
      const max = sim.maxHp(u.own, u.k), on = this.selected.has(u.id)
      if (on) {
        o.position.set(x, 0.05, y)
        o.rotation.set(0, 0, 0)
        o.scale.setScalar(t.fig.wide * 1.35)
        o.updateMatrix()
        this.rings.put(o.matrix, u.own === rt.slot ? PICK : FOE)
      }
      if (on || (u.hp < max - 1 && u.k !== 'dackl')) this.bar(x, t.fig.tall, y, Math.max(0.5, t.fig.wide * 1.7), u.hp / max)
    }
    // Those who fell sink into the grass.
    this.dying = this.dying.filter((d) => {
      d.t += dt
      const t = this.troop(d.k), k = Math.min(1, d.t * 3)
      o.position.set(d.pose.x, t.fig.floats ? d.t * 0.8 : -Math.max(0, d.t - 1) * 0.6, d.pose.y)
      o.rotation.set(t.fig.floats ? 0 : -k * 1.45, d.pose.dir, 0, 'YXZ')
      o.scale.setScalar(t.fig.floats ? Math.max(0.01, 1 - d.t / 1.8) : 1)
      o.updateMatrix()
      this.m.copy(o.matrix)
      t.body.put(this.m)
      t.team.put(this.m, TINT[d.own])
      t.fig.limbs.forEach((l, i) => t.limbs[i].put(this.l.makeTranslation(...l.at).premultiply(this.m)))
      return d.t < 1.8
    })
  }
  /** Which way somebody looks who isn't walking. */
  private facing(u: Unit, p: Pose): number | null {
    const sim = this.rt.sim!, t = u.o === 'idle' || u.o === 'go' ? u.f : u.t
    if (!t || (u.o === 'work' && u.home)) return null
    const to = t < 0 ? sim.land.nodes[-t - 1] : (sim.unit(t) ?? sim.building(t))
    if (!to) return null
    const s = t < 0 ? 0.5 : 'made' in to ? BUILDINGS[to.k as BuildingId].size / 2 : 0, x = to.x + s - p.x, y = to.y + s - p.y
    return Math.hypot(x, y) < 0.6 ? (t > 0 && 'made' in to ? Math.sin(this.t * 0.5 + u.id) * 3 : null) : Math.atan2(x, y)
  }
  private pose(t: Troop, p: Pose, own: number, walk: number, busy: boolean, tilt: number) {
    const { o, m, l } = this, hop = t.fig.floats ? 0.25 + Math.sin(this.t * 2.5 + p.phase) * 0.1 : Math.abs(Math.sin(p.phase)) * 0.05 * walk
    o.position.set(p.x, hop, p.y)
    o.rotation.set(busy ? 0.18 : 0, p.dir, tilt + (t.fig.floats ? 0 : Math.sin(p.phase) * 0.05 * walk), 'YXZ')
    o.scale.setScalar(1)
    o.updateMatrix()
    m.copy(o.matrix)
    t.body.put(m)
    t.team.put(m, TINT[own])
    const swing = Math.sin(p.phase) * 0.62 * walk
    t.fig.limbs.forEach((limb, i) => {
      let a = limb.beat === 9 ? p.phase * 1.3 : swing * limb.beat
      if (limb.arm) a = p.strike > 0 ? -2.1 * Math.sin(Math.min(1, p.strike * 1.25) * Math.PI) : busy ? -1.1 - Math.sin(this.t * 6.5 + p.phase) * 0.9 : a * 0.5
      o.position.set(...limb.at)
      o.rotation.set(a, 0, 0)
      o.updateMatrix()
      t.limbs[i].put(l.multiplyMatrices(m, o.matrix))
    })
  }
  private bar(x: number, y: number, z: number, w: number, share: number) {
    const { o } = this
    share = Math.max(0, Math.min(1, share))
    o.rotation.set(PITCH - Math.PI / 2 + 0.65, 0, 0)
    o.position.set(x, y, z)
    o.scale.set(w + 0.08, 0.15, 1)
    o.updateMatrix()
    this.bars.put(o.matrix, DARK)
    o.position.x = x - (w * (1 - share)) / 2
    o.scale.set(Math.max(0.01, w * share), 0.085, 1)
    o.updateMatrix()
    this.bars.put(o.matrix, share > 0.6 ? GOOD : share > 0.3 ? HURT : BAD)
  }

  private village() {
    const { rt, o, m } = this, sim = rt.sim!, [half, deep] = this.sight()
    for (const b of sim.s.buildings) {
      if (!this.shows(b) || Math.abs(b.x + 2 - this.at.x) > half + 2 || Math.abs(b.y + 2 - this.at.z) > deep + 2) continue
      const { size, work } = BUILDINGS[b.k], x = b.x + size / 2, y = b.y + size / 2, made = isMade(b), share = b.made / (work * 10), h = this.houseOf(b.k, rt.run.sides[b.own].people)
      o.position.set(x, 0, y)
      o.rotation.set(0, 0, 0)
      o.scale.set(1, made ? 1 : 0.06 + share * 0.94, 1)
      o.updateMatrix()
      h.body.put(o.matrix)
      h.team.put(o.matrix, TINT[b.own])
      if (!made) {
        let p = this.sites.get(b.k)
        if (!p) this.sites.set(b.k, (p = new Pool(this.scene, scaffold(b.k), 24)))
        o.scale.setScalar(1)
        o.updateMatrix()
        p.put(o.matrix)
      }
      const on = this.selected.has(b.id), max = sim.hpOf(b), seen = this.visible(x, y)
      if (on) {
        o.position.y = 0.06
        o.scale.setScalar(size * 0.52)
        o.updateMatrix()
        this.plots.put(o.matrix, b.own === rt.slot ? PICK : FOE)
      }
      if (on || (seen && (b.hp < max - 1 || !made))) this.bar(x, Math.min(h.tall + 0.35, 5.2), y, Math.max(0.9, size * 0.5), made ? b.hp / max : share)
      if (seen && made && b.hp < max * 0.55 && Math.random() < 0.12) this.bits.add(x + (Math.random() - 0.5) * size * 0.6, h.tall * 0.55, y, 0.15, 0.9, 0, 0.14 + Math.random() * 0.12, 1.5, b.hp < max * 0.3 && Math.random() < 0.5 ? '#ff8a2a' : '#5a5550', -0.4)
    }
    this.falling = this.falling.filter((f) => {
      f.t += 1 / 60
      const h = this.houses.get(f.key)
      if (!h) return false
      o.position.set(f.x, -f.t * 0.6, f.y)
      o.rotation.set(0, 0, f.t * 0.12)
      o.scale.set(1, Math.max(0.02, 1 - f.t * 1.2), 1)
      o.updateMatrix()
      m.copy(o.matrix)
      h.body.put(m)
      h.team.put(m, TINT[f.own])
      return f.t < 0.85
    })
  }

  private extras(dt: number) {
    const { rt, o } = this, sim = rt.sim!
    for (const [x, y] of this.felled) {
      if (sim.used[y * this.n + x]) continue
      o.position.set(x + 0.5, 0, y + 0.5)
      o.rotation.set(0, x + y, 0)
      o.scale.setScalar(1)
      o.updateMatrix()
      this.stumps.put(o.matrix)
    }
    sim.s.shrines.forEach((h, i) => {
      const m = this.shrineTeam[i].material as THREE.MeshLambertMaterial
      m.color.set(h.own >= 0 && this.visible(sim.land.shrines[i].x, sim.land.shrines[i].y) ? COLORS[h.own] : h.own < 0 ? '#d8d2c4' : `#${m.color.getHexString()}`)
      if (h.for > 0 && h.by >= 0 && this.visible(sim.land.shrines[i].x, sim.land.shrines[i].y)) this.bar(sim.land.shrines[i].x + 0.5, 2.6, sim.land.shrines[i].y + 0.5, 1.2, h.for / 50)
    })
    this.shots = this.shots.filter((s) => {
      s.t += dt
      const k = Math.min(1, s.t / s.dur), y = (q: number) => s.from.y + (s.to.y - s.from.y) * q + Math.sin(q * Math.PI) * s.arc
      o.position.set(s.from.x + (s.to.x - s.from.x) * k, y(k), s.from.z + (s.to.z - s.from.z) * k)
      if (s.kind === 'orb') this.bits.add(o.position.x, o.position.y, o.position.z, 0, 0.2, 0, 0.08, 0.3, '#ffe27a', 0)
      else {
        const e = Math.min(1, k + 0.05)
        o.rotation.set(0, 0, 0)
        o.scale.setScalar(1)
        o.lookAt(s.from.x + (s.to.x - s.from.x) * (e + 0.01), y(e), s.from.z + (s.to.z - s.from.z) * (e + 0.01))
        o.updateMatrix()
        ;(s.kind === 'ball' ? this.balls : this.bolts).put(o.matrix)
      }
      if (k >= 1 && s.kind === 'ball') this.bits.burst(s.to.x, 0.3, s.to.z, 14, ['#6b4a2e', '#b9a98e', '#ffcf5a'], { speed: 2.2, up: 2.6, size: 0.1 })
      return k < 1
    })
    this.marks = this.marks.filter((k) => {
      k.t += dt
      o.position.set(k.x, 0.07, k.y)
      o.rotation.set(0, 0, 0)
      o.scale.setScalar(Math.max(0.05, 0.6 - k.t * 1.1))
      o.updateMatrix()
      this.rings.put(o.matrix, k.foe ? FOE : GOOD)
      return k.t < 0.5
    })

    const { ghost, aim, rally, pad, circle, flag } = this
    for (const [k, g] of this.ghosts) g.visible = ghost?.k === k
    pad.visible = !!ghost
    if (ghost) {
      const { size, range } = BUILDINGS[ghost.k]
      let g = this.ghosts.get(ghost.k)
      if (!g) {
        const people = rt.run.sides[Math.max(0, rt.slot)].people, h = buildHouse(ghost.k, people)
        g = new THREE.Group()
        g.add(h.body, h.team)
        ;(h.team.children as THREE.Mesh[]).forEach((c) => (c.material = new THREE.MeshLambertMaterial({ color: COLORS[Math.max(0, rt.slot)] })))
        this.ghosts.set(ghost.k, g)
        this.scene.add(g)
      }
      g.position.set(ghost.x + size / 2, 0.02, ghost.y + size / 2)
      pad.position.set(ghost.x + size / 2, 0.05, ghost.y + size / 2)
      pad.scale.setScalar(size)
      pad.material.color.set(ghost.ok ? '#4fd64a' : '#ff3b22')
      if (range) {
        o.position.set(ghost.x + size / 2, 0.06, ghost.y + size / 2)
        o.rotation.set(0, 0, 0)
        o.scale.setScalar(range + size / 2)
        o.updateMatrix()
        this.rings.put(o.matrix, FOLK)
      }
    }
    circle.visible = !!aim
    if (aim) {
      circle.position.set(aim.x, 0.08, aim.y)
      circle.scale.setScalar(aim.r)
      circle.material.color.set('#ffe27a')
    }
    flag.visible = !!rally
    if (rally) flag.position.set(rally.x, 0, rally.y)
  }

  /** Compile the shaders before the first picture, so it doesn't stutter. */
  async warm() {
    for (const k of ['leit', 'frau', 'dackl', 'wehr', 'schuetz']) this.troop(k)
    this.frame(0.016)
    await Promise.race([this.r.compileAsync(this.scene, this.cam), new Promise((r) => setTimeout(r, 4000))]).catch(() => {})
  }
  dispose() {
    disposeTree(this.scene, false)
    this.fog.dispose()
    this.r.dispose()
    this.r.forceContextLoss()
  }
}
