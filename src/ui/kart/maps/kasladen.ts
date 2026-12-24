// The cheese shop, seen from the height of a mouse.
import * as THREE from 'three'
import { blots, strands, wheel as disc } from '../grounds'
import { bake, box, cone, cyl, G, L, live, M, rbox, S, shape, slab, sph, type Spot3, TAU, TEX, torus, tube } from '../kit'
import { C } from '../models'
import { signTex } from '../props'
import { boards, room, tiles } from '../room'
import { FENCE, type MapLook } from '../world'

const GOLD = S('#f6d365'), PALE = S('#fbe9ae'), RIND = S('#c98a2e'), HOLE = S('#cf9a35'), WHITE = S('#fdfaf0')

/** A wheel lying flat, `r` wide; with a slice taken out if you like. */
function wheel(r: number, h: number, rind: THREE.Material, inside: THREE.Material, cut = 0) {
  const g = G()
  M(g, new THREE.CylinderGeometry(r, r, h, 28, 1, false, 0, TAU - cut), rind, [0, h / 2, 0])
  M(g, new THREE.CylinderGeometry(r * 0.985, r * 0.985, 0.1, 28, 1, false, 0, TAU - cut), inside, [0, h, 0])
  if (cut)
    for (const a of [0, TAU - cut]) {
      const f = G(g, [0, h / 2, 0], [0, a, 0])
      M(f, box(0.12, h * 0.96, r * 0.97), inside, [0, 0, r / 2])
      for (let i = 0; i < 6; i++) M(f, sph(0.35 + (i % 3) * 0.2, 7, 5), HOLE, [0, ((i * 0.37) % 0.7) * h - h * 0.33, r * (0.18 + i * 0.13)], [0, 0, 0], [0.25, 1, 1])
    }
  return g
}
/** Wedge with the point towards the road (+z). */
function wedge(size: number, body: THREE.Material, rind: THREE.Material, holes = true) {
  const g = G(), s = shape([[-0.45, 0], [0.45, 0], [0, 1.3]])
  const m = M(g, slab(s, 0.62), body, [0, 0, 0], [Math.PI / 2, 0, 0], size)
  m.position.y = size * 0.62
  M(g, box(size * 0.94, size * 0.66, size * 0.08), rind, [0, size * 0.31, -size * 0.03])
  if (holes)
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
      const u = 0.15 + i * 0.15
      M(g, sph(size * (0.045 + (i % 3) * 0.022), 7, 4), HOLE, [s * 0.45 * (1 - u) * size, size * (0.16 + ((i * 0.43) % 1) * 0.3), u * 1.3 * size], [0, s * 0.33, 0], [0.3, 1, 1])
    }
  return g
}
/** Centred on its own length, for rows. */
function inRow(size: number, ...rest: [THREE.Material, THREE.Material, boolean?]) {
  const g = G(), w = wedge(size, ...rest)
  w.position.z = -size * 0.62
  g.add(w)
  return g
}
export function mouse(shirt: THREE.Material = S('#17417f')) {
  const g = G(), fur = S('#9b8f8a'), pink = S('#f0a8a0')
  M(g, sph(0.55, 8, 6), fur, [0, 0.7, 0], [0, 0, 0], [0.9, 1.25, 0.85])
  M(g, sph(0.5, 8, 5), shirt, [0, 0.75, 0.04], [0, 0, 0], [0.95, 0.8, 0.95])
  M(g, sph(0.4, 8, 6), fur, [0, 1.6, 0.08], [0, 0, 0], [0.95, 0.9, 1.15])
  M(g, cone(0.2, 0.5, 6), fur, [0, 1.53, 0.55], [Math.PI / 2, 0, 0])
  M(g, sph(0.08, 4, 3), pink, [0, 1.55, 0.82])
  for (const s of [-1, 1]) {
    M(g, cyl(0.3, 0.3, 0.08, 9), fur, [s * 0.33, 2.02, -0.02], [Math.PI / 2, 0, 0])
    M(g, cyl(0.2, 0.2, 0.1, 8), pink, [s * 0.33, 2.02, 0.01], [Math.PI / 2, 0, 0])
    M(g, sph(0.06, 4, 3), C.black, [s * 0.16, 1.7, 0.43])
    M(g, cyl(0.08, 0.08, 0.6, 5), fur, [s * 0.55, 1.15, 0.12], [0.3, 0, -s * 0.8])
    M(g, sph(0.17, 5, 3), pink, [s * 0.24, 0.07, 0.15], [0, 0, 0], [0.8, 0.5, 1.5])
  }
  M(g, tube([[0, 0.3, -0.4], [0.3, 0.15, -0.9], [-0.1, 0.35, -1.3], [0.15, 0.6, -1.5]], 0.05, 4), pink)
  return g
}
/** A mouse that has found something. */
function carrier() {
  const g = mouse(S('#a3202b')), w = wedge(0.95, GOLD, RIND)
  w.position.set(0, 2.05, -0.25)
  g.add(w)
  return bake(g)
}
function shelf(n: number) {
  const g = G(), W = 86
  for (const s of [-1, 1]) M(g, box(3, 78, 16), C.wood, [(s * W) / 2, 39, 0])
  M(g, box(W, 78, 1), S('#8a5a30'), [0, 39, -7.6])
  for (let y = 0; y < 4; y++) {
    M(g, box(W, 2, 16), C.pale, [0, 6 + y * 20, 0])
    for (let i = 0; i < 5; i++) {
      const k = (i * 3 + y * 2 + n) % 6, x = -33 + i * 16.5, base = 7 + y * 20
      if (k === 5) continue
      const c = wheel(6.6, 4.4 + (k % 3), [RIND, C.red, S('#e8b53c'), S('#6b4a2a'), WHITE][k % 5], [GOLD, PALE, PALE][k % 3], k === 1 ? 0.9 : 0)
      c.position.set(x, base, 0.5)
      g.add(c)
      if (k % 2) M(g, cyl(5.6, 5.6, 4, 24), [S('#e8b53c'), RIND][y % 2], [x + 0.6, base + 6.6, 0.5])
    }
  }
  return g
}
function tag(text: string, price: string) {
  const g = G()
  M(g, cyl(0.16, 0.16, 5, 6), C.iron, [0, 2.2, 0])
  M(g, box(6.2, 3.8, 0.16), WHITE, [0, 5.4, 0])
  M(g, new THREE.PlaneGeometry(5.9, 3.5), TEX(signTex(text, price, '#2f6b34', 640, 380)), [0, 5.4, 0.1])
  M(g, new THREE.PlaneGeometry(5.9, 3.5), TEX(signTex(text, price, '#2f6b34', 640, 380)), [0, 5.4, -0.1], [0, Math.PI, 0])
  return g
}
function scales() {
  const g = G(), iron = S('#2f6b34')
  M(g, rbox(22, 7, 15, 1.4), iron, [0, 3.6, 0])
  M(g, cyl(1.4, 1.8, 13, 12), iron, [0, 12, -2])
  M(g, cyl(7, 7, 2, 32), WHITE, [0, 21, -2], [Math.PI / 2, 0, 0])
  M(g, torus(7, 0.6, 8, 36), C.gold, [0, 21, -0.9])
  for (let i = 0; i < 12; i++) M(g, box(0.35, 1.5, 0.2), C.black, [Math.sin((i / 12) * TAU) * 5.6, 21 + Math.cos((i / 12) * TAU) * 5.6, -0.9], [0, 0, -(i / 12) * TAU])
  const hand = live(G(g, [0, 21, -0.7]))
  M(hand, box(0.45, 5.4, 0.25), C.red, [0, 2.2, 0])
  M(g, cyl(8.4, 6, 1.6, 28), C.gold, [0, 8.6, 3])
  const w = wedge(7, GOLD, RIND)
  w.position.set(0, 9.4, -1)
  g.add(w)
  return { o: g, tick: (t: number) => void (hand.rotation.z = -1.1 - Math.sin(t * 2.3) * 0.12 - Math.sin(t * 0.7) * 0.2) }
}
function trap() {
  const g = G()
  M(g, box(7, 0.7, 12), C.pale, [0, 0.35, 0])
  for (const s of [-1, 1]) M(g, cyl(0.16, 0.16, 5.4, 6), C.iron, [s * 2.6, 0.95, -2.6], [Math.PI / 2, 0, 0])
  M(g, cyl(0.16, 0.16, 5.2, 6), C.iron, [0, 0.95, -5.3], [0, 0, Math.PI / 2])
  for (let i = 0; i < 6; i++) M(g, torus(0.5, 0.13, 5, 10), C.iron, [-1.9 + i * 0.76, 1.1, 0], [0, Math.PI / 2, 0])
  const w = wedge(1.6, GOLD, RIND)
  w.position.set(0, 0.7, 2.4)
  g.add(w)
  return g
}
function dome() {
  const g = G(), glass = new THREE.MeshLambertMaterial({ color: '#dff2f4', transparent: true, opacity: 0.32, depthWrite: false })
  M(g, cyl(9, 8.4, 1.2, 30), C.wood, [0, 0.6, 0])
  const c = wheel(5.6, 3.6, WHITE, PALE, 1.1)
  c.position.y = 1.2
  g.add(c)
  M(g, new THREE.SphereGeometry(8, 24, 10, 0, TAU, 0, Math.PI / 2), glass, [0, 1.2, 0])
  M(g, sph(1, 10, 8), C.gold, [0, 9.8, 0])
  return g
}
function grapes(color: string) {
  const g = G(), m = S(color)
  for (let i = 0; i < 26; i++) {
    const row = Math.floor(Math.sqrt(i)), a = i * 2.4, r = row * 0.72
    M(g, sph(1.05, 6, 5), m, [Math.cos(a) * r, 1 + ((5 - row) * 0.6 * ((i * 7) % 3)) / 2, Math.sin(a) * r * 1.4 + row * 0.5])
  }
  M(g, cyl(0.2, 0.25, 3.4, 5), C.leaf, [0, 3.4, -2], [-0.7, 0, 0])
  return g
}
function knife() {
  const g = G(), steel = S('#cfd6dc')
  M(g, slab(shape([[-1.3, 0], [1.3, 0], [1.3, 13], [0.2, 16], [-1.3, 14]]), 0.25), steel, [0, -1.4, 0], [0, 0, Math.PI])
  g.children[0].position.y = 12.5
  M(g, cyl(0.9, 1.1, 8, 10), C.dark, [0, 16, 0.1])
  for (const y of [14, 16.5]) M(g, sph(0.3, 6, 5), C.gold, [0, y, 1])
  return g
}

/** A whole cheese on the run. */
function parmesan() {
  const g = disc(1.5, 1.1, S('#c98a2e'), S('#f0c65a'))
  for (const s of [-1, 1]) {
    M(g, cyl(0.95, 0.95, 0.06, 20), S('#a3202b'), [s * 0.56, 0, 0], [0, 0, Math.PI / 2])
    M(g, cyl(0.6, 0.6, 0.08, 20), C.cream, [s * 0.57, 0, 0], [0, 0, Math.PI / 2])
    M(g, box(0.1, 0.24, 0.8), S('#a3202b'), [s * 0.58, 0, 0])
  }
  return g
}

export const kasladen: MapLook = {
  sky: [[0, '#c98a4a'], [0.4, '#f0c98a'], [0.7, '#fff1cf']],
  fog: ['#fbe6bd', 170, 900],
  light: { sky: '#fff6e2', ground: '#c9a066', ambient: 2, sun: '#ffe9bd', power: 2.6, from: [34, 60, 30] },
  land: { stripes: ['#e9d9b8', '#d9c49a'], dry: '#cdb68a', rock: '#cdb68a', floor: { every: 26, paint: tiles(['#efe4cc', '#a9bfa2'], 2, 'rgba(90,80,60,.5)') } },
  hills: () => 0,
  shore: 22,
  road: {
    base: '#f4e6bf', rut: '0,0,0', pebbles: [], verge: '#d9a765', kerb: ['#fdfaf0', '#c98a2e'], rail: '#c98f52', planks: ['#f6d365', '#fbe9ae'],
    // waxed paper, printed for the shop
    paint(x, w, h) {
      x.fillStyle = '#f3e7c8'
      x.fillRect(0, 0, w, h)
      x.strokeStyle = 'rgba(163,32,43,.28)'
      x.lineWidth = 5
      for (let i = 0; i <= 8; i++) {
        x.beginPath()
        x.moveTo((i * w) / 8, 0)
        x.lineTo((i * w) / 8, h)
        x.moveTo(0, (i * h) / 8)
        x.lineTo(w, (i * h) / 8)
        x.stroke()
      }
      x.fillStyle = '#a3202b'
      for (const u of [0.03, 0.95]) x.fillRect(u * w, 0, 0.02 * w, h)
    },
  },
  banner: { front: 'Kasladen', back: 'A bisserl mehra derf’s sei?', bg: '#a3202b' },
  soft: { paint: blots('#f2b632', ['#ffd76a', '#e39a1f', '#ffe9a0', '#f7c64a'], 50, 0.1), dust: '#ffd76a' },
  wild: strands('#f0d489', ['#fbe9ae', '#e0b95a', '#f7dd96', '#d7a944'], 340, 0.09, 7),
  pit: { wall: '#c98a2e', water: '#fbf6e4', says: 'Into the whey!', splash: ['#fffdf2', '#f3e7c8'] },
  hole: { inside: '#8a5a1c', rim: '#f6d365' },
  roller: { build: parmesan, says: 'Flattened by a Bergkäs' },
  dust: '#fff4cf',
  crosser: { build: carrier, voice: 'mankei', says: 'She found that cheese first' },

  decor(site) {
    site.sign(0.165, 13.5, 'Laib rollt', 'Kaas kimmt oiwei', '#a3202b')
    site.sign(0.312, -13.5, 'Molke', 'Gsund, aber nass', '#17417f')
    site.sign(0.614, -13.5, 'Reibkaas', 'Kürzer, aber batzig', '#2f6b34')
    const { rnd, many } = site
    room(site, {
      height: 120,
      every: 102,
      wall(x, w, h) {
        tiles(['#fdf9ee', '#f6efdc'], 16, 'rgba(120,110,90,.25)')(x, w, h)
        x.fillStyle = '#5f8a5c'
        x.fillRect(0, h * 0.62, w, h * 0.38)
        x.fillStyle = '#f0b429'
        x.fillRect(0, h * 0.61, w, 6)
        // shop window
        x.fillStyle = '#6b3f1d'
        x.fillRect(w * 0.22, h * 0.1, w * 0.56, h * 0.44)
        x.fillStyle = '#bfe3f2'
        x.fillRect(w * 0.24, h * 0.13, w * 0.25, h * 0.38)
        x.fillRect(w * 0.51, h * 0.13, w * 0.25, h * 0.38)
        x.fillStyle = '#a3202b'
        for (let i = 0; i < 12; i++) if (i % 2) x.fillRect(w * (0.2 + i * 0.05), h * 0.06, w * 0.05, h * 0.08)
        x.fillStyle = '#fdf9ee'
        for (let i = 0; i < 12; i += 2) x.fillRect(w * (0.2 + i * 0.05), h * 0.06, w * 0.05, h * 0.08)
      },
      ceiling: boards(['#c9935a', '#bf8850', '#d19c63'], 4),
    })
    ;[[0, -282, 0], [-95, -282, 0], [95, -282, 0], [282, -60, -Math.PI / 2], [282, 40, -Math.PI / 2], [-282, 30, Math.PI / 2], [-282, -70, Math.PI / 2], [50, 282, Math.PI], [-50, 282, Math.PI]].forEach(([x, z, a], i) => site.stand(shelf(i), x, z, a))
    const balance = scales()
    site.stand(balance.o, 24, 6, -0.5)
    site.tick(balance.tick)
    site.stand(dome(), -92, -28, 0)
    site.stand(knife(), 70, -52, 0.5)

    site.tunnel(0.268, 0.3, ['Bergkäs-Stollen', 'Zwölf Monat greift', '#6b4a2a'], S('#f0c65a'), S('#b5762a'))
    const row = [
      { o: wheel(7, 5, RIND, GOLD, 1), w: 15, d: 14 },
      { o: inRow(9, GOLD, RIND), w: 9, d: 14 },
      { o: wheel(5.6, 3.4, WHITE, PALE), w: 12, d: 11 },
      { o: inRow(7.5, S('#f2efe4'), S('#8aa0b8'), false), w: 8, d: 11 },
      { o: wheel(6, 6, C.red, PALE, 0.8), w: 13, d: 12 },
      { o: inRow(8, S('#f0b85a'), S('#7a2a1c'), false), w: 8.5, d: 12 },
    ]
    site.street(row, 0.94, 0.998, { gap: 3 })
    site.street(row, 0.004, 0.13, { gap: 3 })
    site.street(row, 0.33, 0.405, { gap: 6 })
    site.street(row, 0.52, 0.93, { gap: 12 })
    for (const [f, lat, t, p] of [[0.045, 13, 'Emmentaler', '1,89 / 100 g'], [0.35, -13, 'Romadur', 'Riecht so'], [0.62, 13, 'Obazda', 'Hausgmacht'], [0.71, -13, 'Bergkäs', '2,49 / 100 g'], [0.86, 13, 'Weißlacker', 'Für Mutige']] as const) site.place(tag(t, p), f, lat, Math.PI)
    site.sign(0.385, 13.5, 'Emmentaler', 'Nur durch d’ Löcher!', '#a3202b')
    site.sign(0.128, -13.5, 'Mausgefahr', 'De ham Hunger', '#17417f')
    site.place(trap(), 0.18, 20, 0.6)
    site.place(trap(), 0.65, -20, -0.4)
    site.crowd([mouse(), mouse(S('#a3202b')), mouse(S('#2f6b34')), mouse(S('#f0b429'))], [[0.955, 1.06, 10], [0.4, 0.5, 8], [0.14, 0.19, 4], [0.8, 0.85, 5]])
    const at = (n: number, min: number, max: number, s: number) => site.beside(many(n), min, max, (x, z) => Math.hypot(x, z) < 250).map((p): Spot3 => [...p, s * (0.8 + rnd() * 0.5), rnd() * 6])
    site.scatter(grapes('#5b2f6b'), at(9, FENCE + 7, 50, 1))
    site.scatter(grapes('#8fae3f'), at(9, FENCE + 7, 50, 1))
    row.slice(0, 3).forEach(({ o }, i) => site.scatter(o, at(8, FENCE + 14, 90, 1.5 - i * 0.2)))
    const crumb = G()
    M(crumb, new THREE.DodecahedronGeometry(0.5, 0), L('#f6d365'))
    site.scatter(crumb, at(130, FENCE + 1.5, 30, 0.9), { shadow: false })
  },
}
