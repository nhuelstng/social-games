// Draws a running shift. Reads the ShiftRuntime, never writes to it.
import * as THREE from 'three'
import type { ShiftRuntime, Shown } from '../../game/wiesn/shift'
import type { Load, WzEvent } from '../../game/wiesn/types'
import { Adapt, LEVELS } from '../kart/adapt'
import { box, cone, disposeTree, G, GLOW, M, S, sph } from '../kart/kit'
import { buildHall, type Hall, TABLE_TOP, TOP } from './hall'
import { drunk, DRUNKS, GOODS_MODELS, guest, GUESTS, lookOf, type Person, ROASTS, type Thing, waiter } from './people'

const FOV = 28
const PITCH = 0.94
/** At least this many pixels per metre; a phone shows a part of the hall and follows. */
const MIN_PX = 31
const CLOSE_PX = 41
const LEVEL_KEY = 'sg:wz:level'

/** Any number of copies of one baked model, set anew every frame. */
class Pool {
  private ims: THREE.InstancedMesh[]
  private n = 0
  constructor(scene: THREE.Object3D, model: THREE.Object3D, private max: number) {
    this.ims = model.children.map((c) => {
      const m = c as THREE.Mesh, im = new THREE.InstancedMesh(m.geometry, m.material, max)
      im.frustumCulled = false
      im.castShadow = true
      im.receiveShadow = true
      scene.add(im)
      return im
    })
  }
  start() {
    this.n = 0
  }
  put(m: THREE.Matrix4) {
    if (this.n >= this.max) return
    for (const im of this.ims) im.setMatrixAt(this.n, m)
    this.n++
  }
  done() {
    for (const im of this.ims) (im.count = this.n), (im.instanceMatrix.needsUpdate = true)
  }
}

class Bits {
  private im: THREE.InstancedMesh
  private a: { x: number; y: number; z: number; vx: number; vy: number; vz: number; s: number; life: number; max: number; g: number }[]
  private i = 0
  private o = new THREE.Object3D()
  constructor(scene: THREE.Object3D, private n: number) {
    this.im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ flatShading: true }), n)
    this.im.frustumCulled = false
    this.a = Array.from({ length: n }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 0, life: 0, max: 1, g: 0 }))
    for (let i = 0; i < n; i++) this.im.setColorAt(i, new THREE.Color('#fff'))
    scene.add(this.im)
  }
  burst(x: number, y: number, z: number, count: number, colors: string[], { speed = 2.5, up = 2.5, size = 0.07, life = 0.7, g = 9 } = {}) {
    for (let k = 0; k < count; k++) {
      const a = Math.random() * 6.3, v = speed * (0.4 + Math.random() * 0.6)
      this.a[this.i] = { x, y, z, vx: Math.sin(a) * v, vy: up * (0.5 + Math.random() * 0.7), vz: Math.cos(a) * v, s: size * (0.6 + Math.random() * 0.8), life, max: life, g }
      this.im.setColorAt(this.i, new THREE.Color(colors[k % colors.length]))
      this.i = (this.i + 1) % this.n
    }
    this.im.instanceColor!.needsUpdate = true
  }
  step(dt: number) {
    this.a.forEach((p, i) => {
      if (p.life > 0) {
        p.life -= dt
        p.vy -= p.g * dt
        p.x += p.vx * dt
        p.y = Math.max(0.03, p.y + p.vy * dt)
        p.z += p.vz * dt
      }
      this.o.position.set(p.x, p.y, p.z)
      this.o.scale.setScalar(p.life > 0 ? p.s * Math.min(1, (p.life / p.max) * 2) : 0)
      this.o.updateMatrix()
      this.im.setMatrixAt(i, this.o.matrix)
    })
    this.im.instanceMatrix.needsUpdate = true
  }
}

interface Walker extends Person {
  phase: number
}
const THINGS = Object.keys(GOODS_MODELS) as Thing[]

export class ShiftScene {
  private r: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private cam = new THREE.PerspectiveCamera(FOV, 1, 1, 120)
  private hall: Hall
  private things = {} as Record<Thing, Pool>
  private roasts = {} as Record<keyof typeof ROASTS, Pool>
  private guests: Pool[] = []
  private waiters = new Map<number, Walker & { ring: THREE.Mesh }>()
  private drunks = new Map<number, Walker>()
  private flying: { o: THREE.Object3D; vx: number; vz: number; vy: number; life: number }[] = []
  private puddles = new Map<number, THREE.Mesh>()
  private bits: Bits
  private arrow: THREE.Object3D
  private at = new THREE.Vector3()
  private t = 0
  private w = 1
  private h = 1
  private top = 0
  private follow = { x: 0, z: 0, set: false }
  private adapt: Adapt
  private ratio: number
  private m = new THREE.Matrix4()
  private o = new THREE.Object3D()

  constructor(
    canvas: HTMLCanvasElement,
    private rt: ShiftRuntime,
    low: boolean,
  ) {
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
    const { scene } = this, { tent } = rt
    scene.background = new THREE.Color('#33482b')
    const sun = new THREE.DirectionalLight('#ffe6bd', 2.3)
    sun.position.set(tent.w / 2 - 7, 20, tent.h / 2 + 9)
    sun.target.position.set(tent.w / 2, 0, tent.h / 2)
    sun.castShadow = !low
    sun.shadow.mapSize.set(1536, 1536)
    Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 13, bottom: -13, near: 1, far: 50 })
    sun.shadow.bias = -0.0008
    sun.shadow.normalBias = 0.03
    scene.add(new THREE.HemisphereLight('#fff4de', '#b98a5e', 1.75), sun, sun.target)
    this.hall = buildHall(tent)
    scene.add(this.hall.root)
    for (const k of THINGS) this.things[k] = new Pool(scene, GOODS_MODELS[k](), k === 'keg' ? 12 : 170)
    for (const k of Object.keys(ROASTS) as (keyof typeof ROASTS)[]) this.roasts[k] = new Pool(scene, ROASTS[k](), 24)
    for (let k = 0; k < GUESTS; k++) this.guests.push(new Pool(scene, guest(k), 30))
    this.bits = new Bits(scene, low ? 60 : 140)
    this.arrow = G(scene)
    M(this.arrow, cone(0.2, 0.34, 4), GLOW('#fff8ec'), [0, 0, 0], [Math.PI, 0.78, 0]).castShadow = false
    M(this.arrow, cone(0.13, 0.22, 4), GLOW('#e8487f'), [0, 0.01, 0.06], [Math.PI, 0.78, 0]).castShadow = false
  }

  /** `top`: how much of the picture the display at the top covers, in CSS pixels. */
  resize(w: number, h: number, top: number) {
    this.w = w
    this.h = h
    this.top = top
    this.sharp()
    this.follow.set = false
  }
  private sharp() {
    this.r.setPixelRatio(this.ratio * LEVELS[this.adapt.level])
    this.r.setSize(this.w, this.h, false)
    this.cam.aspect = this.w / this.h
    this.cam.updateProjectionMatrix()
  }

  /** The whole hall if it fits in a readable size, otherwise the part around me. */
  private aim(dt: number) {
    const { tent } = this.rt, { w, h, cam } = this, tan = Math.tan((FOV * Math.PI) / 360), usable = h - this.top
    const sin = Math.sin(PITCH), cos = Math.cos(PITCH)
    // Pixels per metre at the point looked at; the far wall is a little smaller, the near one bigger.
    const high = (usable / (tent.h * sin + 2.6)) * 0.93, fit = Math.min((w / (tent.w + 0.4)) * 0.93, high)
    // A phone held upright has room to spare above and below: come closer.
    const px = Math.max(MIN_PX, fit, Math.min(CLOSE_PX, high)), dist = h / (2 * tan * px)
    const halfW = w / 2 / px, halfH = usable / 2 / px / sin
    const hug = (v: number, half: number, lo: number, hi: number) => (hi - lo <= half * 2 ? (lo + hi) / 2 : Math.max(lo + half, Math.min(hi - half, v)))
    const me = this.rt.waiters.get(this.rt.slot)
    const x = hug(me?.x ?? tent.w / 2, halfW * 0.94, 0.3, tent.w - 0.1), z = hug(me?.y ?? tent.h / 2, halfH, -2.4, tent.h + 0.2)
    const e = this.follow.set ? 1 - Math.exp(-dt * 6) : 1
    this.follow.x += (x - this.follow.x) * e
    this.follow.z += (z - this.follow.z) * e
    this.follow.set ||= !!me
    // Leave the strip under the display free: look a bit further up.
    const lift = this.top / 2 / px / sin
    cam.position.set(this.follow.x, dist * sin, this.follow.z - lift + dist * cos)
    cam.lookAt(this.follow.x, 0, this.follow.z - lift)
  }

  /** Where something in the hall is on the screen. */
  project(x: number, y: number, z: number): [number, number] {
    this.at.set(x, y, z).project(this.cam)
    return [(this.at.x * 0.5 + 0.5) * this.w, (-this.at.y * 0.5 + 0.5) * this.h]
  }

  private walker<T extends Walker>(p: T, s: Shown, dt: number, roll = 0) {
    p.phase += dt * (3 + s.v * 3.4)
    const swing = Math.min(0.85, s.v * 0.34), step = Math.sin(p.phase)
    p.legs[0].rotation.x = step * swing
    p.legs[1].rotation.x = -step * swing
    p.o.position.set(s.x, Math.abs(Math.cos(p.phase)) * 0.05 * Math.min(1, s.v), s.y)
    p.o.rotation.set(0, s.dir, roll, 'YXZ')
  }

  frame(dt: number) {
    const { rt } = this, { world } = rt
    this.t += dt
    if (this.adapt.frame(dt)) {
      this.sharp()
      try {
        localStorage.setItem(LEVEL_KEY, String(this.adapt.level))
      } catch {
        /* finds out again next time */
      }
    }
    this.aim(dt)
    for (const p of [...Object.values(this.things), ...Object.values(this.roasts), ...this.guests]) p.start()
    if (world) {
      const party = world.prosit > 0
      this.people(dt, party)
      this.tables(party)
      this.stations(dt)
      this.wet()
    }
    for (const p of [...Object.values(this.things), ...Object.values(this.roasts), ...this.guests]) p.done()
    this.hall.band.forEach((b, i) => (b.position.y = 0.56 + Math.abs(Math.sin(this.t * (world?.prosit ? 7 : 4.6) + i)) * (world?.prosit ? 0.2 : 0.08)))
    this.flying = this.flying.filter((f) => {
      f.life -= dt
      f.vy -= 9 * dt
      f.o.position.x += f.vx * dt
      f.o.position.y += f.vy * dt
      f.o.position.z += f.vz * dt
      f.o.rotation.x += dt * 9
      if (f.life <= 0) f.o.removeFromParent()
      return f.life > 0
    })
    this.bits.step(dt)
    const { deed } = rt
    this.arrow.visible = !!deed && deed.verb !== 'letgo'
    if (deed) this.arrow.position.set(deed.x, 1.95 + Math.sin(this.t * 5) * 0.09, deed.y)
    this.r.render(this.scene, this.cam)
  }

  private people(dt: number, party: boolean) {
    const { rt } = this, world = rt.world!
    for (const w of world.waiters) {
      const s = rt.waiters.get(w.slot)
      if (!s) continue
      let p = this.waiters.get(w.slot)
      if (!p) {
        const look = rt.run.crew.find((c) => c.slot === w.slot)?.look ?? w.slot
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.4, w.slot === rt.slot ? 0.54 : 0.47, 28), new THREE.MeshBasicMaterial({ color: lookOf(look).color, transparent: true, opacity: w.slot === rt.slot ? 0.95 : 0.6 }))
        ring.rotation.x = -Math.PI / 2
        this.waiters.set(w.slot, (p = { ...waiter(look), phase: 0, ring }))
        this.scene.add(p.o, ring)
      }
      this.walker(p, s, dt, w.stunned ? Math.sin(this.t * 22) * 0.22 : 0)
      p.ring.position.set(s.x, 0.025, s.y)
      p.o.updateMatrixWorld(true)
      this.carry(p.o.matrixWorld, w.load, Math.min(1, s.v / 3))
    }
    for (const [id, p] of this.waiters) if (!world.waiters.some((w) => w.slot === id)) p.o.removeFromParent(), p.ring.removeFromParent(), this.waiters.delete(id)

    for (const d of world.drunks) {
      const s = rt.drunks.get(d.id)
      if (!s) continue
      let p = this.drunks.get(d.id)
      if (!p) {
        this.drunks.set(d.id, (p = { ...drunk(d.kind % DRUNKS), phase: d.id }))
        this.scene.add(p.o)
      }
      const sings = d.mood === 'sing' || party
      this.walker(p, s, dt, Math.sin(this.t * (d.mood === 'rowdy' ? 5 : 2.6) + d.id) * (d.mood === 'held' ? 0.1 : 0.26))
      p.o.rotation.x = d.mood === 'held' ? -0.5 : Math.cos(this.t * 1.9 + d.id) * 0.13
      p.o.scale.setScalar(d.mood === 'rowdy' ? 1.12 : 1)
      p.head.rotation.set(sings ? -0.45 : 0.1, Math.sin(this.t * 2 + d.id) * 0.4, 0)
      if (d.mood === 'rowdy' && Math.random() < dt * 9) this.bits.burst(s.x, 1.9, s.y, 1, ['#d8321f', '#ffffff'], { speed: 0.5, up: 1.2, g: 0, size: 0.09, life: 0.6 })
    }
    for (const [id, p] of this.drunks) if (!world.drunks.some((d) => d.id === id)) p.o.removeFromParent(), this.drunks.delete(id)
  }

  /** In front of the belly, five abreast, two deep, then on top of each other. */
  private carry(at: THREE.Matrix4, l: Load, bounce: number) {
    if (l.keg) {
      this.o.position.set(0, 0.68, 0.42)
      this.o.rotation.set(0, 0, 0)
      this.o.scale.setScalar(1)
      this.o.updateMatrix()
      return this.things.keg.put(this.m.multiplyMatrices(at, this.o.matrix))
    }
    this.pile(l, 5, (i) => [((i % 5) - 2) * 0.185, 0.8 + Math.floor(i / 10) * 0.25 + Math.sin(this.t * 17 + i * 2) * 0.012 * bounce, 0.38 + (Math.floor(i / 5) % 2) * 0.21], at)
  }
  private pile(l: Load, wide: number, spot: (i: number) => [number, number, number], at?: THREE.Matrix4) {
    const list = (['beer', 'empty', 'hendl', 'radi', 'brezn'] as const).flatMap((k) => Array.from({ length: l[k] }, () => k as Thing))
    // A few things stand in the middle, not at one end.
    const shift = list.length < wide ? Math.floor((wide - list.length) / 2) : 0
    list.forEach((k, i) => {
      this.o.position.set(...spot(i + shift))
      this.o.rotation.set(0, k === 'beer' || k === 'empty' ? i * 1.3 : 0, 0)
      this.o.scale.setScalar(1)
      this.o.updateMatrix()
      this.things[k].put(at ? this.m.multiplyMatrices(at, this.o.matrix) : this.o.matrix)
    })
  }

  private tables(party: boolean) {
    const world = this.rt.world!
    world.tables.forEach((t, n) => {
      const b = this.rt.tent.tables[n], cross = t.phase === 'order' && t.patience < 0.35
      for (let i = 0; i < t.size; i++) {
        const back = i % 2, x = b.x + 0.55 + Math.floor(i / 2) * 0.95 + (back ? 0.12 : 0), z = b.y + 1 + (back ? -0.7 : 0.7)
        const hop = party ? 0.42 + Math.abs(Math.sin(this.t * 6 + i)) * 0.16 : Math.abs(Math.sin(this.t * (cross ? 9 : 2) + i * 2 + n)) * (cross ? 0.09 : 0.03)
        this.o.position.set(x, hop, z)
        this.o.rotation.set(0, (back ? 0 : Math.PI) + Math.sin(this.t * 0.8 + i * 3 + n) * 0.35, party ? Math.sin(this.t * 3 + n) * 0.16 : 0)
        this.o.scale.setScalar(1)
        this.o.updateMatrix()
        this.guests[(t.kind + i * 7) % GUESTS].put(this.o.matrix)
        if (t.phase === 'eat' || party) {
          this.o.position.set(x + (back ? 0.2 : -0.2), party ? hop + 1.25 : TABLE_TOP, z + (back ? 0.42 : -0.42))
          this.o.rotation.set(0, i, 0)
          this.o.updateMatrix()
          this.things.beer.put(this.o.matrix)
        }
      }
      for (let i = 0; i < Math.min(12, t.empty); i++) {
        this.o.position.set(b.x + 0.35 + (i % 6) * 0.46, TABLE_TOP, b.y + 0.9 + Math.floor(i / 6) * 0.22)
        this.o.rotation.set(0, i * 2, 0)
        this.o.scale.setScalar(1)
        this.o.updateMatrix()
        this.things.empty.put(this.o.matrix)
      }
    })
  }

  private stations(dt: number) {
    const world = this.rt.world!, { tent } = this.rt
    for (const s of tent.of('C')) this.pile(world.counters[s.n], 4, (i) => [s.x + 0.17 + (i % 4) * 0.22, TOP + Math.floor(i / 12) * 0.26, s.y + 0.24 + (Math.floor(i / 4) % 3) * 0.24])
    for (const s of tent.of('B')) for (let i = 0; i < 7; i++) this.single('brezn', s.x + 0.5 + Math.sin(i * 2.4) * 0.22, TOP + 0.2 + (i % 3) * 0.04, s.y + 0.52 + Math.cos(i * 2.4) * 0.2, i)
    for (const s of tent.of('S')) for (let i = 0; i < Math.min(8, world.dirty); i++) this.single('empty', s.x + 0.2 + (i % 4) * 0.2, TOP + 0.02, s.y + 0.4 + Math.floor(i / 4) * 0.25, i)
    // Clean glasses are lined up between the taps: when the row gets short, somebody should wash.
    const taps = tent.of('T')
    for (let i = 0; i < Math.min(world.clean, taps.length * 6); i++) {
      const s = taps[Math.floor(i / 6)]
      this.single('empty', s.x + (i % 2 ? 0.86 : 0.14), TOP + 0.02, s.y + 0.2 + (Math.floor(i / 2) % 3) * 0.24, i)
    }
    world.taps.forEach((p, n) => (this.hall.barrels[n].visible = p.level > 0 || p.fresh))
    world.spits.forEach((p, n) => {
      const o = this.hall.spits[n], s = tent.of('K')[n]
      if (p.phase !== 'cold') o.rotation.x += dt * (p.phase === 'burnt' ? 0 : 1.6)
      o.updateMatrixWorld(true)
      const kind = p.phase === 'burnt' ? 'black' : p.phase === 'done' || p.at > 0.6 ? 'brown' : 'raw'
      if (p.phase !== 'cold')
        for (let i = 0; i < p.n; i++) {
          this.o.position.set(-0.33 + i * 0.22, -0.11, 0)
          this.o.rotation.set(0, 0, 0)
          this.o.scale.setScalar(0.95)
          this.o.updateMatrix()
          this.roasts[kind].put(this.m.multiplyMatrices(o.matrixWorld, this.o.matrix))
        }
      const smoke = p.phase === 'burnt' ? 7 : p.phase === 'done' && p.at < 0.35 ? 4 : p.phase === 'cold' ? 0 : 0.8
      if (Math.random() < dt * smoke) this.bits.burst(s.x + 0.5, 1.3, s.y + 0.5, 1, p.phase === 'burnt' ? ['#2a2626', '#4a4444'] : ['#d8d0c4'], { speed: 0.25, up: 1, g: -0.4, size: 0.15, life: 1.3 })
    })
  }
  private single(k: Thing, x: number, y: number, z: number, yaw: number) {
    this.o.position.set(x, y, z)
    this.o.rotation.set(0, yaw, 0)
    this.o.scale.setScalar(1)
    this.o.updateMatrix()
    this.things[k].put(this.o.matrix)
  }

  private wet() {
    const world = this.rt.world!
    for (const p of world.puddles) {
      let m = this.puddles.get(p.id)
      if (!m) {
        const s = new THREE.Shape()
        for (let i = 0; i <= 14; i++) {
          const a = (i / 14) * Math.PI * 2, r = 0.46 + Math.sin(i * 2.7 + p.id) * 0.1
          if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r)
          else s.moveTo(Math.cos(a) * r, Math.sin(a) * r)
        }
        m = new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshLambertMaterial({ color: '#f5c542', transparent: true, opacity: 0.8 }))
        m.rotation.x = -Math.PI / 2
        m.position.set(p.x, 0.018 + (p.id % 7) * 0.001, p.y)
        for (let i = 0; i < 6; i++) M(m, i % 2 ? box(0.07, 0.05, 0.02) : sph(0.05, 6, 4), S(i % 2 ? '#cfe3ea' : '#fffaf0'), [Math.sin(i * 2.2) * 0.32, Math.cos(i * 2.2) * 0.3, 0.02])
        this.puddles.set(p.id, m)
        this.scene.add(m)
      }
      m.scale.setScalar(0.55 + 0.45 * Math.min(1, p.wet * 1.6))
    }
    for (const [id, m] of this.puddles) if (!world.puddles.some((p) => p.id === id)) m.removeFromParent(), disposeTree(m), this.puddles.delete(id)
  }

  happen(e: WzEvent) {
    const BEER = ['#f5b82e', '#fffaf0', '#f2a71b', '#cfe3ea'], { tent } = this.rt
    if (e.t === 'spill') this.bits.burst(e.x, 0.9, e.y, 10 + e.n * 4, BEER, { speed: 3, up: 3.4 })
    else if (e.t === 'bump') this.bits.burst(e.x, 1.2, e.y, 6, ['#fff3a8', '#ffffff'], { speed: 2, up: 1.5, g: 3, life: 0.4 })
    else if (e.t === 'tip' || e.t === 'serve') {
      const b = tent.tables[e.table]
      this.bits.burst(b.x + 1.5, 1.3, b.y + 1, e.t === 'tip' ? 12 : 6, ['#ffd23e', '#ffe99a', '#f0b429'], { speed: 1.6, up: 3.6 })
    } else if (e.t === 'whistle') this.bits.burst(e.x, 1.4, e.y, 18, ['#ffffff', '#cfe6f5'], { speed: 5.5, up: 0.3, g: 0, life: 0.4 })
    else if (e.t === 'tapped' || e.t === 'hammer') {
      const s = this.rt.waiters.get(e.by)
      if (s) this.bits.burst(s.x + Math.sin(s.dir) * 0.8, 1.2, s.y + Math.cos(s.dir) * 0.8, e.t === 'tapped' ? 26 : 4, BEER, { speed: e.t === 'tapped' ? 3 : 1.5, up: 3 })
    } else if (e.t === 'out') {
      const { o } = drunk(e.kind % DRUNKS), side = e.x > tent.w / 2 ? 1 : -1
      o.position.set(e.x, 0.6, e.y)
      this.scene.add(o)
      this.flying.push({ o, vx: side * 6, vz: 0.6, vy: 4.5, life: 1.3 })
    } else if (e.t === 'angry') {
      const b = tent.tables[e.table]
      this.bits.burst(b.x + 1.5, 1.6, b.y + 1, 12, ['#d8321f', '#6b6b6b'], { speed: 1.6, up: 2, g: -1, size: 0.12, life: 0.9 })
    }
  }

  /** Compiles everything first, so the first step isn't the slow one. */
  async warm() {
    this.aim(0)
    await this.r.compileAsync(this.scene, this.cam).catch(() => {})
  }
  dispose() {
    disposeTree(this.scene, false)
    this.r.dispose()
    this.r.forceContextLoss()
  }
}
