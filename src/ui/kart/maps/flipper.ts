// The pinball machine in the back room: a leaning table full of lamps, with the lights of the pub far above.
import * as THREE from 'three'
import { blots } from '../grounds'
import { bake, box, canvasTex, cone, cyl, G, GLOW, M, rng, S, shape, slab, sph, type Spot3, TAU, TEX, torus, tube } from '../kit'
import { C } from '../models'
import { folk, signTex } from '../props'
import { boards, room } from '../room'
import { FENCE, type MapLook } from '../world'

const LR = [-1, 1], NEON = ['#ff3d8b', '#3dd6ff', '#ffe14d', '#7dff6a', '#b06bff'], neon = NEON.map((c) => GLOW(c)), chrome = S('#c9d2de'), rubber = S('#f4f1ea'), wood = S('#5b3418')

function star(r: number, inner = 0.45) {
  return shape(Array.from({ length: 10 }, (_, i): [number, number] => [Math.sin((i / 10) * TAU) * r * (i % 2 ? inner : 1), Math.cos((i / 10) * TAU) * r * (i % 2 ? inner : 1)]))
}
/** Mushroom with a lamp in it. */
function popBumper(r: number, i = 0) {
  const g = G(), a = neon[i % 5]
  M(g, cyl(r * 0.72, r * 0.8, 1.1, 18), rubber, [0, 0.55, 0])
  M(g, torus(r * 0.86, 0.16, 6, 24), a, [0, 0.62, 0], [Math.PI / 2, 0, 0])
  M(g, cyl(r * 1.02, r * 0.78, 0.5, 20), S(NEON[i % 5]), [0, 1.35, 0])
  M(g, cyl(r * 0.8, r * 1.02, 0.22, 20), rubber, [0, 1.7, 0])
  M(g, slab(star(r * 0.7), 0.08), a, [0, 1.8, 0], [-Math.PI / 2, 0, 0])
  return g
}
function bat(r: number) {
  const g = G(), s = shape([[-0.62, 0], [0.62, 0], [0.3, r - 0.2], [0, r + 0.1], [-0.3, r - 0.2]])
  M(g, slab(s, 0.7), S('#ffd23c'), [0, 1.25, 0], [Math.PI / 2, 0, 0])
  for (const x of LR) M(g, tube([[x * 0.68, 0.9, 0], [x * 0.36, 0.9, r - 0.2]], 0.2, 4), S('#d8303c'))
  M(g, sph(0.42, 8, 6), S('#d8303c'), [0, 0.9, r])
  return g
}
function hub() {
  const g = G()
  M(g, cyl(0.95, 1, 1.5, 16), S('#d8303c'), [0, 0.75, 0])
  M(g, cyl(0.6, 0.6, 0.2, 14), chrome, [0, 1.58, 0])
  return g
}
function ball() {
  const g = G(), r = 1.6
  M(g, sph(r, 16, 12), new THREE.MeshPhongMaterial({ color: '#aeb8c6', shininess: 120, specular: '#ffffff', emissive: '#1d2430' }))
  for (const a of [0, 2.1, 4.2]) M(g, sph(0.34, 8, 6), S('#eef4ff'), [Math.sin(a) * r * 0.5, Math.cos(a) * r * 0.86, r * 0.02], [0, 0, 0], [1, 0.3, 1])
  return g
}
/** The board at the head of the table, with the score of somebody much better. */
function backbox() {
  const g = G(), tex = canvasTex(1024, 512, (x, w, h) => {
    const s = x.createLinearGradient(0, 0, 0, h)
    s.addColorStop(0, '#2a0f55')
    s.addColorStop(0.6, '#d8303c')
    s.addColorStop(1, '#ffb52e')
    x.fillStyle = s
    x.fillRect(0, 0, w, h)
    x.fillStyle = '#ffe9a8'
    x.beginPath()
    x.arc(w * 0.5, h * 0.62, 130, 0, TAU)
    x.fill()
    // The Watzmann with his wife and children.
    for (const [px, top, half, c] of [[0.5, 0.2, 250, '#1a2350'], [0.28, 0.42, 150, '#27336e'], [0.72, 0.38, 160, '#27336e'], [0.12, 0.55, 120, '#33418a'], [0.9, 0.55, 120, '#33418a']] as const) {
      x.fillStyle = c
      x.beginPath()
      x.moveTo(px * w - half, h * 0.86)
      x.lineTo(px * w, top * h)
      x.lineTo(px * w + half, h * 0.86)
      x.fill()
      x.fillStyle = '#ffffff'
      x.beginPath()
      x.moveTo(px * w - half * 0.2, top * h + half * 0.27)
      x.lineTo(px * w, top * h)
      x.lineTo(px * w + half * 0.2, top * h + half * 0.27)
      x.fill()
    }
    x.fillStyle = '#0b0d16'
    x.fillRect(0, h * 0.82, w, h * 0.18)
    x.textAlign = 'center'
    x.fillStyle = '#ff8a2b'
    x.font = '700 64px monospace'
    x.fillText('BESTER: D’OMA  9.999.999', w / 2, h * 0.94)
    x.fillStyle = '#ffe14d'
    x.font = '800 120px "Grenze Gotisch", Georgia, serif'
    x.fillText('Da Watzmann ruft', w / 2, h * 0.18)
  })
  M(g, box(190, 92, 8), wood, [0, 46, 0])
  M(g, new THREE.PlaneGeometry(178, 80), new THREE.MeshBasicMaterial({ map: tex, fog: false }), [0, 48, -4.2], [0, Math.PI, 0])
  for (let i = 0; i < 26; i++) for (const y of [4.5, 90]) M(g, sph(1.5, 8, 6), neon[i % 5], [(i / 25 - 0.5) * 184, y, -4.6])
  return g
}
/** Row of targets that fall over when you hit them. Not you, the ball. */
function targets(word: string, bg: string) {
  const g = G()
  ;[...word].forEach((c, i) => {
    const x = (i - (word.length - 1) / 2) * 2.5
    M(g, box(2.2, 3.4, 0.5), S('#fbf7ea'), [x, 1.7, 0])
    M(g, new THREE.PlaneGeometry(1.9, 1.9), TEX(signTex(c, '', bg, 128, 128)), [x, 2.1, 0.27])
  })
  M(g, box(word.length * 2.5 + 0.8, 0.5, 1.4), chrome, [0, 0.25, 0])
  return g
}
function slingshot() {
  const g = G()
  for (const [x, z] of [[-5, -3], [5, -3], [0, 5]]) M(g, cyl(0.7, 0.8, 2.4, 12), rubber, [x, 1.2, z]), M(g, sph(0.55, 9, 7), neon[0], [x, 2.7, z])
  M(g, slab(shape([[-4.6, -2.8], [4.6, -2.8], [0, 4.6]]), 0.5), S('#d8303c'), [0, 1.8, 0], [Math.PI / 2, 0, 0], [1, 1, -1])
  for (const [a, b] of [[[-5, 1.4, -3.7], [5, 1.4, -3.7]], [[5.6, 1.4, -2.7], [0.6, 1.4, 5.5]], [[-5.6, 1.4, -2.7], [-0.6, 1.4, 5.5]]] as [[number, number, number], [number, number, number]][]) M(g, tube([a, b], 0.24, 3), rubber)
  M(g, slab(star(2.1), 0.1), neon[2], [0, 2.35, -0.4], [-Math.PI / 2, 0, 0])
  return g
}
function spinner() {
  const g = G()
  for (const s of LR) M(g, cyl(0.3, 0.36, 9.6, 8), chrome, [s * (FENCE + 0.9), 4.6, 0])
  M(g, tube([[-FENCE - 0.9, 9.3, 0], [0, 11.6, 0], [FENCE + 0.9, 9.3, 0]], 0.26, 16), chrome)
  for (let i = 1; i < 12; i++) M(g, sph(0.34, 7, 5), neon[i % 5], [(i / 12 - 0.5) * 2 * (FENCE + 0.9), 9.5 + Math.sin((i / 12) * Math.PI) * 1.9, -0.3])
  return g
}
/** The plunger, taller than a house. */
function plunger() {
  const g = G()
  M(g, cyl(1, 1, 16, 12), chrome, [0, 4, -8], [Math.PI / 2, 0, 0])
  for (let i = 0; i < 9; i++) M(g, torus(2, 0.28, 6, 18), S('#8a94a4'), [0, 4, -14 + i * 1.4])
  M(g, cyl(3.4, 3.4, 1.4, 18), S('#d8303c'), [0, 4, -17], [Math.PI / 2, 0, 0])
  M(g, sph(3.2, 16, 10), S('#a3202b'), [0, 4, -18.6], [0, 0, 0], [1, 1, 0.6])
  return g
}

export const flipper: MapLook = {
  sky: [[0, '#0a0a18'], [0.42, '#1a1436'], [0.7, '#43245a']],
  fog: ['#241a45', 110, 620],
  light: { sky: '#d9d4ff', ground: '#4a3f86', ambient: 1.9, sun: '#fff0d6', power: 1.9, from: [22, 60, -18] },
  land: {
    stripes: ['#2b3a86', '#27347a'], dry: '#3b3f98', rock: '#1a2350',
    floor: {
      every: 74,
      paint(x, w, h) {
        x.fillStyle = '#222e74'
        x.fillRect(0, 0, w, h)
        const r = rng(12)
        for (let i = 0; i < 9; i++) {
          const cx = r() * w, cy = r() * h, rad = 24 + r() * 60
          x.strokeStyle = NEON[i % 5]
          x.globalAlpha = 0.55
          x.lineWidth = 7
          for (const q of [1, 0.6]) x.beginPath(), x.arc(cx, cy, rad * q, 0, TAU), x.stroke()
          x.globalAlpha = 0.28
          x.fillStyle = NEON[(i + 2) % 5]
          x.beginPath()
          for (let q = 0; q < 10; q++) x.lineTo(cx + Math.sin((q / 10) * TAU) * rad * (q % 2 ? 0.22 : 0.5), cy + Math.cos((q / 10) * TAU) * rad * (q % 2 ? 0.22 : 0.5))
          x.fill()
        }
        x.globalAlpha = 1
      },
    },
  },
  hills: () => 0,
  shore: 30,
  road: {
    paint(x, w, h) {
      x.fillStyle = '#39427f'
      x.fillRect(0, 0, w, h)
      x.fillStyle = '#434d90'
      x.fillRect(w * 0.3, 0, w * 0.4, h)
      for (const [u, c] of [[0.03, '#3dd6ff'], [0.95, '#ff3d8b']] as const) (x.fillStyle = c), x.fillRect(u * w, 0, w * 0.022, h)
      x.fillStyle = '#ffe14d'
      for (const u of [0.31, 0.68]) for (let i = 0; i < 4; i++) x.beginPath(), x.arc(u * w, ((i + 0.5) / 4) * h, 9, 0, TAU), x.fill()
    },
    plaza(x, w, h) {
      x.fillStyle = '#39427f'
      x.fillRect(0, 0, w, h)
      x.lineWidth = 16
      ;[0.46, 0.34, 0.22].forEach((r, i) => ((x.strokeStyle = NEON[i]), x.beginPath(), x.arc(w / 2, h / 2, r * w, 0, TAU), x.stroke()))
      x.fillStyle = '#ffe14d'
      x.beginPath()
      for (let q = 0; q < 10; q++) x.lineTo(w / 2 + Math.sin((q / 10) * TAU) * w * (q % 2 ? 0.07 : 0.16), h / 2 + Math.cos((q / 10) * TAU) * w * (q % 2 ? 0.07 : 0.16))
      x.fill()
    },
    glow: true, base: '#39427f', rut: '50,58,120', pebbles: ['#434d90'], verge: '#1a2350', kerb: ['#ff3d8b', '#f4f1ea'], rail: '#dfe6f2', post: '#aeb8c6', planks: ['#d8303c', '#f4f1ea'],
  },
  banner: { front: 'Wirtshausflipper', back: 'No a Markl eineschmeißn', bg: '#7a1fa0', frame: '#c9d2de' },
  soft: { paint: blots('#d99a2b', ['#f0b840', '#c4841c', '#fff3cf', '#e8aa34'], 180, 0.05, 6), dust: '#ffd97a' },
  wild: blots('#2c2a6a', ['#3a3888', '#ff3d8b', '#27347a', '#3dd6ff', '#312f78'], 110, 0.04, 8),
  pit: { wall: '#3a3f86', says: 'Kugel weg!', splash: ['#ffe14d', '#3dd6ff', '#ff3d8b'] },
  hole: { inside: '#07070f', rim: '#ffe14d' },
  roller: { build: ball, says: 'Multiball! Und du warst im Weg' },
  bar: { arm: bat, hub, says: 'Vom Flipper dawischt' },
  bumper: { build: popBumper, says: '+500!' },
  plates: { build(w, long) {
    const g = G()
    M(g, box(w, 0.22, long), S('#f4f1ea'), [0, -0.11, 0])
    M(g, box(w - 0.6, 0.06, long - 0.6), S('#d8303c'), [0, 0, 0])
    M(g, slab(star(1.1), 0.03), neon[2], [0, 0.04, 0], [-Math.PI / 2, 0, 0])
    return g
  }, pool: blots('#0b0a1a', ['#15123a', '#0e0d26', '#241a55', '#06060f'], 90, 0.08, 4), glow: '#6a5acd' },
  launch: { says: 'Gschnalzt!', colors: ['#ffe14d', '#ff3d8b'] },
  dust: '#8a94c8',
  crosser: { build: () => bake(folk(2)), voice: 'sepp', says: 'TILT! Der hat gruckelt' },

  decor(site) {
    const { rnd, many, track } = site, pink = '#b3206a', blue = '#17417f', violet = '#5b2a86'
    room(site, {
      height: 190, every: 153,
      wall(x, w, h) {
        boards(['#3a2413', '#33200f', '#432a17'], 14)(x, w, h)
        const r = rng(4)
        for (let i = 0; i < 8; i++) (x.fillStyle = 'rgba(255,190,90,.75)'), x.fillRect(w * (0.05 + i * 0.12), h * (0.2 + r() * 0.1), w * 0.05, h * 0.13)
        x.fillStyle = '#23150a'
        x.fillRect(0, h * 0.62, w, h * 0.03)
      },
      ceiling: boards(['#1c120b', '#221710'], 5),
    })
    site.sign(0.04, 13.5, 'Freispiel', 'Ab 5 Millionen', pink)
    site.sign(0.125, -13.5, 'Multiball', 'Drei Bahnen, koa Plan', violet)
    site.sign(0.325, 13.5, 'Kugeln kemman', 'Vo vorn, natürlich', pink)
    site.sign(0.4, -13.5, 'Kreuzung', 'Wer rumpelt, hat recht', blue)
    site.sign(0.555, 13.5, 'Flipper hängt', 'Da Wirt woaß Bescheid', pink)
    site.sign(0.62, -13.5, 'Falltürn', 'Drei Stück. Oane geht oiwei', violet)
    site.sign(0.715, 13.5, 'Rand is offn', 'Ned rütteln', blue)
    site.sign(0.815, -13.5, 'Außenbahn', 'Am Loch vorbei', violet)
    site.sign(0.965, 13.5, 'Oane no', 'Sagt er seit elfe', pink)

    site.stand(backbox(), 0, 288, 0)
    const p = track.spotAt(-60)
    const pl = plunger()
    pl.position.set(p.x + 26, p.y - 1, p.z)
    pl.rotation.y = 0
    site.put(pl)
    for (const f of [0.115, 0.275, 0.333, 0.472, 0.6, 0.705, 0.8, 0.95]) site.place(spinner(), f, 0)
    for (const [f, lat, word, bg] of [[0.07, -17, 'SERVUS', pink], [0.2, 38, 'WATZMANN', blue], [0.32, -17, 'MASS', violet], [0.45, 18, 'TILT', pink], [0.53, 22, 'ZENZI', blue], [0.755, 20, 'OANS', violet], [0.88, -18, 'ZWOA', pink]] as const)
      site.place(targets(word, bg), f, lat, (Math.sign(lat) * Math.PI) / 2)
    for (const [x, z, a] of [[70, 60, 0.4], [-140, 90, -0.6], [-140, 150, 2], [100, -120, 0.2], [30, -130, 2.8], [180, -90, 1], [-6, 60, 0.9], [180, 130, -0.3]]) if (site.free(x, z, 7)) site.stand(slingshot(), x, z, a)

    // Big bumpers between the roads, just for the noise.
    for (const i of [0, 1, 3]) {
      const big = popBumper(5, i)
      site.scatter(big, site.beside(many(8), FENCE + 9, 60, (x, z) => Math.hypot(x, z) < 290).map((q): Spot3 => [...q, 0.8 + rnd() * 0.6, rnd() * 6]))
    }
    // Lamps let into the table.
    for (const i of [0, 1, 2]) {
      const lamp = G(), c = neon[[2, 0, 1][i]]
      if (!i) M(lamp, slab(star(1.7), 0.06), c, [0, 0.1, 0], [-Math.PI / 2, 0, 0])
      else M(lamp, cyl(1.2, 1.2, 0.12, 18), c, [0, 0.1, 0]), M(lamp, torus(1.6, 0.12, 4, 18), c, [0, 0.1, 0], [Math.PI / 2, 0, 0])
      site.scatter(lamp, site.beside(many(70), FENCE + 2.6, 70, (x, z) => Math.hypot(x, z) < 300).map((q): Spot3 => [q[0], q[1] + 0.12, q[2], 0.7 + rnd() * 0.9, rnd() * 6]), { shadow: false })
    }
    const post = G()
    M(post, cyl(0.42, 0.55, 2.2, 9), rubber, [0, 1.1, 0])
    M(post, torus(0.62, 0.17, 5, 14), S('#d8303c'), [0, 1.1, 0], [Math.PI / 2, 0, 0])
    M(post, cone(0.4, 0.5, 9), chrome, [0, 2.45, 0])
    site.scatter(post, site.beside(many(150), FENCE + 2.5, 45).map((q): Spot3 => [...q, 0.9 + rnd() * 0.7]))
    const pin = G()
    M(pin, cyl(0.14, 0.14, 1.9, 6), chrome, [0, 0.9, 0])
    M(pin, sph(0.32, 8, 6), neon[1], [0, 1.95, 0])
    const beads: [number, number][] = []
    for (let f = 0.004; f < 1; f += 0.0115) if (!track.crossAt(f * track.len, 6)) beads.push([f, FENCE + 1.2], [f, -FENCE - 1.2])
    site.scatter(pin, site.row(beads), { shadow: false })
    // What the guests have put down on the glass.
    const mug = G()
    M(mug, cyl(9, 9, 24, 24), S('#e8a92c'), [0, 12, 0])
    M(mug, sph(9.4, 18, 10), C.white, [0, 25, 0], [0, 0, 0], [1, 0.42, 1])
    M(mug, torus(6, 1.5, 7, 18), S('#e6d9b0'), [12, 13, 0])
    for (let i = 0; i < 10; i++) M(mug, cyl(1.1, 1.1, 20, 7), S('#f3c456'), [Math.sin((i / 10) * TAU) * 8.8, 12, Math.cos((i / 10) * TAU) * 8.8])
    site.stand(mug, 276, 268)
    site.stand(coin(), -272, 262)
    site.crowd([0, 1, 2].map(folk), [[0.955, 1.03, 14], [0.285, 0.33, 6], [0.47, 0.5, 5], [0.7, 0.73, 4]])
  },
}
/** One Mark, saved for this. */
function coin() {
  const g = G()
  M(g, cyl(15, 15, 2.6, 36), S('#b9bfca'), [0, 1.3, 0])
  M(g, torus(13.8, 0.6, 6, 40), S('#dfe4ec'), [0, 2.7, 0], [Math.PI / 2, 0, 0])
  M(g, new THREE.CircleGeometry(12, 32), TEX(signTex('1', '', '#9aa2ae', 256, 256)), [0, 2.68, 0], [-Math.PI / 2, 0, 0])
  return g
}
