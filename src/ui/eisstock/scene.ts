// The picture: camera, what lies on the ice, aim, brooms, chips of ice and breath. It is
// told where things are and knows no rules.
import * as THREE from 'three'
import { DAUBE_R, type Kind, type Point, STOCK_R, SWEEP } from '../../game/eisstock/ice'
import { CROSS, type Rink } from '../../game/eisstock/rinks'
import { Adapt, LEVELS } from '../kart/adapt'
import { broom, daube, duck, shade, stock } from './models'
import { SIDES } from './words'
import { buildWorld, FOG, topAt, type World } from './world'

export interface Thing extends Point {
  key: string
  kind: Kind
  side: number
  turn: number
  /** Seconds since it left the ice, and which way it was going. */
  gone?: number
  vx?: number
  vy?: number
}
export type Shot = 'throw' | 'wait' | 'slide' | 'count' | 'over'
interface Piece {
  o: THREE.Object3D
  twin: THREE.Object3D
  shade: THREE.Mesh
  wings?: THREE.Object3D[]
}
interface Bit {
  x: number; y: number; z: number
  vx: number; vy: number; vz: number
  life: number; full: number; size: number; fall: number
}
const BITS = 220, FLAKES = 500, TRAIL = 260
const FOV = 54

export class IceScene {
  private r: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private cam = new THREE.PerspectiveCamera(FOV, 1, 0.3, 260)
  private world: World
  private pieces = new Map<string, Piece>()
  private shadeMat = new THREE.MeshBasicMaterial({ map: shade(), transparent: true, depthWrite: false })
  private flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
  private bits: Bit[] = []
  private dust: THREE.Points
  private flakes: THREE.Points
  private trail: THREE.Mesh
  private track: Point[] = []
  private arrow: THREE.Mesh
  private band: THREE.Mesh
  private strips = new Map<string, { m: THREE.Mesh; broom: THREE.Object3D; t: number }>()
  private rays: THREE.Mesh[] = []
  private adapt: Adapt
  private at = new THREE.Vector3(0, 2.6, 7)
  private eye = new THREE.Vector3(0, 0.2, -8)
  private t = 0
  private calm: boolean
  private jolt = 0
  private cheer = 0
  shot: Shot = 'wait'
  /** What the camera follows in a slide, and the Daube when counting. */
  focus: Point = { x: 0, y: 0 }
  wind = 0
  /** How far the thrower has pulled back, 0 to 1. */
  pulled = 0

  constructor(private canvas: HTMLCanvasElement, private rink: Rink, low: boolean) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: !low, powerPreference: 'high-performance' })
    this.r.debug.checkShaderErrors = import.meta.env.DEV
    this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    this.adapt = new Adapt(low ? 2 : 0)
    this.scene.fog = new THREE.Fog(FOG, 26, 150)
    this.scene.background = new THREE.Color(FOG)
    this.world = buildWorld(rink)
    this.scene.add(this.world.root)

    const points = (n: number, size: number, opacity: number) => {
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3))
      const p = new THREE.Points(g, new THREE.PointsMaterial({ color: '#f4f8ff', size, transparent: true, opacity, depthWrite: false, map: this.soft() }))
      p.frustumCulled = false
      this.scene.add(p)
      return p
    }
    this.dust = points(BITS, 0.09, 0.8)
    const sizes = new Float32Array(BITS)
    this.dust.geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1))
    ;(this.dust.material as THREE.PointsMaterial).onBeforeCompile = (s) => {
      s.vertexShader = 'attribute float size;\n' + s.vertexShader.replace('uniform float size;', '')
    }
    this.flakes = points(FLAKES, 0.055, 0.75)
    const f = this.flakes.geometry.attributes.position
    for (let i = 0; i < FLAKES; i++) f.setXYZ(i, (Math.random() - 0.5) * 16, Math.random() * 7, -Math.random() * 32 + 4)

    const glow = (color: string, opacity: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, depthTest: false, side: THREE.DoubleSide })
    this.arrow = new THREE.Mesh(new THREE.BufferGeometry(), glow('#ffe9b8', 0.85))
    this.band = new THREE.Mesh(new THREE.BufferGeometry(), glow('#ffe9b8', 0.34))
    this.trail = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: '#dcecff', transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide }))
    this.trail.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL * 6), 3))
    this.trail.geometry.setIndex(Array.from({ length: (TRAIL - 1) * 6 }, (_, i) => Math.floor(i / 6) * 2 + [0, 1, 2, 1, 3, 2][i % 6]))
    for (const m of [this.arrow, this.band, this.trail]) {
      m.frustumCulled = false
      m.visible = false
      m.renderOrder = 3
      this.scene.add(m)
    }
    this.trail.renderOrder = 1
    this.resize()
  }
  private soft() {
    const c = document.createElement('canvas')
    c.width = c.height = 32
    const x = c.getContext('2d')!, b = x.createRadialGradient(16, 16, 0, 16, 16, 16)
    b.addColorStop(0, 'rgba(255,255,255,1)')
    b.addColorStop(0.4, 'rgba(255,255,255,.7)')
    b.addColorStop(1, 'rgba(255,255,255,0)')
    x.fillStyle = b
    x.fillRect(0, 0, 32, 32)
    return new THREE.CanvasTexture(c)
  }

  resize = () => {
    const w = this.canvas.clientWidth || 1, h = this.canvas.clientHeight || 1
    this.r.setPixelRatio(Math.min(devicePixelRatio, 2) * LEVELS[this.adapt.level])
    this.r.setSize(w, h, false)
    this.cam.aspect = w / h
    this.cam.updateProjectionMatrix()
  }

  // ---------- told from outside ----------

  things(list: Thing[]) {
    const seen = new Set<string>()
    for (const t of list) {
      seen.add(t.key)
      let p = this.pieces.get(t.key)
      if (!p) {
        const d = t.kind === 'duck' ? duck() : null, o = d ? d.o : t.kind === 'daube' ? daube() : stock(t.side), twin = o.clone()
        const s = new THREE.Mesh(this.flat, this.shadeMat)
        s.scale.setScalar(t.kind === 'daube' ? 0.34 : 0.56)
        s.renderOrder = 2
        this.scene.add(o, twin, s)
        this.pieces.set(t.key, (p = { o, twin, shade: s, wings: d?.wings }))
      }
      const h = topAt(this.rink, t.x, t.y), g = t.gone ?? 0
      let { x, y } = t, up = h
      if (g && t.kind === 'duck') {
        // Up and away, over the trees.
        up += g * 1.7
        x += (t.vx ?? 0) * 0.2 * g + g * g * 1.1
        y += g * 2.2 + g * g
        p.wings?.forEach((w, i) => (w.rotation.z = (i ? -1 : 1) * (Math.sin(this.t * 34) * 0.9)))
        p.o.rotation.y = -0.5
      } else {
        if (g) {
          // Ploughs into the snow and is stuck there.
          const slip = (1 - Math.exp(-g * 5)) / 9
          x += (t.vx ?? 0) * slip
          y += (t.vy ?? 0) * slip
          up += 0.05 - Math.min(0.1, g * 0.2)
          p.o.rotation.x = -Math.min(0.45, g * 1.6)
        }
        p.o.rotation.y = t.kind === 'duck' ? 2.4 + Math.sin(this.t * 0.5) * 0.4 : t.turn
        if (t.kind === 'duck') p.o.position.y = h
      }
      p.o.position.set(x, up, -y)
      p.o.visible = !(g > 2.6)
      p.twin.position.set(x, 2 * h - up, -y)
      p.twin.rotation.copy(p.o.rotation)
      p.twin.rotation.x *= -1
      p.twin.scale.y = -1
      p.twin.visible = !g
      p.shade.position.set(x, h + 0.006, -y)
      p.shade.visible = !g
    }
    for (const [k, p] of this.pieces) if (!seen.has(k)) this.scene.remove(p.o, p.twin, p.shade), this.pieces.delete(k)
  }

  /** Direction and reach of what somebody is about to do. */
  aim(a: { tan: number; near: number; far: number; side: number; mine: boolean } | null) {
    this.arrow.visible = this.band.visible = !!a
    if (!a) return
    const l = Math.sqrt(1 + a.tan * a.tan), dx = a.tan / l, dy = 1 / l
    const strip = (m: THREE.Mesh, cuts: [number, number, number, number][]) => {
      const v: number[] = [], idx: number[] = []
      for (const [d0, d1, w0, w1] of cuts) {
        const n = Math.max(1, Math.ceil((d1 - d0) / 0.7))
        for (let i = 0; i < n; i++) {
          const o = v.length / 3
          for (const u of [i / n, (i + 1) / n]) {
            const d = d0 + (d1 - d0) * u, w = w0 + (w1 - w0) * u, x = dx * d, y = dy * d
            for (const s of [-1, 1]) v.push(x + s * dy * w, topAt(this.rink, x, y) + 0.02, -(y - s * dx * w))
          }
          idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2)
        }
      }
      m.geometry.dispose()
      m.geometry = new THREE.BufferGeometry()
      m.geometry.setAttribute('position', new THREE.Float32BufferAttribute(v, 3))
      m.geometry.setIndex(idx)
    }
    // The line stops long before the house: how it goes on there is for the eye to tell.
    strip(this.arrow, [...Array.from({ length: 7 }, (_, i): [number, number, number, number] => [0.4 + i * 0.95, 0.95 + i * 0.95, 0.03, 0.03]), [7.05, 7.6, 0.17, 0]])
    strip(this.band, [[a.near, a.far, 0.42, 0.42]])
    for (const m of [this.arrow, this.band]) {
      const mat = m.material as THREE.MeshBasicMaterial
      mat.color.set(a.mine ? '#ffe9b8' : SIDES[a.side].c)
      mat.opacity = m === this.arrow ? (a.mine ? 0.9 : 0.6) : a.mine ? 0.34 : 0.3
    }
  }

  sweeps(list: { key: string; x: number; y: number }[]) {
    for (const s of list) {
      if (this.strips.has(s.key)) continue
      const n = 14, g = new THREE.PlaneGeometry(SWEEP.rx * 2, SWEEP.ry * 2, 4, n).rotateX(-Math.PI / 2), p = g.attributes.position
      for (let i = 0; i < p.count; i++) p.setY(i, topAt(this.rink, s.x + p.getX(i), s.y - p.getZ(i)) + 0.012)
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: this.gloss(), transparent: true, opacity: 0, depthWrite: false }))
      m.position.set(s.x, 0, -s.y)
      m.renderOrder = 1
      const b = broom()
      this.scene.add(m, b)
      this.strips.set(s.key, { m, broom: b, t: 0 })
    }
    for (const [k, s] of this.strips) if (!list.some((x) => x.key === k)) {
      s.m.geometry.dispose()
      this.scene.remove(s.m, s.broom)
      this.strips.delete(k)
    }
  }
  private glossTex: THREE.Texture | null = null
  private gloss() {
    if (this.glossTex) return this.glossTex
    const c = document.createElement('canvas')
    c.width = 64
    c.height = 200
    const x = c.getContext('2d')!
    x.beginPath()
    x.ellipse(32, 100, 31, 99, 0, 0, 7)
    x.clip()
    x.fillStyle = 'rgba(150,214,255,.5)'
    x.fillRect(0, 0, 64, 200)
    x.strokeStyle = 'rgba(240,250,255,.8)'
    x.lineWidth = 2
    for (let i = 0; i < 12; i++) x.beginPath(), x.moveTo(-6, i * 18 - 6), x.quadraticCurveTo(32, i * 18 + 16, 70, i * 18 - 6), x.stroke()
    return (this.glossTex = new THREE.CanvasTexture(c))
  }

  /** Lines from the Daube to the Stöcke that count. */
  measure(from: Point, to: { x: number; y: number; side: number }[]) {
    for (const r of this.rays) this.scene.remove(r), r.geometry.dispose()
    this.rays = to.map((p) => {
      const d = Math.hypot(p.x - from.x, p.y - from.y), m = new THREE.Mesh(new THREE.PlaneGeometry(0.035, Math.max(0.01, d)).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff3d2', depthTest: false }))
      m.position.set((p.x + from.x) / 2, topAt(this.rink, from.x, from.y) + 0.12, -(p.y + from.y) / 2)
      m.rotation.y = -Math.atan2(p.x - from.x, p.y - from.y)
      m.renderOrder = 4
      this.scene.add(m)
      return m
    })
  }

  follow(p: Point) {
    const last = this.track.at(-1)
    if (last && Math.hypot(p.x - last.x, p.y - last.y) < 0.09) return
    if (this.track.length < TRAIL) this.track.push({ x: p.x, y: p.y })
    const a = this.trail.geometry.attributes.position as THREE.BufferAttribute, n = this.track.length
    for (let i = Math.max(0, n - 2); i < n; i++) {
      const q = this.track[i], b = this.track[Math.min(n - 1, i + 1)], c = this.track[Math.max(0, i - 1)], l = Math.hypot(b.x - c.x, b.y - c.y) || 1
      const ox = ((b.y - c.y) / l) * 0.022, oy = (-(b.x - c.x) / l) * 0.022, h = topAt(this.rink, q.x, q.y) + 0.008
      a.setXYZ(i * 2, q.x - ox, h, -(q.y - oy))
      a.setXYZ(i * 2 + 1, q.x + ox, h, -(q.y + oy))
    }
    a.needsUpdate = true
    this.trail.geometry.setDrawRange(0, Math.max(0, n - 1) * 6)
    this.trail.visible = n > 1
  }
  clearTrail() {
    this.track = []
    this.trail.visible = false
  }

  /** Chips of ice, or snow. */
  spray(p: Point, n: number, v: number, soft = false) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 7, s = v * (0.3 + Math.random())
      this.bit({ x: p.x, y: topAt(this.rink, p.x, p.y) + 0.06, z: -p.y, vx: Math.cos(a) * s, vy: (soft ? 1.6 : 1) * (0.5 + Math.random() * v * 0.7), vz: Math.sin(a) * s, life: 0.5 + Math.random() * 0.5, full: 1, size: soft ? 0.24 : 0.08, fall: 6 })
    }
  }
  private bit(b: Bit) {
    b.full = b.life
    if (this.bits.length >= BITS) this.bits.shift()
    this.bits.push(b)
  }
  bump(v: number) {
    if (!this.calm) this.jolt = Math.min(0.05, this.jolt + v * 0.008)
  }
  hooray(s = 1.6) {
    this.cheer = Math.max(this.cheer, s)
  }

  // ---------- asked from outside ----------

  /** Point on the ice under the finger. */
  pick(px: number, py: number): Point | null {
    const b = this.canvas.getBoundingClientRect(), ray = new THREE.Raycaster()
    ray.setFromCamera(new THREE.Vector2(((px - b.left) / b.width) * 2 - 1, 1 - ((py - b.top) / b.height) * 2), this.cam)
    const hit = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3())
    return hit && { x: hit.x, y: -hit.z }
  }
  project(p: Point, up = 0) {
    const v = new THREE.Vector3(p.x, topAt(this.rink, p.x, p.y) + up, -p.y).project(this.cam)
    return { x: ((v.x + 1) / 2) * this.canvas.clientWidth, y: ((1 - v.y) / 2) * this.canvas.clientHeight, seen: v.z < 1 }
  }

  private place(dt: number) {
    const { shot, focus: f } = this, tall = this.cam.aspect < 0.8, at = new THREE.Vector3(), eye = new THREE.Vector3()
    let quick = 3
    if (shot === 'throw') at.set(0, 2.15 - this.pulled * 0.35, 4.5 + this.pulled * 0.5), eye.set(0, 0, -4.4)
    else if (shot === 'slide') {
      const y = Math.min(f.y, CROSS + 0.5), u = Math.max(0, Math.min(1, (y - 9) / 9))
      at.set(f.x * 0.5, 2.1 + u * 1.9, -(y - 4.6 - u * 2.2)), eye.set(f.x * 0.75, 0, -(y + 3.2 - u * 1.6))
      quick = 5
    } else if (shot === 'count') at.set(f.x * 0.9, tall ? 6.2 : 5, -(f.y - 2.6)), eye.set(f.x * 0.9, 0, -(f.y + (tall ? -0.35 : 0)))
    else if (shot === 'over') at.set(Math.sin(this.t * 0.12) * 1.6, 2.3, -(CROSS - 7)), eye.set(0.4, 1.5, -(CROSS + 6))
    else at.set(0, 3.7, -(CROSS - 10)), eye.set(0, 0, -(CROSS - 0.6))
    const k = 1 - Math.exp(-dt * quick)
    this.at.lerp(at, k)
    this.eye.lerp(eye, k)
    this.jolt *= Math.exp(-dt * 9)
    this.cam.position.copy(this.at)
    this.cam.position.x += (Math.random() - 0.5) * this.jolt * 2
    this.cam.position.y += (Math.random() - 0.5) * this.jolt * 2
    this.cam.lookAt(this.eye)
  }
  /** Without the ride there, e.g. after a reload. */
  jump() {
    this.place(10)
  }

  frame(dt: number) {
    this.t += dt
    // Over: fewer pictures on purpose, not because it is slow.
    if (this.shot !== 'over' && this.adapt.frame(dt)) this.resize()
    this.place(dt)
    const { t, world, wind } = this
    this.cheer = Math.max(0, this.cheer - dt)
    world.crowd.forEach((o, i) => (o.position.y = this.cheer && !this.calm ? Math.abs(Math.sin(t * 9 + i * 1.7)) * 0.16 * Math.min(1, this.cheer) : 0))
    // Breath in the cold, and what steams.
    if (!this.calm) {
      if (Math.random() < dt * 5) {
        const [x, y, z] = world.heads[Math.floor(Math.random() * world.heads.length)]
        for (let i = 0; i < 3; i++) this.bit({ x, y, z: z + i * 0.05, vx: wind * 0.5, vy: 0.14 + i * 0.03, vz: 0.22, life: 1.5, full: 1, size: 0.2 + i * 0.07, fall: 0 })
      }
      if (Math.random() < dt * 7) for (const [x, y, z] of world.steam) this.bit({ x: x + (Math.random() - 0.5) * 0.3, y, z, vx: wind * 0.6, vy: 0.5, vz: 0, life: 2.4, full: 1, size: y > 5 ? 1.5 : 0.34, fall: 0 })
    }
    const p = this.dust.geometry.attributes.position as THREE.BufferAttribute, z = this.dust.geometry.attributes.size as THREE.BufferAttribute
    this.bits = this.bits.filter((b) => (b.life -= dt) > 0)
    for (let i = 0; i < BITS; i++) {
      const b = this.bits[i]
      if (!b) {
        z.setX(i, 0)
        continue
      }
      b.vy -= b.fall * dt
      b.x += b.vx * dt
      b.y = Math.max(0.02, b.y + b.vy * dt)
      b.z += b.vz * dt
      const u = b.life / b.full
      p.setXYZ(i, b.x, b.y, b.z)
      z.setX(i, b.fall ? b.size * u : b.size * (1.6 - u) * Math.min(1, u * 1.6) * 0.8)
    }
    p.needsUpdate = z.needsUpdate = true
    const f = this.flakes.geometry.attributes.position as THREE.BufferAttribute, blow = wind * 2.6
    if (!this.calm) {
      for (let i = 0; i < FLAKES; i++) {
        let x = f.getX(i) + (blow + Math.sin(t + i) * 0.25) * dt, y = f.getY(i) - (0.55 + (i % 5) * 0.09) * dt
        if (y < 0) y += 7
        if (x < -8) x += 16
        if (x > 8) x -= 16
        f.setX(i, x)
        f.setY(i, y)
      }
      f.needsUpdate = true
      this.flakes.position.z = Math.min(0, this.at.z - 4)
    }
    for (const [i, cloth] of world.flags.entries()) {
      cloth.rotation.y = wind >= 0 ? 0 : Math.PI
      cloth.rotation.z = -1.35 * (1 - Math.min(1, Math.abs(wind) * 1.5)) + Math.sin(t * 7 + i) * 0.08 * Math.abs(wind)
    }
    for (const s of this.strips.values()) {
      s.t += dt
      ;(s.m.material as THREE.MeshBasicMaterial).opacity = Math.min(0.95, s.t * 1.6)
      const u = Math.min(1, s.t / 0.9), on = s.t < 1.1
      s.broom.visible = on
      if (on) {
        const { x, z: sz } = s.m.position
        s.broom.position.set(x + Math.sin(s.t * 20) * 0.22, topAt(this.rink, x, -sz), sz + SWEEP.ry * (1 - 2 * u))
        s.broom.rotation.set(0.35, 0, Math.sin(s.t * 20) * -0.4)
        if (Math.random() < 0.5) this.bit({ x, y: 0.05, z: s.broom.position.z, vx: Math.sin(s.t * 20) * 1.4, vy: 0.6, vz: -0.3, life: 0.4, full: 1, size: 0.13, fall: 4 })
      }
    }
    this.r.render(this.scene, this.cam)
  }

  get cost() {
    const { calls, triangles } = this.r.info.render
    return { calls, triangles }
  }
  dispose() {
    this.world.dispose()
    this.r.dispose()
  }
}

// ---------- the map ----------

/** The house from above, small, with what counts. Also stands in for the picture where there is no WebGL. */
export function drawMap(c: HTMLCanvasElement, rink: Rink, y0: number, things: Thing[], aim: { tan: number; near: number; far: number; side: number } | null, sweeps: Point[]) {
  const dpr = Math.min(3, devicePixelRatio || 1), W = c.clientWidth, H = c.clientHeight
  if (!W || !H) return
  if (c.width !== Math.round(W * dpr)) (c.width = Math.round(W * dpr)), (c.height = Math.round(H * dpr))
  const g = c.getContext('2d')
  if (!g) return
  const k = Math.min(W / (rink.half * 2 + 0.3), H / (rink.end - y0 + 0.2))
  g.setTransform(dpr * k, 0, 0, -dpr * k, (dpr * W) / 2, dpr * (H / 2 + ((rink.end + y0) / 2) * k))
  g.clearRect(-50, -10, 100, 100)
  const h = rink.half
  g.fillStyle = '#d5e0f2'
  g.fillRect(-20, -5, 40, 60)
  g.fillStyle = '#24508a'
  g.fillRect(-h, -3, h * 2, rink.end + 3)
  g.save()
  g.beginPath()
  g.rect(-h, -3, h * 2, rink.end + 3)
  g.clip()
  const oval = (x: number, y: number, rx: number, ry: number) => (g.beginPath(), g.ellipse(x, y, rx, ry, 0, 0, 7))
  for (const p of rink.patches) (g.fillStyle = p.k < 1 ? '#c98d30' : '#b9cbe6'), oval(p.x, p.y, p.rx, p.ry), g.fill()
  for (const b of rink.bumps) (g.fillStyle = b.h > 0 ? 'rgba(170,208,250,.4)' : 'rgba(6,18,48,.45)'), oval(b.x, b.y, b.r * 0.8, b.r * 0.8), g.fill()
  g.fillStyle = 'rgba(170,215,250,.28)'
  g.fillRect(-1.5, 17, 3, 6)
  g.strokeStyle = '#f6ead0'
  g.lineWidth = 0.06
  g.strokeRect(-1.5, 17, 3, 6)
  g.strokeStyle = 'rgba(246,234,208,.5)'
  g.lineWidth = 0.03
  for (const d of [0.6, 1.2]) oval(0, CROSS, d, d), g.stroke()
  for (const s of sweeps) (g.fillStyle = 'rgba(214,240,255,.75)'), oval(s.x, s.y, SWEEP.rx, SWEEP.ry), g.fill()
  if (aim) {
    const l = Math.sqrt(1 + aim.tan * aim.tan), at = (d: number) => [(aim.tan / l) * d, d / l] as const
    g.lineCap = 'butt'
    g.strokeStyle = 'rgba(255,233,184,.6)'
    g.lineWidth = 0.8
    g.beginPath()
    g.moveTo(...at(aim.near))
    g.lineTo(...at(aim.far))
    g.stroke()
  }
  for (const p of rink.posts) (g.fillStyle = '#b5553a'), oval(p.x, p.y, p.r, p.r), g.fill()
  const daube = things.find((t) => t.kind === 'daube')
  for (const t of things) {
    if (t.gone !== undefined || t === daube) continue
    if (t.kind === 'duck') (g.fillStyle = '#e9c36a'), oval(t.x, t.y, 0.14, 0.14), g.fill()
    else {
      // On the blue of the map, blue has to be lighter.
      g.fillStyle = t.side ? SIDES[t.side].c : '#6fb0ff'
      g.strokeStyle = '#f6ead0'
      g.lineWidth = 0.055
      oval(t.x, t.y, STOCK_R + 0.02, STOCK_R + 0.02)
      g.fill()
      g.stroke()
    }
  }
  if (daube && daube.gone === undefined) {
    // The only thing with corners.
    const box = (r: number, c: string) => ((g.fillStyle = c), g.fillRect(daube.x - r, daube.y - r, r * 2, r * 2))
    box(DAUBE_R + 0.09, '#22243a')
    box(DAUBE_R + 0.05, '#fff3d2')
    box(DAUBE_R - 0.03, '#d6503c')
  }
  g.restore()
}
