// The dungeon of Gottkönig Maggus: black stone, lava of sweet mustard, Nürnberger on skewers,
// and on every wall a decree. All of it a joke about power and Bratwurst.
import * as THREE from 'three'
import { FIGURES } from '../figures'
import { blots } from '../grounds'
import { bake, box, canvasTex, cone, cyl, G, GLOW, L, M, rbox, S, shape, slab, smooth, sph, type Spot3, TAU, TEX, torus, tube } from '../kit'
import { C } from '../models'
import { rauten, signTex } from '../props'
import { halos, stars } from '../sky'
import { FENCE, type MapLook, type Site } from '../world'

const LR = [-1, 1], rock = L('#4a3b45'), rock2 = L('#3b2e38'), brick = S('#53434e'), iron = S('#2c2a33'), royal = S('#5b2a86'), sausage = S('#a4562a'), char = S('#4f2410'), bun = S('#dba552'), MUSTARD = '#ffab1c', LAVA = GLOW(MUSTARD)

/** Bubbling, with a skin on it. */
const mustard = blots('#f08a12', ['#ffb52e', '#ffd35a', '#e06a0c', '#ffc23c', '#c9540a'], 150, 0.06, 7)

/** One Nürnberger along z, grill marks on it. */
function nuernberger(r: number, long: number) {
  const g = G()
  M(g, tube([[0, 0, -long / 2], [0, r * 0.35, -long / 6], [0, r * 0.35, long / 6], [0, 0, long / 2]], r, 8), sausage)
  for (const s of LR) M(g, sph(r * 0.98, 7, 5), sausage, [0, 0, (s * long) / 2])
  for (let i = 0; i < 4; i++) M(g, torus(r * 1.01, r * 0.09, 4, 9), char, [0, r * 0.25, (i / 3 - 0.5) * long * 0.7], [0, 0.35, 0])
  return g
}
function skewer(r: number) {
  const g = G(), n = 3, long = (r - 0.7) / n
  M(g, cyl(0.09, 0.09, r + 0.3, 5), iron, [0, 0.95, r / 2], [Math.PI / 2, 0, 0])
  for (let i = 0; i < n; i++) {
    const w = nuernberger(0.5, long - 0.75)
    w.position.set(0, 0.9, 0.8 + (i + 0.5) * long)
    g.add(w)
  }
  M(g, cone(0.22, 0.6, 6), LAVA, [0, 0.95, r + 0.35], [Math.PI / 2, 0, 0])
  return g
}
function brazier() {
  const g = G()
  M(g, cyl(0.75, 1.05, 1.9, 8), rock2, [0, 0.9, 0])
  M(g, cyl(1.15, 0.7, 0.7, 9), iron, [0, 2.1, 0])
  M(g, cone(0.8, 1.9, 7), GLOW('#ff7a1f'), [0, 3.1, 0])
  M(g, cone(0.42, 1.3, 6), GLOW('#ffe08a'), [0, 2.9, 0])
  return g
}
/** Rubber stamp the size of a car, its verdict on the front. */
function stamp(i: number) {
  const g = G(), [text, bg] = [['Abgelehnt', '#a3202b'], ['Genehmigt', '#2f6b34'], ['Wiedervorlage', '#17417f']][i % 3]
  M(g, box(4.4, 0.6, 4.6), S('#8f1f2a'), [0, 0.3, 0])
  M(g, rbox(4.2, 1.9, 4.4, 0.25), C.wood, [0, 1.5, 0])
  M(g, new THREE.PlaneGeometry(3.9, 1.3), TEX(signTex(text, '', bg, 512, 170)), [0, 1.55, -2.26], [0, Math.PI, 0])
  M(g, cyl(0.7, 1.4, 1.4, 12), C.dark, [0, 3, 0])
  M(g, sph(1, 11, 8), C.wood, [0, 4, 0])
  return g
}
/** A grate of the big grill. */
function grate(w: number, long: number) {
  const g = G()
  M(g, box(w, 0.2, long), S('#6d6470'), [0, -0.12, 0])
  for (let i = 0; i < 6; i++) M(g, box(0.24, 0.1, long - 0.2), i % 2 ? iron : S('#918894'), [((i + 0.5) / 6 - 0.5) * w, -0.02, 0])
  for (const s of LR) M(g, box(w, 0.14, 0.3), iron, [0, 0, (s * (long - 0.3)) / 2])
  return g
}
/** Drei im Weggla, on two chains. */
function weggla() {
  const g = G()
  for (const x of LR) M(g, tube([[0, 0, 0], [x * 0.9, -9.8, 0]], 0.07, 4), iron)
  M(g, sph(1.75, 14, 9), bun, [0, -11.9, 0], [0, 0, 0], [1.05, 0.62, 0.95])
  M(g, sph(1.7, 14, 9), S('#eab968'), [0, -10.7, 0], [0, 0, 0], [1.05, 0.6, 0.95])
  for (let i = 0; i < 3; i++) {
    const w = nuernberger(0.36, 3.7)
    w.position.set((i - 1) * 0.82, -11.3 + (i === 1 ? 0.18 : 0), 0)
    g.add(w)
  }
  M(g, tube([[-1.3, -11.05, -1.2], [-0.4, -10.95, -1.6], [0.5, -11.05, -1.55], [1.3, -10.95, -1.2]], 0.16, 10), LAVA)
  return g
}
/** The king himself, `s` times as large as life. */
function maggus(s: number) {
  const { g, h } = FIGURES.maggus(), o = G()
  // Statues don't look around.
  g.traverse((x) => void delete x.userData.live)
  h.userData = {}
  g.scale.setScalar(s)
  o.add(g)
  return o
}
/** Just the head, eyes alight. */
function face(s: number) {
  const { h } = FIGURES.maggus(), o = G()
  h.userData = {}
  h.position.set(0, 0, 0)
  h.scale.setScalar(s)
  for (const x of LR) M(h, sph(0.075, 8, 6), GLOW('#ff3b1e'), [x * 0.15, 0.07, 0.43])
  o.add(h)
  return o
}
function tower(r: number, h: number, lit = true) {
  const g = G()
  M(g, cyl(r, r * 1.15, h, 9), rock, [0, h / 2 - 2, 0])
  M(g, cyl(r * 1.3, r, r * 0.6, 9), rock2, [0, h - 2, 0])
  for (let i = 0; i < 9; i++) M(g, box(r * 0.42, r * 0.45, r * 0.3), rock, [Math.sin((i / 9) * TAU) * r * 1.18, h - 2 + r * 0.5, Math.cos((i / 9) * TAU) * r * 1.18], [0, (i / 9) * TAU, 0])
  M(g, cone(r * 1.05, r * 2.6, 9), S(i9(h) ? '#1f4f9e' : '#5b2a86'), [0, h - 2 + r * 1.6, 0])
  M(g, sph(r * 0.14, 6, 5), C.gold, [0, h - 2 + r * 2.95, 0])
  if (lit) for (let y = 5; y < h - 5; y += 7) for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + y
    M(g, box(r * 0.22, r * 0.5, 0.3), LAVA, [Math.sin(a) * r * 1.06, y, Math.cos(a) * r * 1.06], [0, a, 0])
  }
  return g
}
const i9 = (h: number) => Math.round(h) % 2 === 0
/** Piece of castle wall, front along +z. */
function wall(w: number, h: number) {
  const g = G()
  M(g, box(w, h + 3, 3), rock, [0, h / 2 - 1.5, 0])
  for (let i = 0; i < w / 3; i++) M(g, box(1.7, 1.6, 3.2), rock2, [(i + 0.5) * 3 - w / 2, h + 0.7, 0])
  for (const x of LR) M(g, box(1, 2.6, 0.2), LAVA, [x * w * 0.28, h * 0.6, 1.52]), M(g, box(1.7, 0.4, 0.5), rock2, [x * w * 0.28, h * 0.6 - 1.6, 1.6])
  M(g, new THREE.PlaneGeometry(2.6, h * 0.62), TEX(rauten([1, 2, 1])), [0, h * 0.55, 1.56])
  return g
}
/** The way in: his own head, and teeth above your own. */
function mouth() {
  const g = G(), W = FENCE + 1
  for (const s of LR) {
    M(g, box(8, 22, 8), rock, [s * (W + 4), 9, 0])
    const t = tower(3.4, 30)
    t.position.set(s * (W + 9), 0, 1)
    g.add(t)
    for (let i = 0; i < 3; i++) M(g, box(1.7, 1.6, 8.4), rock2, [s * (W + 1.2 + i * 2.8), 20.8, 0])
    M(g, new THREE.PlaneGeometry(4.4, 11), TEX(rauten([1, 2.5, 1])), [s * (W + 4), 10, -4.06], [0, Math.PI, 0])
  }
  M(g, box(W * 2 + 2, 8, 6), rock, [0, 14.5, 0])
  for (let i = 0; i < 9; i++) M(g, cone(0.95, 2.9 - Math.abs(i - 4) * 0.22, 5), S('#efe4cc'), [(i - 4) * 2.45, 9.4, -1.6], [Math.PI, 0, 0])
  const f = face(13)
  f.position.set(0, 21, -2.6)
  f.rotation.y = Math.PI
  g.add(f)
  return g
}
/** Where he sits. Every other seat in the country is a joke. */
function throne() {
  const g = G()
  for (let i = 0; i < 4; i++) M(g, box(40 - i * 6, 2.4, 30 - i * 5), i % 2 ? rock2 : rock, [0, 1.2 + i * 2.4, 0])
  M(g, box(20, 30, 3.6), royal, [0, 23, -8.4])
  M(g, box(22, 3, 4.4), C.gold, [0, 38.5, -8.4])
  for (const s of LR) {
    M(g, box(3, 30, 4.4), C.gold, [s * 10.4, 23, -8.4])
    M(g, cone(2.4, 6, 7), C.gold, [s * 10.4, 42.5, -8.4])
    M(g, box(4, 6, 14), C.gold, [s * 10.6, 12.6, -1])
    const w = nuernberger(1.5, 11)
    w.position.set(s * 10.6, 16.8, -1)
    g.add(w)
    const b = brazier()
    b.scale.setScalar(2.6)
    b.position.set(s * 17, 2.4, 11)
    g.add(b)
  }
  const him = maggus(12.5)
  him.position.set(0, 9.6, 0)
  g.add(him)
  M(g, box(26, 5, 0.6), C.dark, [0, 5.6, 15.6])
  M(g, new THREE.PlaneGeometry(25, 4.4), TEX(signTex('Mein Platz is in Bayern', 'und zwar genau do herobn', '#5b2a86', 1024, 180)), [0, 5.6, 15.95])
  return g
}
/** Bavaria One: a space programme with a face on it. */
function rocket() {
  const g = G(), white = S('#f3f1ea')
  M(g, cyl(2.3, 2.5, 17, 16), white, [0, 13, 0])
  M(g, cone(2.3, 5.4, 16), C.blue, [0, 24.2, 0])
  for (const y of [7, 18.5]) M(g, cyl(2.55, 2.55, 1.3, 16), C.blue, [0, y, 0])
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.78
    M(g, slab(shape([[0, 0], [2.6, -2.4], [2.6, 1.4], [0, 5]]), 0.3), C.blue, [Math.cos(a) * 2.3, 5.5, -Math.sin(a) * 2.3], [0, a, 0])
  }
  M(g, cyl(1.3, 2, 2, 12), iron, [0, 3.7, 0])
  M(g, cone(1.6, 3, 9), GLOW('#ff8a2b'), [0, 1.7, 0], [Math.PI, 0, 0])
  const f = face(3.1)
  f.position.set(0, 13.2, 1.7)
  g.add(f)
  for (const x of LR) for (const z of LR) M(g, box(0.5, 28, 0.5), S('#a3202b'), [x * 2 - 6.5, 12, z * 2])
  for (let y = 3; y < 26; y += 4) M(g, box(4.6, 0.4, 4.6), S('#a3202b'), [-6.5, y, 0])
  return g
}
/** Out, in, out, in. Only airing. */
function coolingTower() {
  const g = G(), pts: [number, number][] = [[13, 0], [10.4, 9], [8.6, 19], [8.4, 26], [9.6, 34]]
  M(g, new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 20), S('#8d8290', true))
  for (let i = 0; i < 4; i++) M(g, new THREE.IcosahedronGeometry(6 + i * 1.8, 1), L(['#8a6a76', '#75596a', '#64505f', '#54434f'][i]), [i * 3.4, 38 + i * 9, i * 1.5])
  M(g, new THREE.CircleGeometry(8.2, 16), LAVA, [0, 30, 0], [-Math.PI / 2, 0, 0])
  return g
}
function windmill() {
  const g = G(), white = S('#d8d3dc')
  M(g, cyl(0.5, 1, 40, 8), white, [0, 20, 0])
  for (let i = 0; i < 3; i++) M(g, box(1, 17, 0.3), white, [Math.sin((i / 3) * TAU) * 8.5, 40 + Math.cos((i / 3) * TAU) * 8.5, 1], [0, 0, -(i / 3) * TAU])
  M(g, sph(1.2, 9, 7), white, [0, 40, 0.8])
  return g
}
/** He hugged a tree once. There were cameras. */
function treeHug() {
  const g = G()
  M(g, cyl(1.1, 1.5, 9, 9), C.dark, [0, 4, 0])
  for (const [x, y, z, r] of [[0, 11, 0, 4], [2.6, 9.6, 0.8, 2.6], [-2.4, 9.8, -0.6, 2.8]]) M(g, new THREE.IcosahedronGeometry(r, 1), L('#3e5b32'), [x, y, z])
  const him = maggus(3.4)
  him.position.set(0, 0.4, 3.2)
  him.rotation.y = Math.PI
  g.add(him)
  return g
}
/** What he wore to Fasching. */
function dummy(kind: number) {
  const g = G(), [skin, coat] = [['#7fae3a', '#8a6a3a'], ['#c98f63', '#f3efe2'], ['#f1bf98', '#fbf7ea'], ['#f2d23c', '#fbfaf2'], ['#f1bf98', '#17417f']][kind % 5]
  M(g, cyl(0.7, 0.8, 0.3, 10), C.dark, [0, 0.15, 0])
  M(g, cone(0.75, 1.9, 10), S(coat), [0, 1.2, 0])
  M(g, sph(0.48, 10, 8), S(skin), [0, 2.4, 0])
  if (kind === 0) for (const x of LR) M(g, cone(0.12, 0.5, 6), S(skin), [x * 0.5, 2.75, 0], [0, 0, -x * 0.9])
  if (kind === 1) for (const x of LR) M(g, torus(0.15, 0.03, 4, 12), C.black, [x * 0.18, 2.45, 0.46])
  if (kind === 2) for (let i = 0; i < 6; i++) M(g, sph(0.25, 7, 5), S('#f5e2a0'), [Math.sin(i) * 0.38, 2.68, Math.cos(i) * 0.38 - 0.1])
  if (kind === 4) M(g, cyl(0.36, 0.3, 0.3, 7), C.gold, [0, 2.9, 0])
  return g
}
/** Palace guard: armour, halberd, and lunch on the shield. */
function guard() {
  const g = G(), steel = S('#6f7482')
  for (const x of LR) M(g, cyl(0.17, 0.2, 0.9, 7), steel, [x * 0.22, 0.45, 0]), M(g, sph(0.24, 7, 5), steel, [x * 0.52, 1.75, 0])
  M(g, cyl(0.5, 0.36, 1, 9), steel, [0, 1.35, 0])
  M(g, cyl(0.29, 0.33, 0.6, 9), steel, [0, 2.15, 0])
  M(g, box(0.42, 0.08, 0.06), GLOW('#ff5a1e'), [0, 2.2, 0.31])
  M(g, cone(0.1, 0.8, 6), royal, [0, 2.75, -0.05])
  M(g, cyl(0.05, 0.05, 3.6, 5), C.dark, [0.7, 1.8, 0.1])
  M(g, slab(shape([[0, 0], [0.55, 0.25], [0.55, 0.75], [0, 0.95]]), 0.06), S('#b9bfca'), [0.7, 2.7, 0.1])
  M(g, cyl(0.42, 0.42, 0.08, 12), C.blue, [-0.6, 1.3, 0.3], [Math.PI / 2, 0, 0])
  M(g, tube([[-0.8, 1.2, 0.38], [-0.6, 1.36, 0.4], [-0.4, 1.42, 0.38]], 0.08, 6), sausage)
  return g
}
function rib() {
  const g = G(), W = FENCE + 0.9
  for (const s of LR) M(g, box(1.2, 9.6, 1.6), brick, [s * W, 4.2, 0]), M(g, box(1.8, 0.8, 2.2), rock2, [s * W, 0.2, 0])
  M(g, slab(shape([[-W - 0.6, 0], [-W + 2.4, 1.6], [0, 3.8], [W - 2.4, 1.6], [W + 0.6, 0], [W + 0.6, 5.2], [-W - 0.6, 5.2]]), 1.5), brick, [0, 8.6, -0.75])
  M(g, sph(0.95, 9, 7), C.gold, [0, 12.6, -1], [0, 0, 0], [1, 1.2, 0.5])
  return g
}

/** Lava that glows, on top of the lakes. */
const LAKES = [{ x: 102, z: 124, rx: 44, rz: 30 }, { x: 68, z: -18, rx: 28, rz: 19 }, { x: -112, z: -84, rx: 62, rz: 56 }, { x: 96, z: -150, rx: 62, rz: 24 }]
function lava(site: Site) {
  const tex = canvasTex(256, 256, mustard, [6, 6]), m = new THREE.MeshBasicMaterial({ map: tex, fog: false })
  for (const l of LAKES) M(site.root, new THREE.CircleGeometry(1, 40), m, [l.x, site.ground(l.x, l.z) + 1.7, l.z], [-Math.PI / 2, 0, 0], [l.rx, l.rz, 1]).castShadow = false
  site.tick((t) => void tex.offset.set(Math.sin(t * 0.13) * 0.1, t * 0.012))
}

export const dungeon: MapLook = {
  sky: [[0, '#0d0710'], [0.42, '#2a0f1b'], [0.7, '#7a2414']],
  fog: ['#48202c', 110, 620],
  light: { sky: '#d9cdf5', ground: '#a0583a', ambient: 2.5, sun: '#ffc79a', power: 2.3, from: [-26, 52, 24] },
  land: { stripes: ['#43353c', '#3c2f37'], dry: '#54404a', rock: '#2d2229' },
  hills: (x, z) => smooth(255, 315, Math.hypot(x, z)) * 40 + Math.sin(x * 0.06) * Math.cos(z * 0.05) * 2.6,
  shore: 22,
  lakes: LAKES.map((l) => ({ ...l, up: 1.5, color: '#f08a12', dug: true })),
  peaks: { top: '#5a2a26', rock: '#2f2029', foot: '#251a22', snowline: 0.6 },
  bridge: { deck: '#53434e', pillar: '#43353f', every: 24 },
  road: { base: '#77707f', rut: '64,56,72', pebbles: ['#675f70', '#8a8292', '#59505f'], edge: '#ffb52e', verge: '#3f323a', kerb: ['#e8dcc6', '#5b2a86'], rail: '#8a7a3e', post: '#2c2a33', planks: ['#6b3f1d', '#82502a'] },
  banner: { front: 'Dungeon', back: 'Der Gottkönig war dagegen', bg: '#5b2a86', frame: '#4a3b45' },
  soft: { paint: blots('#e0a324', ['#f0bb3c', '#c98a14', '#f7d060', '#b87a10'], 200, 0.04, 6), dust: '#ffc23c' },
  wild: blots('#4c3b44', ['#5c4a54', '#3a2c34', '#6b5560', '#7a3a22'], 170, 0.05, 8),
  pit: { wall: '#3f3038', water: '#f79a17', glow: true, says: 'Obacht, mittelscharf!', splash: ['#ffb52e', '#ffe08a', '#e06a0c'] },
  hole: { inside: '#120a10', rim: '#ff8a2b' },
  roller: {
    build() {
      const g = G(), w = nuernberger(1.3, 3.2)
      w.rotation.y = Math.PI / 2
      g.add(w)
      return g
    },
    says: 'A Nürnberger. Nur ned so groß wia drhoam',
  },
  pendulum: { build: weggla, says: 'Drei im Weggla, oana im Gnack' },
  bar: { arm: skewer, hub: brazier, says: 'Frisch vom Rost!' },
  press: { build: stamp, frame: '#53434e', says: 'Abgelehnt!' },
  plates: { build: grate, pool: mustard, glow: '#ffd9a0' },
  launch: { says: 'Bavaria One, Start frei!', colors: ['#8fc7ff', '#1f5fae'] },
  dust: '#7a6670',
  crosser: { build: () => bake(guard()), voice: 'maggus', says: 'Des war d’ Palastwach!' },

  decor(site) {
    const { rnd, many, track } = site
    stars(site, 0.3)
    lava(site)
    const vow = '#5b2a86', red = '#a3202b', blue = '#17417f', green = '#2f6b34'
    site.sign(0.022, 13.5, 'Zutritt nur mit Foto', 'Der Gottkönig muss drauf sei', vow)
    site.sign(0.04, -13.5, 'Kreuzerlass', 'Hängt a im Verlies', blue)
    site.sign(0.068, 13.5, 'Vegan?', 'Verlies 3, unten links', green)
    site.sign(0.116, -13.5, 'Drei Weg, oa Meinung', 'Links Kuchl, rechts Gwand', vow)
    site.sign(0.262, 13.5, 'Kanzler?', 'Na. Außer ihr bettelts', vow)
    site.sign(0.29, -13.5, 'Grillrost', 'De Plattn san durch', red)
    site.sign(0.318, 13.5, 'Bavaria One', 'Mir fliagn zum Mond', blue)
    site.sign(0.42, 13.5, 'Atomkraft', 'Raus. Rein. Raus. Rein.', green)
    site.sign(0.476, -13.5, 'Rechts vor links', 'Ganz rechts werd zuagmacht', red)
    site.sign(0.528, 13.5, 'Genderverbot', 'Gottkönig*innen gibts ned', red)
    site.sign(0.63, -13.5, 'Drei im Weggla', 'A Franke regiert, a Franke grillt', vow)
    site.sign(0.742, 13.5, 'Länderfinanzausgleich', 'Mir zahln, ihr schauts', blue)
    site.sign(0.815, -13.5, 'Windradl: 10 H', 'Weiter weg. No weiter', green)
    site.sign(0.922, 13.5, 'Rettet die Bäum', 'Hob i erfundn', green)

    // The keep: gate, throne at the end of the hall, towers all around.
    site.place(mouth(), 0.1, 0)
    site.stand(throne(), 226, 226, Math.PI + 0.24)
    for (const f of [0.152, 0.164, 0.188, 0.212, 0.224]) site.place(rib(), f, 0)
    for (const [f, lat, r, h] of [[0.15, -14, 4, 34], [0.19, -15, 4.6, 45], [0.232, -14, 4, 32], [0.15, 16, 4, 36], [0.19, 18, 5, 52], [0.23, 16, 4, 33], [0.99, 18, 4, 30], [0.99, -18, 4, 27], [0.29, 26, 5, 40], [0.44, 24, 4, 30], [0.93, -26, 5, 44]]) site.place(tower(r, h), f, lat)
    site.tube(0.166, 0.196, { lat: -22, wall: S('#8a4a2a'), shell: rock, high: 8.6, lamps: MUSTARD })
    // Costumes behind the lane over the lava.
    for (let i = 0; i < 5; i++) {
      const o = dummy(i)
      o.scale.setScalar(1.5)
      site.place(o, 0.158 + i * 0.0065, FENCE + 1.5, Math.PI / 2)
    }
    site.sign(0.156, 13.6, 'Gwandkammer', 'Oger, Marilyn, Kini', vow)
    site.place(rocket(), 0.347, 24, Math.PI * 0.8)
    site.place(treeHug(), 0.934, 24, -Math.PI / 2)
    site.stand(coolingTower(), -200, 190)
    site.stand(coolingTower(), -160, 232)
    site.stand(windmill(), 40, 262, Math.PI)
    // Portrait after portrait.
    for (const [f, lat] of [[0.486, 17], [0.655, -17], [0.35, -18], [0.844, 20]]) {
      const o = G(), him = maggus(3)
      M(o, box(5, 3, 5), rock, [0, 1.2, 0])
      M(o, box(5.4, 0.5, 5.4), C.gold, [0, 2.8, 0])
      him.position.y = 3
      o.add(him)
      site.place(o, f, lat, Math.PI)
    }

    const models = [[14, 8], [9, 12]].map(([w, h]) => ({ o: wall(w, h), w, d: 3.4 }))
    for (const [a, b] of [[0.004, 0.09], [0.27, 0.35], [0.65, 0.678], [0.84, 0.915], [0.96, 0.995]]) site.street(models, a, b, { back: 3.4, gap: 1.2 })
    const lamps: [number, number][] = []
    for (let f = 0.006; f < 1; f += 0.02) if (!track.bridgeAt(f * track.len) && !track.crossAt(f * track.len, 6) && !track.rampAt(f * track.len)) lamps.push([f, 1.3 + FENCE], [f, -1.3 - FENCE])
    const spots = site.row(lamps), torch = G()
    M(torch, cyl(0.12, 0.17, 2.4, 6), iron, [0, 1.1, 0])
    M(torch, cyl(0.34, 0.18, 0.4, 7), iron, [0, 2.4, 0])
    M(torch, cone(0.3, 1, 6), GLOW('#ffa83c'), [0, 3, 0])
    site.scatter(torch, spots, { shadow: false })
    halos(site, spots.map(([x, y, z]): [number, number, number, number] => [x, y + 0.45, z, 4]))

    site.crowd([guard(), dummy(4)], [[0.965, 1.03, 9], [0.26, 0.285, 5], [0.48, 0.52, 6], [0.67, 0.7, 5]])
    const shard = G()
    M(shard, cone(1.4, 6, 5), rock2, [0, 2.4, 0], [0.1, 0, 0.14])
    M(shard, cone(0.9, 3.8, 5), rock, [1.2, 1.4, 0.5], [0.2, 0, -0.3])
    M(shard, cone(0.6, 2.4, 5), rock, [-1, 0.9, 0.7], [0, 1, 0.35])
    site.scatter(shard, site.beside(many(150), FENCE + 5, 90, (x, z) => Math.hypot(x, z) < 305).map((p): Spot3 => [...p, 0.8 + rnd() * 1.6, rnd() * 6]))
    const ember = G()
    M(ember, sph(0.7, 7, 5), LAVA, [0, 0, 0], [0, 0, 0], [1.6, 0.18, 1.2])
    site.scatter(ember, site.beside(many(110), FENCE + 2, 60, (x, z) => Math.hypot(x, z) < 215).map((p): Spot3 => [p[0], p[1] + 0.06, p[2], 0.6 + rnd() * 1.5, rnd() * 6]), { shadow: false })
  },
}
