// The A13 on the first Saturday of the holidays: toll gates, the Europabrücke, the jam, the base tunnel.
import * as THREE from 'three'
import { blots, strands } from '../grounds'
import { lump } from '../falling'
import { box, canvasTex, cone, cyl, DISPLAY, G, GLOW, L, M, S, shape, slab, smooth, sph, type Spot3, TAU, TEX, torus } from '../kit'
import { C } from '../models'
import { church, folk, hayBale, house, signTex, spruce } from '../props'
import { FENCE, type MapLook } from '../world'

const glass = S('#2c3a4a'), tyre = S('#1f1f24'), chrome = S('#c4c9ce'), concrete = S('#b9b6ae'), rust = S('#8d5b3c')
const LR = [-1, 1]

/** A shape seen from the side, `w` metres wide: x is forward, y is up. */
const hull = (g: THREE.Object3D, m: THREE.Material, w: number, pts: [number, number][]) => M(g, slab(shape(pts), w), m, [w / 2, 0, 0], [0, -Math.PI / 2, 0])
/** A holiday car, 4.2 m long, looking along +z. */
function car(paint: string, { estate = true, box: roof = '', bikes = false, luggage = false } = {}) {
  const g = G(), p = S(paint), back = estate ? -1.95 : -1.15
  hull(g, p, 1.86, [[-2.1, 0.42], [2.05, 0.42], [2.1, 0.72], [1.9, 0.9], [0.95, 0.98], [-2.05, 1], [-2.1, 0.8]])
  hull(g, glass, 1.62, [[1, 0.95], [0.2, 1.5], [back + 0.1, 1.5], [back, 0.95]])
  hull(g, p, 1.5, [[0.3, 1.46], [0.1, 1.58], [back + 0.35, 1.58], [back + 0.08, 1.46]])
  for (const z of estate ? [0.1, -0.9, -1.85] : [0, -1]) M(g, box(1.66, 0.56, 0.12), p, [0, 1.24, z])
  for (const s of LR) {
    for (const z of [1.3, -1.3]) M(g, cyl(0.36, 0.36, 0.24, 9), tyre, [s * 0.84, 0.36, z], [0, 0, Math.PI / 2]), M(g, cyl(0.18, 0.18, 0.26, 6), chrome, [s * 0.85, 0.36, z], [0, 0, Math.PI / 2])
    M(g, box(0.34, 0.18, 0.08), S('#fff6d8'), [s * 0.68, 0.76, 2.06])
    // Standing in a jam means standing on the brake.
    M(g, box(0.34, 0.2, 0.08), GLOW('#ff3322'), [s * 0.7, 0.82, -2.1])
  }
  M(g, box(0.6, 0.16, 0.05), C.white, [0, 0.55, -2.12])
  if (roof) hull(g, S(roof), 1.1, [[0.75, 1.64], [0.4, 2.02], [-1.6, 2.02], [-1.7, 1.64]])
  if (luggage) for (const [x, z, h, c] of [[-0.4, 0, 0.4, '#8a5a2e'], [0.35, -0.1, 0.55, '#2f6b9a'], [-0.3, -0.85, 0.5, '#b3232f'], [0.4, -0.9, 0.36, '#d9a765']] as const) M(g, box(0.7, h, 0.75), S(c), [x, 1.56 + h / 2, z])
  if (bikes) for (const y of [0.9, 1.2]) for (const x of [-0.5, 0.5]) M(g, torus(0.33, 0.045, 4, 10), C.black, [x, y, -2.25 - (y - 0.9) * 0.4])
  return g
}
function camper() {
  const g = G(), white = S('#f4f1e8')
  hull(g, white, 1.9, [[-2.05, 0.5], [2, 0.5], [2.1, 0.95], [1.75, 1.2], [1.3, 1.9], [1.35, 2.45], [-2, 2.45], [-2.08, 2.3]])
  M(g, box(1.6, 0.66, 0.08), glass, [0, 1.56, 1.6], [-0.55, 0, 0])
  for (const s of LR) {
    M(g, box(0.05, 0.55, 1.1), glass, [s * 0.94, 1.8, -0.6])
    M(g, box(0.05, 0.14, 3.4), C.blue, [s * 0.94, 1.2, -0.3])
    M(g, box(0.05, 0.08, 3.4), C.red, [s * 0.94, 1.05, -0.3])
    for (const z of [1.3, -1.3]) M(g, cyl(0.36, 0.36, 0.24, 9), tyre, [s * 0.84, 0.36, z], [0, 0, Math.PI / 2])
    M(g, box(0.2, 0.34, 0.08), GLOW('#ff3322'), [s * 0.78, 0.9, -2.08])
  }
  M(g, box(1.1, 0.7, 0.05), glass, [0, 1.9, -2.08])
  return g
}
function lorry(tarp: string, name: string) {
  const g = G(), t = S(tarp)
  M(g, box(2.5, 2.9, 10), t, [0, 2.65, -1.8])
  M(g, box(2.4, 0.4, 10), C.iron, [0, 1, -1.8])
  hull(g, S('#e8e4da'), 2.4, [[3.55, 0.6], [5.65, 0.6], [5.7, 1.7], [5.4, 3.1], [3.55, 3.4]])
  M(g, box(2.1, 1, 0.1), glass, [0, 2.35, 5.58], [-0.2, 0, 0])
  for (const s of LR) for (const z of [4.6, 0.6, -3.6, -5]) M(g, cyl(0.52, 0.52, 0.4, 9), tyre, [s * 1.05, 0.52, z], [0, 0, Math.PI / 2])
  const face = TEX(signTex(name, '', tarp, 1024, 256))
  for (const s of LR) M(g, new THREE.PlaneGeometry(9, 2.2), face, [s * 1.27, 2.7, -1.8], [0, (s * Math.PI) / 2, 0])
  M(g, box(2.4, 0.3, 0.1), GLOW('#ff3322'), [0, 1.15, -6.85])
  return g
}

/** On the way to the loo, and not happy: sun hat, loud shirt, socks in sandals. */
function tourist(arm = 1, near = false) {
  const [n, k] = near ? [14, 10] : [7, 5], g = G(), skin = S('#f0a488'), shirt = S('#2f9fb0')
  for (const x of LR) {
    M(g, box(0.24, 0.12, 0.5), C.leather, [x * 0.22, 0.06, 0.06])
    M(g, cyl(0.12, 0.12, 0.46, 5), C.white, [x * 0.22, 0.32, 0])
    M(g, cyl(0.12, 0.11, 0.3, 5), skin, [x * 0.22, 0.62, 0])
    M(g, cyl(0.24, 0.22, 0.42, 6), S('#d9c48f'), [x * 0.2, 0.92, 0])
  }
  M(g, sph(0.55, n, k), shirt, [0, 1.5, 0.06], [0, 0, 0], [0.95, 1.05, 0.9])
  for (let i = 0; i < (near ? 14 : 5); i++) {
    const a = i * 2.4, y = 1.18 + (i % 4) * 0.2, r = 0.53 * Math.sqrt(Math.max(0.1, 1 - ((y - 1.5) / 0.58) ** 2))
    M(g, sph(0.1, 4, 3), i % 2 ? C.gold : C.red, [Math.cos(a) * r, y, 0.06 + Math.sin(a) * r * 0.92])
  }
  M(g, box(0.3, 0.22, 0.16), C.black, [0, 1.42, 0.6])
  M(g, cyl(0.08, 0.09, 0.12, 6), C.iron, [0, 1.42, 0.72], [Math.PI / 2, 0, 0])
  M(g, sph(0.33, n, k), skin, [0, 2.3, 0.04])
  M(g, box(0.2, 0.1, 0.08), S('#8d2f2a'), [0, 2.17, 0.34])
  for (const x of LR) M(g, box(0.18, 0.05, 0.05), C.black, [x * 0.13, 2.45, 0.32], [0, 0, x * 0.45]), M(g, sph(0.05, 4, 3), C.black, [x * 0.12, 2.35, 0.33])
  M(g, cyl(0.5, 0.52, 0.05, n), S('#f2ead2'), [0, 2.52, 0.02])
  M(g, cyl(0.24, 0.3, 0.24, n), S('#f2ead2'), [0, 2.65, 0.02])
  M(g, cyl(0.31, 0.31, 0.07, n), C.red, [0, 2.58, 0.02])
  // One fist up, one on the hip.
  M(g, cyl(0.1, 0.12, 0.7, 5), skin, [arm * 0.62, 2.05, 0.12], [0.2, 0, -arm * 0.35])
  M(g, sph(0.17, 5, 4), skin, [arm * 0.74, 2.45, 0.2])
  M(g, cyl(0.1, 0.12, 0.6, 5), skin, [-arm * 0.6, 1.5, 0.1], [0, 0, -arm * 0.7])
  return g
}
function apple() {
  const g = G()
  M(g, sph(1.45, 18, 12), S('#c8242c'), [0, 0, 0], [0, 0, 0], [1.02, 0.94, 1.02])
  M(g, sph(0.9, 12, 8), S('#e3b53a'), [0.7, 0.3, 0.55])
  M(g, cyl(0.08, 0.06, 0.9, 6), C.dark, [0, 1.5, 0], [0.2, 0, 0.2])
  M(g, sph(0.4, 8, 5), C.leaf, [0.45, 1.6, 0], [0, 0, 0.4], [1, 0.2, 0.5])
  M(g, sph(0.3, 10, 6), C.white, [-1.15, 0.2, 0.75], [0, 0, 0], [0.5, 1, 1])
  return g
}
/** Overhead sign; `led` is what the matrix board next to it says. */
function gantry(text: string, sub: string, led: string) {
  const g = G(), W = FENCE + 1.8
  for (const s of LR) M(g, box(0.55, 9.6, 0.55), chrome, [s * W, 4.8, 0]), M(g, box(1.3, 0.5, 1.3), concrete, [s * W, 0.25, 0])
  for (const y of [8.1, 9.4]) M(g, box(W * 2, 0.24, 0.24), chrome, [0, y, 0])
  for (let i = 0; i < 14; i++) M(g, box(0.12, 1.75, 0.12), chrome, [(i / 13 - 0.5) * W * 1.95, 8.75, 0], [0, 0, i % 2 ? 0.75 : -0.75])
  M(g, box(12.2, 3.2, 0.2), C.white, [3.2, 8.7, -0.25])
  M(g, new THREE.PlaneGeometry(12, 3), TEX(signTex(text, sub, '#1a56a8', 1024, 256)), [3.2, 8.7, -0.37], [0, Math.PI, 0])
  M(g, box(6, 3, 0.4), C.black, [-6.4, 8.7, -0.2])
  const board = canvasTex(256, 128, (x) => {
    x.fillStyle = '#101010'
    x.fillRect(0, 0, 256, 128)
    x.fillStyle = '#ffb52e'
    x.textAlign = 'center'
    x.textBaseline = 'middle'
    let size = 78
    x.font = `800 ${size}px ${DISPLAY}`
    size *= Math.min(1, 220 / x.measureText(led).width)
    x.font = `800 ${size}px ${DISPLAY}`
    x.fillText(led, 128, 66)
  })
  M(g, new THREE.PlaneGeometry(5.6, 2.7), new THREE.MeshBasicMaterial({ map: board }), [-6.4, 8.7, -0.42], [0, Math.PI, 0])
  return g
}
function inn() {
  const g = house(15, 8, 11, S('#f3e6c8'))
  M(g, box(9, 0.3, 5), C.red, [0, 3.2, 7.6])
  for (const x of [-4, 4]) M(g, cyl(0.14, 0.14, 3.2, 6), C.white, [x, 1.6, 9.7])
  M(g, new THREE.PlaneGeometry(8, 1.6), TEX(signTex('Raststätte', 'WC 1 Euro, Schnitzel 24 Euro', '#a3202b', 1024, 205)), [0, 4.4, 6.6])
  return g
}
/** The drill that made the tunnel. */
function drill() {
  const g = G()
  M(g, cyl(4.6, 4.6, 9, 24), S('#d8dadc'), [0, 4.7, -4.6], [Math.PI / 2, 0, 0])
  M(g, cyl(4.75, 4.75, 0.9, 24), S('#c23b2a'), [0, 4.7, 0], [Math.PI / 2, 0, 0])
  for (let i = 0; i < 6; i++) M(g, box(0.8, 9, 0.5), S('#f0b429'), [0, 4.7, 0.5], [0, 0, (i / 6) * Math.PI])
  for (let i = 0; i < 22; i++) M(g, cyl(0.42, 0.42, 0.35, 8), C.iron, [Math.cos(i * 2.4) * (0.6 + (i / 22) * 3.7), 4.7 + Math.sin(i * 2.4) * (0.6 + (i / 22) * 3.7), 0.85], [Math.PI / 2, 0, 0])
  for (const s of LR) M(g, box(1.1, 1.4, 9), rust, [s * 3.1, 0.6, -4.6])
  return g
}
/** Somebody in orange, pushing down the plunger. */
function blaster() {
  const g = G(), orange = S('#f07a1e')
  for (const x of LR) M(g, cyl(0.17, 0.17, 0.8, 7), orange, [x * 0.2, 0.4, 0]), M(g, cyl(0.1, 0.12, 0.75, 6), orange, [x * 0.4, 1.35, 0.3], [-0.9, 0, 0])
  M(g, sph(0.45, 10, 8), orange, [0, 1.25, 0], [0.2, 0, 0], [0.9, 1.15, 0.8])
  M(g, box(0.8, 0.1, 0.75), S('#e9f26a'), [0, 1.25, 0])
  M(g, sph(0.3, 10, 8), C.skin, [0, 2, 0.1])
  M(g, new THREE.SphereGeometry(0.36, 12, 6, 0, TAU, 0, Math.PI / 2), C.gold, [0, 2.05, 0.1])
  M(g, box(0.7, 0.6, 0.6), C.wood, [0, 0.3, 0.85])
  M(g, cyl(0.05, 0.05, 0.6, 5), C.iron, [0, 0.8, 0.85])
  M(g, cyl(0.06, 0.06, 0.8, 5), C.black, [0, 1.1, 0.85], [0, 0, Math.PI / 2])
  return g
}
function boulder(r: number) {
  const g = G()
  M(g, new THREE.DodecahedronGeometry(r), L('#8d9096'), [0, r * 0.5, 0], [r, 0.4, 0.2], [1.2, 0.8, 1])
  M(g, new THREE.DodecahedronGeometry(r * 0.6), L('#7b7f86'), [r * 0.9, r * 0.3, r * 0.4], [0.4, r, 0.2])
  return g
}
/** Chairs out, cool box open: they have been here a while. */
function picnic() {
  const g = G()
  for (const s of LR) {
    const c = G(g, [s * 1.3, 0, 0], [0, -s * 0.5, 0])
    M(c, box(0.8, 0.08, 0.8), S('#3f78c9'), [0, 0.6, 0])
    M(c, box(0.8, 0.9, 0.08), S('#3f78c9'), [0, 1.05, -0.42], [-0.2, 0, 0])
    for (const x of LR) M(c, cyl(0.04, 0.04, 0.9, 5), chrome, [x * 0.36, 0.35, 0], [0.7, 0, 0])
  }
  M(g, box(0.9, 0.55, 0.6), C.red, [0, 0.3, 0.7])
  M(g, box(0.92, 0.1, 0.62), C.white, [0, 0.62, 0.7])
  M(g, cyl(0.05, 0.05, 2.7, 5), C.white, [0, 1.35, -0.6])
  M(g, new THREE.ConeGeometry(1.9, 0.7, 8, 1, true), S('#f0b429', true), [0, 2.7, -0.6])
  return g
}
function crane() {
  const g = G(), yellow = S('#f0b429')
  for (const x of LR) for (const z of LR) M(g, box(0.3, 58, 0.3), yellow, [x, 29, z])
  for (let i = 0; i < 26; i++) for (const s of LR) M(g, box(0.16, 2.9, 0.16), yellow, [s, 1.6 + i * 2.2, 0], [i % 2 ? 0.8 : -0.8, 0, 0]), M(g, box(0.16, 2.9, 0.16), yellow, [0, 1.6 + i * 2.2, s], [0, 0, i % 2 ? 0.8 : -0.8])
  M(g, box(1.2, 1.2, 40), yellow, [0, 57, 12])
  M(g, box(2.4, 2.6, 4), concrete, [0, 56.4, -9])
  M(g, box(2, 2.2, 2), C.white, [0, 55.4, 2.4])
  M(g, cyl(0.06, 0.06, 13, 4), C.black, [0, 50, 26])
  M(g, box(5, 0.5, 1.2), rust, [0, 43.4, 26])
  return g
}
function cone3() {
  const g = G()
  M(g, box(0.6, 0.08, 0.6), C.black, [0, 0.04, 0])
  M(g, cone(0.24, 0.85, 9), S('#f0641e'), [0, 0.5, 0])
  M(g, cyl(0.13, 0.17, 0.16, 9), C.white, [0, 0.55, 0])
  return g
}

export const brenner: MapLook = {
  sky: [[0, '#2a78c4'], [0.45, '#7db6e2'], [0.7, '#e9eee6']],
  fog: ['#d3e1e6', 200, 860],
  light: { sky: '#e4efff', ground: '#8f9a72', ambient: 1.85, sun: '#fff0cf', power: 3, from: [36, 62, -30] },
  land: { stripes: ['#74a64c', '#679b43'], dry: '#9fb163', rock: '#8f959b' },
  hills: (x, z) => smooth(205, 310, Math.hypot(x, z)) * 46 + Math.sin(x * 0.031) * Math.cos(z * 0.037) * 3 - smooth(70, 20, Math.abs(x)) * smooth(60, 100, z) * smooth(225, 190, z) * 4,
  shore: 30,
  lakes: [{ x: 0, z: 128, rx: 10, rz: 46, up: 1.3, color: '#5fb3b0' }],
  peaks: { top: '#ffffff', rock: '#8a98ad', foot: '#5f8a63', snowline: 0.5 },
  bridge: { deck: '#c5c1b6', pillar: '#b4b0a5', every: 48 },
  road: {
    base: '#5d6066', rut: '20,20,24', pebbles: [], verge: '#a8a79c', kerb: ['#f4efe2', '#c23b2a'], rail: '#c4c9ce', post: '#8f959b', planks: ['#f0b429', '#2b2b30'],
    paint(x, w, h) {
      blots('#5d6066', ['rgba(30,30,36,.05)', 'rgba(255,255,255,.03)', 'rgba(20,20,24,.06)'], 46, 0.12, 12)(x, w, h)
      x.fillStyle = '#f3f0e4'
      for (const u of [0.035, 0.95]) x.fillRect(u * w, 0, 0.018 * w, h)
      for (const u of [0.33, 0.66]) x.fillRect(u * w - 4, 0.05 * h, 0.016 * w, 0.42 * h)
    },
  },
  banner: { front: 'A13 Brennerautobahn', back: 'Nie wieder Österreich-Urlaub!', bg: '#1a56a8', frame: '#c4c9ce' },
  soft: { paint: blots('#8f897c', ['#6f6a60', '#b5ae9e', '#57534b', '#cfc8b6'], 260, 0.018, 9), dust: '#a39c8c' },
  wild: strands('#7ba64f', ['#92ba5f', '#668f3d', '#a9c97a'], 300, 0.08, 4),
  pit: { wall: '#9a968b', says: 'Ab ins Wipptal!', splash: ['#8fb35a', '#cfe0a0'] },
  roller: { build: apple, says: 'Südtiroler Äpfel, Klasse eins' },
  jam: {
    cars: () => [car('#b9bec4', { box: '#2b2b30', bikes: true }), car('#8f2430', { luggage: true }), camper(), car('#e6e2d4', { estate: false, luggage: true }), car('#2f5f8f', { box: '#e8e4da' }), car('#d9b23a', { estate: false }), car('#3f5f4a', { bikes: true })],
    opens: 'Rettungsgasse!',
    says: 'Nie wieder Österreich-Urlaub!',
  },
  toll: { sign: ['Mautstelle Schönberg', 'Pickerl ned vergessen'], says: 'Ohne Pickerl? 120 Euro!' },
  blast: { rock: '#7f838b', says: 'Sprengts euch weg!', shut: 'Erst wird gesprengt' },
  dust: '#bdbab0',
  strike: { build: () => lump('#8b8a90', 1.6), falls: true, color: '#ff8a2b', says: 'Steinschlag, wia bstellt', burst: ['#8b8a90', '#5f5d64'] },
  crosser: { build: () => tourist(1, true), voice: 'preiss', says: 'Scheiß Ösiland!' },

  decor(site) {
    const { rnd, many, track } = site, m = (metres: number) => metres / track.len
    site.place(gantry('Innsbruck Süd', 'Gegenrichtung ist auch zu', 'A13'), 0.985, 0)
    site.place(gantry('Europabrücke', 'Links Baustelle, rechts der Rest', 'WIND'), 0.106, 0)
    site.place(gantry('Brenner 2 km', 'Voraussichtlich 4 Stunden', 'STAU'), 0.268, 0)
    site.place(gantry('Italia', 'Caffè 1,20 Euro', 'CIAO'), 0.534, 0)
    site.sign(0.035, 13.5, 'Pickerl', '9,90 Euro. Ned mitm Kaugummi', '#1c6b3a')
    site.sign(0.255, 13.5, 'Umleitung', 'Gibt’s ned', '#a3202b')
    site.sign(0.272, -13.5, 'Alte Brennerstraße', 'Des weiß jedes Navi', '#17417f')
    site.sign(0.4, 13.5, 'Blockabfertigung', 'Heit no? Schau ma moi', '#a3202b')
    site.sign(0.61, 13.5, 'Wipptal', 'Schee, wenn ma’s sieht', '#2f6b34')
    site.sign(0.785, -13.5, 'Obst aus Südtirol', 'Kommt entgegen', '#a3202b')
    site.sign(0.935, 13.5, 'WC', 'Da müssen’s alle hin', '#17417f')

    // The tunnel, and everybody who is still building it.
    site.tube(0.438, 0.495, { lat: -24, wall: S('#6c6a6e'), shell: L('#83868d'), lamps: '#ffe9b0', high: 8.4 })
    const board = G()
    M(board, box(9, 2.2, 0.3), C.white, [0, 0, 0])
    M(board, new THREE.PlaneGeometry(8.7, 2), TEX(signTex('Basistunnel', 'Fertig 2032, vielleicht', '#1a56a8', 1024, 235)), [0, 0, -0.17], [0, Math.PI, 0])
    site.placeAt(board, 0.438 - m(1.6), -track.branchAt(0.438 * track.len)!.mid, 0, 10.8)
    site.place(drill(), 0.43, -21, Math.PI)
    site.placeAt(blaster(), 0.4345, -15.6, Math.PI)
    site.scatter(boulder(2.4), site.row([[0.44, -4, 1.3], [0.447, -9, 1.6], [0.456, -5, 1.2, 1], [0.466, -8, 1.7, 2], [0.478, -5, 1.4], [0.488, -9, 1.5, 3], [0.497, -5, 1.1]].map(([f, d, s, y]) => [f, d - FENCE, s, y ?? 0])))

    // Works on the old bridge.
    site.scatter(cone3(), site.row(Array.from({ length: 9 }, (_, i) => [0.114 + i * 0.0012, -FENCE - 0.9])))
    site.place(crane(), 0.17, -FENCE - 12, 0.4)

    // Everyone who has given up waiting.
    const isle = (f: number, more = 0): Spot3 => {
      const b = track.branchAt(f * track.len)!, p = site.at(f, (b.fork.side * (b.island![0] + b.island![1])) / 2 + more)
      return [p.x, p.y, p.z, 1, Math.atan2(p.tx, p.tz) + rnd() * 6]
    }
    site.scatter(picnic(), [0.312, 0.327, 0.345].map((f) => isle(f)))
    site.scatter(tourist(-1), [0.316, 0.322, 0.332, 0.34, 0.352, 0.356].map((f) => isle(f, rnd() - 0.5)), { hop: true })
    site.crowd([tourist(1), tourist(-1)], [[0.3, 0.37, 9], [0.035, 0.08, 5], [0.93, 0.98, 6], [0.24, 0.27, 5]])
    site.crowd([0, 1, 2, 3].map(folk), [[0.6, 0.64, 3], [0.67, 0.72, 4], [0.76, 0.9, 5]])

    // Lorries waiting for Monday.
    const firms: [string, string][] = [['#1f5fae', 'Knödel Express'], ['#a3202b', 'Speck & Söhne'], ['#2f6b34', 'Brezn Logistik'], ['#d98a1e', 'Pasta Veloce']]
    firms.forEach(([c, n], i) => site.scatter(lorry(c, n), site.row([[0.952 + i * 0.0072, 14.6, 1], [0.0085 + i * 0.0072, 14.6, 1], ...(i < 3 ? [[0.241 + i * 0.0072, 14.8, 1] as [number, number, number]] : [])])))

    site.stand(inn(), 0, 172, Math.PI)
    site.place(church(), 0.345, -22, -Math.PI / 2)
    const homes = [['#f3e6c8', 9], ['#e9d3b4', 8], ['#f7efe0', 10]] as const
    const list = homes.map(([c, w]) => ({ o: house(w, 6.4, 8, S(c)), w: w + 1, d: 9 }))
    site.street(list, 0.285, 0.33, { sides: [-1], gap: 3 })
    site.street(list, 0.355, 0.385, { sides: [-1], gap: 3 })
    site.street(list, 0.6, 0.64, { sides: [-1, 1], gap: 6, back: 4 })
    site.street(list, 0.75, 0.8, { gap: 8, back: 4 })
    const hut = G()
    M(hut, slab(shape([[-2.2, 0], [2.2, 0], [2.2, 2.4], [0, 4], [-2.2, 2.4]]), 3.4), C.dark, [0, 0, -1.7])
    site.scatter(hut, site.beside(8, FENCE + 14, 60).map((p): Spot3 => [...p, 1, rnd() * 6]))

    site.scatter(boulder(1.6), site.beside(many(46), FENCE + 3, 40).map((p): Spot3 => [...p, 0.5 + rnd(), rnd() * 6]))
    site.scatter(spruce(), site.beside(many(430), FENCE + 6, 95, (x, z) => Math.hypot(x, z) < 300 && Math.sin(x * 0.034 + 1) + Math.cos(z * 0.039) > -0.6).map((p): Spot3 => [...p, 1.1 + rnd() * 1.2, rnd() * 6]))
    site.scatter(hayBale(), site.beside(14, FENCE + 3, FENCE + 20).map((p): Spot3 => [...p, 1, rnd() * 6]))
  },
}
