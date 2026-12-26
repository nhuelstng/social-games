// The tent itself, built from its drawing (game/wiesn/tents.ts).
import * as THREE from 'three'
import type { Station, Tent } from '../../game/wiesn/tents'
import { bake, box, canvasTex, cone, cyl, G, GLOW, live, M, rng, S, slab, sph, TEX, torus } from '../kart/kit'
import { C, petals } from '../kart/palette'
import { rauten, signTex } from '../kart/props'
import { musician } from './people'

/** Everything on a counter stands this high. */
export const TOP = 0.92
export const TABLE_TOP = 0.74

const planks = () =>
  canvasTex(512, 512, (x) => {
    const r = rng(31)
    for (let i = 0; i < 8; i++) {
      let at = -r() * 200
      while (at < 512) {
        const len = 180 + r() * 200
        x.fillStyle = `hsl(${29 + r() * 5} ${38 + r() * 8}% ${53 + r() * 7}%)`
        x.fillRect(at, i * 64, len, 64)
        x.fillStyle = 'rgba(70,35,10,.35)'
        x.fillRect(at, i * 64, 3, 64)
        x.fillStyle = 'rgba(90,50,20,.13)'
        for (let k = 0; k < 5; k++) x.fillRect(at + 6, i * 64 + 6 + r() * 50, len - 12, 1.5)
        at += len
      }
      x.fillStyle = 'rgba(70,35,10,.4)'
      x.fillRect(0, i * 64, 512, 3)
    }
  })
const drape = () =>
  canvasTex(256, 256, (x) => {
    for (let i = 0; i < 4; i++) {
      const g = x.createLinearGradient(i * 64, 0, i * 64 + 64, 0), [a, b] = i % 2 ? ['#4e9bd8', '#2f79bd'] : ['#fffaf0', '#e3dccb']
      g.addColorStop(0, b)
      g.addColorStop(0.5, a)
      g.addColorStop(1, b)
      x.fillStyle = g
      x.fillRect(i * 64, 0, 64, 256)
    }
  })

export interface Hall {
  root: THREE.Group
  /** The hot part of every grill, turned by the scene. */
  spits: THREE.Object3D[]
  /** The barrel on every tap; gone when there is none. */
  barrels: THREE.Object3D[]
  band: THREE.Object3D[]
  bulbs: THREE.Object3D
}

function garland(p: THREE.Object3D, x0: number, x1: number, y: number, z: number) {
  const n = Math.round((x1 - x0) * 3)
  for (let i = 0; i <= n; i++) {
    const u = i / n, sag = Math.sin(((u * (x1 - x0)) % 4) / 4 * Math.PI) * 0.35
    M(p, sph(0.13, 6, 5), C.leaf, [x0 + u * (x1 - x0), y - sag, z], [i, i, 0], [1.2, 0.8, 1])
    if (i % 3 === 1) M(p, sph(0.07, 6, 5), petals[i % 5], [x0 + u * (x1 - x0), y - sag, z + 0.12])
  }
}
/** A gingerbread heart on a ribbon. */
function heart(s = 1, icing = C.white) {
  const g = G(), k = new THREE.Shape()
  k.moveTo(0, -0.42)
  k.bezierCurveTo(-0.62, 0.02, -0.4, 0.5, 0, 0.2)
  k.bezierCurveTo(0.4, 0.5, 0.62, 0.02, 0, -0.42)
  M(g, slab(k, 0.06, 0.02), C.brown)
  const edge = k.getPoints(9)
  edge.forEach((p) => M(g, sph(0.035, 5, 4), icing, [p.x * 0.86, p.y * 0.86 + 0.01, 0.09]))
  M(g, sph(0.05, 6, 5), petals[4], [0, 0, 0.1])
  g.scale.setScalar(s)
  return g
}

function counter(g: THREE.Object3D, top: THREE.Material = C.pale) {
  M(g, box(1, TOP - 0.08, 0.86), C.wood, [0, (TOP - 0.08) / 2, 0])
  M(g, box(1.02, 0.08, 0.98), top, [0, TOP - 0.04, 0])
  for (const x of [-0.25, 0.25]) M(g, box(0.4, 0.55, 0.03), C.dark, [x, 0.42, 0.43])
}
function station(s: Station, hall: Hall) {
  const g = G(null, [s.x + 0.5, 0, s.y + 0.5])
  switch (s.kind) {
    case 'T': {
      counter(g, C.iron)
      M(g, box(0.7, 0.02, 0.5), S('#8b949c'), [0, TOP + 0.01, 0.12])
      M(g, cyl(0.07, 0.09, 0.62, 10), C.gold, [0, TOP + 0.3, -0.08])
      M(g, cyl(0.035, 0.035, 0.26, 8), C.gold, [0, TOP + 0.52, 0.06], [Math.PI / 2, 0, 0])
      M(g, cyl(0.03, 0.035, 0.14, 8), C.gold, [0, TOP + 0.45, 0.18])
      M(g, cyl(0.025, 0.04, 0.22, 8), C.blue, [0, TOP + 0.72, -0.08])
      M(g, sph(0.06, 8, 6), C.white, [0, TOP + 0.86, -0.08])
      const b = live(G(g, [0, TOP + 0.36, -0.36], [Math.PI / 2, 0, 0]))
      M(b, cyl(0.3, 0.3, 0.42, 16), C.wood)
      for (const y of [-0.17, 0.17]) M(b, torus(0.3, 0.025, 5, 18), C.iron, [0, y, 0], [Math.PI / 2, 0, 0])
      hall.barrels[s.n] = b
      break
    }
    case 'F':
      for (const [x, y, z] of [[-0.24, 0.27, 0.1], [0.26, 0.27, 0.1], [0, 0.72, 0.06]] as const) {
        M(g, cyl(0.24, 0.24, 0.72, 14), C.wood, [x, y, z], [Math.PI / 2, 0, 0])
        for (const d of [-0.24, 0.24]) M(g, torus(0.245, 0.02, 5, 16), C.iron, [x, y, z + d])
        M(g, cyl(0.05, 0.05, 0.03, 8), C.gold, [x, y, z + 0.37], [Math.PI / 2, 0, 0])
      }
      break
    case 'S':
      counter(g, C.stone)
      M(g, box(0.74, 0.02, 0.6), S('#5fa8c9'), [0, TOP + 0.01, 0.04])
      for (let i = 0; i < 7; i++) M(g, sph(0.09 + (i % 3) * 0.02, 7, 5), C.white, [Math.sin(i * 2.4) * 0.26, TOP + 0.03, Math.cos(i * 2.4) * 0.2 + 0.04])
      M(g, cyl(0.03, 0.03, 0.4, 7), C.iron, [0, TOP + 0.2, -0.32])
      M(g, cyl(0.03, 0.03, 0.26, 7), C.iron, [0, TOP + 0.38, -0.2], [Math.PI / 2, 0, 0])
      break
    case 'B':
      counter(g)
      M(g, cyl(0.42, 0.34, 0.22, 14), C.tan, [0, TOP + 0.11, 0.02])
      M(g, torus(0.42, 0.04, 6, 18), C.wood, [0, TOP + 0.22, 0.02], [Math.PI / 2, 0, 0])
      break
    case 'R':
      counter(g)
      M(g, box(0.62, 0.05, 0.44), C.cream, [0, TOP + 0.03, 0.08])
      M(g, cone(0.09, 0.44, 9), C.white, [-0.08, TOP + 0.14, 0.02], [0, 0, 1.57])
      M(g, cone(0.07, 0.22, 6), C.leaf, [0.22, TOP + 0.16, 0.02], [0, 0, -1.57])
      M(g, box(0.3, 0.015, 0.08), S('#dfe5ea'), [0.1, TOP + 0.07, 0.22])
      M(g, box(0.14, 0.035, 0.05), C.dark, [-0.12, TOP + 0.07, 0.22])
      break
    case 'K': {
      M(g, box(1, 0.7, 0.9), C.iron, [0, 0.35, 0])
      M(g, box(0.86, 0.06, 0.66), GLOW('#ff7a2a'), [0, 0.71, 0])
      M(g, box(1, 1.25, 0.12), C.coal, [0, 0.62, -0.42])
      for (const x of [-0.46, 0.46]) M(g, box(0.06, 0.5, 0.5), C.iron, [x, 0.92, 0])
      const spit = live(G(g, [0, 1.06, 0.05]))
      M(spit, cyl(0.02, 0.02, 1, 6), S('#dfe5ea'), [0, 0, 0], [0, 0, Math.PI / 2])
      hall.spits[s.n] = spit
      break
    }
    case 'C':
      counter(g, C.cream)
      break
  }
  return g
}

export function buildHall(tent: Tent): Hall {
  const root = new THREE.Group(), { w, h, def } = tent, solid = new THREE.Group()
  const hall: Hall = { root, spits: [], barrels: [], band: [], bulbs: new THREE.Group() }
  root.add(solid)

  const wood = planks()
  wood.wrapS = wood.wrapT = THREE.RepeatWrapping
  wood.repeat.set(w / 5, h / 5)
  const floor = M(root, new THREE.PlaneGeometry(w, h), TEX(wood), [w / 2, 0, h / 2], [-Math.PI / 2, 0, 0])
  floor.castShadow = false
  // Outside it is a September evening on trodden grass.
  M(root, new THREE.PlaneGeometry(w + 60, h + 60), S('#46603a'), [w / 2, -0.06, h / 2], [-Math.PI / 2, 0, 0]).castShadow = false

  const cloth = drape()
  cloth.wrapS = THREE.RepeatWrapping
  cloth.repeat.set(w / 4, 1)
  M(root, box(w, 3.3, 0.3), TEX(cloth), [w / 2, 1.65, 0.55])
  M(solid, box(w + 0.4, 0.22, 0.6), C.wood, [w / 2, 3.35, 0.6])
  garland(solid, 0.6, w - 0.6, 3.15, 0.95)
  for (let x = 2.2; x < w - 1; x += 3.6) {
    const c = heart(1.05, petals[1])
    c.position.set(x, 2.25, 0.8)
    solid.add(c)
  }
  // Sides and front are low, so the view is clear.
  def.map.forEach((row, y) => {
    for (const x of [0, w - 1]) {
      const c = row[x], cx = x ? x + 0.2 : 0.8
      if (y === 0) continue
      if (c === '#') M(solid, box(0.3, 0.75, 1), C.wood, [cx, 0.37, y + 0.5]), M(solid, box(0.4, 0.09, 1), C.pale, [cx, 0.78, y + 0.5])
    }
  })
  M(solid, box(w - 1, 0.5, 0.3), C.wood, [w / 2, 0.25, h - 0.8])
  M(solid, box(w - 0.8, 0.09, 0.4), C.pale, [w / 2, 0.53, h - 0.8])

  // The way out.
  const ys = tent.exits.map((e) => e.y), side = tent.exits[0].x > w / 2 ? 1 : -1, ex = side > 0 ? w - 0.8 : 0.8, mid = (Math.min(...ys) + Math.max(...ys)) / 2
  for (const z of [Math.min(...ys) - 0.5, Math.max(...ys) + 0.5]) M(solid, box(0.22, 2, 0.22), C.white, [ex, 1, z]), M(solid, sph(0.2, 10, 8), C.gold, [ex, 2.1, z])
  M(root, new THREE.PlaneGeometry(1.6, Math.max(...ys) - Math.min(...ys) + 1), S('#c9a26a'), [ex + side * 0.2, 0.012, mid], [-Math.PI / 2, 0, 0]).castShadow = false
  const mat = canvasTex(256, 128, (x) => {
    x.fillStyle = '#a3202b'
    x.fillRect(0, 0, 256, 128)
    x.strokeStyle = '#fbf7ea'
    x.lineWidth = 6
    x.strokeRect(8, 8, 240, 112)
    x.fillStyle = '#fbf7ea'
    x.font = '800 64px "Grenze Gotisch", Georgia, serif'
    x.textAlign = 'center'
    x.fillText('Pfiat di!', 128, 84)
  })
  M(root, new THREE.PlaneGeometry(1.9, 0.95), TEX(mat), [ex - side * 1.05, 0.02, mid], [-Math.PI / 2, 0, 0]).castShadow = false

  for (const s of tent.stations) solid.add(station(s, hall))
  M(root, box(Math.min(9, w * 0.5), 0.8, 0.08), TEX(signTex(def.name, '', '#17417f', 1024, 128)), [w / 2, 2.98, 1.12], [-0.12, 0, 0])

  const runner = TEX(rauten([4, 0.5, 0]))
  for (const b of tent.tables) {
    const t = G(solid, [b.x + 1.5, 0, b.y + 1])
    M(t, box(2.9, 0.07, 0.72), C.pale, [0, TABLE_TOP - 0.035, 0])
    for (const x of [-1.15, 1.15]) M(t, box(0.07, TABLE_TOP - 0.07, 0.6), C.leaf, [x, (TABLE_TOP - 0.07) / 2, 0])
    for (const z of [-0.72, 0.72]) {
      M(t, box(2.9, 0.06, 0.28), C.pale, [0, 0.42, z])
      for (const x of [-1.15, 1.15]) M(t, box(0.06, 0.4, 0.22), C.leaf, [x, 0.2, z])
    }
    M(root, box(2.92, 0.012, 0.24), runner, [b.x + 1.5, TABLE_TOP + 0.004, b.y + 1])
  }

  if (tent.stage) {
    const { x, y, w: sw, h: sh } = tent.stage, cx = x + sw / 2, cz = y + sh / 2
    M(solid, box(sw - 0.1, 0.5, sh - 0.1), C.wood, [cx, 0.25, cz])
    M(solid, box(sw, 0.08, sh), C.pale, [cx, 0.52, cz])
    M(root, box(sw, 0.36, 0.06), TEX(rauten([3, 0.3, 0])), [cx, 0.3, y + sh])
    for (const dx of [-1, 1]) for (const dz of [-1, 1]) M(solid, sph(0.22, 8, 6), C.spruce, [cx + dx * (sw / 2 - 0.2), 0.7, cz + dz * (sh / 2 - 0.2)]), M(solid, sph(0.09, 6, 5), petals[dx + dz + 2], [cx + dx * (sw / 2 - 0.2), 0.92, cz + dz * (sh / 2 - 0.2)])
    hall.band = [0, 1, 2, 3].map((k) => {
      const m = musician(k)
      m.position.set(cx + (k % 2 ? 0.75 : -0.75), 0.56, cz + (k < 2 ? 0.6 : -0.6))
      root.add(m)
      return m
    })
  }
  const lamp = GLOW('#ffd98a')
  for (let x = 1.2; x < w - 0.8; x += 0.9) M(hall.bulbs, sph(0.07, 7, 5), lamp, [x, 3.5 - Math.abs(Math.sin(x * 0.9)) * 0.12, 0.95])
  root.add(bake(hall.bulbs))
  bake(solid)
  return hall
}
