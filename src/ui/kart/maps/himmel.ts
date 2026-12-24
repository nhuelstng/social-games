// After Ludwig Thoma's porter who went to heaven, disliked the manna and kept singing.
import * as THREE from 'three'
import { bake, box, cone, cyl, G, GLOW, L, live, M, S, shape, slab, smooth, sph, type Spot3, TAU, torus, tube, type V } from '../kit'
import { C } from '../models'
import { LIT } from '../props'
import { stars } from '../sky'
import { FENCE, type MapLook } from '../world'

const RAINBOW = ['#ff3d4f', '#ff8a2b', '#ffd83a', '#4fd06a', '#33b5ff', '#5a62f0', '#b45cf0']
const cloudy = S('#ffffff')

function cloud(seed: number, flat = 0.62) {
  const g = G()
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4 + seed, r = i ? 2.6 + ((i * 7 + seed * 3) % 5) * 0.4 : 0
    M(g, sph(i ? 1.7 + ((i * 5 + seed) % 4) * 0.35 : 3, 8, 5), cloudy, [Math.cos(a) * r * 1.35, ((i * 3 + seed) % 3) * 0.35, Math.sin(a) * r * 0.8], [0, 0, 0], [1.15, flat, 1])
  }
  return g
}
function harp(s = 1) {
  const g = G()
  g.scale.setScalar(s)
  M(g, tube([[0, 0, 0], [-0.5, 1.2, 0], [-0.35, 2.3, 0], [0.4, 2.35, 0], [1.05, 2.75, 0]], 0.11, 20), C.gold)
  M(g, tube([[0, 0, 0], [0.7, 1.3, 0], [1.05, 2.75, 0]], 0.09, 10), C.gold)
  for (let i = 0; i < 7; i++) M(g, cyl(0.018, 0.018, 0.55 + i * 0.23, 3), C.white, [-0.28 + i * 0.17, 1.15 + i * 0.13 + 0.25, 0])
  return g
}
/** Aloisius: nightshirt, wings, moustache, and a porter's cap he would not hand in. */
function aloisius(playing = true) {
  const g = G(), shirt = S('#f4f6ff'), wing = S('#ffffff', true)
  M(g, cone(0.75, 1.9, 12), shirt, [0, 0.95, 0])
  M(g, sph(0.5, 10, 8), shirt, [0, 1.65, 0], [0, 0, 0], [1, 1.1, 0.85])
  M(g, sph(0.36, 11, 9), C.skin, [0, 2.45, 0.05])
  M(g, sph(0.12, 7, 5), S('#e58578'), [0, 2.42, 0.41])
  for (const x of [-1, 1]) {
    M(g, sph(0.045, 6, 5), C.black, [x * 0.13, 2.55, 0.37])
    M(g, sph(0.14, 7, 5), S('#7d4422'), [x * 0.14, 2.3, 0.36], [0, 0, x * 0.35], [1.5, 0.6, 0.6])
    for (let i = 0; i < 4; i++) M(g, sph(0.42, 8, 6), wing, [x * (0.55 + i * 0.27), 2.1 + i * 0.14 - (i === 3 ? 0.1 : 0), -0.42], [0, 0, -x * (0.35 + i * 0.22)], [0.42, 1.5 - i * 0.15, 0.22])
    M(g, tube([[x * 0.45, 1.95, 0], [x * 0.75, 1.55, 0.3], [x * 0.35, 1.6, 0.72]], 0.13, 8), shirt)
    M(g, sph(0.12, 6, 5), C.skin, [x * 0.32, 1.62, 0.76])
    M(g, sph(0.17, 7, 5), C.skin, [x * 0.24, 0.06, 0.2], [0, 0, 0], [0.8, 0.5, 1.5])
  }
  M(g, cyl(0.4, 0.37, 0.24, 14), C.red, [0, 2.76, 0])
  M(g, cyl(0.3, 0.3, 0.05, 12), C.black, [0, 2.68, 0.26])
  M(g, torus(0.42, 0.045, 6, 22), GLOW('#ffe27a'), [0, 3.25, 0], [Math.PI / 2 + 0.15, 0, 0])
  if (playing) {
    const h = harp(0.75)
    h.position.set(-0.15, 0.75, 0.95)
    g.add(h)
  }
  return g
}
/** The gates of heaven, always open to anyone fast enough. */
function gates() {
  const g = G()
  for (const s of [-1, 1]) {
    const x = s * (FENCE + 2.6)
    M(g, cyl(1.3, 1.6, 14, 14), cloudy, [x, 7, 0])
    M(g, cyl(2, 1.4, 0.8, 14), C.gold, [x, 14.2, 0])
    M(g, sph(1.3, 12, 9), C.gold, [x, 15.8, 0])
    M(g, sph(3, 9, 7), cloudy, [x, 0.4, 0.4], [0, 0, 0], [1, 0.6, 1])
    for (let i = 0; i < 7; i++) {
      M(g, cyl(0.12, 0.12, 8 + i * 0.7, 6), C.gold, [x + s * (2 + i * 0.85), 4.4 + i * 0.35, 0.4 + i * 0.55])
      M(g, cone(0.25, 0.7, 6), C.gold, [x + s * (2 + i * 0.85), 8.7 + i * 0.7, 0.4 + i * 0.55])
    }
    for (const y of [2, 6.5]) M(g, box(6, 0.2, 0.2), C.gold, [x + s * 4.4, y, 2], [0, -s * 0.57, 0])
  }
  M(g, tube(Array.from({ length: 13 }, (_, i): V => [Math.cos((i / 12) * Math.PI) * (FENCE + 2.6), 14.5 + Math.sin((i / 12) * Math.PI) * 6, 0]), 0.35, 40), C.gold)
  for (let i = 1; i < 12; i++) M(g, cone(0.3, 1.6, 6), C.gold, [Math.cos((i / 12) * Math.PI) * (FENCE + 2.6), 15.6 + Math.sin((i / 12) * Math.PI) * 6, 0])
  return g
}
function rainbow(r: number, tubeR = 0.7) {
  const g = G()
  RAINBOW.forEach((c, i) => M(g, new THREE.TorusGeometry(r - i * tubeR * 1.55, tubeR, 6, 40, Math.PI), new THREE.MeshBasicMaterial({ color: c })))
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) M(g, sph(3 + (i % 2), 9, 7), cloudy, [s * (r - 3) + (i - 1) * 3, 0, i % 2], [0, 0, 0], [1.1, 0.65, 1])
  return g
}
/** Where he was sent with the divine advice for the government, and still sits. */
function inn() {
  const g = G()
  M(g, sph(12, 14, 8), cloudy, [0, -3.4, -1], [0, 0, 0], [1.5, 0.35, 1])
  M(g, box(16, 8, 9), C.cream, [0, 4.5, 0])
  M(g, slab(shape([[-5.3, 0], [5.3, 0], [0, 5.4]]), 17), L('#a34a32'), [-8.5, 8.4, 0], [0, Math.PI / 2, 0])
  for (let i = 0; i < 5; i++) M(g, box(1.6, 2, 0.2), LIT, [-6 + i * 3, 6.4, 4.5])
  M(g, slab(shape([[-1.6, 0], [1.6, 0], [1.6, 2.4], [0, 3.8], [-1.6, 2.4]]), 0.3), C.dark, [0, 0.5, 4.4])
  for (const s of [-1, 1]) {
    M(g, box(4, 0.15, 1.2), C.pale, [s * 5, 1.6, 6])
    for (let i = 0; i < 3; i++) M(g, cyl(0.2, 0.22, 0.5, 8), C.gold, [s * 5 - 1 + i, 1.95, 6])
  }
  return g
}
const note = () => {
  const g = G(), m = GLOW('#ffd24a')
  for (const x of [0, 1.3]) {
    M(g, sph(0.42, 8, 6), m, [x, 0, 0], [0, 0, 0.4], [1.2, 0.85, 0.7])
    M(g, box(0.13, 2.4, 0.13), m, [x + 0.38, 1.2, 0])
  }
  M(g, box(1.45, 0.38, 0.13), m, [1.03, 2.3, 0])
  return g
}

export const himmel: MapLook = {
  sky: [[0, '#26307f'], [0.3, '#5a5cc4'], [0.52, '#f09ac0'], [0.7, '#ffe2b0']],
  fog: ['#f8cfcf', 150, 700],
  light: { sky: '#f1e6ff', ground: '#ffc9d8', ambient: 1.9, sun: '#fff0d0', power: 2.5, from: [40, 52, 34] },
  land: { stripes: ['#ffffff', '#fbf3ff'], dry: '#ffdbe6', rock: '#ffe9d6' },
  // The road runs along the top of a bank of clouds.
  hills: (x, z) => -13 + Math.abs(Math.sin(x * 0.052 + 1) * Math.cos(z * 0.048)) * 9 + Math.abs(Math.sin(x * 0.11 + z * 0.07)) * 3 + smooth(200, 300, Math.hypot(x, z)) * 12,
  shore: 13,
  road: {
    base: '#ffffff', rut: '0,0,0', pebbles: [], verge: '#ffffff', kerb: ['#ffd24a', '#ffffff'], rail: '#fff6e0', post: '#f0b429', planks: ['#f0b429', '#fff3c4'], glow: true,
    paint(x, w, h) {
      RAINBOW.forEach((c, i) => {
        x.fillStyle = c
        x.fillRect((i / 7) * w, 0, w / 7 + 1, h)
      })
      // sparkles, and a pale beat every few metres so that speed can be seen
      x.fillStyle = 'rgba(255,255,255,.2)'
      x.fillRect(0, 0, w, h * 0.06)
      x.fillRect(0, h * 0.5, w, h * 0.06)
      for (let i = 0; i < 90; i++) {
        const a = (i * 197) % w, b = (i * 331) % h, r = 1.5 + (i % 4)
        x.fillStyle = 'rgba(255,255,255,.75)'
        x.fillRect(a - r * 2, b - 0.7, r * 4, 1.4)
        x.fillRect(a - 0.7, b - r * 2, 1.4, r * 4)
      }
    },
  },
  banner: { front: 'Luja, sog i!', back: 'Zefix, Luja!', bg: '#3a3f9a', frame: '#f0b429' },
  dust: '#fff2c4',
  crosser: { build: () => bake(aloisius()), voice: 'sepp', says: 'Luja! You ran over an angel' },

  decor(site) {
    const { rnd, many } = site
    stars(site, 0.3)
    site.place(gates(), 0.075, 0)
    for (const [f, r] of [[0.19, 21], [0.51, 21], [0.6, 21], [0.955, 21]]) site.place(rainbow(r), f, 0, 0, -2)
    // the one in the distance
    const far = rainbow(120, 3.4)
    far.position.set(40, -22, 330)
    site.put(far)

    // Aloisius himself, rather larger than life, on his own cloud in the middle
    const seat = cloud(2, 0.4), him = live(aloisius())
    seat.scale.setScalar(4.6)
    site.stand(seat, 2, -34, 0, 7)
    him.scale.setScalar(7)
    site.stand(him, 2, -34, Math.PI, 12)
    const y = him.position.y
    site.tick((t) => {
      him.position.y = y + Math.sin(t * 1.3) * 0.8
      him.rotation.y = Math.PI + Math.sin(t * 0.5) * 0.35
    })
    const notes = Array.from({ length: 7 }, (_, i) => {
      const n = live(note())
      site.stand(n, 2, -40)
      return (t: number) => {
        const u = (t * 0.11 + i / 7) % 1
        n.position.set(2 + Math.sin(i * 2.1 + u * 5) * (4 + u * 10), y + 9 + u * 26, -42 + Math.cos(i * 1.7) * 6)
        n.scale.setScalar(1.7 * Math.sin(u * Math.PI) + 0.01)
      }
    })
    notes.forEach((f) => site.tick(f))

    site.place(inn(), 0.875, -27, -Math.PI / 2, 11)
    site.sign(0.045, 13.5, 'Wolke 172', 'Dienstmann a. D.', '#3a3f9a')
    site.sign(0.12, -13.5, 'Manna', 'Gibt’s immer. Leider.', '#3a3f9a')
    site.sign(0.255, 13.5, 'Obacht, Loch', 'Ned obifalln', '#a3202b')
    site.sign(0.44, -13.5, 'Hausordnung', '8 bis 12 frohlocken', '#3a3f9a')
    site.sign(0.64, 13.5, 'Engel queren', 'Luja!', '#a3202b')
    site.sign(0.715, 13.5, 'Schwerelos', 'Ab hier werd gschwebt', '#3a3f9a')
    site.sign(0.845, -13.5, 'Göttliche Ratschläge', 'Regierung wart no heit', '#17417f')
    const angel = [aloisius(), aloisius(false)]
    site.crowd(angel, [[0.96, 1.05, 9], [0.28, 0.34, 4], [0.5, 0.54, 4], [0.74, 0.79, 5]])
    site.scatter(harp(1.3), site.row([[0.985, 14], [0.02, -14], [0.34, 14], [0.55, -14], [0.8, 14]]))

    // clouds: puffs along the edge, banks further out, and some overhead
    const puffs = [cloud(0), cloud(1), cloud(4)]
    puffs.forEach((o) => {
      const list = site.beside(many(34), FENCE + 8.5, FENCE + 30).map(([x, y, z]): Spot3 => [x, y + 0.4, z, 0.6 + rnd() * 0.5, rnd() * 6])
      for (let q = 0; q < 16; q++) {
        const a = rnd() * TAU, r = 120 + rnd() * 160
        list.push([Math.cos(a) * r, 52 + rnd() * 50, Math.sin(a) * r, 3 + rnd() * 3.4, rnd() * 6])
      }
      site.scatter(o, list, { shadow: false })
    })
  },
}
