// Shared scaffolding for the kart mockups: track ribbon, autopilot pack, chase
// camera, HUD and the Race / Drivers / Items / Track views. Not game code.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.186.1/build/three.module.min.js'
export { THREE }

const V3 = THREE.Vector3
export const TAU = Math.PI * 2
export const rng = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }

// ---------- small modelling helpers ----------
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d)
export const cyl = (rt, rb, h, n = 16, open = false) => new THREE.CylinderGeometry(rt, rb, h, n, 1, open)
export const sph = (r, n = 16, m = 12) => new THREE.SphereGeometry(r, n, m)
export const cone = (r, h, n = 12) => new THREE.ConeGeometry(r, h, n)
export const torus = (r, t, n = 8, m = 24, arc = TAU) => new THREE.TorusGeometry(r, t, n, m, arc)
export const lathe = (pts, n = 24) => new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), n)
export const tube = (pts, r, n = 60, closed = false) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new V3(...p)), closed), n, r, 8, closed)
/** Canvas textures need the web font before they are drawn; give up after 2.5 s and use the fallback. */
export const font = (f) => Promise.race([document.fonts.load(f, 'A1?'), new Promise((r) => setTimeout(r, 2500))]).catch(() => {})
export function shape(pts) {
  const s = new THREE.Shape()
  pts.forEach((p, i) => (i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1])))
  return s
}
export const slab = (s, d, bevel = 0) =>
  new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 14 })
/** Rounded box centred on the origin. */
export function rbox(w, h, d, r = 0.1) {
  const x = w / 2 - r, y = h / 2 - r, q = Math.min(r, x, y) * 0.9
  const s = new THREE.Shape()
  s.moveTo(-x + q, -y); s.lineTo(x - q, -y); s.quadraticCurveTo(x, -y, x, -y + q)
  s.lineTo(x, y - q); s.quadraticCurveTo(x, y, x - q, y); s.lineTo(-x + q, y)
  s.quadraticCurveTo(-x, y, -x, y - q); s.lineTo(-x, -y + q); s.quadraticCurveTo(-x, -y, -x + q, -y)
  const g = slab(s, d - 2 * r, r); g.translate(0, 0, -(d - 2 * r) / 2); return g
}
/** Add a mesh to a parent. */
export function M(parent, geo, mat, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) {
  const m = new THREE.Mesh(geo, mat)
  m.position.set(...p); m.rotation.set(...r); typeof s === 'number' ? m.scale.setScalar(s) : m.scale.set(...s)
  m.castShadow = m.receiveShadow = true
  parent.add(m); return m
}
export const G = (parent, p = [0, 0, 0], r = [0, 0, 0]) => {
  const g = new THREE.Group(); g.position.set(...p); g.rotation.set(...r); parent?.add(g); return g
}
export function canvasTex(w, h, draw, rep) {
  const c = document.createElement('canvas'); c.width = w; c.height = h
  draw(c.getContext('2d'), w, h)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep) }
  return t
}
/** Many copies of a list of [geometry, material] at given transforms [x,y,z,scale,yaw]. */
export function instances(scene, parts, spots, shadow = true) {
  const o = new THREE.Object3D()
  return parts.map(([geo, mat]) => {
    const im = new THREE.InstancedMesh(geo, mat, spots.length)
    spots.forEach(([x, y, z, s = 1, yaw = 0], i) => {
      o.position.set(x, y, z); o.scale.setScalar(s); o.rotation.set(0, yaw, 0); o.updateMatrix(); im.setMatrixAt(i, o.matrix)
    })
    im.castShadow = shadow; im.receiveShadow = shadow; im.frustumCulled = false
    scene.add(im); return im
  })
}

/** Merge a finished model into one mesh per material. Groups with userData.live keep moving on their own. */
export function bake(root) {
  root.updateMatrixWorld(true)
  const inv = root.matrixWorld.clone().invert(), by = new Map(), drop = []
  const walk = (o) => {
    for (const c of o.children) {
      if (c.userData.live) { bake(c); continue }
      if (c.isMesh && !c.isInstancedMesh && !Array.isArray(c.material)) { (by.get(c.material) ?? by.set(c.material, []).get(c.material)).push(c); drop.push(c) }
      walk(c)
    }
  }
  walk(root)
  for (const [mat, list] of by) {
    const parts = list.map((m) => { const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); return g.applyMatrix4(inv.clone().multiply(m.matrixWorld)) })
    const n = parts.reduce((a, g) => a + g.attributes.position.count, 0), out = new THREE.BufferGeometry()
    for (const [k, d] of [['position', 3], ['normal', 3], ['uv', 2]]) { const a = new Float32Array(n * d); let i = 0; for (const g of parts) { if (g.attributes[k]) a.set(g.attributes[k].array, i); i += g.attributes.position.count * d } out.setAttribute(k, new THREE.BufferAttribute(a, d)) }
    const m = new THREE.Mesh(out, mat); m.castShadow = m.receiveShadow = true; m.userData.baked = true; root.add(m)
  }
  drop.forEach((m) => m.removeFromParent()); return root
}

// ---------- track ----------
export class Track {
  constructor(points, half) {
    this.half = half
    const c = new THREE.CatmullRomCurve3(points.map((p) => new V3(...p)), true, 'centripetal')
    c.arcLengthDivisions = 2000
    this.len = c.getLength(); this.n = 900
    this.p = Array.from({ length: this.n }, (_, i) => c.getPointAt(i / this.n))
    const up = new V3(0, 1, 0), at = (a, i) => a[(i + this.n) % this.n]
    this.t = this.p.map((_, i) => at(this.p, i + 1).clone().sub(at(this.p, i - 1)).normalize())
    this.r = this.t.map((t) => t.clone().cross(up).normalize())
    const raw = this.t.map((_, i) => { const a = at(this.t, i - 4), b = at(this.t, i + 4); return Math.atan2(a.x * b.z - a.z * b.x, a.x * b.x + a.z * b.z) / (8 * this.len / this.n) })
    this.k = raw.map((_, i) => { let s = 0; for (let j = -12; j <= 12; j++) s += at(raw, i + j); return s / 25 })
  }
  at(s) {
    const f = (((s / this.len) % 1) + 1) % 1 * this.n, i = Math.floor(f) % this.n, j = (i + 1) % this.n, u = f - Math.floor(f)
    return { p: this.p[i].clone().lerp(this.p[j], u), t: this.t[i].clone().lerp(this.t[j], u).normalize(), r: this.r[i].clone().lerp(this.r[j], u).normalize(), k: this.k[i] + (this.k[j] - this.k[i]) * u }
  }
  place(o, s, lat = 0, y = 0, yaw = 0, flat = true) {
    const a = this.at(s); if (flat) { a.t.y = 0; a.t.normalize() }
    o.position.copy(a.p).addScaledVector(a.r, lat); o.position.y += y
    o.lookAt(o.position.clone().add(a.t)); o.rotateY(yaw); return a
  }
  /** Strip between two lateral offsets (numbers or fn(i)). u runs across, v along in metres / vLen. */
  ribbon(a, b, y = 0, vLen = 10, from = 0, to = 1) {
    const pos = [], uv = [], idx = [], i0 = Math.round(from * this.n), i1 = Math.round(to * this.n)
    const f = (x, i) => (typeof x === 'function' ? x(i % this.n, this) : x)
    for (let i = i0; i <= i1; i++) {
      const j = i % this.n, p = this.p[j], r = this.r[j]
      for (const [l, u] of [[f(a, i), 0], [f(b, i), 1]]) {
        const yy = typeof y === 'function' ? y(u, i) : y
        pos.push(p.x + r.x * l, p.y + yy, p.z + r.z * l); uv.push(u, (i / this.n) * Math.round(this.len / vLen))
      }
      if (i < i1) { const q = (i - i0) * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2) }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    g.setIndex(idx); g.computeVertexNormals(); return g
  }
  near(x, z) {
    let d = 1e9, y = 0, k = 0
    for (let i = 0; i < this.n; i += 3) { const p = this.p[i], q = (p.x - x) ** 2 + (p.z - z) ** 2; if (q < d) { d = q; y = p.y; k = i } }
    return { d: Math.sqrt(d), y, i: k }
  }
  /** Random spots beside the road. ok(x,z,near) may veto. */
  scatter(rnd, count, min, max, ok = () => true, tries = 40) {
    const out = []
    for (let q = 0; q < count * tries && out.length < count; q++) {
      const p = this.p[Math.floor(rnd() * this.n)], a = rnd() * TAU, d = min + rnd() * (max - min)
      const x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d, nr = this.near(x, z)
      if (nr.d >= min && ok(x, z, nr)) out.push([x, nr.y, z, nr.d])
    }
    return out
  }
}

/** Ground mesh that meets the road at its height and follows height(x,z) away from it. */
export function terrain(track, size, seg, height, color, mat, sink = 0.12) {
  const g = new THREE.PlaneGeometry(size, size, seg, seg); g.rotateX(-Math.PI / 2)
  const p = g.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color(), H = []
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), nr = track.near(x, z), w = smooth(track.half + 3, track.half + 34, nr.d)
    const y = (nr.y - sink) * (1 - w) + height(x, z, nr) * w
    p.setY(i, y); H.push(y); color(c, x, y, z, nr); col.set([c.r, c.g, c.b], i * 3)
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals()
  const mesh = new THREE.Mesh(g, mat); mesh.receiveShadow = true
  const at = (x, z) => {
    const fx = clamp((x / size + 0.5) * seg, 0, seg - 1.001), fz = clamp((z / size + 0.5) * seg, 0, seg - 1.001)
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, h = (a, b) => H[b * (seg + 1) + a]
    return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v
  }
  return { mesh, at }
}

class Puffs {
  constructor(scene, geo, mat, n = 90) {
    this.im = new THREE.InstancedMesh(geo, mat, n); this.im.frustumCulled = false; this.a = Array.from({ length: n }, () => ({ life: 0 })); this.i = 0; this.o = new THREE.Object3D(); scene.add(this.im)
  }
  emit(p, v, size, life = 0.7) { Object.assign(this.a[this.i++ % this.a.length], { p: p.clone(), v, size, life, max: life }) }
  tick(dt) {
    this.a.forEach((q, i) => {
      if (q.life > 0) { q.life -= dt; q.p.addScaledVector(q.v, dt); q.v.y -= dt * 1.5; const f = Math.max(0, q.life / q.max); this.o.position.copy(q.p); this.o.scale.setScalar(q.size * Math.sin(Math.min(1, f * 1.15) * Math.PI * 0.86 + 0.05)); this.o.rotation.set(f * 5, i, f * 3) } else this.o.scale.setScalar(0)
      this.o.updateMatrix(); this.im.setMatrixAt(i, this.o.matrix)
    }); this.im.instanceMatrix.needsUpdate = true
  }
}

// ---------- the demo shell ----------
const NAMES = ['You', 'Vroni', 'Sepp', 'Resi', 'Toni', 'Kathi']
const ORD = ['', 'st', 'nd', 'rd', 'th', 'th', 'th']

/**
 * theme: { title, track, half, build(scene, track) -> {tick?, landmarks}, drivers, items, karts light setup,
 *          gauge(el) -> (v, t) => void, puff: [geo, mat], cam, start, speed, projectile }
 */
export function run(theme) {
  const q = new URLSearchParams(location.search)
  if (q.has('clean')) document.body.dataset.clean = q.get('clean')
  const canvas = document.createElement('canvas'); canvas.id = 'gl'; document.body.prepend(canvas)
  const R = new THREE.WebGLRenderer({ canvas, antialias: true })
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap
  R.toneMapping = theme.toneMapping ?? THREE.ACESFilmicToneMapping; R.toneMappingExposure = theme.exposure ?? 1
  const dpr = Math.min(devicePixelRatio, 2); R.setPixelRatio(dpr)

  const scene = new THREE.Scene(), track = new Track(theme.track, theme.half)
  const stage = new THREE.Scene()
  theme.light?.(scene, stage, R)
  const world = theme.build(scene, track)
  const puffs = new Puffs(scene, ...theme.puff)

  // --- racers
  const lanes = [0, -3.1, 2.7, 3.2, -1.6, -3.4], gaps = [0, 9.5, 17, 28, -9, -15]
  const racers = theme.drivers.map((d, i) => {
    const m = bake(d.make()); scene.add(m); const tag = document.createElement('span')
    tag.className = 'tag'; tag.textContent = NAMES[i]; tag.style.setProperty('--c', d.color); if (i) document.getElementById('tags').append(tag)
    return { m, d, tag, lane: lanes[i], gap: gaps[i], s: 0, yaw: 0 }
  })
  // --- lit shelf used by the Drivers and Items pages and the item slot
  const cells = []
  const cell = (el, make, scale = 1, back) => { const o = bake(make()), g = G(stage); g.add(o); g.visible = false; g.scale.setScalar(scale); if (back) { M(stage, new THREE.CircleGeometry(theme.slotR ?? 1.2, 40), new THREE.MeshBasicMaterial({ color: back }), [0, 0, -1.6]).visible = false } cells.push({ el, g, o, back: back && stage.children.at(-1) }) }

  document.body.insertAdjacentHTML('beforeend', `
    <header class="bar"><a class="back" href="index.html">All concepts</a><h1>${theme.title}</h1>
      <nav>${['race', 'drivers', 'items', 'track'].map((v) => `<button data-v="${v}">${v[0].toUpperCase() + v.slice(1)}</button>`).join('')}</nav></header>
    <div class="hud">
      <div class="place"><b>3</b><sup>rd</sup></div>
      <div class="lap"><span>Lap <b>2</b>/3</span><time>1:12.4</time></div>
      <canvas class="map" width="300" height="300"></canvas>
      <div class="slot" aria-label="Item"></div>
      <div class="gauge"></div>
      <ol class="board"></ol>
      <div class="touch"><div class="steer"><i></i></div><div class="btns"><span class="b-item">Item</span><span class="b-drift">Drift</span></div></div>
      <p class="keys"><kbd>←</kbd><kbd>→</kbd> steer <kbd>Shift</kbd> drift <kbd>Space</kbd> item</p>
    </div>
    <section class="page" id="p-drivers"><p class="lead">${theme.driversLead}</p><div class="grid">${theme.drivers.map((d) => `<figure><div class="pic"></div><figcaption><b>${d.name}</b><span>${d.ride}</span><p>${d.note}</p></figcaption></figure>`).join('')}</div></section>
    <section class="page" id="p-items"><p class="lead">${theme.itemsLead}</p><div class="grid">${theme.items.map((d) => `<figure><div class="pic"></div><figcaption><b>${d.name}</b><p>${d.note}</p></figcaption></figure>`).join('')}</div></section>
    <div class="marks"></div>`)
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)]
  theme.drivers.forEach((d, i) => cell($$('#p-drivers .pic')[i], d.make))
  theme.items.forEach((d, i) => cell($$('#p-items .pic')[i], d.make, 1.25))
  cell($('.slot'), theme.items[theme.held ?? 0].make, 1.25, theme.slotBg)
  const gauge = theme.gauge($('.gauge'))
  const marks = world.landmarks.map((l) => { const e = document.createElement('span'); e.innerHTML = `<b>${l.name}</b>${l.note}`; $('.marks').append(e); return { e, ...l, pos: l.pos ?? track.at(l.f * track.len).p } })

  let view = 'race'
  const show = (v) => { if (!['race', 'drivers', 'items', 'track'].includes(v)) v = 'race'; view = v; document.body.dataset.view = v; $$('nav button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === v)); world.onView?.(v); $$('.page').forEach((p) => (p.scrollTop = 0)) }
  $$('nav button').forEach((b) => b.addEventListener('click', () => { history.replaceState(null, '', '#' + b.dataset.v); show(b.dataset.v) }))
  addEventListener('hashchange', () => show(location.hash.slice(1)))

  const cam = new THREE.PerspectiveCamera(60, 1, 0.1, 1400), shelfCam = new THREE.PerspectiveCamera(24, 1, 0.1, 60)
  const look = new V3(), camPos = new V3(); let camInit = false
  const size = () => { R.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix() }
  addEventListener('resize', size); size()

  // --- minimap
  const map = $('.map'), mx = map.getContext('2d'), css = getComputedStyle(document.documentElement)
  let [x0, x1, z0, z1] = [1e9, -1e9, 1e9, -1e9]
  track.p.forEach((p) => { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z) })
  const ms = 256 / Math.max(x1 - x0, z1 - z0), mp = (p) => [150 + (p.x - (x0 + x1) / 2) * ms, 150 + (p.z - (z0 + z1) / 2) * ms]
  const drawMap = () => {
    mx.clearRect(0, 0, 300, 300); mx.lineJoin = 'round'
    for (const [w, c] of [[24, '--map-edge'], [14, '--map-road']]) { mx.beginPath(); track.p.forEach((p, i) => i % 6 || mx[i ? 'lineTo' : 'moveTo'](...mp(p))); mx.closePath(); mx.lineWidth = w; mx.strokeStyle = css.getPropertyValue(c); mx.stroke() }
    ;[...racers].reverse().forEach((r) => { const [x, y] = mp(r.m.position); mx.beginPath(); mx.arc(x, y, r === racers[0] ? 15 : 10, 0, TAU); mx.fillStyle = r.d.color; mx.fill(); mx.lineWidth = r === racers[0] ? 5 : 3; mx.strokeStyle = css.getPropertyValue('--map-dot'); mx.stroke() })
  }

  const project = (e, p, c, max) => {
    const v = p.clone().project(c), d = p.distanceTo(c.position), ok = v.z < 1 && d < max && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1
    e.style.display = ok ? '' : 'none'
    if (ok) e.style.transform = `translate(-50%,-100%) translate(${((v.x + 1) / 2) * innerWidth}px,${((1 - v.y) / 2) * innerHeight}px)`
  }

  const step = (t, dt) => {
    const s0 = theme.start * track.len + t * theme.speed
    racers.forEach((r, i) => {
      r.s = s0 + r.gap + Math.sin(t * 0.31 + i * 2) * (i ? 2.6 : 0)
      const a = track.at(r.s), kk = clamp(a.k * 22, -0.55, 0.55)
      const lat = clamp(r.lane + Math.sin(t * 0.5 + i * 1.7) * 0.7 + kk * 2.4, -theme.half + 1.1, theme.half - 1.1)
      r.yaw += (-kk * 0.75 - r.yaw) * Math.min(1, dt * 5 + (dt === 0 ? 1 : 0))
      track.place(r.m, r.s, lat, theme.rideY ?? 0, r.yaw, false)
      const u = r.m.userData; u.spin = r.s / (u.wheelR ?? 0.36)
      u.wheels?.forEach((w) => (w.rotation.x = u.spin)); u.front?.forEach((w) => (w.rotation.y = kk * -0.5))
      if (u.body) { u.body.rotation.z = kk * 0.16; u.body.position.y = Math.abs(Math.sin(t * 11 + i)) * 0.035 }
      u.tick?.(t, r)
      if (dt && Math.abs(kk) > 0.17 && Math.random() < 0.7) puffs.emit(r.m.localToWorld(new V3(Math.random() < 0.5 ? 0.7 : -0.7, 0.15, -1)), new V3((Math.random() - 0.5) * 2, 1 + Math.random(), (Math.random() - 0.5) * 2), 0.16 + Math.random() * 0.24)
    })
    world.tick?.(t, dt, racers[0], racers)
  }

  let t = +(q.get('t') ?? 0), last = performance.now(), hudAt = 0
  step(t, 0); show(location.hash.slice(1))
  const frame = (now) => {
    const dt = q.has('still') ? 0 : Math.min(0.05, (now - last) / 1000); last = now; t += dt
    R.setScissorTest(false); R.setViewport(0, 0, innerWidth, innerHeight)
    const page = view === 'drivers' || view === 'items'
    if (!page) {
      step(t, dt); puffs.tick(dt)
      const me = racers[0], tall = innerWidth < innerHeight, c = theme.cam ?? {}
      if (view === 'race') {
        const a = track.at(me.s), fwd = track.at(me.s + 9), back = a.p.clone().addScaledVector(a.t, -(c.back ?? 6.6) - (tall ? 1.6 : 0)).lerp(track.at(me.s - 8).p, 0.35)
        const want = back.addScaledVector(a.r, 0).lerp(me.m.position.clone().addScaledVector(a.t, -(c.back ?? 6.6) - (tall ? 1.6 : 0)), 0.6); want.y = me.m.position.y + (c.up ?? 3.1) + (tall ? 0.6 : 0)
        const lk = me.m.position.clone().lerp(fwd.p, 0.55); lk.y = me.m.position.y + (c.look ?? 1.5)
        if (!camInit) { camPos.copy(want); look.copy(lk); camInit = true }
        const e = dt ? 1 - Math.exp(-dt * 7) : 1; camPos.lerp(want, e); look.lerp(lk, e)
        cam.position.copy(camPos); cam.lookAt(look); cam.fov = tall ? 74 : 58
      } else {
        const an = t * 0.05 + (theme.orbit ?? 0.5), rad = Math.max(x1 - x0, z1 - z0) * (tall ? 1.35 : 0.86), mid = new V3((x0 + x1) / 2, 0, (z0 + z1) / 2)
        cam.position.set(mid.x + Math.sin(an) * rad, rad * 0.72, mid.z + Math.cos(an) * rad); cam.lookAt(mid); cam.fov = 46; camInit = false
      }
      cam.updateProjectionMatrix(); cam.updateMatrixWorld()
      R.render(scene, cam)
      racers.forEach((r, i) => i && project(r.tag, r.m.position.clone().add(new V3(0, 2.75, 0)), cam, view === 'race' ? 46 : 0))
      marks.forEach((m) => project(m.e, m.pos.clone().add(new V3(0, m.h ?? 8, 0)), cam, view === 'track' ? 2000 : 0))
      if (now - hudAt > 90) {
        hudAt = now; drawMap()
        const ord = [...racers].sort((a, b) => b.s - a.s), pl = ord.indexOf(me) + 1, T = 72.4 + t
        $('.place b').textContent = pl; $('.place sup').textContent = ORD[pl]
        $('.lap time').textContent = `${Math.floor(T / 60)}:${(T % 60).toFixed(1).padStart(4, '0')}`
        $('.board').innerHTML = ord.map((r, i) => `<li class="${r === me ? 'me' : ''}" style="--c:${r.d.color}">${NAMES[racers.indexOf(r)]}<small>${r.d.name}</small></li>`).join('')
        const kk = track.at(me.s).k * 22; $('.steer i').style.setProperty('--x', clamp(kk * 60, -38, 38) + 'px')
        $('.b-drift').classList.toggle('on', Math.abs(kk) > 0.2)
        gauge(t, me)
      }
    } else { racers.forEach((r) => (r.tag.style.display = 'none')); marks.forEach((m) => (m.e.style.display = 'none')); R.setClearColor(css.getPropertyValue('--shelf').trim()); R.clear() }
    // shelf cells
    R.setScissorTest(true); const auto = R.autoClear; R.autoClear = false
    cells.forEach((c, i) => {
      const b = c.el.getBoundingClientRect(); if (!b.width || b.bottom < 0 || b.top > innerHeight) return
      const top = page ? $('.bar').offsetHeight : 0, y = innerHeight - b.bottom, h = Math.min(b.height, innerHeight - y - top); if (h <= 0) return
      cells.forEach((d) => { d.g.visible = d === c; if (d.back) d.back.visible = d === c }); c.g.rotation.y = q.has('still') ? 0.55 : 0.55 + Math.sin(t * 0.6 + i) * 0.55
      c.o.userData.tick?.(t, null)
      const drv = i < theme.drivers.length; shelfCam.aspect = b.width / b.height
      const need = drv ? 9.4 : 6.4, top3 = theme.shelfY ?? 1.48; shelfCam.position.set(0, drv ? top3 + 1.5 : c.back ? 0 : 1.5, need * Math.max(1, 1.0 / shelfCam.aspect)); shelfCam.lookAt(0, drv ? top3 : 0, 0); shelfCam.updateProjectionMatrix()
      R.setViewport(b.left, y, b.width, b.height); R.setScissor(b.left, y, b.width, h); R.clearDepth(); const sh = R.shadowMap.enabled; R.shadowMap.autoUpdate = false; R.render(stage, shelfCam); R.shadowMap.autoUpdate = sh
    })
    R.autoClear = auto
    window.__frames = (window.__frames ?? 0) + 1
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}
