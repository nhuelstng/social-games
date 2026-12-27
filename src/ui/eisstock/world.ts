// The rinks to look at: a lake at the blue hour. The ice is a dark mirror: everything
// around it stands a second time upside down below, and the ice is half see-through.
// That costs no extra pass, only the few baked meshes twice.
//
// three.js looks along -z, so y on the rink is -z here (`at`).
import * as THREE from 'three'
import { HOUSE_L, HOUSE_W, CROSS, type Rink } from '../../game/eisstock/rinks'
import { height } from '../../game/eisstock/ice'
import { bake, box, canvasTex, cyl, frost, G, GLOW, L, lathe, M, rng, S, scatter, shape, slab, sph, type Spot3, TAU, TEX, torus, tube } from '../kart/kit'
import { church, house, LIT, signTex, snowman, spruce } from '../kart/props'

/** Swells are drawn a bit higher than they are, or nobody would see them. */
export const topAt = (rink: Rink, x: number, y: number) => height(rink, x, y) * 1.7

const SKY = { top: '#101c40', mid: '#3d4a7d', low: '#d98f73', fog: '#59628c' }
const TIMBER = '#7a5233', DARKWOOD = '#4a3223'

function dome() {
  const g = new THREE.SphereGeometry(240, 24, 24), p = g.attributes.position, c = new Float32Array(p.count * 3), col = new THREE.Color()
  const [top, mid, low] = [SKY.top, SKY.mid, SKY.low].map((x) => new THREE.Color(x))
  for (let i = 0; i < p.count; i++) {
    // The lower half is what the ice shows of it.
    const h = Math.abs(p.getY(i)) / 240
    if (h < 0.2) col.copy(low).lerp(mid, h / 0.2)
    else col.copy(mid).lerp(top, Math.min(1, (h - 0.2) / 0.4))
    col.toArray(c, i * 3)
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3))
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }))
}
/** A row of peaks in a wide arc; the tops still have the last light. */
function peaks(seed: number, dist: number, high: number, n: number, foot: string, tip: string) {
  const r = rng(seed), pos: number[] = [], col: number[] = [], a = new THREE.Color(foot), b = new THREE.Color(tip), c = new THREE.Color()
  const put = (ang: number, h: number, d = dist) => {
    pos.push(Math.sin(ang) * d, h, -Math.cos(ang) * d)
    c.copy(a).lerp(b, Math.min(1, Math.max(0, (h / high - 0.35) / 0.5))).toArray(col, col.length)
  }
  let prev = -2.2, h0 = high * 0.4
  for (let i = 1; i <= n; i++) {
    const ang = -2.2 + (4.4 * i) / n, h1 = high * (i % 2 ? 0.62 + r() * 0.38 : 0.25 + r() * 0.3), mid = (prev + ang) / 2 + (r() - 0.5) * 0.02, hm = (h0 + h1) / 2 + (r() - 0.6) * high * 0.12
    for (const [x, y, u, v] of [[prev, h0, mid, hm], [mid, hm, ang, h1]]) {
      put(x, 0), put(u, 0), put(u, v)
      put(x, 0), put(u, v), put(x, y)
    }
    prev = ang
    h0 = h1
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false }))
}

const haloTex = () => canvasTex(64, 64, (x) => {
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, 'rgba(255,214,140,.95)')
  g.addColorStop(0.25, 'rgba(255,170,80,.42)')
  g.addColorStop(1, 'rgba(255,140,50,0)')
  x.fillStyle = g
  x.fillRect(0, 0, 64, 64)
})

const COAT = ['#7c2f38', '#2c5a52', '#c08a34', '#3f4f86', '#5b3a5e', '#9a5a34']
const HATS = ['#e8dcc0', '#c4392c', '#2f6fc4', '#3b8043']
/** Somebody in winter: coat, scarf, bobble hat, and something warm in the hand. */
export function villager(i: number) {
  const g = G(), coat = L(COAT[i % COAT.length]), hat = L(HATS[(i * 3 + 1) % 4]), skin = S('#eab898')
  for (const x of [-0.13, 0.13]) M(g, cyl(0.1, 0.12, 0.5, 6), S('#2d2622'), [x, 0.22, 0])
  M(g, lathe([[0.42, 0.35], [0.4, 0.6], [0.31, 1.05], [0.24, 1.38], [0.02, 1.46]], 9), coat)
  M(g, torus(0.2, 0.075, 5, 10), hat, [0, 1.42, 0], [Math.PI / 2, 0, 0])
  M(g, box(0.13, 0.42, 0.06), hat, [0.12, 1.2, 0.27], [-0.1, 0, 0.1])
  M(g, sph(0.24, 9, 7), skin, [0, 1.66, 0.02])
  M(g, sph(0.255, 9, 6), hat, [0, 1.75, -0.03], [0, 0, 0], [1, 0.86, 1])
  M(g, sph(0.08, 6, 5), L('#f6f1e4'), [0, 2.0, -0.03])
  M(g, sph(0.045, 5, 4), S('#d97b62'), [0, 1.64, 0.26])
  for (const x of [-1, 1]) {
    M(g, sph(0.028, 4, 3), S('#1c1614'), [x * 0.09, 1.71, 0.225])
    M(g, cyl(0.085, 0.1, 0.5, 6), coat, [x * 0.33, 1.1, 0.14], [-0.95, 0, x * 0.35])
    M(g, sph(0.09, 6, 5), hat, [x * 0.24, 1.0, 0.36])
  }
  if (i % 2) {
    M(g, cyl(0.075, 0.065, 0.16, 8), S('#2f6fc4'), [0.2, 1.08, 0.42])
    M(g, cyl(0.06, 0.06, 0.01, 8), S('#7c1f2c'), [0.2, 1.165, 0.42])
  }
  return g
}

/** Where the mulled wine comes from. */
function stand() {
  const g = G(), wood = L(TIMBER), dark = L(DARKWOOD), red = L('#a8322c'), white = L('#f3ead8')
  M(g, box(3.4, 1, 0.5), wood, [0, 0.5, 0.6])
  for (let i = 0; i < 9; i++) M(g, box(0.05, 0.96, 0.03), dark, [-1.6 + i * 0.4, 0.5, 0.86])
  M(g, box(3.7, 0.1, 0.72), L('#a87848'), [0, 1.05, 0.62])
  M(g, box(3.4, 2.4, 0.1), dark, [0, 1.2, -1.1])
  M(g, box(3, 1.1, 0.04), LIT, [0, 1.65, -1.03])
  for (const x of [-1.66, 1.66]) for (const z of [-1.05, 0.85]) M(g, box(0.12, 2.5, 0.12), dark, [x, 1.25, z])
  for (let i = 0; i < 10; i++) M(g, box(0.4, 0.07, 2.7), i % 2 ? red : white, [-1.8 + i * 0.4, 2.66, 0.05], [0.2, 0, 0])
  for (let i = 0; i < 10; i++) M(g, slab(shape([[-0.2, 0], [0.2, 0], [0, -0.3]]), 0.03), i % 2 ? red : white, [-1.8 + i * 0.4, 2.4, 1.36])
  M(g, lathe([[0.02, 0], [0.34, 0.03], [0.38, 0.35], [0.33, 0.42], [0.3, 0.4]], 14), L('#c9743a'), [-0.85, 1.1, 0.62])
  M(g, cyl(0.31, 0.31, 0.02, 14), S('#6d1826'), [-0.85, 1.48, 0.62])
  for (let i = 0; i < 6; i++) M(g, cyl(0.07, 0.06, 0.15, 8), S(['#2f6fc4', '#f3ead8', '#a8322c'][i % 3]), [0.05 + i * 0.25, 1.18, 0.62 + (i % 2) * 0.12])
  M(g, new THREE.PlaneGeometry(2.7, 0.62), TEX(signTex('Glühwein', '', '#6d1826', 640, 147)), [0, 3.08, 1.12])
  M(g, box(2.84, 0.74, 0.08), dark, [0, 3.08, 1.07])
  const who = villager(2)
  who.position.set(0.5, 0.15, -0.2)
  g.add(who)
  return g
}
function duckHouse() {
  const g = G(), wall = L('#b5553a'), white = L('#f3ead8')
  M(g, cyl(0.42, 0.42, 0.12, 14), L(TIMBER), [0, 0.06, 0])
  M(g, box(0.56, 0.36, 0.5), wall, [0, 0.3, 0])
  M(g, slab(shape([[-0.28, 0], [0.28, 0], [0, 0.22]]), 0.5), wall, [0, 0.48, -0.25])
  for (const s of [-1, 1]) M(g, box(0.44, 0.04, 0.64), L(DARKWOOD), [s * 0.17, 0.6, 0], [0, 0, -s * 0.68])
  M(g, cyl(0.12, 0.12, 0.02, 12), S('#1c1614'), [0, 0.3, 0.255], [Math.PI / 2, 0, 0])
  M(g, torus(0.13, 0.02, 5, 14), white, [0, 0.3, 0.26])
  M(g, box(0.3, 0.09, 0.02), white, [0, 0.5, 0.262])
  return g
}
/** A light in a block of ice, along the edge. */
function iceLamp() {
  const g = G()
  M(g, cyl(0.11, 0.13, 0.26, 8), GLOW('#ffb65a'), [0, 0.13, 0])
  M(g, cyl(0.075, 0.09, 0.2, 7), GLOW('#fff0bf'), [0, 0.22, 0])
  return g
}
function brewery() {
  const g = G(), brick = L('#8d4632'), stone = L('#cdbfa6'), dark = L(DARKWOOD)
  M(g, box(26, 9, 8), brick, [0, 4.5, 0])
  M(g, box(26.6, 0.5, 8.6), stone, [0, 9.1, 0])
  M(g, slab(shape([[-13.4, 0], [13.4, 0], [10, 4], [-10, 4]]), 8.6), L('#5a3a34'), [0, 9.3, -4.3])
  for (let i = 0; i < 7; i++) for (const y of [2.2, 6]) {
    const x = -10.8 + i * 3.6
    if (y < 3 && i === 3) continue
    M(g, box(1.5, 2, 0.1), i % 3 === 1 && y > 3 ? S('#29324e') : LIT, [x, y, 4.02])
    M(g, box(1.8, 0.2, 0.3), stone, [x, y - 1.15, 4.05])
    M(g, box(0.09, 2, 0.14), dark, [x, y, 4.06])
    M(g, box(1.5, 0.09, 0.14), dark, [x, y + 0.2, 4.06])
  }
  M(g, box(3, 3.4, 0.2), dark, [0, 1.7, 4.05])
  M(g, new THREE.PlaneGeometry(9, 1.5), TEX(signTex('Löwinger Bräu', '', '#23412f', 1024, 170)), [0, 8, 4.14])
  M(g, cyl(0.85, 1.15, 16, 12), brick, [10.4, 9, -1])
  M(g, cyl(1, 1, 0.6, 12), stone, [10.4, 16.8, -1])
  return g
}
function barrel() {
  const g = G()
  M(g, lathe([[0.02, 0], [0.3, 0], [0.38, 0.45], [0.3, 0.9], [0.02, 0.9]], 12), L('#9a6638'))
  for (const y of [0.12, 0.3, 0.6, 0.78]) M(g, cyl(0.36 - Math.abs(y - 0.45) * 0.12, 0.36 - Math.abs(y - 0.45) * 0.12, 0.05, 12, true), S('#4b5058'), [0, y, 0])
  return g
}
function hut() {
  const g = house(5.6, 3.4, 5, L('#8a6242'), { pane: LIT, flowers: false })
  M(g, box(0.7, 1.6, 0.7), L('#8f8a86'), [1.4, 5, 0])
  return g
}
function flag() {
  const g = G()
  M(g, cyl(0.035, 0.05, 2.6, 6), L(DARKWOOD), [0, 1.3, 0])
  M(g, sph(0.07, 6, 5), L('#f0b429'), [0, 2.62, 0])
  return g
}

/** Trodden snow: hollows, drifts, and where people have been walking. 14 m to a tile. */
function snowTex() {
  const r = rng(91)
  return canvasTex(512, 512, (g, W) => {
    g.fillStyle = '#eef3fb'
    g.fillRect(0, 0, W, W)
    // Everything twice at the edge, so that the tiles join.
    const all = (x: number, y: number, s: number, f: (x: number, y: number) => void) => {
      for (const dx of [-W, 0, W]) for (const dy of [-W, 0, W]) if (x + dx > -s && x + dx < W + s && y + dy > -s && y + dy < W + s) f(x + dx, y + dy)
    }
    for (let i = 0; i < 90; i++) {
      const s = 24 + r() * 60, dark = r() < 0.55
      all(r() * W, r() * W, s, (x, y) => {
        const b = g.createRadialGradient(x, y, 0, x, y, s)
        b.addColorStop(0, dark ? 'rgba(126,146,196,.3)' : 'rgba(255,255,255,.75)')
        b.addColorStop(1, dark ? 'rgba(126,146,196,0)' : 'rgba(255,255,255,0)')
        g.fillStyle = b
        g.fillRect(x - s, y - s, s * 2, s * 2)
      })
    }
    for (let w = 0; w < 5; w++) {
      let x = r() * W, y = r() * W, a = r() * TAU
      for (let i = 0; i < 26; i++) {
        a += (r() - 0.5) * 0.5
        x = (x + Math.cos(a) * 17 + W) % W
        y = (y + Math.sin(a) * 17 + W) % W
        const s = i % 2 ? 5 : -5
        all(x - Math.sin(a) * s, y + Math.cos(a) * s, 12, (u, v) => ((g.fillStyle = 'rgba(92,112,170,.5)'), g.beginPath(), g.ellipse(u, v, 6.5, 3.2, a, 0, TAU), g.fill()))
      }
    }
  }, [1 / 14, 1 / 14])
}
/** The ice itself, as seen from above, one picture for the whole lane. Alpha: how little of the mirror shows. */
function iceTex(rink: Rink, y0: number, y1: number) {
  const W = 512, H = Math.round((W / (rink.half * 2)) * (y1 - y0) * 0.72)
  return canvasTex(W, H, (g) => {
    const px = W / (rink.half * 2), py = H / (y1 - y0), X = (x: number) => (x + rink.half) * px, Y = (y: number) => H - (y - y0) * py
    const r = rng(rink.id.length * 77 + 5)
    g.fillStyle = 'rgba(24,52,92,.6)'
    g.fillRect(0, 0, W, H)
    for (let i = 0; i < 70; i++) {
      const x = r() * W, y = r() * H, s = 30 + r() * 120, b = g.createRadialGradient(x, y, 0, x, y, s)
      b.addColorStop(0, r() < 0.5 ? 'rgba(120,170,210,.16)' : 'rgba(8,20,48,.2)')
      b.addColorStop(1, 'rgba(0,0,0,0)')
      g.fillStyle = b
      g.fillRect(x - s, y - s, s * 2, s * 2)
    }
    const oval = (x: number, y: number, rx: number, ry: number) => (g.beginPath(), g.ellipse(X(x), Y(y), rx * px, ry * py, 0, 0, TAU))
    for (const p of rink.patches) {
      if (p.k < 1) {
        // Where the beer ran out.
        for (let q = 0; q < 6; q++) (g.fillStyle = `rgba(232,160,44,${0.1 + q * 0.035})`), oval(p.x, p.y, p.rx * (1 - q * 0.08), p.ry * (1 - q * 0.07)), g.fill()
        g.strokeStyle = 'rgba(255,240,205,.75)'
        g.lineWidth = 3
        oval(p.x, p.y, p.rx, p.ry)
        g.stroke()
        for (let q = 0; q < 26; q++) (g.fillStyle = 'rgba(255,246,222,.7)'), g.beginPath(), g.arc(X(p.x + (r() - 0.5) * p.rx * 1.3), Y(p.y + (r() - 0.5) * p.ry * 1.4), 1.5 + r() * 3, 0, TAU), g.fill()
      } else {
        g.fillStyle = 'rgba(226,236,250,.62)'
        oval(p.x, p.y, p.rx, p.ry)
        g.fill()
        for (let q = 0; q < 300; q++) {
          const a = r() * TAU, d = Math.sqrt(r())
          g.fillStyle = `rgba(244,249,255,${0.35 + r() * 0.5})`
          g.beginPath()
          g.arc(X(p.x + Math.cos(a) * p.rx * d * 1.04), Y(p.y + Math.sin(a) * p.ry * d * 1.04), 2 + r() * 6, 0, TAU)
          g.fill()
        }
      }
    }
    // Swells and dips: the light on their slopes, and rings like on a hiking map.
    for (const b of rink.bumps) {
      const up = b.h > 0, c = g.createRadialGradient(X(b.x) - 18, Y(b.y) + 18, 0, X(b.x), Y(b.y), b.r * px)
      c.addColorStop(0, up ? 'rgba(190,222,255,.5)' : 'rgba(4,12,34,.55)')
      c.addColorStop(1, 'rgba(120,170,220,0)')
      g.fillStyle = c
      oval(b.x, b.y, b.r, b.r)
      g.fill()
      for (const q of [0.35, 0.62, 0.9]) {
        g.strokeStyle = up ? 'rgba(214,234,255,.5)' : 'rgba(150,180,230,.38)'
        g.lineWidth = 2
        g.setLineDash(up ? [] : [9, 9])
        oval(b.x, b.y, b.r * q, b.r * q)
        g.stroke()
      }
      g.setLineDash([])
    }
    // Scratches of all who threw before, and a few cracks.
    for (let i = 0; i < 90; i++) {
      g.strokeStyle = `rgba(214,232,250,${0.05 + r() * 0.13})`
      g.lineWidth = 0.6 + r() * 1.6
      const x = W * (0.5 + (r() - 0.5) * (r() + 0.25) * 0.9), y = r() * H
      g.beginPath()
      g.moveTo(x, y)
      g.quadraticCurveTo(x + (r() - 0.5) * 30, y - 150, x + (r() - 0.5) * 70, y - 200 - r() * 500)
      g.stroke()
    }
    for (let i = 0; i < 7; i++) {
      let x = r() * W, y = r() * H, a = r() * TAU
      g.strokeStyle = 'rgba(222,240,255,.34)'
      g.lineWidth = 1.5
      g.beginPath()
      g.moveTo(x, y)
      for (let k = 0; k < 9; k++) (a += (r() - 0.5) * 1.1), (x += Math.cos(a) * 26), (y += Math.sin(a) * 26), g.lineTo(x, y)
      g.stroke()
    }
    // The house and its cross.
    const [xa, xb, ya, yb] = [X(-HOUSE_W), X(HOUSE_W), Y(CROSS + HOUSE_L), Y(CROSS - HOUSE_L)]
    g.fillStyle = 'rgba(150,196,236,.2)'
    g.fillRect(xa, ya, xb - xa, yb - ya)
    g.strokeStyle = '#f6ead0'
    g.lineWidth = 7
    g.strokeRect(xa, ya, xb - xa, yb - ya)
    g.strokeStyle = 'rgba(246,234,208,.75)'
    g.lineWidth = 3
    for (const d of [0.6, 1.2]) oval(0, CROSS, d, d), g.stroke()
    g.strokeStyle = '#d6503c'
    g.lineWidth = 5
    g.beginPath()
    g.moveTo(X(-0.3), Y(CROSS)), g.lineTo(X(0.3), Y(CROSS))
    g.moveTo(X(0), Y(CROSS - 0.3)), g.lineTo(X(0), Y(CROSS + 0.3))
    g.stroke()
    // From here you throw.
    g.strokeStyle = 'rgba(246,234,208,.7)'
    g.beginPath()
    g.moveTo(X(-0.7), Y(0.35)), g.lineTo(X(0.7), Y(0.35))
    g.stroke()
  })
}

export interface World {
  root: THREE.Group
  /** Where people stand, for their breath. */
  heads: [number, number, number][]
  /** Where it steams: the pot, a chimney. */
  steam: [number, number, number][]
  /** They hop when there is something to cheer. */
  crowd: THREE.Object3D[]
  flags: THREE.Mesh[]
  dispose: () => void
}

export function buildWorld(rink: Rink): World {
  const root = new THREE.Group(), around = new THREE.Group(), r = rng(rink.id.charCodeAt(0) * 31), back = -3, end = rink.end
  const heads: World['heads'] = [], steam: World['steam'] = [], crowd: THREE.Object3D[] = [], flags: THREE.Mesh[] = [], halos: Spot3[] = []
  const add = (o: THREE.Object3D, x: number, y: number, yaw = 0, s = 1, h = 0) => {
    o.position.set(x, h, -y)
    o.rotation.y = yaw
    o.scale.setScalar(s)
    around.add(o)
    return o
  }
  const snowy = <T extends THREE.Object3D>(o: T) => {
    bake(o)
    frost(o)
    return o
  }
  const mountain = rink.id === 'bergsee'
  root.add(dome())
  around.add(peaks(5, 210, mountain ? 56 : 44, 26, '#46507e', '#ffc9a6'), peaks(11, 160, mountain ? 34 : 21, 34, mountain ? '#26305a' : '#343f69', mountain ? '#8f86b0' : '#6b719a'))

  // Snow all around, with holes where the ice is.
  const land = new THREE.Shape([[-70, -14], [70, -14], [70, 120], [-70, 120]].map(([x, y]) => new THREE.Vector2(x, y)))
  const hole = (pts: [number, number][]) => land.holes.push(new THREE.Path(pts.map(([x, y]) => new THREE.Vector2(x, y))))
  const h = rink.half
  hole([[-h, back], [-h, end], [h, end], [h, back]])
  // More of the lake to look at, for wide windows.
  const round = (cx: number, cy: number, rx: number, ry: number): [number, number][] => Array.from({ length: 26 }, (_, i) => {
    const a = (-i / 26) * TAU, k = 1 + Math.sin(a * 3 + cx) * 0.07
    return [cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]
  })
  const ponds = rink.boards ? [] : [round(-11.5, 17, 6, 9), round(12, 13, 6.5, 8)]
  ponds.forEach(hole)
  const g = new THREE.ShapeGeometry(land)
  g.rotateX(-Math.PI / 2)
  const snow = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: '#dfe8f7', map: snowTex() }))
  snow.position.y = 0.02
  root.add(snow)
  for (const p of ponds) {
    const s = new THREE.ShapeGeometry(new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x, y))))
    s.rotateX(-Math.PI / 2)
    root.add(new THREE.Mesh(s, new THREE.MeshBasicMaterial({ color: '#2c5488', transparent: true, opacity: 0.62 })))
  }

  // The lane.
  const plane = new THREE.PlaneGeometry(h * 2, end - back, rink.bumps.length ? 28 : 1, rink.bumps.length ? 160 : 1)
  plane.rotateX(-Math.PI / 2)
  plane.translate(0, 0, -(end + back) / 2)
  const pos = plane.attributes.position
  for (let i = 0; i < pos.count; i++) pos.setY(i, topAt(rink, pos.getX(i), -pos.getZ(i)))
  const tex = iceTex(rink, back, end)
  tex.anisotropy = 8
  root.add(new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ map: tex, transparent: true })))

  const edge = G()
  if (rink.boards) {
    const a = L('#8a5c36'), b = L('#76502f'), cap = L('#b98a55')
    for (const s of [-1, 1]) {
      for (let i = 0; i < 14; i++) M(edge, box(0.07, 0.34, 1.94), i % 2 ? a : b, [s * (h + 0.035), 0.17, -(-1.4 + i * 1.96)])
      M(edge, box(0.14, 0.05, end - back + 0.4), cap, [s * (h + 0.05), 0.36, -(end + back) / 2])
    }
    M(edge, box(h * 2 + 0.2, 0.34, 0.07), a, [0, 0.17, -(end + 0.035)])
    M(edge, box(h * 2 + 0.3, 0.05, 0.14), cap, [0, 0.36, -(end + 0.05)])
  } else {
    const bank = S('#e4ecf8')
    for (const s of [-1, 1]) M(edge, cyl(0.2, 0.2, end - back + 0.5, 8), bank, [s * (h + 0.15), 0, -(end + back) / 2], [Math.PI / 2, 0, 0], [1.2, 1, 0.75])
    M(edge, cyl(0.24, 0.24, h * 2 + 0.6, 8), bank, [0, 0, -(end + 0.15)], [0, 0, Math.PI / 2], [0.85, 1, 1.2])
    for (let i = 0; i < 46; i++) M(edge, new THREE.IcosahedronGeometry(0.1 + r() * 0.15, 0), bank, [(i % 2 ? 1 : -1) * (h + 0.16 + r() * 0.3), 0.04, -(back + r() * (end - back))], [r() * 3, r() * 3, 0])
  }
  around.add(bake(edge))
  const lamps: Spot3[] = []
  for (let y = 1.5; y < end; y += 3.4) for (const s of [-1, 1]) lamps.push([s * (h + (rink.boards ? 0.42 : 0.62)), 0, -y])
  scatter(around, bake(iceLamp()), lamps, { shadow: false })
  for (const [x, , z] of lamps) halos.push([x, 0.22, z, 0.95])

  // Mulled wine behind the house, where everybody looks anyway.
  const booth = bake(stand()), bx = rink.boards ? 2.6 : 1.7, by = end + 3.6
  add(booth, bx, by, -0.12)
  steam.push([bx - 0.85, 1.6, -by + 0.62])
  halos.push([bx - 1.8, 2.3, -by + 1.5, 2], [bx + 1.8, 2.3, -by + 1.5, 2], [bx, 1.7, -by + 0.9, 5])
  const spots: [number, number, number][] = [[-1.7, end + 1.7, 0.2], [-0.9, end + 1.5, -0.15], [-2.7, end + 2.4, 0.5], [bx + 2.5, end + 2.2, -0.6], [h + 1.2, 20.5, -1.3], [h + 1.5, 18.6, -1.7], [-h - 1.3, 19.4, 1.5], [-h - 1.2, 22.4, 1.2], [-h - 1.6, 10.6, 1.7], [h + 1.7, 11.8, -1.5]]
  spots.forEach(([x, y, yaw], i) => {
    const o = add(bake(villager(i)), x, y, yaw, 0.92 + r() * 0.14)
    o.userData.y = 0
    crowd.push(o)
    heads.push([x + Math.sin(yaw) * 0.3, 1.56, -y + Math.cos(yaw) * 0.35])
  })
  // Bulbs on lines behind the house: in front of it they would hang in the camera.
  const line = G()
  for (const [y, sag] of [[CROSS + 3.6, 0.5], [end + 2.3, 0.7]] as const) {
    const w = h + 1, high = 3.1, at = (u: number) => high - Math.sin(u * Math.PI) * sag
    for (const s of [-1, 1]) M(line, cyl(0.05, 0.07, high + 0.2, 6), L(DARKWOOD), [s * w, high / 2, -y])
    M(line, tube(Array.from({ length: 7 }, (_, i) => [(i / 6 - 0.5) * 2 * w, at(i / 6), -y] as [number, number, number]), 0.012, 12), S('#1b1512'))
    for (let i = 1; i < 10; i++) {
      const p: [number, number, number] = [(i / 10 - 0.5) * 2 * w, at(i / 10) - 0.08, -y]
      M(line, sph(0.055, 6, 5), GLOW(['#ffd98a', '#ff9d6e', '#ffe9b8'][i % 3]), p)
      halos.push([...p, 0.6])
    }
  }
  around.add(bake(line))

  const trees: Spot3[] = [], free = (x: number, y: number) => ponds.every((p) => Math.hypot(x - p.reduce((a, q) => a + q[0], 0) / p.length, (y - p.reduce((a, q) => a + q[1], 0) / p.length) * 0.75) > 7.6)
  const wood = (n: number, x0: number, x1: number, y0: number, y1: number) => {
    for (let i = 0; i < n; i++) {
      const x = (r() < 0.5 ? -1 : 1) * (x0 + r() * (x1 - x0)), y = y0 + r() * (y1 - y0)
      if (free(x, y)) trees.push([x, 0, -y, 0.55 + r() * 0.6, r() * 6])
    }
  }
  if (rink.id === 'weiher') {
    const p = rink.posts[0]
    add(snowy(duckHouse()), p.x, p.y, 0.35)
    add(snowy(church()), -3.5, 64, 0.35, 0.8)
    for (const [x, y, w, yaw] of [[12, 54, 7, -0.45], [-15, 52, 6.4, 0.5], [-24, 42, 7, 0.7], [25, 40, 7, -0.9]]) {
      add(snowy(house(w, 5, 6, L('#e6dcc4'), { pane: LIT, flowers: false })), x, y, yaw)
      halos.push([x, 1.6, -y + 3.6, 6])
    }
    add(snowy(snowman()), -4.6, 24.5, 0.6, 0.6)
    wood(70, 8, 46, 20, 80)
    const reed = G()
    for (let i = 0; i < 7; i++) M(reed, cyl(0.012, 0.02, 0.9 + r() * 0.5, 4), S('#a98d55'), [(r() - 0.5) * 0.4, 0.45, (r() - 0.5) * 0.4], [(r() - 0.5) * 0.3, 0, (r() - 0.5) * 0.3])
    scatter(around, bake(reed), Array.from({ length: 26 }, (_, i): Spot3 => [(i % 2 ? 1 : -1) * (h + 1 + r() * 2.4), 0, -(1 + r() * 17), 0.8 + r() * 0.5, r() * 6]), { shadow: false })
  } else if (rink.id === 'brauhof') {
    add(snowy(brewery()), 0, 38)
    for (let i = 0; i < 7; i++) halos.push([-10.8 + i * 3.6, 2.2, -33.8, 4.6])
    steam.push([10.4, 17.4, -37])
    for (const s of [-1, 1]) add(snowy(house(9, 6.4, 16, L(s < 0 ? '#d8c39a' : '#c9b8a8'), { pane: LIT, flowers: false })), s * 13, 17, s * -Math.PI / 2)
    const kegs: Spot3[] = []
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) kegs.push([s * (h + 1.35 + (i % 2) * 0.72), 0, -(4.5 + i * 0.8 + (s > 0 ? 9 : 0))])
    for (const s of [-1, 1]) for (let i = 0; i < 2; i++) kegs.push([s * (h + 1.7), 0.9, -(5.6 + i * 0.8 + (s > 0 ? 9 : 0))])
    scatter(around, snowy(barrel()), kegs, { shadow: false })
    wood(12, 22, 44, 30, 70)
  } else {
    add(snowy(hut()), -7.5, 34, 0.5)
    halos.push([-6.6, 1.5, -31, 5])
    steam.push([-6.8, 5.6, -34.6])
    add(snowy(snowman()), 5.4, 25, -0.6, 0.6)
    const rock = G()
    M(rock, new THREE.IcosahedronGeometry(1, 0), L('#6f7488'), [0, 0.3, 0], [0.4, 0.3, 0], [1.3, 0.8, 1])
    scatter(around, snowy(rock), Array.from({ length: 14 }, (): Spot3 => [(r() < 0.5 ? -1 : 1) * (4.5 + r() * 16), 0, -(26 + r() * 22), 0.5 + r() * 1.1, r() * 6]), { shadow: false })
    wood(110, 7, 52, 24, 90)
    for (const [x, y] of [[-h - 0.7, 9], [h + 0.7, 15.4], [-h - 0.7, 23.6]]) {
      add(bake(flag()), x, y)
      const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.42, 6, 1), new THREE.MeshLambertMaterial({ color: '#d6503c', side: THREE.DoubleSide }))
      cloth.geometry.translate(0.45, 0, 0)
      cloth.position.set(x, 2.32, -y)
      root.add(cloth)
      flags.push(cloth)
    }
  }
  scatter(around, snowy(spruce()), trees, { shadow: false })

  // All the glows in one draw call.
  const glow = new THREE.BufferGeometry()
  glow.setAttribute('position', new THREE.Float32BufferAttribute(halos.flatMap(([x, y, z]) => [x, y, z]), 3))
  glow.setAttribute('size', new THREE.Float32BufferAttribute(halos.map((q) => q[3] ?? 1), 1))
  const mat = new THREE.PointsMaterial({ map: haloTex(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, size: 1, fog: false })
  mat.onBeforeCompile = (s) => {
    s.vertexShader = 'attribute float size;\n' + s.vertexShader.replace('uniform float size;', '').replace('gl_PointSize = size;', 'gl_PointSize = size;')
  }
  around.add(new THREE.Points(glow, mat))

  root.add(around)
  // The second world, under the ice.
  const mirror = around.clone()
  mirror.scale.y = -1
  root.add(mirror)

  root.add(new THREE.HemisphereLight('#a9bdf0', '#7a6f92', 2.1))
  const sun = new THREE.DirectionalLight('#ffb98a', 1.7)
  sun.position.set(-30, 16, -34)
  const fill = new THREE.DirectionalLight('#8fa6e8', 0.9)
  fill.position.set(10, 20, 30)
  const warm = new THREE.PointLight('#ffb060', 40, 16, 1.8)
  warm.position.set(bx, 2.2, -by + 2)
  root.add(sun, fill, warm)
  return {
    root, heads, steam, crowd, flags,
    dispose: () => root.traverse((o) => {
      const m = o as THREE.Mesh
      m.geometry?.dispose()
      for (const x of [m.material ?? []].flat() as THREE.MeshBasicMaterial[]) x.map?.dispose()
    }),
  }
}
export const FOG = SKY.fog
