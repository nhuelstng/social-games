// The brewhouse: copper, steam and an open vat right across the road.
import * as THREE from 'three'
import { barrel as keg, blots, strands } from '../grounds'
import { bake, box, cyl, G, GLOW, live, M, S, sph, type Spot3, TAU, torus, tube, lathe, TEX } from '../kit'
import { C, petals } from '../models'
import { beerTable, folk, signTex } from '../props'
import { boards, room, tiles } from '../room'
import { FENCE, type MapLook } from '../world'

const COPPER = S('#cc7440'), STEEL = S('#b9c2ca'), OAK = S('#a8733a')

function kettle() {
  const g = G()
  M(g, cyl(12.5, 13, 5, 32), S('#efe9dc'), [0, 2.5, 0])
  for (let i = 0; i < 24; i++) M(g, box(1.6, 1.6, 0.2), i % 2 ? C.blue : C.white, [Math.sin((i / 24) * TAU) * 12.95, 3.6, Math.cos((i / 24) * TAU) * 12.95], [0, (i / 24) * TAU, 0])
  M(g, lathe([[12, 0], [12.4, 1.2], [12, 5], [10.4, 8.4], [7, 11], [3.4, 12.6], [1.9, 14.4], [1.6, 19], [1.6, 62]], 36), COPPER, [0, 5, 0])
  M(g, torus(12.3, 0.4, 7, 40), C.gold, [0, 6.4, 0], [Math.PI / 2, 0, 0])
  for (let i = 0; i < 28; i++) M(g, sph(0.24, 5, 4), C.gold, [Math.sin((i / 28) * TAU) * 12.35, 8.4, Math.cos((i / 28) * TAU) * 12.35])
  M(g, cyl(2.2, 2.2, 0.7, 16), C.gold, [0, 12.6, 9.6], [0.85, 0, 0])
  M(g, cyl(1.7, 1.7, 0.8, 16), GLOW('#ffcf6a'), [0, 12.7, 9.7], [0.85, 0, 0])
  return g
}
function tank(label: string) {
  const g = G()
  for (const x of [-6, 6]) M(g, box(1.6, 4, 7), C.iron, [x, 2, 0])
  M(g, cyl(5, 5, 18, 22), STEEL, [0, 8, 0], [0, 0, Math.PI / 2])
  for (const s of [-1, 1]) M(g, sph(5, 18, 8), STEEL, [s * 9, 8, 0], [0, 0, 0], [0.35, 1, 1])
  for (const x of [-7, 0, 7]) M(g, torus(5.05, 0.18, 3, 20), C.iron, [x, 8, 0], [0, Math.PI / 2, 0])
  M(g, new THREE.PlaneGeometry(9, 2.6), TEX(signTex(label, '', '#17417f', 640, 185)), [0, 8, 5.12])
  M(g, cyl(0.9, 0.9, 0.5, 14), C.gold, [6.5, 8, 5], [Math.PI / 2, 0, 0])
  return g
}
const barrel = (r = 1.5) => {
  const g = G()
  M(g, lathe([[0, -1.3 * r], [0.82 * r, -1.3 * r], [r, -0.5 * r], [r, 0.5 * r], [0.82 * r, 1.3 * r], [0, 1.3 * r]], 11), OAK, [0, r, 0], [Math.PI / 2, 0, 0])
  for (const z of [-0.7, 0.7]) M(g, torus(r * 0.95, 0.1 * r, 3, 8), C.iron, [0, r, z * r])
  return g
}
/** Barrels on a pile, ends to the road. */
function pile() {
  const g = G()
  for (const [x, y] of [[-3.2, 0], [0, 0], [3.2, 0], [-1.6, 2.7], [1.6, 2.7], [0, 5.4]]) {
    const b = barrel(1.55)
    b.position.set(x, y, 0)
    g.add(b)
  }
  return g
}
function bottle(s = 1, label: THREE.Material = C.white) {
  const g = G()
  M(g, lathe([[0, 0], [1, 0], [1, 4.4], [0.85, 5.2], [0.4, 6.6], [0.38, 8.2], [0.46, 8.3], [0.46, 8.7], [0, 8.7]], 10), S('#6b3a12'), [0, 0, 0], [0, 0, 0], s)
  M(g, cyl(1.03 * s, 1.03 * s, 1.9 * s, 14, true), label, [0, 2.6 * s, 0])
  M(g, cyl(0.5 * s, 0.5 * s, 0.4 * s, 10), C.gold, [0, 8.8 * s, 0])
  return g
}
function crateOfBeer() {
  const g = G()
  M(g, box(5, 3, 3.8), C.blue, [0, 1.5, 0])
  M(g, box(5.1, 0.7, 3.9), C.white, [0, 2.2, 0])
  for (let i = 0; i < 12; i++) M(g, cyl(0.22, 0.4, 1.3, 6, true), S('#6b3a12'), [-1.8 + (i % 4) * 1.2, 3.5, -1.2 + Math.floor(i / 4) * 1.2]), M(g, cyl(0.25, 0.25, 0.2, 6), C.gold, [-1.8 + (i % 4) * 1.2, 4.2, -1.2 + Math.floor(i / 4) * 1.2])
  return g
}
/** Bottles on a belt, always on the move. */
function filler() {
  const g = G(), n = 16, W = 40
  M(g, box(W, 0.5, 2.6), C.iron, [0, 2.6, 0])
  for (let i = 0; i < 6; i++) M(g, box(0.5, 2.6, 2.2), STEEL, [-17 + i * 6.8, 1.3, 0])
  M(g, box(9, 9, 6), STEEL, [0, 7, 0])
  M(g, box(9.4, 1.4, 6.4), C.blue, [0, 11.4, 0])
  M(g, box(9.2, 5, 3), C.black, [0, 5.2, 0])
  for (let i = 0; i < 3; i++) M(g, sph(0.45, 7, 5), GLOW(['#7be07b', '#ffd24a', '#ff6a5c'][i]), [-1.5 + i * 1.5, 9.4, 3.1])
  const items = Array.from({ length: n }, () => {
    const b = live(bottle(0.55))
    g.add(b)
    return b
  })
  return { o: g, tick: (t: number) => items.forEach((b, i) => b.position.set((((t * 2.6 + (i * W) / n) % W) + W) % W - W / 2, 2.85, 0)) }
}
/** Hops climbing up a wire. */
function hops() {
  const g = G()
  M(g, cyl(0.12, 0.16, 11, 6), C.dark, [0, 5.4, 0])
  for (let i = 0; i < 18; i++) {
    const a = i * 1.3, r = 0.45 + (i % 3) * 0.22
    M(g, sph(0.55, 5, 3), i % 2 ? C.leaf : S('#6fa53a'), [Math.cos(a) * r, 0.7 + i * 0.58, Math.sin(a) * r], [0, 0, 0], [1.1, 0.95, 1.1])
    if (i % 3 === 0) M(g, sph(0.34, 5, 4), S('#b7cf5a'), [Math.cos(a + 1) * 0.95, 0.5 + i * 0.58, Math.sin(a + 1) * 0.95], [0, 0, 0], [0.8, 1.3, 0.8])
  }
  return g
}
function sack() {
  const g = G(), m = S('#d8c08c')
  M(g, sph(1.4, 9, 7), m, [0, 1.35, 0], [0, 0, 0], [0.95, 1.2, 0.7])
  M(g, cyl(0.7, 0.4, 0.6, 9), m, [0, 3.1, 0])
  M(g, torus(0.44, 0.08, 5, 12), C.leather, [0, 2.8, 0], [Math.PI / 2, 0, 0])
  M(g, sph(0.55, 7, 5), C.gold, [0, 1.5, 0.95], [0, 0, 0], [1, 1, 0.2])
  return g
}
/** A brewer and his barrel, on the way to somewhere else. */
function roller() {
  const g = G(), man = folk(0), b = barrel(0.95)
  man.position.z = -1.5
  b.rotation.y = Math.PI / 2
  b.position.z = 0.4
  g.add(man, b)
  return bake(g)
}

export const sudhaus: MapLook = {
  sky: [[0, '#7a5a3a'], [0.4, '#d9b98a'], [0.7, '#f7ead0']],
  fog: ['#efdcb8', 150, 820],
  light: { sky: '#fff2da', ground: '#b08a60', ambient: 1.95, sun: '#ffe0a8', power: 2.8, from: [-36, 58, 34] },
  land: { stripes: ['#b5694a', '#a85d40'], dry: '#a85d40', rock: '#a85d40', floor: { every: 14, paint: tiles(['#b86f4e', '#a9613f', '#c07a57'], 4, 'rgba(235,215,190,.6)') } },
  hills: () => 0,
  shore: 20,
  road: {
    base: '#c9c4b8', rut: '0,0,0', pebbles: [], verge: '#8f949a', kerb: ['#fbf7ea', '#1f5fae'], rail: '#cc7440', post: '#8f949a',
    // wet concrete with a steel drain on either side
    paint(x, w, h) {
      x.fillStyle = '#bdb8ac'
      x.fillRect(0, 0, w, h)
      for (let i = 0; i < 900; i++) {
        x.fillStyle = i % 2 ? 'rgba(255,255,255,.14)' : 'rgba(70,60,50,.12)'
        x.fillRect((i * 197) % w, (i * 331) % h, 2 + (i % 5) * 2, 1 + (i % 3))
      }
      x.fillStyle = 'rgba(80,70,60,.35)'
      for (const v of [0, 0.5]) x.fillRect(0, v * h, w, 4)
      for (const u of [0.05, 0.92]) {
        x.fillStyle = '#7c838a'
        x.fillRect(u * w, 0, 0.03 * w, h)
        x.fillStyle = '#4a5058'
        for (let i = 0; i < 16; i++) x.fillRect(u * w + 3, (i * h) / 16, 0.03 * w - 6, h / 34)
      }
    },
  },
  banner: { front: 'Hopfen und Malz', back: 'Gott erhalt’s!', bg: '#17417f', frame: '#cc7440' },
  soft: { paint: blots('#fff7e4', ['#ffffff', '#f3e2bd', '#fffdf6', '#ead2a0'], 80, 0.07), dust: '#fffaf0' },
  wild: strands('#a9824a', ['#c29a5c', '#8f6a36', '#b98f50', '#7c5a2c'], 340, 0.05, 6),
  pit: { wall: '#cc7440', water: '#e59a1c', says: 'Into the beer!', splash: ['#fffaf0', '#f2c14a'] },
  roller: { build: () => keg(1.4), says: 'O’zapft is!' },
  dust: '#fff6df',
  crosser: { build: roller, voice: 'sepp', says: 'Fresh barrel coming through' },

  decor(site) {
    site.sign(0.295, 13.5, 'Fassl rolln', 'Volle zerst', '#a3202b')
    site.sign(0.58, -13.5, 'Abfüllung', 'Greane Spur geht’s dahi', '#17417f')
    site.sign(0.656, -13.5, 'Lagertank', 'Deckel fehlt', '#a3202b')
    site.sign(0.104, 13.5, 'Treber', 'Für d’ Sau und d’ Eiligen', '#2f6b34')
    const { rnd, many, track } = site
    room(site, {
      height: 86,
      every: 68,
      wall(x, w, h) {
        tiles(['#fbfaf5', '#f1ede2'], 14, 'rgba(120,130,140,.3)')(x, w, h)
        x.fillStyle = '#1f5fae'
        x.fillRect(0, h * 0.7, w, 10)
        x.fillStyle = '#d7b98c'
        x.fillRect(0, h * 0.72, w, h * 0.28)
        // tall arched window
        x.fillStyle = '#8a5a3a'
        x.beginPath()
        x.arc(w / 2, h * 0.3, w * 0.2, Math.PI, 0)
        x.lineTo(w * 0.7, h * 0.62)
        x.lineTo(w * 0.3, h * 0.62)
        x.fill()
        x.fillStyle = '#cfe8f3'
        x.beginPath()
        x.arc(w / 2, h * 0.3, w * 0.18, Math.PI, 0)
        x.lineTo(w * 0.68, h * 0.6)
        x.lineTo(w * 0.32, h * 0.6)
        x.fill()
        x.fillStyle = '#8a5a3a'
        for (const u of [0.42, 0.495, 0.57]) x.fillRect(u * w, h * 0.0, w * 0.01, h * 0.6)
        for (const v of [0.3, 0.45]) x.fillRect(w * 0.31, v * h, w * 0.38, h * 0.012)
      },
      ceiling: boards(['#efe6d2', '#e6dbc3'], 2, 'rgba(110,70,40,.9)'),
    })
    // Kettles stand where the road leaves room; the biggest are what you see from the start.
    for (const [x, z] of [[84, -58], [-8, 62], [-32, 82], [178, -96], [-170, -84], [0, -152], [60, 84]] as [number, number][]) if (site.free(x, z, 9) && Math.abs(track.locate(x, z).lat) > FENCE + 16) site.stand(kettle(), x, z, Math.atan2(-x, -z))
    const belt = filler()
    site.stand(belt.o, -40, -62, 0.3)
    site.tick(belt.tick)

    const tanks = ['Helles', 'Dunkles', 'Weißbier', 'Bock'].map((t) => ({ o: tank(t), w: 25, d: 11 }))
    site.street(tanks, 0.95, 0.998, { gap: 3 })
    site.street(tanks, 0.004, 0.09, { gap: 3 })
    site.street(tanks, 0.6, 0.66, { gap: 4 })
    const stock = [{ o: pile(), w: 11, d: 5 }, { o: crateOfBeer(), w: 6, d: 4.4 }, { o: bottle(1.1), w: 3, d: 3 }, { o: bottle(1.1, C.gold), w: 3, d: 3 }]
    site.street(stock, 0.13, 0.19, { gap: 2.5 })
    site.street(stock, 0.24, 0.5, { gap: 8 })
    site.street(stock, 0.68, 0.94, { gap: 8 })
    site.street([{ o: hops(), w: 3, d: 3 }], 0.3, 0.42, { sides: [-1], gap: 4, back: 4 })

    site.sign(0.505, 13.5, 'Offener Gärbottich', 'Ned einifalln!', '#a3202b')
    site.sign(0.505, -13.5, 'Baden verboten', 'Schad ums Bier', '#a3202b')
    site.sign(0.15, 13.5, 'Reinheitsgebot', 'Wasser, Malz, Hopfen, Vollgas', '#17417f')
    site.sign(0.78, -13.5, 'Fassl quert', 'Der Bräu hat Vorfahrt', '#2f6b34')
    site.sign(0.6, 13.5, 'Handtücher', 'Do drüben', '#2f6b34')
    site.band(0.538, 0.5405)
    site.crowd([0, 1, 2, 3, 4, 5].map(folk), [[0.955, 1.06, 7], [0.535, 0.59, 7], [0.18, 0.23, 3], [0.79, 0.84, 3]])

    // Pipes overhead, high enough for everybody.
    for (const f of [0.03, 0.075, 0.33, 0.655, 0.94]) {
      const g = G(), W = FENCE + 3
      for (const [dz, m] of [[0, COPPER], [1.4, STEEL]] as const) M(g, tube([[-W, 0, dz], [-W, 10.4, dz], [-W + 1.6, 12, dz], [W - 1.6, 12, dz], [W, 10.4, dz], [W, 0, dz]], 0.42, 40), m)
      for (const s of [-1, 1]) M(g, torus(1, 0.2, 6, 16), C.red, [s * W, 4, -0.8])
      site.place(g, f, 0)
    }
    const at = (n: number, min: number, max: number) => site.beside(many(n), min, max, (x, z) => Math.hypot(x, z) < 270).map((p): Spot3 => [...p, 0.9 + rnd() * 0.4, rnd() * 6])
    site.scatter(sack(), at(32, FENCE + 4, 60))
    site.scatter(beerTable(), at(7, FENCE + 9, 60))
    site.scatter(pile(), at(12, FENCE + 14, 110))
    site.scatter(hops(), at(20, FENCE + 12, 120))
    const cap = G()
    M(cap, cyl(0.42, 0.5, 0.16, 12), C.gold, [0, 0.12, 0])
    M(cap, cyl(0.3, 0.3, 0.18, 10), petals[0], [0, 0.13, 0])
    site.scatter(cap, at(90, FENCE + 1.4, 24), { shadow: false })
  },
}
