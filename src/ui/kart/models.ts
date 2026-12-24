// Drivers, vehicles and items, all from primitives. Models look along +z.
import * as THREE from 'three'
import { DRIVERS, type DriverId, type ItemId, type VehicleId } from '../../game/kart/catalog'
import { bake, box, canvasTex, cone, cyl, DISPLAY, G, GLOW, L, lathe, live, M, rbox, rng, S, shape, slab, sph, TAU, TEX, torus, tube, type V } from './kit'

export const C = {
  wood: S('#b0713a'), dark: L('#6b3f1d'), pale: S('#d9a765'), iron: S('#3b4048'), white: S('#fbf7ea'), cream: S('#f3e3bd'), pink: S('#f0a59b'), brown: S('#7d4422'),
  black: S('#1b1a1e'), gold: S('#f0b429'), red: S('#b3232f'), blue: S('#1f5fae'), leaf: S('#2f7a3a'), spruce: L('#1f5c40'), spruce2: L('#2b7050'), tan: S('#c98b52'),
  coal: S('#2b2430'), stone: L('#c9ccd0'), eye: S('#ffffff'), skin: S('#f1bf98'), roof: L('#8c4a2b'), leather: S('#8a5a2e'),
}
export const PETALS = ['#d8303c', '#fbf7ea', '#f0b429', '#3f78c9', '#e87aa4']
export const petals = PETALS.map((c) => S(c))
type P = THREE.Object3D

/** Bauernmalerei on the back board: two tulips and the start number. */
function folkArt(bg: string, num: string) {
  return canvasTex(256, 160, (x, w, h) => {
    x.fillStyle = bg
    x.fillRect(0, 0, w, h)
    x.strokeStyle = '#f0b429'
    x.lineWidth = 7
    x.strokeRect(11, 11, w - 22, h - 22)
    for (const side of [-1, 1]) {
      x.save()
      x.translate(w / 2 + side * 82, 62)
      x.rotate(side * 0.25)
      x.scale(1.2, 1.2)
      x.strokeStyle = x.fillStyle = '#6fae52'
      x.lineWidth = 4
      x.beginPath()
      x.moveTo(0, 0)
      x.quadraticCurveTo(8, 18, 0, 36)
      x.stroke()
      for (const q of [-1, 1]) {
        x.beginPath()
        x.ellipse(q * 9, 22, 4, 11, q * 0.8, 0, TAU)
        x.fill()
      }
      x.fillStyle = '#e4505a'
      for (const q of [-0.5, 0.5, 0]) {
        x.beginPath()
        x.ellipse(q * 13, -8, 7, 15, q * 0.8, 0, TAU)
        x.fill()
      }
      x.restore()
    }
    x.fillStyle = '#fbf7ea'
    x.beginPath()
    x.arc(w / 2, h / 2, 46, 0, TAU)
    x.fill()
    x.fillStyle = bg
    x.font = `800 74px ${DISPLAY}`
    x.textAlign = 'center'
    x.textBaseline = 'middle'
    x.fillText(num, w / 2, h / 2 + 3)
  })
}
const board = (p: P, bg: string, num: string, pos: V) => {
  const g = G(p, pos, [0.08, Math.PI, 0])
  M(g, rbox(1.23, 0.8, 0.1, 0.05), C.gold)
  M(g, new THREE.PlaneGeometry(1.15, 0.72), TEX(folkArt(bg, num)), [0, 0, 0.056])
}

// ---------- vehicles ----------
const staves = (c1: string, c2: string, n: number) =>
  TEX(
    canvasTex(512, 32, (x, w, h) => {
      for (let i = 0; i < n; i++) {
        x.fillStyle = i % 2 ? c1 : c2
        x.fillRect((i * w) / n, 0, w / n + 1, h)
        x.fillStyle = 'rgba(50,25,5,.55)'
        x.fillRect((i * w) / n, 0, 3, h)
      }
    }),
    { side: THREE.DoubleSide },
  )
let woods: Record<'stave' | 'oak' | 'bark' | 'wicker', THREE.MeshLambertMaterial> | null = null
const W = () =>
  (woods ??= {
    stave: staves('#c98d4d', '#b87a3c', 18),
    oak: staves('#a5622c', '#8f5122', 16),
    bark: staves('#6a4426', '#59371d', 26),
    wicker: TEX(
      canvasTex(256, 128, (x, w, h) => {
        x.fillStyle = '#7a4f28'
        x.fillRect(0, 0, w, h)
        for (let j = 0; j < 8; j++)
          for (let i = 0; i < 16; i++) {
            x.fillStyle = (i + j) % 2 ? '#d8a765' : '#b98343'
            x.fillRect(i * 16 + 1, j * 16 + 2, 15, 12)
          }
      }),
      { side: THREE.DoubleSide },
    ),
  })

function spoked(r: number, tyre = C.iron, w = 0.12) {
  const g = new THREE.Group()
  M(g, torus(r - w / 2, w / 2, 6, 20), tyre, [0, 0, 0], [0, Math.PI / 2, 0])
  M(g, cyl(0.1, 0.1, w + 0.12, 8), C.gold, [0, 0, 0], [0, 0, Math.PI / 2])
  for (let i = 0; i < 4; i++) M(g, box(0.05, r * 1.8, 0.07), C.red, [0, 0, 0], [(i * Math.PI) / 4, 0, 0])
  return g
}
function cheeseWheel(r: number) {
  const g = new THREE.Group()
  M(g, cyl(r, r, 0.26, 20), S('#e9a92f'), [0, 0, 0], [0, 0, Math.PI / 2])
  for (const s of [-1, 1]) {
    M(g, cyl(r * 0.86, r * 0.86, 0.02, 20), S('#ffdf83'), [s * 0.13, 0, 0], [0, 0, Math.PI / 2])
    for (let i = 0; i < 6; i++) {
      const q = r * (0.35 + (i % 2) * 0.3)
      M(g, sph(0.045 + (i % 3) * 0.018, 6, 5), S('#d99a25'), [s * 0.14, Math.cos(i * 1.9) * q, Math.sin(i * 1.9) * q], [0, 0, 0], [0.25, 1, 1])
    }
  }
  return g
}
function tractorWheel(r: number) {
  const g = new THREE.Group()
  M(g, cyl(r, r, 0.3, 18), C.black, [0, 0, 0], [0, 0, Math.PI / 2])
  for (let i = 0; i < 12; i++) M(g, box(0.34, 0.09, 0.12), C.black, [0, Math.cos((i / 12) * TAU) * r, Math.sin((i / 12) * TAU) * r], [(i / 12) * TAU, 0, 0])
  for (const s of [-1, 1]) M(g, cyl(r * 0.6, r * 0.6, 0.04, 16), C.red, [s * 0.15, 0, 0], [0, 0, Math.PI / 2])
  M(g, cyl(0.09, 0.09, 0.42, 8), C.gold, [0, 0, 0], [0, 0, Math.PI / 2])
  return g
}

interface Ride {
  body: (b: P) => void
  /** Where the driver sits and where the number board hangs. */
  seat: V
  board: V
  wheel?: (r: number) => THREE.Group
  /** Radius front and rear. */
  r?: [number, number]
  /** Half track width, half wheelbase. */
  axle?: [number, number]
}
const RIDES: Record<VehicleId, Ride> = {
  tub: {
    seat: [0, 0.62, -0.1],
    board: [0, 0.98, -1.12],
    body(b) {
      M(b, cyl(0.82, 0.68, 0.72, 24, true), W().stave, [0, 0.8, 0], [0, 0, 0], [1, 1, 1.28])
      M(b, cyl(0.68, 0.68, 0.06, 24), C.dark, [0, 0.5, 0], [0, 0, 0], [1, 1, 1.28])
      for (const [y, s] of [[0.62, 0.74], [1.02, 0.81]]) M(b, torus(s, 0.035, 5, 26), C.gold, [0, y, 0], [Math.PI / 2, 0, 0], [1, 1.28, 1])
      for (const x of [-1, 1]) M(b, box(0.1, 0.3, 0.34), C.wood, [x * 0.8, 1.22, 0])
      for (let i = 0; i < 7; i++) M(b, sph(0.13 + (i % 3) * 0.05, 8, 6), C.white, [Math.sin(i * 2.2) * 0.55, 1.15, 0.45 + Math.cos(i * 2.2) * 0.35]) // suds
    },
  },
  barrel: {
    seat: [0, 1.18, -0.1],
    board: [0, 0.95, -1.13],
    body(b) {
      M(b, lathe([[0, -1.05], [0.52, -1.05], [0.66, -0.55], [0.72, 0], [0.66, 0.55], [0.52, 1.05], [0, 1.05]], 22), W().oak, [0, 0.82, 0], [Math.PI / 2, 0, 0])
      for (const [z, r] of [[-0.8, 0.6], [-0.35, 0.7], [0.35, 0.7], [0.8, 0.6]]) M(b, torus(r, 0.04, 5, 24), C.iron, [0, 0.82, z])
      M(b, cyl(0.07, 0.09, 0.32, 8), C.gold, [0, 0.72, 1.18], [Math.PI / 2, 0, 0])
      M(b, cyl(0.46, 0.5, 0.18, 18), C.dark, [0, 1.42, -0.15])
    },
  },
  log: {
    seat: [0, 0.98, 0.05],
    board: [0, 0.82, -1.34],
    r: [0.36, 0.36],
    body(b) {
      M(b, cyl(0.52, 0.52, 2.5, 16), W().bark, [0, 0.78, 0], [Math.PI / 2, 0, 0])
      for (const z of [-1.26, 1.26]) {
        M(b, cyl(0.47, 0.47, 0.03, 16), C.pale, [0, 0.78, z], [Math.PI / 2, 0, 0])
        for (const r of [0.3, 0.15]) M(b, torus(r, 0.02, 4, 16), C.wood, [0, 0.78, z * 1.015])
      }
      M(b, cyl(0.1, 0.13, 0.5, 7), C.dark, [0.5, 1.15, 0.7], [0, 0, -0.8])
      M(b, sph(0.17, 8, 6), C.leaf, [0.72, 1.36, 0.7], [0, 0, 0], [1, 0.5, 1])
    },
  },
  sled: {
    seat: [0, 1.0, -0.1],
    board: [0, 1.3, -1.08],
    body(b) {
      for (const x of [-0.5, 0.5]) {
        M(b, box(0.1, 0.12, 1.9), C.red, [x, 0.55, -0.1])
        M(b, tube([[x, 0.55, 0.85], [x, 0.62, 1.2], [x, 1.0, 1.42], [x * 0.95, 1.45, 1.25], [x * 0.9, 1.6, 0.95]], 0.065), C.red)
        for (const z of [-0.8, 0.1]) M(b, box(0.09, 0.4, 0.09), C.wood, [x, 0.76, z])
      }
      for (let i = 0; i < 6; i++) M(b, box(1.2, 0.06, 0.24), i % 2 ? C.pale : C.wood, [0, 0.98, -0.95 + i * 0.32])
      for (let i = 0; i < 14; i++) M(b, box(0.05, 0.05, 0.5), S('#e6c25a'), [Math.sin(i * 1.7) * 0.5, 1.05, -0.75 + Math.cos(i * 2.3) * 0.2], [0.2, i, 0])
    },
  },
  basket: {
    seat: [0, 0.85, 0.02],
    board: [0, 0.95, -1.06],
    body(b) {
      M(b, cyl(0.84, 0.6, 0.9, 18, true), W().wicker, [0, 0.86, 0], [0, 0, 0], [1, 1, 1.2])
      M(b, cyl(0.6, 0.6, 0.06, 18), C.dark, [0, 0.45, 0], [0, 0, 0], [1, 1, 1.2])
      M(b, torus(0.84, 0.07, 6, 24), C.dark, [0, 1.31, 0], [Math.PI / 2, 0, 0], [1, 1.2, 1])
      const ember = GLOW('#ff8a2a')
      for (let i = 0; i < 9; i++) M(b, new THREE.DodecahedronGeometry(0.17), i % 3 ? C.coal : ember, [Math.sin(i * 2.4) * 0.45, 1.2, -0.5 + Math.cos(i * 2.4) * 0.28])
    },
  },
  cheese: {
    seat: [0, 0.6, 0.02],
    board: [0, 1.0, -1.04],
    wheel: cheeseWheel,
    r: [0.42, 0.42],
    body(b) {
      M(b, rbox(1.25, 0.16, 2.1, 0.07), C.pale, [0, 0.62, 0])
      M(b, rbox(1.0, 0.5, 0.5, 0.08), C.blue, [0, 0.95, -0.72])
      M(b, new THREE.CylinderGeometry(0.55, 0.55, 0.36, 18, 1, false, 0.5, TAU - 1), S('#ffd86e', true), [0, 0.88, 0.72])
    },
  },
  swan: {
    seat: [0, 0.85, -0.25],
    board: [0, 1.0, -1.2],
    body(b) {
      const w = S('#ffffff')
      M(b, sph(0.8, 18, 12), w, [0, 0.72, -0.05], [0, 0, 0], [0.9, 0.55, 1.45])
      M(b, tube([[0, 0.75, 0.95], [0, 1.25, 1.35], [0, 1.75, 1.2], [0, 2.05, 1.15], [0, 2.15, 1.4]], 0.15, 26), w)
      M(b, sph(0.2, 12, 10), w, [0, 2.14, 1.42], [0, 0, 0], [0.9, 0.9, 1.2])
      M(b, cone(0.09, 0.32, 8), S('#ef7f1a'), [0, 2.09, 1.72], [Math.PI / 2 + 0.2, 0, 0])
      for (const x of [-1, 1]) {
        M(b, sph(0.035, 6, 5), C.black, [x * 0.15, 2.2, 1.5])
        for (let i = 0; i < 4; i++) M(b, sph(0.34, 10, 8), w, [x * (0.72 + i * 0.02), 0.95 + i * 0.12, 0.25 - i * 0.32], [0.5, 0, 0], [0.22, 0.75, 1.25 - i * 0.14])
      }
      const crown = G(b, [0, 2.34, 1.38], [0.1, 0, 0])
      M(crown, cyl(0.14, 0.12, 0.1, 10), C.gold)
      for (let i = 0; i < 5; i++) M(crown, cone(0.04, 0.12, 5), C.gold, [Math.sin((i / 5) * TAU) * 0.12, 0.09, Math.cos((i / 5) * TAU) * 0.12])
      M(b, torus(0.62, 0.05, 6, 22), C.gold, [0, 1.02, -0.25], [Math.PI / 2, 0, 0], [1, 1.1, 1])
    },
  },
  bulldog: {
    seat: [0, 1.0, -0.62],
    board: [0, 0.98, -1.3],
    wheel: tractorWheel,
    r: [0.34, 0.62],
    axle: [0.8, 0.82],
    body(b) {
      const g = S('#3f7a35')
      M(b, rbox(0.7, 0.62, 1.35, 0.12), g, [0, 0.95, 0.55])
      M(b, rbox(0.95, 0.2, 0.95, 0.08), g, [0, 0.8, -0.62])
      M(b, box(0.5, 0.42, 0.05), C.iron, [0, 0.95, 1.24])
      for (let i = 0; i < 5; i++) M(b, box(0.04, 0.42, 0.07), C.cream, [-0.18 + i * 0.09, 0.95, 1.25])
      M(b, cyl(0.07, 0.07, 0.8, 8), C.iron, [0.18, 1.6, 0.75])
      M(b, cyl(0.1, 0.08, 0.12, 8), C.iron, [0.18, 2.02, 0.75])
      for (const x of [-1, 1]) {
        M(b, sph(0.13, 10, 8), C.gold, [x * 0.42, 1.22, 1.1])
        M(b, torus(0.68, 0.11, 5, 14, Math.PI), g, [x * 0.82, 0.66, -0.82], [0, Math.PI / 2, 0])
      }
    },
  },
}

// ---------- drivers ----------
interface Look {
  fur: THREE.Material
  belly?: THREE.Material
  r?: number
  head?: V
  snout?: { r: number; m: THREE.Material; p: V; s: V }
  eyeX?: number
  eyeY?: number
  coat?: THREE.Material
  hands?: THREE.Material
}
function figure(o: Look) {
  const { fur, belly = fur, r = 0.43, head = [1, 1, 1], snout, eyeX = 0.17, eyeY = 0.1, coat, hands = fur } = o
  const g = new THREE.Group()
  M(g, sph(0.46), coat ?? fur, [0, 0.32, 0], [0, 0, 0], [0.95, 1.1, 0.82])
  if (!coat) M(g, sph(0.35), belly, [0, 0.32, 0.12], [0, 0, 0], [0.9, 1.1, 0.8])
  for (const x of [-1, 1]) {
    M(g, cyl(0.1, 0.12, 0.62, 8), coat ?? fur, [x * 0.38, 0.4, 0.3], [1.15, 0, -x * 0.32])
    M(g, sph(0.13, 8, 6), hands, [x * 0.27, 0.53, 0.6])
  }
  M(g, torus(0.25, 0.04, 6, 16), C.dark, [0, 0.52, 0.66], [-0.5, 0, 0])
  const h = G(g, [0, 1.12, 0.06])
  live(h)
  M(h, sph(r, 18, 14), fur, [0, 0, 0], [0, 0, 0], head)
  if (snout) M(h, sph(snout.r, 12, 9), snout.m, snout.p, [0, 0, 0], snout.s)
  const ez = r * head[2] * 0.86
  for (const x of [-1, 1]) {
    M(h, sph(0.1, 10, 8), C.eye, [x * eyeX, eyeY, ez], [0, 0, 0], [1, 1.25, 0.6])
    M(h, sph(0.055, 8, 6), C.black, [x * eyeX * 0.93, eyeY, ez + 0.05])
  }
  return { g, h }
}
export function wreath(p: P, y: number, r: number, n = 13, tilt = 0.12) {
  const w = G(p, [0, y, 0], [tilt, 0, 0])
  M(w, torus(r, 0.07, 5, 20), C.leaf, [0, 0, 0], [Math.PI / 2, 0, 0])
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU
    M(w, sph(0.095 + (i % 3) * 0.02, 7, 5), petals[i % 5], [Math.cos(a) * r, 0.05, Math.sin(a) * r])
    M(w, sph(0.04, 5, 4), i % 5 === 2 ? C.white : C.gold, [Math.cos(a) * (r + 0.08), 0.09, Math.sin(a) * (r + 0.08)])
  }
  return w
}
const horn = (h: P, x: number, pts: V[], r: number, m: THREE.Material = C.cream) => M(h, tube(pts.map(([a, b, c]): V => [a * x, b, c]), r, 14), m)
const LR = [-1, 1]

const FIGURES: Record<DriverId, () => { g: THREE.Group; h: THREE.Group }> = {
  zenzi() {
    const f = figure({ fur: C.brown, belly: C.white, r: 0.42, head: [0.95, 1.05, 0.95], snout: { r: 0.26, m: C.pink, p: [0, -0.17, 0.34], s: [1.2, 0.85, 0.85] }, eyeX: 0.19 })
    const { g, h } = f
    M(h, sph(0.2, 12, 10), C.white, [0, 0.14, 0.27], [0, 0, 0], [0.6, 1.4, 0.85])
    for (const x of LR) {
      M(h, sph(0.17, 10, 8), C.brown, [x * 0.48, 0.1, 0], [0, 0, x * 0.35], [1.4, 0.55, 0.7])
      horn(h, x, [[0.24, 0.3, 0], [0.46, 0.42, 0], [0.52, 0.66, 0.04]], 0.07)
      M(h, sph(0.035, 6, 5), C.brown, [x * 0.1, -0.13, 0.57])
    }
    wreath(h, 0.4, 0.33)
    M(g, lathe([[0, 0.2], [0.08, 0.2], [0.13, 0], [0.18, -0.14], [0, -0.14]], 12), C.gold, [0, 0.64, 0.42])
    return f
  },
  wolpi() {
    const f = figure({ fur: C.tan, belly: C.cream, r: 0.4, snout: { r: 0.17, m: C.cream, p: [0, -0.12, 0.33], s: [1.15, 0.8, 0.8] } })
    const { g, h } = f
    M(h, sph(0.05, 8, 6), C.pink, [0, -0.05, 0.47])
    for (const x of LR) {
      M(h, box(0.055, 0.13, 0.03), C.white, [x * 0.035, -0.27, 0.42])
      M(h, sph(0.16, 10, 8), C.tan, [x * 0.2, 0.62, -0.08], [0.1, 0, -x * 0.22], [0.75, 2.6, 0.5])
      M(h, sph(0.1, 8, 6), C.pink, [x * 0.205, 0.62, -0.02], [0.1, 0, -x * 0.22], [0.7, 2.7, 0.35])
      horn(h, x, [[0.12, 0.34, 0.12], [0.34, 0.62, 0.14], [0.42, 0.95, 0.1]], 0.045, C.dark)
      horn(h, x, [[0.32, 0.6, 0.14], [0.52, 0.7, 0.2], [0.56, 0.84, 0.22]], 0.04, C.dark)
      for (let i = 0; i < 4; i++) M(g, sph(0.2, 8, 6), i % 2 ? C.white : C.blue, [x * (0.5 + i * 0.13), 0.62 + i * 0.13, -0.32], [0, 0, -x * (0.7 + i * 0.08)], [0.42, 1.55 - i * 0.16, 0.28])
    }
    return f
  },
  alte() {
    const f = figure({ fur: C.pink, r: 0.46, head: [1.08, 0.95, 0.95], snout: { r: 0.2, m: S('#e58578'), p: [0, -0.08, 0.42], s: [1.15, 0.85, 0.7] }, eyeY: 0.13, coat: C.leaf })
    const { g, h } = f
    for (const x of LR) {
      M(h, sph(0.035, 6, 5), C.brown, [x * 0.07, -0.08, 0.56])
      M(h, cone(0.17, 0.34, 7), C.pink, [x * 0.33, 0.4, 0.05], [0.45, 0, -x * 0.5], [1, 1, 0.5])
      M(g, box(0.09, 0.75, 0.05), C.red, [x * 0.2, 0.42, 0.37], [0.1, 0, x * 0.1])
    }
    hat(h, C.leaf, [0.01, 0.41, -0.05], true)
    return f
  },
  waldi() {
    const fur = S('#8a3f1c')
    const f = figure({ fur, belly: S('#d08a48'), r: 0.36, head: [0.95, 0.95, 1.05], snout: { r: 0.19, m: S('#c77b3c'), p: [0, -0.09, 0.46], s: [0.85, 0.72, 1.7] }, eyeX: 0.15 })
    const { g, h } = f
    M(h, sph(0.08, 8, 6), C.black, [0, -0.03, 0.78])
    for (const x of LR) M(h, sph(0.2, 10, 8), S('#6d2f13'), [x * 0.38, -0.14, -0.02], [0.1, 0, x * 0.2], [0.42, 1.6, 0.9])
    M(g, sph(0.34, 12, 9), fur, [0, 0.12, -0.55], [0, 0, 0], [0.9, 0.8, 1.4])
    M(g, tube([[0, 0.25, -0.95], [0, 0.5, -1.12], [0, 0.85, -1.1]], 0.06, 10), fur)
    M(g, torus(0.24, 0.09, 6, 16), C.red, [0, 0.74, 0.05], [Math.PI / 2 + 0.2, 0, 0])
    M(g, cone(0.19, 0.3, 4), C.red, [0, 0.56, 0.36], [Math.PI, 0.78, 0], [1, 1, 0.4])
    return f
  },
  kramperl() {
    const fur = S('#5a4660')
    const f = figure({ fur, belly: S('#7a6278'), r: 0.4, snout: { r: 0.16, m: C.red, p: [0, -0.12, 0.33], s: [1.2, 0.8, 0.7] }, eyeY: 0.09 })
    const { h } = f
    for (const x of LR) {
      horn(h, x, [[0.2, 0.28, 0.06], [0.42, 0.55, 0], [0.4, 0.88, -0.16], [0.2, 1.0, -0.36]], 0.085)
      M(h, cone(0.1, 0.36, 7), fur, [x * 0.45, 0.06, -0.02], [0, 0, -x * 1.25])
      M(h, box(0.05, 0.1, 0.03), C.white, [x * 0.08, -0.24, 0.41])
      M(h, box(0.2, 0.05, 0.05), C.coal, [x * 0.17, 0.27, 0.35], [0, 0, x * 0.4])
    }
    M(h, sph(0.09, 8, 6), C.red, [0, -0.3, 0.38], [0.5, 0, 0], [0.8, 1.9, 0.4])
    for (let i = 0; i < 9; i++) M(h, cone(0.09, 0.3, 5), S('#45354a'), [Math.sin(i * 0.7 - 2.8) * 0.33, 0.12 - (i % 2) * 0.2, -0.24], [-1.6, 0, 0])
    return f
  },
  mankei() {
    const fur = S('#a8845c')
    const f = figure({ fur, belly: C.cream, r: 0.42, head: [1.08, 0.95, 0.95], snout: { r: 0.2, m: C.cream, p: [0, -0.14, 0.31], s: [1.25, 0.8, 0.75] }, eyeY: 0.08, coat: S('#3a6fb5') })
    const { h } = f
    M(h, sph(0.07, 8, 6), C.black, [0, -0.05, 0.46])
    for (const x of LR) {
      M(h, box(0.07, 0.17, 0.03), C.white, [x * 0.04, -0.29, 0.4])
      M(h, sph(0.11, 8, 6), S('#8a6a45'), [x * 0.35, 0.28, -0.05])
      M(h, sph(0.12, 8, 6), C.pink, [x * 0.3, -0.13, 0.27], [0, 0, 0], [1, 0.8, 0.5])
    }
    M(h, cyl(0.44, 0.44, 0.045, 18), C.gold, [0, 0.33, 0], [-0.08, 0, 0])
    M(h, cyl(0.24, 0.27, 0.18, 16), C.gold, [0, 0.43, 0], [-0.08, 0, 0])
    M(h, torus(0.265, 0.03, 5, 18), C.red, [0, 0.38, 0], [Math.PI / 2, 0, 0])
    return f
  },
  sepp() {
    const f = figure({ fur: C.skin, r: 0.42, head: [1, 1.02, 0.95], eyeY: 0.08, coat: C.white, hands: C.skin })
    const { g, h } = f
    M(g, sph(0.47, 14, 8), C.leather, [0, 0.12, 0], [0, 0, 0], [0.98, 0.7, 0.86]) // Lederhosn
    for (const x of LR) {
      M(g, box(0.09, 0.62, 0.05), C.leather, [x * 0.2, 0.48, 0.36], [-0.12, 0, x * 0.06])
      M(g, cyl(0.17, 0.15, 0.4, 9), C.leather, [x * 0.2, 0.0, 0.38], [1.3, 0, 0])
      horn(h, x, [[0, -0.12, 0.42], [0.2, -0.1, 0.42], [0.36, -0.02, 0.32], [0.46, 0.12, 0.26]], 0.065, C.brown) // moustache
      M(h, sph(0.1, 8, 6), C.pink, [x * 0.27, -0.06, 0.3], [0, 0, 0], [1, 0.8, 0.5])
      M(h, sph(0.09, 8, 6), C.skin, [x * 0.42, 0, 0])
      M(h, box(0.17, 0.05, 0.05), C.brown, [x * 0.17, 0.24, 0.35], [0, 0, x * -0.15])
    }
    M(g, box(0.36, 0.09, 0.05), C.leather, [0, 0.52, 0.4], [-0.12, 0, 0])
    M(h, sph(0.095, 9, 7), S('#e39a78'), [0, -0.01, 0.44])
    hat(h, S('#4a5a2a'), [0, 0.34, -0.02], false)
    // Gamsbart: the bigger, the better
    const b = G(h, [-0.22, 0.62, -0.16], [-0.25, 0, 0.12])
    for (let i = 0; i < 16; i++) M(b, cone(0.035, 0.52, 4), i % 3 ? C.dark : C.cream, [Math.sin(i * 2.4) * 0.09, 0.2, Math.cos(i * 2.4) * 0.09], [Math.cos(i * 2.4) * 0.35, 0, -Math.sin(i * 2.4) * 0.35])
    return f
  },
  kini() {
    const f = figure({ fur: C.skin, r: 0.41, head: [0.96, 1.05, 0.95], eyeY: 0.08, coat: S('#1c4f9c'), hands: C.white })
    const { g, h } = f
    for (const x of LR) {
      M(h, sph(0.2, 9, 7), C.black, [x * 0.33, 0.12, -0.1], [0, 0, 0], [0.8, 1.35, 1.1]) // those curls
      M(h, sph(0.13, 8, 6), C.black, [x * 0.26, 0.36, 0.1])
      horn(h, x, [[0, -0.13, 0.41], [0.15, -0.14, 0.4], [0.26, -0.08, 0.34]], 0.035, C.black)
      M(g, sph(0.15, 9, 7), C.gold, [x * 0.43, 0.68, 0], [0, 0, 0], [1.25, 0.5, 1])
    }
    M(h, sph(0.36, 14, 9), C.black, [0, 0.18, -0.12])
    M(h, cone(0.06, 0.16, 6), C.black, [0, -0.33, 0.36], [Math.PI, 0, 0])
    M(h, sph(0.07, 8, 6), S('#e8ab84'), [0, -0.01, 0.42])
    // ermine cape and sash
    M(g, torus(0.36, 0.13, 7, 20), C.white, [0, 0.72, -0.03], [Math.PI / 2, 0, 0])
    for (let i = 0; i < 9; i++) M(g, sph(0.035, 5, 4), C.black, [Math.sin(i * 0.7) * 0.46, 0.76, Math.cos(i * 0.7) * 0.46 - 0.03])
    M(g, box(0.13, 0.8, 0.04), C.red, [0, 0.36, 0.4], [-0.1, 0, 0.55])
    const c = G(h, [0, 0.5, -0.02])
    M(c, cyl(0.3, 0.27, 0.16, 16, true), S('#f0b429', true))
    M(c, sph(0.27, 14, 8), C.red, [0, 0.03, 0], [0, 0, 0], [1, 0.8, 1])
    for (let i = 0; i < 8; i++) M(c, sph(0.05, 6, 5), i % 2 ? C.white : C.gold, [Math.sin((i / 8) * TAU) * 0.29, 0.12, Math.cos((i / 8) * TAU) * 0.29])
    M(c, sph(0.07, 7, 6), C.gold, [0, 0.29, 0])
    return f
  },
}
function hat(h: P, felt: THREE.Material, p: V, feather: boolean) {
  const g = G(h, p, [-0.1, 0, 0.08])
  M(g, cyl(0.44, 0.47, 0.06, 18), felt)
  M(g, cyl(0.17, 0.3, 0.33, 14), felt, [0.01, 0.17, -0.01])
  M(g, torus(0.285, 0.035, 5, 18), C.gold, [0, 0.06, 0], [Math.PI / 2, 0, 0])
  if (feather) M(g, cone(0.1, 0.5, 7), C.white, [-0.27, 0.32, -0.05], [-0.2, 0, 0.35], [1, 1, 0.4])
}

// ---------- putting a kart together ----------
export interface KartModel {
  root: THREE.Group
  body: THREE.Object3D
  head: THREE.Object3D
  wheels: { o: THREE.Object3D; r: number }[]
  front: THREE.Object3D[]
}
export function buildKart(d: DriverId, v: VehicleId, num: number): KartModel {
  const ride = RIDES[v]
  const root = new THREE.Group(), body = live(G(root))
  const wheels: KartModel['wheels'] = [], front: THREE.Object3D[] = []
  const [rf, rr] = ride.r ?? [0.4, 0.4], [tw, wb] = ride.axle ?? [0.82, 0.78]
  for (const [z, r] of [[wb, rf], [-wb, rr]]) {
    M(root, cyl(0.055, 0.055, tw * 2, 7), C.iron, [0, r, z], [0, 0, Math.PI / 2])
    for (const x of [-tw, tw]) {
      const hub = live(G(root, [x, r, z])), w = live((ride.wheel ?? spoked)(r))
      hub.add(w)
      wheels.push({ o: w, r })
      if (z > 0) front.push(hub)
    }
  }
  ride.body(body)
  const { g, h } = FIGURES[d]()
  g.position.set(...ride.seat)
  body.add(g)
  board(body, DRIVERS.find((x) => x.id === d)!.color, String(num), ride.board)
  bake(root)
  return { root, body, head: h, wheels, front }
}

/** Just the head, for portraits. */
export function buildHead(d: DriverId): THREE.Group {
  const { h } = FIGURES[d](), g = new THREE.Group()
  h.removeFromParent()
  g.add(bake(h))
  h.position.set(0, 2.05, 0)
  return g
}

// ---------- items ----------
const pretzelCurve: V[] = [[-0.45, -0.5, 0.1], [-0.15, -0.1, 0.12], [0.1, 0.15, 0.08], [0.45, 0.5, 0], [0.85, 0.35, 0], [0.8, -0.2, 0], [0.4, -0.62, 0], [0, -0.72, 0], [-0.4, -0.62, 0], [-0.8, -0.2, 0], [-0.85, 0.35, 0], [-0.45, 0.5, 0], [-0.1, 0.15, -0.08], [0.15, -0.1, 0], [0.45, -0.5, 0.1]]
const ITEM_MODELS: Record<ItemId, (g: THREE.Group) => void> = {
  knoedel(g) {
    M(g, new THREE.IcosahedronGeometry(0.72, 2), L('#ecd9a4'))
    const r = rng(9)
    for (let i = 0; i < 30; i++) {
      const a = r() * TAU, b = Math.acos(2 * r() - 1), q = 0.7
      M(g, box(0.1, 0.06, 0.04), i % 3 ? C.leaf : S('#c78e4c'), [Math.sin(b) * Math.cos(a) * q, Math.cos(b) * q, Math.sin(b) * Math.sin(a) * q], [r() * 3, r() * 3, r() * 3])
    }
  },
  wurst(g) {
    const m = S('#f2ead6')
    for (const [y, z] of [[0.2, -0.12], [-0.25, 0.12]]) {
      M(g, tube([[-0.75, y - 0.12, z], [-0.35, y + 0.1, z], [0.2, y + 0.14, z], [0.75, y - 0.08, z]], 0.2, 22), m)
      for (const x of [-1, 1]) {
        M(g, sph(0.2, 10, 8), m, [x * 0.75, y - (x < 0 ? 0.12 : 0.08), z])
        M(g, cone(0.07, 0.16, 6), C.pale, [x * 0.98, y - 0.14, z], [0, 0, x * 1.4])
      }
    }
    const r = rng(4)
    for (let i = 0; i < 22; i++) M(g, box(0.05, 0.03, 0.02), C.leaf, [(r() - 0.5) * 1.3, (i % 2 ? 0.27 : -0.18) + (r() - 0.5) * 0.12, i % 2 ? 0.08 : 0.32], [0, 0, r() * 3])
  },
  brezn(g) {
    const dough = S('#a2571d')
    M(g, tube(pretzelCurve, 0.15, 90), dough)
    for (const i of [0, 14]) M(g, sph(0.15, 9, 7), dough, pretzelCurve[i])
    const r = rng(5)
    for (let i = 0; i < 26; i++) {
      const p = pretzelCurve[3 + Math.floor(r() * 9)]
      M(g, box(0.06, 0.06, 0.06), C.white, [p[0] + (r() - 0.5) * 0.16, p[1] + (r() - 0.5) * 0.16, 0.13], [r() * 3, r() * 3, 0])
    }
  },
  glocke(g) {
    M(g, lathe([[0, 0.5], [0.26, 0.48], [0.34, 0.3], [0.42, -0.1], [0.6, -0.5], [0.54, -0.5], [0.36, -0.1]], 22), S('#e0a01f', true))
    M(g, sph(0.15), C.iron, [0, -0.55, 0])
    M(g, torus(0.45, 0.02, 5, 24), C.red, [0, -0.08, 0], [Math.PI / 2, 0, 0])
    M(g, box(0.72, 0.2, 0.1), C.red, [0, 0.62, 0])
    M(g, torus(0.36, 0.06, 6, 16, Math.PI), C.dark, [0, 0.68, 0])
  },
  schmalz(g) {
    M(g, lathe([[0, -0.5], [0.42, -0.5], [0.58, -0.1], [0.5, 0.25], [0.56, 0.34], [0.48, 0.34], [0.44, 0.2], [0, 0.2]], 22), S('#2b5fa8', true))
    M(g, sph(0.45, 16, 10), C.cream, [0, 0.24, 0], [0, 0, 0], [1, 0.45, 1])
    for (let i = 0; i < 9; i++) M(g, sph(0.05, 6, 5), C.white, [Math.cos(i * 0.7) * 0.58, -0.08, Math.sin(i * 0.7) * 0.58])
    M(g, box(0.09, 0.75, 0.05), C.pale, [-0.15, 0.6, 0], [0, 0, 0.35])
  },
  foehn(g) {
    for (const [x, y, r] of [[-0.45, 0, 0.36], [0, 0.18, 0.46], [0.45, 0.02, 0.34], [0, -0.12, 0.4]]) M(g, sph(r), C.white, [x, y, 0], [0, 0, 0], [1, 0.9, 0.8])
    for (const x of LR) {
      M(g, sph(0.055), C.black, [x * 0.16 - 0.05, 0.16, 0.39])
      M(g, sph(0.1), C.pink, [x * 0.28 - 0.05, -0.02, 0.34], [0, 0, 0], [1, 0.8, 0.4])
    }
    M(g, torus(0.07, 0.035, 6, 12), C.red, [-0.05, -0.05, 0.43])
    for (let i = 0; i < 3; i++) M(g, tube([[-0.05 + i * 0.12, -0.35 - i * 0.14, 0.2], [0.5 + i * 0.08, -0.38 - i * 0.14, 0.2], [0.85, -0.25 - i * 0.14, 0.2], [0.72, -0.14 - i * 0.14, 0.2]], 0.03, 20), C.blue)
  },
  edelweiss(g) {
    const w = G(g, [0, 0.08, 0], [0.9, 0, 0])
    for (let k = 0; k < 2; k++)
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU + k * 0.39, r = k ? 0.34 : 0.48
        M(w, sph(0.3, 9, 7), k ? C.white : S('#e6ecdf'), [Math.cos(a) * r, k * 0.1, Math.sin(a) * r], [0, -a, 0], [1.15, 0.22, 0.42])
      }
    for (let i = 0; i < 7; i++) M(w, sph(0.09, 8, 6), C.gold, [Math.cos(i * 1.05) * (i ? 0.15 : 0), 0.2, Math.sin(i * 1.05) * (i ? 0.15 : 0)])
    M(g, tube([[0, 0, -0.05], [0.03, -0.45, 0], [-0.05, -0.85, 0]], 0.04, 10), C.leaf)
  },
  mass(g) {
    M(g, cyl(0.46, 0.5, 1.05, 18), S('#eda52a'), [0, -0.12, 0])
    for (let j = 0; j < 3; j++) for (let i = 0; i < 9; i++) M(g, sph(0.1, 6, 5), S('#ffd27a'), [Math.cos((i / 9) * TAU) * 0.46, -0.42 + j * 0.28, Math.sin((i / 9) * TAU) * 0.46], [0, 0, 0], [1, 1.1, 1])
    M(g, torus(0.3, 0.085, 7, 16), S('#ffdf9c'), [0.62, -0.1, 0], [0, 0, 0], [0.9, 1.15, 1])
    for (let i = 0; i < 11; i++) M(g, sph(0.2 + (i % 3) * 0.05, 9, 7), C.white, [Math.cos(i * 2.4) * 0.3, 0.52 + (i % 4) * 0.07, Math.sin(i * 2.4) * 0.3])
    M(g, sph(0.13, 8, 6), C.white, [0.4, 0.25, 0.28], [0, 0, 0], [1, 1.8, 0.8])
  },
  blasmusi(g) {
    const brass = S('#e8b23a', true)
    M(g, lathe([[0.1, -0.5], [0.13, 0], [0.24, 0.32], [0.62, 0.62]], 22), brass, [0.18, 0.28, 0], [0, 0, -0.2])
    M(g, torus(0.36, 0.11, 8, 20), brass, [-0.02, -0.35, 0], [0, 0, 0], [0.9, 1.1, 1])
    M(g, tube([[-0.3, -0.15, 0.05], [-0.55, 0.2, 0.1], [-0.72, 0.28, 0.2]], 0.05, 12), brass)
    for (let i = 0; i < 3; i++) M(g, cyl(0.06, 0.06, 0.34, 8), S('#f7dfa0'), [-0.2 + i * 0.15, 0.0, 0.16])
  },
  schnupf(g) {
    M(g, lathe([[0, -0.6], [0.34, -0.6], [0.48, -0.25], [0.42, 0.12], [0.16, 0.3], [0.14, 0.5], [0, 0.5]], 18), S('#1f5fae'), [0, 0, 0], [0, 0, 0], [1, 1, 0.6])
    for (let i = 0; i < 5; i++) M(g, sph(0.09, 7, 5), C.white, [Math.cos(i * 1.257) * 0.13, -0.2 + Math.sin(i * 1.257) * 0.13, 0.27], [0, 0, 0], [1, 1, 0.4])
    M(g, sph(0.07, 6, 5), C.gold, [0, -0.2, 0.3])
    M(g, cyl(0.09, 0.11, 0.22, 8), C.wood, [0, 0.6, 0])
    for (let i = 0; i < 9; i++) M(g, sph(0.05 + (i % 3) * 0.02, 6, 5), C.brown, [0.35 + (i % 4) * 0.12, 0.45 + Math.sin(i * 2) * 0.16, 0.1])
  },
}
export function buildItem(id: ItemId): THREE.Group {
  const g = new THREE.Group()
  ITEM_MODELS[id](g)
  return bake(g)
}
/** One loose flower. */
export function buildFlower(): THREE.Group {
  const g = new THREE.Group()
  for (let j = 0; j < 6; j++) M(g, sph(0.19, 7, 5), petals[4], [Math.cos(j * 1.05) * 0.26, Math.sin(j * 1.05) * 0.26, 0], [0, 0, 0], [1, 1, 0.5])
  M(g, sph(0.17, 7, 5), C.gold, [0, 0, 0.05])
  return bake(g)
}

export function buildCow(): THREE.Group {
  const g = new THREE.Group()
  M(g, sph(0.8, 14, 10), C.brown, [0, 1.35, 0], [0, 0, 0], [0.85, 0.85, 1.5])
  M(g, sph(0.5, 10, 8), C.white, [0.35, 1.45, 0.2], [0, 0, 0], [0.8, 0.9, 1.1])
  for (const [x, z] of [[-0.4, 0.75], [0.4, 0.75], [-0.4, -0.75], [0.4, -0.75]]) M(g, cyl(0.13, 0.11, 1.1, 7), C.white, [x, 0.5, z])
  const h = G(g, [0, 1.75, 1.35])
  M(h, sph(0.42, 12, 9), C.brown, [0, 0, 0], [0, 0, 0], [0.85, 0.95, 1.05])
  M(h, sph(0.26, 9, 7), C.pink, [0, -0.15, 0.38])
  for (const x of LR) {
    M(h, cone(0.08, 0.4, 6), C.cream, [x * 0.3, 0.4, 0], [0, 0, -x * 0.6])
    M(h, sph(0.045, 6, 5), C.black, [x * 0.2, 0.12, 0.38])
  }
  wreath(h, 0.42, 0.3, 9)
  return bake(g)
}
export { shape, slab }
