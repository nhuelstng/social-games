// From the main station to the airport in ten minutes: the speech, built. Check-in on three floors,
// a Transrapid after all, and an apron where four roads cross the runway of thought.
import * as THREE from 'three'
import { blots, strands } from '../grounds'
import { bake, box, canvasTex, cone, cyl, G, GLOW, L, live, M, rbox, S, shape, slab, smooth, sph, type Spot3, TAU, TEX, torus } from '../kit'
import { C } from '../models'
import { folk, signTex, spruce } from '../props'
import { FENCE, type MapLook } from '../world'

const LR = [-1, 1], white = S('#f7f8fa'), glass = S('#5f8db0'), steel = S('#aab3bd'), dark = S('#3a424c'), navy = S('#123a72'), orange = S('#f08a1e'), concrete = S('#c4c8cb')

/** Airliner looking along +z, `s` = 1 is 40 m long. */
function plane(tail = '#1f5fae') {
  const g = G()
  M(g, cyl(2, 2, 28, 16), white, [0, 4.4, 0], [Math.PI / 2, 0, 0])
  M(g, sph(2, 16, 10), white, [0, 4.4, 14], [0, 0, 0], [1, 1, 1.9])
  M(g, cone(2, 8, 16), white, [0, 4.9, -18], [-Math.PI / 2 - 0.1, 0, 0])
  M(g, box(2.7, 0.7, 1), C.black, [0, 5.3, 16.2], [0.4, 0, 0])
  for (const x of LR) {
    M(g, box(0.08, 0.55, 24), S('#26486e'), [x * 2, 4.9, 0])
    M(g, slab(shape([[0, 0], [17, -7.5], [17, -9.6], [0, -6]]), 0.35), S('#d6dce3'), [x * 1.4, 3.6, 4], [Math.PI / 2, 0, 0], [x, 1, 1])
    M(g, slab(shape([[0, 0], [5.6, -3], [5.6, -4.2], [0, -2.6]]), 0.25), S('#d6dce3'), [x * 0.7, 5.4, -17], [Math.PI / 2, 0, 0], [x, 1, 1])
    M(g, cyl(1, 0.85, 3.6, 12), S(tail), [x * 6.4, 2.6, 1.8], [Math.PI / 2, 0, 0])
    M(g, cyl(0.8, 0.8, 0.1, 12), C.black, [x * 6.4, 2.6, 3.65], [Math.PI / 2, 0, 0])
    M(g, cyl(0.55, 0.55, 0.5, 10), C.black, [x * 1.9, 0.6, -2], [0, 0, Math.PI / 2])
    M(g, cyl(0.12, 0.12, 2, 6), steel, [x * 1.9, 1.7, -2])
  }
  M(g, slab(shape([[0, 0], [-3.4, 7], [-5.8, 7], [-6, 0]]), 0.4), S(tail), [-0.2, 5.8, -14.5], [0, -Math.PI / 2, 0])
  M(g, cyl(0.45, 0.45, 0.5, 10), C.black, [0, 0.5, 11], [0, 0, Math.PI / 2])
  M(g, cyl(0.12, 0.12, 2, 6), steel, [0, 1.6, 11])
  return g
}
function towerOfControl() {
  const g = G()
  M(g, cyl(3, 4.4, 40, 14), white, [0, 20, 0])
  for (const y of [8, 18, 28]) M(g, cyl(3.9 - y * 0.02, 4 - y * 0.02, 0.8, 14), navy, [0, y, 0])
  M(g, cyl(8, 4.6, 5, 14), concrete, [0, 42, 0])
  M(g, cyl(8.8, 8, 4.6, 14), glass, [0, 46.6, 0])
  M(g, cyl(9.2, 9.2, 0.9, 14), white, [0, 49.4, 0])
  M(g, cyl(0.2, 0.3, 9, 6), C.red, [0, 54, 0])
  M(g, sph(0.6, 8, 6), GLOW('#ff3b30'), [0, 58.6, 0])
  return g
}
/** Glass and steel, front along +z. */
function terminal(w: number, text: string) {
  const g = G()
  M(g, box(w, 12, 16), glass, [0, 6, 0])
  for (let x = -w / 2; x <= w / 2; x += 5) M(g, box(0.5, 12.4, 16.5), white, [x, 6.1, 0])
  M(g, box(w + 0.6, 0.6, 16.6), white, [0, 4.4, 0])
  M(g, slab(shape([[-10.5, 0], [0, 2.4], [11.5, 0.6], [11.5, 1.4], [0, 3.4], [-10.5, 1]]), w + 4), white, [w / 2 + 2, 12, 0], [0, -Math.PI / 2, 0])
  M(g, box(Math.min(w - 4, 22), 3, 0.4), navy, [0, 9.4, 8.4])
  M(g, new THREE.PlaneGeometry(Math.min(w - 4.6, 21.4), 2.6), TEX(signTex(text, '', '#123a72', 1024, 128)), [0, 9.4, 8.65])
  return g
}
/** The hall of the main station, which is where everybody starts, practically. */
function station() {
  const g = G(), W = FENCE + 1.4
  for (const s of LR) {
    M(g, box(10, 15, 12), S('#d8c7a0'), [s * (W + 5), 7, 0])
    for (const y of [4, 10]) for (const x of [-2.6, 2.6]) M(g, box(2, 3, 0.2), glass, [s * (W + 5) + x, y, -6.05])
  }
  M(g, box(W * 2 + 20, 5, 11), S('#c9b68c'), [0, 13.2, 0])
  M(g, box(W * 2 + 21, 0.8, 12), S('#a8946a'), [0, 16, 0])
  M(g, new THREE.PlaneGeometry(24, 3.6), TEX(signTex('München Hbf', 'praktisch scho am Flughafen', '#123a72', 1024, 154)), [0, 13.2, -5.6], [0, Math.PI, 0])
  M(g, cyl(2.1, 2.1, 0.5, 24), white, [0, 18.6, -5.4], [Math.PI / 2, 0, 0])
  // Ten minutes, for ever.
  M(g, box(0.22, 1.4, 0.1), C.black, [0, 19.2, -5.72])
  M(g, box(0.2, 1.7, 0.1), C.black, [-0.72, 18.2, -5.72], [0, 0, 1.05])
  return g
}
/** Half of the train that was never built. */
function transrapid(front: boolean) {
  const g = G(), n = 20
  M(g, rbox(2.9, 2.8, n - (front ? 5 : 0.4), 0.45), white, [0, 1.95, front ? -2.4 : 0])
  if (front) M(g, sph(1.4, 16, 10), white, [0, 1.75, n / 2 - 5.2], [0, 0, 0], [1.02, 0.95, 3.4]), M(g, box(1.9, 0.6, 1.8), C.black, [0, 2.65, n / 2 - 3.4], [0.36, 0, 0])
  for (const s of LR) {
    M(g, box(0.06, 0.85, n - 6), S('#26486e'), [s * 1.46, 2.45, -1.5])
    M(g, box(0.07, 0.3, n - 5.4), orange, [s * 1.47, 1.5, -2])
    M(g, box(0.5, 0.7, n - 1.5), navy, [s * 1.3, 0.45, 0])
  }
  if (front) for (const s of LR) M(g, sph(0.2, 8, 6), GLOW('#fffbe0'), [s * 0.7, 1.4, n / 2 - 1.1])
  return g
}
/** Somebody packed for every weather. Its middle at the origin. */
function suitcase(color: string) {
  const g = G(), c = S(color)
  M(g, rbox(1.9, 2.3, 1.6, 0.25), c)
  for (const y of [-0.6, 0, 0.6]) M(g, box(1.96, 0.1, 1.66), S('#ffffff'), [0, y, 0], [0, 0, 0], [1.005, 0.5, 1.005])
  M(g, torus(0.4, 0.1, 5, 12, Math.PI), dark, [0, 1.15, 0])
  M(g, box(0.5, 0.7, 0.06), S('#ffd23c'), [0.4, 0.3, 0.84])
  return g
}
/** The bear who was a problem. */
function bruno() {
  const g = G(), fur = S('#6b4426'), pale = S('#a87a4a')
  M(g, sph(0.85, 12, 9), fur, [0, 1.05, -0.2], [0, 0, 0], [0.9, 0.85, 1.35])
  M(g, sph(0.52, 12, 9), fur, [0, 1.65, 0.95])
  M(g, sph(0.27, 9, 7), pale, [0, 1.52, 1.4], [0, 0, 0], [1, 0.8, 1])
  M(g, sph(0.1, 6, 5), C.black, [0, 1.6, 1.66])
  for (const x of LR) {
    M(g, sph(0.18, 7, 5), fur, [x * 0.38, 2.1, 0.9])
    M(g, sph(0.06, 5, 4), C.black, [x * 0.2, 1.8, 1.4])
    for (const z of [-0.9, 0.5]) M(g, cyl(0.24, 0.22, 0.9, 8), fur, [x * 0.45, 0.42, z])
  }
  M(g, box(1.3, 0.7, 0.06), white, [0, 2.75, 0.9])
  M(g, new THREE.PlaneGeometry(1.2, 0.6), TEX(signTex('Problem?', '', '#a3202b', 256, 128)), [0, 2.75, 0.95])
  M(g, cyl(0.04, 0.04, 0.6, 5), C.wood, [0, 2.25, 0.88])
  return g
}
function tug(color: string) {
  const g = G()
  for (let i = 0; i < 4; i++) {
    const z = -i * 3.4
    M(g, box(1.9, 0.3, 2.8), i ? steel : S(color), [0, 0.7, z])
    if (i) for (let q = 0; q < 4; q++) M(g, box(0.8, 0.7, 1.1), S(['#a3202b', '#2f6b34', '#123a72', '#e0a020'][(q + i) % 4]), [q % 2 ? 0.45 : -0.45, 1.2 + (q > 1 ? 0.7 : 0), z + (q % 3 ? 0.5 : -0.5)])
    else M(g, box(1.7, 1, 1.2), S(color), [0, 1.3, z - 0.5]), M(g, box(1.6, 0.8, 0.1), glass, [0, 2.1, z + 0.1])
    for (const x of LR) for (const w of LR) M(g, cyl(0.35, 0.35, 0.25, 9), C.black, [x * 0.9, 0.35, z + w * 0.9], [0, 0, Math.PI / 2])
  }
  return g
}
/** Overhead board: every flight has the same delay. */
function gantry(text: string, sub: string) {
  const g = G(), W = FENCE + 0.8
  for (const s of LR) M(g, cyl(0.24, 0.28, 9.4, 8), steel, [s * W, 4.6, 0])
  M(g, box(W * 2 + 0.6, 0.5, 0.5), steel, [0, 9.2, 0])
  M(g, box(15, 3.4, 0.3), C.black, [0, 7.8, 0])
  M(g, new THREE.PlaneGeometry(14.6, 3), TEX(signTex(text, sub, '#0d1a2e', 1024, 210)), [0, 7.8, -0.18], [0, Math.PI, 0])
  return g
}

export const flughafen: MapLook = {
  sky: [[0, '#3f86cf'], [0.42, '#9ccbe9'], [0.7, '#fbe6c4']],
  fog: ['#e6e3d6', 190, 900],
  light: { sky: '#eef6ff', ground: '#9aa08a', ambient: 1.8, sun: '#fff0cf', power: 3.1, from: [30, 56, -24] },
  land: { stripes: ['#86b356', '#7ba84d'], dry: '#b5b566', rock: '#9aa0a0' },
  hills: (x, z) => smooth(270, 320, Math.hypot(x, z)) * 16 + Math.sin(x * 0.03) * Math.cos(z * 0.035) * 0.9,
  shore: 40,
  peaks: { top: '#ffffff', rock: '#8fa0b2', foot: '#7fa07a', snowline: 0.5 },
  lakes: [{ x: -262, z: 262, rx: 30, rz: 22, up: 0.4, color: '#4f9cc4' }],
  road: {
    base: '#868d94', rut: '92,98,106', edge: '#ffffff', pebbles: ['#7b828a', '#959ca3', '#a4abb1'], verge: '#a3aaa8', kerb: ['#ffd23c', '#2a2f36'], rail: '#e3e7ea', post: '#f08a1e', planks: ['#f7f8fa', '#f08a1e'],
    plaza(x, w, h) {
      x.fillStyle = '#868d94'
      x.fillRect(0, 0, w, h)
      x.strokeStyle = '#ffd23c'
      x.lineWidth = 8
      for (let i = -8; i <= 8; i++) for (const d of [-1, 1]) x.beginPath(), x.moveTo((i * w) / 4, 0), x.lineTo((i * w) / 4 + d * w, h), x.stroke()
      x.strokeRect(10, 10, w - 20, h - 20)
    },
  },
  banner: { front: 'Abflug', back: 'Zehn Minuten. Äh.', bg: '#123a72', frame: '#aab3bd' },
  soft: { paint: blots('#4d5258', ['#3c4147', '#6a5fa0', '#4a7f8a', '#5a5f66', '#33373c'], 150, 0.05, 6), dust: '#4a4f57' },
  wild: strands('#93a85a', ['#b3b765', '#7d9648', '#cfc774'], 300, 0.08, 4),
  pit: { wall: '#8f9690', water: '#4f9cc4', says: 'Boarding completed', splash: ['#ffffff', '#a9d8ea'] },
  hole: { inside: '#1d2126', rim: '#ffd23c' },
  roller: { build: () => suitcase('#a3202b'), says: 'Übergepäck!' },
  toll: { sign: ['Sicherheitskontrolle', 'Leberkas is a Flüssigkeit'], says: 'Gürtel ausziehn, Sie Hirsch' },
  train: { car: transrapid, says: 'Transrapid. Den gibts ja gar ned!' },
  launch: { says: 'Und dann starten Sie, praktisch', colors: ['#ffd23c', '#f08a1e'] },
  dust: '#cfd3d2',
  crosser: { build: () => bake(bruno()), voice: 'kramperl', says: 'Der Problembär!' },

  decor(site) {
    const { rnd, many, track } = site, blue = '#123a72', red = '#a3202b', amber = '#8a5a00'
    site.sign(0.112, 13.5, 'Sicherheit', 'Schuach aus, Maß aus', red)
    site.sign(0.142, -13.5, 'Transrapid', 'Steht so im Manuskript', blue)
    site.sign(0.236, 13.5, 'Startbahn', 'In zehn Minutn. Äh.', blue)
    site.sign(0.396, -13.5, 'Rollfeld', 'Rechts vor Airbus', amber)
    site.sign(0.476, 13.5, 'Kofferband 3', 'Kimmt oder kimmt ned', blue)
    site.sign(0.605, -13.5, 'Problembär', 'Bitte ned füttern', red)
    site.sign(0.696, 13.5, 'Glühende Lunte', 'Oder lodernde Flut. Oder so', amber)
    site.sign(0.76, -13.5, 'Vorfeld', 'Jeda gegn jedn', red)
    site.sign(0.868, 13.5, 'Franz-Josef lässt grüßn', 'Selber gflogn, natürlich', blue)

    site.place(station(), 0.982, 0)
    site.place(gantry('Links Abflug, rechts Parkhaus', 'Gradaus Koffer'), 0.0075, 0)
    site.place(gantry('LH 2010 nach Nürnberg', 'verspätet: 14 Jahr'), 0.128, 0)
    site.place(gantry('Startbahn 08L', 'Fenster hochklappn'), 0.247, 0)
    site.place(gantry('Alle Richtungen', 'äh'), 0.485, 0)
    site.place(gantry('Hauptbahnhof', 'zehn Minutn'), 0.912, 0)
    for (const [f, w, t] of [[0.03, 40, 'Terminal 1'], [0.052, 44, 'Terminal 2'], [0.076, 40, 'Terminal, äh, 3']] as const) site.place(terminal(w, t), f, -20, -Math.PI / 2)
    site.tube(0.034, 0.082, { lat: 22, wall: concrete, shell: S('#aab0b4'), high: 8.2, lamps: '#fff6cf' })
    site.stand(towerOfControl(), 172, -64)
    site.stand(terminal(56, 'Abfertigung'), 62, -166, 0)
    site.stand(terminal(44, 'Tegernsee Lounge'), -150, 20, Math.PI / 2)

    // Parked wherever there is room, tail to the road where it blows.
    const tails = ['#1f5fae', '#f08a1e', '#a3202b', '#2f6b34', '#5b2a86']
    ;[[-148, 66, 0.3], [-150, -40, 1.2], [58, 60, 3.1], [168, 34, -1.4], [-22, 166, 2.8], [-120, -92, 1.6], [160, 176, 2.5], [90, -112, -1.3], [-32, 78, 0.2], [60, 166, 0]].forEach(([x, z, a], i) => {
      if (site.free(x, z, 19)) site.stand(plane(tails[i % 5]), x, z, a)
    })
    // One of them is always coming in over the runway.
    const over = live(G(site.root)), jet = plane('#1f5fae')
    over.add(jet)
    bake(jet)
    const p0 = track.at(0.3), y0 = p0.y
    over.position.set(420, y0 + 80, p0.z + 34)
    site.tick((t) => {
      const u = (t / 11) % 1.6
      over.visible = u < 1
      over.position.set(440 - u * 900, y0 + 24 + Math.abs(u - 0.5) * 120, p0.z + 34)
      over.rotation.set(u < 0.5 ? 0.09 : -0.16, -Math.PI / 2, 0, 'YXZ')
    })

    const lamp = G()
    M(lamp, cyl(0.12, 0.16, 0.6, 7), orange, [0, 0.25, 0])
    M(lamp, sph(0.24, 8, 6), GLOW('#fff3b0'), [0, 0.66, 0])
    const blueLamp = G()
    M(blueLamp, cyl(0.12, 0.16, 0.6, 7), dark, [0, 0.25, 0])
    M(blueLamp, sph(0.24, 8, 6), GLOW('#4aa3ff'), [0, 0.66, 0])
    const edge = (from: number, to: number, every: number) => {
      const out: [number, number][] = []
      for (let f = from; f < to; f += every) if (!track.crossAt(f * track.len, 3)) out.push([f, FENCE + 1.2], [f, -FENCE - 1.2])
      return out
    }
    site.scatter(lamp, site.row(edge(0.25, 0.39, 0.006)), { shadow: false })
    site.scatter(blueLamp, site.row([...edge(0.48, 0.545, 0.006), ...edge(0.575, 0.7, 0.006), ...edge(0.74, 0.85, 0.006)]), { shadow: false })
    ;['#f08a1e', '#1f5fae'].forEach((c, i) => site.scatter(tug(c), site.beside(many(4), FENCE + 14, 44, (x, z) => Math.abs(x) < 220 && z > -190 && z < 200).map((p): Spot3 => [...p, 1, rnd() * TAU + i])))
    const cases = ['#a3202b', '#1f5fae', '#e0a020', '#2f6b34'].map(suitcase)
    for (const c of cases) site.scatter(c, site.beside(many(22), FENCE + 2.5, 22).map((p): Spot3 => [p[0], p[1] + 0.9, p[2], 0.8, rnd() * 6]))
    const board = canvasTex(256, 128, (x) => {
      x.fillStyle = '#ffd23c'
      x.fillRect(0, 0, 256, 128)
      x.fillStyle = '#16181d'
      x.font = '800 90px sans-serif'
      x.textAlign = 'center'
      x.fillText('A 9 →', 128, 96)
    }), taxi = G()
    M(taxi, box(2.6, 1.3, 0.3), C.black, [0, 0.9, 0])
    M(taxi, new THREE.PlaneGeometry(2.4, 1.1), new THREE.MeshBasicMaterial({ map: board }), [0, 0.9, -0.17], [0, Math.PI, 0])
    site.scatter(taxi, site.row([[0.268, 13], [0.302, -13], [0.36, 13], [0.498, 13], [0.58, -13], [0.655, 13], [0.752, -13], [0.81, 13]]))
    site.crowd([0, 1, 2, 3].map(folk), [[0.95, 1.004, 14], [0.115, 0.14, 6], [0.22, 0.245, 5], [0.39, 0.42, 5], [0.6, 0.63, 4], [0.86, 0.9, 5]])
    site.scatter(spruce(), site.beside(many(150), FENCE + 14, 100, (x, z) => Math.hypot(x, z) > 235 && Math.hypot(x, z) < 312).map((p): Spot3 => [...p, 1.1 + rnd() * 1.1, rnd() * 6]))
    const bush = G()
    M(bush, new THREE.IcosahedronGeometry(1.1, 1), L('#5f9440'), [0, 0.6, 0])
    site.scatter(bush, site.beside(many(90), FENCE + 3, 40).map((p): Spot3 => [...p, 0.6 + rnd() * 0.9, rnd() * 6]), { shadow: false })
  },
}
