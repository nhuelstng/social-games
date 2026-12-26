// The valley in autumn: village, maypole, lake with beer garden, pasture, castle.
import { blots, strands, strawBale } from '../grounds'
import { smooth, type Spot3, G, M, S } from '../kit'
import { buildCow, C, petals } from '../models'
import { bandStand, beerTable, castle, chestnut, church, flagLine, folk, hayBale, house, maypole, spruce } from '../props'
import { FENCE, type MapLook } from '../world'
import * as THREE from 'three'

export const alm: MapLook = {
  sky: [[0, '#2f86cf'], [0.45, '#8fc6ea'], [0.7, '#dff0f5']],
  fog: ['#cfe6f3', 170, 820],
  light: { sky: '#dcefff', ground: '#7da04a', ambient: 1.9, sun: '#fff0cf', power: 3.1, from: [38, 62, 26] },
  land: { stripes: ['#6fa544', '#588f3a'], dry: '#93b35a', rock: '#93a29a' },
  hills: (x, z) => smooth(185, 285, Math.hypot(x, z)) * 40 + Math.sin(x * 0.034 + 1) * Math.cos(z * 0.037) * 6 + Math.sin(x * 0.08) * 1.5 - smooth(95, 10, Math.hypot(x - 42, z - 17)) * 5,
  lakes: [{ x: 44, z: 14, rx: 36.8, rz: 25.6, up: 1.4, color: '#3f9ec9' }],
  peaks: { top: '#ffffff', rock: '#8fa2b8', foot: '#5f8f73', snowline: 0.55 },
  road: { base: '#dccfae', rut: '178,154,112', pebbles: ['#c4b48d', '#efe6cd', '#b3a27b'], verge: '#6b9c3c', kerb: ['#fbf7ea', '#1f5fae'], rail: '#c98f52' },
  banner: { front: 'Almabtrieb', back: 'Pfiat di!' },
  soft: { paint: blots('#6b4a28', ['#59391c', '#7d5a34', '#4d3218'], 70), dust: '#6b4a28' },
  wild: strands('#7da945', ['#93b95a', '#5f8c33', '#a9c46a', '#6f9c3c'], 300, 0.09, 4),
  pit: { wall: '#93a29a', water: '#3f9ec9', says: 'Über d’ Kantn!', splash: ['#ffffff', '#8fd3e0'] },
  roller: { build: () => strawBale(1.4), says: 'Rolled over by a bale' },
  dust: '#efe4c6',
  crosser: { build: buildCow, voice: 'zenzi', says: 'Cows have right of way' },

  decor(site) {
    site.sign(0.232, -13.5, 'Heuballn', 'Kemma von oba', '#7a2a1c')
    site.sign(0.342, -13.5, 'Koa Zaun', 'Nur a Aussicht', '#a3202b')
    site.sign(0.753, -13.5, 'Badeplatz', 'Ned mitm Traktor', '#17417f')
    site.sign(0.88, 13.5, 'Abkürzung', 'Bloß mit Schwung', '#2f6b34')
    const { rnd, many } = site
    const yaw = () => rnd() * 6
    // village
    for (const f of [0.965, 0.982, 0.024, 0.05, 0.952]) site.place(flagLine(FENCE * 2 + 1.5), f, 0)
    const walls = [C.white, C.cream, S('#f7d9a8'), S('#dfeaf0')]
    const HOUSES = [[0.925, -20, 9], [0.948, 21, 10], [0.972, -22, 11], [0.018, 22, 9], [0.036, -20, 9], [0.062, 21, 10], [0.088, -20, 8]]
    HOUSES.forEach(([f, lat, w], i) => site.place(house(w, w * 0.63, 9, walls[i % 4]), f, lat, (Math.sign(lat) * Math.PI) / 2, -0.2))
    site.place(church(), 0.112, 30, 2.3)
    site.place(maypole(), 0.2, 19, 0.6)
    const stand = bandStand()
    site.place(stand.o, 0.012, -16.5, Math.PI / 2)
    site.tick(stand.play)

    // beer garden with chestnut trees, right at the lake sweep
    site.scatter(beerTable(), site.row(Array.from({ length: 8 }, (_, i) => [0.835 + (i % 4) * 0.0085, 17 + Math.floor(i / 4) * 6, 1.15, (rnd() - 0.5) * 0.3])))
    site.scatter(chestnut(), site.row(Array.from({ length: 6 }, (_, i) => [0.831 + (i % 3) * 0.013, 20 + Math.floor(i / 3) * 9, 1.1 + rnd() * 0.25, yaw()])))

    // the king's castle on a hill you see from the pasture
    const keep = castle(), q = site.at(0.47, -62)
    keep.position.set(q.x, site.ground(q.x, q.z) - 3, q.z)
    keep.rotation.y = 0.8
    site.put(keep)

    site.tunnel(0.589, 0.6135, ['Obacht!', 'Hint geht’s abi', '#7a2a1c'])
    site.sign(0.1, -13.5, 'Pfiat eich!', 'Schee war’s')
    site.sign(0.895, -13.5, 'Grüß Gott', 'Bitte Schritt fahren')
    site.sign(0.312, 13.5, 'Heihupfa', 'Mittn auffe!', '#7a2a1c')
    site.sign(0.395, 13.5, 'Kuahweide', 'De ham Vorfahrt', '#2f6b34')
    site.sign(0.545, -13.5, 'Weißwurstäquator', 'Ab hier wird gschmatzt', '#7a2a1c')
    site.sign(0.822, 13.5, 'Biergarten', 'Nur a hoibe Stund', '#2f6b34')
    site.band(0.55, 0.5525)
    site.crowd([0, 1, 2, 3, 4, 5].map(folk), [[0.955, 1.06, 11], [0.17, 0.23, 4], [0.66, 0.7, 5], [0.83, 0.875, 5]])

    // What grows, wherever there is room left.
    site.scatter(spruce(), site.beside(many(380), FENCE + 7, 90, (x, z) => Math.hypot(x, z) < 285 && Math.sin(x * 0.036) + Math.cos(z * 0.043) > -0.35).map((p): Spot3 => [...p, 1.1 + rnd() * 1.1, yaw()]))
    const flower = G()
    M(flower, new THREE.OctahedronGeometry(0.17), S('#ffffff'))
    const meadow = site.beside(many(1500), FENCE + 1.2, FENCE + 15).map(([x, y, z]): Spot3 => [x, y + 0.22, z, 0.7 + rnd() * 0.7])
    site.scatter(flower, meadow, { shadow: false, colors: meadow.map((_, i) => petals[i % 5].color) })
    site.scatter(hayBale(), site.beside(30, FENCE + 4, FENCE + 24).map((p): Spot3 => [...p, 1, yaw()]))
  },
}
