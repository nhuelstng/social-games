// Neuschwanstein in the evening sun: gatehouse, throne room, the tower with the road round it,
// Marienbrücke, the grotto with the swan boats, Alpsee.
import * as THREE from 'three'
import { blots, strands } from '../grounds'
import { box, canvasTex, cone, cyl, G, GLOW, L, lathe, M, rbox, S, shape, slab, smooth, sph, type Spot3, TAU, torus, tube } from '../kit'
import { C } from '../models'
import { folk, spruce, torch } from '../props'
import { halos } from '../sky'
import { FENCE, type MapLook } from '../world'

const lime = S('#f1eadb'), trim = S('#d9ccb2'), slate = L('#4a6a94'), brick = S('#c2694a'), pane = S('#3d5672'), LR = [-1, 1]

function turret(r: number, h: number, wall: THREE.Material = lime) {
  const g = G()
  M(g, cyl(r, r * 1.06, h, 14), wall, [0, h / 2, 0])
  M(g, cyl(r * 1.22, r, r * 0.7, 14), trim, [0, h - r * 0.2, 0])
  M(g, cyl(r * 1.22, r * 1.22, r * 0.7, 14), wall, [0, h + r * 0.5, 0])
  M(g, cone(r * 1.42, r * 3.6, 14), slate, [0, h + r * 2.6, 0])
  M(g, sph(r * 0.13, 6, 5), C.gold, [0, h + r * 4.5, 0])
  for (let y = 4; y < h - r; y += 6) for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + y
    M(g, box(0.7, 1.7, 0.2), pane, [Math.sin(a) * r * 1.02, y, Math.cos(a) * r * 1.02], [0, a, 0])
  }
  return g
}
/** A wing of the castle, front along +z. */
function wing(w: number, h: number, d: number, wall: THREE.Material = lime) {
  const g = G()
  M(g, box(w, h, d), wall, [0, h / 2, 0])
  M(g, box(w + 0.8, 0.7, d + 0.8), trim, [0, h, 0])
  M(g, slab(shape([[-d / 2 - 0.4, 0], [d / 2 + 0.4, 0], [0, d * 0.62]]), w + 0.4), slate, [-w / 2 - 0.2, h + 0.3, 0], [0, Math.PI / 2, 0])
  for (const s of LR) for (let y = 3; y < h - 1.5; y += 4.2) for (let x = -w / 2 + 2; x < w / 2 - 1; x += 3.2) {
    M(g, box(1.3, 2.3, 0.12), pane, [x, y, s * (d / 2 + 0.04)])
    M(g, cyl(0.65, 0.65, 0.12, 10), pane, [x, y + 1.15, s * (d / 2 + 0.04)], [Math.PI / 2, 0, 0])
  }
  for (const s of LR) M(g, slab(shape([[-1.9, 0], [1.9, 0], [1.9, 2], [0, 4.6], [-1.9, 2]]), 0.6), wall, [s * w * 0.28, h + 0.2, d / 2 - 0.4])
  return g
}
/** The tower the road winds round: `r` wide, `h` high. */
function keep(r: number, h: number) {
  const g = G()
  M(g, cyl(r, r, h, 28), lime, [0, h / 2, 0])
  for (let y = 8; y < h; y += 9) M(g, cyl(r + 0.35, r + 0.35, 0.8, 28), trim, [0, y, 0])
  M(g, cyl(r + 2.4, r, 3.4, 28), trim, [0, h + 0.5, 0])
  M(g, cyl(r + 2.4, r + 2.4, 4, 28), lime, [0, h + 4, 0])
  for (let i = 0; i < 20; i++) M(g, box(2.4, 2.2, 1), lime, [Math.sin((i / 20) * TAU) * (r + 1.9), h + 7, Math.cos((i / 20) * TAU) * (r + 1.9)], [0, (i / 20) * TAU, 0])
  M(g, cyl(r * 0.62, r * 0.62, 16, 20), lime, [0, h + 11, 0])
  M(g, cone(r * 0.8, r * 1.9, 20), slate, [0, h + 19 + r * 0.95, 0])
  M(g, sph(0.9, 8, 6), C.gold, [0, h + 20 + r * 1.9, 0])
  for (let y = 5; y < h - 2; y += 9) for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU + y * 0.1
    M(g, box(1.5, 3.4, 0.3), pane, [Math.sin(a) * r, y, Math.cos(a) * r], [0, a, 0])
    M(g, cyl(0.75, 0.75, 0.3, 10), pane, [Math.sin(a) * r, y + 1.7, Math.cos(a) * r], [Math.PI / 2, 0, -a])
  }
  for (const a of [0.6, 2.7, 4.8]) {
    const t = turret(2.6, 16)
    t.position.set(Math.sin(a) * (r - 0.6), h - 5, Math.cos(a) * (r - 0.6))
    g.add(t)
  }
  return g
}
/** Red gatehouse; the road goes through. */
function gatehouse() {
  const g = G(), W = FENCE + 1.2
  for (const s of LR) {
    M(g, box(9, 17, 9), brick, [s * (W + 4.5), 8.5, 0])
    const t = turret(2.7, 22, brick)
    t.position.set(s * (W + 8.4), 0, -3.4)
    g.add(t)
    for (const y of [5, 11]) M(g, box(1.5, 2.8, 0.2), pane, [s * (W + 4.5), y, -4.6])
  }
  M(g, slab(shape([[-W - 0.1, 0], [-W + 1.6, 1.6], [-6, 3.4], [0, 4], [6, 3.4], [W - 1.6, 1.6], [W + 0.1, 0], [W + 0.1, 10.6], [-W - 0.1, 10.6]]), 8), brick, [0, 6.4, -4])
  for (let i = 0; i < 11; i++) M(g, box(1.6, 1.5, 9), brick, [(i - 5) * 3.6, 17.7, 0])
  M(g, box(5.4, 3.8, 0.3), C.cream, [0, 13.4, -4.2])
  for (const s of LR) M(g, sph(0.7, 9, 7), C.gold, [s * 1.1, 13.6, -4.5], [0, 0, 0], [0.8, 1.2, 0.4])
  return g
}
function swan(size = 1, crown = false) {
  const g = G(), white = S('#ffffff')
  M(g, sph(0.8 * size, 12, 8), white, [0, 0.6 * size, -0.1 * size], [0, 0, 0], [0.8, 0.7, 1.3])
  for (const s of LR) M(g, sph(0.6 * size, 9, 6), white, [s * 0.5 * size, 0.9 * size, -0.4 * size], [0.4, 0, s * 0.3], [0.35, 0.7, 1.2])
  M(g, tube([[0, 0.8 * size, 0.7 * size], [0, 1.5 * size, 1.15 * size], [0, 2.2 * size, 0.75 * size], [0, 2.55 * size, 1.05 * size]], 0.17 * size, 12), white)
  M(g, sph(0.25 * size, 9, 7), white, [0, 2.58 * size, 1.12 * size])
  M(g, cone(0.12 * size, 0.42 * size, 7), S('#f07a1e'), [0, 2.52 * size, 1.45 * size], [Math.PI / 2 + 0.2, 0, 0])
  for (const s of LR) M(g, sph(0.05 * size, 5, 4), C.black, [s * 0.16 * size, 2.64 * size, 1.25 * size])
  if (crown) M(g, cyl(0.24 * size, 0.17 * size, 0.24 * size, 7), C.gold, [0, 2.9 * size, 1.05 * size])
  return g
}
/** A raft of gilded shell, with a swan's neck too low to be in the way. */
function barge(w: number, long: number) {
  const g = G(), gold = S('#e2b13c')
  M(g, rbox(w, 0.24, long - 0.25, 0.1), S('#fbf4e2'), [0, 0, 0])
  for (const s of LR) M(g, box(0.28, 0.3, long - 0.3), gold, [s * (w / 2 - 0.14), 0.08, 0])
  for (let i = 0; i < 5; i++) M(g, box(w - 0.7, 0.03, 0.2), S('#8fc4dd'), [0, 0.14, (i / 4 - 0.5) * (long - 2)])
  for (const s of LR) M(g, sph(0.42, 8, 6), S('#ffffff'), [s * (w / 2 - 0.1), 0.12, long / 2 - 0.7], [0, 0, 0], [0.7, 0.8, 1.6])
  return g
}
/** The king's coach coming home, its middle at the origin of a wheel of 1.4 m. */
function coach() {
  const g = G(), gold = S('#e2b13c'), blue = S('#1f4f9e')
  M(g, rbox(2.1, 1.6, 2.8, 0.3), blue, [0, 1.6, -1.1])
  M(g, box(2.16, 0.7, 1.7), S('#cfe0f0'), [0, 1.9, -1.1])
  M(g, lathe([[1.5, 0], [1.2, 0.5], [0.3, 0.9], [0.05, 1.2]], 12), gold, [0, 2.4, -1.1])
  for (const s of LR) for (const [z, r] of [[-2.1, 0.75], [0.3, 0.6]]) {
    M(g, torus(r, 0.09, 6, 16), gold, [s * 1.1, r, z], [0, Math.PI / 2, 0])
    for (let q = 0; q < 3; q++) M(g, box(0.06, r * 2, 0.08), gold, [s * 1.1, r, z], [(q / 3) * Math.PI, 0, 0])
  }
  for (const s of LR) {
    // Two white horses, in a hurry.
    M(g, sph(0.5, 9, 7), C.white, [s * 0.62, 1.15, 2.1], [0, 0, 0], [0.75, 0.9, 1.7])
    M(g, tube([[s * 0.62, 1.3, 2.7], [s * 0.62, 1.9, 3.1], [s * 0.62, 2, 3.5]], 0.2, 8), C.white)
    M(g, sph(0.24, 7, 5), C.white, [s * 0.62, 1.95, 3.55], [0.4, 0, 0], [0.8, 0.8, 1.5])
    M(g, cone(0.1, 0.7, 6), C.red, [s * 0.62, 2.5, 3.2])
    for (const z of [1.6, 2.6]) for (const q of LR) M(g, cyl(0.1, 0.08, 0.9, 5), C.white, [s * 0.62 + q * 0.2, 0.45, z], [q * 0.35, 0, 0])
  }
  return g
}
function chandelier() {
  const g = G(), gold = S('#e2b13c')
  M(g, cyl(0.09, 0.09, 9.6, 6), C.iron, [0, -4.8, 0])
  M(g, sph(0.6, 10, 8), gold, [0, -10.2, 0])
  for (const [r, y] of [[1.7, -11.6], [1.05, -10.7]]) {
    M(g, torus(r, 0.14, 6, 22), gold, [0, y, 0], [Math.PI / 2, 0, 0])
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU
      M(g, cyl(0.08, 0.08, 0.45, 5), C.white, [Math.cos(a) * r, y + 0.3, Math.sin(a) * r])
      M(g, cone(0.11, 0.32, 5), GLOW('#ffd97a'), [Math.cos(a) * r, y + 0.7, Math.sin(a) * r])
    }
  }
  for (let i = 0; i < 4; i++) M(g, tube([[0, -10, 0], [Math.cos(i * 1.57) * 1.2, -10.6, Math.sin(i * 1.57) * 1.2], [Math.cos(i * 1.57) * 1.7, -11.6, Math.sin(i * 1.57) * 1.7]], 0.07, 8), gold)
  M(g, cone(0.5, 1, 8), gold, [0, -12.3, 0], [Math.PI, 0, 0])
  return g
}
const painted = () => canvasTex(512, 256, (x, w, h) => {
  // u runs over the arch, v along the room: blue below, gold above, columns between.
  for (let i = 0; i < 16; i++) {
    const u = i / 16, side = Math.min(u, 1 - u - 1 / 16)
    x.fillStyle = side < 0.12 ? '#7d2f35' : side < 0.26 ? '#d8a63a' : side < 0.4 ? '#c78f2e' : '#2d5a9c'
    x.fillRect(u * w, 0, w / 16 + 1, h)
  }
  x.fillStyle = '#f4d98a'
  for (const v of [0.04, 0.54]) x.fillRect(0, v * h, w, 0.09 * h)
  for (let i = 0; i < 40; i++) x.fillRect(w * (0.42 + ((i * 37) % 100) / 620), h * (((i * 61) % 100) / 100), 5, 5)
}, [1, 1])
const autumn = ['#c9762c', '#d99a35', '#a9552a'].map((c) => () => {
  const g = G()
  M(g, cyl(0.22, 0.34, 2, 6), C.dark, [0, 1, 0])
  for (const [x, y, z, r] of [[0, 3.2, 0, 1.6], [0.9, 2.7, 0.4, 1.1], [-0.8, 2.8, -0.4, 1.2]]) M(g, new THREE.IcosahedronGeometry(r, 1), L(c), [x, y, z])
  return g
})

export const schloss: MapLook = {
  sky: [[0, '#3565ac'], [0.42, '#a6b3d3'], [0.7, '#ffdcb0']],
  fog: ['#f3d6bd', 170, 840],
  light: { sky: '#ffe9d2', ground: '#8c8a72', ambient: 1.75, sun: '#ffdba4', power: 3.1, from: [-46, 44, -26] },
  land: { stripes: ['#7fa24a', '#739743'], dry: '#c0a556', rock: '#a59a8c' },
  hills: (x, z) => smooth(215, 310, Math.hypot(x, z)) * 40 * smooth(-280, -170, x) + Math.sin(x * 0.029) * Math.cos(z * 0.036) * 3,
  shore: 26,
  peaks: { top: '#fff3e2', rock: '#9a8f9c', foot: '#7c8a5c', snowline: 0.56 },
  bridge: { deck: '#d5cbb8', pillar: '#c6bba6', every: 34 },
  road: { base: '#cdbb99', rut: '146,122,86', pebbles: ['#b8a47e', '#e2d4b4', '#a8946e'], verge: '#a8b06a', kerb: ['#fbf7ea', '#1f4f9e'], rail: '#fbf4e2', post: '#e2b13c', planks: ['#8a5a2e', '#a8713a'] },
  banner: { front: 'Schloss Neuschwanstein', back: 'Der Kini lasst grüßn', bg: '#1f4f9e', frame: '#f1eadb' },
  soft: { paint: blots('#a8713a', ['#c9762c', '#d99a35', '#8d5a2a', '#e0b04a'], 260, 0.035, 4), dust: '#d99a35' },
  wild: strands('#93a24a', ['#b3ae55', '#7b8f3c', '#cdb95e'], 300, 0.08, 4),
  pit: { wall: '#a39a8a', water: '#4d93b8', says: 'Oha, Majestät!', splash: ['#ffffff', '#a9d8ea'] },
  roller: { build: coach, says: 'Platz da für den Kini!' },
  pendulum: { build: chandelier, says: '900 Kilo Kronleuchter' },
  boat: { build: barge, water: '#3aa6b8' },
  dust: '#d8c8a4',
  crosser: { build: () => swan(1, true), voice: 'kini', says: 'Der Schwan hat immer Vorfahrt' },

  decor(site) {
    const { rnd, many, track } = site
    site.sign(0.034, 13.5, 'Schlossführung', 'Nächster Termin: in 9 Stunden', '#1f4f9e')
    site.sign(0.088, 13.5, 'Thronsaal rechts', 'Der Thron kommt noch', '#1f4f9e')
    site.sign(0.203, -13.5, 'Nicht von Disney', 'Umgekehrt!', '#a3202b')
    site.sign(0.33, 13.5, 'Marienbrücke', 'Ned stehnbleibn fürs Selfie', '#1f4f9e')
    site.sign(0.418, 13.5, 'Jägersteig', 'Oben kommt d’Kutschn', '#2f6b34')
    site.sign(0.635, -13.5, 'Venusgrotte', 'Schwan nehmen oder schwimmen', '#1f4f9e')
    site.sign(0.75, 13.5, 'Alpsee', 'Wer reinfallt, werd gangelt', '#1f4f9e')
    site.sign(0.965, -13.5, 'Souvenirs', 'Schloss in Schneekugel, 39 Euro', '#a3202b')

    site.stand(keep(13.2, 40), 120, 100)
    site.place(gatehouse(), 0.0905, 0)
    // The palace along both sides of the yard.
    site.place(wing(46, 17, 12), 0.146, -FENCE - 8.5, -Math.PI / 2)
    site.place(wing(26, 22, 13), 0.181, -FENCE - 10, -Math.PI / 2)
    site.place(wing(40, 20, 13), 0.145, FENCE + 12, Math.PI / 2)
    for (const [f, lat, r, h] of [[0.121, -15, 3, 30], [0.166, -16, 3.6, 38], [0.196, -17, 3, 26], [0.119, 15.5, 2.8, 26], [0.171, 17, 4, 44], [0.188, 15, 2.4, 22]]) site.place(turret(r, h), f, lat)
    site.tube(0.128, 0.166, { lat: 23, wall: new THREE.MeshLambertMaterial({ map: painted() }), shell: lime, high: 9, lamps: '#ffdf8a' })

    // Grotto.
    site.tube(0.664, 0.712, { wall: S('#3f6f96'), shell: L('#8f8778'), high: 9.4, lamps: '#ff9ad0' })
    site.placeAt(swan(2.6, true), 0.662, FENCE + 4)
    const drop = G()
    M(drop, cone(0.55, 2.6, 6), S('#79a9c4'), [0, 0, 0], [Math.PI, 0, 0])
    site.scatter(drop, Array.from({ length: 26 }, (): Spot3 => {
      const p = site.at(0.667 + rnd() * 0.042, (rnd() - 0.5) * 13)
      return [p.x, p.y + 7.2 + rnd(), p.z, 0.6 + rnd() * 0.5]
    }), { shadow: false })

    // Alpsee and who lives on it.
    const wet: Spot3[] = Array.from({ length: 16 }, (): Spot3 => {
      const f = 0.785 + rnd() * 0.075, b = track.branchAt(f * track.len)!, p = site.at(f, rnd() < 0.4 ? 13.5 + rnd() * 1.5 : b.mid + 12 + rnd() * 14)
      return [p.x, 2.65, p.z, 0.8 + rnd() * 0.5, rnd() * 6]
    })
    site.scatter(swan(), wet, { shadow: false })
    const lamp = torch()
    site.scatter(lamp, site.row(Array.from({ length: 10 }, (_, i) => [0.05 + i * 0.0042, i % 2 ? 11.6 : -11.6])))
    halos(site, site.row(Array.from({ length: 10 }, (_, i) => [0.05 + i * 0.0042, i % 2 ? 11.6 : -11.6])).map(([x, y, z]) => [x, y + 0.3, z, 3.4]))

    site.crowd([0, 1, 2, 3].map(folk), [[0.955, 1.05, 14], [0.055, 0.08, 5], [0.2, 0.225, 4], [0.31, 0.335, 5], [0.56, 0.62, 5], [0.89, 0.93, 4]])
    for (const t of autumn) site.scatter(t(), site.beside(many(48), FENCE + 5, 85, (x, z) => Math.hypot(x, z) < 295).map((p): Spot3 => [...p, 1 + rnd() * 0.9, rnd() * 6]))
    site.scatter(spruce(), site.beside(many(280), FENCE + 6, 95, (x, z) => Math.hypot(x, z) < 300 && Math.sin(x * 0.033) + Math.cos(z * 0.04) > -0.7).map((p): Spot3 => [...p, 1.1 + rnd() * 1.2, rnd() * 6]))
  },
}
