// The regulars' table in the Bräustüberl, with the regulars still sitting at it.
import * as THREE from 'three'
import { blots, strands, wheel } from '../grounds'
import { bake, box, canvasTex, cone, cyl, DISPLAY, G, GLOW, lathe, live, M, rbox, S, sph, type Spot3, TAU, TEX, torus, tube, type V } from '../kit'
import { buildItem, C } from '../models'
import { folk, signTex } from '../props'
import { boards, room } from '../room'
import { FENCE, type MapLook } from '../world'

const GLASS = S('#f2c14a'), FOAM = S('#fffaf0'), CHINA = S('#f7f5ee'), CLAY = S('#9aa3ad')

/** A Maß, `r` wide. */
function mass(r: number, full = 1) {
  const g = G(), h = r * 2.5, rim = S('#e9f1f0')
  M(g, cyl(r * 1.02, r, h * full * 0.86, 20), GLASS, [0, h * full * 0.43 + h * 0.06, 0])
  M(g, cyl(r * 1.06, r * 1.08, h * 0.08, 20), rim, [0, h * 0.04, 0])
  for (let i = 0; i < 10; i++) M(g, sph(r * 0.22, 7, 5), S('#ffd977'), [Math.cos((i / 10) * TAU) * r * 0.92, h * 0.38, Math.sin((i / 10) * TAU) * r * 0.92], [0, 0, 0], [0.7, 1.7, 0.7])
  if (full > 0.6) {
    M(g, cyl(r * 1.05, r * 1.04, h * 0.14, 20), FOAM, [0, h * 0.95, 0])
    for (let i = 0; i < 8; i++) M(g, sph(r * 0.36, 8, 6), FOAM, [Math.cos(i * 2.4) * r * 0.62, h * 1.03, Math.sin(i * 2.4) * r * 0.62], [0, 0, 0], [1, 0.7, 1])
  } else M(g, cyl(r * 1.05, r * 1.02, h * 0.5, 20, true), S('#dfecea', true), [0, h * 0.75, 0])
  M(g, tube([[r * 0.95, h * 0.82, 0], [r * 1.65, h * 0.8, 0], [r * 1.75, h * 0.4, 0], [r * 0.95, h * 0.22, 0]], r * 0.17, 18), rim)
  return g
}
function stein(r: number) {
  const g = G(), h = r * 2.6
  M(g, lathe([[0, 0], [r * 1.1, 0], [r * 1.12, h * 0.08], [r * 0.98, h * 0.14], [r, h * 0.9], [r * 1.05, h], [0, h]], 24), CLAY)
  for (const y of [0.2, 0.8]) M(g, torus(r * 1.01, r * 0.05, 6, 28), S('#17417f'), [0, h * y, 0], [Math.PI / 2, 0, 0])
  M(g, new THREE.CylinderGeometry(r * 1.02, r * 1.01, h * 0.36, 20, 1, true, -0.9, 1.8), TEX(signTex('Stammtisch', 'seit 1504', '#17417f', 512, 200)), [0, h * 0.5, 0])
  M(g, tube([[-r * 0.95, h * 0.85, 0], [-r * 1.7, h * 0.78, 0], [-r * 1.7, h * 0.35, 0], [-r * 0.95, h * 0.24, 0]], r * 0.17, 18), CLAY)
  M(g, cone(r * 1.08, h * 0.16, 24), S('#b9c0c4'), [0, h * 1.08, 0])
  M(g, sph(r * 0.16, 8, 6), S('#b9c0c4'), [0, h * 1.2, 0])
  return g
}
const SUITS = [['Eichel', '#7a4a1e'], ['Gras', '#2f7a3a'], ['Herz', '#b3232f'], ['Schelln', '#d99a12']] as const
/** A card from the deck they were playing with. */
function card(suit: number, rank: string) {
  const [name, color] = SUITS[suit]
  return TEX(
    canvasTex(256, 400, (x, w, h) => {
      x.fillStyle = '#fdf8e8'
      x.fillRect(0, 0, w, h)
      x.strokeStyle = '#3b2a18'
      x.lineWidth = 8
      x.strokeRect(6, 6, w - 12, h - 12)
      const pip = (cx: number, cy: number, r: number) => {
        x.fillStyle = color
        x.beginPath()
        if (name === 'Herz') {
          x.moveTo(cx, cy + r)
          x.bezierCurveTo(cx - r * 1.9, cy - r * 0.3, cx - r * 0.7, cy - r * 1.4, cx, cy - r * 0.45)
          x.bezierCurveTo(cx + r * 0.7, cy - r * 1.4, cx + r * 1.9, cy - r * 0.3, cx, cy + r)
        } else if (name === 'Gras') {
          x.moveTo(cx, cy - r * 1.1)
          x.quadraticCurveTo(cx + r * 1.6, cy, cx, cy + r)
          x.quadraticCurveTo(cx - r * 1.6, cy, cx, cy - r * 1.1)
        } else x.ellipse(cx, cy, name === 'Eichel' ? r * 0.7 : r * 0.9, r * 0.95, 0, 0, TAU)
        x.fill()
        x.fillStyle = name === 'Schelln' ? '#7a2a1c' : 'rgba(0,0,0,.25)'
        x.fillRect(cx - r * (name === 'Eichel' ? 0.75 : 0.9), cy - r * (name === 'Eichel' ? 0.55 : 0.08), r * (name === 'Eichel' ? 1.5 : 1.8), r * (name === 'Herz' || name === 'Gras' ? 0 : 0.22))
      }
      pip(w * 0.24, h * 0.17, 30)
      pip(w * 0.76, h * 0.83, 30)
      pip(w / 2, h * 0.5, 66)
      x.fillStyle = '#1b1a1e'
      x.textAlign = 'center'
      x.textBaseline = 'middle'
      x.font = `800 74px ${DISPLAY}`
      x.fillText(rank, w * 0.74, h * 0.17)
      x.fillText(rank, w * 0.26, h * 0.83)
    }),
    { side: THREE.DoubleSide },
  )
}
function bowl() {
  const g = G(), sausage = S('#efe9dc')
  M(g, lathe([[0, 0], [5.4, 0], [6, 0.6], [8.6, 5.6], [8.2, 5.7], [5.6, 1.4], [0, 1.2]], 30), CHINA)
  M(g, torus(8.4, 0.28, 6, 36), S('#1f5fae'), [0, 5.6, 0], [Math.PI / 2, 0, 0])
  M(g, cyl(7.7, 7.4, 0.3, 28), S('#cfe0e4'), [0, 4.6, 0])
  for (let i = 0; i < 4; i++) M(g, tube([[-4.4, 4.9, -3.4 + i * 2.2], [0, 5.7, -3 + i * 2.1], [4.6, 5, -3.6 + i * 2.3]], 0.95, 12), sausage)
  for (let i = 0; i < 16; i++) M(g, sph(0.22, 5, 4), C.leaf, [Math.cos(i * 2.4) * (2 + (i % 5)), 5.1, Math.sin(i * 2.4) * (2 + (i % 5))])
  return g
}
function shaker(top: THREE.Material, dots: number) {
  const g = G()
  M(g, cyl(1.7, 2.3, 6, 14), S('#e6eef0'), [0, 3, 0])
  M(g, cyl(1.6, 2.1, 3.4, 14), top, [0, 1.8, 0], [0, 0, 0], 1.12)
  M(g, sph(1.75, 14, 8), S('#b9c0c4'), [0, 6, 0], [0, 0, 0], [1, 0.8, 1])
  for (let i = 0; i < dots; i++) M(g, sph(0.16, 5, 4), C.black, [Math.cos(i * 1.6) * 0.7, 7.2, Math.sin(i * 1.6) * 0.7])
  return g
}
function mustard() {
  const g = G()
  M(g, cyl(3.2, 3, 5.4, 20), S('#c98a12'), [0, 2.7, 0])
  M(g, cyl(3.4, 3.4, 1.2, 20), C.red, [0, 6, 0])
  M(g, new THREE.CylinderGeometry(3.28, 3.12, 2.6, 20, 1, true, -1.1, 2.2), TEX(signTex('Siaßa Senf', 'Koa Ketchup', '#7a2a1c', 512, 220)), [0, 2.8, 0])
  return g
}
function radi() {
  const g = G()
  M(g, cyl(6.4, 6.8, 0.8, 26), C.wood, [0, 0.4, 0])
  M(g, tube(Array.from({ length: 34 }, (_, i): V => [-4.5 + i * 0.27, 2.4 + Math.sin(i * 1.05) * 1.35, Math.cos(i * 1.05) * 1.5]), 0.3, 110), CHINA)
  M(g, cone(0.9, 3, 8), CHINA, [5.4, 2.2, 0], [0, 0, -Math.PI / 2])
  for (let i = 0; i < 4; i++) M(g, tube([[-4.6, 2.4, 0], [-6.4, 3.4 + i * 0.6, -1.4 + i], [-8, 3 + i * 0.4, -2 + i * 1.4]], 0.24, 7), C.leaf)
  return g
}
function lamp() {
  const g = G()
  M(g, cyl(0.7, 0.7, 60, 6), C.dark, [0, 38, 0])
  M(g, lathe([[3, 9], [8, 7.4], [22, 0], [23, -1.4]], 28), S('#2f6b34', true))
  M(g, sph(7, 16, 10), GLOW('#ffe9ad'), [0, 0.5, 0])
  M(g, torus(23, 0.7, 6, 40), C.gold, [0, -1.4, 0], [Math.PI / 2, 0, 0])
  return g
}
/** One of the regulars. He looks at the table, not at you. */
function regular(n: number) {
  const g = G(), skin = S(['#eab48d', '#f1bf98', '#e3a57c'][n % 3]), shirt = [S('#fbf7ea'), S('#c9483f'), S('#7fa3c9'), S('#e9ddb8')][n % 4], vest = [S('#2f6b34'), S('#3b4048'), S('#6b3f1d')][n % 3], hair = S(['#8a4a22', '#d9d6cf', '#4a3524', '#b9b2a6'][n % 4])
  M(g, sph(24, 18, 12), shirt, [0, 14, 0], [0, 0, 0], [1.12, 1.25, 0.78])
  M(g, sph(24, 18, 12), vest, [0, 10, 1.6], [0, 0, 0], [0.98, 1.16, 0.86])
  for (let i = 0; i < 4; i++) M(g, sph(1.1, 8, 6), C.gold, [0, -1 + i * 8, 1.6 + 20.6 * Math.sqrt(1 - ((i * 8 - 11) / 27.8) ** 2)])
  M(g, cyl(7, 8, 8, 14), skin, [0, 44, 0])
  M(g, sph(13, 18, 14), skin, [0, 56, 1], [0, 0, 0], [0.95, 1.08, 0.95])
  M(g, sph(3.4, 10, 8), S('#e07a68'), [0, 54.6, 14.2])
  for (const s of [-1, 1]) {
    M(g, sph(3.4, 9, 7), S('#eb9684'), [s * 7.6, 52, 9.6], [0, 0, 0], [1, 0.8, 0.5])
    M(g, sph(1.9, 9, 7), C.white, [s * 4.7, 59.6, 11.6], [0, 0, 0], [1, 1, 0.5])
    M(g, sph(0.95, 7, 5), C.black, [s * 4.5, 59, 12.6])
    M(g, box(5.6, 1.1, 1.2), hair, [s * 4.9, 63.2, 11.8], [0, 0, s * (n % 2 ? 0.25 : -0.2)])
    M(g, sph(4.6, 10, 7), hair, [s * 3.8, 50.4, 12.4], [0, 0, s * -0.3], [1.35, 0.55, 0.6])
    M(g, sph(3, 8, 6), skin, [s * 12.6, 56, 0], [0, 0, 0], [0.5, 1, 0.8])
    // sleeves and hands on the table
    M(g, tube([[s * 24, 28, 2], [s * 31, 12, 12], [s * 17, 3.8, 29]], 6, 14), shirt)
    M(g, sph(5.6, 10, 8), skin, [s * 15, 4, 31.5], [0, 0, 0], [1.1, 0.8, 1.2])
  }
  if (n % 3 !== 1) {
    const hat = [S('#2f6b34'), S('#5b4632')][n % 2]
    M(g, cyl(17.5, 18, 1.4, 26), hat, [0, 65, 0], [-0.08, 0, 0])
    M(g, cyl(9.5, 13, 11, 22), hat, [0, 70.6, 0], [-0.08, 0, 0])
    M(g, cyl(12.6, 13.1, 2.2, 22), C.gold, [0, 67, 0], [-0.08, 0, 0])
    for (let i = 0; i < 9; i++) M(g, cyl(0.25, 0.9, 13, 4), S('#cbb594'), [12.4, 76, -1], [(i - 4) * 0.12, 0, -0.18])
  } else M(g, sph(13.4, 16, 10), hair, [0, 60, -2.6], [0, 0, 0], [1, 0.95, 0.95])
  return g
}

/** The five-pfennig coin somebody dropped. */
function fuenferl() {
  const g = wheel(1.4, 0.34, S('#b9802e'), S('#e0ad4c'))
  for (const s of [-1, 1]) {
    M(g, torus(1.22, 0.08, 5, 24), S('#b9802e'), [s * 0.18, 0, 0], [0, Math.PI / 2, 0])
    // a 5, in bars
    for (const [y, z, h, d] of [[0.62, 0, 0.16, 0.8], [0.36, -0.32, 0.6, 0.16], [0.08, 0, 0.16, 0.8], [-0.24, 0.32, 0.6, 0.16], [-0.55, 0, 0.16, 0.8]]) M(g, box(0.08, h, d), S('#8a5a1c'), [s * 0.19, y, z * s])
  }
  return g
}

export const stueberl: MapLook = {
  sky: [[0, '#4a2f1a'], [0.4, '#a87442'], [0.7, '#f0cf96']],
  fog: ['#d9ab6c', 190, 980],
  light: { sky: '#fff0d2', ground: '#a87442', ambient: 1.9, sun: '#ffe2a6', power: 2.9, from: [16, 66, 26] },
  land: { stripes: ['#a86c38', '#9c6231'], dry: '#a86c38', rock: '#a86c38', floor: { every: 52, paint: boards(['#b17742', '#a66c39', '#b87f49', '#9f6735'], 4) } },
  hills: () => 0,
  shore: 18,
  road: {
    base: '#f7f2e4', rut: '0,0,0', pebbles: [], verge: '#fdfaf0', kerb: ['#d9a765', '#7a4a22'], rail: '#d9a765', post: '#7a4a22', planks: ['#f4ead0', '#e6d8b4'],
    // the long runner with the blue checks
    paint(x, w, h) {
      x.fillStyle = '#f7f2e4'
      x.fillRect(0, 0, w, h)
      x.fillStyle = 'rgba(43,120,197,.34)'
      for (let i = 0; i < 6; i++) {
        x.fillRect(((i + 0.25) * w) / 6, 0, w / 12, h)
        x.fillRect(0, ((i + 0.25) * h) / 6, w, h / 12)
      }
      x.fillStyle = '#1f5fae'
      for (const u of [0.025, 0.955]) x.fillRect(u * w, 0, 0.02 * w, h)
    },
  },
  banner: { front: 'Bräustüberl', back: 'Oane geht no', bg: '#2f6b34' },
  soft: { paint: blots('#c79a1e', ['#dbb136', '#a87d12', '#e6c65a', '#b88a18'], 70, 0.06), dust: '#dbb136' },
  wild: strands('#d9cf9a', ['#efe8c0', '#c4b878', '#f7f2d4', '#b8ab66'], 360, 0.16, 6),
  pit: { wall: '#7a4a22', says: 'Off the table!', splash: ['#d9a765', '#a86c38'] },
  roller: { build: fuenferl, says: 'A Fünferl. That hurt' },
  dust: '#fff8e2',
  crosser: { build: () => bake(mass(1.05)), voice: 'waldi', says: 'That was somebody’s Maß' },

  decor(site) {
    site.sign(0.096, -13.5, 'Tischkantn', 'Do geht’s abi', '#a3202b')
    site.sign(0.246, -13.5, 'Sauerkraut', 'Kürzer, aber sauer', '#2f6b34')
    site.sign(0.512, -13.5, 'Tischkantn', 'Scho wieda', '#a3202b')
    const { rnd, many } = site
    room(site, {
      height: 176,
      every: 153,
      wall(x, w, h) {
        boards(['#8a5a30', '#7f5129', '#946338'], 12)(x, w, h)
        x.fillStyle = '#f0dfb8'
        x.fillRect(0, 0, w, h * 0.42)
        x.fillStyle = '#5b3a1c'
        x.fillRect(0, h * 0.41, w, h * 0.035)
        // window with evening behind bull's-eye panes
        x.fillStyle = '#5b3a1c'
        x.fillRect(w * 0.095, h * 0.08, w * 0.31, h * 0.305)
        for (let i = 0; i < 4; i++)
          for (let j = 0; j < 4; j++) {
            x.fillStyle = ['#ffcf7a', '#f6b85a', '#ffdf9e'][(i + j) % 3]
            x.beginPath()
            x.ellipse(w * (0.142 + i * 0.072), h * (0.13 + j * 0.068), w * 0.033, h * 0.0287, 0, 0, TAU)
            x.fill()
          }
        // antlers and a picture
        x.strokeStyle = '#e9d9b4'
        x.lineWidth = 9
        for (const s of [-1, 1]) {
          x.beginPath()
          x.moveTo(w * 0.6, h * 0.34)
          x.quadraticCurveTo(w * (0.6 + s * 0.09), h * 0.3, w * (0.6 + s * 0.08), h * 0.1)
          x.moveTo(w * (0.6 + s * 0.075), h * 0.25)
          x.lineTo(w * (0.6 + s * 0.12), h * 0.16)
          x.stroke()
        }
        x.fillStyle = '#6b3f1d'
        x.beginPath()
        x.ellipse(w * 0.6, h * 0.36, w * 0.028, h * 0.07, 0, 0, TAU)
        x.fill()
        x.fillStyle = '#f0b429'
        x.fillRect(w * 0.77, h * 0.12, w * 0.15, h * 0.26)
        x.fillStyle = '#7fb0cf'
        x.fillRect(w * 0.782, h * 0.14, w * 0.126, h * 0.22)
        x.fillStyle = '#f4f7fa'
        x.beginPath()
        x.moveTo(w * 0.79, h * 0.36)
        x.lineTo(w * 0.84, h * 0.18)
        x.lineTo(w * 0.9, h * 0.36)
        x.fill()
      },
      ceiling: boards(['#7a4d28', '#6f4522'], 2),
    })
    // They sit all around; one of them is losing.
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + 0.2, x = Math.sin(a) * 246, z = Math.cos(a) * 246
      const man = live(regular(i))
      site.stand(man, x, z, Math.atan2(-x, -z), -4)
      const y = man.position.y, yaw = man.rotation.y
      site.tick((t) => {
        man.position.y = y + Math.sin(t * 0.8 + i * 2) * 0.7
        man.rotation.set(0, yaw + Math.sin(t * 0.35 + i) * 0.07, Math.sin(t * 0.5 + i * 1.7) * 0.02)
      })
    }
    const light = lamp()
    light.position.set(40, 108, 0)
    site.root.add(bake(light))

    // what is on the table
    site.stand(bowl(), -52, 60, 0.4)
    site.stand(radi(), 96, 6, 0.7)
    const dish = buildItem('brezn')
    dish.scale.setScalar(9)
    dish.rotation.x = -Math.PI / 2
    const brezn = G()
    brezn.add(dish)
    site.stand(brezn, 12, 78, 0.5, 2.6)
    const second = G(), dish2 = buildItem('brezn')
    dish2.scale.setScalar(7.5)
    dish2.rotation.x = -Math.PI / 2
    second.add(dish2)
    site.stand(second, -52, -56, 2, 2.2)

    const things = [
      { o: mass(4.2), w: 14, d: 10 },
      { o: stein(3.8), w: 13, d: 9 },
      { o: shaker(S('#fbfbfb'), 5), w: 5.4, d: 5.4 },
      { o: mass(4.2, 0.35), w: 14, d: 10 },
      { o: mustard(), w: 7.4, d: 7.4 },
      { o: shaker(S('#3b3431'), 7), w: 5.4, d: 5.4 },
    ]
    site.street(things, 0.95, 0.998, { gap: 4 })
    site.street(things, 0.004, 0.1, { gap: 4 })
    site.street(things, 0.16, 0.24, { gap: 13 })
    site.street(things, 0.25, 0.33, { gap: 13, sides: [1] })
    site.street(things, 0.345, 0.4, { gap: 13 })
    site.street(things, 0.44, 0.59, { gap: 12 })
    site.street(things, 0.68, 0.93, { gap: 13 })

    // cards leaning on whatever was there, and some lying about
    const deck: [number, string][] = [[0, 'O'], [2, 'S'], [3, 'U'], [1, 'K'], [2, 'O'], [0, 'S'], [3, '9'], [1, 'O']]
    const faces = deck.map(([s, r]) => card(s, r))
    ;[[0.115, 15], [0.22, -15], [0.33, 15], [0.47, -15], [0.55, 15], [0.72, -15], [0.83, 15], [0.905, -15]].forEach(([f, lat], i) => {
      const g = G()
      M(g, box(9.4, 14.6, 0.16), CHINA, [0, 7.1, 0.12], [-0.22, 0, 0])
      M(g, new THREE.PlaneGeometry(9.2, 14.4), faces[i], [0, 7.1, 0], [0.22, Math.PI, 0])
      site.place(g, f, lat, lat > 0 ? 0.35 : -0.35)
    })
    faces.forEach((m, i) => {
      const g = G()
      M(g, box(9.4, 0.12, 14.6), CHINA, [0, 0.06, 0])
      M(g, new THREE.PlaneGeometry(9.2, 14.4), m, [0, 0.14, 0], [-Math.PI / 2, 0, 0])
      site.scatter(g, site.beside(2, FENCE + 9, 60, (x, z) => Math.hypot(x, z) < 205).map((p): Spot3 => [p[0], p[1] + 0.15, p[2], 1.1, rnd() * 6]), { shadow: false })
    })
    const mat = G(), print = TEX(canvasTex(256, 256, (x, w) => {
      x.fillStyle = '#efe4c8'
      x.fillRect(0, 0, w, w)
      x.strokeStyle = '#a3202b'
      x.lineWidth = 12
      x.beginPath()
      x.arc(w / 2, w / 2, w * 0.41, 0, TAU)
      x.stroke()
      x.fillStyle = '#17417f'
      x.textAlign = 'center'
      x.font = `800 58px ${DISPLAY}`
      x.fillText('Bräu', w / 2, w * 0.48)
      // the tally
      x.fillStyle = '#3b3431'
      for (let i = 0; i < 4; i++) x.fillRect(w * (0.36 + i * 0.07), w * 0.58, 6, 44)
      x.fillRect(w * 0.32, w * 0.66, w * 0.32, 6)
    }))
    M(mat, cyl(5, 5, 0.3, 28), CHINA, [0, 0.15, 0])
    M(mat, new THREE.CircleGeometry(4.9, 28), print, [0, 0.32, 0], [-Math.PI / 2, 0, 0])
    site.scatter(mat, site.beside(many(20), FENCE + 7, 70, (x, z) => Math.hypot(x, z) < 212).map((p): Spot3 => [p[0], p[1] + 0.1, p[2], 1, rnd() * 6]), { shadow: false })
    const coin = G()
    M(coin, cyl(1.7, 1.7, 0.36, 20), C.gold, [0, 0.2, 0])
    M(coin, cyl(1.2, 1.2, 0.4, 16), S('#c9ccd0'), [0, 0.2, 0])
    site.scatter(coin, site.beside(many(50), FENCE + 2.6, 34).map((p): Spot3 => [...p, 0.8 + rnd() * 0.5, 0]))
    const crumb = G()
    M(crumb, new THREE.DodecahedronGeometry(0.42, 0), S('#c07a35'))
    site.scatter(crumb, site.beside(many(110), FENCE + 1.4, 26).map((p): Spot3 => [...p, 0.6 + rnd() * 0.8, rnd() * 6]), { shadow: false })

    // the board that says whose table this is, in the middle where everybody passes it
    const board = G()
    M(board, cyl(5.6, 6.4, 1.6, 24), C.iron, [0, 0.8, 0])
    for (const s of [-1, 1]) M(board, cyl(0.45, 0.45, 15, 8), C.gold, [s * 8, 12, 0], [0, 0, s * -0.06])
    M(board, cyl(0.6, 0.6, 6, 8), C.gold, [0, 4, 0])
    M(board, rbox(19, 6.4, 0.9, 0.4), C.dark, [0, 9.4, 0])
    for (const s of [-1, 1]) M(board, new THREE.PlaneGeometry(18, 5.6), TEX(signTex('Stammtisch', 'Ned hocka bleim: fahrn!', '#2f6b34', 768, 240)), [0, 9.4, s * 0.5], [0, s < 0 ? Math.PI : 0, 0])
    site.stand(board, -8, -78, 0.2)

    site.sign(0.575, -13.5, 'Trumpf sticht!', 'Obacht, Faust', '#a3202b')
    site.sign(0.39, 13.5, 'Bierfilzl', 'Drüber, ned drunter', '#17417f')
    site.sign(0.725, 13.5, 'Maß rutscht', 'De Bedienung zielt guad', '#2f6b34')
    site.sign(0.12, -13.5, 'Sperrstund', 'Wann de Letzte leer is', '#17417f')
    site.crowd([0, 1, 2, 3, 4, 5].map(folk), [[0.955, 1.06, 11], [0.6, 0.67, 8], [0.38, 0.43, 4], [0.73, 0.79, 6]])
  },
}
