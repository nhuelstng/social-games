// Nuremberg in Advent: the little town of cloth and wood under the castle.
import * as THREE from 'three'
import { blots, wheel } from '../grounds'
import { lump } from '../falling'
import { bake, box, cone, cyl, G, GLOW, L, lathe, live, M, S, shape, slab, smooth, sph, type Spot3, TAU, TEX, torus, tube } from '../kit'
import { C } from '../models'
import { folk, LIT, signTex, snowman, spruce } from '../props'
import { halos, lights, moon, snowfall, stars } from '../sky'
import { PENDULUM } from '../specials'
import { FENCE, type MapLook } from '../world'

const SAND = S('#b98a6a'), SAND2 = S('#a87858'), TILE = L('#a3432f'), BEAM = S('#5a3320'), WARM = GLOW('#ffcf7a'), BULBS = ['#ffe08a', '#fff3c4', '#ffb35c'].map(GLOW)

/** Stall with the red and white cloth roof. */
function stall(sign: string, wares: number) {
  const g = G()
  M(g, box(5.4, 1.2, 2.6), C.wood, [0, 0.6, 0])
  M(g, box(5.4, 2.4, 0.15), C.dark, [0, 2.3, -1.3])
  M(g, box(5, 1.9, 0.1), LIT, [0, 2.2, -1.2])
  for (const x of [-2.6, 2.6]) for (const z of [-1.2, 1.4]) M(g, cyl(0.09, 0.09, 3.6, 5), C.wood, [x, 1.8, z])
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) M(g, box(0.66, 0.1, 2.3), i % 2 ? C.white : C.red, [-2.64 + i * 0.66, 4.05, s * 0.95], [s * 0.5, 0, 0])
  for (let i = 0; i < 9; i++) M(g, box(0.66, 0.5, 0.08), i % 2 ? C.white : C.red, [-2.64 + i * 0.66, 3.3, 1.98])
  for (let i = 0; i < 8; i++) {
    const x = -2.4 + i * 0.68
    if (wares === 0) M(g, cyl(0.17, 0.17, 0.12, 7), S('#7a4322'), [x, 1.3, 0.8 - (i % 2) * 0.5]), M(g, box(0.08, 0.06, 0.08), C.white, [x, 1.4, 0.8 - (i % 2) * 0.5])
    else if (wares === 1) M(g, sph(0.2, 6, 4), [C.red, C.gold, C.blue][i % 3], [x, 2.9 - (i % 2) * 0.35, 1.3])
    else M(g, cyl(0.13, 0.11, 0.3, 6), [C.red, C.blue][i % 2], [x, 1.35, 0.8 - (i % 2) * 0.5])
    M(g, box(0.16, 0.16, 0.16), WARM, [x, 3.08, 1.95])
  }
  M(g, new THREE.PlaneGeometry(4.6, 0.95), TEX(signTex(sign, '', '#7a1f28', 512, 106)), [0, 2.75, 2.05])
  return g
}
/** Half-timbered, with a steep roof and one or two rows of dormers. */
function timbered(w: number, h: number, wall: string) {
  const g = G(), d = 10, m = S(wall)
  M(g, box(w, h * 0.34, d), SAND, [0, h * 0.17, 0])
  M(g, box(w * 1.02, h * 0.66, d * 1.02), m, [0, h * 0.67, 0])
  const z = d * 0.51 + 0.05
  for (let r = 0; r < 2; r++) {
    const y = h * (0.36 + r * 0.32)
    M(g, box(w * 1.03, 0.35, 0.15), BEAM, [0, y, z])
    for (let i = 0; i <= 4; i++) M(g, box(0.3, h * 0.32, 0.14), BEAM, [(i / 4 - 0.5) * w * 0.99, y + h * 0.16, z])
    for (let i = 0; i < 4; i++) {
      const x = ((i + 0.5) / 4 - 0.5) * w
      if (i % 3) M(g, box(w * 0.13, h * 0.17, 0.12), (i + r) % 2 ? LIT : S('#5a6a80'), [x, y + h * 0.17, z])
      else for (const s of [-1, 1]) M(g, box(0.26, h * 0.34, 0.12), BEAM, [x, y + h * 0.16, z], [0, 0, s * 0.6])
    }
  }
  M(g, box(w * 1.03, 0.35, 0.15), BEAM, [0, h, z])
  M(g, slab(shape([[-d * 0.6, 0], [d * 0.6, 0], [0, d * 0.95]]), w * 1.05), TILE, [-w * 0.525, h, 0], [0, Math.PI / 2, 0])
  for (const x of [-w * 0.24, w * 0.24]) {
    M(g, box(1.7, 1.6, 2), m, [x, h + 2.3, d * 0.3])
    M(g, box(0.9, 0.9, 0.1), LIT, [x, h + 2.3, d * 0.3 + 1.05])
    M(g, cone(1.6, 1.5, 4), TILE, [x, h + 3.8, d * 0.3], [0, Math.PI / 4, 0])
  }
  M(g, slab(shape([[-0.9, 0], [0.9, 0], [0.9, 2.2], [0, 3], [-0.9, 2.2]]), 0.2), BEAM, [0, 0, d / 2])
  return g
}
/** Frauenkirche: stepped gable full of niches, balcony for the Christkind, the men who walk at noon. */
function frauenkirche() {
  const g = G()
  M(g, box(18, 17, 24), SAND, [0, 8.5, -8])
  M(g, slab(shape([[-10, 0], [10, 0], [0, 12]]), 24), TILE, [0, 17, -20])
  for (let i = 0; i < 6; i++) {
    const w = 20 - i * 3.3, y = 17 + i * 2.5
    M(g, box(w, 2.5, 1.4), SAND, [0, y + 1.2, 4.6])
    for (const s of [-1, 1]) M(g, cone(0.45, 2.4, 5), SAND2, [s * (w / 2 - 0.5), y + 3.6, 4.6])
    for (let q = 0; q < 6 - i; q++) M(g, box(1.1, 1.7, 0.2), q % 2 ? LIT : BEAM, [(q - (5 - i) / 2) * 2.4, y + 1.1, 5.35])
  }
  M(g, cyl(1.3, 1.5, 6, 8), SAND, [0, 34.5, 4.6])
  M(g, cone(1.7, 5, 8), S('#4f8a78'), [0, 40, 4.6])
  // porch and balcony
  M(g, box(9, 8, 6), SAND, [0, 4, 7])
  M(g, slab(shape([[-1.9, 0], [1.9, 0], [1.9, 3.6], [0, 6], [-1.9, 3.6]]), 0.4), LIT, [0, 0, 9.8])
  M(g, box(9.8, 1.2, 0.5), SAND2, [0, 8.6, 10])
  M(g, cyl(2.5, 2.5, 0.3, 26), C.blue, [0, 19.5, 5.4], [Math.PI / 2, 0, 0])
  M(g, torus(2.5, 0.25, 6, 30), C.gold, [0, 19.5, 5.6])
  M(g, box(0.3, 1.9, 0.2), C.gold, [0, 20.2, 5.7])
  M(g, box(1.3, 0.3, 0.2), C.gold, [0.5, 19.5, 5.7])
  // the Christkind itself, arms spread, all gold and white
  const child = live(G(g, [0, 8.4, 9]))
  M(child, cone(1.3, 3.4, 14), C.white, [0, 1.9, 0])
  M(child, cone(0.9, 1.6, 12), C.gold, [0, 2.5, 0])
  M(child, sph(0.55, 10, 8), C.skin, [0, 3.9, 0])
  M(child, sph(0.68, 10, 8), S('#f2cf5a'), [0, 3.95, -0.16])
  M(child, lathe([[0.45, 0], [0.62, 0.7], [0.5, 0.45]], 10), WARM, [0, 4.3, 0])
  for (const s of [-1, 1]) {
    M(child, tube([[s * 0.5, 3.1, 0], [s * 1.5, 3.4, 0.3], [s * 2.3, 4, 0.5]], 0.24, 8), C.white)
    M(child, slab(shape([[0, 0], [2.6, 1.8], [2.2, 0.2], [1.4, -1.1]]), 0.1), S('#ffe9a0', true), [s * 0.3, 2.6, -0.5], [0, s < 0 ? Math.PI : 0, 0])
  }
  return { o: g, tick: (t: number) => void (child.rotation.y = Math.sin(t * 0.6) * 0.45) }
}
/** Schöner Brunnen: gothic, gilded, and far too thin for its height. */
function fountain() {
  const g = G(), gold = S('#e3a82e')
  M(g, cyl(5, 5.2, 1.6, 8), SAND2, [0, 0.8, 0])
  M(g, cyl(4.5, 4.5, 0.2, 8), S('#9fc6dd'), [0, 1.62, 0])
  for (let k = 0; k < 4; k++) {
    const r = 2.6 - k * 0.62, y = 2 + k * 4.2
    M(g, cyl(r * 0.62, r * 0.7, 4.2, 8), [gold, C.red, S('#2f6fa3'), gold][k], [0, y + 2, 0])
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU, x = Math.cos(a) * r, z = Math.sin(a) * r
      M(g, cyl(0.13, 0.17, 3.4, 5), gold, [x, y + 1.6, z])
      M(g, cone(0.26, 1.5, 5), gold, [x, y + 4, z])
      if (k < 2) M(g, sph(0.3, 6, 5), i % 2 ? C.blue : C.red, [x * 0.8, y + 1.2, z * 0.8], [0, 0, 0], [1, 2, 1])
    }
  }
  M(g, cone(0.6, 5, 8), gold, [0, 20.6, 0])
  M(g, sph(0.4, 8, 6), WARM, [0, 23.3, 0])
  M(g, torus(5.6, 0.12, 5, 30), C.iron, [0, 2.6, 0], [Math.PI / 2, 0, 0])
  return g
}
/** Kaiserburg: long walls, a round tower and a square one. */
function burg() {
  const g = G()
  M(g, cyl(26, 40, 16, 11), L('#9a8a7c'), [0, 6, 0])
  M(g, box(44, 9, 12), SAND, [0, 18, 0])
  M(g, slab(shape([[-6.8, 0], [6.8, 0], [0, 7]]), 45), TILE, [-22.5, 22.5, 0], [0, Math.PI / 2, 0])
  M(g, cyl(5, 5.4, 27, 18), SAND, [-15, 27, 7])
  M(g, cyl(6, 5, 1.6, 18), SAND2, [-15, 41, 7])
  M(g, cone(5.6, 8, 18), TILE, [-15, 45.8, 7])
  M(g, box(8, 26, 8), SAND, [17, 27, -2])
  M(g, cone(6.6, 7, 4), TILE, [17, 43.4, -2], [0, Math.PI / 4, 0])
  for (let i = 0; i < 9; i++) M(g, box(1.4, 2.2, 0.2), LIT, [-18 + i * 4.4, 19, 6.1])
  for (const y of [28, 34]) M(g, box(1.2, 2, 0.2), LIT, [17, y, 2.1]), M(g, box(1.2, 2, 0.2), LIT, [-15, y, 12.2])
  return g
}
/** Christmas pyramid: the heat of the candles turns the sails. */
function pyramid() {
  const g = G(), floors: THREE.Object3D[] = []
  for (let k = 0; k < 4; k++) {
    const r = 6 - k * 1.25, y = 1 + k * 4
    M(g, cyl(r + 0.5, r + 0.7, 0.5, 8), C.red, [0, y - 0.3, 0])
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + 0.39
      M(g, cyl(0.16, 0.16, 3.8, 5), C.pale, [Math.cos(a) * (r + 0.2), y + 1.7, Math.sin(a) * (r + 0.2)])
      if (k === 0) M(g, cyl(0.22, 0.22, 1.2, 7), C.white, [Math.cos(a) * 7.4, y + 1, Math.sin(a) * 7.4]), M(g, cone(0.17, 0.6, 6), WARM, [Math.cos(a) * 7.4, y + 1.9, Math.sin(a) * 7.4])
    }
    const ring = live(G(g, [0, y, 0]))
    for (let i = 0; i < 7; i++) {
      const p = folk((i + k) % 6)
      p.position.set(Math.cos((i / 7) * TAU) * (r - 1.1), 0, Math.sin((i / 7) * TAU) * (r - 1.1))
      p.rotation.y = -(i / 7) * TAU
      if (k < 3 && i % 2 === 0) ring.add(p)
      else M(ring, cone(0.5, 1.7, 7), C.spruce, [p.position.x, 0.8, p.position.z])
    }
    floors.push(ring)
  }
  M(g, cyl(0.25, 0.25, 4, 6), C.pale, [0, 18, 0])
  const sails = live(G(g, [0, 19.4, 0]))
  for (let i = 0; i < 10; i++) M(G(sails, [0, 0, 0], [0, (i / 10) * TAU, 0]), box(1.7, 0.12, 7), C.pale, [0, 0, 4], [0, 0, 0.5])
  return { o: g, tick: (t: number) => (floors.forEach((f, i) => (f.rotation.y = t * (i % 2 ? -0.5 : 0.5))), void (sails.rotation.y = t * 1.1)) }
}
function tree() {
  const g = G()
  M(g, cyl(0.9, 1.2, 4, 8), C.dark, [0, 1.6, 0])
  for (let i = 0; i < 6; i++) M(g, cone(7 - i * 1.05, 6, 12), i % 2 ? C.spruce2 : C.spruce, [0, 5.4 + i * 3.1, 0])
  for (let i = 0; i < 90; i++) {
    const u = i / 90, a = i * 2.4, r = 6.4 * (1 - u) + 0.35
    M(g, sph(0.24, 4, 3), BULBS[i % 3], [Math.cos(a) * r, 3.3 + u * 20, Math.sin(a) * r])
  }
  const s = G(g, [0, 25.4, 0])
  for (let i = 0; i < 5; i++) M(s, cone(0.42, 1.7, 4), WARM, [Math.sin((i / 5) * TAU) * 0.8, Math.cos((i / 5) * TAU) * 0.8, 0], [0, 0, -(i / 5) * TAU])
  return g
}
/** Man made of prunes, with a walnut for a head. */
function zwetschgenmann(coat = C.red) {
  const g = G(), prune = L('#2e1f33')
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) M(g, sph(0.2, 5, 4), prune, [s * 0.24, 0.2 + i * 0.3, 0])
    for (let i = 0; i < 4; i++) M(g, sph(0.17, 5, 3), prune, [s * (0.5 + i * 0.2), 1.7 - i * 0.12, 0.08 * i])
  }
  M(g, sph(0.48, 8, 6), prune, [0, 1.4, 0], [0, 0, 0], [0.95, 1.2, 0.8])
  M(g, cone(0.66, 1, 10), coat, [0, 1.35, -0.04])
  M(g, sph(0.36, 9, 7), S('#c99a62'), [0, 2.25, 0], [0, 0, 0], [0.9, 1.1, 0.95])
  for (const s of [-1, 1]) M(g, sph(0.05, 4, 3), C.black, [s * 0.13, 2.32, 0.31])
  M(g, box(0.26, 0.05, 0.05), C.red, [0, 2.1, 0.32])
  M(g, cyl(0.5, 0.5, 0.06, 12), C.black, [0, 2.6, 0])
  M(g, cyl(0.3, 0.34, 0.55, 10), C.black, [0, 2.88, 0])
  M(g, cyl(0.04, 0.04, 2.2, 5), C.wood, [1.15, 1.1, 0.3])
  return g
}
function ginger() {
  const g = G()
  M(g, cyl(0.14, 0.14, 4, 6), C.white, [0, 1.8, 0.1])
  M(g, cyl(2.1, 2.1, 0.45, 26), S('#8a4f26'), [0, 5.2, 0], [Math.PI / 2, 0, 0])
  M(g, torus(1.75, 0.13, 6, 28), C.white, [0, 5.2, -0.24])
  M(g, torus(1.75, 0.13, 6, 28), C.white, [0, 5.2, 0.24])
  for (const z of [-0.26, 0.26]) for (let i = 0; i < 5; i++) M(g, sph(0.4, 7, 5), S('#f4e2c0'), [Math.sin((i / 5) * TAU) * 0.85, 5.2 + Math.cos((i / 5) * TAU) * 0.85, z], [0, 0, 0], [1, 1, 0.35])
  return g
}

/** A gingerbread the size of a cartwheel, with almonds. */
function lebkuchen() {
  const g = wheel(1.5, 0.6, S('#7a4420'), S('#8f5428'))
  for (const s of [-1, 1]) {
    M(g, torus(1.3, 0.09, 5, 24), C.white, [s * 0.32, 0, 0], [0, Math.PI / 2, 0])
    for (let i = 0; i < 5; i++) M(g, sph(0.32, 8, 6), C.cream, [s * 0.32, Math.cos(i * 1.257) * 0.62, Math.sin(i * 1.257) * 0.62], [-i * 1.257, 0, 0], [0.3, 1.25, 0.65])
    M(g, sph(0.2, 8, 6), C.red, [s * 0.36, 0, 0])
  }
  return g
}
/** A glass ball off a very big tree, on a ribbon. */
function bauble() {
  const g = G(), y = -PENDULUM, red = new THREE.MeshPhongMaterial({ color: '#c0202e', shininess: 90, specular: '#ffd0d0' })
  M(g, cyl(0.09, 0.09, PENDULUM - 1.9, 6), C.gold, [0, y / 2 + 0.95, 0])
  M(g, sph(1.7, 22, 16), red, [0, y, 0])
  M(g, cyl(0.42, 0.5, 0.45, 12), C.gold, [0, y + 1.8, 0])
  M(g, torus(1.68, 0.09, 6, 28), C.gold, [0, y, 0], [Math.PI / 2, 0, 0])
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) M(g, sph(0.15, 6, 5), C.white, [Math.cos(i * 0.698) * 1.6, y + s * 0.6, Math.sin(i * 0.698) * 1.6])
  return g
}

export const christkindl: MapLook = {
  sky: [[0, '#101a46'], [0.38, '#2c3a7a'], [0.6, '#7a5f92'], [0.7, '#d99a7c']],
  fog: ['#8f7f9f', 120, 680],
  light: { sky: '#c3ccff', ground: '#c79a7c', ambient: 1.85, sun: '#ffd9ad', power: 2.3, from: [40, 54, 30] },
  land: { stripes: ['#e6ebf8', '#d9e0f2'], dry: '#cfd4e8', rock: '#98a0b8' },
  hills: (x, z) => smooth(190, 290, Math.hypot(x, z)) * 26 + Math.sin(x * 0.03) * Math.cos(z * 0.033) * 3,
  road: {
    base: '#8d8790', rut: '0,0,0', pebbles: [], verge: '#eef2fb', kerb: ['#fbf7ea', '#a3202b'], rail: '#8a5a34',
    // cobbles with snow in the joints
    paint(x, w, h) {
      x.fillStyle = '#b9bccb'
      x.fillRect(0, 0, w, h)
      for (let r = 0; r < 26; r++)
        for (let q = 0; q < 22; q++) {
          x.fillStyle = ['#86808c', '#7a7482', '#928b95', '#80788a'][(r * 7 + q * 5) % 4]
          x.beginPath()
          x.ellipse(((q + (r % 2) / 2 + 0.5) * w) / 22, ((r + 0.5) * h) / 26, w / 52, h / 60, 0, 0, TAU)
          x.fill()
        }
      x.fillStyle = 'rgba(244,247,255,.8)'
      for (const u of [0, 0.965]) x.fillRect(u * w, 0, 0.035 * w, h)
    },
  },
  frost: '#f3f6ff',
  banner: { front: 'Christkindlesmarkt', back: 'Drei im Weggla, bidde', bg: '#7a1f28' },
  soft: { paint: blots('#7c1f38', ['#9a2f4b', '#651529', '#b34a63', '#5a1024'], 60, 0.08), dust: '#9a2f4b' },
  wild: blots('#e6ebf8', ['#fafbff', '#d0d8ec', '#dbe2f3'], 60, 0.13),
  pit: { wall: '#b08a63', water: '#2c4a63', says: 'Into the Pegnitz!', splash: ['#ffffff', '#9ab8cc'] },
  roller: { build: lebkuchen, says: 'Elisenlebkuchen, a whole one' },
  pendulum: { build: bauble, says: 'Kling, Glöckchen' },
  dust: '#f4f7ff',
  strike: { build: () => lump('#f4f8ff', 1.7), falls: true, color: '#5fa9e4', says: 'Dachlawine!', burst: ['#ffffff', '#dfe9f6'] },
  crosser: { build: () => bake(zwetschgenmann()), voice: 'kramperl', says: 'You flattened a prune man' },

  decor(site) {
    site.sign(0.186, 13.5, 'Lebkuchen', 'Rolld oafach davo', '#7a1f28')
    site.sign(0.297, 13.5, 'Christbaumkugel', 'Aweng schwer', '#17417f')
    site.sign(0.698, 13.5, 'Pegnitz', 'Ka Brüggn, ka Zaun', '#17417f')
    site.sign(0.426, -13.5, 'Glühwein', 'Verschütt. Schad.', '#7a1f28')
    const { rnd, many } = site
    stars(site, 0.25)
    moon(site)
    snowfall(site, 500)
    // Straight ahead from the start: the church, with the Christkind on its balcony.
    const church = frauenkirche()
    site.stand(church.o, 146, -104, -Math.PI / 2)
    site.tick(church.tick)
    site.stand(fountain(), 12, -72, 0)
    const mill = pyramid()
    site.stand(mill.o, -34, -66, 0)
    site.tick(mill.tick)
    const fir = tree()
    fir.scale.setScalar(1.15)
    site.stand(fir, 58, -62, 0)
    const keep = burg()
    site.stand(keep, 30, 178, Math.PI, 2)

    site.tunnel(0.352, 0.378, ['Tiergärtnertor', 'Zur Burg nauf', '#7a1f28'], SAND, TILE)
    const stalls = [['Lebkuchen', 0], ['Glühwein', 2], ['Rauschgold', 1], ['Bratwörscht', 2]].map(([t, k]) => ({ o: stall(t as string, k as number), w: 6, d: 4.4 }))
    site.street(stalls, 0.9, 0.998, { gap: 0.9, back: 1.8 })
    site.street(stalls, 0.003, 0.1, { gap: 0.9, back: 1.8 })
    site.street(stalls, 0.62, 0.7, { gap: 3 })
    const homes = [[11, 11, '#efe3cb'], [10, 13, '#e9cfa8'], [12, 10.5, '#dfe3d8']].map(([w, h, c]) => ({ o: timbered(w as number, h as number, c as string), w: (w as number) * 1.06, d: 11 }))
    site.street(homes, 0.12, 0.35, { gap: 2.5, back: 2 })
    site.street(homes, 0.4, 0.49, { gap: 4, back: 2.4 })
    site.street(homes, 0.52, 0.6, { gap: 4, back: 2.4 })
    site.street(homes, 0.7, 0.89, { gap: 4, back: 2 })
    // a second row behind the stalls closes the square
    site.street(homes, 0.9, 0.998, { gap: 5, back: 10, sides: [-1] })
    site.street(homes, 0.003, 0.06, { gap: 5, back: 10, sides: [-1] })

    const lit = [0.915, 0.94, 0.965, 0.985, 0.022, 0.045, 0.068, 0.09, 0.19, 0.25, 0.43, 0.56, 0.615, 0.775, 0.82]
    for (const f of lit) site.place(lights(FENCE * 2 + 1.5, ['#ffe08a', '#fff3c4']), f, 0)
    halos(site, site.row(lit.flatMap((f): [number, number][] => [[f, -FENCE - 2], [f, FENCE + 2]])).map(([x, y, z]) => [x, y + 0.3, z, 4.4]))
    for (const [f, lat] of [[0.105, 13], [0.3, -13], [0.63, -13], [0.8, 13]]) site.place(ginger(), f, lat)
    site.sign(0.475, 13.5, 'Nussknacker', 'Finger weg!', '#a3202b')
    site.sign(0.83, -13.5, 'Zwetschgenmännla', 'Sin fei empfindlich', '#17417f')
    site.sign(0.59, -13.5, 'Burgberg', 'Do gehts nunder', '#17417f')
    site.sign(0.88, 13.5, 'Drei im Weggla', 'Mit Senf. Basta.', '#2f6b34')
    site.crowd([folk(0), folk(1), folk(2), zwetschgenmann()], [[0.955, 1.06, 9], [0.49, 0.53, 6], [0.62, 0.7, 4], [0.83, 0.88, 4]])
    site.scatter(spruce(), site.beside(many(150), FENCE + 8, 95, (x, z) => Math.hypot(x, z) > 95 && Math.hypot(x, z) < 285).map((p): Spot3 => [...p, 1.1 + rnd() * 1.1, rnd() * 6]), { shadow: false })
    site.scatter(snowman(), site.beside(10, FENCE + 2, FENCE + 9).map((p): Spot3 => [...p, 0.9 + rnd() * 0.4, rnd() * 6]))
  },
}
