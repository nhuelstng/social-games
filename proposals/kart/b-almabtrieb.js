import { THREE, run, M, G, box, cyl, sph, cone, torus, lathe, tube, slab, shape, rbox, canvasTex, instances, bake, terrain, rng, smooth, font, TAU } from './kit.js'
await font('800 74px "Grenze Gotisch"')
const memo = new Map(), once = (k, f) => memo.get(k) ?? memo.set(k, f()).get(k)
const L = (color, o = {}) => once('L' + color + JSON.stringify(o), () => new THREE.MeshLambertMaterial({ color, flatShading: true, ...o }))
const S = (color, o = {}) => once('S' + color + JSON.stringify(o), () => new THREE.MeshLambertMaterial({ color, ...o }))
const C = {
  wood: S('#b0713a'), dark: L('#6b3f1d'), pale: S('#d9a765'), iron: S('#3b4048'), white: S('#fbf7ea'), cream: S('#f3e3bd'), pink: S('#f0a59b'), brown: S('#7d4422'),
  black: S('#1b1a1e'), gold: S('#f0b429'), red: S('#b3232f'), blue: S('#1f5fae'), leaf: S('#2f7a3a'), spruce: L('#1f5c40'), spruce2: L('#2b7050'), tan: S('#c98b52'), grey: S('#8a7a6b'), coal: S('#2b2430'), ember: new THREE.MeshBasicMaterial({ color: '#ff8a2a' }), stone: L('#c9ccd0'), eye: S('#fff'),
}
const PETAL = ['#d8303c', '#fbf7ea', '#f0b429', '#3f78c9', '#e87aa4']
const petals = PETAL.map((c) => S(c))

// ---------- Bauernmalerei: painted flowers on the boards ----------
const folk = (bg, num) => canvasTex(256, 192, (x, w, h) => {
  x.fillStyle = bg; x.fillRect(0, 0, w, h); x.strokeStyle = '#f0b429'; x.lineWidth = 7; x.strokeRect(11, 11, w - 22, h - 22)
  const tulip = (cx, cy, s, a, c) => { x.save(); x.translate(cx, cy); x.rotate(a); x.scale(s, s); x.strokeStyle = '#6fae52'; x.lineWidth = 4; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(8, 18, 0, 36); x.stroke(); x.fillStyle = '#6fae52'; for (const q of [-1, 1]) { x.beginPath(); x.ellipse(q * 9, 22, 4, 11, q * 0.8, 0, TAU); x.fill() } x.fillStyle = c; for (const q of [-0.5, 0.5, 0]) { x.beginPath(); x.ellipse(q * 13, -8, 7, 15, q * 0.8, 0, TAU); x.fill() } x.fillStyle = '#fbf7ea'; x.beginPath(); x.arc(0, 0, 4, 0, TAU); x.fill(); x.restore() }
  tulip(48, 78, 1.35, -0.25, '#e4505a'); tulip(w - 48, 78, 1.35, 0.25, '#e4505a')
  x.fillStyle = '#fbf7ea'; x.beginPath(); x.arc(w / 2, h / 2, 46, 0, TAU); x.fill()
  x.fillStyle = bg; x.font = '800 74px "Grenze Gotisch", Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(num, w / 2, h / 2 + 3)
})
const board = (p, bg, num, pos, rot, w = 1.15, h = 0.72) => { const g = G(p, pos, rot); M(g, rbox(w + 0.08, h + 0.08, 0.1, 0.05), C.gold); M(g, new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: folk(bg, num) }), [0, 0, 0.056]); return g }

// ---------- carts ----------
function spoked(r = 0.4, w = 0.16) {
  const g = new THREE.Group(); M(g, torus(r - 0.045, 0.06, 8, 22), C.iron, [0, 0, 0], [0, Math.PI / 2, 0]); M(g, cyl(0.1, 0.1, w + 0.08, 10), C.gold, [0, 0, 0], [0, 0, Math.PI / 2])
  for (let i = 0; i < 4; i++) M(g, box(0.05, r * 1.8, 0.07), C.red, [0, 0, 0], [(i * Math.PI) / 4, 0, 0]); return g
}
function cheese(r = 0.42) { const g = new THREE.Group(); M(g, cyl(r, r, 0.26, 24), S('#e9a92f'), [0, 0, 0], [0, 0, Math.PI / 2]); for (const s of [-1, 1]) { M(g, cyl(r * 0.86, r * 0.86, 0.02, 24), S('#ffdf83'), [s * 0.13, 0, 0], [0, 0, Math.PI / 2]); for (let i = 0; i < 6; i++) M(g, sph(0.045 + (i % 3) * 0.018, 8, 6), S('#d99a25'), [s * 0.14, Math.cos(i * 1.9) * r * (0.35 + (i % 2) * 0.3), Math.sin(i * 1.9) * r * (0.35 + (i % 2) * 0.3)], [0, 0, 0], [0.25, 1, 1]) } return g }
function cart(body, wheel = spoked, r = 0.4, tw = 0.82, wb = 0.78) {
  const g = new THREE.Group(), b = G(g), wheels = [], front = []
  for (const z of [wb, -wb]) { M(g, cyl(0.055, 0.055, tw * 2, 8), C.iron, [0, r, z], [0, 0, Math.PI / 2]); for (const x of [-tw, tw]) { const h = G(g, [x, r, z]), w = wheel(r); h.userData.live = w.userData.live = true; h.add(w); wheels.push(w); if (z > 0) front.push(h) } }
  body(b); b.userData.live = true; g.userData = { wheels, front, body: b, wheelR: r }; return g
}
const bands = (b, r, zs, z = false) => zs.forEach(([q, s]) => M(b, torus(r * s, 0.035, 6, 28), C.iron, z ? [0, 0.82, q] : [0, q, 0], z ? [0, 0, 0] : [Math.PI / 2, 0, 0]))
const staves = (c1, c2, n) => canvasTex(512, 64, (x, w, h) => { for (let i = 0; i < n; i++) { x.fillStyle = i % 2 ? c1 : c2; x.fillRect((i * w) / n, 0, w / n + 1, h); x.fillStyle = 'rgba(50,25,5,.55)'; x.fillRect((i * w) / n, 0, 3, h) } })
const staveMat = new THREE.MeshLambertMaterial({ map: staves('#c98d4d', '#b87a3c', 18), side: THREE.DoubleSide })
const oak = new THREE.MeshLambertMaterial({ map: staves('#a5622c', '#8f5122', 16), side: THREE.DoubleSide })
const bark = new THREE.MeshLambertMaterial({ map: staves('#6a4426', '#59371d', 26) })
const RIDES = {
  tub(b) { M(b, cyl(0.82, 0.68, 0.72, 28, true), staveMat, [0, 0.8, 0], [0, 0, 0], [1, 1, 1.28]); M(b, cyl(0.68, 0.68, 0.06, 28), C.dark, [0, 0.5, 0], [0, 0, 0], [1, 1, 1.28]); for (const [y, s] of [[0.62, 0.74], [1.02, 0.81]]) M(b, torus(s, 0.035, 6, 30), C.gold, [0, y, 0], [Math.PI / 2, 0, 0], [1, 1.28, 1]); for (const x of [-1, 1]) M(b, box(0.1, 0.3, 0.34), C.wood, [x * 0.8, 1.22, 0]) },
  barrel(b) { const o = lathe([[0, -1.05], [0.52, -1.05], [0.66, -0.55], [0.72, 0], [0.66, 0.55], [0.52, 1.05], [0, 1.05]], 26); M(b, o, oak, [0, 0.82, 0], [Math.PI / 2, 0, 0]); for (const [z, r] of [[-0.8, 0.6], [-0.35, 0.7], [0.35, 0.7], [0.8, 0.6]]) M(b, torus(r, 0.04, 6, 28), C.iron, [0, 0.82, z]); M(b, cyl(0.07, 0.09, 0.32, 10), C.gold, [0, 0.72, 1.18], [Math.PI / 2, 0, 0]); M(b, cyl(0.46, 0.5, 0.18, 20), C.dark, [0, 1.42, -0.15]) },
  log(b) { M(b, cyl(0.52, 0.52, 2.5, 18), bark, [0, 0.78, 0], [Math.PI / 2, 0, 0]); for (const z of [-1.26, 1.26]) { M(b, cyl(0.47, 0.47, 0.03, 18), C.pale, [0, 0.78, z], [Math.PI / 2, 0, 0]); M(b, torus(0.3, 0.02, 5, 20), C.wood, [0, 0.78, z * 1.015]); M(b, torus(0.15, 0.02, 5, 16), C.wood, [0, 0.78, z * 1.015]) } M(b, cyl(0.1, 0.13, 0.5, 8), C.dark, [0.5, 1.15, 0.7], [0, 0, -0.8]); M(b, sph(0.17, 8, 6), C.leaf, [0.72, 1.36, 0.7], [0, 0, 0], [1, 0.5, 1]) },
  sled(b) { for (const x of [-0.5, 0.5]) { M(b, box(0.1, 0.12, 1.9), C.red, [x, 0.55, -0.1]); M(b, tube([[x, 0.55, 0.85], [x, 0.62, 1.2], [x, 1.0, 1.42], [x * 0.95, 1.45, 1.25], [x * 0.9, 1.6, 0.95]], 0.065, 30), C.red); for (const z of [-0.8, 0.1]) M(b, box(0.09, 0.4, 0.09), C.wood, [x, 0.76, z]) } for (let i = 0; i < 6; i++) M(b, box(1.2, 0.06, 0.24), i % 2 ? C.pale : C.wood, [0, 0.98, -0.95 + i * 0.32]) },
  basket(b) { const t = canvasTex(256, 128, (x, w, h) => { x.fillStyle = '#7a4f28'; x.fillRect(0, 0, w, h); for (let j = 0; j < 8; j++) for (let i = 0; i < 16; i++) { x.fillStyle = (i + j) % 2 ? '#d8a765' : '#b98343'; x.fillRect(i * 16 + 1, j * 16 + 2, 15, 12) } }); M(b, cyl(0.84, 0.6, 0.9, 20, true), new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide }), [0, 0.86, 0], [0, 0, 0], [1, 1, 1.2]); M(b, cyl(0.6, 0.6, 0.06, 20), C.dark, [0, 0.45, 0], [0, 0, 0], [1, 1, 1.2]); M(b, torus(0.84, 0.07, 8, 28), C.dark, [0, 1.31, 0], [Math.PI / 2, 0, 0], [1, 1.2, 1]); for (let i = 0; i < 9; i++) M(b, new THREE.DodecahedronGeometry(0.17), i % 3 ? C.coal : C.ember, [Math.sin(i * 2.4) * 0.45, 1.2, -0.5 + Math.cos(i * 2.4) * 0.28]) },
  board(b) { M(b, rbox(1.25, 0.16, 2.1, 0.07), C.pale, [0, 0.62, 0]); M(b, rbox(1.0, 0.5, 0.5, 0.08), C.blue, [0, 0.95, -0.72]); const w = new THREE.CylinderGeometry(0.55, 0.55, 0.36, 20, 1, false, 0.5, TAU - 1); M(b, w, S('#ffd86e', { side: THREE.DoubleSide }), [0, 0.88, 0.72]) },
}

// ---------- drivers ----------
function critter({ y = 0.95, z = -0.1, fur, belly = fur, r = 0.43, head = [1, 1, 1], snout, eyeY = 0.1, eyeX = 0.17, coat }) {
  const g = new THREE.Group(); g.position.set(0, y, z)
  M(g, sph(0.46), coat ?? fur, [0, 0.32, 0], [0, 0, 0], [0.95, 1.1, 0.82]); if (!coat) M(g, sph(0.35), belly, [0, 0.32, 0.12], [0, 0, 0], [0.9, 1.1, 0.8])
  for (const x of [-1, 1]) { M(g, cyl(0.1, 0.12, 0.62, 10), coat ?? fur, [x * 0.38, 0.4, 0.3], [1.15, 0, -x * 0.32]); M(g, sph(0.13, 10, 8), fur, [x * 0.27, 0.53, 0.6]) }
  M(g, torus(0.25, 0.04, 8, 20), C.dark, [0, 0.52, 0.66], [-0.5, 0, 0])
  const h = G(g, [0, 1.12, 0.06]); M(h, sph(r, 20, 16), fur, [0, 0, 0], [0, 0, 0], head)
  if (snout) M(h, sph(snout.r, 14, 10), snout.m, snout.p, [0, 0, 0], snout.s)
  const ez = r * head[2] * 0.86
  for (const x of [-1, 1]) { M(h, sph(0.1, 10, 8), C.eye, [x * eyeX, eyeY, ez], [0, 0, 0], [1, 1.25, 0.6]); M(h, sph(0.055, 8, 6), C.black, [x * eyeX * 0.93, eyeY, ez + 0.05]) }
  return { g, h }
}
const wreath = (p, y, r, n = 13, tilt = 0.12) => { const w = G(p, [0, y, 0], [tilt, 0, 0]); M(w, torus(r, 0.07, 6, 24), C.leaf, [0, 0, 0], [Math.PI / 2, 0, 0]); for (let i = 0; i < n; i++) { const a = (i / n) * TAU; M(w, sph(0.095 + (i % 3) * 0.02, 8, 6), petals[i % 5], [Math.cos(a) * r, 0.05, Math.sin(a) * r]); M(w, sph(0.04, 6, 5), i % 5 === 2 ? C.white : C.gold, [Math.cos(a) * (r + 0.08), 0.09, Math.sin(a) * (r + 0.08)]) } return w }
const horn = (h, x, pts, r, m = C.cream) => M(h, tube(pts.map(([a, b, c]) => [a * x, b, c]), r, 20), m)
const DRIVE = {
  zenzi() { const { g, h } = critter({ y: 0.62, fur: C.brown, belly: C.white, r: 0.42, head: [0.95, 1.05, 0.95], snout: { r: 0.26, m: C.pink, p: [0, -0.17, 0.34], s: [1.2, 0.85, 0.85] }, eyeX: 0.19 }); M(h, sph(0.2, 12, 10), C.white, [0, 0.14, 0.27], [0, 0, 0], [0.6, 1.4, 0.85]); for (const x of [-1, 1]) { M(h, sph(0.17, 10, 8), C.brown, [x * 0.48, 0.1, 0], [0, 0, x * 0.35], [1.4, 0.55, 0.7]); horn(h, x, [[0.24, 0.3, 0], [0.46, 0.42, 0], [0.52, 0.66, 0.04]], 0.07); M(h, sph(0.035, 6, 5), C.brown, [x * 0.1, -0.13, 0.57]) } wreath(h, 0.4, 0.33); M(g, lathe([[0, 0.2], [0.08, 0.2], [0.13, 0], [0.18, -0.14], [0, -0.14]], 14), C.gold, [0, 0.64, 0.42]); return g },
  wolpi() { const { g, h } = critter({ y: 1.0, fur: C.tan, belly: C.cream, r: 0.4, snout: { r: 0.17, m: C.cream, p: [0, -0.12, 0.33], s: [1.15, 0.8, 0.8] } }); M(h, sph(0.05, 8, 6), C.pink, [0, -0.05, 0.47]); for (const x of [-1, 1]) { M(h, box(0.055, 0.13, 0.03), C.white, [x * 0.035, -0.27, 0.42]); M(h, sph(0.16, 12, 10), C.tan, [x * 0.2, 0.62, -0.08], [0.1, 0, -x * 0.22], [0.75, 2.6, 0.5]); M(h, sph(0.1, 10, 8), C.pink, [x * 0.205, 0.62, -0.02], [0.1, 0, -x * 0.22], [0.7, 2.7, 0.35]); horn(h, x, [[0.12, 0.34, 0.12], [0.34, 0.62, 0.14], [0.42, 0.95, 0.1]], 0.045, C.dark); horn(h, x, [[0.32, 0.6, 0.14], [0.52, 0.7, 0.2], [0.56, 0.84, 0.22]], 0.04, C.dark); horn(h, x, [[0.4, 0.8, 0.12], [0.54, 0.92, 0.08], [0.58, 1.04, 0.05]], 0.035, C.dark); for (let i = 0; i < 4; i++) M(g, sph(0.2, 10, 8), i % 2 ? C.white : C.blue, [x * (0.5 + i * 0.13), 0.62 + i * 0.13, -0.32], [0, 0, -x * (0.7 + i * 0.08)], [0.42, 1.55 - i * 0.16, 0.28]) } return g },
  sau() { const { g, h } = critter({ y: 1.18, fur: C.pink, r: 0.46, head: [1.08, 0.95, 0.95], snout: { r: 0.2, m: S('#e58578'), p: [0, -0.08, 0.42], s: [1.15, 0.85, 0.7] }, eyeY: 0.13, coat: C.leaf }); for (const x of [-1, 1]) { M(h, sph(0.035, 6, 5), C.brown, [x * 0.07, -0.08, 0.56]); M(h, cone(0.17, 0.34, 8), C.pink, [x * 0.33, 0.4, 0.05], [0.45, 0, -x * 0.5], [1, 1, 0.5]); M(g, box(0.09, 0.75, 0.05), C.red, [x * 0.2, 0.42, 0.37], [0.1, 0, x * 0.1]) } M(h, cyl(0.42, 0.45, 0.06, 20), C.leaf, [0, 0.41, -0.05], [-0.1, 0, 0.1]); M(h, cyl(0.16, 0.28, 0.32, 16), C.leaf, [0.02, 0.57, -0.06], [-0.1, 0, 0.1]); M(h, torus(0.27, 0.035, 6, 20), C.gold, [0.01, 0.47, -0.06], [Math.PI / 2 - 0.1, 0.1, 0]); M(h, cone(0.1, 0.5, 8), C.white, [-0.26, 0.72, -0.1], [-0.2, 0, 0.35], [1, 1, 0.4]); return g },
  waldi() { const { g, h } = critter({ y: 0.98, z: 0.15, fur: S('#8a3f1c'), belly: S('#d08a48'), r: 0.36, head: [0.95, 0.95, 1.05], snout: { r: 0.19, m: S('#c77b3c'), p: [0, -0.09, 0.46], s: [0.85, 0.72, 1.7] }, eyeY: 0.1, eyeX: 0.15 }); M(h, sph(0.08, 10, 8), C.black, [0, -0.03, 0.78]); for (const x of [-1, 1]) M(h, sph(0.2, 12, 10), S('#6d2f13'), [x * 0.38, -0.14, -0.02], [0.1, 0, x * 0.2], [0.42, 1.6, 0.9]); M(g, sph(0.36, 14, 10), S('#8a3f1c'), [0, 0.12, -0.75], [0, 0, 0], [0.9, 0.8, 1.7]); M(g, tube([[0, 0.25, -1.3], [0, 0.5, -1.5], [0, 0.85, -1.48]], 0.06, 14), S('#8a3f1c')); M(g, torus(0.24, 0.09, 8, 18), C.red, [0, 0.74, 0.05], [Math.PI / 2 + 0.2, 0, 0]); M(g, cone(0.19, 0.3, 4), C.red, [0, 0.56, 0.36], [Math.PI, 0.78, 0], [1, 1, 0.4]); return g },
  kramperl() { const { g, h } = critter({ y: 0.85, z: 0.12, fur: S('#4a3b4c'), belly: S('#6a5468'), r: 0.4, snout: { r: 0.16, m: C.red, p: [0, -0.12, 0.33], s: [1.2, 0.8, 0.7] }, eyeY: 0.09 }); for (const x of [-1, 1]) { horn(h, x, [[0.2, 0.28, 0.06], [0.42, 0.55, 0], [0.4, 0.88, -0.16], [0.2, 1.0, -0.36]], 0.085, C.cream); M(h, cone(0.1, 0.36, 7), S('#4a3b4c'), [x * 0.45, 0.06, -0.02], [0, 0, -x * 1.25]); M(h, box(0.05, 0.1, 0.03), C.white, [x * 0.08, -0.24, 0.41]); M(h, box(0.2, 0.05, 0.05), C.coal, [x * 0.17, 0.27, 0.35], [0, 0, x * 0.4]) } M(h, sph(0.09, 8, 6), C.red, [0, -0.3, 0.38], [0.5, 0, 0], [0.8, 1.9, 0.4]); for (let i = 0; i < 9; i++) M(h, cone(0.09, 0.3, 5), S('#3a2d3d'), [Math.sin(i * 0.7 - 2.8) * 0.33, 0.12 - (i % 2) * 0.2, -0.24], [-1.6, 0, 0]); return g },
  mankei() { const { g, h } = critter({ y: 0.6, z: 0.05, fur: S('#a8845c'), belly: C.cream, r: 0.42, head: [1.08, 0.95, 0.95], snout: { r: 0.2, m: C.cream, p: [0, -0.14, 0.31], s: [1.25, 0.8, 0.75] }, eyeY: 0.08, coat: S('#3a6fb5') }); M(h, sph(0.07, 8, 6), C.black, [0, -0.05, 0.46]); for (const x of [-1, 1]) { M(h, box(0.07, 0.17, 0.03), C.white, [x * 0.04, -0.29, 0.4]); M(h, sph(0.11, 10, 8), S('#8a6a45'), [x * 0.35, 0.28, -0.05]); M(h, sph(0.12, 8, 6), C.pink, [x * 0.3, -0.13, 0.27], [0, 0, 0], [1, 0.8, 0.5]) } M(h, cyl(0.44, 0.44, 0.045, 20), C.gold, [0, 0.33, 0], [-0.08, 0, 0]); M(h, cyl(0.24, 0.27, 0.18, 18), C.gold, [0, 0.43, 0], [-0.08, 0, 0]); M(h, torus(0.265, 0.03, 6, 20), C.red, [0, 0.38, 0], [Math.PI / 2, 0, 0]); return g },
}
const mk = (ride, driver, bg, num, back, wheel, r) => () => { const g = cart((b) => { RIDES[ride](b); b.add(DRIVE[driver]()); board(b, bg, num, back, [0.08, Math.PI, 0]) }, wheel, r); return g }
const drivers = [
  { name: 'Zenzi', ride: 'in the bath tub', note: 'Lead cow. Carries the biggest wreath and is hard to push aside.', color: '#a3202b', make: mk('tub', 'zenzi', '#17417f', '1', [0, 0.98, -1.12]) },
  { name: 'Wolpi', ride: 'on the hay sled', note: 'A Wolpertinger. Light, with stubby wings that stretch every jump.', color: '#1f6fc4', make: mk('sled', 'wolpi', '#a3202b', '2', [0, 1.3, -1.08]) },
  { name: 'Die Alte', ride: 'in the beer barrel', note: 'The Sau from the Schafkopf sign. Slow to start, fastest downhill.', color: '#2f6b34', make: mk('barrel', 'sau', '#2f6b34', '3', [0, 0.95, -1.13]) },
  { name: 'Waldi', ride: 'on the log', note: 'Dachshund. Long wheelbase, so a wide drift and a long boost.', color: '#c4690f', make: mk('log', 'waldi', '#7a3a12', '4', [0, 0.82, -1.34], spoked, 0.36) },
  { name: 'Kramperl', ride: 'in the coal basket', note: 'A small Krampus, out two months early. Quickest off the line.', color: '#5a3f63', make: mk('basket', 'kramperl', '#3a2d3d', '5', [0, 0.95, -1.06]) },
  { name: 'Mankei', ride: 'on the cheese cart', note: 'Marmot. Tight turns, but any shove sends the cheese rolling.', color: '#b58100', make: mk('board', 'mankei', '#17417f', '6', [0, 1.0, -1.04], cheese, 0.42) },
]

// ---------- items ----------
const pretzel = () => { const g = new THREE.Group(), P = [[-0.45, -0.5, 0.1], [-0.15, -0.1, 0.12], [0.1, 0.15, 0.08], [0.45, 0.5, 0], [0.85, 0.35, 0], [0.8, -0.2, 0], [0.4, -0.62, 0], [0, -0.72, 0], [-0.4, -0.62, 0], [-0.8, -0.2, 0], [-0.85, 0.35, 0], [-0.45, 0.5, 0], [-0.1, 0.15, -0.08], [0.15, -0.1, 0], [0.45, -0.5, 0.1]]; M(g, tube(P, 0.15, 110), S('#a2571d')); for (const i of [0, 14]) M(g, sph(0.15, 10, 8), S('#a2571d'), P[i]); const r = rng(5); for (let i = 0; i < 26; i++) { const p = P[3 + Math.floor(r() * 9)]; M(g, box(0.05, 0.05, 0.05), C.white, [p[0] + (r() - 0.5) * 0.16, p[1] + (r() - 0.5) * 0.16, 0.13 + r() * 0.02], [r() * 3, r() * 3, 0]) } return g }
const knoedel = () => { const g = new THREE.Group(), geo = new THREE.IcosahedronGeometry(0.72, 4), p = geo.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = Math.sin(v.x * 9) * Math.sin(v.y * 8 + 1) * Math.sin(v.z * 9 + 2); v.multiplyScalar(1 + n * 0.05); p.setXYZ(i, v.x, v.y, v.z) } geo.computeVertexNormals(); M(g, geo, S('#ecd9a4')); const r = rng(9); for (let i = 0; i < 34; i++) { const a = r() * TAU, b = Math.acos(2 * r() - 1), q = 0.72; M(g, box(0.09, 0.05, 0.03), i % 3 ? C.leaf : S('#c78e4c'), [Math.sin(b) * Math.cos(a) * q, Math.cos(b) * q, Math.sin(b) * Math.sin(a) * q], [r() * 3, r() * 3, r() * 3]) } return g }
const bell = () => { const g = new THREE.Group(); M(g, lathe([[0, 0.5], [0.26, 0.48], [0.34, 0.3], [0.42, -0.1], [0.6, -0.5], [0.54, -0.5], [0.36, -0.1]], 26), S('#e0a01f', { side: THREE.DoubleSide })); M(g, sph(0.15), C.iron, [0, -0.55, 0]); M(g, torus(0.45, 0.02, 6, 28), C.red, [0, -0.08, 0], [Math.PI / 2, 0, 0]); M(g, box(0.72, 0.2, 0.1), C.red, [0, 0.62, 0]); M(g, torus(0.36, 0.06, 8, 20, Math.PI), C.dark, [0, 0.68, 0]); return g }
const schmalz = () => { const g = new THREE.Group(); M(g, lathe([[0, -0.5], [0.42, -0.5], [0.58, -0.1], [0.5, 0.25], [0.56, 0.34], [0.48, 0.34], [0.44, 0.2], [0, 0.2]], 26), S('#2b5fa8', { side: THREE.DoubleSide })); M(g, sph(0.45, 18, 12), C.cream, [0, 0.24, 0], [0, 0, 0], [1, 0.45, 1]); for (let i = 0; i < 9; i++) M(g, sph(0.05, 6, 5), C.white, [Math.cos(i * 0.7) * 0.58, -0.08, Math.sin(i * 0.7) * 0.58]); M(g, tube([[0.35, 0.3, 0.3], [0.52, 0.2, 0.42], [0.5, -0.15, 0.45]], 0.09, 14), C.cream); M(g, box(0.09, 0.75, 0.05), C.pale, [-0.15, 0.6, 0], [0, 0, 0.35]); return g }
const foehn = () => { const g = new THREE.Group(); for (const [x, y, r] of [[-0.45, 0, 0.36], [0, 0.18, 0.46], [0.45, 0.02, 0.34], [0, -0.12, 0.4]]) M(g, sph(r), C.white, [x, y, 0], [0, 0, 0], [1, 0.9, 0.8]); for (const x of [-1, 1]) { M(g, sph(0.055), C.black, [x * 0.16 - 0.05, 0.16, 0.39]); M(g, sph(0.1), C.pink, [x * 0.28 - 0.05, -0.02, 0.34], [0, 0, 0], [1, 0.8, 0.4]) } M(g, torus(0.07, 0.035, 8, 14), C.red, [-0.05, -0.05, 0.43]); for (let i = 0; i < 3; i++) M(g, tube([[-0.05 + i * 0.12, -0.35 - i * 0.14, 0.2], [0.5 + i * 0.08, -0.38 - i * 0.14, 0.2], [0.85, -0.25 - i * 0.14, 0.2], [0.72, -0.14 - i * 0.14, 0.2]], 0.03, 24), C.blue); return g }
const edelweiss = () => { const g = new THREE.Group(); const w = G(g, [0, 0.08, 0], [0.9, 0, 0]); for (let k = 0; k < 2; k++) for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + k * 0.39, r = k ? 0.34 : 0.48; M(w, sph(0.3, 10, 8), k ? C.white : S('#e6ecdf'), [Math.cos(a) * r, k * 0.1, Math.sin(a) * r], [0, -a, 0], [1.15, 0.22, 0.42]) } for (let i = 0; i < 7; i++) { const a = i * 1.05, r = i ? 0.15 : 0; M(w, sph(0.09), C.gold, [Math.cos(a) * r, 0.2, Math.sin(a) * r]) } M(g, tube([[0, 0, -0.05], [0.03, -0.45, 0], [-0.05, -0.85, 0]], 0.04, 12), C.leaf); return g }
const items = [
  { name: 'Knödel', note: 'Rolls straight on and bounces off the fences until it hits someone.', make: knoedel },
  { name: 'Brezn', note: 'Flies out in a loop and comes back, so it can hit twice. Catch it to keep it.', make: pretzel },
  { name: 'Kuhglocke', note: 'One loud clang. Everyone close to you spins, in front and behind.', make: bell },
  { name: 'Schmalztopf', note: 'Leaves a slick of lard on the road behind you.', make: schmalz },
  { name: 'Föhn', note: 'Warm tailwind from the south. A long boost, mostly dealt to the back of the field.', make: foehn },
  { name: 'Edelweiß', note: 'Six seconds in which nothing can knock you or your flowers off.', make: edelweiss },
]

// ---------- world ----------
const rauten = canvasTex(128, 128, (x) => { x.fillStyle = '#fbfaf2'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#2b78c5'; for (let i = -2; i < 6; i++) for (let j = -2; j < 4; j++) { const cx = i * 32 + (j % 2 ? 16 : 0), cy = j * 32 * 1.0; x.beginPath(); x.moveTo(cx, cy - 32); x.lineTo(cx + 16, cy); x.lineTo(cx, cy + 32); x.lineTo(cx - 16, cy); x.fill() } })
function house(w, h, d, wall, balcony = true) {
  const g = new THREE.Group(); M(g, box(w, h * 0.5, d), wall, [0, h * 0.25, 0]); M(g, box(w * 1.02, h * 0.55, d * 1.01), C.dark, [0, h * 0.76, 0])
  M(g, slab(shape([[-w * 0.51, 0], [w * 0.51, 0], [0, w * 0.26]]), d), C.dark, [0, h * 1.03, -d / 2])
  for (const s of [-1, 1]) M(g, box(w * 0.68, 0.3, d * 1.35), L('#8c4a2b'), [s * w * 0.29, h * 1.06 + w * 0.125, 0], [0, 0, -s * 0.48])
  for (const z of [1, -1]) { for (const x of [-0.3, 0, 0.3]) { if (x || h > 5.5) M(g, box(w * 0.13, h * 0.2, 0.1), C.white, [x * w, h * 0.27, z * (d / 2 + 0.03)]); M(g, box(w * 0.1, h * 0.16, 0.12), S('#35506e'), [x * w, h * 0.27, z * (d / 2 + 0.05)]); for (const s of [-1, 1]) M(g, box(w * 0.05, h * 0.2, 0.12), C.leaf, [x * w + s * w * 0.09, h * 0.27, z * (d / 2 + 0.06)]) } if (balcony) { M(g, box(w * 1.05, h * 0.16, 0.12), C.wood, [0, h * 0.62, z * (d / 2 + 0.9)]); M(g, box(w * 1.05, 0.12, 1), C.wood, [0, h * 0.54, z * (d / 2 + 0.45)]); for (let i = 0; i < 14; i++) M(g, sph(0.24, 6, 5), petals[i % 3 ? 0 : 4], [(-0.5 + i / 13) * w, h * 0.72, z * (d / 2 + 0.95)]) } }
  return g
}
function church() {
  const g = new THREE.Group(), w = S('#fdfbf0'); M(g, box(7, 7, 13), w, [0, 3.5, -8]); M(g, slab(shape([[-4, 0], [4, 0], [0, 4]]), 14), L('#a34a32'), [0, 7, -15]); M(g, box(4.4, 14, 4.4), w, [0, 7, 0]); M(g, box(4.7, 0.4, 4.7), S('#f0b429'), [0, 14, 0])
  M(g, lathe([[2.4, 0], [2.6, 0.5], [2.0, 1.2], [1.6, 1.7], [2.5, 2.8], [2.7, 3.7], [2.0, 5], [0.7, 6.2], [0.25, 7.4], [0.05, 9.4]], 24), S('#2f7d6a'), [0, 14, 0]); M(g, sph(0.3), C.gold, [0, 23.4, 0]); M(g, box(0.12, 1.5, 0.12), C.gold, [0, 24.3, 0]); M(g, box(0.8, 0.12, 0.12), C.gold, [0, 24.5, 0])
  for (const [x, z, r] of [[0, 2.23, 0], [2.23, 0, Math.PI / 2], [-2.23, 0, Math.PI / 2], [0, -2.23, 0]]) { M(g, cyl(1.1, 1.1, 0.1, 24), C.blue, [x, 11.5, z], [Math.PI / 2, 0, r]); M(g, box(r ? 0.2 : 0.12, 0.9, r ? 0.12 : 0.2), C.gold, [x * 1.02, 11.85, z * 1.02]); } return g
}
function maibaum() {
  const g = new THREE.Group(), H = 26, t = canvasTex(64, 64, (x) => { x.fillStyle = '#fbfaf2'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#2b78c5'; x.beginPath(); x.moveTo(0, 0); x.lineTo(32, 0); x.lineTo(64, 64); x.lineTo(32, 64); x.fill() }, [1, 9]); M(g, cyl(0.28, 0.45, H, 14), new THREE.MeshLambertMaterial({ map: t }), [0, H / 2, 0]); for (let i = 0; i < 4; i++) M(g, cone(1.9 - i * 0.4, 1.8, 9), C.spruce, [0, H + i * 1.1, 0])
  for (const [y, w] of [[11, 6.4], [15, 5.2], [19, 3.8]]) { M(g, box(w, 0.2, 0.2), C.dark, [0, y, 0]); for (const s of [-1, 1]) { M(g, rbox(1.3, 1.5, 0.12, 0.05), y === 15 ? C.red : C.white, [s * w * 0.4, y + 0.95, 0]); M(g, sph(0.36, 10, 8), petals[y % 5], [s * w * 0.4, y + 0.95, 0], [0, 0, 0], [1, 1, 0.4]) } }
  M(g, torus(2.1, 0.3, 8, 30), C.leaf, [0, 21.6, 0], [Math.PI / 2, 0, 0]); for (let i = 0; i < 12; i++) M(g, sph(0.22, 6, 5), petals[i % 5], [Math.cos(i * 0.524) * 2.1, 21.8, Math.sin(i * 0.524) * 2.1]); return g
}
function cow() { const g = new THREE.Group(), f = C.brown; M(g, sph(0.8, 14, 10), f, [0, 1.35, 0], [0, 0, 0], [0.85, 0.85, 1.5]); M(g, sph(0.5, 10, 8), C.white, [0.35, 1.45, 0.2], [0, 0, 0], [0.8, 0.9, 1.1]); for (const [x, z] of [[-0.4, 0.75], [0.4, 0.75], [-0.4, -0.75], [0.4, -0.75]]) M(g, cyl(0.13, 0.11, 1.1, 8), C.white, [x, 0.5, z]); const h = G(g, [0, 1.75, 1.35]); M(h, sph(0.42, 12, 10), f, [0, 0, 0], [0, 0, 0], [0.85, 0.95, 1.05]); M(h, sph(0.26, 10, 8), C.pink, [0, -0.15, 0.38]); for (const x of [-1, 1]) { M(h, cone(0.08, 0.4, 7), C.cream, [x * 0.3, 0.4, 0], [0, 0, -x * 0.6]); M(h, sph(0.045, 6, 5), C.black, [x * 0.2, 0.12, 0.38]) } wreath(h, 0.42, 0.3, 9); return g }

function build(scene, track) {
  const rnd = rng(77), H = track.half
  const hills = (x, z, nr) => { const r = Math.hypot(x, z - 0), rim = smooth(135, 205, r) * 34; return nr.y * 0.9 + rim + Math.sin(x * 0.045 + 1) * Math.cos(z * 0.05) * 5 + Math.sin(x * 0.11) * 1.4 - smooth(70, 5, Math.hypot(x - 30, z - 12)) * 3 }
  const g1 = new THREE.Color('#6fa544'), g2 = new THREE.Color('#588f3a'), g3 = new THREE.Color('#93b35a'), rk = new THREE.Color('#93a29a')
  const land = terrain(track, 460, 150, hills, (c, x, y, z, nr) => { c.copy(Math.sin(nr.d * 0.62) > 0 ? g1 : g2).lerp(g3, 0.35 + 0.35 * Math.sin(x * 0.06) * Math.sin(z * 0.07)); if (y > 34) c.lerp(rk, smooth(34, 48, y)) }, new THREE.MeshLambertMaterial({ vertexColors: true }))
  scene.add(land.mesh)
  // road: pale gravel, two worn ruts, grass strip, whitewashed kerb stones
  const road = canvasTex(512, 512, (x, w, h) => { x.fillStyle = '#dccfae'; x.fillRect(0, 0, w, h); const r = rng(3); for (const cx of [0.27, 0.73]) { const gr = x.createLinearGradient((cx - 0.13) * w, 0, (cx + 0.13) * w, 0); gr.addColorStop(0, 'rgba(178,154,112,0)'); gr.addColorStop(0.5, 'rgba(178,154,112,.75)'); gr.addColorStop(1, 'rgba(178,154,112,0)'); x.fillStyle = gr; x.fillRect((cx - 0.13) * w, 0, 0.26 * w, h) } for (let i = 0; i < 1700; i++) { x.fillStyle = ['#c4b48d', '#efe6cd', '#b3a27b'][i % 3]; x.fillRect(r() * w, r() * h, 1 + r() * 2.4, 1 + r() * 3.6) } }, [1, 1])
  const rm = (o) => { const m = new THREE.Mesh(...o); m.receiveShadow = true; scene.add(m); return m }
  rm([track.ribbon(-H, H, 0.03, 8), new THREE.MeshLambertMaterial({ map: road })])
  rm([track.ribbon((i) => -H - 1.0 - Math.sin(i * 0.9) * 0.3, -H + 0.1, (u) => (u ? 0.05 : -0.1)), L('#4f8f32')]); rm([track.ribbon(H - 0.1, (i) => H + 1.0 + Math.sin(i * 0.8) * 0.3, (u) => (u ? -0.1 : 0.05)), L('#4f8f32')])
  const kerbs = [[], []], posts = [], rails = [], jag = new THREE.Object3D()
  for (let i = 0; i < track.n; i++) { const k = track.k[i], p = track.p[i], r = track.r[i], yaw = Math.atan2(track.t[i].x, track.t[i].z); if (i % 2 === 0 && Math.abs(k) > 0.011) for (const s of [-1, 1]) kerbs[(i / 2) % 2].push([p.x + r.x * s * (H + 0.25), p.y + 0.12, p.z + r.z * s * (H + 0.25), 1, yaw]); if (i % 5 === 0) for (const s of [-1, 1]) posts.push([p.x + r.x * s * (H + 1.7), p.y - 0.1, p.z + r.z * s * (H + 1.7), 1, yaw]) }
  instances(scene, [[rbox(0.55, 0.42, 1.25, 0.12), C.white]], kerbs[0]); instances(scene, [[rbox(0.55, 0.42, 1.25, 0.12), C.blue]], kerbs[1])
  instances(scene, [[cyl(0.13, 0.15, 1.5, 6).translate(0, 0.6, 0), C.wood]], posts)
  for (const s of [-1, 1]) for (const y of [0.55, 1.05]) { const a = s * (H + 1.66), b = s * (H + 1.74); for (const [g, up] of [[track.ribbon(a, a, (u) => y + u * 0.2), 0]]) { const m = new THREE.Mesh(g, S('#c98f52', { side: THREE.DoubleSide })); m.castShadow = true; scene.add(m) } }
  // trees, flowers, hay
  const spruce = track.scatter(rnd, 330, H + 10, 78, (x, z, n) => Math.hypot(x, z) < 205 && Math.hypot((x - 32) / 1.1, (z - 8) / 0.75) > 31 && Math.sin(x * 0.05) + Math.cos(z * 0.06) > -0.35).map(([x, , z]) => [x, land.at(x, z), z, 1.1 + rnd() * 1.1, rnd() * 6])
  instances(scene, [[cyl(0.3, 0.4, 1.6, 6).translate(0, 0.6, 0), C.dark], [cone(2.1, 3.2, 7).translate(0, 2.6, 0), C.spruce], [cone(1.65, 2.8, 7).translate(0, 4.3, 0), C.spruce2], [cone(1.1, 2.6, 7).translate(0, 6, 0), C.spruce]], spruce)
  petals.forEach((m) => instances(scene, [[sph(0.17, 6, 5), m]], track.scatter(rnd, 420, H + 2.2, H + 16).map(([x, , z]) => [x, land.at(x, z) + 0.22, z, 0.7 + rnd() * 0.7]), false))
  instances(scene, [[cyl(1.1, 1.1, 1.7, 16).rotateZ(Math.PI / 2).translate(0, 1.05, 0), S('#e6c25a')], [cyl(0.75, 0.75, 1.74, 16).rotateZ(Math.PI / 2).translate(0, 1.05, 0), S('#cfa53e')]], track.scatter(rnd, 34, H + 5, H + 24).map(([x, , z]) => [x, land.at(x, z), z, 1, rnd() * 6]))
  // peaks
  const peakMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })
  for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU, r = 300 + (i % 3) * 55 + rnd() * 20, h = 62 + rnd() * 48 + (i % 5 === 0 ? 34 : 0), g = new THREE.ConeGeometry(72 + rnd() * 26, h, 9, 7), p = g.attributes.position, col = [], c = new THREE.Color(); for (let j = 0; j < p.count; j++) { const y = p.getY(j), ph = Math.round(Math.atan2(p.getZ(j), p.getX(j)) * 10), f = 1 + 0.24 * Math.sin(ph * 1.7 + i * 3 + y * 0.09); p.setX(j, p.getX(j) * f); p.setZ(j, p.getZ(j) * f); const q = (y + h / 2) / h; c.set(q > 0.55 + 0.09 * Math.sin(ph * 2 + i) ? '#ffffff' : q > 0.24 ? '#8fa2b8' : '#5f8f73'); col.push(c.r, c.g, c.b) } g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, peakMat); m.position.set(Math.sin(a) * r, h / 2 + 2, Math.cos(a) * r); m.rotation.y = rnd() * 6; scene.add(m) }
  // lake with a jetty
  M(scene, cyl(26, 26, 0.3, 40), new THREE.MeshLambertMaterial({ color: '#3f9ec9' }), [32, 2.6, 8], [0, 0, 0], [1.1, 1, 0.75])
  // start arch
  const put = (o, f, lat, y = 0, yaw = 0) => { bake(o); track.place(o, f * track.len, lat, y, yaw); scene.add(o); return o }
  const arch = G(null); for (const s of [-1, 1]) { M(arch, box(0.8, 7.4, 0.8), C.wood, [s * (H + 1.5), 3.7, 0]); M(arch, box(1.2, 0.6, 1.2), C.stone, [s * (H + 1.5), 0.3, 0]); M(arch, box(0.35, 2.6, 0.35), C.wood, [s * (H + 0.2), 6.1, 0], [0, 0, s * 0.8]); wreath(arch, 0, 0.8, 11).position.set(s * (H + 1.5), 7.7, 0) }
  const sign = canvasTex(1024, 192, (x, w, h) => { x.fillStyle = '#17417f'; x.fillRect(0, 0, w, h); x.strokeStyle = '#f0b429'; x.lineWidth = 10; x.strokeRect(14, 14, w - 28, h - 28); x.fillStyle = '#fbfaf2'; x.font = '800 138px "Grenze Gotisch", Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('Almabtrieb', w / 2, h / 2 + 4); for (const cx of [110, w - 110]) for (let i = 0; i < 6; i++) { x.fillStyle = '#e4505a'; x.beginPath(); x.ellipse(cx + Math.cos(i * 1.047) * 26, h / 2 + Math.sin(i * 1.047) * 26, 17, 17, 0, 0, TAU); x.fill() } })
  M(arch, box(H * 2 + 4, 2, 0.5), [C.gold, C.gold, C.gold, C.gold, new THREE.MeshLambertMaterial({ map: sign }), new THREE.MeshLambertMaterial({ map: sign })], [0, 7.3, 0])
  for (const s of [-1, 1]) M(arch, box(H + 3.6, 0.35, 2), L('#8c4a2b'), [s * (H / 2 + 1.2), 9.1, 0], [0, 0, -s * 0.2]); put(arch, 0.0, 0)
  rm([track.ribbon(-H, H, 0.05, 4, 0.0, 0.006), new THREE.MeshLambertMaterial({ map: rauten })])
  // bunting
  const flag = new THREE.MeshLambertMaterial({ map: rauten, side: THREE.DoubleSide })
  for (const f of [0.965, 0.985, 0.03, 0.055]) { const b = G(null); for (let i = 0; i <= 15; i++) { const u = i / 15, x = (u - 0.5) * (H * 2 + 5), y = 6.4 - Math.sin(u * Math.PI) * 1.5; M(b, slab(shape([[-0.42, 0], [0.42, 0], [0, -1.05]]), 0.03), i % 2 ? C.blue : C.white, [x, y, 0]) } M(b, tube(Array.from({ length: 9 }, (_, i) => [(i / 8 - 0.5) * (H * 2 + 5), 6.4 - Math.sin((i / 8) * Math.PI) * 1.5, 0]), 0.03, 30), C.dark); for (const s of [-1, 1]) M(b, cyl(0.14, 0.18, 6.6, 8), C.white, [s * (H + 2.5), 3.2, 0]); put(b, f, 0) }
  // village
  const walls = [C.white, C.cream, S('#f7d9a8'), S('#dfeaf0')]
  ;[[0.925, -17, 9, 6], [0.95, 17, 10, 6.4], [0.975, -18, 11, 7], [0.02, 18, 9, 6], [0.04, -16, 9, 6], [0.075, 17, 10, 6.5], [0.095, -17, 8, 5.4]].forEach(([f, lat, w, h], i) => put(house(w, h, 9, walls[i % 4]), f, lat, -0.2, lat > 0 ? Math.PI / 2 : -Math.PI / 2))
  put(church(), 0.112, 25, 0, 2.3)
  const mb = put(maibaum(), 0.2, 15, 0, 0.6)
  // drive-through barn
  const barn = G(null), bw = H * 2 + 5
  for (const s of [-1, 1]) { M(barn, box(1, 7, 26), C.wood, [s * bw / 2, 3.5, 0]); M(barn, box(bw * 0.68, 0.45, 30), L('#8c4a2b'), [s * bw * 0.29, 9.7, 0], [0, 0, -s * 0.5]) }
  for (const z of [-13, 13]) { M(barn, slab(shape([[-bw / 2, 0], [bw / 2, 0], [bw / 2, 0.6], [0, bw * 0.29], [-bw / 2, 0.6]]), 0.4), C.dark, [0, 6.6, z]); M(barn, cyl(1.2, 1.2, 0.6, 20), C.white, [0, 8.7, z + 0.15], [Math.PI / 2, 0, 0]); M(barn, slab(new THREE.Shape().absarc(0, 0, 0.65, 0, TAU), 0.7), C.red, [0, 8.7, z - 0.18]) }
  put(barn, 0.62, 0, -0.2)
  const cows = Array.from({ length: 9 }, (_, i) => { const c = cow(); const f = 0.42 + (i % 3) * 0.011, lat = i < 6 ? (i % 2 ? 1 : -1) * (11 + i * 1.3) : 0; put(c, f, lat, 0, i * 1.7); const y = land.at(c.position.x, c.position.z); c.position.y = Math.max(y, c.position.y - 3); return c })
  // item bells across the road
  const boxes = [], crate = new THREE.MeshLambertMaterial({ map: rauten })
  for (const f of [0.052, 0.3, 0.52, 0.8]) for (const lat of [-3.6, -1.2, 1.2, 3.6]) { const b = G(null), geo = rbox(1.2, 1.2, 1.2, 0.1); M(b, geo, C.wood); for (let q = 0; q < 4; q++) M(G(b, [0, 0, 0], [0, (q * Math.PI) / 2, 0]), new THREE.PlaneGeometry(0.96, 0.96), crate, [0, 0, 0.61]); b.userData.f = f; put(b, f, lat, 1.25); boxes.push(b) }
  const fl = []; for (const f of [0.016, 0.075, 0.16, 0.36, 0.48, 0.7, 0.9]) for (let i = 0; i < 6; i++) { const b = G(null); for (let j = 0; j < 6; j++) M(b, sph(0.17, 7, 5), petals[(i + 3) % 5], [Math.cos(j * 1.05) * 0.24, Math.sin(j * 1.05) * 0.24, 0]); M(b, sph(0.15, 7, 5), C.gold, [0, 0, 0.05]); b.userData.f = f + i * 0.0042; put(b, f + i * 0.0042, Math.sin(i * 0.5 + f * 40) * 3, 0.8); fl.push(b) }
  // a rolling Knödel ahead of the player
  const kn = knoedel(); kn.scale.setScalar(1.1); scene.add(kn)
  return {
    landmarks: [{ name: 'Dorfplatz', note: 'Start and finish', f: 0, h: 13 }, { name: 'Maibaum', note: 'Hairpin around the maypole', f: 0.2, h: 24 }, { name: 'Kuhweide', note: 'Cows wander across the road', f: 0.43, h: 8 }, { name: 'Heustadl', note: 'Straight through the barn, jump at the far end', f: 0.62, h: 16 }, { name: 'Seeufer', note: 'Fast sweep along the lake', f: 0.83, h: 9 }],
    onView: (v) => { scene.fog.near = v === 'track' ? 500 : 130; scene.fog.far = v === 'track' ? 1200 : 620 },
    tick(t, dt, me) {
      const gone = (b) => { const d = ((b.userData.f * track.len - me.s) % track.len + track.len) % track.len; b.visible = d > 0.4 && d < track.len - 30 }; boxes.forEach(gone); fl.forEach(gone); boxes.forEach((b, i) => { b.rotation.y = t * 1.4 + i }); fl.forEach((b, i) => (b.rotation.y = t * 2 + i * 0.4))
      const ph = (t * 0.32 + 0.45) % 1; track.place(kn, me.s + 3 + ph * 30, me.lane - 1.6 + Math.sin(ph * 9) * 2.2, 0.8); kn.rotateX(t * 9)
      sun(me)
    },
  }
}
let sunL
const sun = (me) => { sunL.position.copy(me.m.position).add(new THREE.Vector3(38, 62, 26)); sunL.target.position.copy(me.m.position); sunL.target.updateMatrixWorld() }
function light(scene, stage) {
  scene.background = canvasTex(4, 256, (x) => { const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#2f86cf'); g.addColorStop(0.45, '#8fc6ea'); g.addColorStop(0.7, '#dff0f5'); g.addColorStop(1, '#dff0f5'); x.fillStyle = g; x.fillRect(0, 0, 4, 256) })
  scene.fog = new THREE.Fog('#cfe6f3', 130, 620)
  scene.add(new THREE.HemisphereLight('#dcefff', '#7da04a', 1.9)); sunL = new THREE.DirectionalLight('#fff0cf', 3.1); sunL.castShadow = true; sunL.shadow.mapSize.set(2048, 2048); Object.assign(sunL.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 1, far: 190 }); sunL.shadow.bias = -0.0006; sunL.shadow.normalBias = 0.05; scene.add(sunL, sunL.target)
  stage.add(new THREE.HemisphereLight('#ffffff', '#a8b98a', 2.1)); const d = new THREE.DirectionalLight('#fff3da', 2.6); d.position.set(3, 5, 5); stage.add(d)
}
function gauge(el) {
  el.innerHTML = `<svg viewBox="0 0 132 92" width="132" height="92" role="img" aria-label="Flowers in your wreath"><g></g><text x="66" y="60" text-anchor="middle" style="font:var(--display);font-size:38px" fill="#fbfaf2" stroke="#12305c" stroke-width="6" paint-order="stroke"></text></svg>`
  const g = el.querySelector('g'), tx = el.querySelector('text'), N = 12; let s = ''
  for (let i = 0; i < N; i++) { const a = (i / N) * TAU - Math.PI / 2, x = 66 + Math.cos(a) * 50, y = 46 + Math.sin(a) * 34; s += `<g transform="translate(${x} ${y})">${[0, 1, 2, 3, 4].map((j) => `<circle cx="${Math.cos(j * 1.257) * 5.4}" cy="${Math.sin(j * 1.257) * 5.4}" r="5.2" fill="${PETAL[i % 5]}" stroke="#12305c" stroke-width=".8"/>`).join('')}<circle r="3.6" fill="${i % 5 === 2 ? '#fff' : '#f0b429'}"/></g>` } g.innerHTML = s
  return (t) => { const n = 7 + (Math.floor(t / 3) % 4); [...g.children].forEach((c, i) => (c.style.opacity = i < n ? 1 : 0.28)); tx.textContent = n }
}
run({
  title: 'Almabtrieb', slotBg: '#fbfaf2', half: 6.2, speed: 21, start: 0.985, orbit: 0.35, exposure: 0.92, toneMapping: THREE.NeutralToneMapping, light, build, drivers, items, held: 1, gauge, cam: { back: 6.4, up: 3.2, look: 1.7 },
  track: [[0, 0, 62], [-50, 0, 64], [-96, 2, 46], [-112, 6, 6], [-80, 11, -22], [-98, 16, -62], [-58, 20, -96], [-6, 17, -82], [12, 13, -46], [46, 10, -42], [72, 8, -82], [114, 4, -62], [110, 2, -10], [80, 1, 18], [86, 0, 50], [45, 0, 66]],
  puff: [new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color: '#efe4c6', flatShading: true })],
  driversLead: 'Six villagers bring the summer home. Whatever has wheels, or can be given some, counts as a vehicle.',
  itemsLead: 'Everything you throw comes from the kitchen or the cow shed. Boxes stand across the road in four places per lap.',
})
