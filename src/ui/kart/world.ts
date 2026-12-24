// The valley: road, meadows, village, barn, beer garden, castle and peaks.
import * as THREE from 'three'
import { BOXES, COURSE, FLOWERS, HALF, locate, RAMP, rampAt, spotAt, VERGE } from '../../game/kart/track'
import { bake, box, canvasTex, clamp, cone, cyl, DISPLAY, G, GLOW, L, lathe, live, M, rbox, rng, S, scatter, shape, slab, smooth, sph, type Spot3, TAU, TEX, torus, tube, type V } from './kit'
import { buildFlower, C, petals, wreath } from './models'

const FENCE = HALF + VERGE
export const at = (f: number, lat = 0) => spotAt(f * COURSE.len, lat)

/** Diamonds of the Bavarian flag. */
export const rauten = (rep?: V) =>
  canvasTex(
    128,
    128,
    (x) => {
      x.fillStyle = '#fbfaf2'
      x.fillRect(0, 0, 128, 128)
      x.fillStyle = '#2b78c5'
      for (let i = 0; i < 5; i++)
        for (let j = 0; j < 3; j++) {
          const cx = i * 32, cy = j * 64
          x.beginPath()
          x.moveTo(cx, cy - 32)
          x.lineTo(cx + 16, cy)
          x.lineTo(cx, cy + 32)
          x.lineTo(cx - 16, cy)
          x.fill()
        }
    },
    rep ? [rep[0], rep[1]] : undefined,
  )

function signTex(text: string, sub = '', bg = '#17417f', w = 1024, h = 192) {
  return canvasTex(w, h, (x) => {
    x.fillStyle = bg
    x.fillRect(0, 0, w, h)
    x.strokeStyle = '#f0b429'
    x.lineWidth = 10
    x.strokeRect(14, 14, w - 28, h - 28)
    x.fillStyle = '#fbfaf2'
    x.textAlign = 'center'
    x.textBaseline = 'middle'
    let size = sub ? h * 0.46 : h * 0.72
    x.font = `800 ${size}px ${DISPLAY}`
    size *= Math.min(1, (w - 90) / x.measureText(text).width)
    x.font = `800 ${size}px ${DISPLAY}`
    x.fillText(text, w / 2, sub ? h * 0.4 : h / 2 + 4)
    if (sub) {
      x.font = `600 ${h * 0.2}px ${DISPLAY}`
      x.fillText(sub, w / 2, h * 0.76)
    }
  })
}

/** Strip along the road between two lateral offsets. */
function ribbon(a: number | ((i: number) => number), b: number | ((i: number) => number), y: number | ((u: number) => number), vLen: number, from = 0, to = 1) {
  const n = COURSE.n, pos: number[] = [], uv: number[] = [], idx: number[] = []
  const i0 = Math.round(from * n), i1 = Math.round(to * n), reps = Math.round(COURSE.len / vLen)
  for (let i = i0; i <= i1; i++) {
    for (const [u, l] of [[0, a], [1, b]] as const) {
      const p = spotAt((i / n) * COURSE.len, typeof l === 'function' ? l(i % n) : l)
      pos.push(p.x, p.y - rampAt((i / n) * COURSE.len) + (typeof y === 'function' ? y(u) : y), p.z)
      uv.push(u, (i / n) * reps)
    }
    // Seen from above, `lat` grows to the right: wind the triangles to face up.
    if (i < i1) {
      const q = (i - i0) * 2
      idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

function house(w: number, h: number, d: number, wall: THREE.Material) {
  const g = new THREE.Group()
  M(g, box(w, h * 0.5, d), wall, [0, h * 0.25, 0])
  M(g, box(w * 1.02, h * 0.55, d * 1.01), C.dark, [0, h * 0.76, 0])
  M(g, slab(shape([[-w * 0.51, 0], [w * 0.51, 0], [0, w * 0.26]]), d), C.dark, [0, h * 1.03, -d / 2])
  for (const s of [-1, 1]) M(g, box(w * 0.68, 0.3, d * 1.35), C.roof, [s * w * 0.29, h * 1.06 + w * 0.125, 0], [0, 0, -s * 0.48])
  for (const z of [1, -1]) {
    for (const x of [-0.3, 0, 0.3]) {
      if (x || h > 5.5) M(g, box(w * 0.13, h * 0.2, 0.1), C.white, [x * w, h * 0.27, z * (d / 2 + 0.03)])
      M(g, box(w * 0.1, h * 0.16, 0.12), S('#35506e'), [x * w, h * 0.27, z * (d / 2 + 0.05)])
      for (const s of [-1, 1]) M(g, box(w * 0.05, h * 0.2, 0.12), C.leaf, [x * w + s * w * 0.09, h * 0.27, z * (d / 2 + 0.06)])
    }
    M(g, box(w * 1.05, h * 0.16, 0.12), C.wood, [0, h * 0.62, z * (d / 2 + 0.9)])
    M(g, box(w * 1.05, 0.12, 1), C.wood, [0, h * 0.54, z * (d / 2 + 0.45)])
    for (let i = 0; i < 12; i++) M(g, sph(0.26, 5, 4), petals[i % 3 ? 0 : 4], [(-0.5 + i / 11) * w, h * 0.72, z * (d / 2 + 0.95)]) // geraniums
  }
  return g
}
function church() {
  const g = new THREE.Group(), w = S('#fdfbf0')
  M(g, box(7, 7, 13), w, [0, 3.5, -8])
  M(g, slab(shape([[-4, 0], [4, 0], [0, 4]]), 14), L('#a34a32'), [0, 7, -15])
  M(g, box(4.4, 14, 4.4), w, [0, 7, 0])
  M(g, box(4.7, 0.4, 4.7), C.gold, [0, 14, 0])
  M(g, lathe([[2.4, 0], [2.6, 0.5], [2.0, 1.2], [1.6, 1.7], [2.5, 2.8], [2.7, 3.7], [2.0, 5], [0.7, 6.2], [0.25, 7.4], [0.05, 9.4]]), S('#2f7d6a'), [0, 14, 0])
  M(g, box(0.12, 1.5, 0.12), C.gold, [0, 24.3, 0])
  M(g, box(0.8, 0.12, 0.12), C.gold, [0, 24.5, 0])
  for (let i = 0; i < 4; i++) {
    const f = G(g, [0, 11.5, 0], [0, (i * Math.PI) / 2, 0])
    M(f, cyl(1.1, 1.1, 0.1, 20), C.blue, [0, 0, 2.23], [Math.PI / 2, 0, 0])
    M(f, box(0.12, 0.9, 0.1), C.gold, [0, 0.35, 2.3])
    M(f, box(0.6, 0.12, 0.1), C.gold, [0.22, 0, 2.3])
  }
  return g
}
function maypole() {
  const g = new THREE.Group(), H = 26
  const stripes = canvasTex(64, 64, (x) => {
    x.fillStyle = '#fbfaf2'
    x.fillRect(0, 0, 64, 64)
    x.fillStyle = '#2b78c5'
    x.beginPath()
    x.moveTo(0, 0)
    x.lineTo(32, 0)
    x.lineTo(64, 64)
    x.lineTo(32, 64)
    x.fill()
  }, [1, 9])
  M(g, cyl(0.28, 0.45, H, 12), TEX(stripes), [0, H / 2, 0])
  for (let i = 0; i < 4; i++) M(g, cone(1.9 - i * 0.4, 1.8, 9), C.spruce, [0, H + i * 1.1, 0])
  for (const [y, w] of [[11, 6.4], [15, 5.2], [19, 3.8]]) {
    M(g, box(w, 0.2, 0.2), C.dark, [0, y, 0])
    for (const s of [-1, 1]) {
      M(g, rbox(1.3, 1.5, 0.12, 0.05), y === 15 ? C.red : C.white, [s * w * 0.4, y + 0.95, 0])
      M(g, sph(0.36, 8, 6), petals[y % 5], [s * w * 0.4, y + 0.95, 0], [0, 0, 0], [1, 1, 0.4])
    }
  }
  const crown = G(g, [0, 21.6, 0], [0, 0, 0])
  M(crown, torus(2.1, 0.3, 6, 26), C.leaf, [0, 0, 0], [Math.PI / 2, 0, 0])
  for (let i = 0; i < 12; i++) M(crown, sph(0.24, 6, 5), petals[i % 5], [Math.cos(i * 0.524) * 2.1, 0.2, Math.sin(i * 0.524) * 2.1])
  return g
}
/** The king's castle, on its own rock. */
function castle() {
  const g = new THREE.Group(), w = S('#f6f3ea'), roof = S('#4b6078'), H = 26
  M(g, cyl(15, 30, H, 9), L('#8b98a0'), [0, H / 2 - 3, 0])
  M(g, cyl(16, 15, 2, 9), L('#6d9a4a'), [0, H - 2.6, 0])
  M(g, box(20, 11, 7), w, [0, H + 4, 0])
  M(g, slab(shape([[-3.9, 0], [3.9, 0], [0, 4.2]]), 20.6), roof, [-10.3, H + 9.5, 0], [0, Math.PI / 2, 0])
  M(g, box(8, 8, 12), w, [9, H + 2, 3])
  for (const [x, z, r, h] of [[-10, 3.4, 1.6, 17], [10, -3.4, 1.9, 24], [-10, -3.4, 1.3, 14], [4, 4, 1.1, 15], [12.6, 8.6, 1.3, 11]]) {
    M(g, cyl(r, r, h, 12), w, [x, H - 2 + h / 2, z])
    M(g, cyl(r * 1.3, r, 0.9, 12), w, [x, H - 2 + h, z])
    M(g, cone(r * 1.25, r * 4, 12), roof, [x, H - 1.4 + h + r * 2, z])
  }
  for (let i = 0; i < 7; i++) for (const y of [2, 5.4]) M(g, box(1, 1.8, 0.2), S('#35506e'), [-8 + i * 2.5, H + y, 3.55])
  return g
}
const FOLK_SHIRT = ['#fbf7ea', '#cfe0f0', '#f3d9d0', '#f4ecc6']
/** Spectator: Lederhosn or Dirndl, hands in the air. */
function folk(kind: number) {
  const g = new THREE.Group(), skin = C.skin, top = S(FOLK_SHIRT[kind % 4])
  if (kind % 2) {
    M(g, cone(0.55, 1.1, 10), [S('#a3202b'), S('#2f6b34'), S('#17417f')][kind % 3], [0, 0.6, 0])
    M(g, cone(0.3, 0.75, 6), C.white, [0, 0.55, 0.24], [0.2, 0, 0])
    M(g, sph(0.34, 7, 5), C.gold, [0, 1.95, -0.04], [0, 0, 0], [1, 1, 1])
  } else {
    for (const x of [-0.16, 0.16]) {
      M(g, cyl(0.1, 0.1, 0.5, 6), C.white, [x, 0.25, 0])
      M(g, cyl(0.17, 0.15, 0.45, 7), C.leather, [x, 0.65, 0])
      M(g, box(0.07, 0.6, 0.04), C.leather, [x, 1.2, 0.27])
    }
    M(g, cyl(0.38, 0.4, 0.06, 8), C.leaf, [0, 2.12, 0])
    M(g, cyl(0.16, 0.25, 0.26, 7), C.leaf, [0, 2.26, 0])
  }
  M(g, sph(0.34, 7, 5), top, [0, 1.2, 0], [0, 0, 0], [0.9, 1.1, 0.75])
  M(g, sph(0.29, 8, 6), skin, [0, 1.85, 0.04])
  for (const x of [-1, 1]) {
    M(g, cyl(0.08, 0.09, 0.6, 4), top, [x * 0.42, 1.6, 0], [0, 0, -x * 0.45])
    M(g, sph(0.1, 4, 3), skin, [x * 0.56, 1.92, 0])
    M(g, sph(0.04, 4, 3), C.black, [x * 0.1, 1.88, 0.31])
  }
  if (kind === 2) {
    M(g, cyl(0.15, 0.16, 0.34, 8), C.gold, [0.6, 2.15, 0.05])
    M(g, sph(0.17, 7, 5), C.white, [0.6, 2.36, 0.05])
  }
  return g
}
function beerTable() {
  const g = new THREE.Group()
  M(g, box(4.4, 0.1, 1), C.pale, [0, 1.15, 0])
  for (const z of [-0.95, 0.95]) M(g, box(4.4, 0.1, 0.45), C.pale, [0, 0.68, z])
  for (const x of [-1.8, 1.8]) M(g, box(0.1, 1.1, 1.8), C.leaf, [x, 0.55, 0])
  M(g, box(4.4, 0.02, 0.4), C.blue, [0, 1.21, 0])
  for (let i = 0; i < 5; i++) {
    M(g, cyl(0.13, 0.14, 0.34, 8), C.gold, [-1.7 + i * 0.85, 1.38, i % 2 ? 0.25 : -0.25])
    M(g, sph(0.15, 7, 5), C.white, [-1.7 + i * 0.85, 1.6, i % 2 ? 0.25 : -0.25], [0, 0, 0], [1, 0.8, 1])
  }
  return g
}

function heightAt(x: number, z: number, road: number) {
  const r = Math.hypot(x, z)
  return road * 0.9 + smooth(185, 285, r) * 40 + Math.sin(x * 0.034 + 1) * Math.cos(z * 0.037) * 6 + Math.sin(x * 0.08) * 1.5 - smooth(95, 10, Math.hypot(x - 42, z - 17)) * 5
}

export interface World {
  tick(ms: number, t: number): void
  boxes: THREE.Object3D[]
  flowers: THREE.Object3D[]
}

export function buildWorld(scene: THREE.Scene, detail: 0 | 1): World {
  const rnd = rng(77), many = (n: number) => Math.round(n * (detail ? 1 : 0.55))
  const place = <T extends THREE.Object3D>(o: T, f: number, lat: number, y = 0, yaw = 0): T => {
    bake(o)
    const p = at(f, lat)
    o.position.set(p.x, p.y - rampAt(f * COURSE.len) + y, p.z)
    o.rotation.y = Math.atan2(p.tx, p.tz) + yaw
    scene.add(o)
    return o
  }

  // ---------- land ----------
  const SIZE = 640, SEG = detail ? 150 : 110
  const land = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG)
  land.rotateX(-Math.PI / 2)
  const p = land.attributes.position, H: number[] = [], col = new Float32Array(p.count * 3)
  const g1 = new THREE.Color('#6fa544'), g2 = new THREE.Color('#588f3a'), g3 = new THREE.Color('#93b35a'), rock = new THREE.Color('#93a29a'), c = new THREE.Color()
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), n = locate(x, z), road = spotAt(n.s), y0 = road.y - rampAt(n.s), d = Math.hypot(road.x - x, road.z - z)
    const w = smooth(FENCE + 1.5, FENCE + 34, d), y = (y0 - 0.16) * (1 - w) + heightAt(x, z, y0) * w
    p.setY(i, y)
    H.push(y)
    c.copy(Math.sin(d * 0.55) > 0 ? g1 : g2).lerp(g3, 0.35 + 0.35 * Math.sin(x * 0.043) * Math.sin(z * 0.05)) // mown stripes
    if (y > 40) c.lerp(rock, smooth(40, 54, y))
    col.set([c.r, c.g, c.b], i * 3)
  }
  land.setAttribute('color', new THREE.BufferAttribute(col, 3))
  land.computeVertexNormals()
  const ground = new THREE.Mesh(land, new THREE.MeshLambertMaterial({ vertexColors: true }))
  ground.receiveShadow = true
  scene.add(ground)
  const landY = (x: number, z: number) => {
    const fx = clamp((x / SIZE + 0.5) * SEG, 0, SEG - 1.001), fz = clamp((z / SIZE + 0.5) * SEG, 0, SEG - 1.001)
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, h = (a: number, b: number) => H[b * (SEG + 1) + a]
    return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v
  }
  const LAKE: [number, number] = [44, 14]
  const inLake = (x: number, z: number, m = 1.15) => Math.hypot((x - LAKE[0]) / 1.15, (z - LAKE[1]) / 0.8) < 32 * m
  const beside = (count: number, min: number, max: number, ok: (x: number, z: number) => boolean = () => true) => {
    const out: [number, number, number][] = []
    for (let q = 0; q < count * 30 && out.length < count; q++) {
      const s = spotAt(rnd() * COURSE.len), a = rnd() * TAU, d = min + rnd() * (max - min), x = s.x + Math.cos(a) * d, z = s.z + Math.sin(a) * d
      const n = locate(x, z), r = spotAt(n.s)
      if (Math.hypot(r.x - x, r.z - z) >= min && !inLake(x, z) && ok(x, z)) out.push([x, landY(x, z), z])
    }
    return out
  }

  // ---------- road ----------
  const gravel = canvasTex(512, 512, (x, w, h) => {
    x.fillStyle = '#dccfae'
    x.fillRect(0, 0, w, h)
    const r = rng(3)
    for (const cx of [0.27, 0.73]) {
      const g = x.createLinearGradient((cx - 0.13) * w, 0, (cx + 0.13) * w, 0)
      g.addColorStop(0, 'rgba(178,154,112,0)')
      g.addColorStop(0.5, 'rgba(178,154,112,.75)')
      g.addColorStop(1, 'rgba(178,154,112,0)')
      x.fillStyle = g
      x.fillRect((cx - 0.13) * w, 0, 0.26 * w, h)
    }
    for (let i = 0; i < 1700; i++) {
      x.fillStyle = ['#c4b48d', '#efe6cd', '#b3a27b'][i % 3]
      x.fillRect(r() * w, r() * h, 1 + r() * 2.4, 1 + r() * 3.6)
    }
  }, [1, 1])
  const strip = (g: THREE.BufferGeometry, m: THREE.Material, cast = false) => {
    const q = new THREE.Mesh(g, m)
    q.receiveShadow = true
    q.castShadow = cast
    scene.add(q)
    return q
  }
  strip(ribbon(-HALF, HALF, 0.03, 10), TEX(gravel))
  const verge = S('#6b9c3c')
  strip(ribbon((i) => -FENCE - 0.8 - Math.sin(i * 0.9) * 0.3, -HALF + 0.1, (u) => (u ? 0.05 : -0.05), 10), verge)
  strip(ribbon(HALF - 0.1, (i) => FENCE + 0.8 + Math.sin(i * 0.8) * 0.3, (u) => (u ? -0.05 : 0.05), 10), verge)
  const stones: [Spot3[], Spot3[]] = [[], []], posts: Spot3[] = []
  for (let i = 0; i < COURSE.n; i++) {
    const s = (i / COURSE.n) * COURSE.len, yaw = Math.atan2(COURSE.tx[i], COURSE.tz[i])
    for (const side of [-1, 1]) {
      if (i % 2 === 0 && Math.abs(COURSE.k[i]) > 0.008) {
        const q = spotAt(s, side * (HALF + 0.2))
        stones[(i / 2) % 2].push([q.x, q.y + 0.1, q.z, 1, yaw])
      }
      if (i % 5 === 0) {
        const q = spotAt(s, side * (FENCE + 0.15))
        posts.push([q.x, q.y - rampAt(s) - 0.1, q.z, 1, yaw])
      }
    }
  }
  stones.forEach((list, i) => {
    const m = G()
    M(m, cyl(0.3, 0.3, 1.45, 7), i ? C.blue : C.white, [0, -0.06, 0], [Math.PI / 2, 0, 0])
    scatter(scene, m, list, false)
  })
  const post = G()
  M(post, cyl(0.13, 0.15, 1.5, 6), C.wood, [0, 0.6, 0])
  scatter(scene, post, posts)
  const rail = S('#c98f52', true)
  for (const side of [-1, 1]) for (const y of [0.5, 1.02]) strip(ribbon(side * (FENCE + 0.12), side * (FENCE + 0.12), (u) => y + u * 0.2, 10), rail, true)

  // ramp behind the barn
  {
    const n = 10, s0 = RAMP.from * COURSE.len, g = new THREE.Group()
    for (let i = 0; i < n; i++) {
      const s = s0 + ((i + 0.5) / n) * RAMP.len, q = spotAt(s), slope = (rampAt(s + 0.4) - rampAt(s - 0.4)) / 0.8
      const plank = M(g, box(HALF * 2 - 0.4, 0.14, RAMP.len / n + 0.05), i % 2 ? C.pale : C.wood, [q.x, q.y - 0.02, q.z])
      plank.rotation.set(-Math.atan(slope), Math.atan2(q.tx, q.tz), 0, 'YXZ')
    }
    const e = spotAt(s0 + RAMP.len - 0.05), lip = M(g, box(HALF * 2 - 0.4, RAMP.h, 0.12), C.dark, [e.x, e.y - RAMP.h * 0.5, e.z])
    lip.rotation.y = Math.atan2(e.tx, e.tz)
    scene.add(bake(g))
  }

  // ---------- plants ----------
  const spruce = G()
  M(spruce, cyl(0.3, 0.45, 2, 5), C.dark, [0, 0.1, 0])
  M(spruce, cone(2.2, 3.6, 7), C.spruce, [0, 2.2, 0])
  M(spruce, cone(1.65, 2.8, 7), C.spruce2, [0, 4.3, 0])
  M(spruce, cone(1.1, 2.6, 7), C.spruce, [0, 6, 0])
  scatter(scene, spruce, beside(many(380), FENCE + 7, 90, (x, z) => Math.hypot(x, z) < 285 && Math.sin(x * 0.036) + Math.cos(z * 0.043) > -0.35).map(([x, y, z]): Spot3 => [x, y, z, 1.1 + rnd() * 1.1, rnd() * 6]))
  petals.forEach((m) => {
    const f = G()
    M(f, new THREE.OctahedronGeometry(0.17), m)
    scatter(scene, f, beside(many(300), FENCE + 1.2, FENCE + 15).map(([x, y, z]): Spot3 => [x, y + 0.22, z, 0.7 + rnd() * 0.7]), false)
  })
  const hay = G()
  M(hay, cyl(1.1, 1.1, 1.7, 14), S('#e6c25a'), [0, 1.05, 0], [0, 0, Math.PI / 2])
  M(hay, cyl(0.75, 0.75, 1.74, 14), S('#cfa53e'), [0, 1.05, 0], [0, 0, Math.PI / 2])
  scatter(scene, hay, beside(30, FENCE + 4, FENCE + 24).map(([x, y, z]): Spot3 => [x, y, z, 1, rnd() * 6]))

  // ---------- peaks ----------
  const peakMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })
  const peaks: THREE.Mesh[] = []
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * TAU, r = 410 + (i % 3) * 70 + rnd() * 25, h = 88 + rnd() * 62 + (i % 5 === 0 ? 45 : 0)
    const g = new THREE.ConeGeometry(98 + rnd() * 34, h, 9, 7), q = g.attributes.position, pc: number[] = []
    for (let j = 0; j < q.count; j++) {
      const y = q.getY(j), ph = Math.round(Math.atan2(q.getZ(j), q.getX(j)) * 10), f = 1 + 0.24 * Math.sin(ph * 1.7 + i * 3 + y * 0.09), u = (y + h / 2) / h
      q.setX(j, q.getX(j) * f)
      q.setZ(j, q.getZ(j) * f)
      c.set(u > 0.55 + 0.09 * Math.sin(ph * 2 + i) ? '#ffffff' : u > 0.24 ? '#8fa2b8' : '#5f8f73')
      pc.push(c.r, c.g, c.b)
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(pc, 3))
    g.computeVertexNormals()
    const m = new THREE.Mesh(g, peakMat)
    m.position.set(Math.sin(a) * r, h / 2 + 2, Math.cos(a) * r)
    m.rotation.y = rnd() * 6
    scene.add(m)
    peaks.push(m)
    if (i % 5 === 0) {
      // summit cross
      const x = G(null, [m.position.x, h + 1, m.position.z], [0, a, 0])
      M(x, box(1.1, 14, 1.1), C.dark, [0, 6, 0])
      M(x, box(7, 1.1, 1.1), C.dark, [0, 9, 0])
      scene.add(bake(x))
    }
  }
  const lake = M(scene, cyl(32, 32, 0.3, 36), S('#3f9ec9'), [LAKE[0], landY(...LAKE) + 1.4, LAKE[1]], [0, 0, 0], [1.15, 1, 0.8])
  lake.castShadow = false

  // ---------- start ----------
  const arch = G()
  for (const s of [-1, 1]) {
    M(arch, box(0.8, 7.8, 0.8), C.wood, [s * (FENCE + 0.7), 3.9, 0])
    M(arch, box(1.2, 0.6, 1.2), C.stone, [s * (FENCE + 0.7), 0.3, 0])
    M(arch, box(0.35, 2.6, 0.35), C.wood, [s * (FENCE - 0.6), 6.5, 0], [0, 0, s * 0.8])
    wreath(arch, 0, 0.8, 11).position.set(s * (FENCE + 0.7), 8.1, 0)
    M(arch, box(FENCE + 1.6, 0.35, 2), C.roof, [s * (FENCE / 2 + 0.6), 9.8, 0], [0, 0, -s * 0.16])
  }
  // Facing the grid: the kart looks along +z, so the readable side is -z.
  const title = TEX(signTex('Almabtrieb'))
  const plank = M(arch, box(FENCE * 2 + 2.4, 2.2, 0.5), C.gold, [0, 7.6, 0])
  M(arch, new THREE.PlaneGeometry(FENCE * 2 + 2.2, 2.1), title, [0, 7.6, -0.27], [0, Math.PI, 0])
  M(arch, new THREE.PlaneGeometry(FENCE * 2 + 2.2, 2.1), TEX(signTex('Pfiat di!')), [0, 7.6, 0.27])
  plank.castShadow = true
  place(arch, 0, 0)
  strip(ribbon(-HALF, HALF, 0.05, 4, 0, 0.0035), TEX(rauten([4, 1, 1])))

  // bunting
  for (const f of [0.965, 0.982, 0.024, 0.05, 0.9]) {
    const b = G(), W = FENCE * 2 + 1.5, sag = (u: number) => 8.6 - Math.sin(u * Math.PI) * 1.5
    for (let i = 0; i <= 17; i++) M(b, slab(shape([[-0.42, 0], [0.42, 0], [0, -1.05]]), 0.03), i % 2 ? C.blue : C.white, [(i / 17 - 0.5) * W, sag(i / 17), 0])
    M(b, tube(Array.from({ length: 9 }, (_, i): V => [(i / 8 - 0.5) * W, sag(i / 8), 0]), 0.03, 24), C.dark)
    for (const s of [-1, 1]) M(b, cyl(0.14, 0.18, 8.8, 7), C.white, [(s * W) / 2, 4.3, 0])
    place(b, f, 0)
  }

  // ---------- village ----------
  const walls = [C.white, C.cream, S('#f7d9a8'), S('#dfeaf0')]
  const HOUSES: V[] = [[0.925, -20, 9], [0.948, 21, 10], [0.972, -22, 11], [0.018, 22, 9], [0.036, -20, 9], [0.062, 21, 10], [0.088, -20, 8]]
  HOUSES.forEach(([f, lat, w], i) => place(house(w, w * 0.63, 9, walls[i % 4]), f, lat, -0.2, lat > 0 ? Math.PI / 2 : -Math.PI / 2))
  place(church(), 0.112, 30, 0, 2.3)
  const pole = place(maypole(), 0.2, 19, 0, 0.6)
  void pole

  // beer garden with chestnut trees, right at the lake sweep
  const table = G()
  table.add(beerTable())
  const tables: Spot3[] = [], chestnuts: Spot3[] = []
  for (let i = 0; i < 8; i++) {
    const q = at(0.835 + (i % 4) * 0.0085, 17 + Math.floor(i / 4) * 6)
    tables.push([q.x, landY(q.x, q.z), q.z, 1.15, Math.atan2(q.tx, q.tz) + (rnd() - 0.5) * 0.3])
  }
  for (let i = 0; i < 6; i++) {
    const q = at(0.831 + (i % 3) * 0.013, 20 + Math.floor(i / 3) * 9)
    chestnuts.push([q.x, landY(q.x, q.z), q.z, 1.1 + rnd() * 0.25, rnd() * 6])
  }
  scatter(scene, table, tables)
  const chestnut = G()
  M(chestnut, cyl(0.4, 0.55, 4.4, 7), C.dark, [0, 2, 0])
  for (const [x, y, z, r] of [[0, 6.4, 0, 3], [1.9, 5.4, 0.6, 2], [-1.8, 5.5, -0.5, 2.1], [0.2, 5.4, 1.9, 1.9]]) M(chestnut, new THREE.IcosahedronGeometry(r, 1), L('#4d8a35'), [x, y, z])
  for (let i = 0; i < 7; i++) M(chestnut, sph(0.17, 6, 5), GLOW('#ffe9a8'), [Math.cos(i * 0.9) * 2.6, 3.6, Math.sin(i * 0.9) * 2.6])
  scatter(scene, chestnut, chestnuts)

  // the king's castle on a hill you see from the pasture
  const cs = G()
  cs.add(castle())
  const cp = at(0.47, -62)
  bake(cs)
  cs.position.set(cp.x, landY(cp.x, cp.z) - 3, cp.z)
  cs.rotation.y = 0.8
  scene.add(cs)

  // Drive-through barn on the straight before the bend. Built in slices that follow
  // the road, so its walls can never end up standing on it.
  {
    const from = 0.589, to = 0.6135, n = 6, slice = ((to - from) * COURSE.len) / n, bw = FENCE * 2 + 3
    const barn = new THREE.Group()
    const at0 = (f: number) => {
      const q = at(f), g = G(barn, [q.x, q.y - 0.2, q.z])
      g.rotation.set(-Math.atan(q.slope), Math.atan2(q.tx, q.tz), 0, 'YXZ')
      return g
    }
    for (let i = 0; i < n; i++) {
      const g = at0(from + ((i + 0.5) / n) * (to - from))
      for (const s of [-1, 1]) {
        M(g, box(0.6, 7, slice + 0.3), C.wood, [s * (bw / 2 + 0.2), 3.5, 0])
        M(g, box(bw * 0.63, 0.4, slice + 1.1), C.roof, [s * bw * 0.28, 10, 0], [0, 0, -s * 0.5])
      }
    }
    for (const f of [from, to]) {
      const g = at0(f), out = f === from ? -1 : 1
      M(g, slab(shape([[-bw / 2, 0], [bw / 2, 0], [bw / 2, 0.5], [0, bw * 0.289], [-bw / 2, 0.5]]), 0.4), C.dark, [0, 6.6, -0.2])
      if (out < 0) M(g, new THREE.PlaneGeometry(13, 2.6), TEX(signTex('Obacht!', 'Hint geht’s abi', '#7a2a1c', 1024, 210)), [0, 8.7, -0.3], [0, Math.PI, 0])
    }
    scene.add(bake(barn))
  }

  // signs along the way
  const sign = (f: number, lat: number, text: string, sub: string, bg?: string, w = 6) => {
    const g = G()
    for (const s of [-1, 1]) M(g, cyl(0.12, 0.14, 3.4, 6), C.wood, [s * w * 0.4, 1.6, 0])
    M(g, box(w, w * 0.36, 0.14), C.dark, [0, 3.6, 0.08])
    M(g, new THREE.PlaneGeometry(w * 0.96, w * 0.32), TEX(signTex(text, sub, bg, 640, 213)), [0, 3.6, -0.01], [0, Math.PI, 0])
    place(g, f, lat, 0, lat > 0 ? 0.25 : -0.25)
  }
  sign(0.1, -13.5, 'Pfiat eich!', 'Schee war’s')
  sign(0.895, 13.5, 'Grüß Gott', 'Bitte Schritt fahren')
  sign(0.395, 13.5, 'Kuahweide', 'De ham Vorfahrt', '#2f6b34')
  sign(0.545, -13.5, 'Weißwurstäquator', 'Ab hier wird gschmatzt', '#7a2a1c')
  sign(0.822, 13.5, 'Biergarten', 'Nur a hoibe Stund', '#2f6b34')
  strip(ribbon(-HALF, HALF, 0.05, 4, 0.55, 0.5525), TEX(rauten([4, 1, 1])))
  // chevrons on the outside of the tightest corners
  const chev = canvasTex(256, 128, (x) => {
    x.fillStyle = '#fbfaf2'
    x.fillRect(0, 0, 256, 128)
    x.fillStyle = '#a3202b'
    for (let i = 0; i < 3; i++) {
      x.beginPath()
      const o = 24 + i * 76
      x.moveTo(o, 14)
      x.lineTo(o + 30, 14)
      x.lineTo(o + 66, 64)
      x.lineTo(o + 30, 114)
      x.lineTo(o, 114)
      x.lineTo(o + 36, 64)
      x.fill()
    }
  })
  const chevron = [1, -1].map((dir) => {
    const g = G()
    M(g, box(3.2, 1.6, 0.12), C.dark, [0, 2.1, 0.08])
    const face = new THREE.PlaneGeometry(3.1, 1.5)
    if (dir < 0) face.attributes.uv.array.forEach((_, i, a) => i % 2 === 0 && ((a as Float32Array)[i] = 1 - (a as Float32Array)[i]))
    M(g, face, TEX(chev), [0, 2.1, 0], [0, Math.PI, 0])
    for (const s of [-1, 1]) M(g, cyl(0.09, 0.1, 1.6, 6), C.wood, [s * 1.1, 0.8, 0.05])
    return g
  })
  for (const dir of [1, -1]) {
    const spots: Spot3[] = []
    for (let i = 0; i < COURSE.n; i += 11) {
      const k = COURSE.k[i]
      if (k * dir < 0.031) continue
      const q = spotAt((i / COURSE.n) * COURSE.len, -dir * (FENCE + 1.1))
      spots.push([q.x, q.y - 0.1, q.z, 1, Math.atan2(q.tx, q.tz) - dir * 0.75])
    }
    if (spots.length) scatter(scene, chevron[dir > 0 ? 0 : 1], spots)
  }

  // ---------- people ----------
  const crowd: { im: THREE.InstancedMesh; spots: Spot3[] }[] = []
  for (let kind = 0; kind < 6; kind++) {
    const spots: Spot3[] = []
    const stand = (f0: number, f1: number, n: number) => {
      for (let i = 0; i < n; i++) {
        const side = rnd() > 0.5 ? 1 : -1, q = at(f0 + rnd() * (f1 - f0), side * (FENCE + 1.2 + rnd() * 2.2))
        spots.push([q.x, landY(q.x, q.z), q.z, 0.95 + rnd() * 0.2, Math.atan2(q.tx, q.tz) + (side > 0 ? Math.PI / 2 : -Math.PI / 2) * -1])
      }
    }
    stand(0.955, 1.06, many(11))
    stand(0.17, 0.23, many(4))
    stand(0.66, 0.7, many(5))
    stand(0.83, 0.875, many(5))
    const g = G()
    g.add(folk(kind))
    scatter(scene, g, spots, detail > 0).forEach((im) => crowd.push({ im, spots }))
  }
  // band stand at the start: tuba, drum, horns
  const stand = G()
  M(stand, cyl(3.6, 3.8, 0.8, 8), C.wood, [0, 0.4, 0])
  M(stand, cone(4.6, 2, 8), C.roof, [0, 5.8, 0])
  for (let i = 0; i < 8; i++) M(stand, cyl(0.1, 0.1, 4.2, 6), C.white, [Math.cos((i / 8) * TAU + 0.39) * 3.4, 2.8, Math.sin((i / 8) * TAU + 0.39) * 3.4])
  const band = Array.from({ length: 4 }, (_, i) => {
    const m = live(G(stand, [Math.cos(i * 1.57) * 1.7, 0.8, Math.sin(i * 1.57) * 1.7], [0, -i * 1.57 + 1.57, 0]))
    m.add(folk(0))
    if (i === 1) M(m, cyl(0.6, 0.6, 0.5, 16), C.red, [0, 1.2, 0.6], [Math.PI / 2, 0, 0])
    else M(m, lathe([[0.05, -0.4], [0.1, 0.2], [0.45, 0.6]], 12), S('#e8b23a', true), [0.1, 1.7, 0.5], [0.9, 0, 0])
    return m
  })
  place(stand, 0.012, -16.5, 0, Math.PI / 2)

  // ---------- pickups ----------
  const crate = TEX(rauten())
  const cr = G()
  M(cr, rbox(1.3, 1.3, 1.3, 0.1), C.wood)
  for (let q = 0; q < 4; q++) M(G(cr, [0, 0, 0], [0, (q * Math.PI) / 2, 0]), new THREE.PlaneGeometry(1.04, 1.04), crate, [0, 0, 0.66])
  bake(cr)
  const boxes = BOXES.map((b) => {
    const q = spotAt(b.s, b.lat), o = cr.clone()
    o.position.set(q.x, q.y + 1.25, q.z)
    scene.add(o)
    return o
  })
  const fl = buildFlower()
  const flowers = FLOWERS.map((b) => {
    const q = spotAt(b.s, b.lat), o = fl.clone()
    o.position.set(q.x, q.y + 0.85, q.z)
    scene.add(o)
    return o
  })

  const o = new THREE.Object3D()
  let frame = 0
  return {
    boxes,
    flowers,
    tick(_ms, t) {
      boxes.forEach((b, i) => (b.rotation.y = t * 1.4 + i))
      flowers.forEach((b, i) => (b.rotation.y = t * 2 + i * 0.4))
      band.forEach((m, i) => (m.position.y = 0.8 + Math.abs(Math.sin(t * 5.2 + i)) * 0.18))
      // The crowd jumps, a third of it per frame.
      const turn = frame++ % 3
      crowd.forEach(({ im, spots }, k) => {
        if (k % 3 !== turn) return
        spots.forEach(([x, y, z, s = 1, yaw = 0], i) => {
          o.position.set(x, y + Math.abs(Math.sin(t * 5 + i * 1.3 + k)) * 0.35, z)
          o.scale.setScalar(s)
          o.rotation.set(0, yaw, 0)
          o.updateMatrix()
          im.setMatrixAt(i, o.matrix)
        })
        im.instanceMatrix.needsUpdate = true
      })
    },
  }
}
