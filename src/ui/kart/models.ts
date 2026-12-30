// Drivers, vehicles and items, all from primitives. Models look along +z.
import * as THREE from 'three'
import { DRIVERS, type DriverId, type ItemId, type VehicleId } from '../../game/kart/catalog'
import { FIGURES, LR, wreath } from './figures'
import { bake, box, canvasTex, cone, cyl, DISPLAY, G, L, lathe, live, M, rbox, rng, S, shape, slab, sph, TAU, TEX, torus, tube, type V } from './kit'
import { C, petals } from './palette'
import { RIDES, spoked } from './rides'

export { C, PETALS, petals } from './palette'
export { wreath }
type P = THREE.Object3D

/** Bauernmalerei on the back board: two tulips and the start number. */
function folkArt(bg: string, num: string) {
  return canvasTex(256, 160, (x, w, h) => {
    x.fillStyle = bg
    x.fillRect(0, 0, w, h)
    x.strokeStyle = '#f0b429'
    x.lineWidth = 7
    x.strokeRect(11, 11, w - 22, h - 22)
    for (const side of [-1, 1]) {
      x.save()
      x.translate(w / 2 + side * 82, 62)
      x.rotate(side * 0.25)
      x.scale(1.2, 1.2)
      x.strokeStyle = x.fillStyle = '#6fae52'
      x.lineWidth = 4
      x.beginPath()
      x.moveTo(0, 0)
      x.quadraticCurveTo(8, 18, 0, 36)
      x.stroke()
      for (const q of [-1, 1]) {
        x.beginPath()
        x.ellipse(q * 9, 22, 4, 11, q * 0.8, 0, TAU)
        x.fill()
      }
      x.fillStyle = '#e4505a'
      for (const q of [-0.5, 0.5, 0]) {
        x.beginPath()
        x.ellipse(q * 13, -8, 7, 15, q * 0.8, 0, TAU)
        x.fill()
      }
      x.restore()
    }
    x.fillStyle = '#fbf7ea'
    x.beginPath()
    x.arc(w / 2, h / 2, 46, 0, TAU)
    x.fill()
    x.fillStyle = bg
    x.font = `800 74px ${DISPLAY}`
    x.textAlign = 'center'
    x.textBaseline = 'middle'
    x.fillText(num, w / 2, h / 2 + 3)
  })
}
const board = (p: P, bg: string, num: string, pos: V) => {
  const g = G(p, pos, [0.08, Math.PI, 0])
  M(g, rbox(1.23, 0.8, 0.1, 0.05), C.gold)
  M(g, new THREE.PlaneGeometry(1.15, 0.72), TEX(folkArt(bg, num)), [0, 0, 0.056])
}

// ---------- putting a kart together ----------
export interface KartModel {
  root: THREE.Group
  body: THREE.Object3D
  head: THREE.Object3D
  wheels: { o: THREE.Object3D; r: number }[]
  front: THREE.Object3D[]
}
export function buildKart(d: DriverId, v: VehicleId, num: number): KartModel {
  const ride = RIDES[v]
  const root = new THREE.Group(), body = live(G(root))
  const wheels: KartModel['wheels'] = [], front: THREE.Object3D[] = []
  const [rf, rr] = ride.r ?? [0.4, 0.4], [tw, wb] = ride.axle ?? [0.82, 0.78]
  for (const [z, r] of [[wb, rf], [-wb, rr]]) {
    M(root, cyl(0.055, 0.055, tw * 2, 7), C.iron, [0, r, z], [0, 0, Math.PI / 2])
    for (const x of [-tw, tw]) {
      const hub = live(G(root, [x, r, z])), w = live((ride.wheel ?? spoked)(r))
      hub.add(w)
      wheels.push({ o: w, r })
      if (z > 0) front.push(hub)
    }
  }
  ride.body(body)
  const { g, h } = FIGURES[d]()
  g.position.set(...ride.seat)
  body.add(g)
  board(body, DRIVERS.find((x) => x.id === d)!.color, String(num), ride.board)
  bake(root)
  return { root, body, head: h, wheels, front }
}

/** Just the head, for portraits. */
export function buildHead(d: DriverId): THREE.Group {
  const { h } = FIGURES[d](), g = new THREE.Group()
  h.removeFromParent()
  g.add(bake(h))
  h.position.set(0, 2.05, 0)
  return g
}

// ---------- items ----------
const pretzelCurve: V[] = [[-0.45, -0.5, 0.1], [-0.15, -0.1, 0.12], [0.1, 0.15, 0.08], [0.45, 0.5, 0], [0.85, 0.35, 0], [0.8, -0.2, 0], [0.4, -0.62, 0], [0, -0.72, 0], [-0.4, -0.62, 0], [-0.8, -0.2, 0], [-0.85, 0.35, 0], [-0.45, 0.5, 0], [-0.1, 0.15, -0.08], [0.15, -0.1, 0], [0.45, -0.5, 0.1]]
const ITEM_MODELS: Record<ItemId, (g: THREE.Group) => void> = {
  knoedel(g) {
    M(g, new THREE.IcosahedronGeometry(0.72, 2), L('#ecd9a4'))
    const r = rng(9)
    for (let i = 0; i < 30; i++) {
      const a = r() * TAU, b = Math.acos(2 * r() - 1), q = 0.7
      M(g, box(0.1, 0.06, 0.04), i % 3 ? C.leaf : S('#c78e4c'), [Math.sin(b) * Math.cos(a) * q, Math.cos(b) * q, Math.sin(b) * Math.sin(a) * q], [r() * 3, r() * 3, r() * 3])
    }
  },
  wurst(g) {
    const m = S('#f2ead6')
    for (const [y, z] of [[0.2, -0.12], [-0.25, 0.12]]) {
      M(g, tube([[-0.75, y - 0.12, z], [-0.35, y + 0.1, z], [0.2, y + 0.14, z], [0.75, y - 0.08, z]], 0.2, 22), m)
      for (const x of [-1, 1]) {
        M(g, sph(0.2, 10, 8), m, [x * 0.75, y - (x < 0 ? 0.12 : 0.08), z])
        M(g, cone(0.07, 0.16, 6), C.pale, [x * 0.98, y - 0.14, z], [0, 0, x * 1.4])
      }
    }
    const r = rng(4)
    for (let i = 0; i < 22; i++) M(g, box(0.05, 0.03, 0.02), C.leaf, [(r() - 0.5) * 1.3, (i % 2 ? 0.27 : -0.18) + (r() - 0.5) * 0.12, i % 2 ? 0.08 : 0.32], [0, 0, r() * 3])
  },
  brezn(g) {
    const dough = S('#a2571d')
    M(g, tube(pretzelCurve, 0.15, 90), dough)
    for (const i of [0, 14]) M(g, sph(0.15, 9, 7), dough, pretzelCurve[i])
    const r = rng(5)
    for (let i = 0; i < 26; i++) {
      const p = pretzelCurve[3 + Math.floor(r() * 9)]
      M(g, box(0.06, 0.06, 0.06), C.white, [p[0] + (r() - 0.5) * 0.16, p[1] + (r() - 0.5) * 0.16, 0.13], [r() * 3, r() * 3, 0])
    }
  },
  glocke(g) {
    M(g, lathe([[0, 0.5], [0.26, 0.48], [0.34, 0.3], [0.42, -0.1], [0.6, -0.5], [0.54, -0.5], [0.36, -0.1]], 22), S('#e0a01f', true))
    M(g, sph(0.15), C.iron, [0, -0.55, 0])
    M(g, torus(0.45, 0.02, 5, 24), C.red, [0, -0.08, 0], [Math.PI / 2, 0, 0])
    M(g, box(0.72, 0.2, 0.1), C.red, [0, 0.62, 0])
    M(g, torus(0.36, 0.06, 6, 16, Math.PI), C.dark, [0, 0.68, 0])
  },
  haut(g) {
    // Like a banana skin: the end of the sausage still stands, the skin hangs down around it, parsley sticking to it.
    const skin = S('#ebdcc0', true), inside = S('#fbf6e8', true), r = rng(6)
    for (let i = 0; i < 4; i++) {
      const a = i * 1.57 + 0.6, x = Math.cos(a), z = Math.sin(a), reach = i % 2 ? 1 : 0.86
      const at = (d: number, y: number): [number, number, number] => [x * d * reach, y, z * d * reach]
      M(g, tube([at(0.1, 0.3), at(0.34, 0.42), at(0.66, 0.16), at(0.8, -0.16), at(1.02, -0.22)], 0.21, 18), i % 2 ? skin : inside, [0, 0, 0], [0, 0, 0], [1, 0.8, 1])
      M(g, sph(0.21, 9, 7), i % 2 ? skin : inside, at(1.02, -0.18), [0, 0, 0], [1, 0.8, 1])
      for (let q = 0; q < 4; q++) M(g, box(0.09, 0.04, 0.05), C.leaf, at(0.3 + q * 0.15, [0.56, 0.5, 0.34, 0.12][q]), [0, a + q, 0])
    }
    M(g, tube([[0, 0.2, 0], [0.03, 0.45, 0], [0.08, 0.68, 0]], 0.25, 12), skin)
    M(g, sph(0.25, 12, 9), skin, [0.08, 0.68, 0])
    for (let i = 0; i < 9; i++) {
      const a = r() * TAU
      M(g, box(0.08, 0.05, 0.05), C.leaf, [0.05 + Math.cos(a) * 0.25, 0.45 + r() * 0.25, Math.sin(a) * 0.25], [0, a, r()])
    }
    M(g, cone(0.1, 0.24, 7), C.pale, [0.12, 0.98, 0], [0, 0, -0.2])
    M(g, torus(0.09, 0.04, 5, 10), C.blue, [0.11, 0.9, 0], [Math.PI / 2, 0, 0])
  },
  foehn(g) {
    for (const [x, y, r] of [[-0.45, 0, 0.36], [0, 0.18, 0.46], [0.45, 0.02, 0.34], [0, -0.12, 0.4]]) M(g, sph(r), C.white, [x, y, 0], [0, 0, 0], [1, 0.9, 0.8])
    for (const x of LR) {
      M(g, sph(0.055), C.black, [x * 0.16 - 0.05, 0.16, 0.39])
      M(g, sph(0.1), C.pink, [x * 0.28 - 0.05, -0.02, 0.34], [0, 0, 0], [1, 0.8, 0.4])
    }
    M(g, torus(0.07, 0.035, 6, 12), C.red, [-0.05, -0.05, 0.43])
    for (let i = 0; i < 3; i++) M(g, tube([[-0.05 + i * 0.12, -0.35 - i * 0.14, 0.2], [0.5 + i * 0.08, -0.38 - i * 0.14, 0.2], [0.85, -0.25 - i * 0.14, 0.2], [0.72, -0.14 - i * 0.14, 0.2]], 0.03, 20), C.blue)
  },
  edelweiss(g) {
    const w = G(g, [0, 0.08, 0], [0.9, 0, 0])
    for (let k = 0; k < 2; k++)
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU + k * 0.39, r = k ? 0.34 : 0.48
        M(w, sph(0.3, 9, 7), k ? C.white : S('#e6ecdf'), [Math.cos(a) * r, k * 0.1, Math.sin(a) * r], [0, -a, 0], [1.15, 0.22, 0.42])
      }
    for (let i = 0; i < 7; i++) M(w, sph(0.09, 8, 6), C.gold, [Math.cos(i * 1.05) * (i ? 0.15 : 0), 0.2, Math.sin(i * 1.05) * (i ? 0.15 : 0)])
    M(g, tube([[0, 0, -0.05], [0.03, -0.45, 0], [-0.05, -0.85, 0]], 0.04, 10), C.leaf)
  },
  mass(g) {
    M(g, cyl(0.46, 0.5, 1.05, 18), S('#eda52a'), [0, -0.12, 0])
    for (let j = 0; j < 3; j++) for (let i = 0; i < 9; i++) M(g, sph(0.1, 6, 5), S('#ffd27a'), [Math.cos((i / 9) * TAU) * 0.46, -0.42 + j * 0.28, Math.sin((i / 9) * TAU) * 0.46], [0, 0, 0], [1, 1.1, 1])
    M(g, torus(0.3, 0.085, 7, 16), S('#ffdf9c'), [0.62, -0.1, 0], [0, 0, 0], [0.9, 1.15, 1])
    for (let i = 0; i < 11; i++) M(g, sph(0.2 + (i % 3) * 0.05, 9, 7), C.white, [Math.cos(i * 2.4) * 0.3, 0.52 + (i % 4) * 0.07, Math.sin(i * 2.4) * 0.3])
    M(g, sph(0.13, 8, 6), C.white, [0.4, 0.25, 0.28], [0, 0, 0], [1, 1.8, 0.8])
  },
  blasmusi(g) {
    const brass = S('#e8b23a', true)
    M(g, lathe([[0.1, -0.5], [0.13, 0], [0.24, 0.32], [0.62, 0.62]], 22), brass, [0.18, 0.28, 0], [0, 0, -0.2])
    M(g, torus(0.36, 0.11, 8, 20), brass, [-0.02, -0.35, 0], [0, 0, 0], [0.9, 1.1, 1])
    M(g, tube([[-0.3, -0.15, 0.05], [-0.55, 0.2, 0.1], [-0.72, 0.28, 0.2]], 0.05, 12), brass)
    for (let i = 0; i < 3; i++) M(g, cyl(0.06, 0.06, 0.34, 8), S('#f7dfa0'), [-0.2 + i * 0.15, 0.0, 0.16])
  },
  schnupf(g) {
    M(g, lathe([[0, -0.6], [0.34, -0.6], [0.48, -0.25], [0.42, 0.12], [0.16, 0.3], [0.14, 0.5], [0, 0.5]], 18), S('#1f5fae'), [0, 0, 0], [0, 0, 0], [1, 1, 0.6])
    for (let i = 0; i < 5; i++) M(g, sph(0.09, 7, 5), C.white, [Math.cos(i * 1.257) * 0.13, -0.2 + Math.sin(i * 1.257) * 0.13, 0.27], [0, 0, 0], [1, 1, 0.4])
    M(g, sph(0.07, 6, 5), C.gold, [0, -0.2, 0.3])
    M(g, cyl(0.09, 0.11, 0.22, 8), C.wood, [0, 0.6, 0])
    for (let i = 0; i < 9; i++) M(g, sph(0.05 + (i % 3) * 0.02, 6, 5), C.brown, [0.35 + (i % 4) * 0.12, 0.45 + Math.sin(i * 2) * 0.16, 0.1])
  },
  filzl(g) {
    const print = canvasTex(128, 128, (x) => {
      x.fillStyle = '#f7f2e4'
      x.fillRect(0, 0, 128, 128)
      x.strokeStyle = '#1f5fae'
      x.lineWidth = 7
      x.beginPath()
      x.arc(64, 64, 50, 0, TAU)
      x.stroke()
      x.fillStyle = '#a3202b'
      x.font = `700 44px ${DISPLAY}`
      x.textAlign = 'center'
      x.fillText('Prost', 64, 78)
    })
    for (let i = 0; i < 3; i++) M(G(g, [(i - 1) * 0.22, (i - 1) * 0.3, (i - 1) * 0.12], [0.5, i * 0.5, 0]), cyl(0.62, 0.62, 0.1, 22), [C.white, TEX(print), TEX(print)])
  },
  hendl(g) {
    const coat = S('#c2571d'), tail = S('#1f5c40')
    M(g, sph(0.42, 12, 9), coat, [0, 0.05, 0], [-0.25, 0, 0], [0.85, 0.9, 1.2])
    M(g, sph(0.25, 10, 8), S('#d98a2b'), [0, 0.42, 0.38], [0, 0, 0], [0.85, 1.3, 0.85])
    M(g, sph(0.2, 10, 8), S('#d98a2b'), [0, 0.72, 0.46])
    M(g, cone(0.07, 0.22, 6), C.gold, [0, 0.7, 0.72], [Math.PI / 2, 0, 0])
    for (let i = 0; i < 3; i++) M(g, sph(0.09, 7, 5), C.red, [0, 0.95 - i * 0.03, 0.54 - i * 0.12])
    M(g, sph(0.08, 7, 5), C.red, [0, 0.55, 0.64], [0, 0, 0], [0.7, 1.4, 0.7])
    for (let i = 0; i < 5; i++) M(g, tube([[0, 0.15, -0.4], [(i - 2) * 0.06, 0.6, -0.65 - i * 0.03], [(i - 2) * 0.13, 0.75 - i * 0.08, -1]], 0.07, 8), i % 2 ? tail : C.black)
    for (const x of LR) {
      M(g, sph(0.05, 6, 5), C.black, [x * 0.15, 0.78, 0.6])
      M(g, sph(0.27, 8, 6), S('#8a3a12'), [x * 0.36, 0.08, -0.05], [0, 0, 0], [0.35, 0.75, 1.2])
      M(g, cyl(0.035, 0.035, 0.42, 5), C.gold, [x * 0.16, -0.45, 0])
      M(g, box(0.16, 0.04, 0.24), C.gold, [x * 0.16, -0.66, 0.07])
    }
  },
  dackel(g) {
    const fur = S('#7d4422'), tan = S('#c98b52')
    M(g, cyl(0.24, 0.26, 1.15, 12), fur, [0, 0, -0.1], [Math.PI / 2, 0, 0])
    for (const z of [-0.68, 0.48]) M(g, sph(0.26, 10, 8), fur, [0, 0, z])
    M(g, sph(0.24, 10, 8), fur, [0, 0.4, 0.66])
    M(g, sph(0.14, 9, 7), tan, [0, 0.33, 0.93], [0, 0, 0], [0.8, 0.75, 1.5])
    M(g, sph(0.06, 6, 5), C.black, [0, 0.37, 1.13])
    M(g, torus(0.2, 0.045, 6, 14), C.red, [0, 0.2, 0.55], [1.1, 0, 0])
    M(g, sph(0.07, 7, 5), C.gold, [0, 0.03, 0.75])
    M(g, tube([[0, 0.1, -0.85], [0, 0.35, -1.1], [0, 0.62, -1.12]], 0.05, 8), fur)
    // the hat of a proper gamekeeper's dog
    M(g, cyl(0.24, 0.24, 0.04, 12), C.leaf, [0, 0.62, 0.62])
    M(g, cone(0.17, 0.24, 10), C.leaf, [0, 0.75, 0.62])
    for (const x of LR) {
      M(g, sph(0.13, 8, 6), S('#5c3016'), [x * 0.24, 0.32, 0.6], [0, 0, 0], [0.35, 1.5, 0.9])
      M(g, sph(0.04, 6, 5), C.black, [x * 0.11, 0.46, 0.86])
      for (const z of [-0.6, 0.45]) M(g, cyl(0.07, 0.08, 0.26, 6), tan, [x * 0.15, -0.3, z])
    }
  },
  senf(g) {
    M(g, cyl(0.46, 0.42, 0.85, 18), S('#d8a92c'), [0, -0.15, 0])
    M(g, cyl(0.47, 0.47, 0.4, 18), C.white, [0, -0.15, 0])
    M(g, cyl(0.475, 0.475, 0.1, 18), C.blue, [0, -0.05, 0])
    M(g, sph(0.45, 14, 8), S('#c79a1e'), [0, 0.28, 0], [0, 0, 0], [1, 0.4, 1])
    M(g, tube([[0.4, 0.26, 0.2], [0.52, 0.05, 0.24], [0.5, -0.3, 0.24]], 0.08, 10), S('#c79a1e'))
    M(g, cyl(0.045, 0.045, 0.9, 6), C.pale, [0.12, 0.65, 0], [0, 0, -0.4])
    const r = rng(6)
    for (let i = 0; i < 14; i++) M(g, sph(0.035, 5, 4), C.brown, [(r() - 0.5) * 0.6, 0.42, (r() - 0.5) * 0.6])
  },
  hakl(g) {
    // two crooked fingers and the leather strap between them
    for (const x of LR) {
      M(g, tube([[x * 1, -0.25, 0], [x * 0.55, -0.1, 0], [x * 0.2, 0.18, 0.1], [-x * 0.05, 0.1, 0.18], [-x * 0.02, -0.12, 0.12]], 0.13, 16), C.skin)
      M(g, sph(0.34, 10, 8), C.skin, [x * 0.98, -0.28, 0], [0, 0, 0], [1, 0.95, 0.8])
      M(g, cyl(0.3, 0.33, 0.3, 12), x < 0 ? C.blue : C.red, [x * 1.28, -0.38, 0], [0, 0, x * 1.25])
      M(g, torus(0.31, 0.05, 5, 16), C.white, [x * 1.16, -0.35, 0], [0, Math.PI / 2, x * 0.3])
    }
    M(g, torus(0.24, 0.07, 6, 18), C.leather, [0, 0.04, 0.12], [Math.PI / 2 - 0.3, 0, 0], [1.4, 0.8, 1])
    for (let i = 0; i < 5; i++) M(g, box(0.05, 0.28, 0.05), C.gold, [Math.sin((i - 2) * 0.5) * 0.65, 0.42 + Math.cos((i - 2) * 0.5) * 0.25, 0], [0, 0, -(i - 2) * 0.5])
  },
  goassl(g) {
    M(g, cyl(0.06, 0.09, 1.1, 8), C.dark, [-0.55, -0.35, 0], [0, 0, 0.5])
    for (let i = 0; i < 4; i++) M(g, torus(0.09, 0.03, 5, 10), C.red, [-0.72 + i * 0.09, -0.65 + i * 0.16, 0], [Math.PI / 2, 0, 0.5])
    M(g, tube([[-0.82, 0.12, 0], [-0.7, 0.75, 0], [0.1, 0.85, 0.1], [0.75, 0.45, 0.1], [0.45, -0.15, 0], [0, 0.15, -0.05], [0.4, 0.5, 0], [0.95, 0.05, 0]], 0.045, 60), S('#c98b52'))
    for (let i = 0; i < 6; i++) M(g, box(0.05, 0.3, 0.05), C.gold, [0.98 + Math.sin(i * 1.05) * 0.26, -0.05 + Math.cos(i * 1.05) * 0.26, 0], [0, 0, -i * 1.05])
  },
  radi(g) {
    const r = G(g, [0, 0, 0], [0, 0, 0.75])
    radish(r, 1)
  },
}
/** A white radish pointing up, 2 m long, with its leaves and a fuse at the thick end. */
function radish(g: THREE.Object3D, size: number, leaf = 1) {
  const r = G(g)
  r.scale.setScalar(size)
  M(r, lathe([[0, 1.05], [0.05, 0.85], [0.16, 0.5], [0.3, 0.1], [0.38, -0.35], [0.33, -0.62], [0.12, -0.74], [0, -0.75]], 18), S('#fbf8ee', true))
  for (let i = 0; i < 5; i++) M(r, torus(0.2 + (i % 3) * 0.06, 0.012, 4, 14, 1.6), S('#d9d0b8'), [0, 0.42 - (i % 3) * 0.22 - (i > 2 ? 0.3 : 0), 0], [Math.PI / 2, 0, i * 2])
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9
    M(r, sph(0.17, 7, 5), i % 2 ? C.leaf : S('#4f9a3c'), [Math.cos(a) * 0.3, -0.98 - (i % 3) * 0.1, Math.sin(a) * 0.3], [Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5], [0.6 * leaf, 1.7 * leaf, 0.35 * leaf])
  }
  for (const s of LR) M(r, box(0.5, 0.42, 0.05), s > 0 ? C.blue : C.white, [s * 0.42, -0.45, 0], [0, 0, s * 0.35])
  M(r, torus(0.375, 0.035, 5, 18), C.blue, [0, -0.2, 0], [Math.PI / 2, 0, 0])
}
/** The same lying under a kart, nose ahead, its leaves mostly burnt away. */
export function buildRide(): THREE.Group {
  const g = new THREE.Group()
  radish(G(g, [0, 0, 0.35], [Math.PI / 2, 0, 0]), 2.5, 0.45)
  return bake(g)
}
export function buildItem(id: ItemId): THREE.Group {
  const g = new THREE.Group()
  ITEM_MODELS[id](g)
  return bake(g)
}
/** One loose flower. */
export function buildFlower(): THREE.Group {
  const g = new THREE.Group()
  for (let j = 0; j < 6; j++) M(g, sph(0.19, 7, 5), petals[4], [Math.cos(j * 1.05) * 0.26, Math.sin(j * 1.05) * 0.26, 0], [0, 0, 0], [1, 1, 0.5])
  M(g, sph(0.17, 7, 5), C.gold, [0, 0, 0.05])
  return bake(g)
}

export function buildCow(): THREE.Group {
  const g = new THREE.Group()
  M(g, sph(0.8, 14, 10), C.brown, [0, 1.35, 0], [0, 0, 0], [0.85, 0.85, 1.5])
  M(g, sph(0.5, 10, 8), C.white, [0.35, 1.45, 0.2], [0, 0, 0], [0.8, 0.9, 1.1])
  for (const [x, z] of [[-0.4, 0.75], [0.4, 0.75], [-0.4, -0.75], [0.4, -0.75]]) M(g, cyl(0.13, 0.11, 1.1, 7), C.white, [x, 0.5, z])
  const h = G(g, [0, 1.75, 1.35])
  M(h, sph(0.42, 12, 9), C.brown, [0, 0, 0], [0, 0, 0], [0.85, 0.95, 1.05])
  M(h, sph(0.26, 9, 7), C.pink, [0, -0.15, 0.38])
  for (const x of LR) {
    M(h, cone(0.08, 0.4, 6), C.cream, [x * 0.3, 0.4, 0], [0, 0, -x * 0.6])
    M(h, sph(0.045, 6, 5), C.black, [x * 0.2, 0.12, 0.38])
  }
  wreath(h, 0.42, 0.3, 9)
  return bake(g)
}
export { shape, slab }
