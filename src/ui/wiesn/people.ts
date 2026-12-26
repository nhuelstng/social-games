// Everybody in the tent and everything they carry, seen from above and in front:
// big heads, clear colours. Origin at the feet, looking along +z.
import * as THREE from 'three'
import { bake, box, cone, cyl, G, L, live, M, S, shape, slab, sph, TAU, torus, tube } from '../kart/kit'
import { C, PETALS } from '../kart/palette'

const LR = [-1, 1]
type P = THREE.Object3D

/** Aprons and ribbons of the crew; also the ring at their feet and their name. Same order as `Crew.look`. */
export const LOOKS = [
  { color: '#d6336c', dirndl: true, hair: '#d9a43a', skin: '#f1bf98' },
  { color: '#1f77c9', dirndl: false, hair: '#5a3216', skin: '#e8ab84' },
  { color: '#2f9e44', dirndl: true, hair: '#7d3a17', skin: '#8d5a3b' },
  { color: '#e8790c', dirndl: false, hair: '#1b1a1e', skin: '#c98b62' },
  { color: '#7a3fb8', dirndl: true, hair: '#1b1a1e', skin: '#f3cbb0' },
  { color: '#c9a100', dirndl: false, hair: '#c4502a', skin: '#f5c6a5' },
  { color: '#0f9d9a', dirndl: true, hair: '#e6c98a', skin: '#e8ab84' },
  { color: '#c0271d', dirndl: false, hair: '#e6e0d4', skin: '#f1bf98' },
  { color: '#4a5a6a', dirndl: true, hair: '#8a8a90', skin: '#f0b9a0' },
] as const
export const lookOf = (n: number) => LOOKS[((n % LOOKS.length) + LOOKS.length) % LOOKS.length]

function face(h: P, skin: THREE.Material, r = 0.3) {
  M(h, sph(r, 16, 12), skin, [0, 0, 0], [0, 0, 0], [1, 1.02, 0.96])
  for (const x of LR) {
    M(h, sph(0.05, 8, 6), C.black, [x * 0.105, 0.03, r * 0.9], [0, 0, 0], [0.8, 1.2, 0.6])
    M(h, sph(0.07, 8, 6), C.pink, [x * 0.18, -0.07, r * 0.8], [0, 0, 0], [1, 0.7, 0.5])
  }
  M(h, sph(0.045, 7, 5), C.pink, [0, -0.03, r * 0.98])
}
export interface Person {
  o: THREE.Group
  legs: THREE.Object3D[]
  head: THREE.Object3D
}
function legs(g: P, m: THREE.Material, stocking: THREE.Material) {
  return LR.map((x) => {
    const l = live(G(g, [x * 0.13, 0.5, 0]))
    M(l, cyl(0.1, 0.1, 0.26, 8), m, [0, -0.1, 0])
    M(l, cyl(0.075, 0.065, 0.28, 8), stocking, [0, -0.32, 0])
    M(l, box(0.13, 0.09, 0.24), C.dark, [0, -0.45, 0.05])
    return l
  })
}
/** One of us. */
export function waiter(n: number): Person {
  const look = lookOf(n), o = new THREE.Group(), skin = S(look.skin), hair = S(look.hair), main = S(look.color)
  const l = legs(o, look.dirndl ? C.white : C.leather, look.dirndl ? skin : C.white)
  if (look.dirndl) {
    M(o, cyl(0.2, 0.42, 0.46, 14), main, [0, 0.55, 0])
    M(o, slab(shape([[-0.13, 0.24], [0.13, 0.24], [0.24, -0.2], [-0.24, -0.2]]), 0.03), C.white, [0, 0.56, 0.24], [-0.42, 0, 0])
    M(o, sph(0.25, 12, 9), main, [0, 0.88, 0], [0, 0, 0], [0.95, 1, 0.8])
    M(o, sph(0.2, 10, 8), C.white, [0, 1.0, 0.02], [0, 0, 0], [1, 0.7, 0.8])
  } else {
    M(o, sph(0.27, 12, 9), C.leather, [0, 0.56, 0], [0, 0, 0], [1, 0.8, 0.85])
    M(o, sph(0.28, 12, 9), C.white, [0, 0.86, 0], [0, 0, 0], [1, 1.05, 0.8])
    M(o, slab(shape([[-0.17, 0.1], [0.17, 0.1], [0.2, -0.42], [-0.2, -0.42]]), 0.03), main, [0, 0.72, 0.23], [0.02, 0, 0])
    for (const x of LR) M(o, box(0.06, 0.42, 0.03), C.leather, [x * 0.13, 0.92, 0.2], [-0.15, 0, 0])
  }
  for (const x of LR) {
    M(o, sph(0.12, 9, 7), C.white, [x * 0.29, 1.0, 0.02])
    M(o, cyl(0.055, 0.06, 0.38, 7), skin, [x * 0.31, 0.88, 0.2], [1.25, 0, -x * 0.12])
    M(o, sph(0.075, 8, 6), skin, [x * 0.29, 0.83, 0.4])
  }
  const h = live(G(o, [0, 1.38, 0]))
  face(h, skin)
  if (look.dirndl) {
    M(h, sph(0.315, 14, 9), hair, [0, 0.07, -0.05], [0, 0, 0], [1.02, 0.95, 0.98])
    for (let i = 0; i < 11; i++) {
      const a = (i / 10) * Math.PI
      M(h, sph(0.068, 7, 5), hair, [Math.cos(a) * 0.29, 0.14 + Math.sin(a) * 0.2, 0.07])
    }
    M(h, sph(0.07, 7, 5), main, [0.25, 0.27, 0.13])
    M(h, sph(0.035, 5, 4), C.gold, [0.28, 0.29, 0.18])
  } else {
    M(h, sph(0.31, 14, 9), hair, [0, 0.05, -0.06], [0, 0, 0], [1.01, 0.95, 0.95])
    M(h, cyl(0.42, 0.42, 0.04, 18), main, [0, 0.2, 0], [-0.08, 0, 0])
    M(h, cyl(0.19, 0.27, 0.2, 14), main, [0, 0.3, 0], [-0.08, 0, 0])
    M(h, torus(0.265, 0.025, 5, 16), C.dark, [0, 0.23, 0], [Math.PI / 2 - 0.08, 0, 0])
    M(h, cone(0.06, 0.26, 6), C.white, [-0.24, 0.42, -0.05], [-0.3, 0, 0.3])
    if (n % 4 === 1) M(h, tube([[-0.16, -0.06, 0.27], [-0.06, -0.1, 0.31], [0.06, -0.1, 0.31], [0.16, -0.06, 0.27]], 0.035, 10), hair)
  }
  bake(o)
  return { o, legs: l, head: h }
}

const SHIRTS = ['#fbf7ea', '#d8504f', '#7fb0dd', '#f4ecc6', '#8fbf7f', '#e6b0c4']
const HATS = ['#3f6b35', '#6b3f1d', '#2b3a4f', '#8a5a2e']
const SKINS = ['#f1bf98', '#e8ab84', '#f5c6a5', '#8d5a3b', '#c98b62']
const HAIRS = ['#5a3216', '#d9a43a', '#1b1a1e', '#c4502a', '#c9c4ba']
export const GUESTS = 10
/** Sitting down: nothing below the table. */
export function guest(k: number): THREE.Group {
  const o = new THREE.Group(), skin = S(SKINS[k % 5]), shirt = S(SHIRTS[k % 6]), hair = S(HAIRS[(k * 3) % 5])
  M(o, sph(0.25, 10, 8), shirt, [0, 0.72, 0], [0, 0, 0], [1, 1.15, 0.8])
  M(o, sph(0.24, 9, 7), k % 2 ? S(PETALS[k % 5 === 1 ? 3 : k % 5]) : C.leather, [0, 0.5, 0], [0, 0, 0], [1.1, 0.8, 1])
  for (const x of LR) {
    M(o, cyl(0.055, 0.065, 0.36, 6), shirt, [x * 0.25, 0.76, 0.16], [1.2, 0, -x * 0.3])
    M(o, sph(0.07, 7, 5), skin, [x * 0.2, 0.7, 0.34])
  }
  const h = G(o, [0, 1.2, 0])
  face(h, skin, 0.26)
  M(h, sph(0.27, 11, 8), hair, [0, 0.05, -0.05], [0, 0, 0], [1.02, 0.95, 0.96])
  if (k % 2) for (const x of LR) M(h, sph(0.08, 7, 5), hair, [x * 0.26, -0.12, -0.02], [0, 0, 0], [0.8, 1.9, 0.8])
  else {
    M(h, cyl(0.36, 0.36, 0.035, 14), S(HATS[k % 4]), [0, 0.16, 0])
    M(h, cyl(0.16, 0.23, 0.17, 12), S(HATS[k % 4]), [0, 0.25, 0])
  }
  return bake(o)
}
/** On their feet, more or less. */
export function drunk(k: number): Person {
  const o = new THREE.Group(), skin = S('#ee9a86'), shirt = S(SHIRTS[(k + 1) % 6])
  const l = legs(o, C.leather, C.white)
  M(o, sph(0.3, 12, 9), shirt, [0, 0.82, 0.02], [0, 0, 0], [1, 1, 0.92])
  M(o, sph(0.28, 11, 8), C.leather, [0, 0.58, 0], [0, 0, 0], [1.02, 0.7, 0.92])
  for (const x of LR) {
    M(o, box(0.06, 0.45, 0.03), C.leather, [x * 0.13, 0.86, 0.27], [-0.1, 0, 0])
    M(o, cyl(0.06, 0.065, 0.42, 7), shirt, [x * 0.4, 0.95, 0.08], [0.2, 0, -x * 1.1])
    M(o, sph(0.075, 7, 5), skin, [x * 0.59, 1.04, 0.12])
  }
  const h = live(G(o, [0, 1.36, 0.02]))
  face(h, skin, 0.29)
  M(h, sph(0.085, 9, 7), C.red, [0, -0.03, 0.31])
  M(h, sph(0.07, 8, 6), S('#7a2018'), [0, -0.16, 0.24], [0, 0, 0], [1.1, 0.8, 0.5])
  M(h, sph(0.3, 11, 8), S(HAIRS[k % 5]), [0, 0.04, -0.06], [0, 0, 0], [1, 0.9, 0.95])
  const hat = G(h, [0.07, 0.23, -0.03], [-0.15, 0, -0.35])
  M(hat, cyl(0.38, 0.38, 0.035, 14), S(HATS[k % 4]))
  M(hat, cyl(0.17, 0.25, 0.18, 12), S(HATS[k % 4]), [0, 0.09, 0])
  bake(o)
  return { o, legs: l, head: h }
}
export const DRUNKS = 5

// ---------- goods ----------

const beer = S('#f2a71b'), foam = S('#fffaf0'), glass = S('#cfe3ea'), crust = S('#a8541c')
function mug(full: boolean) {
  const g = new THREE.Group()
  M(g, cyl(0.1, 0.095, 0.24, 10), full ? beer : glass, [0, 0.12, 0])
  M(g, cyl(0.105, 0.105, 0.025, 10), glass, [0, 0.0125, 0])
  if (full) M(g, sph(0.108, 9, 6), foam, [0, 0.245, 0], [0, 0, 0], [1, 0.62, 1])
  else M(g, cyl(0.075, 0.075, 0.01, 10), S('#8fb0bb'), [0, 0.238, 0])
  M(g, torus(0.065, 0.018, 5, 9, Math.PI), glass, [0.09, 0.12, 0], [0, 0, -Math.PI / 2])
  return bake(g)
}
function pretzel() {
  const g = G(), r = G(g, [0, 0.05, 0], [Math.PI / 2, 0, 0], ), pts: [number, number, number][] = []
  for (let i = 0; i <= 26; i++) {
    const a = (i / 26) * TAU
    pts.push([Math.sin(a) * 0.17, Math.cos(a) * 0.12 - 0.03 * Math.cos(2 * a), 0])
  }
  M(r, tube(pts, 0.036, 30), crust)
  for (const x of LR) M(r, tube([[x * 0.13, 0.08, 0], [0, -0.02, -0.02], [-x * 0.05, 0.1, -0.03]], 0.028, 10), crust)
  for (let i = 0; i < 7; i++) M(r, box(0.018, 0.018, 0.018), C.white, [Math.sin(i * 0.9) * 0.16, Math.cos(i * 0.9) * 0.11, -0.036])
  return bake(g)
}
const plate = (g: P) => M(g, cyl(0.17, 0.12, 0.035, 14), C.white, [0, 0.018, 0])
function radish() {
  const g = G()
  plate(g)
  for (let i = 0; i < 6; i++) M(g, cyl(0.075 - i * 0.004, 0.075 - i * 0.004, 0.016, 10), i % 2 ? S('#f4f0e6') : S('#ffffff'), [-0.09 + i * 0.035, 0.08, 0], [0, 0, 1.15])
  M(g, cone(0.03, 0.12, 5), C.leaf, [0.14, 0.09, 0], [0, 0, -1.2])
  return bake(g)
}
export function chicken(color = '#c4731f') {
  const g = G(), m = S(color)
  M(g, sph(0.13, 10, 8), m, [0, 0.12, 0], [0, 0, 0], [0.95, 0.8, 1.2])
  for (const x of LR) {
    M(g, sph(0.06, 7, 6), m, [x * 0.09, 0.12, 0.11], [0.5, 0, 0], [0.8, 0.8, 1.5])
    M(g, cyl(0.015, 0.015, 0.09, 5), C.cream, [x * 0.09, 0.15, 0.21], [1.2, 0, 0])
  }
  return g
}
function hendl() {
  const g = chicken()
  plate(g)
  return bake(g)
}
function keg() {
  const g = G()
  M(g, cyl(0.24, 0.24, 0.56, 14), C.wood, [0, 0.28, 0])
  M(g, cyl(0.28, 0.28, 0.28, 14), C.wood, [0, 0.28, 0])
  for (const y of [0.07, 0.19, 0.37, 0.49]) M(g, torus(y > 0.1 && y < 0.45 ? 0.275 : 0.245, 0.018, 5, 16), C.iron, [0, y, 0], [Math.PI / 2, 0, 0])
  M(g, cyl(0.05, 0.05, 0.03, 8), C.gold, [0, 0.57, 0])
  return bake(g)
}
export const GOODS_MODELS = { beer: () => mug(true), empty: () => mug(false), brezn: pretzel, radi: radish, hendl, keg }
export type Thing = keyof typeof GOODS_MODELS
/** Raw, golden and forgotten. */
export const ROASTS = { raw: () => bake(chicken('#efc6a4')), brown: () => bake(chicken()), black: () => bake(chicken('#2a211d')) }

export function musician(k: number) {
  const { o } = drunkless(k), brass = S('#e8b23a', true)
  if (k === 1) M(o, cyl(0.36, 0.36, 0.3, 18), C.red, [0, 0.8, 0.42], [Math.PI / 2, 0, 0]), M(o, cyl(0.34, 0.34, 0.32, 18), C.white, [0, 0.8, 0.42], [Math.PI / 2, 0, 0])
  else M(o, cyl(0.3, 0.04, 0.55, 14, true), brass, [0.12, 1.25, 0.42], [k === 2 ? -0.4 : 0.9, 0, 0])
  return bake(o)
}
function drunkless(k: number) {
  const o = new THREE.Group()
  M(o, sph(0.28, 11, 8), S('#b3232f'), [0, 0.86, 0], [0, 0, 0], [1, 1.1, 0.8])
  M(o, cyl(0.24, 0.2, 0.3, 10), C.leather, [0, 0.52, 0])
  for (const x of LR) M(o, cyl(0.08, 0.07, 0.4, 8), C.white, [x * 0.12, 0.2, 0]), M(o, cyl(0.06, 0.06, 0.42, 7), C.white, [x * 0.28, 0.95, 0.2], [1.1, 0, -x * 0.3])
  const h = G(o, [0, 1.38, 0])
  face(h, S(SKINS[k % 5]))
  M(h, cyl(0.4, 0.4, 0.04, 16), C.leaf, [0, 0.18, 0])
  M(h, cyl(0.18, 0.26, 0.2, 14), C.leaf, [0, 0.28, 0])
  M(h, cone(0.05, 0.24, 6), L('#fbf7ea'), [0.2, 0.42, 0])
  return { o }
}
