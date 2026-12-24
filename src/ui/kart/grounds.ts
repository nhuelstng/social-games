// Pictures of slow ground, for `soft.paint` and `wild` in a MapLook, and things
// that roll or swing which more than one course could use.
import * as THREE from 'three'
import { box, cyl, G, L, M, rng, S, sph, TAU, torus } from './kit'
import { C } from './palette'

type Paint = (x: CanvasRenderingContext2D, w: number, h: number) => void

/** Soft blots of different colours on a ground. */
export const blots = (ground: string, colors: string[], n = 60, size = 0.07, seed = 5): Paint => (x, w, h) => {
  x.fillStyle = ground
  x.fillRect(0, 0, w, h)
  const r = rng(seed)
  for (let i = 0; i < n; i++) {
    const cx = r() * w, cy = r() * h, a = (0.4 + r()) * size * w, b = a * (0.4 + r() * 0.5), turn = r() * 3
    x.fillStyle = colors[i % colors.length]
    // Drawn again on the other side, so that the squares join.
    for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) {
      x.beginPath()
      x.ellipse(cx + dx, cy + dy, a, b, turn, 0, TAU)
      x.fill()
    }
  }
}
/** Stalks, shreds, straw: short strokes in all directions. */
export const strands = (ground: string, colors: string[], n = 260, long = 0.12, thick = 4, seed = 8): Paint => (x, w, h) => {
  x.fillStyle = ground
  x.fillRect(0, 0, w, h)
  const r = rng(seed)
  x.lineCap = 'round'
  for (let i = 0; i < n; i++) {
    const a = r() * TAU, l = long * w * (0.5 + r()), cx = r() * w, cy = r() * h, bow = (r() - 0.5) * l
    x.strokeStyle = colors[i % colors.length]
    x.lineWidth = thick * (0.6 + r() * 0.8)
    x.beginPath()
    x.moveTo(cx, cy)
    x.quadraticCurveTo(cx + (Math.cos(a) * l) / 2 - Math.sin(a) * bow, cy + (Math.sin(a) * l) / 2 + Math.cos(a) * bow, cx + Math.cos(a) * l, cy + Math.sin(a) * l)
    x.stroke()
  }
}

/** Snowball with twigs in it. */
export function snowball(r: number) {
  const g = G(), snow = S('#f4f8ff')
  M(g, new THREE.IcosahedronGeometry(r, 2), snow)
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, y = 1 - (i / 8) * 2, q = Math.sqrt(1 - y * y)
    M(g, sph(r * 0.32, 7, 5), i % 3 ? snow : S('#dbe6fa'), [Math.cos(a) * q * r * 0.86, y * r * 0.86, Math.sin(a) * q * r * 0.86])
  }
  for (const [x, y] of [[0.5, 0.7], [-0.6, -0.5]]) M(g, cyl(0.05, 0.07, r * 1.1, 4), C.dark, [x * r, y * r, 0.3 * r], [0.5, 0, x])
  return g
}
/** Anything round that rolls on its rim: `side` is the face. */
export function wheel(r: number, wide: number, rim: THREE.Material, side: THREE.Material) {
  const g = G()
  M(g, cyl(r, r, wide, 24), [rim, side, side], [0, 0, 0], [0, 0, Math.PI / 2])
  return g
}
export function barrel(r: number, wood: THREE.Material = C.wood) {
  const g = G()
  for (const s of [-1, 1]) {
    M(g, cyl(r * 0.78, r, r * 0.95, 14), wood, [s * r * 0.47, 0, 0], [0, 0, -s * Math.PI / 2])
    M(g, torus(r * 0.99, 0.07, 5, 18), C.iron, [s * r * 0.25, 0, 0], [0, Math.PI / 2, 0])
    M(g, torus(r * 0.84, 0.07, 5, 18), C.iron, [s * r * 0.8, 0, 0], [0, Math.PI / 2, 0])
    M(g, box(0.05, r * 0.3, r * 1.2), C.cream, [s * r * 0.96, 0, 0])
  }
  return g
}
export function strawBale(r: number) {
  const g = G(), straw = L('#dcb552'), end = S('#c79a3a')
  M(g, cyl(r, r, r * 1.9, 14), straw, [0, 0, 0], [0, 0, Math.PI / 2])
  for (const s of [-1, 1]) for (const q of [0.35, 0.65, 0.9]) M(g, torus(r * q, 0.05, 4, 16), end, [s * r * 0.96, 0, 0], [0, Math.PI / 2, 0])
  for (const s of [-0.5, 0, 0.5]) M(g, torus(r + 0.02, 0.04, 4, 18), C.white, [s * r, 0, 0], [0, Math.PI / 2, 0])
  return g
}
