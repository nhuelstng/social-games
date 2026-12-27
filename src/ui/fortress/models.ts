// What stands in and around a castle. Origin in the middle of its tiles, front towards +z.
// White parts in `team` take the colour of the castle. Walls are drawn tile by tile, so
// they are only a block and a merlon here; the scene puts them together.
import * as THREE from 'three'
import { BUILDINGS, type BuildingId, type Good, type UnitId } from '../../game/fortress/catalog'
import { barrel, bench, chimney, flag, type House, hut, onion, type Style } from '../bavaria/houses'
import { type Dress, type Figure, FIGURES, type Limb, person } from '../bavaria/units'
import { bake, box, cone, cyl, G, L, lathe, M, S, shape, slab, sph, TAU, torus } from '../kart/kit'
import { C, petals } from '../kart/palette'

type P = THREE.Object3D
const T = S('#ffffff'), WOOD = L('#7a5230'), LOG = L('#8a5a32'), CUT = S('#d9a765'), STEEL = S('#aab4bf'), HAY = S('#e3bd52'), BLACK = S('#1b1a1e'), GLOW = new THREE.MeshBasicMaterial({ color: '#ff8a2a' })
export const ROCK = [L('#a9a79f'), L('#b9b6ac'), L('#97958d')]
const EARTH = L('#8a6a48')
/** Timber frames under straw, and stone under slate. */
const FARM: Style = { wall: S('#eadcbc'), upper: S('#eadcbc'), roof: L('#b8924e'), beam: S('#5a3a20'), pitch: 1.05, timber: true, trim: S('#5a3a20') }
const TOWN: Style = { wall: S('#f1e6cc'), upper: S('#f1e6cc'), roof: L('#9c4a32'), beam: S('#54381f'), pitch: 1.1, timber: true, trim: S('#54381f') }
const PLANK: Style = { ...FARM, timber: false, roof: L('#7d6a52') }
export const WALL_H = BUILDINGS.wall.top!

const fence = (o: P, x0: number, z0: number, x1: number, z1: number) => {
  const d = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(z1 - z0, x1 - x0), g = G(o, [(x0 + x1) / 2, 0, (z0 + z1) / 2], [0, -a, 0])
  for (const y of [0.16, 0.32]) M(g, box(d, 0.045, 0.04), CUT, [0, y, 0])
  for (let i = 0; i <= Math.round(d / 0.7); i++) M(g, box(0.06, 0.42, 0.06), WOOD, [-d / 2 + (i * d) / Math.round(d / 0.7), 0.2, 0])
}
const merlons = (o: P, half: number, y: number, n: number) => {
  for (let k = 0; k < 4; k++) {
    const g = G(o, [0, y, 0], [0, (k * Math.PI) / 2, 0])
    for (let i = 0; i < n; i++) M(g, box(0.3, 0.36, 0.18), ROCK[i % 3], [((i + 0.5) / n - 0.5) * half * 2, 0.18, half - 0.09])
  }
}
/** Courses of slightly different stones, so a wall doesn't look like cheese. */
const stones = (o: P, w: number, h: number, d: number, y0: number, seed = 1) => {
  M(o, box(w, h, d), ROCK[0], [0, y0 + h / 2, 0])
  for (let k = 0; k < 4; k++) {
    const g = G(o, [0, y0, 0], [0, (k * Math.PI) / 2, 0]), half = (k % 2 ? w : d) / 2, len = k % 2 ? d : w
    for (let i = 0; i < Math.round(len * h * 1.6); i++) M(g, box(0.3, 0.15, 0.03), ROCK[1 + ((i + k) % 2)], [(((i * 0.37 + seed * 0.21) % 1) - 0.5) * (len - 0.4), 0.15 + ((i * 0.61 + k * 0.3) % 1) * (h - 0.3), half + 0.004])
  }
}
const cow = (o: P, x: number, z: number, yaw: number) => {
  const g = G(o, [x, 0, z], [0, yaw, 0]), hide = S('#a5632f')
  M(g, box(0.26, 0.24, 0.5), hide, [0, 0.36, 0]), M(g, box(0.2, 0.18, 0.2), hide, [0, 0.46, 0.33]), M(g, box(0.14, 0.09, 0.06), C.pink, [0, 0.41, 0.45]), M(g, box(0.27, 0.1, 0.18), C.white, [0, 0.33, -0.05])
  for (const a of [-1, 1]) for (const b of [-1, 1]) M(g, box(0.06, 0.26, 0.06), hide, [a * 0.09, 0.13, b * 0.18])
  for (const a of [-1, 1]) M(g, cone(0.02, 0.1, 4), C.white, [a * 0.09, 0.59, 0.33], [0, 0, -a * 0.5])
}
const logs = (o: P, x: number, z: number, n = 6, len = 0.8) => {
  for (let i = 0, row = 3, y = 0.09; i < n; row--, y += 0.15) for (let k = 0; k < row && i < n; k++, i++) M(o, cyl(0.085, 0.085, len, 7), LOG, [x + (k - (row - 1) / 2) * 0.18, y, z], [Math.PI / 2, 0, 0]), M(o, cyl(0.065, 0.065, len + 0.02, 7), CUT, [x + (k - (row - 1) / 2) * 0.18, y, z], [Math.PI / 2, 0, 0])
}

const MAKE: Record<Exclude<BuildingId, 'wall' | 'palisade'>, (b: P, t: P) => number> = {
  keep(b, t) {
    M(b, box(3.9, 0.16, 3.9), L('#9a978d'), [0, 0.08, 0])
    const base = G(b)
    stones(base, 3.2, 2.5, 3, 0.1, 3)
    M(b, box(3.34, 0.14, 3.14), ROCK[2], [0, 2.6, 0])
    for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      M(b, cyl(0.52, 0.6, 3.3, 10), ROCK[1], [x * 1.5, 1.65, z * 1.4]), M(b, cyl(0.62, 0.52, 0.24, 10), ROCK[2], [x * 1.5, 3.35, z * 1.4])
      if (z < 0) M(b, cone(0.72, 1.1, 10), TOWN.roof, [x * 1.5, 4, z * 1.4]), M(b, sph(0.06, 5, 4), C.gold, [x * 1.5, 4.56, z * 1.4])
      else for (let i = 0; i < 7; i++) M(b, box(0.2, 0.28, 0.14), ROCK[i % 2], [x * 1.5 + Math.sin((i / 7) * TAU) * 0.5, 3.6, z * 1.4 + Math.cos((i / 7) * TAU) * 0.5], [0, (i / 7) * TAU, 0])
    }
    const top = hut(b, { ...TOWN, pitch: 0.95 }, 1.9, 1.8, 1.5, [0, 2.6, -0.2], { windows: 3 })
    chimney(b, 0.6, 2.6 + top - 0.35, -0.6)
    M(b, box(0.95, 1.25, 0.1), S('#4a2f1a'), [0, 0.72, 1.51]), M(b, torus(0.48, 0.09, 5, 12, Math.PI), ROCK[2], [0, 1.34, 1.52])
    for (let i = 0; i < 3; i++) M(b, box(1.3 + i * 0.25, 0.1, 0.3), ROCK[1], [0, 0.26 - i * 0.1, 1.68 + i * 0.12])
    for (const x of [-0.95, 0.95]) M(t, box(0.42, 1.15, 0.05), T, [x, 1.6, 1.53]), M(b, box(0.5, 0.05, 0.08), C.gold, [x, 2.2, 1.55])
    for (const x of [-1.5, 1.5]) M(b, box(0.12, 0.34, 0.04), BLACK, [x, 2, 1.98])
    flag(b, t, 0, 2.6 + top - 0.1, -0.2, 1.5), flag(b, t, 1.5, 3.4, 1.4, 1.1), flag(b, t, -1.5, 3.4, 1.4, 1.1)
    return 5.6
  },
  stockpile(b, t) {
    M(b, box(2.96, 0.06, 2.96), L('#a89a7c'), [0, 0.03, 0])
    for (let i = 0; i < 9; i++) M(b, box(0.92, 0.04, 0.92), i % 2 ? L('#b7a98a') : L('#9c8e72'), [(i % 3) - 1, 0.055, Math.floor(i / 3) - 1])
    for (const [x, z] of [[-1.42, -1.42], [1.42, -1.42], [1.42, 1.42], [-1.42, 1.42]]) M(b, box(0.08, 0.5, 0.08), WOOD, [x, 0.25, z]), M(t, box(0.12, 0.1, 0.12), T, [x, 0.52, z])
    return 0.9
  },
  granary(b, t) {
    for (const x of [-0.65, 0.65]) for (const z of [-0.6, 0.6]) M(b, cyl(0.1, 0.14, 0.34, 7), ROCK[1], [x, 0.17, z])
    const top = 0.34 + hut(b, PLANK, 1.65, 1.6, 0.95, [0, 0.34, 0], { windows: 0, wood: true })
    M(b, box(0.6, 0.7, 0.05), BLACK, [0, 0.72, 0.81]), M(b, box(0.7, 0.05, 0.5), CUT, [0, 0.33, 1], [0.5, 0, 0])
    for (const [x, c] of [[-0.55, '#c8321f'], [0.6, '#e3bd52']] as const) M(b, cyl(0.17, 0.14, 0.2, 8), WOOD, [x, 0.1, 0.92]), M(b, sph(0.15, 7, 5), S(c), [x, 0.22, 0.92], [0, 0, 0], [1, 0.6, 1])
    M(t, slab(shape([[-0.2, 0], [0.2, 0], [0.2, 0.24], [0, 0.38], [-0.2, 0.24]]), 0.03), T, [0, 1.22, 0.82])
    return top + 0.3
  },
  tower(b, t) {
    stones(b, 1.86, 2.9, 1.86, 0, 2)
    M(b, box(2, 0.3, 2), ROCK[2], [0, 0.15, 0]), M(b, box(2.04, 0.2, 2.04), ROCK[2], [0, 2.74, 0])
    merlons(b, 1.02, 2.84, 4)
    for (let k = 0; k < 4; k++) {
      const g = G(b, [0, 0, 0], [0, (k * Math.PI) / 2, 0])
      M(g, box(0.1, 0.42, 0.03), BLACK, [0, 1.7, 0.94]), M(g, box(0.3, 0.08, 0.03), BLACK, [0, 1.72, 0.94])
    }
    M(b, box(0.44, 0.76, 0.06), S('#4a2f1a'), [0.45, 0.38, 0.94])
    M(t, box(0.42, 0.95, 0.04), T, [-0.4, 1.95, 0.95])
    flag(b, t, -0.86, 2.9, -0.86, 1.15)
    return 4
  },
  gate(b, t) {
    for (const x of [-1, 1]) for (const z of [-1, 1]) M(b, box(0.56, 1.5, 0.56), ROCK[0], [x * 0.7, 0.75, z * 0.7]), M(b, box(0.62, 0.2, 0.62), ROCK[2], [x * 0.7, 0.1, z * 0.7])
    M(b, box(1.96, 0.62, 1.96), ROCK[1], [0, 1.78, 0]), M(b, box(2.06, 0.12, 2.06), ROCK[2], [0, 2.05, 0])
    merlons(b, 1.03, 2.1, 4)
    for (let k = 0; k < 4; k++) {
      const g = G(b, [0, 0, 0], [0, (k * Math.PI) / 2, 0])
      // The teeth of a portcullis, drawn up.
      for (let i = 0; i < 4; i++) M(g, box(0.06, 0.32, 0.05), C.iron, [-0.3 + i * 0.2, 1.36, 0.8]), M(g, cone(0.045, 0.1, 4), C.iron, [-0.3 + i * 0.2, 1.16, 0.8], [Math.PI, 0, 0])
      M(t, slab(shape([[-0.17, 0.2], [0.17, 0.2], [0.17, -0.05], [0, -0.22], [-0.17, -0.05]]), 0.04), T, [0, 1.8, 0.98])
    }
    // The pot.
    M(b, cyl(0.24, 0.16, 0.26, 9), C.iron, [0, 2.3, 0]), M(b, cyl(0.21, 0.21, 0.03, 9), S('#d9963a'), [0, 2.42, 0])
    flag(b, t, 0.85, 2.1, -0.85, 1)
    return 3.1
  },
  barracks(b, t) {
    const top = hut(b, { ...TOWN, wall: ROCK[1], timber: false }, 1.5, 2.6, 1.15, [-0.65, 0, -0.05], { windows: 2 })
    M(b, box(1.35, 0.04, 2.7), EARTH, [0.78, 0.02, 0])
    for (const z of [-0.8, 0.15]) M(b, cyl(0.045, 0.05, 0.85, 6), WOOD, [0.75, 0.42, z]), M(b, box(0.6, 0.07, 0.07), WOOD, [0.75, 0.62, z]), M(b, cyl(0.17, 0.15, 0.42, 8), HAY, [0.75, 0.55, z]), M(b, sph(0.13, 8, 6), HAY, [0.75, 0.9, z])
    M(b, box(1, 0.36, 0.07), WOOD, [0.78, 0.18, 1.1])
    for (let i = 0; i < 5; i++) M(b, cyl(0.018, 0.018, 1, 4), CUT, [0.42 + i * 0.18, 0.5, 1.14], [-0.15, 0, 0]), M(b, cone(0.04, 0.14, 4), STEEL, [0.42 + i * 0.18, 1.06, 1.05], [-0.15, 0, 0])
    M(t, box(0.4, 0.62, 0.03), T, [-0.65, 1.05, 1.28]), flag(b, t, 1.35, 0, -1.3, 1.9), flag(b, t, 1.35, 0, 1.35, 1.5)
    return top + 0.4
  },
  yard(b, t) {
    M(b, box(2.9, 0.04, 2.9), EARTH, [0, 0.02, 0])
    for (const [x, z] of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 0.1], [1.3, 0.1]]) M(b, cyl(0.07, 0.08, 1.5, 6), WOOD, [x, 0.75, z])
    M(b, box(2.95, 0.08, 1.1), PLANK.roof, [0, 1.66, -0.95], [0.35, 0, 0]), M(b, box(2.95, 0.08, 1.1), PLANK.roof, [0, 1.66, -0.1], [-0.35, 0, 0])
    logs(b, -0.8, 0.95, 6, 1.1)
    for (const z of [-0.95, -0.3]) M(b, torus(0.3, 0.05, 6, 14), WOOD, [0.6, 0.32, z], [0, Math.PI / 2, 0]), M(b, box(0.05, 0.56, 0.05), WOOD, [0.6, 0.32, z]), M(b, box(0.05, 0.05, 0.56), WOOD, [0.6, 0.32, z])
    for (const x of [0.65, 0.95]) M(b, box(0.05, 1.7, 0.05), CUT, [x, 0.75, 0.75], [-0.35, 0, 0])
    for (let i = 0; i < 6; i++) M(b, box(0.32, 0.04, 0.04), CUT, [0.8, 0.15 + i * 0.24, 1 - i * 0.09])
    M(b, new THREE.IcosahedronGeometry(0.22, 0), ROCK[0], [0.1, 0.18, 1.1]), M(b, new THREE.IcosahedronGeometry(0.17, 0), ROCK[1], [0.38, 0.15, 1.3])
    flag(b, t, -1.35, 0, 1.35, 1.7)
    return 2.3
  },
  kennel(b, t) {
    const top = hut(b, { ...PLANK, roof: TOWN.roof }, 1.3, 1.05, 0.65, [-0.2, 0, -0.4], { windows: 0, wood: true })
    M(b, cyl(0.23, 0.23, 0.05, 12), BLACK, [-0.2, 0.26, 0.13], [Math.PI / 2, 0, 0])
    fence(b, -0.92, 0.9, 0.9, 0.9), fence(b, 0.9, 0.9, 0.9, -0.9), fence(b, -0.92, 0.9, -0.92, 0.1)
    // The sign: one long dog.
    M(t, box(0.75, 0.14, 0.03), T, [-0.2, 0.82, 0.15]), M(b, box(0.4, 0.06, 0.02), S('#6b3f1d'), [-0.22, 0.83, 0.175])
    M(b, cyl(0.12, 0.14, 0.08, 9), C.iron, [0.55, 0.04, 0.5]), M(b, box(0.26, 0.05, 0.05), C.white, [0.35, 0.03, 0.7], [0, 0.6, 0])
    return top + 0.3
  },
  woodcutter(b, t) {
    const top = hut(b, PLANK, 1.1, 1.05, 0.72, [-0.35, 0, -0.4], { windows: 1, wood: true })
    logs(b, 0.55, 0.35, 6, 0.85)
    M(b, cyl(0.17, 0.2, 0.26, 8), LOG, [-0.45, 0.13, 0.6]), M(b, cyl(0.16, 0.16, 0.02, 8), CUT, [-0.45, 0.27, 0.6]), M(b, cyl(0.02, 0.02, 0.5, 5), CUT, [-0.4, 0.46, 0.6], [0, 0, -0.5]), M(b, box(0.05, 0.13, 0.18), STEEL, [-0.5, 0.32, 0.6], [0, 0, -0.5])
    M(t, box(0.1, 0.05, 1.42), T, [-0.35, top + 0.1, -0.4])
    return top + 0.3
  },
  quarry(b, t) {
    M(b, box(2.9, 0.05, 2.9), L('#b5b2a6'), [0, 0.02, 0])
    for (const [x, z, w, h] of [[-0.8, -0.9, 1.2, 0.9], [0.35, -1, 1, 0.65], [-1.05, 0, 0.8, 0.5], [1.1, -0.85, 0.6, 1.05]]) M(b, box(w, h, 0.8), ROCK[Math.round(h * 10) % 3], [x, h / 2, z], [0, x * 0.1, 0])
    for (const [x, z] of [[0.3, 0.6], [0.75, 0.75], [0.5, 1.1]]) M(b, box(0.38, 0.3, 0.32), ROCK[1], [x, 0.17, z], [0, x, 0])
    // A crane with a block on the hook.
    M(b, box(0.12, 1.9, 0.12), WOOD, [-0.35, 0.95, 0.55]), M(b, box(0.1, 0.1, 1.5), WOOD, [-0.35, 1.85, 0.2], [0.18, 0, 0]), M(b, box(0.07, 0.85, 0.07), WOOD, [-0.35, 1.5, 0.3], [-0.8, 0, 0])
    M(b, cyl(0.012, 0.012, 0.8, 4), C.dark, [-0.35, 1.55, -0.5]), M(b, box(0.3, 0.24, 0.26), ROCK[2], [-0.35, 1.08, -0.5])
    flag(b, t, 1.3, 0, 1.3, 1)
    return 2.2
  },
  mine(b, t) {
    M(b, new THREE.IcosahedronGeometry(0.95, 1), L('#8d6a5a'), [0, 0.2, -0.35], [0.2, 0.4, 0], [1, 0.95, 0.75])
    for (const [x, y, z] of [[-0.4, 0.8, 0], [0.45, 0.6, 0.1], [0.1, 1, -0.2]]) M(b, new THREE.IcosahedronGeometry(0.13, 0), S('#a4482e'), [x, y, z])
    M(b, box(0.62, 0.7, 0.1), BLACK, [0, 0.35, 0.36])
    for (const x of [-0.36, 0.36]) M(b, box(0.1, 0.82, 0.14), WOOD, [x, 0.41, 0.4])
    M(b, box(0.95, 0.12, 0.16), WOOD, [0, 0.84, 0.4]), M(t, box(0.3, 0.2, 0.04), T, [0, 0.84, 0.5])
    for (const x of [-0.13, 0.13]) M(b, box(0.03, 0.03, 0.7), C.iron, [x, 0.03, 0.7])
    M(b, box(0.36, 0.2, 0.36), WOOD, [0, 0.2, 0.78]), M(b, new THREE.IcosahedronGeometry(0.17, 0), S('#a4482e'), [0, 0.32, 0.78])
    return 1.4
  },
  market(b, t) {
    M(b, box(1.94, 0.04, 1.94), L('#b7a98a'), [0, 0.02, 0])
    for (const [x, z, yaw] of [[-0.45, -0.4, 0], [0.5, 0.25, -0.5]] as const) {
      const g = G(b, [x, 0, z], [0, yaw, 0]), q = G(t, [x, 0, z], [0, yaw, 0])
      M(g, box(0.95, 0.36, 0.45), WOOD, [0, 0.18, 0])
      for (const a of [-0.45, 0.45]) M(g, box(0.05, 1.05, 0.05), CUT, [a, 0.52, 0.22]), M(g, box(0.05, 1.25, 0.05), CUT, [a, 0.62, -0.25])
      for (let i = 0; i < 6; i++) M(i % 2 ? q : g, box(0.17, 0.04, 0.72), i % 2 ? T : C.white, [-0.43 + i * 0.172, 1.14, 0.02], [0.28, 0, 0])
      for (let i = 0; i < 6; i++) M(g, sph(0.075, 6, 5), S(['#c8321f', '#e3bd52', '#6f9a3f', '#d97b2a', '#8a5a8a', '#f1e6cc'][i]), [-0.36 + i * 0.145, 0.42, 0.08 - (i % 2) * 0.13])
    }
    barrel(b, -0.7, 0.65), barrel(b, -0.35, 0.72, 0.12)
    return 1.6
  },
  orchard(b, t) {
    M(b, box(2.94, 0.04, 2.94), L('#86ad52'), [0, 0.02, 0])
    fence(b, -1.4, -1.4, 1.4, -1.4), fence(b, -1.4, -1.4, -1.4, 1.4), fence(b, 1.4, -1.4, 1.4, 1.4)
    for (const [x, z] of [[-0.9, -0.85], [0.05, -0.95], [0.95, -0.8], [-0.95, 0.85], [0.95, 0.9]]) {
      M(b, cyl(0.05, 0.08, 0.5, 6), C.dark, [x, 0.25, z]), M(b, new THREE.IcosahedronGeometry(0.4, 1), L('#4d8a35'), [x, 0.75, z])
      for (let i = 0; i < 6; i++) M(b, sph(0.06, 5, 4), S('#d8301f'), [x + Math.cos(i * 1.9) * 0.36, 0.6 + (i % 3) * 0.16, z + Math.sin(i * 1.9) * 0.36])
    }
    M(b, cyl(0.18, 0.13, 0.2, 8), HAY, [0.2, 0.1, 1.05]), M(b, sph(0.15, 7, 5), S('#d8301f'), [0.2, 0.21, 1.05], [0, 0, 0], [1, 0.6, 1])
    M(t, box(0.16, 0.12, 0.03), T, [-1.4, 0.5, 1.42])
    return 1.3
  },
  dairy(b, t) {
    M(b, box(2.94, 0.04, 2.94), L('#8fb85a'), [0, 0.02, 0])
    const top = hut(b, { ...FARM, timber: false, wall: S('#f6ead2'), upper: L('#6b4423'), roof: L('#8f8574'), pitch: 0.45 }, 1.3, 1.2, 0.95, [-0.7, 0, -0.75])
    fence(b, 0.2, -1.35, 1.4, -1.35), fence(b, 1.4, -1.35, 1.4, 1.4), fence(b, 1.4, 1.4, -1.4, 1.4)
    cow(b, 0.75, -0.6, 0.6), cow(b, 0.85, 0.65, -2.2), cow(b, -0.6, 0.95, 1.2)
    for (let i = 0; i < 3; i++) M(b, cyl(0.15, 0.15, 0.08, 10), S('#f0b429'), [0.12, 0.09 + i * 0.085, -0.3])
    M(t, box(0.11, 0.05, 1.58), T, [-0.7, top + 0.1, -0.75])
    return top + 0.4
  },
  wheatfield(b, t) {
    M(b, box(2.94, 0.05, 2.94), EARTH, [0, 0.02, 0])
    for (let r = 0; r < 8; r++) for (let i = 0; i < 9; i++) if (Math.abs(r - 3.5) > 1 || i % 3) M(b, cone(0.075, 0.4, 5), r % 2 ? HAY : S('#d2a63c'), [-1.25 + i * 0.31, 0.22, -1.25 + r * 0.36], [0.08 * (i % 3), 0, 0])
    M(b, cyl(0.04, 0.05, 0.95, 5), WOOD, [0, 0.48, 0]), M(b, box(0.7, 0.05, 0.05), WOOD, [0, 0.72, 0]), M(t, cone(0.2, 0.4, 7), T, [0, 0.62, 0]), M(b, sph(0.12, 7, 5), HAY, [0, 0.98, 0]), M(b, cone(0.16, 0.2, 7), C.dark, [0, 1.12, 0])
    return 1.3
  },
  mill(b, t) {
    M(b, cyl(0.62, 0.78, 0.5, 9), ROCK[1], [0, 0.25, -0.1]), M(b, cyl(0.5, 0.66, 1.4, 9), S('#eadcbc'), [0, 1.15, -0.1])
    for (let i = 0; i < 3; i++) M(b, box(0.16, 0.22, 0.04), BLACK, [Math.sin(i * 0.9 - 0.9) * 0.56, 1.15, Math.cos(i * 0.9 - 0.9) * 0.56 - 0.1], [0, i * 0.9 - 0.9, 0])
    M(b, cone(0.68, 0.7, 9), TOWN.roof, [0, 2.2, -0.1]), M(b, box(0.32, 0.6, 0.05), S('#4a2f1a'), [0, 0.3, 0.66])
    M(b, cyl(0.06, 0.06, 0.4, 6), WOOD, [0, 1.75, 0.5], [Math.PI / 2, 0, 0])
    for (const [x, z] of [[0.75, 0.6], [0.62, 0.8]]) M(b, sph(0.16, 7, 5), S('#efe6d0'), [x, 0.14, z], [0, 0, 0], [1, 1.1, 0.9])
    M(t, cyl(0.52, 0.54, 0.1, 9), T, [0, 1.78, -0.1])
    return 2.7
  },
  bakery(b, t) {
    const top = hut(b, TOWN, 1.25, 1.3, 0.95, [-0.3, 0, -0.25])
    M(b, sph(0.46, 11, 7), S('#d98a5a'), [0.62, 0.1, 0.3], [0, 0, 0], [1, 1.1, 1]), M(b, box(0.26, 0.2, 0.06), GLOW, [0.62, 0.24, 0.74]), M(b, cyl(0.1, 0.13, 0.8, 7), ROCK[2], [0.68, 0.85, 0.05])
    // A pretzel over the door.
    for (const x of [-0.075, 0.075]) M(b, torus(0.085, 0.028, 5, 12), S('#b5702f'), [-0.3 + x, 0.74, 0.44])
    M(b, torus(0.15, 0.028, 5, 12, Math.PI), S('#b5702f'), [-0.3, 0.7, 0.44], [0, 0, Math.PI])
    M(b, box(0.6, 0.3, 0.24), WOOD, [-0.35, 0.15, 0.72])
    for (let i = 0; i < 4; i++) M(b, sph(0.08, 6, 5), S('#c98a45'), [-0.56 + i * 0.14, 0.35, 0.72], [0, 0, 0], [1, 0.7, 1.4])
    M(t, box(0.11, 0.05, 1.68), T, [-0.3, top + 0.1, -0.25])
    return top + 0.4
  },
  hopfield(b, t) {
    M(b, box(2.94, 0.05, 2.94), EARTH, [0, 0.02, 0])
    for (const x of [-1.1, -0.37, 0.37, 1.1]) for (const z of [-1.15, -0.4, 0.4, 1.15]) {
      M(b, cyl(0.025, 0.035, 1.75, 5), CUT, [x, 0.87, z])
      if (x * z === 0.148) continue
      for (let i = 0; i < 4; i++) M(b, new THREE.IcosahedronGeometry(0.15 + (i % 2) * 0.04, 0), L(i % 2 ? '#5d8f35' : '#79a845'), [x + Math.sin(i * 2) * 0.05, 0.35 + i * 0.36, z + Math.cos(i * 2) * 0.05])
    }
    for (const z of [-1.15, 1.15]) M(b, box(2.3, 0.02, 0.02), C.dark, [0, 1.72, z])
    M(t, cone(0.1, 0.26, 3), T, [-1.1, 1.85, 1.15])
    return 2
  },
  brewery(b, t) {
    const top = hut(b, { ...TOWN, wall: S('#e8d2a0'), upper: S('#e8d2a0') }, 1.35, 1.35, 1.1, [-0.25, 0, -0.25])
    chimney(b, -0.6, top - 0.15, -0.5)
    M(b, lathe([[0.02, 0.9], [0.1, 0.75], [0.12, 0.62], [0.33, 0.45], [0.36, 0.2], [0.24, 0.04]], 12), S('#c9743a'), [0.7, 0.05, 0.05]), M(b, torus(0.36, 0.02, 5, 14), C.gold, [0.7, 0.3, 0.05], [Math.PI / 2, 0, 0])
    barrel(b, 0.35, 0.75, 0.15), barrel(b, 0.72, 0.78, 0.15), barrel(b, -0.2, 0.8, 0.15, true)
    M(t, box(0.36, 0.42, 0.03), T, [-0.25, 0.85, 0.45]), M(b, new THREE.IcosahedronGeometry(0.1, 0), L('#79a845'), [-0.25, 0.85, 0.49])
    return top + 0.4
  },
  tavern(b, t) {
    const top = hut(b, TOWN, 1.4, 1.2, 1.2, [-0.2, 0, -0.35], { windows: 3 })
    M(b, box(0.45, 0.04, 0.04), C.iron, [0.7, 1.05, 0.2]), M(b, cyl(0.1, 0.1, 0.24, 9), C.gold, [0.82, 0.86, 0.2]), M(b, sph(0.12, 8, 5), C.white, [0.82, 0.99, 0.2], [0, 0, 0], [1, 0.6, 1])
    bench(b, -0.4, 0.7), barrel(b, 0.62, 0.65), barrel(b, 0.65, -0.65)
    for (let i = 0; i < 6; i++) M(t, cone(0.06, 0.12, 3), T, [-0.8 + i * 0.24, 1.0, 0.29], [Math.PI, 0, 0])
    return top + 0.3
  },
  house(b, t) {
    const top = hut(b, FARM, 1.35, 1.4, 0.8, [0.05, 0, -0.15])
    chimney(b, 0.38, top - 0.1, -0.45)
    M(b, box(0.5, 0.05, 0.26), L('#6d4a2c'), [-0.55, 0.03, 0.78])
    for (let i = 0; i < 5; i++) M(b, sph(0.07, 6, 4), i % 2 ? L('#8fbf5a') : petals[i % 5], [-0.73 + i * 0.09, 0.11, 0.74 + (i % 2) * 0.09])
    M(t, box(0.26, 0.38, 0.03), T, [0.05, 0.2, 0.57])
    return top + 0.4
  },
  chapel(b, t) {
    const w = S('#fbf7ea')
    M(b, box(1, 1.05, 1.35), w, [0.25, 0.52, -0.15]), M(b, slab(shape([[-0.58, 0], [0.58, 0], [0, 0.72]]), 1.45), TOWN.roof, [0.25, 1.03, -0.88])
    M(b, box(0.6, 2, 0.6), w, [-0.5, 1, -0.15]), M(b, box(0.68, 0.07, 0.68), S('#d9a02b'), [-0.5, 1.98, -0.15]), onion(b, S('#2f7d6a'), -0.5, 2, -0.15, 0.3)
    for (const z of [-0.5, 0.05]) M(b, box(0.03, 0.42, 0.18), S('#35506e'), [0.76, 0.62, z])
    M(b, box(0.12, 0.3, 0.03), BLACK, [-0.5, 1.6, 0.16]), M(b, box(0.32, 0.55, 0.04), S('#5a3a20'), [0.25, 0.28, 0.54])
    M(t, box(0.24, 0.5, 0.03), T, [-0.5, 0.95, 0.16])
    return 3.2
  },
  maypole(b, t) {
    M(b, cyl(0.3, 0.36, 0.14, 8), ROCK[1], [0, 0.07, 0]), M(b, cyl(0.035, 0.055, 3.2, 8), C.white, [0, 1.7, 0])
    for (let i = 0; i < 8; i++) M(t, box(0.1, 0.17, 0.1), T, [0, 0.35 + i * 0.36, 0], [0, i * 0.8, 0])
    for (const [y, w] of [[1.7, 0.8], [2.3, 0.55]]) M(b, box(w, 0.035, 0.035), WOOD, [0, y, 0]), [-1, 1].forEach((x) => M(t, box(0.15, 0.18, 0.03), T, [x * w * 0.4, y + 0.12, 0]))
    M(b, torus(0.26, 0.05, 5, 16), C.leaf, [0, 2.9, 0], [Math.PI / 2, 0, 0]), M(b, cone(0.2, 0.45, 7), C.spruce, [0, 3.45, 0])
    return 3.8
  },
  pranger(b, t) {
    M(b, cyl(0.42, 0.45, 0.16, 8), ROCK[1], [0, 0.08, 0])
    for (const x of [-0.3, 0.3]) M(b, box(0.08, 0.95, 0.08), WOOD, [x, 0.6, 0])
    M(b, box(0.8, 0.26, 0.08), LOG, [0, 0.92, 0]), M(b, cyl(0.09, 0.09, 0.09, 9), BLACK, [0, 0.92, 0], [Math.PI / 2, 0, 0])
    for (const x of [-0.23, 0.23]) M(b, cyl(0.045, 0.045, 0.09, 7), BLACK, [x, 0.92, 0], [Math.PI / 2, 0, 0])
    M(t, box(0.3, 0.12, 0.03), T, [0, 1.12, 0])
    return 1.4
  },
  bowyer(b, t) {
    const top = hut(b, FARM, 1.3, 1.25, 0.9, [-0.3, 0, -0.3])
    M(b, cyl(0.3, 0.3, 0.08, 14), HAY, [0.62, 0.5, 0.45], [Math.PI / 2 - 0.2, 0, 0]), M(t, cyl(0.2, 0.2, 0.09, 14), T, [0.62, 0.5, 0.455], [Math.PI / 2 - 0.2, 0, 0]), M(b, cyl(0.08, 0.08, 0.1, 10), S('#c8321f'), [0.62, 0.5, 0.46], [Math.PI / 2 - 0.2, 0, 0])
    for (const x of [0.45, 0.79]) M(b, box(0.04, 0.75, 0.04), WOOD, [x, 0.36, 0.33], [0.2, 0, 0])
    M(b, torus(0.3, 0.025, 5, 12, Math.PI), LOG, [-0.3, 0.98, 0.35], [0, 0, 0]), M(b, box(0.6, 0.012, 0.012), C.white, [-0.3, 0.98, 0.35])
    logs(b, -0.35, 0.72, 3, 0.45)
    return top + 0.3
  },
  spearmaker(b, t) {
    const top = hut(b, PLANK, 1.3, 1.25, 0.85, [-0.3, 0, -0.3], { wood: true })
    M(b, box(0.06, 0.5, 0.06), WOOD, [0.42, 0.25, 0.1]), M(b, box(0.06, 0.5, 0.06), WOOD, [0.85, 0.25, 0.1]), M(b, box(0.55, 0.05, 0.05), WOOD, [0.63, 0.48, 0.1])
    for (let i = 0; i < 4; i++) M(b, cyl(0.018, 0.018, 1.2, 4), CUT, [0.46 + i * 0.12, 0.58, 0.22], [-0.25, 0, 0]), M(b, cone(0.045, 0.17, 4), STEEL, [0.46 + i * 0.12, 1.24, 0.05], [-0.25, 0, 0])
    M(b, cyl(0.24, 0.24, 0.09, 14), ROCK[2], [-0.2, 0.34, 0.7], [0, 0, Math.PI / 2]), M(b, box(0.4, 0.1, 0.12), WOOD, [-0.2, 0.2, 0.7])
    M(t, box(0.11, 0.05, 1.62), T, [-0.3, top + 0.1, -0.3])
    return top + 0.3
  },
  smithy(b, t) {
    const top = hut(b, { ...TOWN, wall: ROCK[0], upper: ROCK[0], timber: false }, 1.2, 1.2, 0.95, [-0.35, 0, -0.35], { windows: 1 })
    M(b, box(0.42, 0.36, 0.42), ROCK[2], [0.62, 0.18, -0.35]), M(b, box(0.28, 0.05, 0.28), GLOW, [0.62, 0.38, -0.35]), M(b, cyl(0.13, 0.2, 1.3, 7), ROCK[1], [0.62, 1.05, -0.55])
    M(b, cyl(0.12, 0.15, 0.22, 8), C.dark, [0.45, 0.11, 0.45]), M(b, box(0.34, 0.09, 0.13), C.iron, [0.45, 0.28, 0.45]), M(b, cone(0.06, 0.15, 6), C.iron, [0.68, 0.29, 0.45], [0, 0, -Math.PI / 2])
    M(b, box(0.05, 0.55, 0.09), STEEL, [-0.35, 0.85, 0.28]), M(b, box(0.24, 0.05, 0.05), C.gold, [-0.35, 0.66, 0.29]), barrel(b, -0.6, 0.65, 0.13)
    M(t, box(0.11, 0.05, 1.56), T, [-0.35, top + 0.1, -0.35])
    return top + 0.5
  },
}
const block = (): THREE.Object3D => {
  const b = G()
  stones(b, 1, WALL_H, 1, 0)
  M(b, box(1, 0.05, 1), ROCK[1], [0, WALL_H, 0])
  return bake(b)
}
const stakes = (): THREE.Object3D => {
  const b = G()
  M(b, box(1, 0.1, 0.34), EARTH, [0, 0.05, 0]), M(b, box(0.34, 0.1, 1), EARTH, [0, 0.05, 0])
  for (let i = 0; i < 9; i++) {
    const x = ((i % 3) - 1) * 0.31, z = (Math.floor(i / 3) - 1) * 0.31, h = 1.15 + ((i * 7) % 4) * 0.05
    M(b, cyl(0.13, 0.15, h, 6), i % 2 ? LOG : WOOD, [x, h / 2, z]), M(b, cone(0.13, 0.22, 6), CUT, [x, h + 0.1, z])
  }
  return bake(b)
}
/** Teeth along one side of a wall tile, the one towards +z. */
export function merlon(): THREE.Object3D {
  const b = G()
  M(b, box(1, 0.14, 0.16), ROCK[1], [0, WALL_H + 0.07, 0.42])
  for (const x of [-0.25, 0.25]) M(b, box(0.3, 0.42, 0.18), ROCK[x > 0 ? 0 : 1], [x, WALL_H + 0.21, 0.42])
  return bake(b)
}
export function ladderModel(h = WALL_H + 0.35): THREE.Object3D {
  const b = G()
  for (const x of [-0.16, 0.16]) M(b, box(0.05, h * 1.05, 0.05), CUT, [x, h / 2, 0.72], [-0.24, 0, 0])
  for (let i = 0; i < 7; i++) M(b, box(0.34, 0.04, 0.04), CUT, [0, 0.16 + (i * h) / 7, 0.92 - i * 0.058])
  return bake(b)
}
export function sails(): THREE.Object3D {
  const b = G()
  for (let i = 0; i < 4; i++) {
    const g = G(b, [0, 0, 0], [0, 0, (i * Math.PI) / 2])
    M(g, box(0.05, 1.25, 0.04), WOOD, [0, 0.62, 0]), M(g, box(0.28, 0.95, 0.02), S('#f3ead2'), [0.14, 0.72, 0.01])
    for (let k = 0; k < 4; k++) M(g, box(0.3, 0.025, 0.03), WOOD, [0.14, 0.3 + k * 0.28, 0.02])
  }
  return bake(b)
}
export function buildHouse(k: BuildingId): House {
  if (k === 'wall' || k === 'palisade') {
    const team = G()
    M(team, box(0.01, 0.01, 0.01), T)
    return { body: k === 'wall' ? block() : stakes(), team: bake(team), tall: k === 'wall' ? WALL_H + 0.4 : 1.3 }
  }
  const body = G(), team = G(), tall = MAKE[k](body, team)
  return { body: bake(body), team: bake(team), tall }
}

// ---------- goods, in the stockpile and on people's backs ----------
const sack = (o: P, x: number, y: number, z: number, m: THREE.Material, s = 1) => (M(o, sph(0.16 * s, 7, 6), m, [x, y, z], [0, 0, 0], [1, 1.15, 0.9]), M(o, cone(0.06 * s, 0.1 * s, 6), m, [x, y + 0.2 * s, z]))
/** A heap for one square of the stockpile. */
export const HEAPS: Partial<Record<Good, () => THREE.Object3D>> = {
  wood: () => { const o = G(); logs(o, 0, 0, 6, 0.8); return bake(o) },
  stone: () => { const o = G(); for (const [x, y, z] of [[-0.2, 0.12, -0.2], [0.2, 0.12, -0.18], [-0.2, 0.12, 0.2], [0.2, 0.12, 0.2], [0, 0.36, 0]]) M(o, box(0.36, 0.23, 0.36), ROCK[Math.round(x * 5 + 2) % 3], [x, y, z]); return bake(o) },
  iron: () => { const o = G(); for (let i = 0; i < 6; i++) M(o, box(0.5, 0.1, 0.16), S(i % 2 ? '#6a6f78' : '#59616c'), [0, 0.06 + Math.floor(i / 3) * 0.11, (i % 3) * 0.2 - 0.2]); return bake(o) },
  wheat: () => { const o = G(); for (const [x, z] of [[-0.2, -0.15], [0.2, -0.15], [0, 0.2]]) M(o, cyl(0.17, 0.12, 0.42, 8), HAY, [x, 0.21, z]), M(o, cyl(0.13, 0.13, 0.06, 8), WOOD, [x, 0.2, z]); return bake(o) },
  flour: () => { const o = G(); for (const [x, y, z] of [[-0.2, 0.17, -0.1], [0.2, 0.17, -0.1], [0, 0.17, 0.22], [0, 0.42, 0]]) sack(o, x, y, z, S('#f3ecdc')); return bake(o) },
  hops: () => { const o = G(); for (const [x, y, z] of [[-0.2, 0.17, -0.1], [0.2, 0.17, -0.1], [0, 0.17, 0.22], [0, 0.42, 0]]) sack(o, x, y, z, S('#8fae4a')); return bake(o) },
  beer: () => { const o = G(); for (const [x, z] of [[-0.22, -0.2], [0.2, -0.2], [0, 0.18]]) barrel(o, x, z, 0.17); return bake(o) },
}
const pack = (f: (o: P) => void) => () => { const o = G(); f(o); return bake(o) }
/** By good: what somebody carries on the back. */
export const LOADS: Record<Good, () => THREE.Object3D> = {
  wood: pack((o) => { for (const [x, y] of [[-0.08, 0.6], [0.08, 0.6], [0, 0.73]]) M(o, cyl(0.075, 0.075, 0.55, 7), LOG, [x, y, -0.26], [0, 0, Math.PI / 2]) }),
  stone: pack((o) => M(o, box(0.32, 0.28, 0.2), ROCK[1], [0, 0.66, -0.28])),
  iron: pack((o) => M(o, box(0.34, 0.16, 0.16), S('#6a6f78'), [0, 0.64, -0.26])),
  wheat: pack((o) => M(o, cyl(0.16, 0.11, 0.42, 8), HAY, [0, 0.72, -0.27])),
  flour: pack((o) => sack(o, 0, 0.66, -0.28, S('#f3ecdc'), 1.1)),
  hops: pack((o) => sack(o, 0, 0.66, -0.28, S('#8fae4a'), 1.1)),
  beer: pack((o) => { const g = G(o, [0, 0.5, -0.3]); barrel(g, 0, 0, 0.14) }),
  apples: pack((o) => (M(o, cyl(0.16, 0.12, 0.2, 8), HAY, [0, 0.62, -0.27]), M(o, sph(0.13, 7, 5), S('#d8301f'), [0, 0.73, -0.27], [0, 0, 0], [1, 0.6, 1]))),
  cheese: pack((o) => M(o, cyl(0.17, 0.17, 0.14, 12), S('#f0b429'), [0, 0.66, -0.28], [Math.PI / 2, 0, 0])),
  bread: pack((o) => { M(o, cyl(0.16, 0.12, 0.2, 8), HAY, [0, 0.62, -0.27]); for (const x of [-0.07, 0.07]) M(o, sph(0.08, 6, 5), S('#c98a45'), [x, 0.74, -0.27], [0, 0, 0], [1, 0.8, 1.5]) }),
  bows: pack((o) => M(o, torus(0.26, 0.025, 5, 12, Math.PI), LOG, [0, 0.62, -0.24])),
  spears: pack((o) => { for (const x of [-0.05, 0.05]) M(o, cyl(0.02, 0.02, 1.2, 5), CUT, [x, 0.75, -0.24], [0, 0, 0.5]) }),
  swords: pack((o) => (M(o, box(0.05, 0.7, 0.03), STEEL, [0, 0.72, -0.24], [0, 0, 0.6]), M(o, box(0.22, 0.05, 0.05), C.gold, [0.17, 0.48, -0.24], [0, 0, 0.6]))),
}

// ---------- people and machines ----------
const wheels = (list: [number, number, number][], r: number): Limb[] => list.map(([x, y, z]) => {
  const o = G()
  M(o, torus(r - 0.04, 0.045, 6, 14), WOOD, [0, 0, 0], [0, Math.PI / 2, 0])
  for (let i = 0; i < 3; i++) M(o, box(0.04, r * 1.8, 0.05), WOOD, [0, 0, 0], [(i * Math.PI) / 3, 0, 0])
  return { o: bake(o), at: [x, y, z], beat: 9 }
})
function ram(): Figure {
  const body = G(), team = G()
  for (const x of [-0.42, 0.42]) for (const z of [-0.6, 0.6]) M(body, box(0.09, 0.95, 0.09), WOOD, [x, 0.62, z], [0, 0, -x * 0.35])
  for (const x of [-1, 1]) M(body, box(0.72, 0.07, 1.75), LOG, [x * 0.3, 1.12, 0], [0, 0, -x * 0.7]), M(team, box(0.2, 0.08, 1.77), T, [x * 0.36, 1.08, 0], [0, 0, -x * 0.7])
  M(body, box(0.95, 0.08, 1.4), WOOD, [0, 0.3, 0])
  const trunk = G()
  M(trunk, cyl(0.15, 0.17, 1.7, 9), LOG, [0, 0, 0.1], [Math.PI / 2, 0, 0]), M(trunk, sph(0.21, 9, 7), C.iron, [0, 0, 1.02], [0, 0, 0], [0.9, 0.9, 1.2])
  for (const x of [-1, 1]) M(trunk, torus(0.1, 0.035, 5, 9, 4), C.iron, [x * 0.2, 0.09, 1.0], [0, x * 0.9, 0])
  return { body: bake(body), team: bake(team), tall: 1.7, wide: 0.65, limbs: [...wheels([[-0.5, 0.25, 0.5], [0.5, 0.25, 0.5], [-0.5, 0.25, -0.5], [0.5, 0.25, -0.5]], 0.25), { o: bake(trunk), at: [0, 0.66, 0.1], beat: 0 }] }
}
function trebuchet(): Figure {
  const body = G(), team = G()
  for (const x of [-0.36, 0.36]) {
    M(body, box(0.1, 0.1, 1.8), LOG, [x, 0.3, 0])
    for (const q of [-1, 1]) M(body, box(0.09, 1.55, 0.09), WOOD, [x, 0.98, q * 0.34], [-q * 0.43, 0, 0])
    M(team, box(0.04, 0.34, 0.26), T, [x * 1.2, 0.72, 0])
  }
  for (const z of [-0.8, 0.8]) M(body, box(0.85, 0.09, 0.1), LOG, [0, 0.3, z])
  M(body, cyl(0.05, 0.05, 0.95, 6), C.iron, [0, 1.62, 0], [0, 0, Math.PI / 2])
  const arm = G()
  // Long end and sling at the back, the weight in front.
  M(arm, box(0.09, 0.09, 2.2), CUT, [0, -0.32, -0.62], [-0.46, 0, 0]), M(arm, box(0.42, 0.4, 0.36), ROCK[2], [0, -0.02, 0.62]), M(arm, new THREE.IcosahedronGeometry(0.15, 0), ROCK[0], [0, -0.92, -1.55])
  return { body: bake(body), team: bake(team), tall: 2.2, wide: 0.75, limbs: [...wheels([[-0.5, 0.25, 0.65], [0.5, 0.25, 0.65], [-0.5, 0.25, -0.65], [0.5, 0.25, -0.65]], 0.25), { o: bake(arm), at: [0, 1.62, 0], beat: 0, arm: true, over: true }] }
}
function carrier(): Figure {
  const f = person({ hat: 'hood', coat: '#b59a6a', legs: '#5a4a3a' }), up = G()
  for (const x of [-0.14, 0.14]) M(up, box(0.045, 0.045, 1.9), CUT, [x, 1.26, 0])
  for (let i = 0; i < 6; i++) M(up, box(0.3, 0.035, 0.035), CUT, [0, 1.26, -0.8 + i * 0.32])
  return { ...f, body: bake((up.add(...f.body.children), up)), tall: 1.55 }
}
function lord(): Figure {
  const d: Dress = { hat: 'bald', tool: 'sword', coat: '#6e2430', legs: '#3a3a40', beard: '#8a8a90', hair: '#8a8a90', belly: 1.25 }, f = person(d, 1.25), up = G(), back = G()
  M(up, cyl(0.21, 0.19, 0.13, 10, true), S('#f0b429', true), [0, 1.36, 0])
  for (let i = 0; i < 6; i++) M(up, cone(0.05, 0.14, 4), C.gold, [Math.sin((i / 6) * TAU) * 0.2, 1.47, Math.cos((i / 6) * TAU) * 0.2])
  M(back, box(0.52, 0.78, 0.05), T, [0, 0.62, -0.28], [0.12, 0, 0])
  return { ...f, body: bake((up.add(...f.body.children), up)), team: bake((back.add(...f.team.children), back)), tall: 1.75 }
}
/** Peasants, by a number of their own so that not everybody looks the same. */
export const FOLK = [
  () => person({ hat: 'straw', tool: 'pick', coat: '#e9dcc0', legs: '#7a5a3a' }),
  () => person({ hat: 'straw', skirt: true, hair: '#d9a43a', coat: '#f4ead6' }),
  () => person({ hat: 'bald', tool: 'pick', coat: '#c9b48a', legs: '#5d6a4a', hair: '#7a4a24', beard: '#7a4a24', belly: 1.12 }),
]
export const TROOPS: Record<UnitId, () => Figure> = {
  folk: FOLK[0], lord, ram, trebuchet, ladder: carrier,
  spear: () => person({ hat: 'helmet', tool: 'lance', coat: '#c2ab7c', legs: '#6a4a30' }),
  bow: () => person({ hat: 'hood', tool: 'bow', coat: '#cdbb94', legs: '#5a6a3a' }),
  sword: () => person({ hat: 'knight', tool: 'sword', coat: '#9aa4ae', legs: '#8b949d' }, 1.1),
  dackl: FIGURES.dackl, wurm: FIGURES.lindwurm,
}
