// The S-Bahn tunnel under Munich at night: Hackerbrücke, the platforms, the pit of the second
// tunnel, the escalators, back over ground past lit windows.
import * as THREE from 'three'
import { blots, strands } from '../grounds'
import { box, canvasTex, cyl, DISPLAY, G, GLOW, L, M, rbox, S, shape, slab, smooth, sph, type Spot3, TEX, tube } from '../kit'
import { C } from '../models'
import { folk, signTex } from '../props'
import { halos, moon, stars } from '../sky'
import { FENCE, type MapLook } from '../world'
import { frauenkirche } from './muenchen'

const LR = [-1, 1], red = S('#d2232a'), steel = S('#8d949b'), dark = S('#2b2f36'), pane = S('#26304a'), glass = GLOW('#ffe6a8'), concrete = S('#8f9196')

/** The blue board every station has. */
function board(text: string, w = 9) {
  const g = G(), face = TEX(signTex(text, '', '#1a4f9c', 1024, 170), { emissive: '#ffffff', emissiveMap: signTex(text, '', '#1a4f9c', 1024, 170), emissiveIntensity: 0.45 })
  M(g, box(w, w * 0.18, 0.24), dark, [0, 0, 0])
  for (const s of LR) M(g, new THREE.PlaneGeometry(w * 0.98, w * 0.163), face, [0, 0, s * 0.14], [0, s > 0 ? 0 : Math.PI, 0]), M(g, cyl(0.06, 0.06, 1.4, 5), steel, [s * w * 0.4, 1.4, 0])
  return g
}
/** What the display says about the next train. */
function delay(line: string, what: string) {
  const g = G(), W = FENCE + 1
  const tex = canvasTex(512, 160, (x) => {
    x.fillStyle = '#0d1420'
    x.fillRect(0, 0, 512, 160)
    x.textBaseline = 'middle'
    x.fillStyle = '#ffd24a'
    for (const [text, y] of [[line, 50], [what, 114]] as const) {
      x.font = `800 48px ${DISPLAY}`
      x.font = `800 ${48 * Math.min(1, 470 / x.measureText(text).width)}px ${DISPLAY}`
      x.fillText(text, 20, y)
    }
  })
  for (const s of LR) M(g, box(0.5, 9, 0.5), steel, [s * W, 4.5, 0])
  M(g, box(W * 2, 0.4, 0.4), steel, [0, 8.9, 0])
  M(g, box(10.4, 3.3, 0.5), dark, [0, 7, 0])
  M(g, new THREE.PlaneGeometry(10, 3.1), new THREE.MeshBasicMaterial({ map: tex }), [0, 7, -0.27], [0, Math.PI, 0])
  return g
}
function carriage(front: boolean) {
  const g = G(), n = 17
  M(g, rbox(2.9, 2.7, n - 0.3, 0.3), red, [0, 1.85, 0])
  M(g, box(2.94, 1, n - 1.4), glass, [0, 2.2, 0])
  M(g, box(2.96, 0.24, n - 0.6), C.white, [0, 1.35, 0])
  M(g, box(2.3, 0.4, n - 1), steel, [0, 3.3, 0])
  M(g, box(2.4, 0.5, n - 1), C.black, [0, 0.35, 0])
  for (const z of [-5.6, 0, 5.6]) for (const s of LR) M(g, box(0.06, 2, 1.7), S('#a51b21'), [s * 1.47, 1.7, z]), M(g, box(0.07, 0.9, 1.3), glass, [s * 1.49, 2.2, z])
  const z = ((n - 0.3) / 2) * (front ? 1 : -1)
  M(g, box(2.3, 1.2, 0.1), S('#1a2230'), [0, 2.3, z])
  for (const s of LR) M(g, sph(0.24, 9, 7), GLOW(front ? '#fff8dc' : '#ff3322'), [s * 0.95, 1.05, z])
  if (front) {
    M(g, box(1.7, 0.42, 0.12), C.black, [0, 3.05, z])
    M(g, new THREE.PlaneGeometry(1.6, 0.36), new THREE.MeshBasicMaterial({ map: signTex('S8 Ned einsteign', '', '#111111', 512, 112) }), [0, 3.05, z + 0.08])
  }
  return g
}
/** Here to see your ticket. */
function inspector() {
  const g = G(), blue = S('#26406b')
  for (const x of LR) M(g, cyl(0.16, 0.15, 0.9, 7), dark, [x * 0.19, 0.45, 0]), M(g, box(0.24, 0.13, 0.44), C.black, [x * 0.19, 0.07, 0.07])
  M(g, sph(0.46, 11, 8), blue, [0, 1.35, 0], [0, 0, 0], [0.95, 1.2, 0.8])
  M(g, box(0.1, 0.6, 0.05), red, [0, 1.4, 0.37])
  M(g, sph(0.3, 10, 8), C.skin, [0, 2.12, 0.03])
  M(g, box(0.4, 0.09, 0.08), S('#5b4030'), [0, 2.02, 0.31])
  M(g, cyl(0.38, 0.33, 0.2, 12), blue, [0, 2.4, 0])
  M(g, cyl(0.34, 0.34, 0.07, 12), red, [0, 2.32, 0])
  M(g, box(0.5, 0.04, 0.26), C.black, [0, 2.3, 0.33])
  M(g, cyl(0.1, 0.11, 0.7, 6), blue, [0.42, 1.55, 0.3], [-1.2, 0, 0.1])
  M(g, box(0.34, 0.5, 0.1), C.black, [0.46, 1.65, 0.72])
  M(g, box(0.26, 0.2, 0.02), GLOW('#9fe0a0'), [0.46, 1.74, 0.66])
  M(g, box(0.4, 0.5, 0.2), C.leather, [-0.5, 0.95, 0])
  return g
}
/** Iron arches of the Hackerbrücke, one on each side, two in a row. */
function arches() {
  const g = G(), W = FENCE + 1.4, paint = S('#6f8f86')
  for (const s of LR) {
    M(g, tube(Array.from({ length: 11 }, (_, i): [number, number, number] => [s * W, 0.4 + Math.sin((i / 10) * Math.PI) * 5.6, (i / 10 - 0.5) * 33]), 0.36, 22), paint)
    for (let i = 1; i < 10; i++) {
      const h = Math.sin((i / 10) * Math.PI) * 5.6
      M(g, box(0.2, h, 0.2), paint, [s * W, 0.4 + h / 2, (i / 10 - 0.5) * 33])
    }
    M(g, box(0.5, 0.5, 34), paint, [s * W, 0.5, 0])
  }
  return g
}
function lampPost() {
  const g = G()
  M(g, cyl(0.12, 0.17, 6.4, 5), dark, [0, 3.2, 0])
  M(g, box(0.16, 0.16, 1.9), dark, [0, 6.4, 0.8])
  M(g, sph(0.36, 6, 4), GLOW('#ffe2a0'), [0, 6.2, 1.7], [0, 0, 0], [1, 0.6, 1.3])
  return g
}
function crane() {
  const g = G(), y = S('#e8a21c')
  for (let i = 0; i < 12; i++) M(g, box(1.7, 3, 1.7), i % 2 ? y : L('#c98a14'), [0, 1.5 + i * 3, 0])
  M(g, box(1.2, 1.4, 34), y, [0, 37, 9])
  M(g, box(2.6, 3, 4), concrete, [0, 36, -9])
  M(g, cyl(0.05, 0.05, 16, 4), C.black, [0, 28.5, 22])
  M(g, box(4, 1.4, 1.6), steel, [0, 20, 22])
  M(g, sph(0.4, 6, 5), GLOW('#ff3322'), [0, 40, 0])
  return g
}
function kiosk() {
  const g = G()
  M(g, box(6, 3.2, 3), S('#f0d28a'), [0, 1.6, 0])
  M(g, box(5.4, 1.3, 0.2), glass, [0, 1.9, 1.5])
  M(g, box(6.6, 0.4, 4), red, [0, 3.3, 0.4])
  M(g, new THREE.PlaneGeometry(5.6, 1), TEX(signTex('Leberkas', '', '#a3202b', 768, 137)), [0, 4, 0.8])
  M(g, box(5.8, 1.1, 0.14), dark, [0, 4, 0.7])
  return g
}
/** Four floors, some still up. */
function nightHouse(w: number, h: number, d: number, wall: string, k: number) {
  const g = G(), m = S(wall)
  M(g, box(w, h, d), m, [0, h / 2, 0])
  M(g, box(w + 0.1, 2.6, d + 0.1), S('#b9b2a4'), [0, 1.3, 0])
  M(g, slab(shape([[-d / 2 - 0.3, 0], [d / 2 + 0.3, 0], [0, d * 0.42]]), w + 0.4), S('#7d3d33'), [-w / 2 - 0.2, h, 0], [0, Math.PI / 2, 0])
  for (let y = 4.2, q = k; y < h - 1; y += 2.9)
    for (let i = 0; i < 4; i++, q++) M(g, box(1.1, 1.7, 0.12), (q * 7) % 5 < 2 ? glass : pane, [(i / 3 - 0.5) * w * 0.74, y, d / 2 + 0.03])
  for (const x of [-0.3, 0.3]) M(g, box(w * 0.3, 1.7, 0.12), k % 2 ? pane : glass, [x * w, 1.2, d / 2 + 0.06])
  return g
}
/** Tiles over the arch: `band` is the colour of the station. */
const tiled = (base: string, band: string) => new THREE.MeshLambertMaterial({ map: canvasTex(512, 128, (x, w, h) => {
  x.fillStyle = base
  x.fillRect(0, 0, w, h)
  x.fillStyle = band
  for (const u of [0.1, 0.84]) x.fillRect(u * w, 0, 0.06 * w, h)
  x.fillStyle = 'rgba(0,0,0,.2)'
  for (let i = 0; i < 32; i++) x.fillRect((i * w) / 32, 0, 2, h)
  for (let i = 0; i < 4; i++) x.fillRect(0, (i * h) / 4, w, 2)
}, [1, 1]) })

export const stamm: MapLook = {
  sky: [[0, '#0b1230'], [0.42, '#26345f'], [0.7, '#c9755a']],
  fog: ['#3a3f5c', 110, 700],
  light: { sky: '#c9d4ff', ground: '#6a5f5c', ambient: 1.75, sun: '#ffd9ad', power: 1.6, from: [-30, 56, 22] },
  land: { stripes: ['#5a5f66', '#555a61'], dry: '#6f6a62', rock: '#4c4f57' },
  hills: (x, z) => 3 + smooth(210, 300, Math.hypot(x, z)) * 10 + Math.sin(x * 0.04) * Math.cos(z * 0.05),
  shore: 22,
  bridge: { deck: '#8f9196', pillar: '#7d8087', every: 24 },
  road: {
    base: '#6c6f75', rut: '30,30,34', pebbles: [], verge: '#a9a59a', kerb: ['#ffd24a', '#26282e'], rail: '#aeb4ba', post: '#6c7178', planks: ['#ffd24a', '#2b2b30'],
    paint(x, w, h) {
      blots('#6c6f75', ['rgba(20,20,26,.07)', 'rgba(255,255,255,.05)'], 40, 0.11, 5)(x, w, h)
      x.fillStyle = 'rgba(20,20,26,.35)'
      for (let i = 0; i < 4; i++) x.fillRect(0, (i * h) / 4, w, 3), x.fillRect((i * w) / 4, 0, 3, h)
      // The ribbed strip you are supposed to wait behind.
      for (const u of [0.05, 0.93]) {
        x.fillStyle = '#f3f0e4'
        x.fillRect(u * w, 0, 0.022 * w, h)
      }
    },
  },
  banner: { front: 'Hackerbrücke', back: 'Vorsicht an der Bahnsteigkante', bg: '#1a4f9c', frame: '#8d949b' },
  soft: { paint: blots('#7a6248', ['#5f4b36', '#94785a', '#4d3c2b'], 200, 0.05, 7), dust: '#94785a' },
  wild: strands('#6a6557', ['#827c68', '#565246', '#9a9176'], 260, 0.07, 5),
  pit: { wall: '#6b625a', says: 'Baugrube Marienhof!', splash: ['#94785a', '#b59a78'] },
  hole: { inside: '#121317', rim: '#ff8a1e' },
  train: { car: carriage, says: 'Zurückbleiben, bitte!' },
  dust: '#c9c5bb',
  crosser: { build: inspector, voice: 'oma', says: 'Fahrkarten, bitte! 60 Euro' },

  decor(site) {
    const { rnd, many } = site
    stars(site, 0.2)
    moon(site)
    for (const f of [0.0105, 0.027]) site.place(arches(), f, 0)
    site.place(delay('S8 Flughafen', 'fällt heute aus'), 0.052, 0)
    site.place(delay('Stammstrecke', 'Signalstörung seit 1972'), 0.126, 0)
    site.place(delay('Zweite Stammstrecke', 'Eröffnung: ja, irgendwann'), 0.317, 0)
    site.place(delay('Rolltreppe', 'zwei gehen, eine geht zurück'), 0.594, 0)
    site.place(delay('Ersatzverkehr mit Karts', 'in 1 min'), 0.76, 0)
    site.sign(0.13, 13.5, 'Sperrengeschoss', 'Da oben kommt koa Zug', '#1a4f9c')
    site.sign(0.596, 13.5, 'Aufzug', 'Außer Betrieb', '#a3202b')
    site.sign(0.41, -13.5, 'Baustelle', '7 Milliarden, bis jetzt', '#a3202b')
    site.sign(0.885, 13.5, 'Fahrkarten', 'Automat nimmt nur D-Mark', '#1a4f9c')

    // Under ground.
    site.tube(0.168, 0.252, { wall: tiled('#3f5f9c', '#ff8a2b'), shell: concrete, high: 9, lamps: '#f4f8ff' })
    site.tube(0.168, 0.252, { lat: 22, wall: tiled('#d8c9a0', '#2f7a5a'), shell: concrete, high: 8.4, lamps: '#fff0c8' })
    site.tube(0.432, 0.566, { wall: tiled('#b9bcc0', '#d2232a'), shell: concrete, high: 9, lamps: '#f4f8ff' })
    for (const [f, name] of [[0.176, 'Karlsplatz (Stachus)'], [0.21, 'Marienplatz'], [0.244, 'Isartor'], [0.45, 'Marienhof'], [0.5, 'Tiefer geht’s ned'], [0.55, 'Ostbahnhof']] as const) site.placeAt(board(name), f, 0, 0, 6.9)
    site.place(crane(), 0.352, -36, 0.8)
    site.place(crane(), 0.41, 34, 2)
    site.place(crane(), 0.318, 30, -1)
    const cabin = G()
    M(cabin, box(6, 2.8, 2.6), S('#e8a21c'), [0, 1.4, 0])
    M(cabin, box(1.6, 1, 0.1), glass, [1.3, 1.7, 1.32])
    M(cabin, box(6, 2.8, 2.6), S('#4d86b0'), [0.4, 4.2, 0])
    M(cabin, box(1.6, 1, 0.1), glass, [1.7, 4.5, 1.32])
    site.scatter(cabin, site.row([[0.3, 15, 1, Math.PI / 2], [0.316, 15.4, 1, Math.PI / 2], [0.41, 15, 1, Math.PI / 2], [0.42, 15.6, 1, Math.PI / 2], [0.396, -16, 1, -Math.PI / 2]]))

    // Above it.
    site.stand(frauenkirche(), 20, -10, 0.6)
    const HOUSES = [['#d9b87a', 13], ['#c99a86', 15], ['#b9bdb0', 12], ['#d6c8a6', 16], ['#93a5b5', 13.5]] as const
    const night = HOUSES.map(([c, h], i) => {
      const o = nightHouse(10.5, h, 9, c, i)
      return { o, w: 10.5, d: 9 }
    })
    for (const [a, b, sides] of [[0.975, 0.999, [1, -1]], [0.03, 0.12, [1, -1]], [0.725, 0.78, [1, -1]], [0.78, 0.862, [-1]], [0.865, 0.97, [1, -1]]] as [number, number, number[]][]) site.street(night, a, b, { sides })
    site.scatter(kiosk(), site.row([[0.742, -15, 1, -Math.PI / 2], [0.9, 15, 1, Math.PI / 2], [0.106, 15, 1, Math.PI / 2]]))
    const posts = [...Array.from({ length: 16 }, (_, i) => 0.035 + i * 0.0062), ...Array.from({ length: 40 }, (_, i) => 0.728 + i * 0.0066)].map((f, i): [number, number, number, number] => [f, i % 2 ? 11.8 : -11.8, 1, i % 2 ? Math.PI / 2 : -Math.PI / 2])
    site.scatter(lampPost(), site.row(posts), { shadow: false })
    halos(site, posts.map(([f, lat]) => {
      const p = site.at(f, lat * 0.82)
      return [p.x, p.y + 0.16, p.z, 5]
    }))
    site.crowd([0, 1, 2, 3, 4, 5].map(folk), [[0.955, 1.045, 14], [0.1, 0.13, 4], [0.285, 0.315, 4], [0.575, 0.6, 3], [0.72, 0.78, 5], [0.88, 0.92, 5]])
    const block = G()
    M(block, slab(shape([[-9, 0], [9, 0], [9, 22], [4, 22], [4, 27], [-9, 27]]), 12), S('#3a4058'), [0, 0, -6])
    for (let i = 0; i < 34; i++) M(block, box(1.1, 1.3, 0.1), (i * 7) % 5 < 2 ? glass : S('#1f2438'), [-7.4 + (i % 7) * 2.4, 3 + Math.floor(i / 7) * 4, 6.05]), M(block, box(1.1, 1.3, 0.1), (i * 3) % 4 < 1 ? glass : S('#1f2438'), [-7.4 + (i % 7) * 2.4, 3 + Math.floor(i / 7) * 4, -6.05])
    site.scatter(block, site.beside(many(40), FENCE + 22, 95, (x, z) => Math.hypot(x, z) < 320).map((p): Spot3 => [p[0], p[1] - 1, p[2], 0.8 + rnd() * 0.7, Math.floor(rnd() * 4) * 1.57]), { shadow: false })
  },
}
