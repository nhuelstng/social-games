// Everybody on the map, made of a few parts each so that hundreds can be drawn at once:
// `body` stays as it is, `team` takes the colour of the village, `legs` and `arms` swing
// around their joint. Origin at the feet, looking along +z, a grown-up is about 1.05 tall.
import * as THREE from 'three'
import type { UnitId } from '../../game/bavaria/catalog'
import { bake, box, cone, cyl, G, L, M, S, sph, TAU, torus, tube, type V } from '../kart/kit'
import { C } from '../kart/palette'

type P = THREE.Object3D
export interface Limb {
  o: THREE.Object3D
  /** Where the joint sits on the body. */
  at: V
  /** Which way it swings: +1 or -1 for walking; arms strike as well. */
  beat: number
  arm?: boolean
  /** Strikes from behind over the top, like a trebuchet. */
  over?: boolean
}
export interface Figure {
  body: THREE.Object3D
  team: THREE.Object3D
  limbs: Limb[]
  /** Height for the health bar, and how wide the shadow ring is. */
  tall: number
  wide: number
  /** Hovers instead of walking. */
  floats?: boolean
}
const LR = [-1, 1]
/** White: the village's colour is multiplied in. */
const T = S('#ffffff')
const STEEL = S('#aab4bf'), IRON = S('#59616c'), SKIN = S('#f1bf98'), WOOD = S('#7a4c26'), STRAW = S('#e6c25a')

export interface Dress {
  coat?: string
  legs?: string
  hair?: string
  hat?: 'tracht' | 'straw' | 'helmet' | 'beret' | 'hood' | 'bald' | 'knight' | 'bicorne'
  tool?: 'fork' | 'bow' | 'rifle' | 'axe' | 'sword' | 'scythe' | 'hammer' | 'pick' | 'cross' | 'lance' | 'sabre'
  beard?: string
  belly?: number
  skirt?: boolean
  legless?: boolean
}
function face(o: P, y: number, r = 0.17) {
  M(o, sph(r, 10, 8), SKIN, [0, y, 0])
  for (const x of LR) M(o, sph(0.026, 5, 4), C.black, [x * 0.06, y + 0.02, r * 0.93])
  M(o, sph(0.03, 5, 4), C.pink, [0, y - 0.02, r])
}
function tool(o: P, k: Dress['tool']) {
  // The hand is at (0, -0.3, 0.04); whatever it holds points forwards and up.
  const h = G(o, [0, -0.3, 0.05])
  switch (k) {
    case 'fork':
      M(h, cyl(0.02, 0.02, 1, 5), WOOD, [0, 0.12, 0.1], [0.35, 0, 0])
      for (const x of [-0.06, 0, 0.06]) M(h, cyl(0.012, 0.012, 0.24, 4), STEEL, [x, 0.68, 0.31], [0.35, 0, 0])
      return void M(h, box(0.16, 0.025, 0.025), STEEL, [0, 0.58, 0.27])
    case 'scythe':
      M(h, cyl(0.02, 0.02, 1.15, 5), WOOD, [0, 0.12, 0.1], [0.35, 0, 0])
      return void M(h, box(0.03, 0.5, 0.09), STEEL, [0, 0.86, 0.4], [0.5, 0, 0])
    case 'lance':
      M(h, cyl(0.022, 0.03, 1.5, 5), WOOD, [0, 0.1, 0.4], [1.2, 0, 0])
      return void M(h, cone(0.04, 0.2, 5), STEEL, [0, 0.38, 1.16], [1.2, 0, 0])
    case 'bow':
      M(h, box(0.05, 0.05, 0.5), WOOD, [0, 0.05, 0.14])
      return void M(h, torus(0.2, 0.02, 4, 9, Math.PI), WOOD, [0, 0.07, 0.2], [Math.PI / 2, 0, 0])
    case 'rifle':
      M(h, cyl(0.02, 0.02, 0.85, 5), IRON, [0, 0.09, 0.36], [Math.PI / 2, 0, 0])
      return void M(h, box(0.045, 0.09, 0.4), WOOD, [0, 0.05, 0.02], [-0.1, 0, 0])
    case 'axe':
      M(h, cyl(0.022, 0.022, 0.6, 5), WOOD, [0, 0.1, 0.08], [0.5, 0, 0])
      return void M(h, box(0.03, 0.2, 0.18), STEEL, [0, 0.33, 0.27], [0.5, 0, 0])
    case 'hammer':
      M(h, cyl(0.025, 0.025, 0.65, 5), WOOD, [0, 0.12, 0.08], [0.5, 0, 0])
      return void M(h, box(0.17, 0.17, 0.32), IRON, [0, 0.42, 0.24], [0.5, 0, 0])
    case 'pick':
      M(h, cyl(0.022, 0.022, 0.5, 5), WOOD, [0, 0.08, 0.06], [0.5, 0, 0])
      return void M(h, box(0.04, 0.05, 0.4), IRON, [0, 0.3, 0.18], [0.25, 0, 0])
    case 'sword':
      M(h, box(0.04, 0.95, 0.09), STEEL, [0, 0.5, 0.26], [0.5, 0, 0])
      return void M(h, box(0.24, 0.05, 0.05), C.gold, [0, 0.06, 0.03], [0.5, 0, 0])
    case 'sabre':
      M(h, box(0.025, 0.6, 0.06), STEEL, [0, 0.32, 0.18], [0.5, 0, 0])
      return void M(h, sph(0.05, 6, 5), C.gold, [0, 0.02, 0.02])
    case 'cross':
      M(h, cyl(0.022, 0.022, 0.95, 5), C.gold, [0, 0.2, 0.04])
      return void M(h, box(0.24, 0.045, 0.045), C.gold, [0, 0.55, 0.04])
  }
}
function hat(o: P, team: P, k: Dress['hat'], y: number, hair: THREE.Material) {
  if (k !== 'helmet' && k !== 'knight' && k !== 'hood') M(o, sph(0.178, 10, 7), k === 'bald' ? SKIN : hair, [0, y + 0.03, -0.03])
  switch (k) {
    case 'tracht':
      M(team, cyl(0.25, 0.25, 0.025, 12), T, [0, y + 0.1, 0])
      M(team, cyl(0.1, 0.16, 0.13, 10), T, [0, y + 0.17, 0])
      return void M(o, cone(0.03, 0.2, 5), C.white, [-0.13, y + 0.26, -0.03], [-0.3, 0, 0.3])
    case 'straw':
      M(o, cyl(0.28, 0.3, 0.025, 12), STRAW, [0, y + 0.1, 0])
      M(o, cyl(0.12, 0.17, 0.12, 10), STRAW, [0, y + 0.16, 0])
      return void M(team, cyl(0.175, 0.178, 0.04, 10), T, [0, y + 0.125, 0])
    case 'helmet':
      M(o, sph(0.195, 10, 7), STEEL, [0, y + 0.05, -0.01])
      return void M(o, cyl(0.24, 0.24, 0.025, 12), STEEL, [0, y + 0.07, 0])
    case 'knight':
      M(o, cyl(0.17, 0.18, 0.32, 10), STEEL, [0, y + 0.02, 0.01])
      M(o, sph(0.17, 10, 6), STEEL, [0, y + 0.17, 0.01])
      M(o, box(0.24, 0.035, 0.1), C.black, [0, y + 0.03, 0.14])
      return void M(team, sph(0.09, 7, 5), T, [0, y + 0.38, -0.06], [0.4, 0, 0], [0.7, 1.9, 1.2])
    case 'beret':
      M(team, sph(0.22, 11, 7), T, [0.04, y + 0.12, -0.01], [0, 0, -0.25], [1.15, 0.45, 1.1])
      return void M(o, cone(0.04, 0.32, 5), C.white, [-0.16, y + 0.3, -0.1], [-0.6, 0, 0.5])
    case 'bicorne':
      M(o, sph(0.2, 10, 6), C.black, [0, y + 0.13, 0], [0, 0, 0], [1.5, 0.6, 0.55])
      return void M(team, sph(0.05, 6, 5), T, [0, y + 0.18, 0.11])
    case 'hood':
      M(team, sph(0.2, 10, 8), T, [0, y + 0.03, -0.04])
      return void M(team, cone(0.14, 0.34, 8), T, [0, y + 0.26, -0.1], [-0.45, 0, 0])
  }
}
/** Somebody on two legs. */
export function person(d: Dress, k = 1): Figure {
  const body = G(), team = G(), coat = S(d.coat ?? '#fbf7ea'), leg = S(d.legs ?? '#8a5a2e'), fat = d.belly ?? 1, limbs: Limb[] = []
  if (d.skirt) {
    M(team, cyl(0.12, 0.27, 0.42, 10), T, [0, 0.36, 0])
    M(body, box(0.2, 0.3, 0.03), C.white, [0, 0.36, 0.22], [-0.3, 0, 0])
  } else M(body, sph(0.17, 9, 7), leg, [0, 0.38, 0], [0, 0, 0], [fat, 0.8, 0.9 * fat])
  M(body, sph(0.19, 10, 8), coat, [0, 0.57, 0], [0, 0, 0], [fat, 1.05, 0.8 * fat])
  // A sash and a waistcoat say whose they are.
  M(team, cyl(0.188 * fat, 0.182 * fat, 0.09, 12, true), S('#ffffff', true), [0, 0.45, 0], [0, 0, 0], [1, 1, 0.92])
  M(team, sph(0.195, 9, 7), T, [0, 0.58, -0.035], [0, 0, 0], [fat, 1, 0.75 * fat])
  face(body, 0.9)
  if (d.beard) {
    M(body, sph(0.13, 8, 6), S(d.beard), [0, 0.8, 0.09], [0, 0, 0], [1.05, 1.1, 0.7])
    M(body, box(0.17, 0.04, 0.05), S(d.beard), [0, 0.865, 0.165])
  }
  hat(body, team, d.hat ?? 'tracht', 0.92, S(d.hair ?? '#5a3216'))
  if (!d.legless) for (const x of LR) {
    const o = G()
    M(o, cyl(0.055, 0.055, 0.2, 6), leg, [0, -0.08, 0])
    M(o, cyl(0.045, 0.04, 0.16, 6), d.skirt ? SKIN : C.white, [0, -0.22, 0])
    M(o, box(0.08, 0.06, 0.15), C.dark, [0, -0.3, 0.03])
    limbs.push({ o: bake(o), at: [x * 0.09, 0.33, 0], beat: x })
  }
  for (const x of LR) {
    const o = G()
    M(o, cyl(0.045, 0.05, 0.26, 6), coat, [0, -0.11, 0.02], [-0.15, 0, 0])
    M(o, sph(0.05, 6, 5), SKIN, [0, -0.27, 0.05])
    if (x > 0) tool(o, d.tool)
    limbs.push({ o: bake(o), at: [x * 0.22 * Math.max(1, fat * 0.95), 0.69, 0], beat: -x, arm: x > 0 })
  }
  if (k !== 1) {
    for (const o of [body, team]) o.children.forEach((c) => (c.position.multiplyScalar(k), c.scale.multiplyScalar(k)))
    limbs.forEach((l) => ((l.at = l.at.map((n) => n * k) as V), l.o.children.forEach((c) => (c as THREE.Mesh).geometry.scale(k, k, k))))
  }
  return { body: bake(body), team: bake(team), limbs, tall: 1.35 * k, wide: 0.3 * k }
}
/** Four legs, a neck and somebody on top. */
function mounted(coat: string, mane: string, rider: Dress, armour = false): Figure {
  const r = person({ ...rider, legless: true }), body = G(), team = G(), hide = S(coat), hair = S(mane), limbs: Limb[] = []
  const lift = (o: P) => o.children.map((c) => (c.position.y += 0.42, c.position.z -= 0.05, c))
  body.add(...lift(r.body))
  team.add(...lift(r.team))
  M(body, sph(0.27, 11, 8), hide, [0, 0.62, 0], [0, 0, 0], [0.85, 0.9, 1.75])
  M(body, cyl(0.1, 0.17, 0.5, 8), hide, [0, 0.9, 0.5], [0.6, 0, 0])
  M(body, sph(0.12, 9, 7), hide, [0, 1.13, 0.7], [0.6, 0, 0], [0.85, 0.9, 1.7])
  M(body, box(0.05, 0.42, 0.14), hair, [0, 0.99, 0.41], [0.6, 0, 0])
  M(body, sph(0.07, 6, 5), hair, [0, 0.62, -0.5], [0.4, 0, 0], [0.8, 3.2, 0.9])
  for (const x of LR) {
    M(body, cone(0.035, 0.1, 5), hide, [x * 0.06, 1.27, 0.6])
    M(body, sph(0.02, 5, 4), C.black, [x * 0.095, 1.16, 0.74])
    M(body, cyl(0.06, 0.05, 0.36, 6), S(rider.legs ?? '#f4f0e6'), [x * 0.25, 0.62, 0.02], [0.2, 0, x * 0.12])
    M(body, box(0.09, 0.07, 0.17), C.black, [x * 0.28, 0.43, 0.09])
  }
  // The cloth under the saddle.
  M(team, sph(0.275, 11, 8), T, [0, 0.635, armour ? 0.05 : -0.05], [0, 0, 0], [0.9, 0.93, armour ? 1.6 : 0.95])
  if (armour) M(body, sph(0.13, 9, 7), STEEL, [0, 1.15, 0.7], [0.6, 0, 0], [0.88, 0.95, 1.4])
  for (const [x, z] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const o = G()
    M(o, cyl(0.065, 0.045, 0.32, 6), hide, [0, -0.13, 0])
    M(o, cyl(0.04, 0.045, 0.2, 6), hide, [0, -0.36, 0])
    M(o, cyl(0.05, 0.06, 0.06, 6), C.black, [0, -0.46, 0])
    limbs.push({ o: bake(o), at: [x * 0.14, 0.49, z * 0.32], beat: x * z })
  }
  for (const l of r.limbs) limbs.push({ ...l, at: [l.at[0], l.at[1] + 0.42, l.at[2] - 0.05], beat: l.arm ? l.beat : 0 })
  return { body: bake(body), team: bake(team), limbs, tall: 1.8, wide: 0.48 }
}

const legs = (list: [number, number, number][], make: (o: P, i: number) => void): Limb[] =>
  list.map(([x, y, z], i) => {
    const o = G()
    make(o, i)
    return { o: bake(o), at: [x, y, z], beat: i % 2 ? 1 : -1 }
  })
const collar = (team: P, y: number, z: number, r: number, tilt = 1.2) => M(team, torus(r, r * 0.22, 6, 14), T, [0, y, z], [tilt, 0, 0])

function dackl(): Figure {
  const body = G(), team = G(), fur = S('#8a4a22'), dark = S('#4a2512')
  M(body, sph(0.13, 10, 7), fur, [0, 0.2, 0], [0, 0, 0], [0.85, 0.85, 2.3])
  M(body, sph(0.12, 9, 7), fur, [0, 0.36, 0.33])
  M(body, sph(0.055, 7, 5), fur, [0, 0.33, 0.47], [0, 0, 0], [0.9, 0.8, 1.7])
  M(body, sph(0.03, 5, 4), C.black, [0, 0.345, 0.56])
  for (const x of LR) {
    M(body, sph(0.055, 7, 5), dark, [x * 0.11, 0.33, 0.3], [0, 0, x * 0.2], [0.5, 1.6, 1])
    M(body, sph(0.018, 5, 4), C.black, [x * 0.05, 0.4, 0.43])
  }
  M(body, cone(0.03, 0.26, 5), fur, [0, 0.33, -0.34], [-0.7, 0, 0])
  collar(team, 0.27, 0.24, 0.1, 0.5)
  M(team, sph(0.125, 9, 7), T, [0, 0.215, -0.04], [0, 0, 0], [0.9, 0.86, 1])
  const limbs = legs([[-0.07, 0.13, 0.2], [0.07, 0.13, 0.2], [0.07, 0.13, -0.2], [-0.07, 0.13, -0.2]], (o) => M(o, cyl(0.03, 0.035, 0.14, 5), dark, [0, -0.06, 0]))
  return { body: bake(body), team: bake(team), limbs, tall: 0.7, wide: 0.3 }
}
function boeller(): Figure {
  const body = G(), team = G()
  M(body, cyl(0.13, 0.17, 0.95, 12), S('#b8863a'), [0, 0.52, 0.12], [Math.PI / 2 - 0.35, 0, 0])
  M(body, cyl(0.16, 0.16, 0.07, 12), S('#8f6424'), [0, 0.68, 0.55], [Math.PI / 2 - 0.35, 0, 0])
  M(body, sph(0.09, 7, 5), S('#8f6424'), [0, 0.35, -0.36])
  for (const x of LR) M(team, box(0.07, 0.17, 1), T, [x * 0.17, 0.34, -0.12], [0.2, 0, 0])
  const limbs = legs([[-0.29, 0.3, 0.05], [0.29, 0.3, 0.05]], (o) => {
    M(o, torus(0.27, 0.04, 6, 16), WOOD, [0, 0, 0], [0, Math.PI / 2, 0])
    for (let i = 0; i < 4; i++) M(o, box(0.03, 0.5, 0.045), WOOD, [0, 0, 0], [(i * Math.PI) / 4, 0, 0])
    M(o, cyl(0.06, 0.06, 0.09, 8), IRON, [0, 0, 0], [0, 0, Math.PI / 2])
  })
  limbs.forEach((l) => (l.beat = 9)) // wheels: they turn
  return { body: bake(body), team: bake(team), limbs, tall: 1.1, wide: 0.5 }
}

// ---------- creatures, about twice as tall as people ----------

function wolpertinger(): Figure {
  const body = G(), team = G(), fur = S('#a97a4a'), pale = S('#e8d5b0'), wing = L('#5d7f91')
  M(body, sph(0.42, 12, 9), fur, [0, 0.72, -0.08], [-0.3, 0, 0], [0.9, 0.95, 1.2])
  M(body, sph(0.3, 10, 8), pale, [0, 0.68, 0.18], [0, 0, 0], [0.8, 1, 0.8])
  M(body, sph(0.29, 12, 9), fur, [0, 1.28, 0.28])
  M(body, sph(0.13, 8, 6), pale, [0, 1.19, 0.5], [0, 0, 0], [1.2, 0.8, 0.9])
  for (const x of LR) {
    M(body, sph(0.09, 8, 6), fur, [x * 0.13, 1.78, 0.12], [-0.3, 0, -x * 0.2], [0.8, 3.8, 0.55])
    M(body, sph(0.05, 6, 5), C.black, [x * 0.13, 1.35, 0.52])
    M(body, box(0.05, 0.12, 0.03), C.white, [x * 0.03, 1.07, 0.56])
    // Antlers.
    M(body, tube([[x * 0.1, 1.5, 0.24], [x * 0.28, 1.78, 0.3], [x * 0.34, 2.08, 0.22]], 0.032, 8), pale)
    M(body, tube([[x * 0.26, 1.74, 0.3], [x * 0.42, 1.86, 0.4]], 0.026, 5), pale)
    M(body, tube([[x * 0.32, 1.92, 0.27], [x * 0.48, 2.06, 0.3]], 0.024, 5), pale)
    // Wings of a duck.
    for (let i = 0; i < 4; i++) M(body, sph(0.13, 7, 5), wing, [x * (0.42 + i * 0.1), 0.95 - i * 0.08, -0.12 - i * 0.12], [0, x * 0.6, x * (0.5 + i * 0.15)], [0.35, 1.9 - i * 0.2, 1])
  }
  M(body, sph(0.13, 8, 6), pale, [0, 0.62, -0.6])
  collar(team, 1.02, 0.18, 0.24, 1.1)
  M(team, box(0.2, 0.26, 0.05), T, [0, 0.86, 0.43], [-0.35, 0, 0])
  return { body: bake(body), team: bake(team), tall: 2.35, wide: 0.6, limbs: legs([[-0.24, 0.42, -0.12], [0.24, 0.42, -0.12]], (o) => {
    M(o, sph(0.17, 8, 6), fur, [0, 0, 0], [0, 0, 0], [0.8, 1.3, 1.2])
    M(o, box(0.2, 0.09, 0.42), S('#e8912d'), [0, -0.36, 0.14])
    M(o, cyl(0.045, 0.045, 0.26, 6), S('#e8912d'), [0, -0.24, 0])
  }) }
}
function habergeiss(): Figure {
  const body = G(), team = G(), fur = S('#4b4550'), pale = S('#c9c0b0'), beak = S('#d99a2b')
  M(body, sph(0.4, 11, 8), fur, [0, 0.98, -0.1], [0, 0, 0], [0.85, 0.85, 1.35])
  M(body, cyl(0.14, 0.24, 0.6, 8), fur, [0, 1.35, 0.4], [0.5, 0, 0])
  M(body, sph(0.22, 10, 8), fur, [0, 1.68, 0.56])
  M(body, cone(0.12, 0.42, 7), beak, [0, 1.62, 0.86], [Math.PI / 2 + 0.25, 0, 0])
  M(body, cone(0.08, 0.3, 6), pale, [0, 1.38, 0.66], [Math.PI, 0, 0])
  for (const x of LR) {
    M(body, tube([[x * 0.1, 1.82, 0.5], [x * 0.2, 2.15, 0.3], [x * 0.32, 2.2, 0], [x * 0.38, 2, -0.16]], 0.045, 12), pale)
    M(body, sph(0.055, 6, 5), C.gold, [x * 0.13, 1.74, 0.72])
    M(body, sph(0.03, 5, 4), C.black, [x * 0.14, 1.75, 0.77])
    M(body, sph(0.26, 8, 6), S('#6d6472'), [x * 0.4, 1.08, -0.2], [0.4, 0, x * 0.25], [0.3, 0.9, 1.6])
  }
  M(body, cone(0.09, 0.35, 6), pale, [0, 1.15, -0.68], [-0.9, 0, 0])
  M(team, sph(0.41, 11, 8), T, [0, 1.0, -0.1], [0, 0, 0], [0.87, 0.87, 0.55])
  M(team, torus(0.2, 0.045, 6, 12), T, [0, 1.42, 0.44], [1.1, 0, 0])
  return { body: bake(body), team: bake(team), tall: 2.45, wide: 0.6, limbs: legs([[-0.2, 0.75, 0.2], [0.2, 0.75, 0.2], [0, 0.75, -0.42]], (o) => {
    M(o, cyl(0.1, 0.05, 0.45, 6), fur, [0, -0.2, 0])
    M(o, cyl(0.045, 0.04, 0.3, 6), beak, [0, -0.52, 0])
    M(o, box(0.14, 0.05, 0.24), beak, [0, -0.7, 0.05])
  }) }
}
function drud(): Figure {
  const body = G(), team = G(), rag = S('#6f6a86', true), hair = S('#cfd0da')
  M(body, cone(0.42, 1.15, 9), rag, [0, 0.82, 0])
  for (let i = 0; i < 7; i++) M(body, cone(0.11, 0.5, 4), rag, [Math.cos((i / 7) * TAU) * 0.32, 0.3, Math.sin((i / 7) * TAU) * 0.32], [Math.PI, i, 0])
  M(body, sph(0.24, 10, 8), S('#b9cdb4'), [0, 1.5, 0.05])
  M(body, sph(0.27, 10, 8), hair, [0, 1.56, -0.05])
  M(body, cone(0.045, 0.22, 5), S('#a3b89e'), [0, 1.47, 0.35], [Math.PI / 2 + 0.3, 0, 0])
  for (const x of LR) {
    M(body, sph(0.045, 6, 5), C.gold, [x * 0.09, 1.55, 0.25])
    M(body, tube([[x * 0.2, 1.65, -0.02], [x * 0.32, 1.35, -0.08], [x * 0.26, 0.95, -0.2]], 0.07, 8), hair)
  }
  M(team, cone(0.33, 0.62, 9, ), T, [0, 1.15, -0.02], [0, 0, 0], [1.02, 1, 1.02])
  M(team, cone(0.2, 0.55, 8), T, [0, 1.95, -0.08], [-0.25, 0, 0])
  M(team, cyl(0.36, 0.36, 0.03, 12), T, [0, 1.72, -0.02], [-0.12, 0, 0])
  const limbs: Limb[] = LR.map((x) => {
    const o = G()
    M(o, cyl(0.045, 0.07, 0.5, 6), rag, [0, -0.12, 0.2], [-1.2, 0, 0])
    for (const f of [-0.05, 0, 0.05]) M(o, cone(0.018, 0.18, 4), S('#b9cdb4'), [f, -0.2, 0.52], [1.5, 0, 0])
    return { o: bake(o), at: [x * 0.24, 1.25, 0.05], beat: x, arm: x > 0 }
  })
  return { body: bake(body), team: bake(team), limbs, tall: 2.4, wide: 0.5, floats: true }
}
function wildmandl(): Figure {
  const body = G(), team = G(), moss = [L('#5d7d3a'), L('#7a9a48'), L('#4a6a34')], bark = S('#6b4a2e')
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4, y = 0.62 + (i / 26) * 1, r = 0.42 - Math.abs(y - 1.05) * 0.25
    M(body, new THREE.IcosahedronGeometry(0.2, 0), moss[i % 3], [Math.cos(a) * r, y, Math.sin(a) * r * 0.8], [a, i, 0])
  }
  M(body, sph(0.24, 9, 7), S('#d9a878'), [0, 1.78, 0.06])
  for (let i = 0; i < 9; i++) M(body, cone(0.07, 0.34, 5), moss[i % 3], [Math.cos(i * 0.7) * 0.2, 1.98, Math.sin(i * 0.7) * 0.18 - 0.03], [Math.sin(i * 0.7) * 0.6, 0, -Math.cos(i * 0.7) * 0.6])
  M(body, sph(0.2, 8, 6), L('#8a9a58'), [0, 1.62, 0.2], [0, 0, 0], [1, 1.3, 0.6])
  for (const x of LR) M(body, sph(0.035, 5, 4), C.black, [x * 0.09, 1.83, 0.28])
  M(team, torus(0.45, 0.075, 6, 16), T, [0, 0.85, 0], [Math.PI / 2, 0, 0], [1, 0.85, 1])
  M(team, torus(0.22, 0.04, 6, 14), T, [0, 1.93, 0.02], [Math.PI / 2 - 0.1, 0, 0])
  const limbs = legs([[-0.2, 0.6, 0], [0.2, 0.6, 0]], (o) => {
    M(o, cyl(0.16, 0.12, 0.55, 7), moss[2], [0, -0.25, 0])
    M(o, box(0.22, 0.12, 0.36), bark, [0, -0.54, 0.06])
  })
  for (const x of LR) {
    const o = G()
    M(o, cyl(0.13, 0.1, 0.65, 7), moss[0], [0, -0.28, 0.05], [-0.15, 0, 0])
    M(o, sph(0.13, 7, 5), S('#d9a878'), [0, -0.64, 0.1])
    // A young tree is as good as any club.
    if (x > 0) M(o, cyl(0.12, 0.05, 1.25, 6), bark, [0, -0.35, 0.5], [0.95, 0, 0]), M(o, new THREE.IcosahedronGeometry(0.2, 0), bark, [0, 0, 1])
    limbs.push({ o: bake(o), at: [x * 0.48, 1.42, 0], beat: -x, arm: x > 0 })
  }
  return { body: bake(body), team: bake(team), limbs, tall: 2.5, wide: 0.6 }
}
function tatzelwurm(): Figure {
  const body = G(), team = G(), scale = S('#7f9a3c'), belly = S('#d9cf8a'), fur = S('#c98a3c')
  M(body, tube([[0, 0.5, 0.35], [0, 0.42, -0.1], [0.35, 0.24, -0.6], [-0.25, 0.18, -1.05], [0.2, 0.14, -1.5], [0.05, 0.12, -1.8]], 0.24, 26), scale, [0, 0, 0], [0, 0, 0], [1, 1, 1])
  M(body, sph(0.33, 11, 8), scale, [0, 0.56, 0.3], [0, 0, 0], [1, 1, 1.2])
  M(body, sph(0.27, 10, 8), belly, [0, 0.5, 0.45])
  M(body, sph(0.32, 12, 9), fur, [0, 1.02, 0.6], [0, 0, 0], [1.1, 0.95, 1])
  M(body, sph(0.14, 8, 6), C.white, [0, 0.93, 0.87], [0, 0, 0], [1.3, 0.8, 0.8])
  M(body, sph(0.04, 5, 4), C.pink, [0, 1, 0.98])
  for (const x of LR) {
    M(body, cone(0.11, 0.24, 4), fur, [x * 0.22, 1.36, 0.55], [0, 0.5, -x * 0.25])
    M(body, sph(0.055, 6, 5), S('#d8ff5a'), [x * 0.14, 1.1, 0.87])
    M(body, box(0.02, 0.08, 0.02), C.black, [x * 0.14, 1.1, 0.925])
    M(body, cone(0.025, 0.12, 4), C.white, [x * 0.07, 0.84, 0.96], [Math.PI, 0, 0])
  }
  for (let i = 0; i < 6; i++) M(body, cone(0.07, 0.2, 4), S('#c4532a'), [i % 2 ? 0.08 : -0.02, 0.82 - i * 0.07, 0.1 - i * 0.2], [-0.4, 0, 0])
  collar(team, 0.76, 0.5, 0.25, 1)
  M(team, sph(0.335, 11, 8), T, [0, 0.58, 0.2], [0, 0, 0], [1, 1, 0.5])
  return { body: bake(body), team: bake(team), tall: 1.75, wide: 0.7, limbs: legs([[-0.28, 0.42, 0.45], [0.28, 0.42, 0.45]], (o) => {
    M(o, cyl(0.1, 0.09, 0.32, 7), fur, [0, -0.16, 0.03])
    M(o, sph(0.13, 7, 5), fur, [0, -0.33, 0.1], [0, 0, 0], [1, 0.7, 1.4])
    for (const c of [-0.06, 0, 0.06]) M(o, cone(0.02, 0.1, 4), C.white, [c, -0.36, 0.28], [1.5, 0, 0])
  }) }
}
function krampus(): Figure {
  const body = G(), team = G(), fur = [L('#3d3430'), L('#2b2422')], red = S('#a3202b')
  M(body, sph(0.4, 10, 8), fur[0], [0, 0.95, 0], [0, 0, 0], [0.95, 1.05, 0.8])
  M(body, sph(0.43, 9, 7), fur[1], [0, 1.32, -0.04], [0, 0, 0], [1.05, 0.8, 0.8])
  M(body, sph(0.24, 10, 8), red, [0, 1.72, 0.1], [0, 0, 0], [0.95, 1.1, 1])
  M(body, sph(0.26, 9, 7), fur[1], [0, 1.78, -0.05])
  M(body, tube([[0, 1.6, 0.32], [0.02, 1.45, 0.42], [0, 1.28, 0.38]], 0.045, 8), S('#e0405a'))
  M(body, cone(0.09, 0.3, 5), fur[1], [0, 1.45, 0.24], [Math.PI, 0, 0])
  for (const x of LR) {
    M(body, tube([[x * 0.12, 1.92, 0.05], [x * 0.3, 2.25, -0.05], [x * 0.24, 2.55, -0.3], [x * 0.12, 2.6, -0.5]], 0.055, 12), S('#d9cba8'))
    M(body, sph(0.05, 6, 5), S('#ffe14a'), [x * 0.1, 1.77, 0.31])
    M(body, cone(0.025, 0.1, 4), C.white, [x * 0.07, 1.58, 0.33])
  }
  M(body, tube([[0, 0.85, -0.3], [0.1, 0.6, -0.6], [0, 0.75, -0.85]], 0.04, 10), fur[1])
  // Bells on the belt, a basket on the back.
  M(team, torus(0.39, 0.075, 6, 16), T, [0, 0.92, 0], [Math.PI / 2, 0, 0], [1, 0.85, 1])
  for (let i = 0; i < 5; i++) M(body, sph(0.075, 6, 5), C.gold, [Math.sin((i - 2) * 0.55) * 0.42, 0.85, Math.cos((i - 2) * 0.55) * 0.36])
  M(team, cyl(0.27, 0.2, 0.5, 9), T, [0, 1.35, -0.45])
  const limbs = legs([[-0.18, 0.68, 0], [0.18, 0.68, 0]], (o) => {
    M(o, cyl(0.15, 0.1, 0.45, 7), fur[0], [0, -0.18, 0])
    M(o, cyl(0.07, 0.11, 0.24, 6), fur[1], [0, -0.5, 0.02])
    M(o, box(0.18, 0.09, 0.22), C.black, [0, -0.63, 0.05])
  })
  for (const x of LR) {
    const o = G()
    M(o, cyl(0.12, 0.09, 0.55, 7), fur[0], [0, -0.22, 0.05], [-0.2, 0, 0])
    M(o, sph(0.09, 6, 5), red, [0, -0.52, 0.12])
    if (x > 0) for (let i = 0; i < 6; i++) M(o, cyl(0.012, 0.018, 0.95, 4), WOOD, [(i - 2.5) * 0.035, -0.2, 0.5], [0.95, 0, (i - 2.5) * 0.06])
    else M(o, torus(0.12, 0.025, 5, 10), IRON, [0, -0.66, 0.14]), M(o, torus(0.12, 0.025, 5, 10), IRON, [0, -0.85, 0.14], [0, 1.5, 0])
    limbs.push({ o: bake(o), at: [x * 0.45, 1.42, 0], beat: -x, arm: x > 0 })
  }
  return { body: bake(body), team: bake(team), limbs, tall: 2.75, wide: 0.6 }
}
function lindwurm(): Figure {
  const body = G(), team = G(), hide = S('#2f7d4f'), belly = S('#e0c879'), spike = S('#c4532a')
  M(body, sph(0.62, 13, 9), hide, [0, 0.95, -0.2], [0, 0, 0], [0.9, 0.85, 1.4])
  M(body, sph(0.5, 11, 8), belly, [0, 0.82, 0.05], [0, 0, 0], [0.85, 0.85, 1.25])
  M(body, tube([[0, 1.1, 0.45], [0, 1.65, 0.85], [0, 2.1, 0.9], [0, 2.35, 1.15]], 0.23, 16), hide)
  M(body, sph(0.29, 11, 8), hide, [0, 2.38, 1.3], [0.2, 0, 0], [0.9, 0.8, 1.5])
  M(body, box(0.34, 0.09, 0.4), S('#8a2020'), [0, 2.2, 1.5], [0.35, 0, 0])
  M(body, tube([[0, 0.8, -0.95], [0.3, 0.5, -1.5], [0, 0.3, -2], [-0.35, 0.3, -2.3]], 0.2, 16), hide)
  M(body, cone(0.2, 0.42, 4), spike, [-0.45, 0.3, -2.45], [-1.5, 0, 0.5])
  for (let i = 0; i < 8; i++) M(body, cone(0.09, 0.28, 4), spike, [0, [2.62, 2.35, 1.95, 1.55, 1.5, 1.42, 1.2, 0.85][i], [1.05, 0.72, 0.62, 0.35, 0, -0.4, -0.85, -1.25][i]], [-0.5, 0, 0])
  for (const x of LR) {
    M(body, sph(0.065, 7, 5), S('#ffd23e'), [x * 0.2, 2.52, 1.4])
    M(body, sph(0.03, 5, 4), C.black, [x * 0.225, 2.52, 1.46])
    M(body, tube([[x * 0.14, 2.55, 1.15], [x * 0.24, 2.8, 0.95]], 0.045, 5), belly)
    M(body, cone(0.03, 0.12, 4), C.white, [x * 0.12, 2.24, 1.68], [Math.PI, 0, 0])
    // Wings far too small to fly with.
    const w = G(body, [x * 0.45, 1.45, -0.15], [0.3, x * 0.4, x * 0.7])
    for (let i = 0; i < 3; i++) M(w, cone(0.16, 0.85 - i * 0.15, 3), S('#4fa36f', true), [x * i * 0.05, 0.4 - i * 0.05, -i * 0.24], [-0.5 - i * 0.35, 0, 0], [0.35, 1, 1.3])
  }
  M(team, torus(0.3, 0.07, 7, 16), T, [0, 1.5, 0.72], [1.05, 0, 0])
  M(team, sph(0.635, 13, 9), T, [0, 0.98, -0.2], [0, 0, 0], [0.9, 0.85, 0.5])
  return { body: bake(body), team: bake(team), tall: 3.1, wide: 0.95, limbs: legs([[-0.45, 0.65, 0.35], [0.45, 0.65, 0.35], [0.45, 0.65, -0.7], [-0.45, 0.65, -0.7]], (o) => {
    M(o, sph(0.24, 8, 6), hide, [0, 0, 0], [0, 0, 0], [0.8, 1.2, 1])
    M(o, cyl(0.13, 0.13, 0.4, 7), hide, [0, -0.35, 0.03])
    M(o, box(0.3, 0.12, 0.4), hide, [0, -0.58, 0.1])
    for (const c of [-0.1, 0, 0.1]) M(o, cone(0.035, 0.13, 4), C.white, [c, -0.58, 0.34], [1.5, 0, 0])
  }) }
}
function basilisk(): Figure {
  const body = G(), team = G(), plume = S('#8a3a7a'), gold = S('#d9a02b'), red = S('#d8321f')
  M(body, sph(0.4, 11, 8), plume, [0, 0.95, 0], [-0.3, 0, 0], [0.85, 1, 1.15])
  M(body, sph(0.3, 9, 7), gold, [0, 0.95, 0.2], [0, 0, 0], [0.85, 1.1, 0.8])
  M(body, tube([[0, 1.2, 0.2], [0, 1.55, 0.3], [0, 1.8, 0.35]], 0.16, 8), gold)
  M(body, sph(0.2, 10, 8), gold, [0, 1.9, 0.4])
  M(body, cone(0.08, 0.26, 5), S('#e8912d'), [0, 1.86, 0.66], [Math.PI / 2 + 0.2, 0, 0])
  M(body, sph(0.08, 6, 5), red, [0, 1.7, 0.55], [0, 0, 0], [0.6, 1.4, 0.8])
  // A crown on the comb: he thinks he's a king.
  for (let i = 0; i < 4; i++) M(body, sph(0.075, 6, 5), red, [0, 2.12 - Math.abs(i - 1.5) * 0.04, 0.5 - i * 0.09], [0, 0, 0], [0.5, 1.3, 1])
  for (const x of LR) {
    M(body, sph(0.075, 7, 5), S('#fff36b'), [x * 0.13, 1.95, 0.53])
    M(body, sph(0.035, 5, 4), red, [x * 0.155, 1.95, 0.59])
    for (let i = 0; i < 4; i++) M(body, sph(0.14, 7, 5), i % 2 ? plume : gold, [x * (0.38 + i * 0.06), 1.05 - i * 0.07, -0.05 - i * 0.13], [0.3, 0, x * 0.4], [0.3, 1.7, 1])
  }
  // Behind, a snake.
  M(body, tube([[0, 0.85, -0.35], [0, 0.55, -0.75], [0.35, 0.25, -1], [0.1, 0.18, -1.4], [-0.3, 0.3, -1.6], [-0.2, 0.55, -1.75]], 0.12, 22), S('#4f8a4a'))
  M(body, cone(0.1, 0.24, 4), red, [-0.17, 0.72, -1.78])
  collar(team, 1.38, 0.24, 0.21, 1.2)
  M(team, sph(0.41, 11, 8), T, [0, 0.98, -0.04], [-0.3, 0, 0], [0.86, 1, 0.55])
  return { body: bake(body), team: bake(team), tall: 2.5, wide: 0.55, limbs: legs([[-0.18, 0.62, 0], [0.18, 0.62, 0]], (o) => {
    M(o, sph(0.15, 7, 5), plume, [0, -0.02, 0], [0, 0, 0], [0.8, 1.2, 1])
    M(o, cyl(0.04, 0.04, 0.4, 6), S('#e8912d'), [0, -0.35, 0])
    for (const c of [-0.5, 0, 0.5]) M(o, box(0.04, 0.05, 0.26), S('#e8912d'), [Math.sin(c) * 0.12, -0.58, 0.1], [0, c, 0])
  }) }
}

export const FIGURES: Record<UnitId, () => Figure> = {
  leit: () => person({ hat: 'straw', tool: 'pick', coat: '#fbf7ea' }),
  dackl,
  wehr: () => person({ hat: 'tracht', tool: 'fork', legs: '#8a5a2e' }),
  schuetz: () => person({ hat: 'hood', tool: 'bow', coat: '#d9cba8', legs: '#5a6a3a' }),
  reiter: () => mounted('#8a5228', '#3a2012', { hat: 'tracht', tool: 'sabre', legs: '#f4f0e6' }),
  boeller,
  pfarrer: () => person({ hat: 'bald', tool: 'cross', coat: '#2b2a30', legs: '#2b2a30', belly: 1.25, hair: '#8a8a90' }),
  gebirgsschuetz: () => person({ hat: 'tracht', tool: 'rifle', coat: '#6f7f78', legs: '#6b4423', beard: '#8a5a2e' }),
  waldler: () => person({ hat: 'bald', tool: 'axe', coat: '#b03a2e', legs: '#4a3a2a', beard: '#3a2012', belly: 1.12 }, 1.12),
  ritter: () => mounted('#33302e', '#1b1a1e', { hat: 'knight', tool: 'lance', coat: '#aab4bf', legs: '#aab4bf' }, true),
  landsknecht: () => person({ hat: 'beret', tool: 'sword', coat: '#e8c14a', legs: '#c0392b', beard: '#c98a3c' }, 1.06),
  landsturm: () => person({ hat: 'tracht', tool: 'scythe', coat: '#a3432e', legs: '#4a3a2a', beard: '#2b2422' }),
  mandl: () => person({ hat: 'hood', tool: 'hammer', coat: '#8f8a80', legs: '#5a4a3a', beard: '#f0ece0', belly: 1.4 }, 0.82),
  hammerherr: () => person({ hat: 'bald', tool: 'hammer', coat: '#5a4334', legs: '#3a3a40', beard: '#2b2422', belly: 1.22 }, 1.12),
  lipizzaner: () => mounted('#f6f3ea', '#dcd6c8', { hat: 'bicorne', tool: 'sabre', coat: '#6b3f1d', legs: '#fbf7ea' }),
  wolpertinger, habergeiss, drud, wildmandl, tatzelwurm, krampus, lindwurm, basilisk,
}
/** Village women work as hard as the men: every other villager. */
export const villageWoman = () => person({ hat: 'straw', tool: 'pick', skirt: true, hair: '#d9a43a' })

/** What villagers carry home, on the back. */
export const LOADS: (() => THREE.Object3D)[] = [
  () => { // mushrooms and cabbage in a basket
    const o = G()
    M(o, cyl(0.15, 0.11, 0.2, 8), STRAW, [0, 0.62, -0.26])
    for (const [x, z] of [[0, -0.22], [0.07, -0.29], [-0.07, -0.3]]) M(o, sph(0.07, 7, 5), S('#b5622b'), [x, 0.74, z])
    return bake(o)
  },
  () => { // logs
    const o = G()
    for (const [x, y] of [[-0.08, 0.58], [0.08, 0.58], [0, 0.71]]) M(o, cyl(0.075, 0.075, 0.5, 7), WOOD, [x, y, -0.26], [0, 0, Math.PI / 2])
    return bake(o)
  },
  () => { // a block of salt
    const o = G()
    M(o, box(0.28, 0.26, 0.18), L('#eef4f8'), [0, 0.64, -0.26], [0.1, 0.2, 0.1])
    return bake(o)
  },
]
