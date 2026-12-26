// The city on a Föhn day: town hall, Frauenkirche, Siegestor, English Garden, market, stadium.
import * as THREE from 'three'
import { strands } from '../grounds'
import { box, cone, cyl, G, GLOW, L, lathe, live, M, rbox, S, shape, slab, smooth, sph, type Spot3, TAU, TEX, torus, tube } from '../kit'
import { C, petals } from '../models'
import { beerTable, chestnut, flagLine, folk, maypole, signTex, spruce } from '../props'
import { FENCE, type MapLook } from '../world'

const pane = S('#4a6480'), sand = S('#d9c9a4'), copper = S('#5fa391'), brick = S('#b4593d'), tiles = L('#a34a32')

/** Four storeys, shops below, a steep roof. */
function townHouse(w: number, h: number, d: number, wall: string, round = false) {
  const g = G(), m = S(wall)
  M(g, box(w, h, d), m, [0, h / 2, 0])
  M(g, box(w + 0.1, 2.6, d + 0.1), S('#efe7d6'), [0, 1.3, 0])
  M(g, box(w + 0.6, 0.35, d + 0.6), C.white, [0, h, 0])
  M(g, slab(shape([[-d / 2 - 0.3, 0], [d / 2 + 0.3, 0], [0, d * 0.42]]), w + 0.4), tiles, [-w / 2 - 0.2, h + 0.1, 0], [0, Math.PI / 2, 0])
  if (round) M(g, slab(shape([[-w * 0.24, 0], [w * 0.24, 0], [w * 0.24, 1.6], [0, 3.6], [-w * 0.24, 1.6]]), 1.2), m, [0, h, d / 2 - 0.9])
  for (let y = 4.2; y < h - 1; y += 2.9)
    for (let i = 0; i < 4; i++) {
      const x = (i / 3 - 0.5) * w * 0.74
      M(g, box(1.35, 1.95, 0.1), C.white, [x, y, d / 2 + 0.03])
      for (const s of [-1, 1]) M(g, box(1, 1.6, 0.12), pane, [x, y, s * (d / 2 + 0.05)])
    }
  for (const x of [-0.3, 0.3]) {
    M(g, box(w * 0.3, 1.7, 0.12), pane, [x * w, 1.2, d / 2 + 0.06])
    M(g, box(w * 0.34, 0.14, 1.4), x < 0 ? C.red : C.blue, [x * w, 2.4, d / 2 + 0.7], [0.35, 0, 0])
  }
  M(g, box(1.2, 2.1, 0.14), C.dark, [0, 1.05, d / 2 + 0.06])
  return g
}
export function frauenkirche() {
  const g = G()
  M(g, box(13, 13, 34), brick, [0, 6.5, -19])
  M(g, slab(shape([[-7, 0], [7, 0], [0, 9]]), 35), tiles, [0, 13, -36.5])
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) M(g, box(0.2, 7, 1.6), pane, [s * 6.55, 6.5, -6 - i * 5])
  M(g, box(4, 7, 0.2), C.dark, [0, 3.5, -1.9])
  for (const s of [-1, 1]) {
    M(g, box(7, 32, 7), brick, [s * 6.4, 16, 0])
    M(g, box(7.5, 0.6, 7.5), sand, [s * 6.4, 25, 0])
    M(g, cyl(3.5, 3.5, 4, 8), brick, [s * 6.4, 34, 0])
    M(g, lathe([[3.9, 0], [4.2, 1.2], [3.9, 2.8], [2.7, 4.4], [1.1, 5.4], [0.8, 6.4], [0.95, 6.9], [0.1, 8.4]], 14), copper, [s * 6.4, 36, 0])
    M(g, sph(0.45, 8, 6), C.gold, [s * 6.4, 44.6, 0])
    M(g, cyl(1.7, 1.7, 0.2, 18), C.white, [s * 6.4, 28.5, 3.55], [Math.PI / 2, 0, 0])
    M(g, box(0.25, 1.5, 0.1), C.black, [s * 6.4, 29, 3.7])
    M(g, box(1, 0.25, 0.1), C.black, [s * 6.4 + 0.4, 28.5, 3.7])
    for (const y of [8, 15, 21]) M(g, box(1.3, 3.4, 0.2), C.dark, [s * 6.4, y, 3.55])
  }
  return g
}
/** The town hall; the figures in the tower turn all day here, not just at eleven. */
function townHall() {
  const g = G(), stone = S('#b9ab90'), dark = S('#8f836c')
  M(g, box(46, 13, 10), stone, [0, 6.5, 0])
  M(g, slab(shape([[-5.4, 0], [5.4, 0], [0, 5]]), 46), S('#6d5a4c'), [-23, 13, 0], [0, Math.PI / 2, 0])
  for (let i = 0; i < 11; i++) {
    const x = -20.5 + i * 4.1
    if (Math.abs(x) > 3) {
      M(g, slab(shape([[-1.3, 0], [1.3, 0], [1.3, 2.2], [0, 3.8], [-1.3, 2.2]]), 0.2), C.dark, [x, 0.2, 5])
      for (const y of [6.4, 10.2]) M(g, box(1.7, 2.3, 0.2), pane, [x, y, 5.05])
      M(g, slab(shape([[-1.5, 0], [1.5, 0], [0, 4]]), 0.5), stone, [x, 13, 4.7])
    }
    M(g, cone(0.35, 3, 5), dark, [x + 2.05, 14.6, 5])
  }
  M(g, box(7, 27, 7), stone, [0, 13.5, 2.6])
  for (const [x, z] of [[-3.2, -0.6], [3.2, -0.6], [-3.2, 5.8], [3.2, 5.8]]) M(g, cone(0.7, 6, 6), dark, [x, 29.5, z])
  M(g, cyl(2.6, 3, 6, 8), stone, [0, 29.5, 2.6])
  M(g, cone(2.9, 10, 8), copper, [0, 37, 2.6])
  M(g, sph(0.5, 8, 6), C.gold, [0, 42.2, 2.6])
  M(g, cyl(2, 2, 0.2, 20), S('#2b4a7a'), [0, 24, 6.15], [Math.PI / 2, 0, 0])
  M(g, box(0.2, 1.6, 0.1), C.gold, [0, 24.6, 6.3])
  M(g, box(1.1, 0.2, 0.1), C.gold, [0.45, 24, 6.3])
  const turning = [12, 17].map((y, n) => {
    M(g, box(5.4, 3.7, 0.2), S('#24352f'), [0, y + 1.6, 6.12])
    M(g, cyl(2.9, 2.9, 0.3, 16), C.gold, [0, y - 0.3, 6.2])
    const ring = live(G(g, [0, y, 6.2]))
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU, p = G(ring, [Math.cos(a) * 2.2, 0, Math.sin(a) * 2.2], [0, -a + Math.PI / 2, 0])
      M(p, cone(0.45, 1.5, 7), n ? petals[i % 5] : i % 2 ? C.red : C.leaf, [0, 0.7, 0])
      M(p, sph(0.27, 7, 5), C.skin, [0, 1.6, 0])
      M(p, cone(0.3, 0.4, 6), C.gold, [0, 1.95, 0])
    }
    return ring
  })
  return { o: g, tick: (t: number) => turning.forEach((r, n) => (r.rotation.y = t * (n ? -0.7 : 0.5))) }
}
/** Three arches over the road, four lions on top. */
function siegestor() {
  const g = G(), c = FENCE + 2.6, side = 7
  for (const s of [-1, 1]) {
    for (const x of [c, c + side + 3]) {
      M(g, box(3, 15, 6), sand, [s * x, 7.5, 0])
      M(g, box(3.6, 1, 6.6), C.cream, [s * x, 0.5, 0])
      M(g, cyl(0.55, 0.6, 12, 8), C.cream, [s * x, 7, -3.5])
      M(g, cyl(0.55, 0.6, 12, 8), C.cream, [s * x, 7, 3.5])
    }
    M(g, box(side + 1, 6.5, 5.6), sand, [s * (c + side / 2 + 1.5), 11.8, 0])
  }
  M(g, slab(shape([[-c - 0.2, 0], [-c + 1.5, 0], [-7, 4.2], [-3, 6], [3, 6], [7, 4.2], [c - 1.5, 0], [c + 0.2, 0], [c + 0.2, 7.2], [-c - 0.2, 7.2]]), 5.6), sand, [0, 7.8, -2.8])
  M(g, box(c * 2 + side * 2 + 10, 1.2, 7.4), C.cream, [0, 15.4, 0])
  M(g, box(c * 2 + 4, 4, 5.6), sand, [0, 18, 0])
  M(g, box(c * 2 + 5, 0.6, 6.4), C.cream, [0, 20.2, 0])
  M(g, new THREE.PlaneGeometry(20, 3), TEX(signTex('Dem Bayerischen Kart', '', '#8a7a55', 1024, 154)), [0, 18, -2.85], [0, Math.PI, 0])
  const green = S('#4f7f70')
  for (let i = 0; i < 4; i++) {
    const l = G(g, [-4.8 + i * 3.2, 20.5, -1.4])
    M(l, sph(0.9, 9, 7), green, [0, 1.6, 0], [0, 0, 0], [0.8, 0.85, 1.6])
    M(l, sph(0.8, 9, 7), green, [0, 2.3, -1.5])
    for (const [x, z] of [[-0.4, -1], [0.4, -1], [-0.4, 1], [0.4, 1]]) M(l, cyl(0.2, 0.2, 1.4, 6), green, [x, 0.7, z])
  }
  M(g, cone(1.1, 3.4, 9), green, [0, 22.2, 1.6])
  M(g, sph(0.6, 8, 6), green, [0, 24.3, 1.6])
  M(g, cyl(0.09, 0.09, 5, 5), green, [1.1, 23.5, 1.4])
  return g
}
function chineseTower() {
  const g = G()
  for (let i = 0; i < 5; i++) {
    const r = 6.2 - i * 1.05, y = i * 4.4
    for (let q = 0; q < 8; q++) M(g, cyl(0.16, 0.18, 4, 5), C.dark, [Math.cos((q / 8) * TAU) * r * 0.72, y + 2, Math.sin((q / 8) * TAU) * r * 0.72])
    M(g, cyl(r * 0.78, r * 0.78, 0.35, 12), C.wood, [0, y + 0.2, 0])
    M(g, lathe([[r * 1.12, 0], [r * 0.8, 0.55], [r * 0.45, 1.5], [0.1, 2]], 12), S('#6b4a2c', true), [0, y + 3.7, 0])
    for (let q = 0; q < 8; q++) M(g, sph(0.2, 5, 4), C.gold, [Math.cos((q / 8) * TAU) * r * 1.1, y + 3.5, Math.sin((q / 8) * TAU) * r * 1.1])
  }
  M(g, cone(0.4, 3, 6), C.gold, [0, 25, 0])
  return g
}
function monopteros() {
  const g = G(), white = S('#f3ecd8')
  M(g, cyl(13, 24, 9, 14), S('#6fa544'), [0, 1.5, 0])
  M(g, cyl(5, 5.6, 0.9, 16), white, [0, 6.4, 0])
  for (let i = 0; i < 10; i++) M(g, cyl(0.38, 0.42, 5.6, 8), white, [Math.cos((i / 10) * TAU) * 4, 9.5, Math.sin((i / 10) * TAU) * 4])
  M(g, cyl(4.8, 4.8, 0.8, 16), white, [0, 12.7, 0])
  M(g, new THREE.SphereGeometry(4.3, 16, 6, 0, TAU, 0, Math.PI / 2), copper, [0, 13.1, 0], [0, 0, 0], [1, 0.75, 1])
  return g
}
function olympicTower() {
  const g = G(), grey = S('#b9bec4')
  M(g, cyl(1.5, 3.4, 78, 12), grey, [0, 39, 0])
  M(g, lathe([[1.6, 0], [5.6, 2.4], [6, 4.4], [5.2, 6], [5.8, 7.5], [4.6, 9.5], [1.8, 10.5]], 18), S('#d9dde1'), [0, 58, 0])
  M(g, cyl(5.9, 5.9, 1.2, 18), pane, [0, 61.8, 0])
  M(g, cyl(0.3, 0.7, 24, 6), C.red, [0, 88, 0])
  // the tent roof beside it
  for (const [x, z, r, h] of [[-20, 8, 15, 11], [-38, 2, 13, 14], [16, 14, 12, 9]]) {
    M(g, new THREE.ConeGeometry(r, h, 9, 1, true), S('#a9c4cf', true), [x, h / 2 + 3, z])
    M(g, cyl(0.25, 0.3, h + 6, 6), C.white, [x, h / 2 + 3, z])
  }
  return g
}
/** The stadium that looks like a dinghy. */
function arena() {
  const g = G()
  M(g, torus(23, 9, 12, 40), S('#f4f1ec'), [0, 9, 0], [Math.PI / 2, 0, 0], [1, 1, 1.1])
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * TAU
    for (const [q, y] of [[0.1, 9.6], [0.75, 15], [-0.6, 3.6]]) if ((i + Math.round(y)) % 2) M(g, sph(1.7, 5, 4), GLOW('#e0303c'), [Math.cos(a) * (23 + Math.cos(q) * 7.9), y, Math.sin(a) * (23 + Math.cos(q) * 7.9)], [0, -a, q], [0.5, 1, 1.2])
  }
  return g
}
function tram() {
  const g = G(), blue = S('#1d5fae')
  for (const z of [-6.4, 0, 6.4]) {
    M(g, box(2.4, 1.3, 6), blue, [0, 1.2, z])
    M(g, box(2.42, 1.2, 5.9), pane, [0, 2.3, z])
    M(g, box(2.5, 0.35, 6.1), C.white, [0, 3.1, z])
    for (const q of [-2, 0, 2]) M(g, box(2.5, 1.3, 0.25), blue, [0, 2.3, z + q])
    M(g, box(2, 0.6, 3), C.iron, [0, 0.35, z])
  }
  M(g, new THREE.PlaneGeometry(2.2, 0.55), TEX(signTex('19 Pasing', '', '#1b1a1e', 256, 64)), [0, 2.95, -9.6], [0, Math.PI, 0])
  M(g, tube([[0, 3.2, 0], [0, 4.4, -1], [0, 5.2, 0]], 0.06, 8), C.iron)
  return g
}
function stall(stripe: THREE.Material) {
  const g = G()
  M(g, box(4, 1, 2.2), C.wood, [0, 0.5, 0])
  for (let i = 0; i < 18; i++) M(g, sph(0.24, 5, 4), petals[(i * 2) % 5], [-1.7 + (i % 6) * 0.68, 1.15 + Math.floor(i / 6) * 0.08, 0.7 - Math.floor(i / 6) * 0.6])
  M(g, cyl(0.07, 0.07, 3.4, 5), C.white, [0, 1.8, 0])
  for (let i = 0; i < 8; i++) M(g, new THREE.ConeGeometry(2.7, 1.1, 1, 1, true, (i / 8) * TAU, TAU / 8), i % 2 ? stripe : S('#fbf7ea', true), [0, 3.5, 0])
  return g
}
/** Somebody on a bike, with a basket and opinions about cars. */
function cyclist() {
  const g = G()
  for (const z of [-0.85, 0.85]) M(g, torus(0.55, 0.07, 5, 16), C.black, [0, 0.58, z], [0, Math.PI / 2, 0])
  M(g, tube([[0, 0.6, -0.85], [0, 1.25, -0.3], [0, 1.2, 0.6], [0, 0.6, 0.85]], 0.05, 12), C.red)
  M(g, box(0.9, 0.06, 0.06), C.iron, [0, 1.6, 0.65])
  M(g, box(0.5, 0.35, 0.35), C.pale, [0, 1.35, 0.98])
  for (const x of [-1, 1]) {
    M(g, tube([[x * 0.14, 1.45, -0.25], [x * 0.18, 1.1, 0.3], [x * 0.14, 0.55 + x * 0.15, 0.05]], 0.11, 8), C.leather)
    M(g, tube([[x * 0.3, 2.2, -0.1], [x * 0.42, 1.8, 0.3], [x * 0.4, 1.62, 0.62]], 0.08, 8), C.white)
  }
  M(g, sph(0.36, 9, 7), C.white, [0, 1.95, -0.12], [0.25, 0, 0], [0.9, 1.3, 0.75])
  M(g, sph(0.29, 9, 7), C.skin, [0, 2.7, 0.08])
  M(g, new THREE.SphereGeometry(0.36, 10, 5, 0, TAU, 0, Math.PI / 2), C.blue, [0, 2.76, 0.04], [0, 0, 0], [1, 0.8, 1.2])
  return g
}
function surfer() {
  const g = G()
  M(g, sph(1.2, 10, 5), C.white, [0, 0.1, 0], [0, 0, 0], [0.4, 0.07, 1.2])
  for (const z of [-0.35, 0.35]) M(g, cyl(0.13, 0.12, 0.9, 6), C.black, [0, 0.6, z], [z * -0.6, 0, 0])
  M(g, sph(0.34, 8, 6), C.black, [0, 1.4, 0], [0, 0, 0], [0.8, 1.3, 0.8])
  for (const z of [-1, 1]) M(g, cyl(0.08, 0.08, 1, 5), C.black, [0, 1.65, z * 0.6], [z * 1.2, 0, 0])
  M(g, sph(0.27, 8, 6), C.skin, [0, 2.15, 0])
  return g
}

/** The tram that comes the other way, its middle at the origin. */
function oncoming() {
  const g = G(), blue = S('#1f5fae'), glass = S('#26384f')
  M(g, rbox(2.7, 1.5, 11, 0.25), blue, [0, 1.15, 0])
  M(g, rbox(2.6, 1.7, 10.8, 0.3), C.white, [0, 2.7, 0])
  M(g, box(2.7, 0.9, 9.4), glass, [0, 2.75, 0])
  for (const s of [-1, 1]) {
    M(g, box(1.9, 1.1, 0.12), glass, [0, 2.7, s * 5.4])
    for (const x of [-0.85, 0.85]) M(g, sph(0.2, 8, 6), C.gold, [x, 1.2, s * 5.5])
    M(g, box(0.12, 1.6, 1.1), C.gold, [s * 1.36, 1.5, 0])
  }
  M(g, box(1.5, 0.45, 0.15), C.black, [0, 3.7, 5.3])
  M(g, box(1.7, 0.3, 5), C.stone, [0, 3.7, 0])
  M(g, box(2.2, 0.5, 9.8), C.black, [0, 0.35, 0])
  return g
}

export const muenchen: MapLook = {
  sky: [[0, '#1f78c8'], [0.45, '#6db4e6'], [0.7, '#e6f1f2']],
  fog: ['#d5e6ee', 190, 860],
  light: { sky: '#e2efff', ground: '#a59a80', ambient: 1.9, sun: '#fff1d2', power: 3, from: [-34, 60, 34] },
  land: { stripes: ['#79aa50', '#6a9d47'], dry: '#a3b56a', rock: '#93a29a' },
  hills: (x, z) => smooth(190, 290, Math.hypot(x, z)) * 26 + Math.sin(x * 0.03) * Math.cos(z * 0.034) * 1.6,
  lakes: [{ x: 90, z: 68, rx: 27, rz: 11, up: 0.8, color: '#4fae9f' }],
  peaks: { top: '#ffffff', rock: '#8ea6c4', foot: '#6f93a8', snowline: 0.42 },
  road: {
    base: '#85878d', rut: '0,0,0', pebbles: [], verge: '#cdc5b3', kerb: ['#f4efe2', '#8f9298'], rail: '#31517f', post: '#26385a',
    paint(x, w, h) {
      x.fillStyle = '#85878d'
      x.fillRect(0, 0, w, h)
      // cobbles, then lines
      for (let r = 0; r < 32; r++)
        for (let q = 0; q < 26; q++) {
          x.fillStyle = `rgba(${(r * 7 + q * 13) % 3 ? '40,42,50' : '255,250,235'},${0.05 + ((r * 5 + q * 3) % 7) * 0.012})`
          x.fillRect(((q + (r % 2) / 2) * w) / 26 + 1, (r * h) / 32 + 1, w / 26 - 2, h / 32 - 2)
        }
      x.fillStyle = '#f1ede0'
      for (const u of [0.035, 0.95]) x.fillRect(u * w, 0, 0.015 * w, h)
      x.fillRect(0.49 * w, 0.1 * h, 0.02 * w, 0.45 * h)
    },
  },
  banner: { front: 'Servus München', back: 'Minga, scho wieder' },
  soft: { paint: strands('#b7cf8a', ['#dbe8b4', '#8fb35a', '#f1f4d8', '#a5c46f'], 260, 0.1, 6), dust: '#cfe0a0' },
  wild: strands('#7fa650', ['#94b862', '#6a9440', '#a8c878'], 300, 0.08, 4),
  pit: { wall: '#b5ab98', water: '#4fae9f', says: 'Into the Isar!', splash: ['#ffffff', '#8fd3c8'] },
  roller: { build: oncoming, says: 'The tram never brakes' },
  dust: '#d9d5cb',
  crosser: { build: cyclist, voice: 'sepp', says: 'That was the bike lane' },

  decor(site) {
    site.sign(0.436, 13.5, 'Isar', 'Sechzehn Grad, zapfig', '#17417f')
    site.sign(0.626, -13.5, 'Flaucher', 'Grilln ja, fahrn na', '#17417f')
    site.sign(0.858, -13.5, 'Tram 19', 'Hat immer Vorfahrt', '#17417f')
    site.sign(0.776, 13.5, 'Krautsalat', 'Is oam auskemma', '#2f6b34')
    const { rnd, many } = site
    const hall = townHall()
    // straight ahead from the start, across the bend
    site.stand(hall.o, 157, -99, -Math.PI / 2)
    site.tick(hall.tick)
    site.place(frauenkirche(), 0.95, 34, Math.PI / 2)
    site.place(siegestor(), 0.565, 0)
    site.place(chineseTower(), 0.355, -30, 0)
    site.scatter(beerTable(), site.row(Array.from({ length: 12 }, (_, i) => [0.334 + (i % 6) * 0.0085, -15.5 - Math.floor(i / 6) * 5, 1.1, rnd() * 0.4])))
    site.place(monopteros(), 0.405, 40)
    site.place(olympicTower(), 0.655, -112, 0.4)
    site.place(arena(), 0.24, -62)
    site.place(tram(), 0.145, -14.4)
    const wave = live(surfer())
    site.stand(wave, 90, 68, 1.2, 1.2)
    const y = wave.position.y
    site.tick((t) => {
      wave.position.set(90 + Math.sin(t * 0.9) * 3, y + Math.sin(t * 2.6) * 0.15, 68)
      wave.rotation.set(0, 1.2 + Math.cos(t * 0.9) * 0.7, Math.cos(t * 0.9) * -0.25)
    })

    // market
    site.place(maypole(), 0.8, 24, 0.4)
    const stripes = [C.red, C.leaf, C.blue].map((m) => S(`#${m.color.getHexString()}`, true))
    stripes.forEach((m, i) => site.scatter(stall(m), site.row(Array.from({ length: 5 }, (_, q) => [0.755 + (q * 3 + i) * 0.0055, 14 + ((q + i) % 2) * 5.5, 1, Math.PI / 2]))))

    // streets
    const HOUSES = [['#f0cf8a', 13], ['#e8b7a0', 15], ['#dfe3d2', 12], ['#f3e6c8', 16], ['#b9cbd8', 13.5]] as const
    const homes = HOUSES.map(([c, h], i) => ({ o: townHouse(10.5, h, 9, c, i % 2 === 0), w: 10.5, d: 9 }))
    site.street(homes, 0.87, 0.998)
    site.street(homes, 0.002, 0.086)
    site.street(homes, 0.086, 0.13, { sides: [1] })
    site.street(homes, 0.13, 0.2)
    site.street(homes, 0.5, 0.75, { gap: 1.2 })
    site.street(homes, 0.2, 0.3, { sides: [1], gap: 2 })
    site.street(homes, 0.76, 0.86, { sides: [-1] })

    for (const f of [0.985, 0.02, 0.785]) site.place(flagLine(FENCE * 2 + 1.5, C.black, C.gold), f, 0)
    site.sign(0.28, 13.5, 'Englischer Garten', 'Badehosn freiwillig', '#2f6b34')
    site.sign(0.306, -13.5, 'Eisbachwelle', 'Auf’m Kamm geht’s dahi', '#17417f')
    site.sign(0.4, -13.5, 'Zwoate Stammstrecke', 'Bald fertig', '#a3202b')
    site.sign(0.49, 13.5, 'Radlweg', 'Mir war’n zerst da', '#a3202b')
    site.sign(0.745, 13.5, 'Viktualienmarkt', 'Ned olanga!', '#2f6b34')
    site.sign(0.845, -13.5, 'Mietwohnung', '14 m², Vormerkliste bis 2061', '#17417f')
    site.crowd([0, 1, 2, 3, 4, 5].map(folk), [[0.96, 1.05, 9], [0.32, 0.39, 5], [0.41, 0.44, 3], [0.755, 0.83, 6]])

    const park = (x: number, z: number) => Math.hypot(x, z) < 285
    site.scatter(chestnut(), site.beside(many(46), FENCE + 8, 60, (x, z) => park(x, z) && z > 20).map((p): Spot3 => [...p, 0.9 + rnd() * 0.5, rnd() * 6]))
    site.scatter(spruce(), site.beside(many(130), FENCE + 24, 110, park).map((p): Spot3 => [...p, 1.1 + rnd(), rnd() * 6]))
  },
}
