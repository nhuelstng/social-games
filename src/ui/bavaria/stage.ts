// What a big real-time game on a map needs to be drawn, whatever the game: light, a camera
// that looks north and down at a fixed angle, crowds made of a few parts each, rings, health
// bars, arrows and splinters. Age of Bavaria and Bavaria Fortress build on it.
import * as THREE from 'three'
import { Adapt, LEVELS } from '../kart/adapt'
import { bake, box, cyl, disposeTree, G, M, S, sph } from '../kart/kit'
import { Bits, Pool } from './pools'
import type { Figure } from './units'

/** The sides, by number. Clear against meadows and against each other, also for the colour-blind. */
export const COLORS = ['#2f86e8', '#e0402f', '#f5c02a', '#a14fd6']
export const TINT = COLORS.map((c) => new THREE.Color(c))
export const FOV = 26, PITCH = 0.92
/** Pixels per metre at the point looked at. */
const NEAR = 74, FAR = 15
export const GOOD = new THREE.Color('#6fd64a'), HURT = new THREE.Color('#f2b632'), BAD = new THREE.Color('#e8402c'), DARK = new THREE.Color('#1d1a16'), PICK = new THREE.Color('#ffffff'), FOE = new THREE.Color('#ff4b33')

export interface Troop {
  fig: Figure
  body: Pool
  team: Pool
  limbs: Pool[]
}
/** What only the picture knows about somebody. */
export interface Pose {
  x: number
  y: number
  /** Standing on something this high. */
  h?: number
  dir: number
  phase: number
  v: number
  strike: number
}
export interface Shot {
  from: THREE.Vector3
  to: THREE.Vector3
  t: number
  dur: number
  arc: number
  kind: 'bolt' | 'ball' | 'orb'
}
export interface StageOptions {
  /** Tiles along each side of the map. */
  n: number
  low: boolean
  /** Remembers how sharp this device can draw. */
  levelKey: string
}

export abstract class Stage {
  /** The point the camera looks at, and how close. */
  readonly at = { x: 0, z: 0, px: 34 }
  selected = new Set<number>()
  readonly n: number
  protected low: boolean
  protected r: THREE.WebGLRenderer
  protected scene = new THREE.Scene()
  protected cam = new THREE.PerspectiveCamera(FOV, 1, 1, 400)
  protected sun = new THREE.DirectionalLight('#fff0d0', 2.4)
  protected poses = new Map<number, Pose>()
  protected dying: { k: string; pose: Pose; own: number; t: number }[] = []
  protected shots: Shot[] = []
  protected bits: Bits
  protected rings: Pool
  protected shake = 0
  protected t = 0
  protected w = 1
  protected h = 1
  protected m = new THREE.Matrix4()
  protected l = new THREE.Matrix4()
  protected o = new THREE.Object3D()
  protected v = new THREE.Vector3()
  private bars: Pool
  private bolts: Pool
  private balls: Pool
  private troops = new Map<string, Troop>()
  private marks: { x: number; y: number; t: number; foe: boolean }[] = []
  private lift = 0
  private adapt: Adapt
  private ratio: number

  constructor(canvas: HTMLCanvasElement, private opt: StageOptions) {
    const { low } = opt, { scene, sun } = this
    this.n = opt.n
    this.low = low
    this.r = new THREE.WebGLRenderer({ canvas, antialias: !low, powerPreference: 'high-performance' })
    this.r.debug.checkShaderErrors = import.meta.env.DEV
    this.r.toneMapping = THREE.NeutralToneMapping
    this.r.shadowMap.enabled = !low
    this.r.shadowMap.type = THREE.PCFShadowMap
    this.ratio = Math.min(devicePixelRatio, low ? 1.25 : 2)
    let level = 0
    try {
      level = Number(localStorage.getItem(opt.levelKey)) || 0
    } catch {
      /* private window */
    }
    this.adapt = new Adapt(low ? 1 : level)
    scene.background = new THREE.Color('#a9bcc6')
    sun.castShadow = !low
    sun.shadow.mapSize.set(2048, 2048)
    sun.shadow.bias = -0.0006
    sun.shadow.normalBias = 0.05
    scene.add(new THREE.HemisphereLight('#eef6ff', '#8f9a5e', 1.7), sun, sun.target)
    this.bars = new Pool(scene, this.flat(new THREE.PlaneGeometry(1, 1), 20), 900, true, false)
    const ring = new THREE.RingGeometry(0.86, 1.08, 28)
    ring.rotateX(-Math.PI / 2)
    this.rings = new Pool(scene, this.flat(ring, 2, 0.9, true), 420, true, false)
    const bolt = G()
    M(bolt, cyl(0.018, 0.018, 0.55, 4), S('#4a2e1a'), [0, 0, 0], [Math.PI / 2, 0, 0]), M(bolt, box(0.09, 0.09, 0.1), S('#fbf7ea'), [0, 0, -0.24])
    this.bolts = new Pool(scene, bake(bolt), 160, false, false)
    const ball = G()
    M(ball, sph(0.13, 8, 6), S('#2b2a30'))
    this.balls = new Pool(scene, bake(ball), 60, false, false)
    this.bits = new Bits(scene, low ? 220 : 520)
  }
  /** How somebody looks, and how many of them there can be. */
  protected abstract figure(key: string): { fig: Figure; max: number }

  protected flat(g: THREE.BufferGeometry, order: number, opacity = 1, depthTest = false) {
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity, depthTest, depthWrite: false, toneMapped: false }))
    m.renderOrder = order
    return m
  }
  protected troop(key: string): Troop {
    let t = this.troops.get(key)
    if (!t) {
      const { fig, max } = this.figure(key), { scene } = this
      this.troops.set(key, (t = { fig, body: new Pool(scene, fig.body, max), team: new Pool(scene, fig.team, max, true), limbs: fig.limbs.map((l) => new Pool(scene, l.o, max)) }))
    }
    return t
  }
  /** Every pool of the stage itself; the game adds its own. */
  protected *crowd() {
    for (const t of this.troops.values()) {
      yield t.body
      yield t.team
      yield* t.limbs
    }
    yield* [this.bars, this.rings, this.bolts, this.balls]
  }

  // ---------- camera ----------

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

  /** How far from the middle something can be and still be in the picture. */
  protected sight() {
    return [this.w / this.at.px / 2 + 3, this.h / this.at.px / 1.4 + 4]
  }
  /** `foot`: how much of the picture the panel at the bottom covers, in CSS pixels. */
  resize(w: number, h: number, foot: number) {
    this.w = w
    this.h = h
    this.lift = foot / 2
    this.sharp()
  }
  protected sharp() {
    this.r.setPixelRatio(this.ratio * LEVELS[this.adapt.level])
    this.r.setSize(this.w, this.h, false)
    this.r.shadowMap.enabled = !this.low && this.adapt.level < 3
    this.cam.aspect = this.w / this.h
    this.place()
  }
  protected place() {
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
  /** The spot on the ground, or on a floor above it, under a pixel. */
  ground(px: number, py: number, high = 0): { x: number; y: number } {
    this.v.set((px / this.w) * 2 - 1, 1 - (py / this.h) * 2, 0.5).unproject(this.cam).sub(this.cam.position)
    const k = (high - this.cam.position.y) / this.v.y
    return { x: this.cam.position.x + this.v.x * k, y: this.cam.position.z + this.v.z * k }
  }
  /** Corners of what can be seen, for the little map. */
  corners = () => [[0, 0], [this.w, 0], [this.w, this.h - this.lift * 2], [0, this.h - this.lift * 2]].map(([x, y]) => this.ground(x, y))

  /** Every frame, before anything is drawn. */
  protected tune(dt: number) {
    if (this.adapt.frame(dt)) {
      this.sharp()
      try {
        localStorage.setItem(this.opt.levelKey, String(this.adapt.level))
      } catch {
        /* finds out again next time */
      }
    }
    this.place()
  }
  /** The sun follows the camera, in steps so that shadows don't crawl. */
  protected light() {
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
  }

  // ---------- people ----------

  protected pose(t: Troop, p: Pose, own: number, walk: number, busy: boolean, tilt: number) {
    const { o, m, l } = this, hop = t.fig.floats ? 0.25 + Math.sin(this.t * 2.5 + p.phase) * 0.1 : Math.abs(Math.sin(p.phase)) * 0.05 * walk
    o.position.set(p.x, hop + (p.h ?? 0), p.y)
    o.rotation.set(busy ? 0.18 : 0, p.dir, tilt + (t.fig.floats ? 0 : Math.sin(p.phase) * 0.05 * walk), 'YXZ')
    o.scale.setScalar(1)
    o.updateMatrix()
    m.copy(o.matrix)
    t.body.put(m)
    t.team.put(m, TINT[own])
    const swing = Math.sin(p.phase) * 0.62 * walk
    t.fig.limbs.forEach((limb, i) => {
      let a = limb.beat === 9 ? p.phase * 1.3 : swing * limb.beat
      if (limb.arm) a = p.strike > 0 ? (limb.over ? 1.7 : -2.1) * Math.sin(Math.min(1, p.strike * 1.25) * Math.PI) : busy ? -1.1 - Math.sin(this.t * 6.5 + p.phase) * 0.9 : a * 0.5
      o.position.set(...limb.at)
      o.rotation.set(a, 0, 0)
      o.updateMatrix()
      t.limbs[i].put(l.multiplyMatrices(m, o.matrix))
    })
  }
  protected bar(x: number, y: number, z: number, w: number, share: number) {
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

  /** Those who fell sink into the grass. */
  protected sink(dt: number) {
    const { o } = this
    this.dying = this.dying.filter((d) => {
      d.t += dt
      const t = this.troop(d.k), k = Math.min(1, d.t * 3)
      o.position.set(d.pose.x, (d.pose.h ?? 0) + (t.fig.floats ? d.t * 0.8 : -Math.max(0, d.t - 1) * 0.6), d.pose.y)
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

  /** Shows where a command went. */
  mark(x: number, y: number, foe: boolean) {
    this.marks.push({ x, y, t: 0, foe })
  }
  /** Arrows and stones on their way, and the marks of commands. */
  protected fly(dt: number) {
    const { o } = this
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
  }
  dispose() {
    disposeTree(this.scene, false)
    this.r.dispose()
    this.r.forceContextLoss()
  }
}
