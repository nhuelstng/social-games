// Three rivers and one town between them. The quay floods, the castle road does not.
import * as THREE from 'three'
import { blots, strands } from '../grounds'
import { ripples } from '../hazards'
import { box, canvasTex, cone, cyl, DISPLAY, G, L, live, M, rbox, S, smooth, sph, type Spot3, TEX, torus, tube } from '../kit'
import { C } from '../models'
import { castle, folk, house, signBoard } from '../props'
import { FENCE, type MapLook } from '../world'

const LR = [-1, 1], coat = S('#8a4a22'), belly = S('#c98b52'), copper = S('#7fb09a'), RIVER = '#6f9a96'

/** The town's other landmark, two and a half metres from nose to middle, carved from beech. */
function dachshund() {
  const g = G()
  M(g, cyl(0.85, 0.9, 3.4, 14), coat, [0, 0.05, 0], [Math.PI / 2, 0, 0])
  M(g, sph(0.92, 12, 9), coat, [0, 0.05, 1.65])
  M(g, sph(0.88, 12, 9), coat, [0, 0.05, -1.65])
  M(g, sph(0.72, 10, 7), belly, [0, -0.35, 1.7], [0, 0, 0], [0.9, 1, 1.05])
  M(g, sph(0.62, 12, 9), coat, [0, 1.05, 2], [0, 0, 0], [0.95, 0.95, 1.05])
  M(g, cone(0.42, 1.25, 10), belly, [0, 0.9, 2.75], [Math.PI / 2, 0, 0])
  M(g, sph(0.17, 8, 6), C.black, [0, 0.95, 3.35])
  for (const s of LR) {
    M(g, sph(0.42, 9, 7), S('#6b3517'), [s * 0.62, 0.85, 1.85], [0, 0, s * 0.25], [0.35, 1.25, 0.8])
    M(g, sph(0.1, 7, 5), C.black, [s * 0.26, 1.28, 2.5])
    for (const z of [-1.55, 1.45]) M(g, cyl(0.25, 0.28, 0.75, 8), coat, [s * 0.5, -0.95, z]), M(g, sph(0.28, 8, 6), belly, [s * 0.5, -1.22, z + 0.1], [0, 0, 0], [1, 0.5, 1.3])
  }
  M(g, tube([[0, 0.4, -2.3], [0, 0.9, -2.8], [0, 1.6, -2.9]], 0.12, 10), coat)
  M(g, torus(0.68, 0.1, 6, 18), C.blue, [0, 0.75, 1.75], [1.1, 0, 0])
  return g
}
function anchor() {
  const g = G(), steel = S('#4a5560')
  for (let i = 0; i < 15; i++) M(g, torus(0.24, 0.07, 5, 10), C.iron, [0, -0.3 - i * 0.62, 0], [0, i % 2 ? Math.PI / 2 : 0, 0], [0.75, 1.5, 1])
  M(g, torus(0.4, 0.12, 6, 14), steel, [0, -9.6, 0])
  M(g, cyl(0.24, 0.28, 3.2, 10), steel, [0, -11.4, 0])
  M(g, cyl(0.16, 0.16, 2.2, 8), steel, [0, -10.4, 0], [Math.PI / 2, 0, 0])
  M(g, tube([[-1.6, -11.6, 0], [-1.25, -12.6, 0], [0, -13, 0], [1.25, -12.6, 0], [1.6, -11.6, 0]], 0.26, 20), steel)
  for (const s of LR) M(g, cone(0.42, 0.9, 4), C.red, [s * 1.6, -11.3, 0], [0, 0, -s * 0.25])
  return g
}
/** Off the cruise ship for ninety minutes, with a stick and a phone on it. */
function cruiser() {
  const g = G(), shirt = S('#e87aa4')
  for (const x of LR) M(g, cyl(0.12, 0.12, 0.7, 7), C.skin, [x * 0.18, 0.4, 0]), M(g, box(0.24, 0.12, 0.44), C.white, [x * 0.18, 0.07, 0.06])
  M(g, cyl(0.42, 0.46, 0.5, 10), S('#d9c9a0'), [0, 0.85, 0])
  M(g, sph(0.5, 11, 8), shirt, [0, 1.35, 0], [0, 0, 0], [0.95, 1.05, 0.85])
  M(g, sph(0.31, 10, 8), C.skin, [0, 2.05, 0.05])
  M(g, cyl(0.52, 0.52, 0.05, 14), C.cream, [0, 2.25, 0])
  M(g, cyl(0.28, 0.32, 0.25, 12), C.cream, [0, 2.38, 0])
  M(g, box(0.5, 0.12, 0.08), C.black, [0, 2.09, 0.32])
  M(g, cyl(0.04, 0.04, 1.5, 5), C.iron, [0.75, 2.2, 0.6], [0.7, 0, -0.3])
  M(g, box(0.1, 0.5, 0.28), C.black, [0.98, 2.85, 1.1])
  M(g, cyl(0.1, 0.1, 0.7, 6), C.skin, [0.55, 1.6, 0.25], [0.7, 0, -0.7])
  M(g, box(0.5, 0.6, 0.3), S('#1f5fae'), [0, 1.4, -0.5])
  return g
}
/** Town house with the marks of all the floods on it. */
function town(color: string, w: number, h: number, marks: boolean) {
  const g = house(w, h, 9, S(color), { flowers: false })
  if (!marks) return g
  const tex = canvasTex(128, 384, (x) => {
    x.fillStyle = '#efe6d0'
    x.fillRect(0, 0, 128, 384)
    x.fillStyle = '#2f5f9e'
    x.font = `800 34px ${DISPLAY}`
    x.textAlign = 'center'
    for (const [y, t] of [[40, '1501'], [78, '2013'], [150, '1954'], [205, '1899'], [250, '2002'], [330, 'heid']] as const) x.fillRect(8, y + 5, 112, 5), x.fillText(t, 64, y)
  })
  M(g, new THREE.PlaneGeometry(1.4, 4.2), TEX(tex), [w * 0.36, 2.6, 4.62])
  return g
}
/** St Stephan: two towers and a dome, all with green caps. */
function cathedral() {
  const g = G(), wall = S('#f3ead4')
  M(g, box(16, 15, 34), wall, [0, 7.5, 0])
  M(g, box(16.6, 0.8, 34.6), S('#e2d2a8'), [0, 15, 0])
  M(g, cone(12, 6, 4), copper, [0, 18, 0], [0, Math.PI / 4, 0], [0.98, 1, 2.05])
  for (const s of LR) {
    M(g, box(6.4, 29, 6.4), wall, [s * 6.6, 14.5, 16])
    M(g, cyl(3, 3.2, 4, 8), wall, [s * 6.6, 31, 16])
    M(g, sph(3.4, 14, 9), copper, [s * 6.6, 33.6, 16], [0, 0, 0], [1, 0.95, 1])
    M(g, cone(0.8, 4, 8), copper, [s * 6.6, 38, 16])
    M(g, sph(0.4, 8, 6), C.gold, [s * 6.6, 40, 16])
    for (const y of [10, 19, 25]) M(g, box(1.7, 3.2, 0.2), S('#35506e'), [s * 6.6, y, 19.25])
  }
  M(g, cyl(6, 6.2, 5, 14), wall, [0, 21, -8])
  M(g, sph(6.4, 18, 10), copper, [0, 23.6, -8])
  M(g, cyl(1.3, 1.4, 3, 8), wall, [0, 30.4, -8])
  M(g, sph(1.6, 9, 6), copper, [0, 32, -8])
  M(g, box(3.4, 6, 0.3), C.dark, [0, 3, 17.1])
  for (let i = 0; i < 5; i++) for (const s of LR) M(g, box(0.2, 6, 2), S('#35506e'), [s * 8.05, 8, -13 + i * 6])
  return g
}
/** River ship with three decks, longer than the old town is wide. */
function ship() {
  const g = G()
  M(g, rbox(9, 3, 62, 1), C.white, [0, 1.2, 0])
  M(g, box(9.1, 0.7, 60), C.blue, [0, 0.5, 0])
  for (let d = 0; d < 2; d++) {
    M(g, box(8 - d * 0.6, 2.5, 52 - d * 6), C.white, [0, 3.9 + d * 2.6, -2])
    M(g, box(8.1 - d * 0.6, 1.2, 50 - d * 6), S('#35506e'), [0, 4 + d * 2.6, -2])
  }
  M(g, box(6, 2, 5), C.white, [0, 9, 18])
  M(g, box(6.1, 0.9, 5.1), S('#35506e'), [0, 9.2, 18])
  M(g, cyl(0.12, 0.12, 5, 6), C.iron, [0, 11.5, 16])
  for (let i = 0; i < 9; i++) M(g, cone(0.9, 0.5, 8), [C.red, C.white, C.gold][i % 3], [(i % 2 ? 1 : -1) * 1.8, 9.6, 8 - i * 3.6])
  return g
}
/** Crane beside the wharf. */
function crane() {
  const g = G(), yellow = S('#e8a21c')
  for (const x of LR) for (const z of LR) M(g, cyl(0.25, 0.3, 7, 6), yellow, [x * 2, 3.5, z * 2])
  M(g, box(4.8, 0.6, 4.8), yellow, [0, 7, 0])
  M(g, box(3, 2.6, 3), C.white, [0, 8.6, 0])
  M(g, box(3.05, 1, 2), S('#35506e'), [0, 9, 0.6])
  M(g, box(0.9, 0.9, 19), yellow, [0, 12.6, 7], [-0.42, 0, 0])
  M(g, cyl(0.05, 0.05, 9, 4), C.iron, [0, 12, 15.4])
  M(g, rbox(2.2, 1.6, 2.2, 0.2), C.wood, [0, 7, 15.4])
  return g
}

export const passau: MapLook = {
  sky: [[0, '#4d7fae'], [0.45, '#93b7cf'], [0.7, '#e9e4d6']],
  fog: ['#d3dbdb', 170, 780],
  light: { sky: '#e8f0fa', ground: '#8a8f7c', ambient: 2, sun: '#ffedcf', power: 2.4, from: [-34, 50, -26] },
  land: { stripes: ['#86a566', '#7a9b5d'], dry: '#b8ab7f', rock: '#948b7b' },
  // The castle hill stands inside the bend on the west side.
  hills: (x, z) => smooth(62, 14, Math.hypot(x + 128, (z - 62) * 0.75)) * 26 + smooth(200, 300, Math.hypot(x, z)) * 26 + Math.sin(x * 0.03) * Math.cos(z * 0.027) * 2.5,
  lakes: [{ x: 60, z: -62, rx: 104, rz: 48, up: 0.4, color: RIVER }, { x: 60, z: 108, rx: 74, rz: 24, up: 0.6, color: '#4f7f8c', dug: true }],
  peaks: { top: '#7f9a86', rock: '#6f8c7c', foot: '#7d9a72', snowline: 0.99 },
  road: {
    base: '#a9a294', rut: '70,64,56', pebbles: [], verge: '#94a06c', kerb: ['#fbf7ea', '#2f5f9e'], rail: '#7d8890', post: '#5f6b74', planks: ['#b98246', '#8a5a2e'],
    paint(x, w, h) {
      x.fillStyle = '#8f887a'
      x.fillRect(0, 0, w, h)
      // Cobbles, every other row shifted by half a stone.
      const n = 14, u = w / n
      for (let j = 0; j < n; j++)
        for (let i = -1; i < n; i++) {
          x.fillStyle = ['#aba496', '#a19a8b', '#b4ad9f', '#9c9486'][(i * 7 + j * 5 + 28) % 4]
          x.beginPath()
          x.roundRect(((i + (j % 2) / 2) * u + w) % w, j * u + 1, u - 2.5, u - 2.5, 4)
          x.fill()
        }
    },
  },
  bridge: { deck: '#b9b2a3', pillar: '#9c9486', every: 40 },
  banner: { front: 'Dreiflüsseeck', back: 'Pfiat di, trocken', bg: '#2f5f9e' },
  soft: { paint: blots('#6d5f49', ['#7d6e55', '#57493a', '#85775c'], 80, 0.09), dust: '#6d5f49' },
  wild: strands('#7f9a58', ['#94ab68', '#6a854a', '#a3a56e'], 240, 0.1, 4),
  pit: { wall: '#8c8474', water: RIVER, says: 'In den Inn!', splash: [RIVER, '#dfeeea'] },
  hole: { inside: '#2b3a3c', rim: '#e8a21c' },
  roller: { build: dachshund, says: 'Vom Dackel überrollt' },
  pendulum: { build: anchor, says: 'Anker gelichtet!' },
  flood: { water: '#7f8f78', says: 'Land unter!' },
  dust: '#b9b2a3',
  crosser: { build: cruiser, voice: 'preiss', says: 'Cruise tour! Eight hundred of them today' },

  decor(site) {
    const { rnd, many } = site
    site.stand(cathedral(), 90, 20 - 22 + 4, 0.35)
    const fort = castle()
    fort.scale.setScalar(0.8)
    site.stand(fort, -128, 62, 1.2)
    site.stand(signBoard('Veste Oberhaus', 'Trockn seit 1219', '#5b3a1c', 9), -160, 40, -1.6, 0)

    site.sign(0.746, 13.5, 'Burgstraß', 'Nass wern? I ned', '#2f6b34')
    site.sign(0.776, -13.5, 'Donaulände', 'Bei Rot is Hochwasser', '#a3202b')
    site.sign(0.242, 13.5, 'Innkai', 'Rechts wird’s feucht', '#2f5f9e')
    site.sign(0.41, -13.5, 'Innsteg', 'Koa Glander mehr', '#a3202b')
    site.sign(0.548, 13.5, 'Werft', 'Anker hoch, Kopf runter', '#5b3a1c')
    site.sign(0.648, -13.5, 'Dackelmuseum', 'Heid Freigang', '#8a4a22')
    site.sign(0.587, 13.5, 'Brezn voraus', 'Zwoa Stück, frisch', '#a3202b')
    site.sign(0.085, 13.5, 'Kreuzfahrer', 'Queren immer und überall', '#2f5f9e')

    const homes = ([['#e8c98f', 10, 9, true], ['#c9d8c0', 9, 11, false], ['#e3b7a0', 10, 10, true], ['#cfd6e0', 11, 8.5, false], ['#f0e2c2', 9, 12, false]] as const).map(([c, w, h, m]) => ({ o: town(c, w, h, m), w: w + 1, d: 10 }))
    site.street(homes, 0.0, 0.082, { gap: 0.4, sides: [1] })
    site.street(homes, 0.965, 0.998, { gap: 0.4 })
    site.street(homes, 0.238, 0.335, { gap: 0.6, sides: [1] })
    site.street(homes, 0.35, 0.413, { gap: 1.5 })
    site.street(homes, 0.59, 0.645, { gap: 1, sides: [-1] })
    site.street(homes, 0.65, 0.745, { gap: 1.2 })
    site.place(crane(), 0.552, 26, 2)
    site.place(crane(), 0.58, 27, 2.4)

    // Ships on the big river, one of them under way.
    const old = live(ship()), way = { x: 60, z: -62 }
    site.put(old)
    const tail = live(new THREE.Mesh(new THREE.PlaneGeometry(9, 26).rotateX(-Math.PI / 2), TEX(canvasTex(128, 128, ripples('#a9c4bf'), [1, 1]), { transparent: true, opacity: 0.5 })))
    site.put(tail, false)
    site.tick((t) => {
      const u = (t * 0.03) % 2, there = u < 1, a = (there ? u : 2 - u) * 2 - 1, y = site.ground(way.x, way.z) + 0.9
      const turn = smooth(0.94, 1, Math.abs(a)) * 0.5
      old.position.set(way.x + a * 52, y + Math.sin(t) * 0.05, way.z)
      old.rotation.y = (there ? 1 : -1) * (Math.PI / 2) + turn
      tail.position.set(old.position.x - (there ? 1 : -1) * 42, y + 0.1, way.z)
      tail.rotation.y = Math.PI / 2
    })
    const boat = G()
    M(boat, rbox(1.6, 0.8, 4.4, 0.3), C.wood, [0, 0.3, 0])
    M(boat, box(1.2, 0.1, 0.4), C.pale, [0, 0.75, 0])
    site.scatter(boat, site.row([[0.43, -17], [0.445, -19, 1, 0.4], [0.465, 18, 1, 0.2], [0.22, -18]]).map(([x, y, z, s, a]): Spot3 => [x, y + 0.4, z, s, a]))
    site.crowd([0, 1, 2, 3, 4, 5].map(folk), [[0.965, 1.04, 9], [0.1, 0.13, 3], [0.62, 0.65, 3], [0.25, 0.32, 3], [0.73, 0.76, 2]])
    const lime = G()
    M(lime, cyl(0.28, 0.4, 3, 6), C.dark, [0, 1.4, 0])
    M(lime, new THREE.IcosahedronGeometry(2.2, 1), L('#5f8f45'), [0, 4.8, 0], [0, 0, 0], [1, 1.2, 1])
    M(lime, new THREE.IcosahedronGeometry(1.5, 0), L('#6f9f50'), [1.1, 4, 0.7])
    site.scatter(lime, site.beside(many(230), FENCE + 4, 90, (x, z) => Math.sin(x * 0.034 + 1) + Math.cos(z * 0.03) > -0.35).map((p): Spot3 => [...p, 0.8 + rnd() * 0.8, rnd() * 6]))
  },
}
