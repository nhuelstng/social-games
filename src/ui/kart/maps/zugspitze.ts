// Germany's highest: from the green lake up past the cog railway, through the ice cave, over the
// ridge with its golden cross, and down with the avalanche behind you.
import * as THREE from 'three'
import { bolt } from '../falling'
import { blots, strands } from '../grounds'
import { box, canvasTex, cone, cyl, G, GLOW, L, live, M, rbox, rng, S, smooth, sph, type Spot3, TEX, tube } from '../kit'
import { C, petals } from '../models'
import { beerTable, flagLine, folk, house, signTex, snowman, spruce } from '../props'
import { HALF } from '../../../game/kart/track'
import { FENCE, type MapLook, type Site } from '../world'

const LR = [-1, 1], pane = S('#35506e'), steel = S('#aeb8c2'), rock = [L('#a5a49e'), L('#94938e'), L('#b5b3ab')], SNOW = '#f3f8ff'

/** Piste basher coming up out of its tunnel, blade first. */
function groomer() {
  const g = G(), red = S('#d8303c')
  for (const s of LR) {
    M(g, rbox(0.8, 1.1, 4.4, 0.35), C.black, [s * 1.1, -0.95, 0])
    for (let i = 0; i < 6; i++) M(g, box(0.86, 0.1, 0.16), steel, [s * 1.1, -0.38, -1.8 + i * 0.72])
    M(g, sph(0.17, 8, 6), GLOW('#fff3c0'), [s * 0.8, 1.45, 1.5])
  }
  M(g, rbox(2, 0.9, 3.8, 0.2), red, [0, -0.2, -0.2])
  M(g, rbox(1.9, 1.3, 1.9, 0.25), red, [0, 0.8, 0.5])
  M(g, box(1.94, 0.7, 1.5), pane, [0, 0.95, 0.6])
  M(g, box(1.6, 0.7, 1.94), pane, [0, 0.95, 0.5])
  M(g, box(3, 1.1, 0.25), steel, [0, -0.85, 2.6], [0.25, 0, 0])
  M(g, sph(0.2, 8, 6), GLOW('#ffb52e'), [0, 1.6, 0.2])
  M(g, new THREE.PlaneGeometry(1.7, 0.5), TEX(signTex('Pistnbulli', '', '#d8303c', 256, 76)), [0, 0.05, 1.72])
  return g
}
/** Half of the cog railway. */
function cogwheel(front: boolean) {
  const g = G(), n = 14, blue = S('#1f5fae')
  M(g, rbox(2.9, 2.6, n - 0.4, 0.3), blue, [0, 1.85, 0])
  M(g, box(2.94, 0.5, n - 0.6), C.white, [0, 1.05, 0])
  M(g, box(2.95, 0.95, n - 1.6), pane, [0, 2.35, 0])
  M(g, box(2.5, 0.35, n - 1), steel, [0, 3.25, 0])
  M(g, box(2.2, 0.5, n - 1), C.black, [0, 0.4, 0])
  const z = ((n - 0.4) / 2) * (front ? 1 : -1)
  M(g, box(2.3, 1.1, 0.12), pane, [0, 2.35, z])
  for (const s of LR) M(g, sph(0.22, 9, 7), GLOW(front ? '#fff8dc' : '#ff3322'), [s * 0.95, 1.05, z])
  M(g, new THREE.PlaneGeometry(2, 0.4), TEX(signTex(front ? 'Zugspitzbahn' : 'Talfahrt', '', '#17417f', 512, 102)), [0, 3, z + (front ? 0.08 : -0.08)], [0, front ? 0 : Math.PI, 0])
  return g
}
/** Went for a walk in sandals. The mountain rescue knows him. */
function sandals() {
  const g = G()
  for (const x of LR) {
    M(g, cyl(0.11, 0.11, 0.4, 7), C.skin, [x * 0.18, 0.6, 0])
    M(g, cyl(0.125, 0.125, 0.3, 7), C.white, [x * 0.18, 0.27, 0])
    M(g, box(0.23, 0.08, 0.46), C.leather, [x * 0.18, 0.05, 0.07])
  }
  M(g, cyl(0.38, 0.42, 0.45, 10), S('#c8b48a'), [0, 0.95, 0])
  M(g, sph(0.45, 11, 8), S('#2ba6a0'), [0, 1.45, 0], [0, 0, 0], [0.95, 1.05, 0.8])
  M(g, sph(0.3, 10, 8), C.skin, [0, 2.1, 0.05])
  M(g, new THREE.SphereGeometry(0.33, 12, 5, 0, 6.3, 0, 1.5), petals[2], [0, 2.14, 0.02])
  M(g, box(0.4, 0.04, 0.3), petals[2], [0, 2.18, 0.36])
  M(g, box(0.75, 0.55, 0.03), C.white, [0, 1.5, 0.75], [-0.5, 0, 0])
  for (const x of LR) M(g, cyl(0.08, 0.08, 0.7, 6), C.skin, [x * 0.42, 1.55, 0.4], [1.2, 0, x * 0.2])
  return g
}
/** The golden cross on its rock, with a ladder up to it. */
function summit() {
  const g = G(), gold = S('#f0b429')
  for (const [x, y, z, s] of [[0, 0, 0, 7], [-5, -2, 2, 5], [5, -2, -1, 5.4], [1, -3, 5, 5], [0, 4.6, 0, 3.6]]) M(g, new THREE.DodecahedronGeometry(s, 0), rock[Math.round(Math.abs(x)) % 3], [x, y, z], [x, s, z])
  // It rises out of the abyss beside the ridge.
  M(g, cone(12, 46, 8), rock[1], [0, -24, 0])
  M(g, box(0.5, 8, 0.5), gold, [0, 12, 0])
  M(g, box(4.4, 0.5, 0.5), gold, [0, 13.6, 0])
  for (let i = 0; i < 16; i++) M(g, box(0.14, i % 2 ? 1.6 : 1, 0.14), gold, [Math.cos(i * 0.393) * 1.1, 13.6 + Math.sin(i * 0.393) * 1.1, 0], [0, 0, i * 0.393 - Math.PI / 2])
  for (const s of LR) M(g, tube([[s * 0.35, 1, 7], [s * 0.35, 5, 4.4], [s * 0.35, 8.6, 1.6]], 0.06, 8), C.iron)
  return g
}
/** Station at the top: glass, steel, a terrace and the most expensive Weißwurst in the country. */
function station() {
  const g = G()
  M(g, box(24, 7, 14), steel, [0, 3.5, 0])
  M(g, box(24.2, 3.6, 12), pane, [0, 4.4, 0])
  for (let i = 0; i < 9; i++) M(g, box(0.3, 7, 14.3), C.iron, [-12 + i * 3, 3.5, 0])
  M(g, box(27, 0.6, 17), C.white, [0, 7.4, 0])
  M(g, box(9, 8, 9), steel, [6, 11.5, -1])
  M(g, box(9.2, 4, 7), pane, [6, 11.5, -1])
  M(g, box(10.5, 0.6, 10.5), C.white, [6, 15.7, -1])
  M(g, cyl(0.3, 0.6, 14, 8), C.white, [-7, 14.6, 0])
  for (const y of [11, 14, 17]) M(g, cyl(1.5, 1.5, 0.4, 12), y === 14 ? C.red : C.white, [-7, y, 0])
  M(g, new THREE.PlaneGeometry(14, 2.4), TEX(signTex('Gipfel 2962 m', 'Weißwurscht 14,90', '#17417f', 1024, 176)), [-3, 9.2, 8.6])
  M(g, box(14.4, 2.7, 0.2), C.dark, [-3, 9.2, 8.45])
  return g
}
function cabin() {
  const g = G()
  M(g, cyl(0.08, 0.08, 3.4, 5), C.iron, [0, 1.6, 0])
  M(g, rbox(3.6, 3, 5.4, 0.3), S('#1f5fae'), [0, -1.4, 0])
  M(g, box(3.66, 1.5, 4.8), pane, [0, -1, 0])
  M(g, box(3.1, 1.5, 5.46), pane, [0, -1, 0])
  return g
}
/** A piece of rock face about ten metres wide. */
function crag(i: number) {
  const g = G()
  for (const [s, x, y, sy] of [[6, 0, 3 + i, 1.5 + i * 0.3], [4.2, 3.4, 1.6, 1.4], [3.4, -3.6, 1.4, 1.2]]) {
    // Stretched upwards after turning, or it would lean over the road.
    const q = G(g, [x, y, -0.5])
    q.scale.set(0.92, sy, 0.6)
    M(q, new THREE.DodecahedronGeometry(s, 0), rock[(i + Math.round(s)) % 3], [0, 0, 0], [i + s, i * 2, 0])
  }
  return g
}
/** Patches of snow blown over the road, thicker the higher it is. */
function drifts(site: Site, from: number, to: number, thick: number) {
  const tex = canvasTex(512, 512, (x, w, h) => {
    const r = rng(41)
    for (let i = 0; i < thick; i++) {
      const cx = r() * w, cy = r() * h, q = 18 + r() * 60, g = x.createRadialGradient(cx, cy, 0, cx, cy, q)
      g.addColorStop(0, 'rgba(246,250,255,.95)')
      g.addColorStop(0.7, 'rgba(240,246,255,.75)')
      g.addColorStop(1, 'rgba(240,246,255,0)')
      x.fillStyle = g
      for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) x.save(), x.translate(dx, dy), x.fillRect(cx - q, cy - q, q * 2, q * 2), x.restore()
    }
  }, [1, 1])
  site.strip(site.ribbon(-HALF, HALF, 0.055, 16, from, to), TEX(tex, { transparent: true, depthWrite: false }))
}

export const zugspitze: MapLook = {
  sky: [[0, '#2d4a78'], [0.4, '#6f93bd'], [0.7, '#dfe3e6']],
  fog: ['#cdd6e0', 190, 860],
  light: { sky: '#e6efff', ground: '#8a917f', ambient: 1.9, sun: '#fff0d4', power: 2.8, from: [-40, 52, -24] },
  land: { stripes: ['#7fa457', '#72974e'], dry: '#a39c78', rock: '#9a9992' },
  snow: { from: 27, full: 38, color: SNOW },
  hills: (x, z) => smooth(215, 300, Math.hypot(x, z)) * 40 + Math.sin(x * 0.035) * Math.cos(z * 0.031 + 1) * 5,
  shore: 30,
  lakes: [{ x: 10, z: -182, rx: 96, rz: 27, up: 0.5, color: '#2f9c94', dug: true }],
  peaks: { top: '#ffffff', rock: '#8c96a6', foot: '#6b8567', snowline: 0.42 },
  road: { base: '#b9b6ab', rut: '112,108,98', edge: '#e8a21c', planks: ['#1f5fae', '#f4f8ff'], pebbles: ['#a3a096', '#d0cdc2', '#93908a'], verge: '#a3a78e', kerb: ['#fbf7ea', '#d8303c'], rail: '#8d99a5', post: '#6c7681' },
  bridge: { deck: '#a9adb2', pillar: '#8f949a', every: 44 },
  banner: { front: 'Gipfelsturm', back: 'Wieder herunten', bg: '#17417f' },
  soft: { paint: blots('#e3ebf5', ['#ffffff', '#c9d6e6', '#d6e0ee', '#b9c9dd'], 80, 0.09), dust: '#ffffff' },
  wild: strands('#8a9a68', ['#a3b07c', '#74874f', '#b9b48a'], 240, 0.09, 4),
  pit: { wall: '#8f8e88', says: 'Des geht owe!', splash: ['#ffffff', '#c9d6e6'] },
  hole: { inside: '#1d4a6e', rim: '#8fd0f0' },
  roller: { build: groomer, says: 'Obacht, Pistenbully!' },
  train: { car: cogwheel, says: 'Zahnradbahn hat Vorfahrt' },
  chase: { warns: 'Lawine! Weg do!', says: 'Von der Lawine mitgnommen', gallery: '#8f949a', sign: ['Lawinengalerie', 'Da drin bist sicher'] },
  strike: { build: () => bolt('#fff6b0'), falls: false, color: '#ffe14d', says: 'Blitz am Gipfelgrat!', burst: ['#fff6b0', '#ffffff', '#9fd0ff'] },
  dust: '#d6d2c6',
  crosser: { build: sandals, voice: 'preiss', says: 'In sandals! Up here!' },

  decor(site) {
    const { rnd, many, track } = site
    // Snow on the road above the tree line, more at the top.
    for (const [a, b, n] of [[0.2, 0.27, 26], [0.27, 0.35, 60], [0.35, 0.56, 110], [0.56, 0.62, 55], [0.62, 0.66, 22]]) drifts(site, a, b, n)
    // White shoulders up there.
    const white = S('#edf4fd')
    for (const [a, b] of [[0.3, 0.395], [0.462, 0.575]]) for (const s of LR) site.strip(site.ribbon(s < 0 ? -FENCE - 0.7 : HALF, s < 0 ? -HALF : FENCE + 0.7, 0.062, 10, a, b), white)

    // The big things first.
    const mid = track.at(0.43)
    const top = track.at(0.42, -33)
    site.stand(summit(), top.x, top.z, 0.4, mid.y + 1 - site.ground(top.x, top.z))
    site.place(station(), 0.483, 32, -Math.PI / 2)
    site.place(flagLine(FENCE * 2 + 4, C.white, C.blue), 0.02, 0)
    site.place(flagLine(FENCE * 2 + 4, C.red, C.white), 0.392, 0)

    // Through the glacier: blue ice inside, on the main road or on the ledge above.
    const ice = TEX(canvasTex(256, 256, blots('#7fc4e6', ['#a9dcf3', '#5aa6d2', '#d6f1fb', '#8fd0ec'], 70, 0.11, 12), [1, 1]))
    site.tube(0.228, 0.252, { wall: ice, shell: L('#cfe4f2'), high: 9.4, lamps: '#e8faff' })
    site.tube(0.72, 0.742, { lat: 23, wall: ice, shell: L('#cfe4f2'), high: 9, lamps: '#e8faff' })
    site.tunnel(0.142, 0.165, ['Riffelriss', 'Zahnradbahn kreuzt fei ned', '#17417f'], S('#d9c9a8'), C.roof)

    site.sign(0.075, -13.5, 'Eibsee', '18 Grad, gfühlt 8', '#2f6b34')
    site.sign(0.178, 13.5, 'Höllentalferner', 'Rechts übern Gletscher', '#17417f')
    site.sign(0.194, -13.5, 'Pistenbully', 'Kommt von vorn, siehgt nix', '#a3202b')
    site.sign(0.384, -13.5, 'Gewitter am Grat', 'Ned stehbleibn', '#a3202b')
    site.sign(0.505, 13.5, 'Lawinenstrich', 'Gas gebn oder Dach suachn', '#a3202b')
    site.sign(0.69, -13.5, 'Drei Wege', 'Oana davon hod Eis', '#17417f')
    site.sign(0.848, 13.5, 'Knorrhütte', 'Zwoa Brezn, eine Schanz', '#5b3a1c')
    site.sign(0.95, 13.5, 'Wanderweg', 'Auch in Sandalen, leider', '#2f6b34')

    // The cable car, from the lake straight up to the station.
    const a = new THREE.Vector3(60, 0, -196), b = new THREE.Vector3(118, 0, 10)
    a.y = site.ground(a.x, a.z) + 9
    b.y = track.at(0.45).y + 20
    const way = new THREE.QuadraticBezierCurve3(a, a.clone().lerp(b, 0.5).add(new THREE.Vector3(0, -3, 0)), b), rope = G()
    for (const s of [-3.4, 3.4]) M(rope, new THREE.TubeGeometry(way, 24, 0.1, 4), C.iron, [s, 0, 0])
    site.put(rope, false)
    for (const p of [a, b]) {
      const g = G(), h = p.y - site.ground(p.x, p.z)
      for (const s of LR) M(g, cyl(0.35, 0.7, h, 7), steel, [s * 2.6, h / 2, 0])
      M(g, box(9, 0.7, 1), steel, [0, h, 0])
      if (site.free(p.x, p.z, 1)) site.stand(g, p.x, p.z)
    }
    for (const up of [0, 1]) {
      const c = live(cabin())
      site.put(c, false)
      site.tick((t) => {
        const u = (t * 0.022) % 2, q = u < 1 ? u : 2 - u
        way.getPoint(clampEnd(up ? q : 1 - q), c.position)
        c.position.x += up ? 3.4 : -3.4
        c.position.y -= 3.3
        c.rotation.set(Math.sin(t * 0.9 + up) * 0.03, 0.27, 0)
      })
    }

    // Rock faces along the climb and the descent.
    const face = [0, 1, 2].map((i) => ({ o: crag(i), w: 10, d: 7.5 }))
    site.street(face, 0.128, 0.205, { back: 1.2, gap: -1 })
    site.street(face, 0.31, 0.39, { back: 1.6, gap: 0 })
    site.street(face, 0.52, 0.67, { back: 1.8, gap: 1.5 })
    const huts = [{ o: house(10, 6, 9, C.wood), w: 11, d: 10 }, { o: house(9, 5.6, 8, C.cream), w: 10, d: 9 }]
    site.street(huts, 0.0, 0.07, { gap: 10, back: 4, sides: [-1] })
    site.street(huts, 0.835, 0.9, { gap: 9, back: 4 })
    site.scatter(beerTable(), site.row(Array.from({ length: 8 }, (_, i) => [0.84 + (i % 4) * 0.004, 16 + Math.floor(i / 4) * 4, 1, 0])))
    site.crowd([0, 1, 2, 3, 4, 5].map(folk), [[0.965, 1.03, 10], [0.468, 0.495, 5], [0.83, 0.86, 3], [0.885, 0.91, 3]])

    const chough = live(G())
    for (let i = 0; i < 7; i++) {
      const x = Math.cos(i * 2.4) * (3 + i), z = Math.sin(i * 2.4) * (3 + i)
      M(chough, cone(0.16, 0.9, 5), C.black, [x, i % 3, z], [Math.PI / 2, 0, 0])
      for (const s of LR) M(chough, box(0.8, 0.04, 0.3), C.black, [x + s * 0.45, (i % 3) + 0.1, z], [0, 0, s * 0.25])
    }
    site.put(chough, false)
    site.tick((t) => (chough.position.set(mid.x + Math.cos(t * 0.3) * 24, mid.y + 19 + Math.sin(t * 0.7) * 2, mid.z - 20 + Math.sin(t * 0.3) * 18), (chough.rotation.y = -t * 0.3)))

    const woods = site.beside(many(370), FENCE + 6, 95, (x, z) => site.ground(x, z) < 32 && Math.sin(x * 0.03 + 2) + Math.cos(z * 0.036) > -0.7)
    site.scatter(spruce(), woods.map((p): Spot3 => [...p, 0.9 + rnd() * 1.1, rnd() * 6]))
    const stone = G()
    M(stone, new THREE.DodecahedronGeometry(1, 0), rock[0], [0, 0.4, 0])
    M(stone, new THREE.DodecahedronGeometry(0.6, 0), rock[1], [1, 0.2, 0.3])
    site.scatter(stone, site.beside(many(190), FENCE + 3, 80, (x, z) => site.ground(x, z) > 18).map((p): Spot3 => [...p, 0.6 + rnd() * 2, rnd() * 6]))
    site.scatter(snowman(), site.beside(10, FENCE + 2, FENCE + 10, (x, z) => site.ground(x, z) > 40).map((p): Spot3 => [...p, 1, rnd() * 6]))
  },
}
const clampEnd = (u: number) => Math.min(0.96, Math.max(0.04, u))
