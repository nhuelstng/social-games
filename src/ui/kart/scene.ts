// Draws a running race: karts, camera, effects. Reads the RaceRuntime, never
// writes to it.
import * as THREE from 'three'
import { type DriverId, DRIVERS, ITEMS, VEHICLES } from '../../game/kart/catalog'
import type { RaceRuntime, Shown } from '../../game/kart/race'
import { SHOT_TYPES } from '../../game/kart/sim'
import { COWS, cowAt, HALF, locate, spotAt } from '../../game/kart/track'
import { clamp, disposeTree, G, GLOW, M, S, sph, TAU, bake } from './kit'
import { buildCow, buildFlower, buildItem, buildKart, type KartModel, petals } from './models'
import { panes } from './hands'
import { buildWorld, type World } from './world'

export type Quality = 'high' | 'low'

class Puffs {
  private im: THREE.InstancedMesh
  private a: { p: THREE.Vector3; v: THREE.Vector3; size: number; life: number; max: number; grav: number }[]
  private i = 0
  private o = new THREE.Object3D()
  constructor(scene: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, private n: number) {
    this.im = new THREE.InstancedMesh(geo, mat, n)
    this.im.frustumCulled = false
    this.a = Array.from({ length: n }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), size: 0, life: 0, max: 1, grav: 0 }))
    this.o.scale.setScalar(0)
    this.o.updateMatrix()
    for (let i = 0; i < n; i++) this.im.setMatrixAt(i, this.o.matrix), this.im.setColorAt(i, new THREE.Color('#fff'))
    scene.add(this.im)
  }
  emit(p: THREE.Vector3, v: THREE.Vector3, size: number, life: number, color: THREE.ColorRepresentation, grav = 1.5) {
    const i = this.i++ % this.n, q = this.a[i]
    q.p.copy(p)
    q.v.copy(v)
    Object.assign(q, { size, life, max: life, grav })
    this.im.setColorAt(i, new THREE.Color(color))
    this.im.instanceColor!.needsUpdate = true
  }
  tick(dt: number) {
    this.a.forEach((q, i) => {
      if (q.life <= 0) return
      q.life -= dt
      q.p.addScaledVector(q.v, dt)
      q.v.y -= q.grav * dt
      const f = Math.max(0, q.life / q.max)
      this.o.position.copy(q.p)
      this.o.scale.setScalar(q.life > 0 ? q.size * Math.sin(Math.min(1, f * 1.15) * 2.7 + 0.05) : 0)
      this.o.rotation.set(f * 5, i, f * 3)
      this.o.updateMatrix()
      this.im.setMatrixAt(i, this.o.matrix)
    })
    this.im.instanceMatrix.needsUpdate = true
  }
}

interface View extends KartModel {
  flame: THREE.Object3D
  stars: THREE.Object3D
  wreath: THREE.InstancedMesh
  glow: THREE.Mesh
  spin: number
  roll: number
  squash: number
  wasAir: boolean
}
const TIER_COLOR = ['#efe4c6', '#dfe7ee', '#ffc72e', '#ff4d3d']

/** One picture on the screen: a camera behind one racer. */
class Eye {
  readonly cam = new THREE.PerspectiveCamera(60, 1, 0.2, 1400)
  pos = new THREE.Vector3()
  look = new THREE.Vector3()
  ready = false
  fov = 60
  shake = 0
  /** In CSS pixels from the top left. */
  x = 0
  y = 0
  w = 1
  h = 1
  constructor(public target: number) {}
}

export class RaceScene {
  /** One per driver on this device, at least one. */
  readonly eyes: Eye[]
  private r: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private sun = new THREE.DirectionalLight('#fff0cf', 3.1)
  private world: World
  private karts: View[] = []
  private cows: THREE.Object3D[]
  private shots = new Map<string, { o: THREE.Object3D; seen: boolean }>()
  private shotModels: THREE.Object3D[]
  private puffs: Puffs
  private sparks: Puffs
  private rings: { m: THREE.Mesh; life: number }[] = []
  private t = 0
  private ratio: number
  private slow = { n: 0, sum: 0 }
  constructor(
    canvas: HTMLCanvasElement,
    private race: RaceRuntime,
    private quality: Quality,
    private onQuality?: (q: Quality) => void,
  ) {
    const low = quality === 'low', views = Math.max(1, race.drivers.length)
    this.eyes = Array.from({ length: views }, (_, i) => new Eye(race.drivers[i]?.racer ?? 0))
    this.r = new THREE.WebGLRenderer({ canvas, antialias: !low, powerPreference: 'high-performance' })
    this.r.toneMapping = THREE.NeutralToneMapping
    this.r.toneMappingExposure = 0.92
    // Shadows are drawn once more for every picture; three and four do without.
    this.r.shadowMap.enabled = !low && views < 3
    this.r.shadowMap.type = THREE.PCFShadowMap
    this.ratio = Math.min(devicePixelRatio, low ? 1.25 : views > 1 ? 1.5 : 2)
    const { scene, sun } = this
    const sky = document.createElement('canvas')
    sky.width = 2
    sky.height = 256
    const x = sky.getContext('2d')!, g = x.createLinearGradient(0, 0, 0, 256)
    g.addColorStop(0, '#2f86cf')
    g.addColorStop(0.45, '#8fc6ea')
    g.addColorStop(0.7, '#dff0f5')
    g.addColorStop(1, '#dff0f5')
    x.fillStyle = g
    x.fillRect(0, 0, 2, 256)
    const st = new THREE.CanvasTexture(sky)
    st.colorSpace = THREE.SRGBColorSpace
    scene.background = st
    scene.fog = new THREE.Fog('#cfe6f3', 170, 820)
    scene.add(new THREE.HemisphereLight('#dcefff', '#7da04a', 1.9), sun, sun.target)
    sun.castShadow = this.r.shadowMap.enabled
    sun.shadow.mapSize.set(1536, 1536)
    Object.assign(sun.shadow.camera, { left: -44, right: 44, top: 44, bottom: -44, near: 1, far: 190 })
    sun.shadow.bias = -0.0006
    sun.shadow.normalBias = 0.05

    this.world = buildWorld(scene, low ? 0 : 1)
    this.puffs = new Puffs(scene, new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ flatShading: true }), low ? 60 : 130)
    this.sparks = new Puffs(scene, new THREE.OctahedronGeometry(1, 0), new THREE.MeshBasicMaterial(), low ? 50 : 100)
    const cow = buildCow()
    this.cows = Array.from({ length: COWS }, () => {
      const c = cow.clone()
      scene.add(c)
      return c
    })
    const lard = new THREE.Group()
    M(lard, sph(1.6, 16, 6), S('#fdf3c9'), [0, 0.02, 0], [0, 0, 0], [1, 0.05, 0.85])
    M(lard, sph(0.7, 12, 6), S('#fffbe6'), [0.7, 0.06, 0.6], [0, 0, 0], [1, 0.08, 1])
    bake(lard)
    this.shotModels = SHOT_TYPES.map((s) => (s === 'schmalz' ? lard : s === 'flower' ? buildFlower() : buildItem(s)))
    this.buildKarts()
    this.resize()
  }

  private kartKey = ''
  /** Racers can change mid-race when a latecomer takes over a bot, but their karts stay. */
  private buildKarts() {
    const { racers } = this.race.race
    this.kartKey = racers.map((r) => r.driver + r.vehicle).join()
    this.karts.forEach((k) => k.root.removeFromParent())
    this.karts = racers.map((r, i) => {
      const k = buildKart(r.driver, r.vehicle, i + 1)
      const flame = G(k.root, [0, 0.55, -1.35])
      for (const x of [-0.35, 0.35]) {
        const f = M(flame, new THREE.ConeGeometry(0.2, 1.1, 7), GLOW('#ffb02e'), [x, 0, -0.4], [-Math.PI / 2, 0, 0])
        f.castShadow = f.receiveShadow = false
        const g = M(flame, new THREE.ConeGeometry(0.11, 0.7, 7), GLOW('#fff3c4'), [x, 0, -0.25], [-Math.PI / 2, 0, 0])
        g.castShadow = g.receiveShadow = false
      }
      const stars = G(k.root, [0, 2.9, 0])
      for (let q = 0; q < 5; q++) M(stars, new THREE.OctahedronGeometry(0.16), GLOW('#ffe14d'), [Math.cos((q / 5) * TAU) * 0.75, 0, Math.sin((q / 5) * TAU) * 0.75])
      const glow = M(k.root, sph(1.75, 16, 12), new THREE.MeshBasicMaterial({ color: '#fff7d0', transparent: true, opacity: 0.32, depthWrite: false }), [0, 1.1, 0])
      glow.castShadow = glow.receiveShadow = false
      // The wreath grows around the kart, one flower at a time.
      const wreath = new THREE.InstancedMesh(new THREE.SphereGeometry(0.17, 6, 5), new THREE.MeshLambertMaterial(), 10)
      const o = new THREE.Object3D()
      for (let q = 0; q < 10; q++) {
        const a = (q / 10) * TAU + 0.31
        o.position.set(Math.sin(a) * 0.98, 0.62, -Math.cos(a) * 1.32)
        o.updateMatrix()
        wreath.setMatrixAt(q, o.matrix)
        wreath.setColorAt(q, petals[q % 5].color)
      }
      wreath.count = 0
      k.body.add(wreath)
      this.scene.add(k.root)
      return { ...k, flame, stars, glow, wreath, spin: 0, roll: 0, squash: 0, wasAir: false }
    })
  }

  /** Follow this racer; jumps there. */
  follow(i: number, eye = 0) {
    const e = this.eyes[eye]
    if (i === e.target || i < 0) return
    e.target = i
    e.ready = false
  }

  resize = () => {
    const w = innerWidth, h = innerHeight
    this.r.setPixelRatio(this.ratio)
    this.r.setSize(w, h, false)
    panes(this.eyes.length, w >= h).forEach((p, i) => {
      const e = this.eyes[i]
      Object.assign(e, { x: p.x * w, y: p.y * h, w: p.w * w, h: p.h * h })
      e.cam.aspect = e.w / e.h
      e.cam.updateProjectionMatrix()
    })
  }

  kick(strength: number, eye = 0) {
    const e = this.eyes[eye]
    if (e) e.shake = Math.max(e.shake, strength)
  }
  /** Sound wave of the cow bell. */
  ring(racer: number) {
    const s = this.race.shown[racer]
    if (!s) return
    const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.06, 5, 40), new THREE.MeshBasicMaterial({ color: '#ffd24a', transparent: true }))
    m.rotation.x = Math.PI / 2
    m.position.set(s.x, s.y + 0.8, s.z)
    this.scene.add(m)
    this.rings.push({ m, life: 1 })
  }
  burst(racer: number, colors: string[], n = 14) {
    const s = this.race.shown[racer]
    if (!s) return
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, v = 2 + Math.random() * 5
      this.puffs.emit(new THREE.Vector3(s.x, s.y + 1.2, s.z), new THREE.Vector3(Math.cos(a) * v, 3 + Math.random() * 4, Math.sin(a) * v), 0.13 + Math.random() * 0.2, 0.8, colors[i % colors.length], 9)
    }
  }

  frame(dt: number) {
    this.t += dt
    const { race, t } = this
    if (race.race.racers.map((r) => r.driver + r.vehicle).join() !== this.kartKey) this.buildKarts()
    this.world.tick(race.ms, t)
    race.boxesOut.forEach((out, i) => this.world.boxes[i] && (this.world.boxes[i].visible = !out))
    this.world.flowers.forEach((f, i) => (f.visible = !race.flowerGone(i)))
    this.cows.forEach((o, i) => {
      const c = cowAt(i, Math.max(0, race.ms)), p = spotAt(c.s, c.lat)
      o.position.set(p.x, p.y + Math.abs(Math.sin(t * 4 + i)) * 0.06, p.z)
      o.rotation.y = Math.atan2(p.tx, p.tz) - (c.facing * Math.PI) / 2
    })
    race.shown.forEach((s, i) => this.karts[i] && this.kart(this.karts[i], s, i, dt))
    this.throwables(dt)
    this.puffs.tick(dt)
    this.sparks.tick(dt)
    this.rings = this.rings.filter((r) => {
      r.life -= dt * 1.7
      r.m.scale.setScalar(1 + (1 - r.life) * 14)
      ;(r.m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, r.life)
      if (r.life > 0) return true
      r.m.removeFromParent()
      r.m.geometry.dispose()
      return false
    })
    this.r.setScissorTest(this.eyes.length > 1)
    for (const e of this.eyes) {
      this.camera(e, dt)
      const s = race.shown[e.target]
      // The shadow map only covers the surroundings of one kart.
      this.sun.position.set(s.x + 38, s.y + 62, s.z + 26)
      this.sun.target.position.set(s.x, s.y, s.z)
      // Whoever sits right in front of the lens would hide the road.
      this.karts.forEach((k, i) => (k.root.visible = i === e.target || e.cam.position.distanceToSquared(k.root.position) > 14))
      const y = innerHeight - e.y - e.h
      this.r.setViewport(e.x, y, e.w, e.h)
      this.r.setScissor(e.x, y, e.w, e.h)
      this.r.render(this.scene, e.cam)
    }
    this.adapt(dt)
  }

  private kart(k: View, s: Shown, i: number, dt: number) {
    const { t } = this
    const here = spotAt(s.s), lean = s.drift ? -s.drift * 0.13 : -s.steer * 0.06
    k.root.position.set(s.x, s.y, s.z)
    if (s.spinning) k.spin += dt * 13
    else k.spin += (Math.round(k.spin / TAU) * TAU - k.spin) * Math.min(1, dt * 12)
    const pitch = s.air ? -0.16 : -Math.atan(here.slope) * Math.cos(s.dir - Math.atan2(here.tx, here.tz))
    k.root.rotation.set(pitch, s.yaw + k.spin, 0, 'YXZ')
    k.roll += (lean - k.roll) * Math.min(1, dt * 9)
    if (k.wasAir && !s.air) k.squash = 1
    k.wasAir = s.air
    k.squash = Math.max(0, k.squash - dt * 4)
    k.body.rotation.z = k.roll
    k.body.position.y = Math.abs(Math.sin(t * 11 + i)) * 0.035 * Math.min(1, s.v / 10) - k.squash * 0.16
    k.body.scale.set(1 + k.squash * 0.09, 1 - k.squash * 0.16, 1)
    k.head.rotation.y = -s.steer * 0.35
    k.head.rotation.x = Math.sin(t * 5 + i) * 0.03
    for (const w of k.wheels) w.o.rotation.x += (s.v / w.r) * dt
    for (const f of k.front) f.rotation.y = -s.steer * 0.45
    k.flame.visible = s.boosting
    k.flame.scale.set(1, 1, 0.8 + Math.random() * 0.6)
    k.stars.visible = s.spinning
    k.stars.rotation.y = t * 6
    k.glow.visible = s.star
    k.glow.scale.setScalar(1 + Math.sin(t * 12) * 0.05)
    k.wreath.count = clamp(s.flowers, 0, 10)
    // dust, sparks, exhaust
    const near = this.eyes.some((e) => e.cam.position.distanceToSquared(k.root.position) < 3600)
    if (!near || dt === 0) return
    const wheel = (x: number) => k.root.localToWorld(new THREE.Vector3(x, 0.15, -1))
    if (s.drift && !s.air) {
      const p = wheel(Math.random() < 0.5 ? 0.8 : -0.8), v = new THREE.Vector3((Math.random() - 0.5) * 3, 1.5 + Math.random() * 2, (Math.random() - 0.5) * 3)
      this.puffs.emit(p, v, 0.14 + Math.random() * 0.2, 0.6, '#efe4c6')
      if (s.tier) for (let q = 0; q < s.tier; q++) this.sparks.emit(p, new THREE.Vector3((Math.random() - 0.5) * 6, 2.5 + Math.random() * 3, (Math.random() - 0.5) * 6), 0.07 + s.tier * 0.02, 0.4, TIER_COLOR[s.tier], 9)
    } else if (Math.abs(here.k) < 1 && s.v > 8 && Math.random() < 0.12) this.puffs.emit(wheel(0), new THREE.Vector3(0, 0.8, 0), 0.12, 0.5, '#efe4c6')
    if (this.race.race.racers[i].vehicle === 'bulldog' && Math.random() < 0.18) this.puffs.emit(k.root.localToWorld(new THREE.Vector3(0.18, 2.15, 0.75)), new THREE.Vector3(0, 2.2, 0), 0.16, 0.9, '#5d5a60', -1)
  }

  private throwables(dt: number) {
    for (const s of this.shots.values()) s.seen = false
    for (const h of this.race.shots) {
      const key = `${h.type}:${h.id}`, type = SHOT_TYPES[h.type]
      if (!type) continue
      let s = this.shots.get(key)
      if (!s) {
        const o = this.shotModels[h.type].clone()
        o.position.set(h.x, h.y, h.z)
        o.scale.setScalar(type === 'blasmusi' ? 2.1 : type === 'knoedel' ? 1.25 : 1.1)
        this.scene.add(o)
        this.shots.set(key, (s = { o, seen: true }))
      }
      s.seen = true
      const lift = type === 'schmalz' ? 0.05 : type === 'blasmusi' ? 1.6 + Math.abs(Math.sin(this.t * 7)) * 0.7 : type === 'knoedel' ? 0.85 : 1
      const to = new THREE.Vector3(h.x, h.y + lift, h.z), far = s.o.position.distanceTo(to) > 12
      s.o.position.lerp(to, far ? 1 : 1 - Math.exp(-dt * 16))
      if (type === 'knoedel') s.o.rotation.set(this.t * 9, h.yaw, 0, 'YXZ')
      else if (type === 'brezn') s.o.rotation.set(1.2, this.t * 14, 0, 'YXZ')
      else if (type === 'wurst') s.o.rotation.set(0, h.yaw + Math.PI / 2 + Math.sin(this.t * 20) * 0.3, 0)
      else if (type === 'flower') s.o.rotation.y = this.t * 3
      else s.o.rotation.y = h.yaw
      if (type === 'blasmusi' && Math.random() < 0.3) this.sparks.emit(s.o.position, new THREE.Vector3((Math.random() - 0.5) * 4, 4, (Math.random() - 0.5) * 4), 0.2, 0.9, '#ffd24a', 0)
    }
    for (const [k, s] of this.shots)
      if (!s.seen) {
        s.o.removeFromParent()
        this.shots.delete(k)
      }
  }

  private camera(e: Eye, dt: number) {
    const s = this.race.shown[e.target]
    if (!s) return
    const tall = e.cam.aspect < 1, intro = clamp(-(this.race.ms + 3200) / 3000, 0, 1)
    const drift = s.dir + (s.yaw - s.dir) * 0.28, back = tall ? 8.2 : 6.8, up = tall ? 4.1 : 3.3
    const want = new THREE.Vector3(s.x - Math.sin(drift) * back, s.y + up, s.z - Math.cos(drift) * back)
    const to = new THREE.Vector3(s.x + Math.sin(s.dir) * 5.5, s.y + 1.5, s.z + Math.cos(s.dir) * 5.5)
    // The lens stays between the fences, so no wall or tree gets in front of it.
    const c = locate(want.x, want.z, s.s), edge = HALF + 1.4
    if (Math.abs(c.lat) > edge) {
      const p = spotAt(c.s, Math.sign(c.lat) * edge)
      want.x = p.x
      want.z = p.z
    }
    if (intro > 0) {
      // Swing around the grid before the countdown.
      const a = s.dir + Math.PI + intro * 2.4, d = back + intro * 3
      const c = locate(s.x + Math.sin(a) * d, s.z + Math.cos(a) * d, s.s), p = spotAt(c.s, clamp(c.lat, -HALF, HALF))
      want.set(p.x, s.y + up + intro * 1.5, p.z)
      to.set(s.x, s.y + 1.2, s.z)
    }
    const jump = !e.ready || e.pos.distanceTo(want) > 40
    e.ready = true
    e.pos.lerp(want, jump ? 1 : 1 - Math.exp(-dt * 9))
    e.look.lerp(to, jump ? 1 : 1 - Math.exp(-dt * 13))
    // Stay on our side of fences and out of the hillside.
    e.pos.y = Math.max(e.pos.y, s.y + 1.6)
    e.shake = Math.max(0, e.shake - dt * 2.2)
    e.cam.position.copy(e.pos)
    e.cam.position.y += Math.sin(this.t * 47) * e.shake * 0.35
    e.cam.position.x += Math.sin(this.t * 39) * e.shake * 0.25
    e.cam.lookAt(e.look)
    const fov = (tall ? 76 : 60) + (s.boosting ? 9 : 0)
    e.fov += (fov - e.fov) * Math.min(1, dt * 5)
    e.cam.fov = e.fov
    e.cam.updateProjectionMatrix()
  }

  /** Position above a kart within one picture, or null when it's out of sight. */
  project(i: number, eye = 0): { x: number; y: number; d: number } | null {
    const s = this.race.shown[i], e = this.eyes[eye]
    const v = new THREE.Vector3(s.x, s.y + 3, s.z), d = v.distanceTo(e.cam.position)
    v.project(e.cam)
    if (v.z > 1 || d > 55 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05) return null
    return { x: ((v.x + 1) / 2) * e.w, y: ((1 - v.y) / 2) * e.h, d }
  }

  /** Drop resolution, then shadows, when a phone can't keep up. */
  private adapt(dt: number) {
    if (this.race.ms < 0 || dt <= 0 || dt > 0.2) return
    this.slow.sum += dt
    if (++this.slow.n < 50) return
    const avg = this.slow.sum / this.slow.n
    this.slow = { n: 0, sum: 0 }
    if (avg < 1 / 42) return
    if (this.ratio > 0.8) {
      this.ratio = Math.max(0.75, this.ratio * 0.8)
      this.resize()
    } else if (this.r.shadowMap.enabled) {
      this.r.shadowMap.enabled = false
      this.sun.castShadow = false
      this.scene.traverse((o) => {
        const m = (o as THREE.Mesh).material
        if (m) for (const x of Array.isArray(m) ? m : [m]) x.needsUpdate = true
      })
      this.onQuality?.('low')
    }
  }

  stats() {
    return { calls: this.r.info.render.calls, triangles: this.r.info.render.triangles, ratio: this.ratio, quality: this.quality }
  }

  dispose() {
    disposeTree(this.scene)
    this.r.dispose()
    this.r.forceContextLoss()
  }
}

/** Small lit stage for the garage and for pictures of drivers, vehicles and items. */
export class Stage {
  private r: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private cam = new THREE.PerspectiveCamera(24, 1, 0.1, 60)
  private shown: THREE.Object3D | null = null
  constructor(canvas: HTMLCanvasElement) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true })
    this.r.toneMapping = THREE.NeutralToneMapping
    this.r.toneMappingExposure = 0.92
    const d = new THREE.DirectionalLight('#fff3da', 2.6)
    d.position.set(3, 5, 5)
    this.scene.add(new THREE.HemisphereLight('#ffffff', '#a8b98a', 2.1), d)
  }
  show(o: THREE.Object3D) {
    this.shown?.removeFromParent()
    this.shown = o
    this.scene.add(o)
  }
  draw(w: number, h: number, yaw: number, kind: 'kart' | 'item' | 'face', dpr = Math.min(devicePixelRatio, 2)) {
    if (!this.shown) return
    this.r.setPixelRatio(dpr)
    this.r.setSize(w, h, false)
    this.cam.aspect = w / h
    this.shown.rotation.y = yaw
    const fit = Math.max(1, 1 / this.cam.aspect)
    if (kind === 'kart') this.cam.position.set(0, 3, 9.6 * fit), this.cam.lookAt(0, 1.5, 0)
    else if (kind === 'item') this.cam.position.set(0, 1, 5.2 * fit), this.cam.lookAt(0, 0.02, 0)
    else this.cam.position.set(0, 2.6, 4.6 * fit), this.cam.lookAt(0, 2.25, 0)
    this.cam.updateProjectionMatrix()
    this.r.render(this.scene, this.cam)
  }
  dispose() {
    disposeTree(this.scene)
    this.r.dispose()
    this.r.forceContextLoss()
  }
}

let pics: { items: Record<string, string>; faces: Record<string, string> } | null = null
/** Still pictures for buttons, drawn once per visit. */
export function pictures() {
  if (pics) return pics
  const c = document.createElement('canvas'), s = new Stage(c), items: Record<string, string> = {}, faces: Record<string, string> = {}
  for (const { id } of ITEMS) {
    s.show(buildItem(id))
    s.draw(128, 128, 0.35, 'item', 1)
    items[id] = c.toDataURL()
  }
  for (const { id } of DRIVERS) {
    const k = buildKart(id, 'cheese', 1), face = new THREE.Group()
    face.add(k.head)
    k.head.position.set(0, 2.05, 0)
    s.show(face)
    s.draw(128, 128, 0.4, 'face', 1)
    faces[id] = c.toDataURL()
  }
  s.dispose()
  return (pics = { items, faces })
}

const rides = new Map<DriverId, Record<string, string>>()
/** This driver in each of the vehicles. */
export function ridePictures(driver: DriverId) {
  const old = rides.get(driver)
  if (old) return old
  const c = document.createElement('canvas'), s = new Stage(c), out: Record<string, string> = {}
  for (const { id } of VEHICLES) {
    s.show(buildKart(driver, id, 1).root)
    s.draw(176, 150, 0.6, 'kart', 1)
    out[id] = c.toDataURL()
  }
  s.dispose()
  rides.set(driver, out)
  return out
}
