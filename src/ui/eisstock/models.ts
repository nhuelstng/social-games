// What slides: the Stock, the Daube, and the duck that would rather not.
import * as THREE from 'three'
import { DAUBE_R, STOCK_R } from '../../game/eisstock/ice'
import { bake, box, cyl, G, L, lathe, live, M, rbox, S, sph, torus, tube } from '../kart/kit'
import { SIDES } from './words'

const wood = '#b98148'
/** A real Eisstock: iron ring, a belly of wood in the side's colour, and the crooked stick to swing it by. */
export function stock(side: number) {
  const g = G(), R = STOCK_R, c = SIDES[side % SIDES.length].c
  M(g, cyl(R, R * 0.97, 0.03, 26), S('#2a2d33'), [0, 0.016, 0])
  M(g, torus(R * 0.965, 0.016, 6, 28), S('#9aa3b2'), [0, 0.045, 0], [Math.PI / 2, 0, 0])
  M(g, lathe([[R * 0.93, 0.03], [R * 0.95, 0.06], [R * 0.86, 0.1], [R * 0.6, 0.13], [0.036, 0.15]], 26), S(c))
  M(g, torus(R * 0.6, 0.011, 5, 24), S('#f6ead0'), [0, 0.128, 0], [Math.PI / 2, 0, 0])
  M(g, tube([[0, 0.13, 0], [0, 0.25, 0.008], [0, 0.34, 0.035], [0, 0.38, 0.085]], 0.027, 12), S(wood))
  M(g, sph(0.034, 8, 6), S(c), [0, 0.383, 0.09])
  // A dash on top, so that one can see it turn.
  M(g, box(0.022, 0.012, R * 0.5), S('#f6ead0'), [0, 0.112, -R * 0.62], [0.5, 0, 0])
  return bake(g)
}
export function daube() {
  const g = G(), r = DAUBE_R
  // It rolls and slides like a disc, but looks like what it was once: a block of wood.
  M(g, rbox(r * 1.8, 0.15, r * 1.8, 0.02), S('#ffeec4'), [0, 0.078, 0])
  M(g, box(r * 1.82, 0.035, r * 1.82), S('#d6503c'), [0, 0.078, 0])
  M(g, box(r * 0.9, 0.012, r * 0.9), S('#d6503c'), [0, 0.152, 0])
  return bake(g)
}
export function duck() {
  const g = G(), grey = L('#a79a8b'), green = S('#1f6a4c'), beak = S('#f0a52c')
  M(g, sph(0.14, 9, 7), grey, [0, 0.13, 0.02], [0, 0, 0], [0.85, 0.75, 1.25])
  M(g, sph(0.1, 8, 6), L('#6d4a34'), [0, 0.14, -0.09], [0, 0, 0], [0.95, 0.85, 1])
  M(g, cyl(0.045, 0.055, 0.03, 9), S('#f6f1e4'), [0, 0.23, -0.12])
  M(g, sph(0.075, 9, 7), green, [0, 0.3, -0.13])
  M(g, box(0.055, 0.02, 0.09), beak, [0, 0.29, -0.22])
  for (const x of [-1, 1]) M(g, sph(0.013, 5, 4), S('#111'), [x * 0.055, 0.32, -0.175])
  M(g, box(0.09, 0.03, 0.1), L('#2c2622'), [0, 0.18, 0.2], [0.5, 0, 0])
  const wings = [-1, 1].map((x) => {
    const w = live(G(g, [x * 0.1, 0.17, 0]))
    M(w, box(0.2, 0.02, 0.17), L('#8d7f70'), [x * 0.1, 0, 0.02])
    w.rotation.z = -x * 1.35
    return w
  })
  return { o: bake(g), wings }
}
/** Birch twigs on a stick. */
export function broom() {
  const g = G()
  M(g, cyl(0.022, 0.022, 1.1, 6), L(wood), [0, 0.85, 0])
  M(g, cyl(0.045, 0.13, 0.4, 8), L('#7a5a34'), [0, 0.2, 0])
  M(g, cyl(0.055, 0.055, 0.05, 8), S('#c4392c'), [0, 0.38, 0])
  return bake(g)
}
/** Round, soft, dark: a shadow for everything that stands on the ice. */
export const shade = () => {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const x = c.getContext('2d')!, b = x.createRadialGradient(32, 32, 8, 32, 32, 32)
  b.addColorStop(0, 'rgba(4,10,28,.75)')
  b.addColorStop(1, 'rgba(4,10,28,0)')
  x.fillStyle = b
  x.fillRect(0, 0, 64, 64)
  return new THREE.CanvasTexture(c)
}
