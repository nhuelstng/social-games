// Draws a running race: karts, camera, effects. Reads the RaceRuntime, never
// writes to it.
import * as THREE from 'three'
import type { MapId } from '../../game/kart/maps'
import type { RaceRuntime, Shown } from '../../game/kart/race'
import { PUDDLE, SHOT_TYPES } from '../../game/kart/sim'
import { HALF, type Track } from '../../game/kart/track'
import { Adapt, LEVELS } from './adapt'
import { angler, ROD } from './aloisius'
import { bake, box, clamp, clock, disposeTree, G, GLOW, live, M, S, silhouette, smooth, sph, TAU } from './kit'
import { buildFlower, buildItem, buildKart, buildRide, type KartModel, petals } from './models'
import { panes } from './hands'
import { LOOKS } from './maps'
import { type MapLook, type World, worldOf } from './world'

export type Quality = 'high' | 'low'

const LEVEL_KEY = 'sg:kart:level'
const remembered = (views: number) => {
  try {
    return Number(localStorage.getItem(LEVEL_KEY + views)) || 0
  } catch {
    return 0
  }
}
const remember = (views: number, level: number) => {
  try {
    localStorage.setItem(LEVEL_KEY + views, String(level))
  } catch {
    // private window: finds out again next time
  }
}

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
  /** Puffs shrink away close to a lens, where a single one would fill the picture. */
  tick(dt: number, lenses: THREE.Vector3[]) {
    this.a.forEach((q, i) => {
      if (q.life <= 0) return
      q.life -= dt
      q.p.addScaledVector(q.v, dt)
      q.v.y -= q.grav * dt
      const f = Math.max(0, q.life / q.max)
      this.o.position.copy(q.p)
      const gap = Math.min(...lenses.map((c) => c.distanceTo(q.p)))
      this.o.scale.setScalar(q.life > 0 ? q.size * Math.sin(Math.min(1, f * 1.15) * 2.7 + 0.05) * clamp((gap - 1.2) / 2, 0, 1) : 0)
      this.o.rotation.set(f * 5, i, f * 3)
      this.o.updateMatrix()
      this.im.setMatrixAt(i, this.o.matrix)
    })
    this.im.instanceMatrix.needsUpdate = true
  }
}

interface View extends KartModel {
  /** Aloisius, while he has them on the hook and for a moment after; made when first needed. */
  angler: ReturnType<typeof angler> | null
  /** 0 … 1: how far he has come down. */
  hook: number
  dog: THREE.Object3D
  flame: THREE.Object3D
  /** The Radi under the kart. */
  radi: THREE.Object3D
  /** Lines of air rushing past in a slipstream. */
  draft: THREE.Object3D
  stars: THREE.Object3D
  wreath: THREE.InstancedMesh
  glow: THREE.Mesh
  spin: number
  roll: number
  squash: number
  wasAir: boolean
  /** The kart itself, without effects. */
  parts: THREE.Object3D[]
  far: ReturnType<typeof silhouette>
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
  private sun: THREE.DirectionalLight
  private look: MapLook
  private track: Track
  private world: World
  private karts: View[] = []
  private crossers: THREE.Object3D[]
  private shots = new Map<string, { o: THREE.Object3D; seen: boolean; size: number; full: number }>()
  private shotModels: THREE.Object3D[]
  private dog = buildItem('dackel')
  private radi = buildRide()
  private puffs: Puffs
  private sparks: Puffs
  private rings: { m: THREE.Mesh; life: number }[] = []
  private ropes: { m: THREE.Mesh; a: number; b: number; life: number }[] = []
  private t = 0
  /** Pixels per CSS pixel at the sharpest. */
  private ratio: number
  private adapt: Adapt
  private camsAt: THREE.Vector3[]
  constructor(
    canvas: HTMLCanvasElement,
    private race: RaceRuntime,
    private quality: Quality,
  ) {
    const low = quality === 'low', views = Math.max(1, race.drivers.length)
    this.eyes = Array.from({ length: views }, (_, i) => new Eye(race.drivers[i]?.racer ?? 0))
    this.r = new THREE.WebGLRenderer({ canvas, antialias: !low, powerPreference: 'high-performance' })
    this.r.debug.checkShaderErrors = import.meta.env.DEV // asking makes the page wait for the compiler
    this.r.toneMapping = THREE.NeutralToneMapping
    this.r.toneMappingExposure = 0.92
    // Shadows are drawn once more for every picture; three and four do without.
    this.r.shadowMap.enabled = !low && views < 3
    this.r.shadowMap.type = THREE.PCFShadowMap
    this.ratio = Math.min(devicePixelRatio, low ? 1.25 : views > 1 ? 1.5 : 2)
    // Start the way the last race ended.
    this.adapt = new Adapt(remembered(views))
    this.camsAt = this.eyes.map((e) => e.cam.position)
    this.track = race.track
    const look = (this.look = LOOKS[race.track.def.id as MapId]), { light } = look
    const sun = (this.sun = new THREE.DirectionalLight(light.sun, light.power)), { scene } = this
    const sky = document.createElement('canvas')
    sky.width = 2
    sky.height = 256
    const x = sky.getContext('2d')!, g = x.createLinearGradient(0, 0, 0, 256)
    for (const [at, c] of look.sky) g.addColorStop(at, c)
    x.fillStyle = g
    x.fillRect(0, 0, 2, 256)
    const st = new THREE.CanvasTexture(sky)
    st.colorSpace = THREE.SRGBColorSpace
    scene.background = st
    scene.fog = new THREE.Fog(...look.fog)
    scene.add(new THREE.HemisphereLight(light.sky, light.ground, light.ambient), sun, sun.target)
    if (LEVELS[this.adapt.level] <= 0.5) this.r.shadowMap.enabled = false
    sun.castShadow = this.r.shadowMap.enabled
    sun.shadow.mapSize.set(1536, 1536)
    Object.assign(sun.shadow.camera, { left: -44, right: 44, top: 44, bottom: -44, near: 1, far: 190 })
    sun.shadow.bias = -0.0006
    sun.shadow.normalBias = 0.05

    this.world = worldOf(this.track, look, low ? 0 : 1)
    while (this.world.step());
    scene.add(this.world.root)
    this.puffs = new Puffs(scene, new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ flatShading: true }), low ? 60 : 130)
    this.sparks = new Puffs(scene, new THREE.OctahedronGeometry(1, 0), new THREE.MeshBasicMaterial(), low ? 50 : 100)
    const someone = look.crosser.build()
    this.crossers = Array.from({ length: this.track.crossers }, () => {
      const c = someone.clone()
      scene.add(c)
      return c
    })
    const mustard = new THREE.Group()
    M(mustard, sph(PUDDLE, 24, 5), S('#d0a324'), [0, 0.03, 0], [0, 0, 0], [1, 0.02, 1])
    for (let i = 0; i < 9; i++) M(mustard, sph(0.9 + (i % 3) * 0.35, 12, 5), S(i % 2 ? '#e0b83c' : '#b88a18'), [Math.cos(i * 2.4) * PUDDLE * 0.62, 0.05, Math.sin(i * 2.4) * PUDDLE * 0.62], [0, 0, 0], [1, 0.06, 1])
    bake(mustard)
    const mat = new THREE.Group(), one = buildItem('filzl')
    mat.add(one)
    this.shotModels = SHOT_TYPES.map((s) => (s === 'senf' ? mustard : s === 'filzl' ? mat : s === 'flower' ? buildFlower() : buildItem(s === 'haferl' ? 'senf' : s)))
    this.buildKarts()
    this.resize()
    // Shaders are compiled in the background; until then the loading screen stays.
    this.warm = Promise.race([this.r.compileAsync(scene, this.eyes[0].cam), new Promise((r) => setTimeout(r, 4000))]).then(() => void (this.ready = true), () => void (this.ready = true))
  }
  readonly warm: Promise<void>
  private ready = false

  private kartKey = ''
  /** Racers can change mid-race when a latecomer takes over a bot, but their karts stay. */
  private buildKarts() {
    const { racers } = this.race.race
    this.kartKey = racers.map((r) => r.driver + r.vehicle).join()
    this.karts.forEach((k) => (k.dog.removeFromParent(), k.angler?.root.removeFromParent(), k.root.removeFromParent(), disposeTree(k.root)))
    this.karts = racers.map((r, i) => {
      const k = buildKart(r.driver, r.vehicle, i + 1), parts = [...k.root.children], far = silhouette(k.root, 0.16)
      k.root.traverse((o) => (o.castShadow = false))
      far.mesh.castShadow = true
      k.root.add(far.mesh)
      const flame = G(k.root, [0, 0.55, -1.35])
      for (const x of [-0.35, 0.35]) {
        const f = M(flame, new THREE.ConeGeometry(0.2, 1.1, 7), GLOW('#ffb02e'), [x, 0, -0.4], [-Math.PI / 2, 0, 0])
        f.castShadow = f.receiveShadow = false
        const g = M(flame, new THREE.ConeGeometry(0.11, 0.7, 7), GLOW('#fff3c4'), [x, 0, -0.25], [-Math.PI / 2, 0, 0])
        g.castShadow = g.receiveShadow = false
      }
      const radi = live(this.radi.clone()), fire = G(radi, [0, 0, -2.5], [-Math.PI / 2, 0, 0])
      // Tongues side by side, the light ones outside: one orange cone under the leaves looks like a carrot.
      M(fire, new THREE.SphereGeometry(0.62, 12, 9), GLOW('#fff3b0'), [0, 0.1, 0]).castShadow = false
      for (let q = 0; q < 9; q++) {
        const a = q * 0.7, out = q % 3 === 0 ? 0.5 : 0.3, h = q % 3 === 0 ? 1.1 : 1.7
        M(fire, new THREE.ConeGeometry(0.24, h, 7), GLOW(['#ff7a1e', '#ffd24a', '#fff3b0'][q % 3]), [Math.cos(a) * out, h / 2 + 0.2, Math.sin(a) * out], [Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3]).castShadow = false
      }
      radi.position.y = -0.4
      radi.visible = false
      k.root.add(radi)
      const draft = live(G(k.root)), air = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55, depthWrite: false })
      for (let q = 0; q < 8; q++) M(draft, box(0.05, 0.05, 2.6), air, [(q % 2 ? 1 : -1) * (1.15 + (q % 3) * 0.22), 0.5 + Math.floor(q / 2) * 0.5, 1.2 - (q % 4) * 1.5]).castShadow = false
      draft.visible = false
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
      const dog = this.dog.clone()
      dog.position.set(0, 1.5, -1.25)
      k.root.add(dog)
      return { ...k, angler: null, hook: 0, dog, parts, far, flame, radi, draft, stars, glow, wreath, spin: 0, roll: 0, squash: 0, wasAir: false }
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
    this.r.setPixelRatio(Math.max(Math.min(this.ratio, 0.75), this.ratio * LEVELS[this.adapt.level]))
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
  /** The strap between two who are pulling fingers. */
  rope(a: number, b: number) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1, 6).rotateX(Math.PI / 2), S('#8a5a2e'))
    this.scene.add(m)
    this.ropes.push({ m, a, b, life: 0.9 })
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
    // Resizing wipes the picture, so it has to happen before drawing, not after.
    if (race.ms > 0 && this.adapt.frame(dt)) this.sharpness()
    if (race.race.racers.map((r) => r.driver + r.vehicle).join() !== this.kartKey) this.buildKarts()
    clock.value = t % 3600
    this.world.tick(t, race, this.camsAt)
    this.crossers.forEach((o, i) => {
      const c = this.track.crosser(i, Math.max(0, race.ms)), p = this.track.spotAt(c.s, c.lat)
      o.position.set(p.x, p.y + Math.abs(Math.sin(t * 4 + i)) * 0.06, p.z)
      o.rotation.y = Math.atan2(p.tx, p.tz) - (c.facing * Math.PI) / 2
    })
    race.shown.forEach((s, i) => this.karts[i] && this.kart(this.karts[i], s, i, dt))
    this.throwables(dt)
    this.puffs.tick(dt, this.camsAt)
    this.sparks.tick(dt, this.camsAt)
    this.rings = this.rings.filter((r) => {
      r.life -= dt * 1.7
      r.m.scale.setScalar(1 + (1 - r.life) * 14)
      ;(r.m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, r.life)
      if (r.life > 0) return true
      r.m.removeFromParent()
      r.m.geometry.dispose()
      return false
    })
    this.ropes = this.ropes.filter((r) => {
      const p = race.shown[r.a], q = race.shown[r.b]
      r.life -= dt
      if (r.life > 0 && p && q) {
        r.m.position.set((p.x + q.x) / 2, (p.y + q.y) / 2 + 1.2, (p.z + q.z) / 2)
        r.m.lookAt(q.x, q.y + 1.2, q.z)
        r.m.scale.set(1, 1, Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z))
        return true
      }
      r.m.removeFromParent()
      r.m.geometry.dispose()
      return false
    })
    this.r.setScissorTest(this.eyes.length > 1)
    for (const e of this.eyes) {
      this.camera(e, dt)
      const s = race.shown[e.target]
      // The shadow map only covers the surroundings of one kart.
      const [sx, sy, sz] = this.look.light.from
      this.sun.position.set(s.x + sx, s.y + sy, s.z + sz)
      this.sun.target.position.set(s.x, s.y, s.z)
      // Whoever sits right in front of the lens would hide the road.
      const detailed = (this.eyes.length > 1 ? 24 : 32) ** 2
      // In a crowd only the nearest ones are drawn in full, fewer of them when the device is struggling.
      const crowd = this.karts.map((k) => e.cam.position.distanceToSquared(k.root.position)).sort((a, b) => a - b)[(this.eyes.length > 1 ? 4 : 7) - this.adapt.level] ?? Infinity
      this.karts.forEach((k, i) => {
        const d = e.cam.position.distanceToSquared(k.root.position), near = i === e.target || (d < detailed && d < crowd)
        k.root.visible = i === e.target || d > 14
        for (const p of k.parts) p.visible = near
        k.far.shadowOnly(near)
      })
      this.world.see(e.cam.position)
      const y = innerHeight - e.y - e.h
      this.r.setViewport(e.x, y, e.w, e.h)
      this.r.setScissor(e.x, y, e.w, e.h)
      if (this.ready) this.r.render(this.scene, e.cam)
    }
  }

  /** Mud, snow or mustard flies while the wheels are in it. */
  private inSoft(s: Shown) {
    const { lat } = this.track.locate(s.x, s.z, s.s)
    return this.track.softAt(s.s, lat) || this.track.groundAt(s.s, lat) === 'wild'
  }

  private kart(k: View, s: Shown, i: number, dt: number) {
    const { t } = this
    const here = this.track.spotAt(s.s, this.track.locate(s.x, s.z, s.s).lat), lean = s.drift ? -s.drift * 0.13 : -s.steer * 0.06
    k.root.position.set(s.x, s.y, s.z)
    this.hook(k, s, dt)
    k.dog.visible = s.guard
    k.dog.rotation.y = Math.sin(t * 2.3 + i) * 0.5
    k.dog.position.y = 1.5 + Math.abs(Math.sin(t * 6 + i)) * 0.06
    if (s.spinning) k.spin += dt * 13
    else k.spin += (Math.round(k.spin / TAU) * TAU - k.spin) * Math.min(1, dt * 12)
    const pitch = s.hung ? Math.sin(t * 3) * 0.12 + 0.12 : s.air ? -0.16 : -Math.atan(here.slope) * Math.cos(s.dir - Math.atan2(here.tx, here.tz))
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
    k.radi.visible = s.ride
    if (s.ride) {
      k.radi.children.at(-1)!.scale.set(1, 0.8 + Math.random() * 0.5, 1)
      const tail = k.root.localToWorld(new THREE.Vector3(0, 0, -3.4))
      if (dt > 0) for (let q = 0; q < 2; q++) this.puffs.emit(tail, new THREE.Vector3((Math.random() - 0.5) * 3, Math.random() * 2, (Math.random() - 0.5) * 3), 0.3 + Math.random() * 0.35, 0.8, q ? '#ffffff' : '#d9d5cc', -1)
    }
    k.flame.scale.set(1, 1, 0.8 + Math.random() * 0.6)
    k.draft.visible = s.tow && !s.boosting
    k.draft.position.z = 1.5 - ((t * 9) % 3)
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
      this.puffs.emit(p, v, 0.14 + Math.random() * 0.2, 0.6, this.look.dust)
      if (s.tier) for (let q = 0; q < s.tier; q++) this.sparks.emit(p, new THREE.Vector3((Math.random() - 0.5) * 6, 2.5 + Math.random() * 3, (Math.random() - 0.5) * 6), 0.07 + s.tier * 0.02, 0.4, TIER_COLOR[s.tier], 9)
    } else if (!s.air && s.v > 4 && Math.random() < 0.5 && this.inSoft(s)) this.puffs.emit(wheel(Math.random() < 0.5 ? 0.7 : -0.7), new THREE.Vector3((Math.random() - 0.5) * 3, 2.5 + Math.random() * 2, (Math.random() - 0.5) * 3), 0.16 + Math.random() * 0.16, 0.6, this.look.soft.dust, 9)
    else if (Math.abs(here.k) < 1 && s.v > 8 && Math.random() < 0.12) this.puffs.emit(wheel(0), new THREE.Vector3(0, 0.8, 0), 0.12, 0.5, this.look.dust)
    if (this.race.race.racers[i].vehicle === 'bulldog' && Math.random() < 0.18) this.puffs.emit(k.root.localToWorld(new THREE.Vector3(0.18, 2.15, 0.75)), new THREE.Vector3(0, 2.2, 0), 0.16, 0.9, '#5d5a60', -1)
  }

  /** Aloisius comes down on his cloud, lets out the line, and is gone again. */
  private hook(k: View, s: Shown, dt: number) {
    k.hook = clamp(k.hook + (s.hung ? dt * 2.2 : -dt * 1.4), 0, 1)
    if (k.hook === 0) return void (k.angler && (k.angler.root.visible = false))
    if (!k.angler) this.scene.add((k.angler = angler()).root)
    const { root, line, hook } = k.angler, first = !root.visible, road = this.track.spotAt(s.s, this.track.locate(s.x, s.z, s.s).lat).y, u = smooth(0, 1, k.hook)
    root.visible = true
    const to = new THREE.Vector3(s.x, Math.max(s.y, road + 0.5) + ROD + (1 - u) * 16, s.z)
    if (first) root.rotation.y = s.dir + Math.PI + 0.5
    root.position.lerp(to, first ? 1 : 1 - Math.exp(-dt * 10))
    root.rotation.z = Math.sin(this.t * 2) * 0.06
    // The hook only holds on while they hang on it.
    const down = Math.max(0.6, root.position.y - (s.hung ? s.y + 2.3 : s.y + 3.4 + (1 - u) * 14))
    line.scale.y = down
    hook.position.y = -down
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
                this.scene.add(o)
        this.shots.set(key, (s = { o, seen: true, size: 0, full: type === 'blasmusi' ? 2.1 : type === 'knoedel' ? 1.25 : 1.1 }))
      }
      s.seen = true
      const lift = type === 'haut' ? 0.16 : type === 'blasmusi' ? 1.6 + Math.abs(Math.sin(this.t * 7)) * 0.7 : type === 'senf' ? 0.04 : type === 'hendl' ? 0.7 + Math.abs(Math.sin(this.t * 9 + h.id)) * 0.35 : type === 'knoedel' ? 0.85 : 1
      const to = new THREE.Vector3(h.x, h.y + lift, h.z), far = s.o.position.distanceTo(to) > 12
      s.o.position.lerp(to, far ? 1 : 1 - Math.exp(-dt * 16))
      if (type === 'knoedel') s.o.rotation.set(this.t * 9, h.yaw, 0, 'YXZ')
      else if (type === 'filzl') s.o.rotation.set(0.1, this.t * 22, 0, 'YXZ')
      else if (type === 'hendl') s.o.rotation.set(0, h.yaw + Math.sin(this.t * 3 + h.id * 2) * 0.8, Math.sin(this.t * 18 + h.id) * 0.15)
      else if (type === 'brezn') s.o.rotation.set(1.2, this.t * 14, 0, 'YXZ')
      else if (type === 'wurst') s.o.rotation.set(0, h.yaw + Math.PI / 2 + Math.sin(this.t * 20) * 0.3, 0)
      else if (type === 'haferl') s.o.rotation.set(this.t * 8, h.yaw, 0, 'YXZ')
      else if (type === 'flower') s.o.rotation.y = this.t * 3
      else s.o.rotation.y = h.yaw
      if (type === 'blasmusi' && Math.random() < 0.3) this.sparks.emit(s.o.position, new THREE.Vector3((Math.random() - 0.5) * 4, 4, (Math.random() - 0.5) * 4), 0.2, 0.9, '#ffd24a', 0)
    }
    // Whatever lies on the road grows and shrinks quickly instead of blinking in and out.
    for (const [k, s] of this.shots) {
      s.size = clamp(s.size + (s.seen ? dt : -dt) * 6, 0, 1)
      s.o.scale.setScalar(s.full * Math.max(0.01, s.size))
      if (s.seen || s.size > 0) continue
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
    const c = this.track.locate(want.x, want.z, s.s), { lo, hi } = this.track.laneAt(c.s, c.lat), lat = clamp(c.lat, lo + 1, hi - 1)
    if (lat !== c.lat) {
      const p = this.track.spotAt(c.s, lat)
      want.x = p.x
      want.z = p.z
    }
    if (intro > 0) {
      // Swing around the grid before the countdown.
      const a = s.dir + Math.PI + intro * 2.4, d = back + intro * 3
      const c = this.track.locate(s.x + Math.sin(a) * d, s.z + Math.cos(a) * d, s.s), p = this.track.spotAt(c.s, clamp(c.lat, -HALF, HALF))
      want.set(p.x, s.y + up + intro * 1.5, p.z)
      to.set(s.x, s.y + 1.2, s.z)
    }
    const jump = !e.ready || e.pos.distanceTo(want) > 40
    e.ready = true
    e.pos.lerp(want, jump ? 1 : 1 - Math.exp(-dt * 9))
    e.look.lerp(to, jump ? 1 : 1 - Math.exp(-dt * 13))
    // Stay out of the hillside, and out of the ramp when its edge is between us and the kart.
    const under = this.track.locate(e.pos.x, e.pos.z, s.s), road = this.track.spotAt(under.s, under.lat).y
    e.pos.y = Math.max(e.pos.y, s.y + 1.6, road + (s.hung ? up : 2))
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

  private sharpness() {
    const { level } = this.adapt
    remember(this.eyes.length, level)
    this.resize()
    if (LEVELS[level] > 0.5 || !this.r.shadowMap.enabled) return
    this.r.shadowMap.enabled = false
    this.sun.castShadow = false
    this.scene.traverse((o) => {
      const m = (o as THREE.Mesh).material
      if (m) for (const x of Array.isArray(m) ? m : [m]) x.needsUpdate = true
    })
  }

  stats() {
    return { calls: this.r.info.render.calls, triangles: this.r.info.render.triangles, ratio: this.r.getPixelRatio(), level: this.adapt.level, quality: this.quality }
  }

  dispose() {
    disposeTree(this.scene, true)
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
    this.r.debug.checkShaderErrors = import.meta.env.DEV
    this.r.toneMapping = THREE.NeutralToneMapping
    this.r.toneMappingExposure = 0.92
    const d = new THREE.DirectionalLight('#fff3da', 2.6)
    d.position.set(3, 5, 5)
    this.scene.add(new THREE.HemisphereLight('#ffffff', '#a8b98a', 2.1), d)
  }
  /** Resolves when the last drawing is really there; reading it earlier would stop the page until then. */
  async drawn() {
    const gl = this.r.getContext() as WebGL2RenderingContext, fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
    if (!fence) return
    gl.flush()
    for (let i = 0; i < 150 && gl.getSyncParameter(fence, gl.SYNC_STATUS) !== gl.SIGNALED; i++) await new Promise((r) => setTimeout(r, 12))
    gl.deleteSync(fence)
  }
  /** Compiling, in whichever stage. A second renderer waits for it, or its first call would block. */
  static turn: Promise<void> = Promise.resolve()
  private ready = true
  /** Shows a model once its shaders are compiled, without holding up the page. */
  async showSoon(o: THREE.Object3D) {
    this.ready = false
    this.show(o)
    const turn = this.r.compileAsync(this.scene, this.cam).then(() => {}, () => {})
    Stage.turn = turn
    await turn
    if (this.shown === o) this.ready = true
  }
  show(o: THREE.Object3D) {
    if (this.shown) this.shown.removeFromParent(), disposeTree(this.shown)
    this.shown = o
    this.scene.add(o)
  }
  draw(w: number, h: number, yaw: number, kind: 'kart' | 'item' | 'face', dpr = Math.min(devicePixelRatio, 2)) {
    if (!this.shown || !this.ready) return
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
    disposeTree(this.scene, true)
    this.r.dispose()
    this.r.forceContextLoss()
  }
}
