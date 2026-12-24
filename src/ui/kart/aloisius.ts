// The porter from Munich who went to heaven and kept grumbling. He lives in
// `maps/himmel.ts`, and with his fishing rod he brings back whoever falls off a road.
import * as THREE from 'three'
import { bake, cone, cyl, G, GLOW, live, M, S, sph, torus, tube } from './kit'
import { C } from './palette'

export function harp(s = 1) {
  const g = G()
  g.scale.setScalar(s)
  M(g, tube([[0, 0, 0], [-0.5, 1.2, 0], [-0.35, 2.3, 0], [0.4, 2.35, 0], [1.05, 2.75, 0]], 0.11, 20), C.gold)
  M(g, tube([[0, 0, 0], [0.7, 1.3, 0], [1.05, 2.75, 0]], 0.09, 10), C.gold)
  for (let i = 0; i < 7; i++) M(g, cyl(0.018, 0.018, 0.55 + i * 0.23, 3), C.white, [-0.28 + i * 0.17, 1.15 + i * 0.13 + 0.25, 0])
  return g
}
/** Aloisius: nightshirt, wings, moustache, and a porter's cap he would not hand in. */
export function aloisius(playing = true) {
  const g = G(), shirt = S('#f4f6ff'), wing = S('#ffffff', true)
  M(g, cone(0.75, 1.9, 12), shirt, [0, 0.95, 0])
  M(g, sph(0.5, 10, 8), shirt, [0, 1.65, 0], [0, 0, 0], [1, 1.1, 0.85])
  M(g, sph(0.36, 11, 9), C.skin, [0, 2.45, 0.05])
  M(g, sph(0.12, 7, 5), S('#e58578'), [0, 2.42, 0.41])
  for (const x of [-1, 1]) {
    M(g, sph(0.045, 6, 5), C.black, [x * 0.13, 2.55, 0.37])
    M(g, sph(0.14, 7, 5), S('#7d4422'), [x * 0.14, 2.3, 0.36], [0, 0, x * 0.35], [1.5, 0.6, 0.6])
    for (let i = 0; i < 4; i++) M(g, sph(0.42, 8, 6), wing, [x * (0.55 + i * 0.27), 2.1 + i * 0.14 - (i === 3 ? 0.1 : 0), -0.42], [0, 0, -x * (0.35 + i * 0.22)], [0.42, 1.5 - i * 0.15, 0.22])
    M(g, tube([[x * 0.45, 1.95, 0], [x * 0.75, 1.55, 0.3], [x * 0.35, 1.6, 0.72]], 0.13, 8), shirt)
    M(g, sph(0.12, 6, 5), C.skin, [x * 0.32, 1.62, 0.76])
    M(g, sph(0.17, 7, 5), C.skin, [x * 0.24, 0.06, 0.2], [0, 0, 0], [0.8, 0.5, 1.5])
  }
  M(g, cyl(0.4, 0.37, 0.24, 14), C.red, [0, 2.76, 0])
  M(g, cyl(0.3, 0.3, 0.05, 12), C.black, [0, 2.68, 0.26])
  M(g, torus(0.42, 0.045, 6, 22), GLOW('#ffe27a'), [0, 3.25, 0], [Math.PI / 2 + 0.15, 0, 0])
  if (playing) {
    const h = harp(0.75)
    h.position.set(-0.15, 0.75, 0.95)
    g.add(h)
  }
  return g
}

/** Where the line leaves the rod, above the one who hangs on it. */
export const ROD = 6.4
/** Sitting on a cloud with a rod; the line and the hook hang from the origin and get stretched to length. */
export function angler() {
  const g = new THREE.Group(), body = G(g), him = aloisius(false), white = S('#ffffff')
  him.position.set(0, 0.5, -3.1)
  body.add(him)
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4, r = i ? 1.35 : 0
    M(body, sph(i ? 0.85 + (i % 3) * 0.16 : 1.3, 8, 6), white, [Math.cos(a) * r * 1.3, (i % 3) * 0.15, -3.2 + Math.sin(a) * r * 0.8], [0, 0, 0], [1.15, 0.6, 1])
  }
  M(body, tube([[0.3, 2, -2.3], [0.2, 2.9, -1.2], [0, 2.7, -0.2], [0, 2.2, 0]], 0.06, 16), C.wood)
  M(body, cyl(0.16, 0.16, 0.14, 10), C.gold, [0.3, 2.2, -2.05], [0, 0, Math.PI / 2])
  bake(body)
  body.position.y = -2.2
  const line = live(G(g))
  M(line, cyl(0.025, 0.025, 1, 4), GLOW('#ffffff'), [0, -0.5, 0])
  const hook = live(G(g))
  M(hook, torus(0.3, 0.07, 6, 16, Math.PI * 1.35), C.iron, [0, -0.35, 0], [0, 0, Math.PI * 0.95])
  M(hook, sph(0.13, 8, 6), C.red, [0, 0.05, 0])
  g.traverse((o) => (o.castShadow = o.receiveShadow = false))
  return { root: g, line, hook }
}
