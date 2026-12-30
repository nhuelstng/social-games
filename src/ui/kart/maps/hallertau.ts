// Hop country in August: trellises seven metres high, drying kilns, hop barrows on the road.
import * as THREE from 'three'
import { blots, strands } from '../grounds'
import { box, cone, cyl, G, L, M, S, slab, shape, smooth, sph, type Spot3, tube } from '../kit'
import { C, petals } from '../models'
import { beerTable, chestnut, church, flagLine, folk, hayBale, house, maypole, signBoard } from '../props'
import { FENCE, type MapLook } from '../world'

const LR = [-1, 1], vine = [L('#5f9a34'), L('#4c842b'), L('#76ad42')], hop = S('#c5d86a'), pole = S('#8a6238')

/** Leaves winding up a wire, with cones hanging out of them. */
function bine(g: THREE.Object3D, x: number, z: number, high: number, n: number) {
  for (let i = 0; i < 6; i++) {
    const u = i / 5, a = n + i * 2.1
    M(g, new THREE.IcosahedronGeometry(0.27 + u * 0.07, 0), vine[(i + n) % 3], [x + Math.cos(a) * 0.06, 0.35 + u * (high - 0.6), z + Math.sin(a) * 0.4], [a, a * 2, 0], [0.75, 1.5, 1.3])
    if (i % 2) M(g, cone(0.13, 0.34, 4), hop, [x + Math.cos(a + 1.5) * 0.24, 0.5 + u * (high - 1), z + Math.sin(a + 1.5) * 0.5], [Math.PI, 0, 0])
  }
}
/** Four metres of trellis between two lanes: low enough to see over it from behind. */
function trellis() {
  const g = G()
  M(g, cyl(0.12, 0.15, 5.2, 6), pole, [0, 2.6, 1.9])
  M(g, box(0.05, 0.05, 4), C.iron, [0, 5, 0])
  for (const y of [0.45, 1.1]) M(g, box(0.1, 0.16, 4), C.pale, [0, y, 0])
  ;[-1.5, -0.3, 0.9].forEach((z, i) => bine(g, 0, z, 1.9 + (i % 2) * 0.35, i))
  return g
}
/** Two rows of a garden beside the road, seven metres high as they should be. */
function garden() {
  const g = G()
  for (const x of [-1.6, 1.6]) {
    for (const z of [-4, 4]) M(g, cyl(0.12, 0.17, 7.4, 6), pole, [x, 3.6, z])
    M(g, box(0.05, 0.05, 9), C.iron, [x, 7, 0])
    // Nobody drives in here: a green column and a few leaves will do.
    for (let i = 0; i < 4; i++) {
      const z = -3 + i * 2, a = i * 2.1 + x
      M(g, cone(0.62, 6.8, 5), vine[(i + 1) % 3], [x, 3.5, z], [Math.PI, a, 0])
      for (const y of [2.2, 4.2, 6]) M(g, new THREE.OctahedronGeometry(0.62), vine[(i + Math.round(y)) % 3], [x + Math.cos(a * y) * 0.2, y, z + Math.sin(a * y) * 0.3], [a, y, 0])
    }
  }
  for (const z of [-4, 4]) M(g, box(3.4, 0.05, 0.05), C.iron, [0, 7.2, z])
  return g
}
/** Kiln where the hops are dried, with its hooded tower. */
function kiln() {
  const g = house(10, 6.4, 13, S('#f0e2c2'))
  M(g, box(4, 13, 4), S('#c9764a'), [6.6, 6.5, -2])
  M(g, cone(3.4, 3.6, 4), C.roof, [6.6, 14.6, -2], [0, Math.PI / 4, 0])
  M(g, box(1.7, 1.8, 1.7), C.wood, [6.6, 16.6, -2])
  M(g, cone(1.6, 1.4, 4), C.dark, [6.6, 18.1, -2], [0, Math.PI / 4, 0])
  return g
}
/** A sack of hops as tall as a man, pushed along by one. */
function picker() {
  const g = G(), green = S('#7f9a3a')
  const man = folk(0)
  man.position.z = -0.9
  g.add(man)
  M(g, sph(0.9, 11, 9), S('#d8c79a'), [0, 1.35, 0.7], [0, 0, 0], [0.95, 1.2, 0.95])
  for (let i = 0; i < 12; i++) M(g, cone(0.15, 0.34, 5), i % 2 ? hop : green, [Math.cos(i * 2.4) * 0.45, 2.3 + (i % 3) * 0.12, 0.7 + Math.sin(i * 2.4) * 0.45], [i, i, 0])
  for (const x of LR) M(g, cyl(0.05, 0.05, 2, 5), C.wood, [x * 0.45, 0.8, 0], [1.35, 0, 0])
  M(g, cyl(0.35, 0.35, 0.14, 12), C.iron, [0, 0.35, 1.3], [0, 0, Math.PI / 2])
  return g
}
/** Tractor with a trailer full of cut bines. */
function harvest() {
  const g = G(), red = S('#b3402a')
  M(g, box(1.3, 1, 2.6), red, [0, 1.3, 4])
  M(g, box(1.6, 0.14, 1.7), red, [0, 3, 2.4])
  for (const x of LR) {
    M(g, cyl(0.06, 0.06, 1.7, 5), C.iron, [x * 0.7, 2.2, 3.1])
    M(g, cyl(0.95, 0.95, 0.5, 16), C.black, [x * 1, 0.95, 2.4], [0, 0, Math.PI / 2])
    M(g, cyl(0.5, 0.5, 0.52, 12), C.gold, [x * 1, 0.95, 2.4], [0, 0, Math.PI / 2])
    M(g, cyl(0.5, 0.5, 0.36, 14), C.black, [x * 0.85, 0.5, 4.8], [0, 0, Math.PI / 2])
    for (const z of [-3.6, -0.9]) M(g, cyl(0.5, 0.5, 0.3, 12), C.black, [x * 1.1, 0.5, z], [0, 0, Math.PI / 2])
    M(g, box(0.1, 0.8, 5), C.wood, [x * 1.15, 1.3, -2.2])
  }
  M(g, box(2.3, 0.2, 5), C.wood, [0, 0.95, -2.2])
  for (let i = 0; i < 16; i++) M(g, new THREE.IcosahedronGeometry(0.75, 0), vine[i % 3], [((i % 3) - 1) * 0.65, 1.6 + (i % 4) * 0.35, -4.3 + i * 0.28], [i, i * 2, 0])
  M(g, tube([[0.4, 1.8, 4.6], [0.4, 2.7, 4.6], [0.5, 2.9, 4.4]], 0.07, 8), C.iron)
  return g
}
/** A glass of wheat beer higher than the church. */
function weissbier() {
  const g = G()
  M(g, new THREE.LatheGeometry([[0, 0], [2.2, 0], [2, 1], [1.7, 3], [2, 7], [2.7, 10], [2.7, 11.4]].map(([a, b]) => new THREE.Vector2(a, b)), 20), S('#eaa62a', true))
  for (const [x, y, z, r] of [[0, 12, 0, 2.6], [1.3, 12.6, 0.8, 1.6], [-1.3, 12.5, 0.5, 1.7], [0.2, 13.2, -0.9, 1.6]]) M(g, sph(r, 12, 8), C.white, [x, y, z], [0, 0, 0], [1, 0.7, 1])
  M(g, slab(shape([[-1.5, 0], [1.5, 0], [1.5, 2.4], [0, 3.2], [-1.5, 2.4]]), 0.2), C.blue, [0, 4, 1.95])
  M(g, sph(0.6, 9, 7), hop, [0, 5.4, 2.2], [0, 0, 0], [0.9, 1.3, 0.5])
  return g
}

export const hallertau: MapLook = {
  sky: [[0, '#2477c4'], [0.45, '#7cbde8'], [0.7, '#f6ecd0']],
  fog: ['#e6ecd6', 200, 820],
  light: { sky: '#fff6e0', ground: '#7f9a58', ambient: 1.85, sun: '#ffe9b8', power: 2.9, from: [38, 46, 24] },
  land: { stripes: ['#8fb84e', '#a6c65c'], dry: '#d8c878', rock: '#a08a62' },
  hills: (x, z) => Math.sin(x * 0.024 + 1) * Math.cos(z * 0.021) * 6 + smooth(170, 290, Math.hypot(x, z)) * 16,
  lakes: [{ x: 20, z: 32, rx: 22, rz: 14, up: 0.6, color: '#5fa7a0' }],
  peaks: { top: '#8fae86', rock: '#7d9f78', foot: '#8fb07c', snowline: 0.99 },
  road: { base: '#cdb27e', rut: '140,105,62', planks: ['#b98246', '#a06a36'], pebbles: ['#b99b66', '#e2cf9f', '#a88a58'], verge: '#a9bd62', kerb: ['#fbf7ea', '#4c842b'], rail: '#9a6a3a' },
  banner: { front: 'Hopfazupfa', back: 'Host mi', bg: '#4c842b' },
  soft: { paint: blots('#7a5a34', ['#8d6c42', '#5f4526', '#6d5030'], 80, 0.09), dust: '#6d5030' },
  wild: strands('#97b04e', ['#b9c86a', '#7c9a3e', '#d8cf7e'], 260, 0.1, 4),
  pit: { wall: '#7d6a42', water: '#5fa7a0', says: 'In den Weiher!', splash: ['#5fa7a0', '#d6efe9'] },
  rows: { build: trellis, every: 4 },
  dust: '#cdb27e',
  crosser: { build: picker, voice: 'sepp', says: 'Mind the hops! That was 200 litres' },

  decor(site) {
    const { rnd, many, track } = site
    site.place(church(), 0.64, 32, 2.2)
    site.place(weissbier(), 0.985, -30)
    site.place(maypole(), 0.03, -19)
    const farms = [{ o: kiln(), w: 17, d: 14 }, { o: house(10, 6, 9, C.white), w: 11, d: 10 }, { o: house(11, 7, 9, C.cream), w: 12, d: 10 }]
    site.street(farms, 0.0, 0.1, { gap: 9, back: 5 })
    site.street(farms, 0.655, 0.78, { gap: 12, back: 5 })
    site.street(farms, 0.95, 0.997, { gap: 8, back: 5 })
    for (const [f, a, b] of [[0.018, C.blue, C.white], [0.05, C.leaf, C.white]] as const) site.place(flagLine(FENCE * 2 + 4, a, b), f, 0)

    site.sign(0.248, -13.5, 'Hopfagartn', 'Oane Gassn, koa Reue', '#4c842b')
    site.sign(0.853, 13.5, 'Hopfagartn II', 'Links, Mittn oder rechts?', '#4c842b')
    site.sign(0.46, 13.5, 'Weiher', 'Koa Zaun, koa Bademeister', '#17417f')
    site.sign(0.355, -13.5, 'Durchs Feld', 'Mit Schwung schneller', '#8a5a2e')
    site.sign(0.553, -13.5, 'Brezn voraus', 'Obacht, Flugverkehr', '#a3202b')
    site.sign(0.78, 13.5, 'Hopfazupfa', 'Zahlt wird in Bier', '#a3202b')
    site.sign(0.13, 13.5, 'Reinheitsgebot', '1516. Mehr brauchst ned', '#17417f')

    // The gardens go on beyond the fences, in rows along the road.
    const rows: Spot3[] = []
    for (const [a, b] of [[0.255, 0.35], [0.862, 0.945], [0.14, 0.2], [0.55, 0.62]])
      for (let f = a; f < b; f += 9.4 / track.len)
        for (const s of LR)
          for (const d of [4.5, 10.5]) {
            const [q] = site.row([[f, s * (FENCE + d)]])
            if (q && site.free(q[0], q[2], 1)) rows.push(q)
          }
    const some = rows.filter((_, i) => i % 5 < (site.detail ? 5 : 3))
    site.scatter(garden(), some, { shadow: false })
    for (const [x, , z] of rows) site.reserve(x, z, 4.4)

    site.scatter(harvest(), site.row([[0.36, 15, 1, 0], [0.56, 16, 1, Math.PI], [0.83, -16, 1, 0.3]]))
    site.scatter(chestnut(), site.row([[0.015, 20], [0.035, 24], [0.965, 19]]))
    site.scatter(beerTable(), site.row(Array.from({ length: 8 }, (_, i) => [0.97 + (i % 4) * 0.008, 15 + Math.floor(i / 4) * 4, 1, 0])))
    site.crowd([0, 1, 2, 3, 4, 5].map(folk), [[0.965, 1.04, 9], [0.59, 0.63, 4], [0.34, 0.37, 2], [0.7, 0.75, 2]])
    const tree = G()
    M(tree, cyl(0.3, 0.45, 2.6, 6), C.dark, [0, 1.2, 0])
    M(tree, new THREE.IcosahedronGeometry(2.3, 1), L('#6b9a3c'), [0, 4.2, 0])
    M(tree, new THREE.IcosahedronGeometry(1.6, 1), L('#7dab48'), [1.3, 3.6, 0.6])
    site.scatter(tree, site.beside(many(150), FENCE + 5, 95, (x, z) => Math.sin(x * 0.03) + Math.cos(z * 0.035 + 1) > 0.5).map((p): Spot3 => [...p, 0.8 + rnd() * 0.9, rnd() * 6]))
    site.scatter(hayBale(), site.beside(many(34), FENCE + 4, 60).map((p): Spot3 => [...p, 1, rnd() * 6]))
    const poppy = G()
    M(poppy, cyl(0.03, 0.03, 0.6, 4), C.leaf, [0, 0.3, 0])
    M(poppy, sph(0.17, 6, 4), petals[0], [0, 0.65, 0], [0, 0, 0], [1, 0.6, 1])
    site.scatter(poppy, site.beside(many(200), FENCE + 1.5, FENCE + 14).map((p): Spot3 => [...p, 1 + rnd() * 0.6, 0]), { shadow: false })
    site.stand(signBoard('Mainburg', 'Weltstadt des Hopfens'), 60, -20, 1)
  },
}
