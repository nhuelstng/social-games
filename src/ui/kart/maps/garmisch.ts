// New Year's ski jumping: up through the gorge, down the inrun, off the table.
import * as THREE from 'three'
import { blots, snowball } from '../grounds'
import { bake, box, canvasTex, cone, cyl, DISPLAY, G, L, live, M, S, smooth, sph, type Spot3, TEX, tube, type V } from '../kit'
import { C, petals } from '../models'
import { beerTable, church, folk, hayBale, house, signTex, snowman, spruce } from '../props'
import { snowfall } from '../sky'
import { FENCE, type MapLook } from '../world'

const metres = (n: number) => {
  const g = G()
  M(g, box(0.2, 2.2, 0.2), C.white, [0, 1, 0])
  M(g, box(2.2, 1.4, 0.16), C.leaf, [0, 2.6, 0.1])
  M(g, new THREE.PlaneGeometry(2.1, 1.3), TEX(signTex(String(n), '', '#2f6b34', 256, 158)), [0, 2.6, 0], [0, Math.PI, 0])
  return g
}
/** Where five people in thick coats hold up numbers. */
function judges() {
  const g = G()
  for (const [x, z] of [[-3.6, -1.6], [3.6, -1.6], [-3.6, 1.6], [3.6, 1.6]]) M(g, box(0.5, 9, 0.5), C.dark, [x, 4.5, z])
  M(g, box(9.4, 3.6, 4.4), C.wood, [0, 10.6, 0])
  M(g, box(8.6, 1.7, 0.2), S('#35506e'), [0, 11, 2.2])
  M(g, box(10.6, 0.4, 5.6), C.roof, [0, 12.7, 0], [0.12, 0, 0])
  ;['19,5', '20', '3', '19', '20'].forEach((t, i) => {
    const x = -3.4 + i * 1.7
    M(g, sph(0.33, 8, 6), C.skin, [x, 10.9, 2.35])
    M(g, sph(0.36, 8, 5), petals[i], [x, 11.15, 2.3], [0, 0, 0], [1, 0.7, 1])
    const tex = canvasTex(96, 96, (c) => {
      c.fillStyle = '#fbfaf2'
      c.fillRect(0, 0, 96, 96)
      c.fillStyle = '#a3202b'
      c.font = `800 60px ${DISPLAY}`
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillText(t, 48, 50, 88)
    })
    M(g, new THREE.PlaneGeometry(1.15, 1.15), TEX(tex), [x, 9.7, 2.75])
  })
  return g
}
/** The jump tower proper, for whoever comes without a kart. */
function hillTower() {
  const g = G(), steel = S('#c4ccd4'), n = 12
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1), z = -26 + u * 52, y = 5 + (1 - u) ** 1.7 * 38
    const next = 5 + (1 - Math.min(1, (i + 1) / (n - 1))) ** 1.7 * 38
    M(g, box(5, 0.5, 5.6), C.white, [0, y, z], [Math.atan2(y - next, 52 / (n - 1)), 0, 0])
    for (const s of [-1, 1]) M(g, box(0.2, 1.1, 5.4), C.blue, [s * 2.5, y + 0.6, z], [Math.atan2(y - next, 52 / (n - 1)), 0, 0])
    if (i % 2 === 0) for (const s of [-1, 1]) M(g, cyl(0.3, 0.4, y, 6), steel, [s * 2, y / 2, z])
  }
  M(g, box(8, 6, 7), steel, [0, 46, -29])
  M(g, box(8.1, 2, 7.1), S('#35506e'), [0, 47, -29])
  M(g, box(4, 44, 4), steel, [0, 22, -31])
  return g
}
function gondola() {
  const g = G()
  M(g, cyl(0.06, 0.06, 2.4, 5), C.iron, [0, 1.2, 0])
  M(g, box(2.2, 2, 3), C.red, [0, -0.9, 0])
  M(g, box(2.25, 0.9, 2.6), S('#35506e'), [0, -0.6, 0])
  M(g, box(2, 0.9, 3.05), S('#35506e'), [0, -0.6, 0])
  M(g, box(2.4, 0.2, 3.2), C.white, [0, 0.2, 0])
  return g
}
/** House with a painted front, as every second one there. */
function painted(w: number, wall: THREE.Material, text: string) {
  const g = house(w, w * 0.63, 9, wall, { flowers: false })
  const tex = canvasTex(256, 96, (x) => {
    x.fillStyle = '#f7ecd2'
    x.fillRect(0, 0, 256, 96)
    x.strokeStyle = '#b3482f'
    x.lineWidth = 7
    x.strokeRect(7, 7, 242, 82)
    x.strokeStyle = '#5a7f4a'
    x.lineWidth = 4
    for (const s of [0, 1]) {
      x.beginPath()
      x.arc(s ? 216 : 40, 48, 22, 0, 5)
      x.stroke()
    }
    x.fillStyle = '#7a3a22'
    x.textAlign = 'center'
    x.textBaseline = 'middle'
    x.font = `800 38px ${DISPLAY}`
    x.fillText(text, 128, 50, 140)
  })
  M(g, new THREE.PlaneGeometry(w * 0.5, w * 0.17), TEX(tex), [0, w * 0.4, 5.45])
  return g
}
function skier() {
  const g = G(), suit = S('#e07a1f')
  for (const x of [-0.2, 0.2]) {
    M(g, tube([[x, 0.08, -1.3], [x, 0.06, 0.9], [x, 0.3, 1.4]], 0.06, 10), C.blue)
    M(g, tube([[x, 0.15, 0], [x * 1.3, 0.7, 0.35], [x, 1.15, -0.1]], 0.14, 8), C.black)
  }
  M(g, sph(0.4, 9, 7), suit, [0, 1.55, 0.08], [0.45, 0, 0], [0.9, 1.25, 0.8])
  M(g, sph(0.29, 9, 7), C.skin, [0, 2.25, 0.32])
  M(g, new THREE.SphereGeometry(0.35, 10, 5, 0, 6.3, 0, 1.6), C.red, [0, 2.3, 0.28])
  M(g, box(0.5, 0.17, 0.1), C.gold, [0, 2.3, 0.59])
  for (const x of [-1, 1]) {
    M(g, tube([[x * 0.35, 1.85, 0.1], [x * 0.7, 1.4, 0.2], [x * 0.6, 1.35, 0.6]], 0.1, 8), suit)
    M(g, cyl(0.03, 0.03, 1.7, 4), C.iron, [x * 0.62, 0.95, 0.1], [0.7, 0, 0])
  }
  return bake(g)
}
/** Steps full of people on both sides of the landing hill. */
function stand(w: number) {
  const g = G()
  for (let i = 0; i < 4; i++) {
    M(g, box(w, 0.9 + i * 0.9, 1.5), C.pale, [0, (0.9 + i * 0.9) / 2, 1.8 - i * 1.5])
    for (let q = 0; q < w / 1.1; q++) {
      if ((q * 7 + i * 5) % 6 === 0) continue
      const x = -w / 2 + 0.6 + q * 1.1, y = 0.9 + i * 0.9
      M(g, cone(0.4, 1.1, 6), petals[(q * 3 + i) % 5], [x, y + 0.5, 1.8 - i * 1.5])
      M(g, sph(0.25, 6, 5), C.skin, [x, y + 1.25, 1.8 - i * 1.5])
      M(g, sph(0.27, 6, 4), petals[(q + i * 2) % 5], [x, y + 1.38, 1.76 - i * 1.5], [0, 0, 0], [1, 0.7, 1])
    }
  }
  return g
}

export const garmisch: MapLook = {
  sky: [[0, '#1660b8'], [0.45, '#5fa9e4'], [0.7, '#dcecf6']],
  fog: ['#d3e5f3', 190, 860],
  light: { sky: '#dbeaff', ground: '#c3d2e6', ambient: 2, sun: '#fff3dc', power: 3.1, from: [-46, 50, -20] },
  land: { stripes: ['#eef4fc', '#e4edf9'], dry: '#d5e2f2', rock: '#98a4b4' },
  hills: (x, z) => smooth(175, 285, Math.hypot(x, z)) * 46 + Math.sin(x * 0.033) * Math.cos(z * 0.036 + 1) * 4 - smooth(60, 15, Math.hypot(x - 34, z + 42)) * 3,
  lakes: [{ x: 34, z: -44, rx: 32, rz: 19, up: 0.7, color: '#a5d0e8' }],
  peaks: { top: '#ffffff', rock: '#7f93ad', foot: '#54758a', snowline: 0.3 },
  road: { base: '#c9d9ec', rut: '126,153,192', edge: '#2f6fc0', planks: ['#1f5fae', '#f4f8ff'], pebbles: ['#b7c9e0', '#e6eefa', '#a6bbd6'], verge: '#f0f5fd', kerb: ['#fbf7ea', '#1f5fae'], rail: '#b0713a' },
  frost: '#f7fbff',
  banner: { front: 'Neujahrsspringen', back: 'Bis nächsts Jahr', bg: '#17417f' },
  soft: { paint: blots('#fbfdff', ['#ffffff', '#c9d9ee', '#dde8f7', '#b7cbe4'], 70, 0.09), dust: '#ffffff' },
  wild: blots('#e8f0fb', ['#fafcff', '#d2dff0', '#dbe6f5'], 60, 0.13),
  pit: { wall: '#7f93ad', says: 'Übern Grat!', splash: ['#ffffff', '#d2dff0'] },
  roller: { build: () => snowball(1.6), says: 'Lawine!' },
  dust: '#ffffff',
  crosser: { build: skier, voice: 'mankei', says: 'Ski run! He came from the right' },

  decor(site) {
    site.sign(0.347, -13.5, 'Jubiläumsgrat', 'Schwindelfrei?', '#a3202b')
    site.sign(0.452, -13.5, 'Föhnsturm', 'Hoit di fest', '#17417f')
    site.sign(0.144, 13.5, 'Tiefschnee', 'Mit Schwung oder gar ned', '#2f6b34')
    site.sign(0.243, 13.5, 'Lawinenstrich', 'Schneebälle von vorn', '#5b3a1c')
    const { rnd, many, track } = site, jump = track.def.ramps[0], lip = jump.at + jump.len / track.len
    snowfall(site, 350)
    // inrun: start house, then the table and the marks behind it
    site.tunnel(0.572, 0.59, ['Absprung', 'Letzte Ausfahrt: Skilift', '#17417f'], S('#dfe6ee'), S('#1f5fae'))
    for (const m of [10, 20, 30, 40, 50]) for (const s of [-1, 1]) site.place(metres(m), lip + m / track.len, s * (FENCE + 1.6))
    site.place(judges(), lip + 0.052, 20, Math.PI / 2)
    site.place(hillTower(), 0.665, -40, Math.PI)
    const stands = [{ o: stand(17), w: 17, d: 7 }]
    site.street(stands, lip + 0.018, lip + 0.11, { back: 2.2, gap: 1.5 })
    for (const [f, a, b] of [[0.6, C.red, C.white], [0.625, C.blue, C.white], [0.72, C.gold, C.red], [0.745, C.leaf, C.white]] as const)
      for (const s of [-1, 1]) {
        const g = G()
        M(g, cyl(0.12, 0.15, 9, 6), C.white, [0, 4.5, 0])
        M(g, box(0.1, 1.2, 3), a, [0, 8.2, 1.5])
        M(g, box(0.1, 1.2, 3), b, [0, 7, 1.5])
        site.place(g, f, s * (FENCE + 1.4))
      }

    // the gorge: rock on both sides, icicles hanging from it
    const cliff = [0, 1, 2].map((i) => {
      const g = G(), r = L(['#8d99a8', '#7f8b9b', '#99a4b1'][i])
      for (const [size, x, y, sy] of [[6.2, 0, 5 + i, 1.6 + i * 0.25], [4.4, 3.4, 2.6, 1.2]]) {
        const q = G(g, [x, y, -0.4])
        q.scale.set(0.95, sy, 0.6)
        M(q, new THREE.DodecahedronGeometry(size, 0), r, [0, 0, 0], [i + size, i * 2, 0])
      }
      for (let q = 0; q < 6; q++) M(g, cone(0.22, 1.6 + (q % 3), 5), S('#cfe8f6'), [-3 + q * 1.1, 6.4 + (q % 2), 2.6], [Math.PI, 0, 0])
      return { o: g, w: 10.5, d: 8.4 }
    })
    site.street(cliff, 0.24, 0.345, { back: 1.2, gap: -1.8 })
    site.sign(0.205, -13.5, 'Partnachklamm', 'Schmaler werd’s nimmer', '#5b3a1c')

    // cable car across the middle
    const a: V = [16, 0, -78], b: V = [30, 0, 78], span = 5
    for (let i = 0; i <= span; i++) {
      const u = i / span, x = a[0] + (b[0] - a[0]) * u, z = a[2] + (b[2] - a[2]) * u, g = G()
      M(g, cyl(0.4, 0.8, 26, 6), S('#8fa0b0'), [0, 13, 0])
      M(g, box(7, 0.5, 0.8), S('#8fa0b0'), [0, 26, 0])
      if (site.free(x, z, -1)) site.stand(g, x, z)
    }
    const way = new THREE.LineCurve3(new THREE.Vector3(a[0], site.ground(a[0], a[2]) + 26, a[2]), new THREE.Vector3(b[0], site.ground(b[0], b[2]) + 26, b[2]))
    const ropes = G()
    for (const s of [-3, 3]) M(ropes, new THREE.TubeGeometry(way, 1, 0.09, 4), C.iron, [s, 0, 0])
    site.put(ropes, false)
    const cabins = Array.from({ length: 6 }, (_, i) => {
      const c = live(gondola())
      site.put(c)
      return (t: number) => {
        const u = (t * 0.018 + i / 3) % 1, up = i % 2 ? 1 : -1
        way.getPoint(up > 0 ? u : 1 - u, c.position)
        c.position.x += up * 3
        c.position.y -= 2.4
        c.rotation.set(Math.sin(t + i) * 0.04, 0.09, 0)
      }
    })
    cabins.forEach((f) => site.tick(f))

    // village
    const walls = [C.white, C.cream, S('#f3dcc0')]
    const homes = ['Griaß Gott', 'Zum Schanzl', 'Post', 'Bergheil'].map((t, i) => ({ o: painted(10 + (i % 2), walls[i % 3], t), w: 11 + (i % 2), d: 11 }))
    site.place(church(), 0.105, 30, 2.3)
    site.street(homes, 0.9, 0.995, { gap: 6, back: 3 })
    site.street(homes, 0.01, 0.15, { gap: 7, back: 3 })
    site.scatter(beerTable(), site.row(Array.from({ length: 6 }, (_, i) => [0.8 + (i % 3) * 0.009, -16 - Math.floor(i / 3) * 5, 1.1, 0])))
    site.sign(0.79, -13.5, 'Après-Ski', 'Zerst Jagatee, dann hoam', '#a3202b')
    site.sign(0.53, 13.5, 'Zur Schanze', 'Helm auf, Zähn zam', '#a3202b')
    site.sign(0.703, -13.5, 'K-Punkt', 'Mit Telemark, bittschön', '#a3202b')
    site.sign(0.115, -13.5, 'Zugspitze', 'A bissl weiter', '#17417f')
    site.sign(0.44, -13.5, 'Kreuzeck', 'Pause? Nix Pause', '#2f6b34')
    site.crowd([0, 1, 2, 3, 4, 5].map(folk), [[0.96, 1.05, 9], [0.77, 0.81, 4], [0.45, 0.5, 3]])

    site.scatter(spruce(), site.beside(many(430), FENCE + 6, 95, (x, z) => Math.hypot(x, z) < 290 && Math.sin(x * 0.034 + 2) + Math.cos(z * 0.041) > -0.5).map((p): Spot3 => [...p, 1.1 + rnd() * 1.2, rnd() * 6]))
    site.scatter(snowman(), site.beside(16, FENCE + 2, FENCE + 9).map((p): Spot3 => [...p, 0.9 + rnd() * 0.5, rnd() * 6]))
    site.scatter(hayBale(), site.beside(10, FENCE + 3, FENCE + 14).map((p): Spot3 => [...p, 1, rnd() * 6]))
  },
}
