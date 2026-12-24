// What they drive. Models look along +z and stand on the ground.
import * as THREE from 'three'
import type { VehicleId } from '../../game/kart/catalog'
import { box, canvasTex, cone, cyl, DISPLAY, G, GLOW, lathe, M, rbox, S, shape, slab, sph, TAU, TEX, torus, tube, type V } from './kit'
import { C } from './palette'

type P = THREE.Object3D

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

export function spoked(r: number, tyre = C.iron, w = 0.12) {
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

function lemonWheel(r: number) {
  const g = new THREE.Group(), flesh = S('#f9e070')
  M(g, cyl(r, r, 0.2, 20), S('#f0c419'), [0, 0, 0], [0, 0, Math.PI / 2])
  for (const s of [-1, 1]) {
    M(g, cyl(r * 0.9, r * 0.9, 0.02, 20), C.white, [s * 0.1, 0, 0], [0, 0, Math.PI / 2])
    for (let i = 0; i < 7; i++) M(g, sph(r * 0.3, 6, 5), flesh, [s * 0.11, Math.cos((i / 7) * TAU) * r * 0.52, Math.sin((i / 7) * TAU) * r * 0.52], [-(i / 7) * TAU, 0, 0], [0.12, 1.15, 0.62])
  }
  return g
}
function railWheel(r: number) {
  const g = new THREE.Group()
  M(g, cyl(r, r, 0.16, 18), S('#8f979e'), [0, 0, 0], [0, 0, Math.PI / 2])
  M(g, cyl(r * 0.62, r * 0.62, 0.2, 14), C.iron, [0, 0, 0], [0, 0, Math.PI / 2])
  for (let i = 0; i < 3; i++) M(g, box(0.24, r * 1.1, 0.06), C.stone, [0, 0, 0], [(i * Math.PI) / 3, 0, 0])
  return g
}
function plainWheel(r: number) {
  const g = new THREE.Group()
  M(g, cyl(r, r, 0.2, 16), C.black, [0, 0, 0], [0, 0, Math.PI / 2])
  M(g, cyl(r * 0.5, r * 0.5, 0.23, 12), C.white, [0, 0, 0], [0, 0, Math.PI / 2])
  M(g, box(0.25, r * 0.9, 0.05), C.red)
  return g
}

export interface Ride {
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
export const RIDES: Record<VehicleId, Ride> = {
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
  haxn: {
    seat: [0, 1.22, -0.22],
    board: [0, 0.92, -1.2],
    body(b) {
      // crackling, scored in diamonds
      const crust = TEX(canvasTex(256, 256, (x, w, h) => {
        x.fillStyle = '#a5521c'
        x.fillRect(0, 0, w, h)
        for (let i = 0; i < 160; i++) {
          x.fillStyle = ['rgba(232,150,60,.5)', 'rgba(90,35,8,.4)', 'rgba(255,205,120,.35)'][i % 3]
          x.beginPath()
          x.arc((i * 97) % w, (i * 61) % h, 3 + (i % 5) * 2, 0, TAU)
          x.fill()
        }
        x.strokeStyle = '#5f2a0c'
        x.lineWidth = 6
        for (let i = -8; i < 16; i++)
          for (const d of [-1, 1]) {
            x.beginPath()
            x.moveTo(i * 32, 0)
            x.lineTo(i * 32 + d * w, h)
            x.stroke()
          }
      }))
      M(b, lathe([[0, -1.1], [0.42, -1.08], [0.64, -0.85], [0.72, -0.4], [0.68, 0.05], [0.52, 0.5], [0.36, 0.85], [0.31, 1.08], [0, 1.1]], 22), crust, [0, 0.88, 0], [Math.PI / 2, 0, 0])
      M(b, sph(0.33, 14, 8), S('#e9b08a'), [0, 0.88, 1.06], [0, 0, 0], [1, 1, 0.4])
      M(b, cyl(0.13, 0.13, 0.5, 10), C.cream, [0, 0.88, 1.28], [Math.PI / 2, 0, 0])
      for (const x of [-1, 1]) {
        M(b, sph(0.15, 9, 7), C.cream, [x * 0.1, 0.88, 1.55])
        M(b, sph(0.2, 10, 8), S('#ecd9a4'), [x * 0.47, 0.74, 0.86]) // Knödel for headlights
        for (let i = 0; i < 3; i++) M(b, sph(0.045, 5, 4), C.leaf, [x * (0.4 + i * 0.07), 0.88 - i * 0.03, 0.98 - i * 0.02])
      }
      for (let i = 0; i < 9; i++) M(b, torus(0.13, 0.03, 4, 9, 4), S('#e6d99a'), [Math.sin(i * 2.3) * 0.36, 1.47, -0.22 + Math.cos(i * 2.3) * 0.3], [1.3, i, 0]) // cushion of sauerkraut
      // the fork is still in
      const f = G(b, [0.38, 1.35, -0.62], [-0.3, 0, -0.22]), steel = S('#c3cad0')
      M(f, cyl(0.045, 0.035, 1.1, 7), steel, [0, 0.72, 0])
      M(f, box(0.26, 0.06, 0.05), steel, [0, 0.2, 0])
      for (const x of [-0.11, 0, 0.11]) M(f, box(0.035, 0.36, 0.04), steel, [x, 0.02, 0])
    },
  },
  hendl: {
    seat: [0, 1.05, -0.2],
    board: [0, 0.95, -1.22],
    wheel: lemonWheel,
    body(b) {
      const skin = S('#c9772a'), crisp = S('#a95718'), bone = C.cream
      M(b, sph(0.72, 18, 12), skin, [0, 0.82, 0], [0, 0, 0], [0.88, 0.62, 1.5])
      M(b, sph(0.52, 14, 9), crisp, [0, 0.98, 0.42], [0, 0, 0], [0.95, 0.6, 1.05]) // breast
      // leg up in front, wing at the side
      M(b, sph(0.36, 12, 9), crisp, [0.42, 0.98, 0.18], [0.5, 0, -0.3], [0.8, 0.85, 1.25])
      M(b, tube([[0.45, 1.0, 0.45], [0.5, 1.2, 0.85], [0.5, 1.42, 1.12]], 0.13, 10), skin)
      M(b, tube([[0.5, 1.4, 1.1], [0.5, 1.55, 1.26]], 0.06, 4), bone)
      for (const x of [-0.06, 0.06]) M(b, sph(0.075, 7, 6), bone, [0.5 + x, 1.6, 1.3])
      for (let i = 0; i < 8; i++) M(b, cone(0.05, 0.2, 4), C.white, [0.5 + Math.cos(i * 0.785) * 0.13, 1.4 + Math.sin(i * 0.785) * 0.1, 1.08 - Math.sin(i * 0.785) * 0.1], [-0.9, 0, -Math.cos(i * 0.785) * 0.8])
      M(b, sph(0.26, 10, 8), crisp, [-0.56, 1.0, -0.05], [0.3, 0, 0.3], [0.5, 0.8, 1.6])
      M(b, sph(0.16, 9, 7), skin, [-0.62, 1.12, 0.42], [-0.4, 0, 0], [0.6, 0.7, 1.7])
      for (let i = 0; i < 16; i++) M(b, sph(0.035, 5, 3), i % 2 ? C.leaf : S('#7a2f0c'), [Math.sin(i * 2.4) * 0.38, 1.26 - Math.abs(Math.sin(i * 2.4)) * 0.1, 0.2 + ((i * 0.37) % 1) * 0.55])
      // on the paper it was served on
      M(b, rbox(1.3, 0.05, 2.15, 0.02), C.white, [0, 0.46, 0])
      for (let i = 0; i < 5; i++) M(b, sph(0.13, 7, 5), i % 2 ? C.leaf : S('#4f9a45'), [-0.35 + i * 0.16, 0.56, 1.0], [0, 0, 0], [1, 0.8, 0.9])
    },
  },
  loewe: {
    seat: [0, 1.08, -0.3],
    board: [0, 0.95, -1.24],
    body(b) {
      const fur = S('#eab02e'), mane = S('#c27a12')
      M(b, sph(0.66, 16, 11), fur, [0, 0.82, -0.12], [0, 0, 0], [0.86, 0.72, 1.6])
      const h = G(b, [0, 1.25, 0.92])
      for (let k = 0; k < 2; k++) for (let i = 0; i < 11; i++) {
        const a = (i / 11) * TAU + k * 0.28, r = 0.4 + k * 0.08
        M(h, sph(0.18, 7, 6), k ? S('#a8620b') : mane, [Math.sin(a) * r, Math.cos(a) * r, -0.08 - k * 0.16], [0, 0, -a], [0.8, 1.45, 0.7])
      }
      M(h, sph(0.4, 14, 11), fur, [0, 0, 0.06])
      M(h, sph(0.21, 10, 8), C.cream, [0, -0.11, 0.38], [0, 0, 0], [1.25, 0.75, 0.8])
      M(h, sph(0.085, 8, 6), C.brown, [0, 0.0, 0.54], [0, 0, 0], [1.3, 0.8, 0.8])
      M(h, sph(0.15, 9, 7), C.brown, [0, -0.29, 0.32], [0, 0, 0], [1.1, 0.7, 0.7])
      M(h, tube([[0, -0.28, 0.4], [0, -0.31, 0.56], [0.03, -0.4, 0.58]], 0.055, 8), C.red) // heraldry insists on the tongue
      for (const x of [-1, 1]) {
        M(h, sph(0.085, 8, 7), C.eye, [x * 0.16, 0.13, 0.4])
        M(h, sph(0.045, 7, 5), C.black, [x * 0.15, 0.13, 0.47])
        M(h, box(0.16, 0.05, 0.05), mane, [x * 0.16, 0.24, 0.42], [0, 0, x * 0.35])
        M(h, sph(0.12, 8, 6), fur, [x * 0.3, 0.33, 0.02])
        M(h, cone(0.03, 0.1, 5), C.white, [x * 0.09, -0.25, 0.47], [Math.PI, 0, 0])
        // paws, holding the lozenges
        M(b, tube([[x * 0.4, 0.8, 0.5], [x * 0.5, 0.62, 0.95], [x * 0.3, 0.68, 1.3]], 0.13, 10), fur)
        M(b, sph(0.16, 8, 6), fur, [x * 0.29, 0.68, 1.33])
        M(b, sph(0.32, 10, 8), fur, [x * 0.42, 0.78, -0.6], [0, 0, 0], [0.7, 1, 1.2])
      }
      const c = G(h, [0, 0.47, -0.02])
      M(c, cyl(0.2, 0.17, 0.12, 10), C.gold)
      for (let i = 0; i < 5; i++) M(c, cone(0.055, 0.17, 5), C.gold, [Math.sin((i / 5) * TAU) * 0.17, 0.13, Math.cos((i / 5) * TAU) * 0.17]), M(c, sph(0.035, 5, 4), C.red, [Math.sin((i / 5) * TAU) * 0.17, 0.23, Math.cos((i / 5) * TAU) * 0.17])
      const s = G(b, [0, 0.54, 1.44])
      for (let i = 0; i < 9; i++) M(s, box(0.13, 0.13, 0.05), i % 2 ? C.blue : C.white, [((i % 3) - 1) * 0.13, (Math.floor(i / 3) - 1) * 0.13, 0])
      M(b, tube([[0, 0.9, -1.05], [0.45, 1.05, -1.35], [0.7, 1.5, -1.3], [0.55, 1.9, -1.15]], 0.06, 14), fur)
      M(b, sph(0.17, 8, 7), mane, [0.52, 2.02, -1.12], [0, 0, 0.3], [0.8, 1.4, 0.8])
    },
  },
  gondel: {
    seat: [0, 0.82, 0.05],
    board: [0, 0.95, -1.12],
    body(b) {
      const red = S('#c8322f'), glass = S('#bfe3ef')
      M(b, rbox(1.35, 0.62, 1.75, 0.16), red, [0, 0.78, 0])
      M(b, rbox(1.38, 0.1, 1.78, 0.04), C.white, [0, 0.72, 0])
      M(b, box(1.0, 0.05, 1.4), C.iron, [0, 1.09, 0])
      // front pane, leaning out, and the back wall that carries the arm
      M(b, rbox(1.2, 0.42, 0.06, 0.03), glass, [0, 1.25, 0.86], [0.2, 0, 0])
      for (const x of [-1, 1]) {
        M(b, box(0.07, 0.5, 0.07), red, [x * 0.62, 1.27, 0.85], [0.2, 0, 0])
        M(b, box(0.08, 1.15, 0.12), red, [x * 0.6, 1.6, -0.8])
        M(b, box(0.05, 0.38, 1.3), glass, [x * 0.65, 1.24, 0], [0, 0, -x * 0.06])
        M(b, box(0.09, 0.07, 1.6), red, [x * 0.67, 1.45, 0])
      }
      M(b, rbox(1.3, 0.16, 0.24, 0.07), red, [0, 2.15, -0.8])
      M(b, tube([[-0.5, 2.2, -0.8], [-0.62, 2.55, -0.95], [-0.62, 2.85, -0.85], [-0.55, 3.0, -0.55]], 0.06, 14), C.iron)
      M(b, box(0.14, 0.14, 0.62), C.iron, [-0.55, 3.04, -0.5])
      for (const z of [-0.72, -0.28]) M(b, cyl(0.13, 0.13, 0.1, 12), C.gold, [-0.55, 3.16, z], [0, 0, Math.PI / 2])
      // skis in the rack
      for (const [x, m] of [[0, C.gold], [0.13, C.blue]] as const) M(b, box(0.09, 1.7, 0.04), m, [0.8 + x * 0.6, 1.45, -0.45 - x], [-0.12, 0, 0]), M(b, box(0.09, 0.2, 0.04), m, [0.8 + x * 0.6, 2.36, -0.51 - x], [0.5, 0, 0])
      M(b, box(0.22, 0.12, 0.3), C.iron, [0.78, 0.72, -0.5])
      M(b, new THREE.PlaneGeometry(0.62, 0.3), TEX(canvasTex(160, 78, (x, w, h) => {
        x.fillStyle = '#c8322f'
        x.fillRect(0, 0, w, h)
        x.fillStyle = '#fbf7ea'
        x.font = `800 60px ${DISPLAY}`
        x.textAlign = 'center'
        x.textBaseline = 'middle'
        x.fillText('Nr. 7', w / 2, h / 2 + 2)
      })), [0, 0.9, 0.885])
    },
  },
  leberkas: {
    seat: [0, 0.95, 0.02],
    board: [0, 0.85, -1.2],
    body(b) {
      const crust = S('#d08a3a'), crumb = S('#f7e3b0'), meat = S('#e79a80')
      M(b, new THREE.SphereGeometry(0.95, 20, 8, 0, TAU, Math.PI / 2, Math.PI / 2), crust, [0, 0.76, 0], [0, 0, 0], [0.82, 0.42, 1.16])
      M(b, cyl(0.95, 0.95, 0.05, 20), crumb, [0, 0.77, 0], [0, 0, 0], [0.82, 1, 1.16])
      M(b, rbox(1.28, 0.26, 1.85, 0.05), meat, [0.03, 0.93, 0.08], [0, 0.06, 0])
      M(b, rbox(1.32, 0.07, 1.89, 0.03), S('#9a4a1f'), [0.03, 1.05, 0.08], [0, 0.06, 0])
      for (let i = 0; i < 12; i++) M(b, sph(0.03, 4, 3), C.white, [-0.62 + (i % 6) * 0.24, 0.87 + (i % 3) * 0.05, 1.01])
      // sweet mustard, too much of it
      const mustard = S('#d99a12')
      for (const [x, y, z, s] of [[0.5, 1.02, 0.85, 1], [-0.35, 1.03, 0.95, 1.2], [0.1, 1.02, 0.98, 0.9], [-0.62, 0.98, 0.3, 1]]) M(b, sph(0.13 * s, 8, 6), mustard, [x, y, z], [0, 0, 0], [1.1, 0.75, 0.8]), M(b, sph(0.07 * s, 7, 6), mustard, [x, y - 0.14, z + 0.04], [0, 0, 0], [0.9, 1.5, 0.8])
      // lid, flipped up as a backrest: a Kaisersemmel with five cuts
      const lid = G(b, [0, 1.12, -0.78], [-1.15, 0, 0])
      M(lid, new THREE.SphereGeometry(0.72, 18, 7, 0, TAU, 0, Math.PI / 2), crust, [0, 0, 0], [0, 0, 0], [1, 0.55, 0.92])
      M(lid, cyl(0.71, 0.71, 0.04, 18), crumb, [0, -0.01, 0], [0, 0, 0], [1, 1, 0.92])
      for (let i = 0; i < 5; i++) M(lid, tube([[0, 0.41, 0], [Math.sin(i * 1.257) * 0.35, 0.36, Math.cos(i * 1.257) * 0.33], [Math.sin(i * 1.257 + 0.35) * 0.6, 0.2, Math.cos(i * 1.257 + 0.35) * 0.55]], 0.035, 7), S('#f0c988'))
    },
  },
  scooter: {
    seat: [0, 0.6, -0.12],
    board: [0, 0.98, -1.2],
    wheel: plainWheel,
    r: [0.27, 0.27],
    axle: [0.6, 0.68],
    body(b) {
      const paint = S('#12a5a0')
      M(b, torus(0.86, 0.17, 7, 26), C.black, [0, 0.42, 0], [Math.PI / 2, 0, 0], [0.92, 1.24, 1])
      M(b, torus(0.89, 0.04, 5, 26), C.white, [0, 0.42, 0], [Math.PI / 2, 0, 0], [1.02, 1.32, 1])
      M(b, sph(0.8, 18, 10), paint, [0, 0.55, 0.28], [0, 0, 0], [0.92, 0.62, 1.0])
      M(b, rbox(1.35, 0.42, 1.0, 0.14), paint, [0, 0.72, -0.5])
      M(b, rbox(1.1, 0.75, 0.2, 0.09), C.red, [0, 1.12, -0.86], [-0.12, 0, 0]) // bench
      M(b, tube([[-0.5, 1.02, 0.42], [0, 1.22, 0.6], [0.5, 1.02, 0.42]], 0.05, 12), C.stone)
      const lamp = GLOW('#fff1b8')
      for (const x of [-1, 1]) {
        M(b, sph(0.15, 10, 8), C.stone, [x * 0.36, 0.78, 0.92])
        M(b, sph(0.12, 9, 7), lamp, [x * 0.36, 0.79, 0.98])
        for (let i = 0; i < 4; i++) M(b, sph(0.05, 6, 5), GLOW(['#ffd95e', '#ff7a6b', '#ffffff', '#ffd95e'][i]), [x * 0.69, 0.86, -0.9 + i * 0.26])
      }
      const star = shape(Array.from({ length: 10 }, (_, i): [number, number] => [Math.sin((i / 10) * TAU) * (i % 2 ? 0.1 : 0.24), Math.cos((i / 10) * TAU) * (i % 2 ? 0.1 : 0.24)]))
      M(b, slab(star, 0.04), C.gold, [0, 1.0, 0.72], [-0.95, 0, 0])
      // pole to a ceiling that isn't there
      M(b, cyl(0.03, 0.04, 2.1, 7), C.stone, [-0.52, 1.9, -0.95])
      M(b, tube([[-0.52, 2.9, -0.95], [-0.52, 3.02, -1.05], [-0.52, 3.0, -1.25]], 0.03, 8), C.stone)
      M(b, sph(0.07, 6, 5), GLOW('#bfefff'), [-0.52, 3.02, -1.25])
      M(b, slab(shape([[0, 0], [-0.62, 0.17], [0, 0.34]]), 0.03), C.red, [-0.52, 2.35, -0.95], [0, Math.PI / 2 + 0.3, 0])
    },
  },
  ofen: {
    seat: [0, 1.2, -0.28],
    board: [0, 0.9, -1.08],
    body(b) {
      const tile = TEX(canvasTex(256, 128, (x, w, h) => {
        for (let i = 0; i < 6; i++)
          for (let j = 0; j < 3; j++) {
            const X = (i * w) / 6, Y = (j * h) / 3, W = w / 6, H = h / 3
            x.fillStyle = '#d9e2c9'
            x.fillRect(X, Y, W, H)
            x.fillStyle = (i + j) % 2 ? '#2f7a55' : '#286b4a'
            x.fillRect(X + 2, Y + 2, W - 4, H - 4)
            x.fillStyle = '#3f9368'
            x.beginPath()
            x.arc(X + W / 2, Y + H / 2, W * 0.27, 0, TAU)
            x.fill()
            x.fillStyle = '#1f5a3d'
            x.beginPath()
            x.arc(X + W / 2, Y + H / 2, W * 0.14, 0, TAU)
            x.fill()
          }
      }))
      const green = S('#2f7a55')
      M(b, box(1.12, 0.6, 1.8), tile, [0, 0.82, 0])
      M(b, rbox(1.24, 0.12, 1.94, 0.05), green, [0, 0.5, 0])
      M(b, rbox(1.24, 0.12, 1.94, 0.05), green, [0, 1.15, 0])
      // upper part in front of the driver, low enough to see over
      M(b, box(0.78, 0.34, 0.5), tile, [0, 1.36, 0.62])
      M(b, rbox(0.88, 0.09, 0.6, 0.04), green, [0, 1.55, 0.62])
      M(b, cyl(0.09, 0.09, 0.5, 9), C.iron, [0.28, 1.82, 0.68])
      M(b, cone(0.18, 0.14, 9), C.iron, [0.28, 2.16, 0.68])
      M(b, rbox(0.56, 0.42, 0.06, 0.03), C.iron, [0, 0.82, 0.92])
      M(b, rbox(0.4, 0.27, 0.05, 0.02), GLOW('#ff8a2a'), [0, 0.8, 0.95])
      for (let i = 0; i < 4; i++) M(b, box(0.03, 0.27, 0.04), C.iron, [-0.15 + i * 0.1, 0.8, 0.99])
      M(b, sph(0.04, 6, 5), C.gold, [0.23, 0.84, 1.0])
      M(b, rbox(0.95, 0.12, 0.75, 0.05), C.red, [0, 1.25, -0.42]) // cushion
      // socks on the rail
      for (const x of [-1, 1]) {
        M(b, cyl(0.03, 0.03, 1.5, 6), C.gold, [x * 0.66, 1.3, 0], [Math.PI / 2, 0, 0])
        M(b, box(0.05, 0.3, 0.14), x > 0 ? C.white : C.red, [x * 0.68, 1.15, 0.35])
        M(b, box(0.05, 0.1, 0.24), x > 0 ? C.white : C.red, [x * 0.68, 1.02, 0.4])
      }
    },
  },
  sbahn: {
    seat: [0, 0.78, -0.35],
    board: [0, 0.98, -1.32],
    wheel: railWheel,
    r: [0.33, 0.33],
    axle: [0.68, 0.78],
    body(b) {
      const red = S('#d3202a')
      M(b, rbox(1.3, 0.78, 1.95, 0.12), red, [0, 0.84, -0.25])
      M(b, rbox(1.26, 0.82, 0.6, 0.2), red, [0, 0.82, 0.95])
      M(b, rbox(1.33, 0.1, 2.0, 0.04), C.white, [0, 0.62, -0.25])
      // windscreen with the line above it
      M(b, rbox(1.12, 0.52, 0.5, 0.12), red, [0, 1.38, 0.78], [-0.12, 0, 0])
      M(b, rbox(0.98, 0.34, 0.06, 0.03), C.black, [0, 1.32, 1.05], [-0.3, 0, 0])
      M(b, new THREE.PlaneGeometry(0.94, 0.2), new THREE.MeshBasicMaterial({ map: canvasTex(256, 54, (x, w, h) => {
        x.fillStyle = '#17120c'
        x.fillRect(0, 0, w, h)
        x.fillStyle = '#ffa62b'
        x.font = '700 38px monospace'
        x.textAlign = 'center'
        x.textBaseline = 'middle'
        x.fillText('S8 +25 min', w / 2, h / 2 + 2)
      }) }), [0, 0.98, 1.262])
      const lamp = GLOW('#fff6d0')
      for (const x of [-1, 1]) {
        M(b, sph(0.09, 8, 6), lamp, [x * 0.44, 0.74, 1.22])
        for (let i = 0; i < 2; i++) M(b, rbox(0.04, 0.3, 0.42, 0.015), C.black, [x * 0.65, 1.0, -0.9 + i * 1.25])
        M(b, box(0.03, 0.66, 0.4), C.white, [x * 0.65, 0.85, -0.28])
        M(b, box(0.035, 0.28, 0.3), C.black, [x * 0.655, 1.0, -0.28])
        M(b, cyl(0.09, 0.09, 0.03, 12), S('#2f8a3f'), [x * 0.665, 0.72, 0.34], [0, 0, Math.PI / 2])
      }
      M(b, box(0.5, 0.14, 0.16), C.iron, [0, 0.42, 1.24])
      // current collector, reaching for a wire
      const p = G(b, [0, 1.25, -1.0])
      for (const x of [-0.3, 0.3]) M(p, tube([[x, 0, 0], [x, 0.55, -0.32], [x, 1.25, 0.05]], 0.03, 10), C.iron)
      M(p, tube([[-0.62, 1.18, 0.05], [-0.4, 1.28, 0.05], [0.4, 1.28, 0.05], [0.62, 1.18, 0.05]], 0.04, 12), C.stone)
      M(p, sph(0.06, 6, 5), GLOW('#bfefff'), [0.3, 1.34, 0.05])
    },
  },
}
