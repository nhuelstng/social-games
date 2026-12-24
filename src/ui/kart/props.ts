// Things to put next to the road. Every builder returns a plain model; a map's
// `decor` places it. Snow, shadows and culling are the engine's business.
import * as THREE from 'three'
import { box, canvasTex, cone, cyl, DISPLAY, G, GLOW, L, lathe, live, M, rbox, S, shape, slab, sph, TAU, TEX, torus, tube, type V } from './kit'
import { C, petals } from './models'

/** Diamonds of the Bavarian flag. */
export const rauten = (rep?: V) =>
  canvasTex(
    128,
    128,
    (x) => {
      x.fillStyle = '#fbfaf2'
      x.fillRect(0, 0, 128, 128)
      x.fillStyle = '#2b78c5'
      for (let i = 0; i < 5; i++)
        for (let j = 0; j < 3; j++) {
          const cx = i * 32, cy = j * 64
          x.beginPath()
          x.moveTo(cx, cy - 32)
          x.lineTo(cx + 16, cy)
          x.lineTo(cx, cy + 32)
          x.lineTo(cx - 16, cy)
          x.fill()
        }
    },
    rep ? [rep[0], rep[1]] : undefined,
  )

export function signTex(text: string, sub = '', bg = '#17417f', w = 1024, h = 192) {
  return canvasTex(w, h, (x) => {
    x.fillStyle = bg
    x.fillRect(0, 0, w, h)
    x.strokeStyle = '#f0b429'
    x.lineWidth = 10
    x.strokeRect(14, 14, w - 28, h - 28)
    x.fillStyle = '#fbfaf2'
    x.textAlign = 'center'
    x.textBaseline = 'middle'
    let size = sub ? h * 0.46 : h * 0.72
    x.font = `800 ${size}px ${DISPLAY}`
    size *= Math.min(1, (w - 90) / x.measureText(text).width)
    x.font = `800 ${size}px ${DISPLAY}`
    x.fillText(text, w / 2, sub ? h * 0.4 : h / 2 + 4)
    if (sub) {
      x.font = `600 ${h * 0.2}px ${DISPLAY}`
      x.fillText(sub, w / 2, h * 0.76)
    }
  })
}

export function house(w: number, h: number, d: number, wall: THREE.Material, { pane = S('#35506e') as THREE.Material, flowers = true } = {}) {
  const g = new THREE.Group()
  M(g, box(w, h * 0.5, d), wall, [0, h * 0.25, 0])
  M(g, box(w * 1.02, h * 0.55, d * 1.01), C.dark, [0, h * 0.76, 0])
  M(g, slab(shape([[-w * 0.51, 0], [w * 0.51, 0], [0, w * 0.26]]), d), C.dark, [0, h * 1.03, -d / 2])
  for (const s of [-1, 1]) M(g, box(w * 0.68, 0.3, d * 1.35), C.roof, [s * w * 0.29, h * 1.06 + w * 0.125, 0], [0, 0, -s * 0.48])
  for (const z of [1, -1]) {
    for (const x of [-0.3, 0, 0.3]) {
      if (x || h > 5.5) M(g, box(w * 0.13, h * 0.2, 0.1), C.white, [x * w, h * 0.27, z * (d / 2 + 0.03)])
      M(g, box(w * 0.1, h * 0.16, 0.12), pane, [x * w, h * 0.27, z * (d / 2 + 0.05)])
      for (const s of [-1, 1]) M(g, box(w * 0.05, h * 0.2, 0.12), C.leaf, [x * w + s * w * 0.09, h * 0.27, z * (d / 2 + 0.06)])
    }
    M(g, box(w * 1.05, h * 0.16, 0.12), C.wood, [0, h * 0.62, z * (d / 2 + 0.9)])
    M(g, box(w * 1.05, 0.12, 1), C.wood, [0, h * 0.54, z * (d / 2 + 0.45)])
    if (flowers) for (let i = 0; i < 12; i++) M(g, sph(0.26, 5, 4), petals[i % 3 ? 0 : 4], [(-0.5 + i / 11) * w, h * 0.72, z * (d / 2 + 0.95)]) // geraniums
  }
  return g
}
export function church() {
  const g = new THREE.Group(), w = S('#fdfbf0')
  M(g, box(7, 7, 13), w, [0, 3.5, -8])
  M(g, slab(shape([[-4, 0], [4, 0], [0, 4]]), 14), L('#a34a32'), [0, 7, -15])
  M(g, box(4.4, 14, 4.4), w, [0, 7, 0])
  M(g, box(4.7, 0.4, 4.7), C.gold, [0, 14, 0])
  M(g, lathe([[2.4, 0], [2.6, 0.5], [2.0, 1.2], [1.6, 1.7], [2.5, 2.8], [2.7, 3.7], [2.0, 5], [0.7, 6.2], [0.25, 7.4], [0.05, 9.4]]), S('#2f7d6a'), [0, 14, 0])
  M(g, box(0.12, 1.5, 0.12), C.gold, [0, 24.3, 0])
  M(g, box(0.8, 0.12, 0.12), C.gold, [0, 24.5, 0])
  for (let i = 0; i < 4; i++) {
    const f = G(g, [0, 11.5, 0], [0, (i * Math.PI) / 2, 0])
    M(f, cyl(1.1, 1.1, 0.1, 20), C.blue, [0, 0, 2.23], [Math.PI / 2, 0, 0])
    M(f, box(0.12, 0.9, 0.1), C.gold, [0, 0.35, 2.3])
    M(f, box(0.6, 0.12, 0.1), C.gold, [0.22, 0, 2.3])
  }
  return g
}
export function maypole() {
  const g = new THREE.Group(), H = 26
  const stripes = canvasTex(64, 64, (x) => {
    x.fillStyle = '#fbfaf2'
    x.fillRect(0, 0, 64, 64)
    x.fillStyle = '#2b78c5'
    x.beginPath()
    x.moveTo(0, 0)
    x.lineTo(32, 0)
    x.lineTo(64, 64)
    x.lineTo(32, 64)
    x.fill()
  }, [1, 9])
  M(g, cyl(0.28, 0.45, H, 12), TEX(stripes), [0, H / 2, 0])
  for (let i = 0; i < 4; i++) M(g, cone(1.9 - i * 0.4, 1.8, 9), C.spruce, [0, H + i * 1.1, 0])
  for (const [y, w] of [[11, 6.4], [15, 5.2], [19, 3.8]]) {
    M(g, box(w, 0.2, 0.2), C.dark, [0, y, 0])
    for (const s of [-1, 1]) {
      M(g, rbox(1.3, 1.5, 0.12, 0.05), y === 15 ? C.red : C.white, [s * w * 0.4, y + 0.95, 0])
      M(g, sph(0.36, 8, 6), petals[y % 5], [s * w * 0.4, y + 0.95, 0], [0, 0, 0], [1, 1, 0.4])
    }
  }
  const crown = G(g, [0, 21.6, 0], [0, 0, 0])
  M(crown, torus(2.1, 0.3, 6, 26), C.leaf, [0, 0, 0], [Math.PI / 2, 0, 0])
  for (let i = 0; i < 12; i++) M(crown, sph(0.24, 6, 5), petals[i % 5], [Math.cos(i * 0.524) * 2.1, 0.2, Math.sin(i * 0.524) * 2.1])
  return g
}
/** The king's castle, on its own rock. */
export function castle(pane: THREE.Material = S('#35506e'), moss: THREE.Material = L('#6d9a4a')) {
  const g = new THREE.Group(), w = S('#f6f3ea'), roof = S('#4b6078'), H = 26
  M(g, cyl(15, 30, H, 9), L('#8b98a0'), [0, H / 2 - 3, 0])
  M(g, cyl(16, 15, 2, 9), moss, [0, H - 2.6, 0])
  M(g, box(20, 11, 7), w, [0, H + 4, 0])
  M(g, slab(shape([[-3.9, 0], [3.9, 0], [0, 4.2]]), 20.6), roof, [-10.3, H + 9.5, 0], [0, Math.PI / 2, 0])
  M(g, box(8, 8, 12), w, [9, H + 2, 3])
  for (const [x, z, r, h] of [[-10, 3.4, 1.6, 17], [10, -3.4, 1.9, 24], [-10, -3.4, 1.3, 14], [4, 4, 1.1, 15], [12.6, 8.6, 1.3, 11]]) {
    M(g, cyl(r, r, h, 12), w, [x, H - 2 + h / 2, z])
    M(g, cyl(r * 1.3, r, 0.9, 12), w, [x, H - 2 + h, z])
    M(g, cone(r * 1.25, r * 4, 12), roof, [x, H - 1.4 + h + r * 2, z])
  }
  for (let i = 0; i < 7; i++) for (const y of [2, 5.4]) M(g, box(1, 1.8, 0.2), pane, [-8 + i * 2.5, H + y, 3.55])
  return g
}
const FOLK_SHIRT = ['#fbf7ea', '#cfe0f0', '#f3d9d0', '#f4ecc6']
/** Spectator: Lederhosn or Dirndl, hands in the air. */
export function folk(kind: number) {
  const g = new THREE.Group(), skin = C.skin, top = S(FOLK_SHIRT[kind % 4])
  if (kind % 2) {
    M(g, cone(0.55, 1.1, 10), [S('#a3202b'), S('#2f6b34'), S('#17417f')][kind % 3], [0, 0.6, 0])
    M(g, cone(0.3, 0.75, 6), C.white, [0, 0.55, 0.24], [0.2, 0, 0])
    M(g, sph(0.34, 7, 5), C.gold, [0, 1.95, -0.04], [0, 0, 0], [1, 1, 1])
  } else {
    for (const x of [-0.16, 0.16]) {
      M(g, cyl(0.1, 0.1, 0.5, 6), C.white, [x, 0.25, 0])
      M(g, cyl(0.17, 0.15, 0.45, 7), C.leather, [x, 0.65, 0])
      M(g, box(0.07, 0.6, 0.04), C.leather, [x, 1.2, 0.27])
    }
    M(g, cyl(0.38, 0.4, 0.06, 8), C.leaf, [0, 2.12, 0])
    M(g, cyl(0.16, 0.25, 0.26, 7), C.leaf, [0, 2.26, 0])
  }
  M(g, sph(0.34, 7, 5), top, [0, 1.2, 0], [0, 0, 0], [0.9, 1.1, 0.75])
  M(g, sph(0.29, 8, 6), skin, [0, 1.85, 0.04])
  for (const x of [-1, 1]) {
    M(g, cyl(0.08, 0.09, 0.6, 4), top, [x * 0.42, 1.6, 0], [0, 0, -x * 0.45])
    M(g, sph(0.1, 4, 3), skin, [x * 0.56, 1.92, 0])
    M(g, sph(0.04, 4, 3), C.black, [x * 0.1, 1.88, 0.31])
  }
  if (kind === 2) {
    M(g, cyl(0.15, 0.16, 0.34, 8), C.gold, [0.6, 2.15, 0.05])
    M(g, sph(0.17, 7, 5), C.white, [0.6, 2.36, 0.05])
  }
  return g
}
export function beerTable() {
  const g = new THREE.Group()
  M(g, box(4.4, 0.1, 1), C.pale, [0, 1.15, 0])
  for (const z of [-0.95, 0.95]) M(g, box(4.4, 0.1, 0.45), C.pale, [0, 0.68, z])
  for (const x of [-1.8, 1.8]) M(g, box(0.1, 1.1, 1.8), C.leaf, [x, 0.55, 0])
  M(g, box(4.4, 0.02, 0.4), C.blue, [0, 1.21, 0])
  for (let i = 0; i < 5; i++) {
    M(g, cyl(0.13, 0.14, 0.34, 8), C.gold, [-1.7 + i * 0.85, 1.38, i % 2 ? 0.25 : -0.25])
    M(g, sph(0.15, 7, 5), C.white, [-1.7 + i * 0.85, 1.6, i % 2 ? 0.25 : -0.25], [0, 0, 0], [1, 0.8, 1])
  }
  return g
}


/** A window with light behind it. */
export const LIT = GLOW('#ffc65c')

export function spruce() {
  const g = G()
  M(g, cyl(0.3, 0.45, 2, 5), C.dark, [0, 0.1, 0])
  M(g, cone(2.2, 3.6, 7), C.spruce, [0, 2.2, 0])
  M(g, cone(1.65, 2.8, 7), C.spruce2, [0, 4.3, 0])
  M(g, cone(1.1, 2.6, 7), C.spruce, [0, 6, 0])
  return g
}
export function hayBale() {
  const g = G()
  M(g, cyl(1.1, 1.1, 1.7, 14), S('#e6c25a'), [0, 1.05, 0], [0, 0, Math.PI / 2])
  M(g, cyl(0.75, 0.75, 1.74, 14), S('#cfa53e'), [0, 1.05, 0], [0, 0, Math.PI / 2])
  return g
}
/** Chestnut with lanterns, for the beer garden. */
export function chestnut() {
  const g = G()
  M(g, cyl(0.4, 0.55, 4.4, 7), C.dark, [0, 2, 0])
  for (const [x, y, z, r] of [[0, 6.4, 0, 3], [1.9, 5.4, 0.6, 2], [-1.8, 5.5, -0.5, 2.1], [0.2, 5.4, 1.9, 1.9]]) M(g, new THREE.IcosahedronGeometry(r, 1), L('#4d8a35'), [x, y, z])
  for (let i = 0; i < 7; i++) M(g, sph(0.17, 6, 5), GLOW('#ffe9a8'), [Math.cos(i * 0.9) * 2.6, 3.6, Math.sin(i * 0.9) * 2.6])
  return g
}
/** Pavilion with four musicians, who bob when `play` is called with the time. */
export function bandStand(member: () => THREE.Object3D = () => folk(0)) {
  const g = G()
  M(g, cyl(3.6, 3.8, 0.8, 8), C.wood, [0, 0.4, 0])
  M(g, cone(4.6, 2, 8), C.roof, [0, 5.8, 0])
  for (let i = 0; i < 8; i++) M(g, cyl(0.1, 0.1, 4.2, 6), C.white, [Math.cos((i / 8) * TAU + 0.39) * 3.4, 2.8, Math.sin((i / 8) * TAU + 0.39) * 3.4])
  const band = Array.from({ length: 4 }, (_, i) => {
    const m = live(G(g, [Math.cos(i * 1.57) * 1.7, 0.8, Math.sin(i * 1.57) * 1.7], [0, -i * 1.57 + 1.57, 0]))
    m.add(member())
    if (i === 1) M(m, cyl(0.6, 0.6, 0.5, 16), C.red, [0, 1.2, 0.6], [Math.PI / 2, 0, 0])
    else M(m, lathe([[0.05, -0.4], [0.1, 0.2], [0.45, 0.6]], 12), S('#e8b23a', true), [0.1, 1.7, 0.5], [0.9, 0, 0])
    return m
  })
  return { o: g, play: (t: number) => band.forEach((m, i) => (m.position.y = 0.8 + Math.abs(Math.sin(t * 5.2 + i)) * 0.18)) }
}
/** Flags on a line across the road, `width` metres wide. */
export function flagLine(width: number, a: THREE.Material = C.white, b: THREE.Material = C.blue) {
  const g = G(), sag = (u: number) => 8.6 - Math.sin(u * Math.PI) * 1.5
  for (let i = 0; i <= 17; i++) M(g, slab(shape([[-0.42, 0], [0.42, 0], [0, -1.05]]), 0.03), i % 2 ? b : a, [(i / 17 - 0.5) * width, sag(i / 17), 0])
  M(g, tube(Array.from({ length: 9 }, (_, i): V => [(i / 8 - 0.5) * width, sag(i / 8), 0]), 0.03, 24), C.dark)
  for (const s of [-1, 1]) M(g, cyl(0.14, 0.18, 8.8, 7), C.white, [(s * width) / 2, 4.3, 0])
  return g
}
/** Board on two posts, readable for whoever drives towards it. */
export function signBoard(text: string, sub: string, bg?: string, w = 6) {
  const g = G()
  for (const s of [-1, 1]) M(g, cyl(0.12, 0.14, 3.4, 6), C.wood, [s * w * 0.4, 1.6, 0])
  M(g, box(w, w * 0.36, 0.14), C.dark, [0, 3.6, 0.08])
  M(g, new THREE.PlaneGeometry(w * 0.96, w * 0.32), TEX(signTex(text, sub, bg, 640, 213)), [0, 3.6, -0.01], [0, Math.PI, 0])
  return g
}

// ---------- winter ----------
export function torch() {
  const g = G()
  M(g, cyl(0.09, 0.13, 2.6, 6), C.dark, [0, 1.2, 0])
  M(g, cyl(0.2, 0.12, 0.4, 7), C.iron, [0, 2.6, 0])
  M(g, cone(0.24, 0.8, 6), GLOW('#ff9a2e'), [0, 3.1, 0])
  M(g, cone(0.13, 0.5, 6), GLOW('#fff0b0'), [0, 3, 0.1])
  return g
}
export function snowman() {
  const g = G(), snow = S('#f6f9ff')
  for (const [y, r] of [[0.7, 0.85], [1.85, 0.6], [2.75, 0.42]]) M(g, sph(r, 10, 8), snow, [0, y, 0])
  M(g, cone(0.09, 0.55, 6), S('#e8792b'), [0, 2.75, 0.6], [Math.PI / 2, 0, 0])
  for (const x of [-1, 1]) {
    M(g, sph(0.06, 5, 4), C.black, [x * 0.15, 2.88, 0.37])
    M(g, cyl(0.04, 0.05, 1.1, 5), C.dark, [x * 0.85, 2.1, 0], [0, 0, -x * 1])
  }
  for (const y of [1.65, 1.95]) M(g, sph(0.06, 5, 4), C.black, [0, y, 0.59])
  M(g, cyl(0.45, 0.45, 0.06, 10), C.leaf, [0, 3.08, 0])
  M(g, cyl(0.24, 0.32, 0.36, 9), C.leaf, [0, 3.26, 0])
  return g
}
export function bonfire() {
  const g = G()
  for (let i = 0; i < 9; i++) M(g, cyl(0.16, 0.2, 3.4, 6), C.dark, [Math.cos(i * 0.7) * 0.75, 1.3, Math.sin(i * 0.7) * 0.75], [Math.sin(i * 0.7) * -0.5, 0, Math.cos(i * 0.7) * 0.5])
  for (const [r, h, y, c] of [[1.15, 3.6, 2.2, '#ff7a1f'], [0.8, 3, 2.1, '#ffb02e'], [0.4, 2, 1.8, '#fff0b0']] as const) M(g, cone(r, h, 7), GLOW(c), [0, y, 0])
  return g
}
/** Percht: shaggy fur, carved mask, horns and a belt of bells. */
export function percht(fur = '#3d3430') {
  const g = G(), coat = L(fur), mask = L('#7a3b22')
  M(g, cone(0.72, 1.9, 9), coat, [0, 0.95, 0])
  M(g, cone(0.62, 1.2, 9), L('#54473f'), [0, 1.45, 0])
  M(g, torus(0.52, 0.07, 5, 14), C.dark, [0, 0.95, 0], [Math.PI / 2, 0, 0])
  for (let i = 0; i < 5; i++) M(g, sph(0.13, 6, 5), C.gold, [Math.sin((i - 2) * 0.5) * 0.56, 0.86, Math.cos((i - 2) * 0.5) * 0.56])
  M(g, sph(0.4, 8, 6), coat, [0, 2.15, -0.08], [0, 0, 0], [1, 1.1, 0.9])
  M(g, sph(0.32, 7, 6), mask, [0, 2.12, 0.17], [0, 0, 0], [0.9, 1.15, 0.7])
  M(g, cone(0.09, 0.32, 5), mask, [0, 2.08, 0.46], [1.9, 0, 0])
  M(g, box(0.3, 0.07, 0.05), C.white, [0, 1.92, 0.4])
  for (const x of [-1, 1]) {
    M(g, sph(0.06, 6, 5), GLOW('#ffd23a'), [x * 0.13, 2.24, 0.38])
    M(g, tube([[x * 0.2, 2.45, 0], [x * 0.42, 2.85, -0.05], [x * 0.36, 3.2, 0.12]], 0.07, 8), C.cream)
    M(g, cyl(0.12, 0.16, 0.8, 6), coat, [x * 0.62, 1.55, 0.12], [-0.5, 0, x * 0.7])
  }
  return g
}
