// Oktoberfest at dusk: tents, big wheel, chairoplane, looping coaster and Bavaria above it all.
import * as THREE from 'three'
import { blots, strands } from '../grounds'
import { bake, box, canvasTex, cone, cyl, DISPLAY, G, GLOW, live, M, S, shape, slab, smooth, sph, type Spot3, TAU, TEX, torus, tube, type V } from '../kit'
import { C, PETALS, petals } from '../models'
import { beerTable, chestnut, folk, LIT, signTex } from '../props'
import { halos, lights, stars } from '../sky'
import { PENDULUM } from '../specials'
import { FENCE, type MapLook } from '../world'

/** Beer tent: hall, towers either side of the gate, name over the door. */
function tent(name: string, sub: string, wall: string, roof: string, bg: string) {
  const g = G(), w = 30, d = 17, r = S(roof), m = S(wall)
  M(g, box(w, 6.5, d), m, [0, 3.25, 0])
  M(g, slab(shape([[-w / 2 - 0.8, 0], [w / 2 + 0.8, 0], [w / 2 - 6, 5], [-w / 2 + 6, 5]]), d + 1), r, [0, 6.4, -d / 2 - 0.5])
  for (const s of [-1, 1]) {
    M(g, box(4, 11, 4), m, [s * 7.6, 5.5, d / 2])
    M(g, cone(3.4, 4.6, 4), r, [s * 7.6, 13.2, d / 2], [0, Math.PI / 4, 0])
    M(g, sph(0.4, 7, 5), C.gold, [s * 7.6, 15.7, d / 2])
    for (let i = 0; i < 2; i++) {
      M(g, box(1.9, 2, 0.15), C.white, [s * (11 + i * 2.4), 3.6, d / 2 + 0.05])
      M(g, box(1.6, 1.7, 0.2), LIT, [s * (11 + i * 2.4), 3.6, d / 2 + 0.07])
    }
    M(g, box(1.6, 1.8, 0.2), LIT, [s * 7.6, 8, d / 2 + 2.02])
  }
  M(g, slab(shape([[-5.7, 0], [5.7, 0], [5.7, 2.4], [0, 5], [-5.7, 2.4]]), 0.6), m, [0, 6.2, d / 2 + 0.4])
  M(g, new THREE.PlaneGeometry(10.8, 2.7), TEX(signTex(name, sub, bg, 640, 160)), [0, 7.9, d / 2 + 1.05])
  M(g, box(9, 4.4, 0.2), LIT, [0, 2.2, d / 2 + 0.03])
  for (const x of [-4.5, -1.5, 1.5, 4.5]) M(g, box(0.4, 4.6, 0.4), C.dark, [x, 2.3, d / 2 + 0.1])
  for (let i = 0; i <= 14; i++) M(g, sph(0.2, 5, 4), GLOW('#ffe0a0'), [(i / 14 - 0.5) * w, 6.7, d / 2 + 0.55])
  M(g, torus(1.2, 0.35, 6, 16), C.leaf, [0, 10.9, d / 2 + 0.8])
  return g
}
function booth(stripe: string, sign: string) {
  const g = G()
  M(g, box(6, 2.9, 3.2), C.pale, [0, 1.45, -0.2])
  M(g, box(5.2, 1.3, 0.1), LIT, [0, 1.85, 1.45])
  M(g, box(5.8, 0.2, 0.9), C.wood, [0, 1.1, 1.7])
  for (let i = 0; i < 9; i++) {
    M(g, box(0.7, 0.1, 2.3), i % 2 ? C.white : S(stripe), [-2.8 + i * 0.7, 3.1, 1.6], [0.35, 0, 0])
    M(g, sph(0.22, 6, 4), petals[i % 5], [-2.4 + i * 0.6, 1.4, 1.7])
  }
  M(g, new THREE.PlaneGeometry(5.8, 1.1), TEX(signTex(sign, '', stripe, 512, 97)), [0, 4.1, 0.6])
  M(g, box(6, 1.2, 0.2), C.dark, [0, 4.1, 0.45])
  return g
}
function wheel() {
  const g = G(), R = 19, H = 23
  for (const z of [-2.4, 2.4]) for (const s of [-1, 1]) M(g, cyl(0.45, 0.6, H + 3, 7), C.white, [s * 6, H / 2, z], [0, 0, s * 0.5])
  M(g, box(16, 1, 9), C.blue, [0, 0.5, 0])
  const w = live(G(g, [0, H, 0]))
  for (const z of [-1.5, 1.5]) {
    M(w, torus(R, 0.22, 5, 48), C.white, [0, 0, z])
    M(w, torus(R * 0.62, 0.14, 4, 36), C.white, [0, 0, z])
    for (let i = 0; i < 12; i++) M(w, box(0.18, R * 2, 0.18), C.white, [0, 0, z], [0, 0, (i / 12) * Math.PI])
    for (let i = 0; i < 48; i++) M(w, sph(0.24, 5, 4), GLOW(['#ffe08a', '#ff7a5c', '#8fd0ff'][i % 3]), [Math.cos((i / 48) * TAU) * R, Math.sin((i / 48) * TAU) * R, z * 1.2])
  }
  M(w, cyl(1.2, 1.2, 4.4, 12), C.gold, [0, 0, 0], [Math.PI / 2, 0, 0])
  for (let i = 0; i < 16; i++) M(w, sph(1.35, 9, 7), petals[i % 5], [Math.cos((i / 16) * TAU) * R, Math.sin((i / 16) * TAU) * R, 0])
  return { o: g, tick: (t: number) => { w.rotation.z = t * 0.16 } }
}
/** Chairs flying round on chains. */
function chairoplane() {
  const g = G()
  M(g, cyl(5, 5.4, 0.8, 18), C.red, [0, 0.4, 0])
  M(g, cyl(1.1, 1.4, 12, 12), C.gold, [0, 6, 0])
  const top = live(G(g, [0, 12, 0], [0, 0, 0]))
  M(top, cyl(7.5, 6.6, 1.3, 20), C.blue, [0, 0.6, 0])
  M(top, cone(7.8, 3, 20), C.red, [0, 2.7, 0])
  for (let i = 0; i < 20; i++) M(top, sph(0.26, 5, 4), GLOW('#ffe08a'), [Math.cos((i / 20) * TAU) * 7.6, 1, Math.sin((i / 20) * TAU) * 7.6])
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU, arm = G(top, [Math.cos(a) * 6.8, 0, Math.sin(a) * 6.8], [0, -a, 0]), c = G(arm, [0, 0, 0], [0, 0, 0.75])
    M(c, cyl(0.04, 0.04, 6.4, 4), C.iron, [0, -3.2, 0])
    M(c, box(0.8, 0.12, 0.8), petals[i % 5], [0, -6.4, 0])
    M(c, sph(0.32, 6, 5), C.white, [0, -5.9, 0], [0, 0, 0], [0.8, 1.1, 0.8])
    M(c, sph(0.24, 6, 5), C.skin, [0, -5.35, 0])
  }
  return { o: g, tick: (t: number) => { top.rotation.set(0, t * 0.9, Math.sin(t * 0.4) * 0.07) } }
}
/** Three loops in a row and a train that never stops. */
function coaster() {
  const g = G(), pts: V[] = []
  for (let l = 0; l < 3; l++) for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU, r = 9 - l
    pts.push([-24 + l * 22 + Math.sin(a) * r + (i / 12) * 3, r + 1.2 - Math.cos(a) * r, -3 + (i / 12) * 2.4 + l * 0.6])
  }
  pts.push([40, 4, 0], [46, 9, 7], [36, 13, 14], [10, 9, 13], [-12, 14, 13], [-34, 8, 13], [-44, 10, 6], [-38, 3, -2])
  const path = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), true)
  for (const s of [-0.5, 0.5]) M(g, new THREE.TubeGeometry(path, 200, 0.16, 4, true), s < 0 ? C.red : C.gold, [0, s * 0.3, s])
  for (let i = 0; i < 26; i++) {
    const p = path.getPointAt(i / 26)
    if (p.y > 2.5) M(g, cyl(0.16, 0.2, p.y, 5), C.white, [p.x, p.y / 2, p.z + (i % 2 ? 0.9 : -0.9)])
  }
  const cars = Array.from({ length: 4 }, (_, i) => {
    const c = live(G(g))
    M(c, box(1.5, 0.9, 2.2), i ? C.blue : C.gold, [0, 0.7, 0])
    for (const x of [-0.35, 0.35]) M(c, sph(0.32, 6, 5), C.skin, [x, 1.5, 0])
    return c
  })
  const at = new THREE.Vector3(), to = new THREE.Vector3()
  return {
    o: g,
    tick: (t: number) =>
      cars.forEach((c, i) => {
        const u = (((t * 0.075 - i * 0.0125) % 1) + 1) % 1
        c.position.copy(path.getPointAt(u, at))
        // lookAt wants a world position
        path.getPointAt((u + 0.004) % 1, to)
        c.lookAt(g.localToWorld(to))
      }),
  }
}
/** Bavaria with lion and oak wreath, in front of her hall of fame. */
function bavaria() {
  const g = G(), bronze = S('#5d7a5e'), stone = S('#cfc4a8')
  for (let i = 0; i < 6; i++) M(g, box(26 - i * 2.6, 0.9, 16 - i * 1.6), stone, [0, 0.45 + i * 0.9, 0])
  M(g, box(8, 5, 6), stone, [0, 7.8, 0])
  M(g, cone(3, 11, 12), bronze, [0, 15.8, 0])
  M(g, sph(1.9, 10, 8), bronze, [0, 20, 0], [0, 0, 0], [1, 1.35, 0.8])
  M(g, sph(1.15, 10, 8), bronze, [0, 23.3, 0])
  M(g, sph(1.25, 9, 7), bronze, [0, 23.5, -0.4], [0, 0, 0], [1.05, 1, 0.9])
  M(g, tube([[1.6, 21, 0], [2.8, 23.4, 0.3], [2.4, 26.6, 0.5]], 0.45, 10), bronze)
  M(g, torus(1.2, 0.3, 6, 16), C.leaf, [2.4, 28, 0.5])
  M(g, tube([[-1.6, 21, 0], [-2.6, 19, 0.8], [-1.6, 17.4, 1.6]], 0.45, 10), bronze)
  M(g, sph(1.5, 10, 8), bronze, [-3, 12.8, 1], [0, 0, 0], [0.9, 1.5, 1.2])
  M(g, sph(1.25, 9, 7), bronze, [-3, 15.4, 1.8])
  M(g, box(46, 1.4, 6), stone, [0, 0.7, -17])
  for (let i = 0; i < 14; i++) M(g, cyl(0.6, 0.7, 7, 8), C.cream, [-21.5 + i * 3.3, 4.9, -15])
  M(g, box(46, 8.4, 1), S('#a05a44'), [0, 4.2, -19])
  M(g, box(47, 1.6, 7), stone, [0, 9.2, -17])
  return g
}
const heart = (text: string, bg: string) => {
  const g = G(), s = new THREE.Shape()
  s.moveTo(0, -2.4)
  s.bezierCurveTo(-4.2, 0.4, -2.6, 3.4, 0, 1.6)
  s.bezierCurveTo(2.6, 3.4, 4.2, 0.4, 0, -2.4)
  M(g, cyl(0.12, 0.14, 4.2, 6), C.white, [0, 1.8, 0.2])
  M(g, slab(s, 0.3, 0.12), S('#7a4322'), [0, 5.4, 0])
  const tex = canvasTex(256, 100, (x) => {
    x.fillStyle = '#7a4322'
    x.fillRect(0, 0, 256, 100)
    x.fillStyle = bg
    x.textAlign = 'center'
    x.textBaseline = 'middle'
    x.font = `800 64px ${DISPLAY}`
    x.fillText(text, 128, 54, 240)
  })
  M(g, new THREE.PlaneGeometry(4, 1.55), TEX(tex), [0, 5.7, -0.14], [0, Math.PI, 0])
  for (let i = 0; i < 18; i++) {
    const p = s.getPointAt(i / 18)
    M(g, sph(0.22, 5, 4), i % 2 ? C.white : petals[4], [p.x * 0.98, p.y * 0.98 + 5.4, -0.1])
  }
  return g
}
/** Test of strength; the puck gets there now and then. */
function lukas() {
  const g = G()
  M(g, box(1.8, 13, 0.5), C.red, [0, 6.5, 0])
  M(g, box(0.4, 12, 0.6), C.white, [0, 6.5, 0.05])
  M(g, sph(0.9, 10, 8), C.gold, [0, 13.6, 0])
  M(g, cyl(0.9, 1, 0.6, 12), C.iron, [0, 0.3, 1.6])
  const puck = live(G(g, [0, 1, 0.45]))
  M(puck, box(1.1, 0.5, 0.4), GLOW('#ffe08a'))
  return { o: g, tick: (t: number) => { puck.position.y = 1 + Math.max(0, Math.sin(t * 1.7)) * (7 + 4.6 * Math.abs(Math.sin(t * 0.53))) } }
}
/** Ten full Maß, no hands free. */
function waitress() {
  const g = G()
  M(g, cone(0.72, 1.5, 12), S('#2f6b34'), [0, 0.75, 0])
  M(g, cone(0.44, 1.05, 8), C.white, [0, 0.7, 0.32], [0.2, 0, 0])
  M(g, sph(0.4, 9, 7), C.white, [0, 1.65, 0], [0, 0, 0], [0.95, 1.1, 0.8])
  M(g, sph(0.33, 10, 8), C.skin, [0, 2.4, 0.04])
  M(g, sph(0.37, 9, 7), S('#8a4a22'), [0, 2.48, -0.09])
  M(g, torus(0.3, 0.09, 5, 14), S('#8a4a22'), [0, 2.72, -0.02], [Math.PI / 2, 0, 0])
  for (const x of [-1, 1]) {
    M(g, tube([[x * 0.35, 1.85, 0], [x * 0.62, 1.5, 0.2], [x * 0.35, 1.45, 0.6]], 0.1, 8), C.skin)
    M(g, sph(0.04, 5, 4), C.black, [x * 0.11, 2.45, 0.35])
    for (let i = 0; i < 5; i++) {
      const p: V = [x * (0.2 + (i % 3) * 0.3), 1.6 + Math.floor(i / 3) * 0.42, 0.72 + (i % 2) * 0.12]
      M(g, cyl(0.14, 0.15, 0.4, 7), C.gold, p)
      M(g, sph(0.16, 6, 5), C.white, [p[0], p[1] + 0.24, p[2]], [0, 0, 0], [1, 0.7, 1])
    }
  }
  return bake(g)
}

/** A boat full of people, hanging from the axle at the origin. */
function swingBoat() {
  const g = G(), hull = S('#a3202b'), y = -PENDULUM
  for (const z of [-1, 1]) for (const x of [-1.3, 1.3]) M(g, cyl(0.09, 0.09, PENDULUM - 0.6, 5), C.white, [x * 0.55, y / 2, z * 0.8], [0, 0, x * 0.13])
  M(g, sph(1.7, 14, 8), hull, [0, y + 0.1, 0], [0, 0, 0], [1.25, 0.75, 0.75])
  M(g, torus(1.85, 0.14, 6, 22), C.gold, [0, y + 0.45, 0], [Math.PI / 2, 0, 0], [1.1, 0.7, 1])
  for (const s of [-1, 1]) M(g, cone(0.5, 1.7, 8), C.gold, [s * 2.2, y + 1.2, 0], [0, 0, -s * 0.5]), M(g, sph(0.3, 8, 6), C.blue, [s * 2.55, y + 2, 0])
  ;[-0.8, 0, 0.8].forEach((x, i) => {
    M(g, sph(0.34, 8, 6), petals[(i * 2) % 5], [x, y + 0.95, 0], [0, 0, 0], [1, 1.2, 0.8])
    M(g, sph(0.27, 8, 6), C.skin, [x, y + 1.55, 0])
    for (const s of [-1, 1]) M(g, cyl(0.07, 0.07, 0.8, 5), C.skin, [x + s * 0.32, y + 1.65, 0], [0, 0, -s * 0.5])
  })
  return g
}

export const wiesn: MapLook = {
  sky: [[0, '#1d2a5c'], [0.35, '#4c4a8c'], [0.55, '#c9667a'], [0.7, '#ffbe7a']],
  fog: ['#d98f7c', 150, 760],
  light: { sky: '#d9c6ff', ground: '#c08a5c', ambient: 1.75, sun: '#ffc98c', power: 2.7, from: [46, 44, -30] },
  land: { stripes: ['#8f9f5a', '#839453'], dry: '#b3aa70', rock: '#8a8a7a' },
  hills: (x, z) => smooth(175, 280, Math.hypot(x, z)) * 24 + Math.sin(x * 0.04) * Math.cos(z * 0.04) * 1.2,
  peaks: { top: '#ffd9c4', rock: '#7a6a94', foot: '#5a5580', snowline: 0.5 },
  road: { base: '#cbb694', rut: '150,122,88', pebbles: ['#b8a27e', '#e5d6b8', '#d8303c', '#3f78c9', '#f0b429', '#e87aa4'], verge: '#a3946c', kerb: ['#fbf7ea', '#2b78c5'], rail: '#e9e2d0', post: '#1f5fae' },
  banner: { front: 'Auf geht’s zur Wiesn', back: 'Oans geht no', bg: '#2f6b34' },
  soft: { paint: blots('#d9a441', ['#f6e3ae', '#c78a2a', '#fff6dc', '#e0b355'], 70, 0.06), dust: '#fff3cf' },
  wild: strands('#c9a75c', ['#e2c67c', '#b08c42', '#d8b868', '#a37f3a'], 320, 0.1, 4),
  pit: { wall: '#a3202b', says: 'Off the coaster!', splash: ['#e2c67c', '#d8b868'] },
  pendulum: { build: swingBoat, says: 'Schiffschaukel!' },
  dust: '#e6d3ae',
  crosser: { build: waitress, voice: 'alte', says: 'Never stop a waitress' },

  decor(site) {
    site.sign(0.285, 13.5, 'Schiffschaukel', 'Kopf eiziagn!', '#17417f')
    site.sign(0.362, -13.5, 'Ohne Geländer', 'TÜV is im Zelt', '#a3202b')
    site.sign(0.126, 13.5, 'Stroh', 'Kürzer, aber staubig', '#2f6b34')
    const { rnd, many } = site
    stars(site, 0.35)
    const rides: [{ o: THREE.Object3D; tick(t: number): void }, x: number, z: number, yaw: number][] = [
      [wheel(), -76, 44, 1.1],
      [chairoplane(), 78, 4, 0],
      [coaster(), 34, 71, 0],
      [lukas(), -34, -58, 2.4],
    ]
    for (const [r, x, z, yaw] of rides) {
      site.stand(r.o, x, z, yaw)
      site.tick(r.tick)
    }
    site.place(bavaria(), 0.8, -44, -Math.PI / 2)
    // through the middle of a tent
    site.tunnel(0.6, 0.632, ['Oans, zwoa, gsuffa!', 'Durchfahrt ohne Reservierung', '#7a2a1c'], S('#f3e3bd'), S('#2f6b34'))
    site.scatter(beerTable(), site.row(Array.from({ length: 10 }, (_, i) => [0.602 + (i % 5) * 0.007, (i < 5 ? 1 : -1) * 18.5, 1.1, 0])))

    const tents = [
      tent('Zum Schiefen Maß', 'Seit gestern', '#f3e3bd', '#2f6b34', '#2f6b34'),
      tent('Ochsenbräter', 'Heut: Ochs', '#f0cf8a', '#a3202b', '#7a2a1c'),
      tent('Hacklstecka', 'Unterm Himmel der Bayern', '#dfe9f3', '#1f5fae', '#17417f'),
      tent('Lätschnbenni', 'Is no a Platzerl frei?', '#f7dcc0', '#c4690f', '#8a4a12'),
    ].map((o) => ({ o, w: 32, d: 18 }))
    site.street(tents, 0.93, 0.998, { back: 2 })
    site.street(tents, 0.003, 0.125, { back: 2 })
    site.street(tents, 0.56, 0.735, { back: 2, sides: [-1], gap: 2 })
    const booths = [['#a3202b', 'Bratwurst'], ['#2b78c5', 'Steckerlfisch'], ['#e87aa4', 'Zuckerwatte'], ['#2f7a3a', 'Schiaßbudn'], ['#c98a12', 'Gebrannte Mandln']].map(([c, t]) => ({ o: booth(c, t), w: 6.4, d: 4.6 }))
    site.street(booths, 0.16, 0.46, { gap: 2 })
    site.street(booths, 0.64, 0.79, { gap: 2.5 })
    site.street(booths, 0.9, 0.94, { gap: 2 })

    for (const f of [0.965, 0.985, 0.025, 0.05, 0.075, 0.1, 0.22, 0.25, 0.44, 0.46, 0.68, 0.71]) site.place(lights(FENCE * 2 + 1.5, ['#ffe08a', '#ffe08a', '#ff8a5c', '#8fd0ff']), f, 0)
    const words: [number, number, string][] = [[0.14, -13, 'I mog di'], [0.35, -13, 'Spatzl'], [0.53, -13, 'Oida!'], [0.75, -13, 'Schleich di'], [0.89, 13, 'Bussi']]
    words.forEach(([f, lat, t], i) => site.place(heart(t, PETALS[[2, 1, 4, 1, 2][i]]), f, lat))
    site.sign(0.465, 13.5, 'Achterbahn', 'Maß vorher austrinken', '#a3202b')
    site.sign(0.737, -13.5, 'Teufelsrad', 'Mitdrahn, ned dagegen', '#a3202b')
    site.sign(0.655, 13.5, 'Bedienung quert', 'Zehn Maß, koa Bremsn', '#2f6b34')
    site.band(0.55, 0.5525)
    halos(site, site.row([0.965, 0.985, 0.025, 0.05, 0.075, 0.1, 0.22, 0.25, 0.44, 0.46, 0.68, 0.71].flatMap((f): [number, number][] => [[f, -FENCE - 2], [f, FENCE + 2]])).map(([x, y, z]) => [x, y + 0.25, z, 4]))
    site.crowd([0, 1, 2, 3, 4, 5].map(folk), [[0.96, 1.05, 10], [0.18, 0.3, 6], [0.36, 0.46, 5], [0.64, 0.74, 7], [0.5, 0.53, 3]])
    site.scatter(chestnut(), site.beside(many(44), FENCE + 14, 80, (x, z) => Math.hypot(x, z) < 285).map((p): Spot3 => [...p, 0.9 + rnd() * 0.6, rnd() * 6]))
  },
}
