// What people build. Every people has its own walls and roofs (`STYLES`); the shapes are
// the same everywhere, except for the eight wonders. A model fills its tiles: origin in
// the middle, front towards +z. White parts in `team` take the colour of the village.
import * as THREE from 'three'
import { BUILDINGS, type BuildingId, type PeopleId } from '../../game/bavaria/catalog'
import { bake, box, cone, cyl, G, L, lathe, M, S, shape, slab, sph, TAU, torus, type V } from '../kart/kit'
import { C, petals } from '../kart/palette'

type P = THREE.Object3D
type Mat = THREE.Material
export interface House {
  body: THREE.Object3D
  team: THREE.Object3D
  tall: number
}
export interface Style {
  wall: Mat
  /** Upper floor. */
  upper: Mat
  roof: Mat
  beam: Mat
  /** Steep roofs in the west, flat ones in the mountains. */
  pitch: number
  /** Half-timbered. */
  timber?: boolean
  trim: Mat
}
const T = S('#ffffff'), PANE = S('#35506e')
export const STYLES: Record<PeopleId, Style> = {
  oberbayern: { wall: S('#fbf7ea'), upper: L('#7a4a25'), roof: L('#8c4a2b'), beam: S('#6b3f1d'), pitch: 0.42, trim: S('#2f7a3a') },
  niederbayern: { wall: S('#f0d9a6'), upper: S('#f0d9a6'), roof: L('#a8492f'), beam: S('#6b3f1d'), pitch: 0.7, trim: S('#8a2f22') },
  franken: { wall: S('#f6ead2'), upper: S('#f6ead2'), roof: L('#b4442c'), beam: S('#7a2a1c'), pitch: 1.05, timber: true, trim: S('#7a2a1c') },
  schwaben: { wall: S('#f3e6c4'), upper: S('#f3e6c4'), roof: L('#c4603a'), beam: S('#54402e'), pitch: 0.95, timber: true, trim: S('#54402e') },
  tirol: { wall: S('#f4f0e6'), upper: L('#5a3a22'), roof: L('#7d7f82'), beam: S('#4a2e1a'), pitch: 0.36, trim: S('#b3232f') },
  salzburg: { wall: S('#eef0ee'), upper: S('#eef0ee'), roof: L('#5b6670'), beam: S('#4b4f55'), pitch: 0.6, trim: S('#3f7a68') },
  steiermark: { wall: S('#f7f2e2'), upper: L('#8a5a30'), roof: L('#93452b'), beam: S('#6b3f1d'), pitch: 0.75, trim: S('#2f6b34') },
  wien: { wall: S('#f0c95a'), upper: S('#f0c95a'), roof: L('#6d5a4c'), beam: S('#fbf7ea'), pitch: 0.55, trim: S('#2f6b4a') },
}

/** A house with a ridge along z: `w` wide, `d` deep, walls `h` high. Returns the height of the ridge. */
export function hut(o: P, s: Style, w: number, d: number, h: number, at: V = [0, 0, 0], { windows = 2, yaw = 0, wood = false } = {}) {
  const g = G(o, at, [0, yaw, 0]), split = s.upper === s.wall ? h : h * 0.52, rise = (w / 2) * s.pitch
  M(g, box(w, split, d), wood ? s.beam : s.wall, [0, split / 2, 0])
  if (split < h) M(g, box(w * 1.03, h - split, d * 1.02), s.upper, [0, (h + split) / 2, 0])
  M(g, slab(shape([[-w / 2, 0], [w / 2, 0], [0, rise]]), d * 0.98), wood ? s.beam : s.upper, [0, h, -d * 0.49])
  const len = Math.sqrt((w / 2) ** 2 + rise ** 2) + 0.16, tilt = Math.atan2(rise, w / 2)
  for (const x of [-1, 1]) M(g, box(len, 0.09, d + 0.36), s.roof, [x * (w / 4 + 0.05), h + rise / 2 + 0.02, 0], [0, 0, -x * tilt])
  M(g, box(0.1, 0.08, d + 0.38), s.beam, [0, h + rise + 0.07, 0])
  for (const z of [1, -1]) for (let i = 0; i < windows; i++) {
    const x = windows > 1 ? ((i / (windows - 1)) - 0.5) * w * 0.62 : 0, y = h * 0.66
    M(g, box(0.17, 0.2, 0.04), PANE, [x, y, z * (d / 2 + 0.02)])
    for (const q of [-1, 1]) M(g, box(0.07, 0.22, 0.05), s.trim, [x + q * 0.125, y, z * (d / 2 + 0.03)])
    if (z > 0 && !wood) M(g, box(0.24, 0.06, 0.08), petals[(i + 3) % 5 === 1 ? 0 : 0], [x, y - 0.14, d / 2 + 0.05])
  }
  M(g, box(0.24, 0.4, 0.05), s.beam, [0, 0.2, d / 2 + 0.02])
  if (s.timber) for (const z of [1, -1]) {
    for (const x of [-0.5, -0.17, 0.17, 0.5]) M(g, box(0.05, h, 0.03), s.beam, [x * w * 0.97, h / 2, z * (d / 2 + 0.012)])
    M(g, box(w, 0.05, 0.03), s.beam, [0, h * 0.45, z * (d / 2 + 0.012)])
    M(g, box(w, 0.05, 0.03), s.beam, [0, h * 0.97, z * (d / 2 + 0.012)])
    for (const x of [-1, 1]) M(g, box(0.04, h * 0.62, 0.03), s.beam, [x * w * 0.33, h * 0.7, z * (d / 2 + 0.014)], [0, 0, x * 0.5])
  } else if (!wood && s.upper !== s.wall) {
    // A balcony with geraniums.
    M(g, box(w * 1.06, 0.06, 0.22), s.beam, [0, split, d / 2 + 0.1])
    M(g, box(w * 1.06, 0.14, 0.03), s.beam, [0, split + 0.1, d / 2 + 0.21])
    for (let i = 0; i < 7; i++) M(g, sph(0.055, 5, 4), petals[i % 3 ? 0 : 4], [(i / 6 - 0.5) * w, split + 0.19, d / 2 + 0.22])
  }
  return h + rise
}
export const chimney = (o: P, x: number, y: number, z: number) => (M(o, box(0.18, 0.4, 0.18), C.stone, [x, y, z]), M(o, box(0.23, 0.05, 0.23), C.dark, [x, y + 0.21, z]))
export function flag(body: P, team: P, x: number, y: number, z: number, h = 0.9) {
  M(body, cyl(0.02, 0.025, h, 5), C.dark, [x, y + h / 2, z])
  M(team, box(0.42, 0.26, 0.02), T, [x + 0.22, y + h - 0.15, z])
}
export function barrel(o: P, x: number, z: number, r = 0.14, lie = false) {
  M(o, cyl(r, r, r * 2.3, 9), S('#a9682f'), [x, lie ? r : r * 1.15, z], lie ? [Math.PI / 2, 0, 0] : [0, 0, 0])
  for (const k of [-0.6, 0.6]) M(o, cyl(r * 1.05, r * 1.05, 0.035, 9), C.iron, lie ? [x, r, z + k * r] : [x, r * 1.15 + k * r, z], lie ? [Math.PI / 2, 0, 0] : [0, 0, 0])
}
export function bench(o: P, x: number, z: number, yaw = 0) {
  const g = G(o, [x, 0, z], [0, yaw, 0])
  M(g, box(0.9, 0.04, 0.26), C.pale, [0, 0.32, 0])
  for (const s of [-1, 1]) M(g, box(0.9, 0.04, 0.12), C.pale, [0, 0.19, s * 0.24])
  for (const q of [-0.28, 0.02, 0.3]) M(g, cyl(0.035, 0.04, 0.1, 6), C.gold, [q, 0.39, q > 0 ? 0.06 : -0.05]), M(g, sph(0.042, 6, 4), C.white, [q, 0.45, q > 0 ? 0.06 : -0.05])
}
export const onion = (o: P, m: Mat, x: number, y: number, z: number, k: number) => {
  M(o, lathe([[0.95, 0], [1.05, 0.2], [0.8, 0.5], [0.65, 0.7], [1, 1.1], [1.08, 1.5], [0.8, 2], [0.28, 2.5], [0.1, 3], [0.02, 3.8]].map(([a, b]) => [a * k, b * k] as [number, number]), 12), m, [x, y, z])
  M(o, sph(0.13 * k, 6, 5), C.gold, [x, y + 3.75 * k, z])
}
const spire = (o: P, m: Mat, x: number, y: number, z: number, r: number, h: number, n = 8) => (M(o, cone(r, h, n), m, [x, y + h / 2, z]), M(o, sph(0.05, 5, 4), C.gold, [x, y + h, z]))

function hof(b: P, t: P, s: Style) {
  // Paving, a town hall, a church tower and, in the middle, the maypole.
  M(b, box(3.96, 0.06, 3.96), L('#c9bda4'), [0, 0.03, 0])
  const top = hut(b, s, 1.7, 1.5, 1.35, [-0.95, 0, -1.05], { windows: 3 })
  M(b, box(0.42, 0.42, 0.42), s.wall, [-0.95, top + 0.12, -1.05])
  onion(b, S('#2f7d6a'), -0.95, top + 0.33, -1.05, 0.2)
  hut(b, s, 1.15, 1.2, 0.95, [1.25, 0, 0.9], { yaw: -Math.PI / 2 })
  M(b, box(0.62, 2.3, 0.62), s.wall, [1.35, 1.15, -1.25])
  M(b, box(0.7, 0.07, 0.7), s.beam, [1.35, 2.3, -1.25])
  for (let i = 0; i < 4; i++) {
    const f = G(b, [1.35, 1.95, -1.25], [0, (i * Math.PI) / 2, 0])
    M(f, cyl(0.17, 0.17, 0.03, 14), C.white, [0, 0, 0.32], [Math.PI / 2, 0, 0])
    M(f, box(0.02, 0.13, 0.02), C.black, [0, 0.05, 0.345]), M(f, box(0.1, 0.02, 0.02), C.black, [0.04, 0, 0.345])
  }
  onion(b, s.trim, 1.35, 2.32, -1.25, 0.31)
  M(b, cyl(0.035, 0.06, 3.4, 8), C.white, [0.15, 1.7, 0.7])
  for (let i = 0; i < 9; i++) M(t, box(0.105, 0.17, 0.105), T, [0.15, 0.3 + i * 0.36, 0.7], [0, i * 0.8, 0])
  for (const [y, w] of [[1.6, 1], [2.15, 0.8], [2.7, 0.55]]) {
    M(b, box(w, 0.035, 0.035), s.beam, [0.15, y, 0.7])
    for (const x of [-1, 1]) M(t, box(0.17, 0.2, 0.03), T, [0.15 + x * w * 0.4, y + 0.13, 0.7])
  }
  M(b, torus(0.3, 0.05, 5, 16), C.leaf, [0.15, 3.05, 0.7], [Math.PI / 2, 0, 0])
  for (let i = 0; i < 6; i++) M(b, sph(0.05, 5, 4), petals[i % 5], [0.15 + Math.cos(i * 1.05) * 0.3, 3.08, 0.7 + Math.sin(i * 1.05) * 0.3])
  M(b, cone(0.22, 0.5, 7), C.spruce, [0.15, 3.6, 0.7])
  // Fountain, benches, flags.
  M(b, cyl(0.36, 0.4, 0.22, 10), C.stone, [-0.95, 0.12, 0.85]), M(b, cyl(0.29, 0.29, 0.02, 10), S('#6fb3d8'), [-0.95, 0.235, 0.85]), M(b, cyl(0.06, 0.08, 0.5, 6), C.stone, [-0.95, 0.3, 0.85])
  bench(b, -0.55, 1.65)
  flag(b, t, -1.85, 0, 1.8, 1.7), flag(b, t, 1.7, 0, 1.85, 1.7)
  return 4
}
function haus(b: P, t: P, s: Style) {
  const top = hut(b, s, 1.45, 1.5, 0.95, [0.05, 0, -0.1])
  chimney(b, 0.4, top - 0.05, -0.4)
  M(t, box(0.3, 0.42, 0.03), T, [0.05, 0.2, 0.68])
  M(t, box(0.13, 0.05, 1.86), T, [0.05, top + 0.1, -0.1])
  // Firewood along the wall, a tree in front.
  for (let i = 0; i < 8; i++) M(b, cyl(0.06, 0.06, 0.2, 6), S('#c98b52'), [-0.78, 0.07 + Math.floor(i / 4) * 0.12, -0.6 + (i % 4) * 0.13], [0, 0, Math.PI / 2])
  M(b, cyl(0.04, 0.05, 0.3, 5), C.dark, [0.72, 0.15, 0.78]), M(b, new THREE.IcosahedronGeometry(0.24, 1), L('#5d9a3d'), [0.72, 0.45, 0.78])
  return top + 0.5
}
function stadl(b: P, t: P, s: Style) {
  const top = hut(b, { ...s, timber: false }, 1.55, 1.6, 0.8, [0, 0, -0.1], { windows: 0, wood: true })
  M(b, box(0.7, 0.66, 0.05), C.black, [0, 0.33, 0.72])
  for (const x of [-1, 1]) M(b, box(0.36, 0.68, 0.04), C.pale, [x * 0.5, 0.34, 0.8], [0, -x * 0.5, 0])
  M(t, slab(shape([[-0.2, 0], [0.2, 0], [0.2, 0.24], [0, 0.36], [-0.2, 0.24]]), 0.03), T, [0, 0.86, 0.72])
  for (const [x, z] of [[-0.75, 0.75], [0.8, 0.55]]) M(b, cyl(0.17, 0.17, 0.26, 10), S('#e6c25a'), [x, 0.17, z], [0, 0, Math.PI / 2])
  return top + 0.4
}
function acker(b: P, t: P) {
  M(b, box(1.96, 0.05, 1.96), L('#7a5230'), [0, 0.02, 0])
  for (let r = 0; r < 5; r++) {
    M(b, box(1.8, 0.07, 0.16), L('#8f6238'), [0, 0.06, -0.76 + r * 0.38])
    for (let i = 0; i < 6; i++) {
      const x = -0.75 + i * 0.3, z = -0.76 + r * 0.38
      if (r % 2) M(b, sph(0.095, 7, 5), L('#8fbf5a'), [x, 0.14, z], [0, i, 0], [1, 0.8, 1]), M(b, sph(0.06, 6, 4), L('#c4dc8a'), [x, 0.19, z])
      else M(b, cone(0.055, 0.3, 5), S('#e3b83e'), [x, 0.22, z])
    }
  }
  for (const [x, z] of [[-0.95, -0.95], [0.95, 0.95]]) M(b, cyl(0.03, 0.03, 0.3, 5), C.dark, [x, 0.15, z]), M(t, box(0.13, 0.09, 0.03), T, [x, 0.3, z])
  return 0.6
}
function wirtshaus(b: P, t: P, s: Style) {
  const top = hut(b, s, 2, 1.75, 1.25, [-0.35, 0, -0.5], { windows: 3 })
  chimney(b, 0.25, top - 0.1, -0.9)
  // The sign: a beer mug on an iron arm.
  M(b, box(0.62, 0.04, 0.04), C.iron, [0.95, 1.05, 0.2])
  M(b, cyl(0.13, 0.13, 0.3, 9), C.gold, [1.08, 0.84, 0.2]), M(b, sph(0.15, 8, 5), C.white, [1.08, 1.0, 0.2], [0, 0, 0], [1, 0.6, 1]), M(b, torus(0.08, 0.025, 5, 9), C.white, [1.23, 0.84, 0.2])
  // Beer garden under a chestnut.
  M(b, cyl(0.07, 0.1, 0.9, 6), C.dark, [1.02, 0.45, 0.95])
  for (const [x, y, z, r] of [[1.02, 1.15, 0.95, 0.42], [0.8, 1.02, 1.1, 0.27], [1.25, 1.02, 0.85, 0.27]]) M(b, new THREE.IcosahedronGeometry(r, 1), L('#4d8a35'), [x, y, z])
  bench(b, -0.75, 0.95), bench(b, 0.35, 1.05, 0.15)
  M(t, cone(0.52, 0.24, 8), T, [-0.75, 1.1, 0.95]), M(b, cyl(0.02, 0.02, 1.05, 5), C.white, [-0.75, 0.52, 0.95])
  barrel(b, 1.15, -0.4), barrel(b, 1.15, -0.8), barrel(b, 1.18, -1.15, 0.14, true)
  for (let i = 0; i < 7; i++) M(t, cone(0.06, 0.12, 3), T, [-1.25 + i * 0.3, 1.0, 0.44], [Math.PI, 0, 0])
  return top + 0.5
}
function schiess(b: P, t: P, s: Style) {
  const top = hut(b, s, 1.6, 2.3, 1.05, [-0.6, 0, -0.1], { windows: 2 })
  M(b, box(1.15, 0.03, 2.5), L('#b99f74'), [0.85, 0.02, 0])
  // Painted targets, like the ones on the walls of every Schützenheim.
  for (const x of [0.5, 1.15]) {
    M(b, box(0.05, 0.6, 0.05), C.dark, [x, 0.3, -1.05])
    M(b, cyl(0.28, 0.28, 0.05, 16), C.white, [x, 0.68, -1.0], [Math.PI / 2, 0, 0]), M(t, cyl(0.2, 0.2, 0.06, 16), T, [x, 0.68, -0.995], [Math.PI / 2, 0, 0])
    M(b, cyl(0.12, 0.12, 0.07, 14), C.white, [x, 0.68, -0.99], [Math.PI / 2, 0, 0]), M(b, cyl(0.05, 0.05, 0.08, 10), C.black, [x, 0.68, -0.985], [Math.PI / 2, 0, 0])
  }
  M(b, box(0.9, 0.35, 0.07), C.wood, [0.85, 0.18, 0.75])
  for (let i = 0; i < 4; i++) M(b, cyl(0.018, 0.018, 0.8, 4), C.dark, [0.55 + i * 0.2, 0.45, 0.82], [-0.2, 0, 0])
  flag(b, t, 1.35, 0, 1.3, 1.5)
  M(t, box(0.36, 0.5, 0.03), T, [-0.6, 0.98, 1.09])
  return top + 0.5
}
function stall(b: P, t: P, s: Style) {
  const top = hut(b, { ...s, timber: false }, 2.5, 1.35, 0.95, [0, 0, -0.75], { windows: 0 })
  for (const x of [-0.75, 0, 0.75]) M(b, box(0.42, 0.62, 0.05), C.black, [x, 0.31, -0.06]), M(b, box(0.42, 0.26, 0.06), s.trim, [x, 0.13, -0.05])
  for (const [x, z, w, d] of [[-1.38, 0.62, 0.05, 1.3], [1.38, 0.62, 0.05, 1.3], [-0.85, 1.3, 1.1, 0.05], [0.85, 1.3, 1.1, 0.05]]) for (const y of [0.18, 0.36]) M(b, box(w, 0.05, d), C.pale, [x, y, z])
  // Somebody looks out.
  M(b, sph(0.13, 8, 6), S('#8a5228'), [0.75, 0.62, 0.05], [0.7, 0, 0], [0.8, 0.9, 1.7]), M(b, box(0.05, 0.18, 0.12), C.black, [0.75, 0.72, -0.06])
  M(b, cyl(0.2, 0.2, 0.3, 10), S('#e6c25a'), [-0.9, 0.2, 0.8], [0, 0.4, Math.PI / 2])
  M(b, box(0.7, 0.18, 0.24), C.dark, [0.5, 0.12, 0.8]), M(b, box(0.62, 0.02, 0.17), S('#6fb3d8'), [0.5, 0.21, 0.8])
  M(t, torus(0.17, 0.05, 6, 12, 4.4), T, [0, 0.92, 0.0], [0, 0, -0.63])
  flag(b, t, -1.38, 0, 1.3, 1.3)
  return top + 0.5
}
function schmiede(b: P, t: P, s: Style) {
  const top = hut(b, s, 1.5, 1.7, 1, [-0.6, 0, -0.45], { windows: 2 })
  // Open forge with a big chimney.
  M(b, box(1.1, 0.06, 1.5), s.roof, [0.75, 1.02, -0.4], [0, 0, -0.18])
  for (const z of [-1.05, 0.28]) M(b, box(0.07, 0.95, 0.07), s.beam, [1.2, 0.46, z])
  M(b, box(0.55, 0.42, 0.55), C.stone, [0.6, 0.21, -0.75]), M(b, box(0.38, 0.05, 0.38), new THREE.MeshBasicMaterial({ color: '#ff8a2a' }), [0.6, 0.44, -0.75])
  M(b, cyl(0.15, 0.24, 1.3, 7), C.stone, [0.6, 1.2, -0.95])
  M(b, cyl(0.14, 0.17, 0.26, 8), C.dark, [0.75, 0.13, 0.15]), M(b, box(0.4, 0.1, 0.15), C.iron, [0.75, 0.32, 0.15]), M(b, cone(0.07, 0.18, 6), C.iron, [1.02, 0.33, 0.15], [0, 0, -Math.PI / 2])
  barrel(b, 0.2, 1.1)
  // A water wheel for the big hammer.
  const w = G(b, [-1.42, 0.5, -0.4], [0, Math.PI / 2, 0])
  M(w, torus(0.45, 0.05, 5, 14), s.beam)
  for (let i = 0; i < 8; i++) M(w, box(0.05, 0.2, 0.2), s.beam, [Math.cos((i / 8) * TAU) * 0.48, Math.sin((i / 8) * TAU) * 0.48, 0], [0, 0, (i / 8) * TAU + Math.PI / 2])
  M(t, slab(shape([[-0.17, 0.2], [0.17, 0.2], [0.17, -0.05], [0, -0.22], [-0.17, -0.05]]), 0.04), T, [-0.6, 0.8, 0.44])
  M(t, box(0.13, 0.05, 2.08), T, [-0.6, top + 0.1, -0.45])
  return top + 0.7
}
function turm(b: P, t: P, s: Style) {
  M(b, cyl(0.34, 0.44, 1.5, 9), C.stone, [0, 0.75, 0])
  M(b, cyl(0.5, 0.36, 0.2, 9), s.beam, [0, 1.6, 0])
  M(b, cyl(0.46, 0.46, 0.4, 9), s.wall, [0, 1.88, 0])
  for (let i = 0; i < 4; i++) M(b, box(0.14, 0.2, 0.05), C.black, [Math.sin((i * TAU) / 4 + 0.4) * 0.45, 1.9, Math.cos((i * TAU) / 4 + 0.4) * 0.45], [0, (i * TAU) / 4 + 0.4, 0])
  M(b, cone(0.64, 0.75, 9), s.roof, [0, 2.44, 0])
  M(b, box(0.2, 0.36, 0.06), s.beam, [0, 0.18, 0.42])
  flag(b, t, 0, 2.7, 0, 0.6)
  M(t, cyl(0.475, 0.475, 0.09, 9), T, [0, 1.74, 0])
  return 3.4
}

// ---------- the wonders, 5 × 5 ----------
const base = (b: P, m: Mat = L('#c9bda4')) => M(b, box(4.9, 0.08, 4.9), m, [0, 0.04, 0])
const WONDERS: Record<PeopleId, (b: P, t: P, s: Style) => number> = {
  oberbayern(b, t) { // Neuschwanstein
    const w = S('#f6f3ea'), r = S('#4b6078')
    M(b, cyl(2, 2.45, 0.9, 9), L('#8b98a0'), [0, 0.45, 0])
    M(b, box(2.4, 1.8, 1.1), w, [0, 1.8, -0.4]), M(b, slab(shape([[-0.6, 0], [0.6, 0], [0, 0.75]]), 2.5), r, [-1.25, 2.7, -0.4], [0, Math.PI / 2, 0])
    M(b, box(0.95, 1.1, 1.7), w, [1.05, 1.4, 0.75]), M(b, slab(shape([[-0.5, 0], [0.5, 0], [0, 0.6]]), 1.8), r, [1.05, 1.95, -0.1])
    for (const [x, z, q, h] of [[-1.25, 0.25, 0.24, 2.7], [1.25, -0.95, 0.32, 4], [-1.25, -0.95, 0.22, 2.4], [0.4, 0.3, 0.17, 2.6], [1.5, 1.6, 0.24, 1.8], [0.55, 1.6, 0.2, 1.5]]) M(b, cyl(q, q, h, 10), w, [x, 0.8 + h / 2, z]), M(b, cyl(q * 1.25, q, 0.16, 10), w, [x, 0.8 + h, z]), spire(b, r, x, 0.88 + h, z, q * 1.2, q * 4.2, 10)
    for (let i = 0; i < 6; i++) for (const y of [1.5, 2.2]) M(b, box(0.13, 0.26, 0.03), PANE, [-0.95 + i * 0.36, y, 0.16])
    flag(b, t, -1.25, 5, -0.95, 0.01), flag(b, t, 1.25, 6.1, -0.95, 0.6), flag(b, t, -1.6, 0.8, 1.2, 1.2)
    return 6.6
  },
  niederbayern(b, t) { // Walhalla
    const m = S('#f2eee2')
    for (let i = 0; i < 5; i++) M(b, box(4.8 - i * 0.42, 0.26, 4.9 - i * 0.32), L('#d8d0bc'), [0, 0.13 + i * 0.26, 0])
    M(b, box(2, 1.6, 3.1), m, [0, 2.1, 0])
    for (const x of [-1.15, 1.15]) for (let i = 0; i < 8; i++) M(b, cyl(0.11, 0.14, 1.65, 8), m, [x, 2.12, -1.65 + i * 0.47])
    for (const z of [-1.65, 1.64]) for (let i = 1; i < 5; i++) M(b, cyl(0.11, 0.14, 1.65, 8), m, [-1.15 + i * 0.46, 2.12, z])
    M(b, box(2.65, 0.26, 3.7), m, [0, 3.06, 0]), M(b, slab(shape([[-1.36, 0], [1.36, 0], [0, 0.65]]), 3.75), S('#b9b2a2'), [0, 3.18, -1.87])
    M(t, slab(shape([[-0.95, 0.06], [0.95, 0.06], [0, 0.5]]), 0.03), T, [0, 3.2, 1.89]), M(b, box(0.4, 0.9, 0.05), C.dark, [0, 1.75, 1.56])
    flag(b, t, -2.1, 0.5, 2, 1.3), flag(b, t, 1.8, 0.5, 2, 1.3)
    return 4.3
  },
  franken(b, t, s) { // the Imperial Castle
    const m = L('#c08a62')
    M(b, cyl(2.1, 2.5, 0.8, 8), L('#b99a78'), [0, 0.4, 0])
    M(b, cyl(0.55, 0.62, 3.2, 12), m, [1, 2.3, -0.6]), M(b, cyl(0.68, 0.6, 0.3, 12), m, [1, 3.95, -0.6]), spire(b, s.roof, 1, 4.1, -0.6, 0.72, 1.3, 12)
    M(b, box(0.95, 2.6, 0.95), m, [-1.35, 2, -0.95]), M(b, cone(0.8, 1, 4), s.roof, [-1.35, 3.8, -0.95], [0, Math.PI / 4, 0])
    hut(b, s, 1.5, 2, 1.4, [-0.25, 0.8, 0.1], { yaw: Math.PI / 2, windows: 3 }), hut(b, s, 1, 1.2, 1, [1.25, 0.8, 1.1])
    for (let i = 0; i < 11; i++) M(b, box(0.26, 0.6, 0.18), m, [Math.sin(-1.3 + i * 0.26) * 2.1, 1, Math.cos(-1.3 + i * 0.26) * 2.1], [0, -1.3 + i * 0.26, 0])
    flag(b, t, 1, 5.3, -0.6, 0.7), flag(b, t, -1.35, 4.2, -0.95, 0.8), M(t, box(0.4, 0.6, 0.04), T, [-1.35, 2.3, -0.45])
    return 5.9
  },
  schwaben(b, t) { // Augsburg Town Hall and the Perlach tower
    const w = S('#f3efe0'), g = S('#3f8f78')
    base(b)
    M(b, box(2.3, 2.7, 1.8), w, [-0.7, 1.4, -0.5]), M(b, slab(shape([[-0.75, 0], [0.75, 0], [0.55, 0.7], [0.3, 0.8], [0, 1.25], [-0.3, 0.8], [-0.55, 0.7]]), 1.7), w, [-0.7, 2.75, -1.35]), M(b, box(1.7, 0.08, 1.85), S('#a8492f'), [-0.7, 2.8, -0.5])
    for (const x of [-1.6, 0.2]) M(b, cyl(0.34, 0.34, 3.1, 8), w, [x, 1.6, -0.5]), onion(b, g, x, 3.15, -0.5, 0.36)
    for (let i = 0; i < 6; i++) for (const y of [0.6, 1.2, 1.8, 2.35]) M(b, box(0.15, 0.3, 0.03), PANE, [-1.65 + i * 0.38, y, 0.41])
    M(b, box(0.75, 3.6, 0.75), w, [1.6, 1.85, 0.3]), M(b, cyl(0.34, 0.34, 0.6, 8), w, [1.6, 3.9, 0.3]), onion(b, g, 1.6, 4.15, 0.3, 0.36)
    M(t, box(0.5, 0.62, 0.05), T, [-0.7, 3.1, 0.38]), M(t, box(0.4, 0.8, 0.05), T, [1.6, 2.6, 0.69]), flag(b, t, -2.1, 0, 1.9, 1.5)
    bench(b, 0.2, 1.6), bench(b, -1.1, 1.7)
    return 5.6
  },
  tirol(b, t, s) { // the Golden Roof, with the Nordkette behind it
    base(b)
    for (const [x, z, r, h] of [[-1.6, -1.7, 1.1, 2.8], [0, -1.8, 1.3, 3.8], [1.6, -1.7, 1.1, 3]]) M(b, cone(r, h, 6), L('#8f989f'), [x, h / 2, z]), M(b, cone(r * 0.42, h * 0.42, 6), L('#ffffff'), [x, h * 0.795, z])
    hut(b, { ...s, upper: s.wall, pitch: 0.7 }, 2.6, 1.6, 2.2, [0, 0, 0], { windows: 4 })
    for (const [x, c] of [[-1.75, '#e0a07a'], [1.75, '#9fbfae']] as const) hut(b, { ...s, wall: S(c), upper: S(c), pitch: 0.8 }, 0.95, 1.5, 1.9, [x, 0, 0.05])
    M(b, box(1.05, 1.5, 0.5), S('#f6ead2'), [0, 0.95, 1]), M(b, box(1.2, 0.09, 0.66), s.beam, [0, 1.1, 1.02])
    // 2657 shingles, roughly.
    for (let r = 0; r < 4; r++) for (let i = 0; i < 8; i++) M(b, box(0.17, 0.2, 0.05), i % 2 === r % 2 ? S('#f5c232') : S('#ffd95e'), [-0.6 + i * 0.172, 1.82 + r * 0.14, 1.36 - r * 0.14], [-0.75, 0, 0])
    for (let i = 0; i < 4; i++) M(t, box(0.2, 0.24, 0.04), T, [-0.38 + i * 0.255, 0.86, 1.27])
    flag(b, t, -2.1, 0, 1.7, 1.5), flag(b, t, 1.7, 0, 1.7, 1.5)
    return 4.4
  },
  salzburg(b, t) { // the fortress on its rock
    const w = S('#f0eee6'), r = L('#5b6670')
    M(b, cyl(1.8, 2.45, 2, 8), L('#8f978f'), [0, 1, 0]), M(b, cyl(1.95, 1.85, 0.16, 8), L('#6d9a4a'), [0, 2, 0])
    M(b, box(2.6, 1.3, 1.2), w, [0.1, 2.7, -0.3]), M(b, slab(shape([[-0.66, 0], [0.66, 0], [0, 0.5]]), 2.7), r, [-1.25, 3.35, -0.3], [0, Math.PI / 2, 0])
    M(b, box(1.1, 1.9, 1), w, [0.4, 3, -0.45]), M(b, cone(0.86, 0.6, 4), r, [0.4, 4.25, -0.45], [0, Math.PI / 4, 0])
    for (const [x, z, h] of [[-1.3, 0.5, 1.3], [1.45, 0.4, 1.5], [0, 1.2, 0.9], [1.3, -1.1, 1.3], [-1.2, -1.1, 1.2]]) M(b, cyl(0.36, 0.4, h, 10), w, [x, 2 + h / 2, z]), M(b, cone(0.44, 0.45, 10), r, [x, 2.2 + h, z])
    for (let i = 0; i < 6; i++) M(b, box(0.1, 0.16, 0.03), PANE, [-0.95 + i * 0.4, 2.85, 0.31])
    M(b, box(0.09, 2.6, 0.5), C.wood, [1.2, 1.1, 1.75], [0.72, 0, 0]) // the funicular
    flag(b, t, 0.4, 4.5, -0.45, 0.8), M(t, box(0.4, 0.75, 0.04), T, [0.4, 3.2, 0.07]), M(t, box(0.3, 0.5, 0.04), T, [-0.6, 2.75, 0.32])
    return 5.4
  },
  steiermark(b, t, s) { // the Clock Tower, whose hands are the wrong way round
    M(b, cyl(1.7, 2.4, 1.3, 9), L('#6d9a4a'), [0, 0.65, 0])
    for (let i = 0; i < 9; i++) M(b, new THREE.IcosahedronGeometry(0.3, 0), L(i % 2 ? '#4d8a35' : '#5d9a3d'), [Math.cos(i * 0.7) * 1.95, 0.8, Math.sin(i * 0.7) * 1.95])
    M(b, box(1.4, 2.4, 1.4), S('#f7f2e2'), [0, 2.4, 0]), M(b, box(1.75, 0.5, 1.75), s.beam, [0, 3.7, 0])
    for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) M(b, cone(0.18, 0.55, 5), s.roof, [x * 0.82, 4.2, z * 0.82])
    M(b, cone(1.35, 1.7, 4), s.roof, [0, 4.8, 0], [0, Math.PI / 4, 0]), M(b, sph(0.09, 6, 5), C.gold, [0, 5.7, 0])
    for (let i = 0; i < 4; i++) {
      const f = G(b, [0, 2.75, 0], [0, (i * Math.PI) / 2, 0])
      M(f, cyl(0.62, 0.62, 0.05, 22), C.white, [0, 0, 0.72], [Math.PI / 2, 0, 0]), M(f, torus(0.62, 0.035, 5, 22), C.gold, [0, 0, 0.75])
      M(f, box(0.05, 0.5, 0.03), C.gold, [0.1, 0.18, 0.77], [0, 0, -0.5]), M(f, box(0.06, 0.32, 0.03), C.black, [-0.13, 0.04, 0.77], [0, 0, 1.2])
    }
    M(t, box(0.42, 0.6, 0.04), T, [0, 1.65, 0.72]), flag(b, t, 1.25, 1.2, 1.1, 1.3), flag(b, t, -1.6, 1.2, 1.1, 1.3)
    return 5.9
  },
  wien(b, t) { // St. Stephen's, with the zigzag roof
    const m = L('#cfc4ac'), y = 2.1
    base(b)
    M(b, box(1.9, y, 3.6), m, [0.35, y / 2, 0.1])
    const tilt = Math.atan2(1.7, 0.95)
    for (const x of [-1, 1]) for (let r = 0; r < 6; r++) for (let i = 0; i < 9; i++) {
      const c = ['#e8c14a', '#2f6b4a', '#f3efe0', '#3b4048'][(r + Math.abs((i % 4) - 2) * 1) % 4], k = (r + 0.5) / 6
      M(b, box(0.33, 0.05, 0.41), S(c), [0.35 + x * (0.98 - k * 0.98), y + k * 1.7, -1.55 + i * 0.41], [0, 0, -x * tilt])
    }
    M(b, slab(shape([[-0.95, 0], [0.95, 0], [0, 1.65]]), 3.5), m, [0.35, y, -1.65])
    M(b, box(0.85, 3.4, 0.85), m, [-1.2, 1.7, -0.3]), M(b, cyl(0.36, 0.5, 1.1, 8), m, [-1.2, 3.9, -0.3]), spire(b, m, -1.2, 4.4, -0.3, 0.4, 2.4)
    for (const x of [-0.25, 0.95]) M(b, cyl(0.21, 0.24, 2.9, 8), m, [x, 1.45, 1.95]), spire(b, m, x, 2.9, 1.95, 0.25, 0.9)
    for (const [x, z] of [[-1.55, 0.1], [-0.85, 0.1], [-1.55, -0.7], [-0.85, -0.7]]) spire(b, m, x, 3.4, z, 0.12, 0.8, 5)
    for (let i = 0; i < 5; i++) M(b, box(0.03, 0.9, 0.26), PANE, [1.31, 1.2, -1.3 + i * 0.68])
    M(b, box(0.42, 0.85, 0.05), C.dark, [0.35, 0.45, 1.92]), M(b, cyl(0.3, 0.3, 0.05, 12), PANE, [0.35, 1.55, 1.91], [Math.PI / 2, 0, 0])
    M(t, box(0.3, 1, 0.04), T, [-1.2, 2.5, 0.15]), flag(b, t, 1.9, 0, 2, 1.5), flag(b, t, -2.1, 0, 2, 1.5)
    return 7
  },
}

const MAKE: Record<Exclude<BuildingId, 'wunder'>, (b: P, t: P, s: Style) => number> = { hof, haus, stadl, acker, wirtshaus, schiess, stall, schmiede, turm }
export function buildHouse(k: BuildingId, people: PeopleId): House {
  const body = G(), team = G(), tall = (k === 'wunder' ? WONDERS[people] : MAKE[k])(body, team, STYLES[people])
  return { body: bake(body), team: bake(team), tall }
}
/** Poles and planks around whatever isn't finished. */
export function scaffold(k: BuildingId): THREE.Object3D {
  const o = G(), n = BUILDINGS[k].size, r = n / 2 - 0.12, h = k === 'acker' ? 0.2 : Math.min(2.2, 0.8 + n * 0.3)
  M(o, box(n * 0.96, 0.04, n * 0.96), L('#a58a5e'), [0, 0.02, 0])
  for (const x of [-1, 1]) for (const z of [-1, 1]) M(o, cyl(0.035, 0.04, h, 5), C.pale, [x * r, h / 2, z * r])
  for (const y of [0.45, 0.95]) if (h > y * 1.2) for (const s of [-1, 1]) M(o, box(n - 0.2, 0.04, 0.07), C.pale, [0, h * y, s * r]), M(o, box(0.07, 0.04, n - 0.2), C.pale, [s * r, h * y, 0])
  return bake(o)
}
