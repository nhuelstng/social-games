// Deep inside the mountain: slides, carts, belts, a lake that has never seen the sun, crystals.
import * as THREE from 'three'
import { blots } from '../grounds'
import { box, canvasTex, cone, cyl, G, GLOW, L, M, S, shape, slab, smooth, sph, type Spot3, TAU, torus, tube } from '../kit'
import { C } from '../models'
import { signBoard } from '../props'
import { boards } from '../room'
import { halos, lights } from '../sky'
import { FENCE, type MapLook } from '../world'

const LR = [-1, 1], salt = S('#f3e9ea'), beam = S('#7a5230'), iron = S('#4a4e57'), white = S('#f4f1ea'), felt = S('#22252e')

function crystal(color: string, n = 7) {
  const g = G(), a = L(color), b = GLOW(new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.35).getStyle())
  for (let i = 0; i < n; i++) {
    const t = i * 2.4, r = 0.15 + (i / n) * 1.1, h = 2.6 - (i / n) * 1.6, tilt = (i / n) * 0.75
    const c = G(g, [Math.cos(t) * r, 0, Math.sin(t) * r], [Math.sin(t) * tilt, 0, -Math.cos(t) * tilt])
    M(c, cyl(0.26, 0.34, h, 6), i % 3 ? a : b, [0, h / 2, 0])
    M(c, cone(0.26, 0.55, 6), i % 3 ? a : b, [0, h + 0.27, 0])
  }
  return g
}
/** A pillar the miners left standing. */
function pillar() {
  const g = G(), stone = [L('#8f7f92'), L('#a393a4'), L('#c9b7c2')]
  for (let i = 0; i < 9; i++) M(g, new THREE.CylinderGeometry(4.4 + Math.abs(i - 4) * 0.75, 4.6 + Math.abs(i - 4.6) * 0.75, 7.6, 9), stone[i % 3], [0, 3 + i * 7, 0], [0, i * 0.7, 0])
  return g
}
function miner(lamp = true) {
  const g = G()
  for (const x of LR) M(g, cyl(0.17, 0.15, 0.85, 7), white, [x * 0.2, 0.42, 0]), M(g, cyl(0.09, 0.1, 0.65, 5), felt, [x * 0.5, 1.45, 0.1], [-0.3, 0, x * 0.35])
  M(g, sph(0.42, 10, 8), felt, [0, 1.3, 0], [0, 0, 0], [0.95, 1.15, 0.8])
  for (let i = 0; i < 4; i++) for (const x of LR) M(g, sph(0.05, 5, 4), C.gold, [x * 0.14, 1.05 + i * 0.16, 0.33])
  M(g, sph(0.29, 9, 7), C.skin, [0, 2, 0.03])
  M(g, cone(0.24, 0.5, 8), S('#e9e4da'), [0, 1.72, 0.2], [Math.PI, 0, 0])
  M(g, cyl(0.3, 0.32, 0.3, 10), felt, [0, 2.28, 0])
  M(g, cyl(0.31, 0.31, 0.07, 10), C.gold, [0, 2.2, 0])
  if (lamp) M(g, sph(0.12, 8, 6), GLOW('#fff0b0'), [0, 2.3, 0.33]), M(g, box(0.24, 0.34, 0.24), GLOW('#ffc65c'), [0.66, 1.1, 0.25])
  return g
}
/** Mine cart full of salt, its middle at the origin. */
function cart() {
  const g = G()
  M(g, slab(shape([[-1, 0.5], [1, 0.5], [1.25, 1.9], [-1.25, 1.9]]), 3), iron, [0, 0, -1.5])
  for (const z of [-1.5, 1.5]) M(g, box(2.6, 0.16, 0.14), S('#c23b2a'), [0, 1.9, z])
  for (const x of LR) M(g, box(0.14, 0.16, 3.1), S('#c23b2a'), [x * 1.25, 1.9, 0])
  for (const x of LR) for (const z of [-0.95, 0.95]) M(g, cyl(0.42, 0.42, 0.18, 12), C.black, [x * 0.95, 0.42, z], [0, 0, Math.PI / 2])
  for (let i = 0; i < 9; i++) M(g, new THREE.DodecahedronGeometry(0.42 + (i % 3) * 0.1), i % 2 ? salt : S('#e6cdd6'), [((i % 3) - 1) * 0.62, 2 + (i % 2) * 0.18, (Math.floor(i / 3) - 1) * 0.85], [i, i * 2, 0])
  M(g, sph(0.3, 8, 6), GLOW('#fff0b0'), [0, 1.35, 1.6])
  return g
}
function block() {
  const g = G()
  for (const x of LR) M(g, tube([[0, 0, 0], [x * 0.7, -9.2, 0]], 0.07, 4), iron)
  M(g, box(2.9, 2.7, 2.7), S('#eed7dd'), [0, -11.3, 0], [0, 0.4, 0])
  for (const r of [0, Math.PI / 2]) M(g, box(3, 0.3, 2.8), iron, [0, -11.3, 0], [0, 0.4, r])
  return g
}
/** Winding tower with its wheel. */
function hoist() {
  const g = G()
  for (const x of LR) for (const z of LR) M(g, box(0.8, 26, 0.8), beam, [x * 4, 12.6, z * 4], [z * 0.09, 0, -x * 0.09])
  for (const y of [6, 13, 20]) for (const z of LR) M(g, box(9 - y * 0.14, 0.5, 0.5), beam, [0, y, z * (4.3 - y * 0.09)])
  M(g, torus(3.2, 0.32, 8, 26), iron, [0, 26.5, 0], [0, Math.PI / 2, 0])
  for (let i = 0; i < 4; i++) M(g, box(0.2, 6.2, 0.2), iron, [0, 26.5, 0], [(i / 4) * Math.PI, 0, 0])
  M(g, box(2.8, 4, 2.8), S('#c23b2a'), [0, 4, 0])
  M(g, cyl(0.07, 0.07, 19, 4), C.black, [0, 15, 0])
  return g
}
/** Two posts and a beam, like everywhere down here. */
function frame() {
  const g = G(), W = FENCE + 1.1
  for (const s of LR) M(g, cyl(0.42, 0.5, 9.2, 8), beam, [s * W, 4.5, 0]), M(g, box(0.4, 3.4, 0.4), beam, [s * (W - 1.1), 8, 0], [0, 0, s * 0.8])
  M(g, box(W * 2 + 1.6, 0.8, 0.8), beam, [0, 9.4, 0])
  M(g, box(0.5, 0.8, 0.5), GLOW('#ffc65c'), [W - 1.4, 7, -0.5])
  return g
}
const strata = (a: string, b: string, c: string) => new THREE.MeshLambertMaterial({ map: canvasTex(256, 256, (x, w, h) => {
  x.fillStyle = a
  x.fillRect(0, 0, w, h)
  for (let i = 0; i < 26; i++) {
    x.strokeStyle = i % 3 ? b : c
    x.lineWidth = 3 + (i % 4) * 3
    x.beginPath()
    x.moveTo(0, (i / 26) * h)
    x.bezierCurveTo(w * 0.3, (i / 26) * h + 22, w * 0.7, (i / 26) * h - 22, w, (i / 26) * h)
    x.stroke()
  }
}, [1, 1]) })

export const salz: MapLook = {
  sky: [[0, '#141021'], [0.42, '#2b2036'], [0.7, '#57384a']],
  fog: ['#3d2a3c', 80, 520],
  light: { sky: '#f3d9e2', ground: '#7a5a5c', ambient: 1.7, sun: '#ffd6a0', power: 1.7, from: [24, 58, 20] },
  land: { stripes: ['#8a7486', '#7d6879'], dry: '#a88f98', rock: '#6d5c72' },
  hills: (x, z) => smooth(190, 300, Math.hypot(x, z)) * 60 + Math.sin(x * 0.05) * Math.cos(z * 0.06) * 3.4,
  shore: 24,
  bridge: { deck: '#8a5f38', pillar: '#6f4a2a', every: 20 },
  road: { base: '#a48f8c', rut: '92,74,78', edge: '#f0dfe2', pebbles: ['#8f7a78', '#cdb9b6', '#efe2e2'], verge: '#8d767c', kerb: ['#f4e9ea', '#c23b2a'], rail: '#a8713a', post: '#7a5230' },
  banner: { front: 'Glück auf!', back: 'Mahlzeit, Schicht is aus', bg: '#22252e', frame: '#7a5230' },
  soft: { paint: blots('#e9dcdc', ['#ffffff', '#d3bfc4', '#f7eeee', '#c2abb2'], 240, 0.03, 6), dust: '#ffffff' },
  wild: blots('#98818f', ['#ad95a0', '#857083', '#c7afb6', '#e6d6da'], 160, 0.05, 8),
  pit: { wall: '#7a6478', water: '#3fb7b0', says: 'Glück ab!', splash: ['#ffffff', '#9fe8e0'] },
  hole: { inside: '#120d18', rim: '#c23b2a' },
  roller: { build: cart, says: 'Der Hunt beißt' },
  pendulum: { build: block, says: 'Eine Tonne Tafelsalz' },
  dust: '#d9c9cb',
  crosser: { build: () => miner(), voice: 'frater', says: 'Glück auf, bist blind?' },

  decor(site) {
    const { rnd, many, track } = site
    site.sign(0.034, 13.5, 'Salzbergwerk', 'Seit 1517, und no lang ned leer', '#22252e')
    site.sign(0.12, -13.5, 'Holzbrücke', 'Zwoa Bretter san heit weg', '#a3202b')
    site.sign(0.2, -13.5, 'Grubenbahn links', 'Rutschn gradaus', '#22252e')
    site.sign(0.41, 13.5, 'Spiegelsee', 'Koa Trinkwasser', '#17417f')
    site.sign(0.54, 13.5, 'Achtung, Hunte', 'De mit de Radl', '#a3202b')
    site.sign(0.648, 13.5, 'Kristallstollen', 'Ablecka verboten', '#8b3f68')
    site.sign(0.836, 13.5, 'Zwoa Stollen', 'A Abgrund', '#22252e')

    for (const f of [0.012, 0.07, 0.232, 0.348, 0.548, 0.64, 0.98]) site.place(frame(), f, 0)
    for (const f of [0.99, 0.022, 0.41, 0.476, 0.5]) site.place(lights(FENCE * 2 + 1.5, ['#ffd97a', '#ffb35c', '#fff0c0']), f, 0)
    site.tube(0.236, 0.305, { lat: -22, wall: new THREE.MeshLambertMaterial({ map: canvasTex(256, 256, boards(['#7a5230', '#6b4526', '#8a5f38'], 9), [1, 1]) }), shell: L('#8f7f92'), high: 8.4, lamps: '#ffd28a' })
    site.tube(0.692, 0.722, { lat: 24, wall: strata('#d98aa8', '#f3c3d2', '#b0587f'), shell: L('#a393a4'), high: 8.8, lamps: '#ffd0ea' })
    site.tube(0.754, 0.77, { lat: 24, wall: strata('#7fb6d9', '#c3e2f3', '#4d86b0'), shell: L('#a393a4'), high: 8.8, lamps: '#d0f0ff' })
    site.place(hoist(), 0.965, -26)
    site.place(hoist(), 0.51, 28, 0.5)
    const list = signBoard('Maria hilf', 'und der Aloisius', '#8b3f68', 5)
    site.place(list, 0.415, -13)

    const colors = ['#f09ac0', '#9fd6f0', '#ffd08a', '#ffffff']
    const near = colors.slice(0, 3).map((c) => ({ c, spots: site.beside(many(44), FENCE + 3.4, 28).map((p): Spot3 => [...p, 0.6 + rnd() * 1.1, rnd() * 6]) }))
    for (const { c, spots } of near) {
      site.scatter(crystal(c), spots, { shadow: false })
      halos(site, spots.filter((_, i) => i % 3 === 0).map(([x, y, z, s = 1]) => [x, y + 0.35, z, 3 * s]))
    }
    colors.slice(0, 3).forEach((c) => site.scatter(crystal(c, 9), site.beside(many(12), FENCE + 17, 85).map((p): Spot3 => [...p, 2.6 + rnd() * 3, rnd() * 6]), { shadow: false }))
    site.scatter(pillar(), site.beside(many(34), FENCE + 17, 90, (x, z) => Math.hypot(x, z) < 300).map((p): Spot3 => [p[0], p[1] - 3, p[2], 0.9 + rnd() * 0.5, rnd() * 6]), { shadow: false })
    // The gap between the two galleries glitters all the way down.
    const deep: Spot3[] = Array.from({ length: 18 }, (_, i): Spot3 => {
      const f = 0.872 + (i / 18) * 0.062, b = track.branchAt(f * track.len)!, p = site.at(f, (b.island![0] + b.island![1]) / 2)
      return [p.x, p.y - 15.4, p.z, 1.6 + rnd() * 1.4, rnd() * 6]
    })
    site.scatter(crystal('#7fe0e8', 8), deep, { shadow: false })
    site.crowd([miner(), miner(false)], [[0.96, 1.06, 16], [0.2, 0.235, 5], [0.34, 0.41, 7], [0.48, 0.55, 6], [0.64, 0.69, 5], [0.8, 0.84, 5]])
    const rock = G()
    M(rock, new THREE.DodecahedronGeometry(1.3), L('#a393a4'), [0, 0.5, 0], [1, 0.3, 0], [1.2, 0.8, 1])
    M(rock, new THREE.DodecahedronGeometry(0.7), salt, [1.1, 0.3, 0.5], [0.3, TAU / 5, 0])
    site.scatter(rock, site.beside(many(90), FENCE + 2, 50).map((p): Spot3 => [...p, 0.6 + rnd() * 1.4, rnd() * 6]))
  },
}
