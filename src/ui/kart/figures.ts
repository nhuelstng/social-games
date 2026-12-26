// Who drives. `h` is the head: it turns on its own and is all that portraits show.
import * as THREE from 'three'
import type { DriverId } from '../../game/kart/catalog'
import { box, canvasTex, cone, cyl, DISPLAY, G, GLOW, lathe, live, M, S, shape, slab, sph, TAU, TEX, torus, tube, type V } from './kit'
import { C, petals } from './palette'

type P = THREE.Object3D

interface Look {
  fur: THREE.Material
  belly?: THREE.Material
  r?: number
  head?: V
  snout?: { r: number; m: THREE.Material; p: V; s: V }
  eyeX?: number
  eyeY?: number
  coat?: THREE.Material
  hands?: THREE.Material
}
function figure(o: Look) {
  const { fur, belly = fur, r = 0.43, head = [1, 1, 1], snout, eyeX = 0.17, eyeY = 0.1, coat, hands = fur } = o
  const g = new THREE.Group()
  M(g, sph(0.46), coat ?? fur, [0, 0.32, 0], [0, 0, 0], [0.95, 1.1, 0.82])
  if (!coat) M(g, sph(0.35), belly, [0, 0.32, 0.12], [0, 0, 0], [0.9, 1.1, 0.8])
  for (const x of [-1, 1]) {
    M(g, cyl(0.1, 0.12, 0.62, 8), coat ?? fur, [x * 0.38, 0.4, 0.3], [1.15, 0, -x * 0.32])
    M(g, sph(0.13, 8, 6), hands, [x * 0.27, 0.53, 0.6])
  }
  M(g, torus(0.25, 0.04, 6, 16), C.dark, [0, 0.52, 0.66], [-0.5, 0, 0])
  const h = G(g, [0, 1.12, 0.06])
  live(h)
  M(h, sph(r, 18, 14), fur, [0, 0, 0], [0, 0, 0], head)
  if (snout) M(h, sph(snout.r, 12, 9), snout.m, snout.p, [0, 0, 0], snout.s)
  const ez = r * head[2] * 0.86
  for (const x of [-1, 1]) {
    M(h, sph(0.1, 10, 8), C.eye, [x * eyeX, eyeY, ez], [0, 0, 0], [1, 1.25, 0.6])
    M(h, sph(0.055, 8, 6), C.black, [x * eyeX * 0.93, eyeY, ez + 0.05])
  }
  return { g, h }
}
export function wreath(p: P, y: number, r: number, n = 13, tilt = 0.12) {
  const w = G(p, [0, y, 0], [tilt, 0, 0])
  M(w, torus(r, 0.07, 5, 20), C.leaf, [0, 0, 0], [Math.PI / 2, 0, 0])
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU
    M(w, sph(0.095 + (i % 3) * 0.02, 7, 5), petals[i % 5], [Math.cos(a) * r, 0.05, Math.sin(a) * r])
    M(w, sph(0.04, 5, 4), i % 5 === 2 ? C.white : C.gold, [Math.cos(a) * (r + 0.08), 0.09, Math.sin(a) * (r + 0.08)])
  }
  return w
}
const horn = (h: P, x: number, pts: V[], r: number, m: THREE.Material = C.cream) => M(h, tube(pts.map(([a, b, c]): V => [a * x, b, c]), r, 14), m)
export const LR = [-1, 1]

export const FIGURES: Record<DriverId, () => { g: THREE.Group; h: THREE.Group }> = {
  zenzi() {
    const f = figure({ fur: C.brown, belly: C.white, r: 0.42, head: [0.95, 1.05, 0.95], snout: { r: 0.26, m: C.pink, p: [0, -0.17, 0.34], s: [1.2, 0.85, 0.85] }, eyeX: 0.19 })
    const { g, h } = f
    M(h, sph(0.2, 12, 10), C.white, [0, 0.14, 0.27], [0, 0, 0], [0.6, 1.4, 0.85])
    for (const x of LR) {
      M(h, sph(0.17, 10, 8), C.brown, [x * 0.48, 0.1, 0], [0, 0, x * 0.35], [1.4, 0.55, 0.7])
      horn(h, x, [[0.24, 0.3, 0], [0.46, 0.42, 0], [0.52, 0.66, 0.04]], 0.07)
      M(h, sph(0.035, 6, 5), C.brown, [x * 0.1, -0.13, 0.57])
    }
    wreath(h, 0.4, 0.33)
    M(g, lathe([[0, 0.2], [0.08, 0.2], [0.13, 0], [0.18, -0.14], [0, -0.14]], 12), C.gold, [0, 0.64, 0.42])
    return f
  },
  wolpi() {
    const f = figure({ fur: C.tan, belly: C.cream, r: 0.4, snout: { r: 0.17, m: C.cream, p: [0, -0.12, 0.33], s: [1.15, 0.8, 0.8] } })
    const { g, h } = f
    M(h, sph(0.05, 8, 6), C.pink, [0, -0.05, 0.47])
    for (const x of LR) {
      M(h, box(0.055, 0.13, 0.03), C.white, [x * 0.035, -0.27, 0.42])
      M(h, sph(0.16, 10, 8), C.tan, [x * 0.2, 0.62, -0.08], [0.1, 0, -x * 0.22], [0.75, 2.6, 0.5])
      M(h, sph(0.1, 8, 6), C.pink, [x * 0.205, 0.62, -0.02], [0.1, 0, -x * 0.22], [0.7, 2.7, 0.35])
      horn(h, x, [[0.12, 0.34, 0.12], [0.34, 0.62, 0.14], [0.42, 0.95, 0.1]], 0.045, C.dark)
      horn(h, x, [[0.32, 0.6, 0.14], [0.52, 0.7, 0.2], [0.56, 0.84, 0.22]], 0.04, C.dark)
      for (let i = 0; i < 4; i++) M(g, sph(0.2, 8, 6), i % 2 ? C.white : C.blue, [x * (0.5 + i * 0.13), 0.62 + i * 0.13, -0.32], [0, 0, -x * (0.7 + i * 0.08)], [0.42, 1.55 - i * 0.16, 0.28])
    }
    return f
  },
  alte() {
    const f = figure({ fur: C.pink, r: 0.46, head: [1.08, 0.95, 0.95], snout: { r: 0.2, m: S('#e58578'), p: [0, -0.08, 0.42], s: [1.15, 0.85, 0.7] }, eyeY: 0.13, coat: C.leaf })
    const { g, h } = f
    for (const x of LR) {
      M(h, sph(0.035, 6, 5), C.brown, [x * 0.07, -0.08, 0.56])
      M(h, cone(0.17, 0.34, 7), C.pink, [x * 0.33, 0.4, 0.05], [0.45, 0, -x * 0.5], [1, 1, 0.5])
      M(g, box(0.09, 0.75, 0.05), C.red, [x * 0.2, 0.42, 0.37], [0.1, 0, x * 0.1])
    }
    hat(h, C.leaf, [0.01, 0.41, -0.05], true)
    return f
  },
  waldi() {
    const fur = S('#8a3f1c')
    const f = figure({ fur, belly: S('#d08a48'), r: 0.36, head: [0.95, 0.95, 1.05], snout: { r: 0.19, m: S('#c77b3c'), p: [0, -0.09, 0.46], s: [0.85, 0.72, 1.7] }, eyeX: 0.15 })
    const { g, h } = f
    M(h, sph(0.08, 8, 6), C.black, [0, -0.03, 0.78])
    for (const x of LR) M(h, sph(0.2, 10, 8), S('#6d2f13'), [x * 0.38, -0.14, -0.02], [0.1, 0, x * 0.2], [0.42, 1.6, 0.9])
    M(g, sph(0.34, 12, 9), fur, [0, 0.12, -0.55], [0, 0, 0], [0.9, 0.8, 1.4])
    M(g, tube([[0, 0.25, -0.95], [0, 0.5, -1.12], [0, 0.85, -1.1]], 0.06, 10), fur)
    M(g, torus(0.24, 0.09, 6, 16), C.red, [0, 0.74, 0.05], [Math.PI / 2 + 0.2, 0, 0])
    M(g, cone(0.19, 0.3, 4), C.red, [0, 0.56, 0.36], [Math.PI, 0.78, 0], [1, 1, 0.4])
    return f
  },
  kramperl() {
    const fur = S('#5a4660')
    const f = figure({ fur, belly: S('#7a6278'), r: 0.4, snout: { r: 0.16, m: C.red, p: [0, -0.12, 0.33], s: [1.2, 0.8, 0.7] }, eyeY: 0.09 })
    const { h } = f
    for (const x of LR) {
      horn(h, x, [[0.2, 0.28, 0.06], [0.42, 0.55, 0], [0.4, 0.88, -0.16], [0.2, 1.0, -0.36]], 0.085)
      M(h, cone(0.1, 0.36, 7), fur, [x * 0.45, 0.06, -0.02], [0, 0, -x * 1.25])
      M(h, box(0.05, 0.1, 0.03), C.white, [x * 0.08, -0.24, 0.41])
      M(h, box(0.2, 0.05, 0.05), C.coal, [x * 0.17, 0.27, 0.35], [0, 0, x * 0.4])
    }
    M(h, sph(0.09, 8, 6), C.red, [0, -0.3, 0.38], [0.5, 0, 0], [0.8, 1.9, 0.4])
    for (let i = 0; i < 9; i++) M(h, cone(0.09, 0.3, 5), S('#45354a'), [Math.sin(i * 0.7 - 2.8) * 0.33, 0.12 - (i % 2) * 0.2, -0.24], [-1.6, 0, 0])
    return f
  },
  mankei() {
    const fur = S('#a8845c')
    const f = figure({ fur, belly: C.cream, r: 0.42, head: [1.08, 0.95, 0.95], snout: { r: 0.2, m: C.cream, p: [0, -0.14, 0.31], s: [1.25, 0.8, 0.75] }, eyeY: 0.08, coat: S('#3a6fb5') })
    const { h } = f
    M(h, sph(0.07, 8, 6), C.black, [0, -0.05, 0.46])
    for (const x of LR) {
      M(h, box(0.07, 0.17, 0.03), C.white, [x * 0.04, -0.29, 0.4])
      M(h, sph(0.11, 8, 6), S('#8a6a45'), [x * 0.35, 0.28, -0.05])
      M(h, sph(0.12, 8, 6), C.pink, [x * 0.3, -0.13, 0.27], [0, 0, 0], [1, 0.8, 0.5])
    }
    M(h, cyl(0.44, 0.44, 0.045, 18), C.gold, [0, 0.33, 0], [-0.08, 0, 0])
    M(h, cyl(0.24, 0.27, 0.18, 16), C.gold, [0, 0.43, 0], [-0.08, 0, 0])
    M(h, torus(0.265, 0.03, 5, 18), C.red, [0, 0.38, 0], [Math.PI / 2, 0, 0])
    return f
  },
  sepp() {
    const f = figure({ fur: C.skin, r: 0.42, head: [1, 1.02, 0.95], eyeY: 0.08, coat: C.white, hands: C.skin })
    const { g, h } = f
    M(g, sph(0.47, 14, 8), C.leather, [0, 0.12, 0], [0, 0, 0], [0.98, 0.7, 0.86]) // Lederhosn
    for (const x of LR) {
      M(g, box(0.09, 0.62, 0.05), C.leather, [x * 0.2, 0.48, 0.36], [-0.12, 0, x * 0.06])
      M(g, cyl(0.17, 0.15, 0.4, 9), C.leather, [x * 0.2, 0.0, 0.38], [1.3, 0, 0])
      horn(h, x, [[0, -0.12, 0.42], [0.2, -0.1, 0.42], [0.36, -0.02, 0.32], [0.46, 0.12, 0.26]], 0.065, C.brown) // moustache
      M(h, sph(0.1, 8, 6), C.pink, [x * 0.27, -0.06, 0.3], [0, 0, 0], [1, 0.8, 0.5])
      M(h, sph(0.09, 8, 6), C.skin, [x * 0.42, 0, 0])
      M(h, box(0.17, 0.05, 0.05), C.brown, [x * 0.17, 0.24, 0.35], [0, 0, x * -0.15])
    }
    M(g, box(0.36, 0.09, 0.05), C.leather, [0, 0.52, 0.4], [-0.12, 0, 0])
    M(h, sph(0.095, 9, 7), S('#e39a78'), [0, -0.01, 0.44])
    hat(h, S('#4a5a2a'), [0, 0.34, -0.02], false)
    // Gamsbart: the bigger, the better
    const b = G(h, [-0.22, 0.62, -0.16], [-0.25, 0, 0.12])
    for (let i = 0; i < 16; i++) M(b, cone(0.035, 0.52, 4), i % 3 ? C.dark : C.cream, [Math.sin(i * 2.4) * 0.09, 0.2, Math.cos(i * 2.4) * 0.09], [Math.cos(i * 2.4) * 0.35, 0, -Math.sin(i * 2.4) * 0.35])
    return f
  },
  kini() {
    const f = figure({ fur: C.skin, r: 0.41, head: [0.96, 1.05, 0.95], eyeY: 0.08, coat: S('#1c4f9c'), hands: C.white })
    const { g, h } = f
    for (const x of LR) {
      M(h, sph(0.2, 9, 7), C.black, [x * 0.33, 0.12, -0.1], [0, 0, 0], [0.8, 1.35, 1.1]) // those curls
      M(h, sph(0.13, 8, 6), C.black, [x * 0.26, 0.36, 0.1])
      horn(h, x, [[0, -0.13, 0.41], [0.15, -0.14, 0.4], [0.26, -0.08, 0.34]], 0.035, C.black)
      M(g, sph(0.15, 9, 7), C.gold, [x * 0.43, 0.68, 0], [0, 0, 0], [1.25, 0.5, 1])
    }
    M(h, sph(0.36, 14, 9), C.black, [0, 0.18, -0.12])
    M(h, cone(0.06, 0.16, 6), C.black, [0, -0.33, 0.36], [Math.PI, 0, 0])
    M(h, sph(0.07, 8, 6), S('#e8ab84'), [0, -0.01, 0.42])
    // ermine cape and sash
    M(g, torus(0.36, 0.13, 7, 20), C.white, [0, 0.72, -0.03], [Math.PI / 2, 0, 0])
    for (let i = 0; i < 9; i++) M(g, sph(0.035, 5, 4), C.black, [Math.sin(i * 0.7) * 0.46, 0.76, Math.cos(i * 0.7) * 0.46 - 0.03])
    M(g, box(0.13, 0.8, 0.04), C.red, [0, 0.36, 0.4], [-0.1, 0, 0.55])
    const c = G(h, [0, 0.5, -0.02])
    M(c, cyl(0.3, 0.27, 0.16, 16, true), S('#f0b429', true))
    M(c, sph(0.27, 14, 8), C.red, [0, 0.03, 0], [0, 0, 0], [1, 0.8, 1])
    for (let i = 0; i < 8; i++) M(c, sph(0.05, 6, 5), i % 2 ? C.white : C.gold, [Math.sin((i / 8) * TAU) * 0.29, 0.12, Math.cos((i / 8) * TAU) * 0.29])
    M(c, sph(0.07, 7, 6), C.gold, [0, 0.29, 0])
    return f
  },
  maggus() {
    const f = figure({ fur: C.skin, r: 0.44, head: [1, 1.06, 0.95], eyeY: 0.07, eyeX: 0.16, coat: S('#2b3a4f'), hands: C.skin })
    const { g, h } = f, hair = S('#4b4540'), purple = S('#6a2a8a')
    M(h, sph(0.43, 14, 9), hair, [0, 0.13, -0.09], [0, 0, 0], [1.04, 0.95, 0.95])
    M(h, sph(0.36, 14, 9), S('#c99a7c'), [0, -0.17, 0.07], [0, 0, 0], [1.02, 0.82, 1]) // three days without a razor
    M(h, tube([[-0.17, -0.17, 0.39], [0, -0.24, 0.43], [0.17, -0.17, 0.39]], 0.03, 10), C.white)
    M(h, sph(0.08, 9, 7), S('#e9a883'), [0, -0.03, 0.43])
    for (const x of LR) {
      M(h, box(0.19, 0.055, 0.06), hair, [x * 0.16, 0.24, 0.36], [0, 0, x * 0.16])
      M(h, sph(0.09, 8, 6), C.skin, [x * 0.44, 0, 0])
      M(g, box(0.1, 0.5, 0.05), C.leaf, [x * 0.12, 0.55, 0.36], [-0.12, 0, x * 0.35]) // Janker lapels
      M(g, sph(0.2, 9, 7), C.gold, [x * 0.42, 0.68, -0.05], [0, 0, 0], [1.2, 0.5, 1])
    }
    // cape, halo and crown: nobody else would have given them to him
    M(g, slab(shape([[-0.42, 0.72], [0.42, 0.72], [0.66, -0.35], [-0.66, -0.35]]), 0.1), purple, [0, 0, -0.52], [0.14, 0, 0])
    M(g, torus(0.35, 0.1, 6, 18), C.white, [0, 0.74, -0.04], [Math.PI / 2, 0, 0])
    M(h, torus(0.62, 0.045, 6, 28), GLOW('#ffd95e'), [0, 0.2, -0.3])
    const c = G(h, [0, 0.52, -0.02], [-0.06, 0, 0])
    M(c, cyl(0.36, 0.3, 0.2, 8, true), S('#f0b429', true))
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) / 8) * TAU
      M(c, cone(0.11, 0.24, 4), C.gold, [Math.sin(a) * 0.33, 0.2, Math.cos(a) * 0.33])
      M(c, sph(0.045, 6, 5), i % 2 ? C.red : C.blue, [Math.sin(a) * 0.31, 0.02, Math.cos(a) * 0.31])
    }
    M(c, sph(0.27, 12, 7), purple, [0, 0.05, 0])
    M(c, torus(0.28, 0.04, 5, 14, Math.PI), C.gold, [0, 0.12, 0])
    M(c, box(0.05, 0.22, 0.05), C.gold, [0, 0.52, 0])
    M(c, box(0.15, 0.05, 0.05), C.gold, [0, 0.54, 0])
    // Bratwurst, held up for the camera
    M(g, tube([[0.44, 0.62, 0.72], [0.52, 0.8, 0.7], [0.66, 0.92, 0.66]], 0.07, 8), S('#8f4a1f'))
    return f
  },
  sechzger() {
    const f = figure({ fur: C.skin, r: 0.42, head: [1, 1, 0.95], eyeY: 0.04, coat: S('#6db6e6'), hands: C.skin })
    const { g, h } = f, sky = S('#6db6e6'), hair = S('#7a4a26')
    M(h, sph(0.36, 14, 9), hair, [0, -0.16, 0.06], [0, 0, 0], [1.05, 0.85, 1])
    M(h, tube([[-0.11, -0.2, 0.43], [0, -0.17, 0.45], [0.11, -0.2, 0.43]], 0.025, 8), S('#a33b32')) // has seen too much to smile
    M(h, sph(0.095, 9, 7), S('#e58a70'), [0, -0.05, 0.43])
    for (const x of LR) M(h, box(0.18, 0.05, 0.06), hair, [x * 0.17, 0.2, 0.37], [0, 0, x * -0.28])
    // bobble hat
    M(h, new THREE.SphereGeometry(0.46, 16, 6, 0, TAU, 0, Math.PI * 0.42), sky, [0, 0.13, -0.02])
    M(h, torus(0.43, 0.075, 6, 20), C.white, [0, 0.26, -0.02], [Math.PI / 2, 0, 0])
    M(h, torus(0.34, 0.05, 6, 18), C.white, [0, 0.45, -0.02], [Math.PI / 2, 0, 0])
    M(h, sph(0.14, 9, 7), C.white, [0, 0.68, -0.02])
    // scarf, both ends in the wind
    for (let i = 0; i < 10; i++) M(g, sph(0.13, 7, 5), i % 2 ? C.white : sky, [Math.sin((i / 10) * TAU) * 0.3, 0.74, Math.cos((i / 10) * TAU) * 0.27])
    for (const x of LR) for (let i = 0; i < 5; i++) M(g, box(0.19, 0.17, 0.06), i % 2 ? C.white : S('#3f8fc9'), [x * (0.22 + i * 0.03), 0.66 - i * 0.02, -0.38 - i * 0.155], [1.45, x * 0.12, 0])
    // and the flag
    M(g, cyl(0.022, 0.022, 1.9, 6), C.wood, [-0.55, 1.15, -0.35], [0, 0, 0.1])
    const flag = TEX(canvasTex(160, 104, (x, w, q) => {
      x.fillStyle = '#6db6e6'
      x.fillRect(0, 0, w, q)
      x.fillStyle = '#ffffff'
      x.fillRect(0, q / 3, w, q / 3)
      x.fillStyle = '#17417f'
      x.font = `800 64px ${DISPLAY}`
      x.textAlign = 'center'
      x.textBaseline = 'middle'
      x.fillText('60', w / 2, q / 2 + 4)
    }))
    for (const y of [0.25, 0.25 + Math.PI]) M(g, new THREE.PlaneGeometry(0.8, 0.52), flag, [-1.02, 1.78, -0.35], [0, y, 0.1 * (y > 1 ? -1 : 1)])
    return f
  },
  justus() {
    const f = figure({ fur: C.skin, r: 0.4, head: [0.95, 1.08, 0.95], eyeY: 0.05, eyeX: 0.16, coat: S('#f3b6c4'), hands: C.skin })
    const { g, h } = f, hair = S('#c9973f'), navy = S('#1b2a49')
    // gel, a lot of it
    M(h, sph(0.4, 14, 9), hair, [0, 0.13, -0.1], [0, 0, 0], [1, 0.98, 1])
    for (let i = 0; i < 6; i++) M(h, tube([[-0.25 + i * 0.1, 0.33, 0.24], [-0.24 + i * 0.096, 0.53, 0.08], [-0.2 + i * 0.08, 0.44, -0.3], [-0.16 + i * 0.064, 0.12, -0.52]], 0.065, 9), hair)
    M(h, tube([[-0.04, -0.2, 0.4], [0.06, -0.21, 0.41], [0.16, -0.14, 0.38]], 0.025, 8), S('#a84a40'))
    M(h, sph(0.065, 8, 6), S('#e8ab84'), [0, -0.05, 0.41])
    for (const x of LR) {
      M(h, box(0.16, 0.04, 0.05), hair, [x * 0.16, 0.2 + (x > 0 ? 0.04 : 0), 0.35], [0, 0, x > 0 ? 0.2 : 0])
      M(h, sph(0.085, 8, 6), C.skin, [x * 0.39, 0, 0])
      M(h, sph(0.045, 6, 5), C.white, [x * 0.43, -0.02, 0.05])
      M(h, box(0.03, 0.13, 0.03), C.white, [x * 0.43, -0.09, 0.07])
      M(h, sph(0.14, 10, 7), C.black, [x * 0.16, 0.42, 0.25], [-0.6, 0, 0], [1.05, 0.8, 0.35]) // shades, parked
      M(g, sph(0.3, 12, 8), navy, [x * 0.2, 0.32, 0.08], [0, 0, 0], [0.82, 1.55, 1.18]) // the vest
      M(g, slab(shape([[0, 0], [0.27, 0.02], [0.17, 0.27], [0, 0.17]]), 0.04), S('#f3b6c4'), [x * 0.05, 0.66, 0.3], [-0.2, x < 0 ? Math.PI : 0, 0]) // collar up
    }
    M(h, box(0.12, 0.03, 0.03), C.black, [0, 0.43, 0.29])
    M(g, sph(0.3, 12, 8), navy, [0, 0.32, -0.12], [0, 0, 0], [1.4, 1.5, 1])
    M(g, torus(0.11, 0.035, 5, 12), C.gold, [-0.29, 0.52, 0.5], [1.15, 0, 0.3])
    // oat flat white
    M(g, cyl(0.09, 0.07, 0.24, 10), C.white, [0.5, 0.6, 0.56])
    M(g, cyl(0.095, 0.095, 0.04, 10), C.dark, [0.5, 0.73, 0.56])
    return f
  },
  bedienung() {
    const f = figure({ fur: C.skin, r: 0.41, head: [0.98, 1.02, 0.95], eyeY: 0.06, coat: C.white, hands: C.skin })
    const { g, h } = f, hair = S('#d9a43a'), bodice = S('#b0305c')
    M(h, sph(0.42, 14, 9), hair, [0, 0.11, -0.09], [0, 0, 0], [1.02, 1, 0.95])
    for (let i = 0; i < 13; i++) M(h, sph(0.095, 7, 5), i % 2 ? hair : S('#c48e2a'), [Math.cos((i / 12) * Math.PI) * 0.41, 0.2 + Math.sin((i / 12) * Math.PI) * 0.27, 0.08]) // braid over the top
    for (const x of LR) {
      for (let i = 0; i < 5; i++) M(h, sph(0.095 - i * 0.008, 7, 5), i % 2 ? hair : S('#c48e2a'), [x * (0.42 + i * 0.015), -0.08 - i * 0.12, 0.02 + i * 0.03])
      M(h, sph(0.05, 6, 5), C.red, [x * 0.49, -0.68, 0.15], [0, 0, 0], [1.5, 0.8, 0.8])
      M(h, box(0.14, 0.03, 0.04), C.black, [x * 0.18, 0.23, 0.36], [0, 0, x * -0.3])
      M(h, sph(0.1, 8, 6), C.pink, [x * 0.26, -0.09, 0.29], [0, 0, 0], [1, 0.8, 0.5])
      M(g, sph(0.17, 9, 7), C.white, [x * 0.42, 0.64, 0.02])
      M(g, box(0.09, 0.5, 0.05), bodice, [x * 0.2, 0.56, 0.32], [-0.2, 0, x * 0.12])
    }
    M(h, tube([[-0.12, -0.17, 0.39], [0, -0.23, 0.42], [0.12, -0.17, 0.39]], 0.035, 8), C.red)
    M(h, sph(0.06, 8, 6), S('#e8ab84'), [0, -0.04, 0.41])
    M(h, sph(0.09, 7, 5), petals[0], [0.33, 0.36, 0.2])
    M(h, sph(0.045, 5, 4), C.gold, [0.35, 0.38, 0.28])
    M(g, sph(0.47, 14, 8), bodice, [0, 0.24, 0], [0, 0, 0], [0.98, 0.95, 0.87])
    M(g, sph(0.4, 12, 7), S('#3f78c9'), [0, 0.05, 0.13], [0, 0, 0], [0.95, 0.8, 0.95])
    for (let i = 0; i < 3; i++) M(g, box(0.2, 0.025, 0.03), C.gold, [0, 0.28 + i * 0.12, 0.41 - i * 0.02])
    // the order for table seven
    for (let i = 0; i < 5; i++) {
      const m = G(g, [0.52 + (i % 3) * 0.2 - (i > 2 ? -0.1 : 0), 0.62 + (i > 2 ? 0.32 : 0), 0.32 + (i % 2) * 0.12])
      M(m, cyl(0.095, 0.09, 0.24, 9), S('#f2b53a'))
      M(m, sph(0.11, 8, 5), C.white, [0, 0.14, 0], [0, 0, 0], [1, 0.6, 1])
    }
    return f
  },
  preiss() {
    const burnt = S('#ee8f78')
    const f = figure({ fur: burnt, r: 0.43, head: [1, 1.02, 0.95], eyeY: 0.06, coat: S('#f6d34a'), hands: burnt })
    const { g, h } = f, hair = S('#e6c98a')
    M(h, sph(0.12, 9, 7), C.white, [0, -0.04, 0.42]) // factor fifty, on the nose only
    M(h, tube([[-0.16, -0.19, 0.38], [0, -0.27, 0.41], [0.16, -0.19, 0.38]], 0.04, 10), C.white)
    for (const x of LR) {
      M(h, torus(0.13, 0.022, 5, 16), C.black, [x * 0.17, 0.08, 0.45])
      M(h, sph(0.15, 8, 6), hair, [x * 0.36, 0.1, -0.1])
      M(h, sph(0.09, 8, 6), burnt, [x * 0.43, -0.02, 0])
      // socks. In sandals.
      M(g, cyl(0.1, 0.09, 0.3, 8), C.white, [x * 0.22, 0.08, 0.5], [1.2, 0, 0])
      M(g, box(0.17, 0.05, 0.3), C.leather, [x * 0.22, 0.02, 0.68])
    }
    M(h, box(0.09, 0.025, 0.025), C.black, [0, 0.1, 0.47])
    // felt hat from the station kiosk
    const c = G(h, [0, 0.33, -0.02], [-0.14, 0, -0.1]), felt = S('#8d949c')
    M(c, cyl(0.46, 0.48, 0.05, 18), felt)
    M(c, cone(0.33, 0.5, 14), felt, [0, 0.26, 0])
    M(c, torus(0.3, 0.035, 5, 16), C.red, [0, 0.06, 0], [Math.PI / 2, 0, 0])
    M(c, cone(0.09, 0.55, 6), C.red, [0.27, 0.32, 0], [0, 0, -0.35], [1, 1, 0.4])
    M(c, cone(0.07, 0.42, 6), C.white, [0.3, 0.26, 0.05], [0, 0, -0.55], [1, 1, 0.4])
    // gingerbread heart on a ribbon
    const heart = new THREE.Shape()
    heart.moveTo(0, -0.26)
    heart.bezierCurveTo(-0.5, 0.06, -0.24, 0.34, 0, 0.14)
    heart.bezierCurveTo(0.24, 0.34, 0.5, 0.06, 0, -0.26)
    const b = G(g, [0, 0.4, 0.41], [-0.16, 0, 0])
    M(b, slab(heart, 0.07, 0.015), S('#7a4322'))
    M(b, new THREE.PlaneGeometry(0.42, 0.16), TEX(canvasTex(168, 64, (x, w, q) => {
      x.fillStyle = '#7a4322'
      x.fillRect(0, 0, w, q)
      x.fillStyle = '#fbf7ea'
      x.font = `800 58px ${DISPLAY}`
      x.textAlign = 'center'
      x.textBaseline = 'middle'
      x.fillText('Moin', w / 2, q / 2)
    })), [0, 0.05, 0.1])
    for (const x of LR) M(g, tube([[x * 0.13, 0.55, 0.42], [x * 0.25, 0.72, 0.3], [x * 0.2, 0.86, 0]], 0.022, 8), C.red)
    return f
  },
  frater() {
    const f = figure({ fur: C.skin, r: 0.45, head: [1.05, 0.98, 0.95], eyeY: 0.09, coat: S('#6b4426'), hands: C.skin })
    const { g, h } = f, habit = S('#6b4426'), hair = S('#8f5a2a')
    for (let i = 0; i < 15; i++) {
      const a = 1.15 + (i / 14) * (TAU - 2.3)
      M(h, sph(0.12, 7, 5), hair, [Math.sin(a) * 0.42, 0.2, Math.cos(a) * 0.38 - 0.02])
    }
    M(h, sph(0.38, 14, 9), hair, [0, -0.22, 0.09], [0, 0, 0], [1.06, 0.85, 0.98])
    M(h, sph(0.12, 8, 6), S('#a33b32'), [0, -0.16, 0.41], [0, 0, 0], [1.1, 0.55, 0.5])
    M(h, sph(0.11, 9, 7), S('#e27f68'), [0, 0, 0.43])
    for (const x of LR) {
      M(h, sph(0.12, 8, 6), S('#ee9683'), [x * 0.28, 0, 0.29], [0, 0, 0], [1, 0.8, 0.5])
      M(h, box(0.18, 0.05, 0.05), hair, [x * 0.18, 0.27, 0.34], [0, 0, x * -0.2])
      M(h, sph(0.09, 8, 6), C.skin, [x * 0.46, 0.04, 0])
      M(g, cyl(0.13, 0.19, 0.3, 9, true), S('#6b4426', true), [x * 0.34, 0.46, 0.4], [1.15, 0, -x * 0.32])
    }
    M(g, sph(0.5, 14, 9), habit, [0, 0.26, 0], [0, 0, 0], [1, 1.05, 0.92])
    M(g, torus(0.32, 0.13, 7, 18), S('#593719'), [0, 0.74, -0.06], [Math.PI / 2 - 0.2, 0, 0])
    M(g, cone(0.27, 0.6, 9), S('#593719'), [0, 0.5, -0.43], [Math.PI - 0.3, 0, 0])
    M(g, torus(0.5, 0.04, 5, 22), C.cream, [0, 0.17, 0], [Math.PI / 2, 0, 0], [1, 0.92, 1])
    M(g, cyl(0.03, 0.03, 0.4, 5), C.cream, [0.17, -0.02, 0.46], [0.1, 0, 0])
    M(g, box(0.05, 0.24, 0.04), C.gold, [0, 0.46, 0.47])
    M(g, box(0.15, 0.05, 0.04), C.gold, [0, 0.5, 0.47])
    return f
  },
  oachkatzl() {
    const fur = S('#b9501f'), dark = S('#94380f')
    const f = figure({ fur, belly: C.cream, r: 0.38, head: [1, 0.95, 1], snout: { r: 0.17, m: C.cream, p: [0, -0.13, 0.32], s: [1.15, 0.75, 0.85] }, eyeX: 0.18 })
    const { g, h } = f
    M(h, sph(0.055, 8, 6), C.black, [0, -0.06, 0.47])
    for (const x of LR) {
      M(h, cone(0.13, 0.36, 7), fur, [x * 0.23, 0.42, -0.03], [0, 0, -x * 0.22], [1, 1, 0.6])
      M(h, cone(0.07, 0.34, 5), dark, [x * 0.29, 0.66, -0.04], [0, 0, -x * 0.25])
      M(h, box(0.055, 0.13, 0.03), C.white, [x * 0.035, -0.27, 0.41])
      M(h, sph(0.12, 8, 6), C.cream, [x * 0.22, -0.13, 0.25])
    }
    // the Schwoaf
    const curve: V[] = [[0, 0.12, -0.42], [0, 0.35, -0.78], [0, 0.8, -0.95], [0, 1.25, -0.92], [0, 1.62, -0.72], [0, 1.72, -0.98]]
    curve.forEach((p, i) => M(g, sph([0.2, 0.29, 0.36, 0.37, 0.32, 0.2][i], 11, 8), i === 5 ? C.cream : i % 2 ? fur : dark, p, [0, 0, 0], [0.9, 1.05, 0.85]))
    // breakfast
    M(g, sph(0.15, 9, 7), S('#a86a2c'), [0, 0.36, 0.46], [0, 0, 0], [0.9, 1.1, 0.9])
    M(g, sph(0.155, 9, 5), C.dark, [0, 0.45, 0.46], [0, 0, 0], [1, 0.6, 1])
    return f
  },
  oma() {
    const f = figure({ fur: S('#f0c4a4'), r: 0.4, head: [1.02, 1, 0.95], eyeY: 0.05, coat: S('#6a5a9a'), hands: S('#f0c4a4') })
    const { g, h } = f, grey = S('#d9d6d2'), cloth = S('#b3232f', true)
    M(h, sph(0.4, 14, 8), grey, [0, 0.12, -0.02], [0, 0, 0], [1.02, 0.95, 0.94])
    // headscarf, knotted under the chin
    M(h, new THREE.SphereGeometry(0.47, 16, 9, Math.PI * 0.72 + Math.PI / 2, TAU - Math.PI * 0.94, 0, Math.PI * 0.74), cloth, [0, 0.05, -0.03])
    M(h, new THREE.SphereGeometry(0.47, 16, 4, 0, TAU, 0, Math.PI * 0.26), cloth, [0, 0.05, -0.03])
    for (let i = 0; i < 16; i++) {
      const a = 1.55 + (i % 8) * 0.455, y = i < 8 ? 0.24 : -0.05, r = i < 8 ? 0.4 : 0.455
      M(h, sph(0.04, 5, 4), C.white, [Math.sin(a) * r, y + 0.05, Math.cos(a) * r - 0.03])
    }
    for (const x of LR) {
      M(h, torus(0.135, 0.022, 5, 16), C.gold, [x * 0.17, 0.04, 0.44])
      M(h, cone(0.1, 0.24, 5), cloth, [x * 0.1, -0.38, 0.26], [0.2, 0, x * 2], [1, 1, 0.5])
      M(h, sph(0.1, 8, 6), C.pink, [x * 0.25, -0.12, 0.28], [0, 0, 0], [1, 0.8, 0.5])
      M(h, box(0.14, 0.035, 0.04), grey, [x * 0.17, 0.23, 0.36], [0, 0, x * 0.2])
    }
    M(h, box(0.08, 0.022, 0.022), C.gold, [0, 0.05, 0.46])
    M(h, tube([[-0.1, -0.2, 0.37], [0, -0.23, 0.39], [0.1, -0.2, 0.37]], 0.022, 8), S('#a33b32'))
    M(h, sph(0.075, 8, 6), S('#eaa98a'), [0, -0.05, 0.41])
    // Kittelschürze
    for (let i = 0; i < 14; i++) M(g, sph(0.05, 6, 4), petals[(i * 3) % 5], [Math.sin(i * 1.9) * 0.4, 0.08 + (i % 5) * 0.12, 0.05 + Math.abs(Math.cos(i * 1.9)) * 0.34])
    // handbag; what is in it is her business
    M(g, box(0.16, 0.26, 0.38), C.black, [-0.52, 0.2, -0.05])
    M(g, torus(0.13, 0.025, 5, 12, Math.PI), C.black, [-0.52, 0.33, -0.05], [0, Math.PI / 2, 0])
    M(g, sph(0.035, 6, 5), C.gold, [-0.61, 0.3, -0.05])
    return f
  },
}
function hat(h: P, felt: THREE.Material, p: V, feather: boolean) {
  const g = G(h, p, [-0.1, 0, 0.08])
  M(g, cyl(0.44, 0.47, 0.06, 18), felt)
  M(g, cyl(0.17, 0.3, 0.33, 14), felt, [0.01, 0.17, -0.01])
  M(g, torus(0.285, 0.035, 5, 18), C.gold, [0, 0.06, 0], [Math.PI / 2, 0, 0])
  if (feather) M(g, cone(0.1, 0.5, 7), C.white, [-0.27, 0.32, -0.05], [-0.2, 0, 0.35], [1, 1, 0.4])
}
