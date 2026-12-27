// The land: one mesh for the ground with mountains and riverbeds, water, and everything
// that lies around for looks only. Tiles are one metre; the ground people walk on is flat,
// so the simulation needs to know nothing about heights.
import * as THREE from 'three'
import { FORD, GRASS, type Land, ROCK, WATER } from '../../game/bavaria/land'
import { bake, box, cone, cyl, G, L, M, rng, S, scatter, sph, type Spot3 } from '../kart/kit'
import { C, petals } from '../kart/palette'

const GREEN = ['#7fae4b', '#8dba55', '#74a245'], STONE = ['#8f989f', '#a3aab0', '#7d868d'], SNOW = '#f7fbff', SAND = '#c9b98a', BED = '#5f8f8a', DRY = '#b7a878'

/** `paint`: a colour of its own for some tiles. */
export function buildGround(land: Pick<Land, 'n' | 'tiles'> & { nodes: unknown[] }, low: boolean, paint?: (x: number, y: number) => string | null): THREE.Group {
  const root = new THREE.Group(), { n, tiles } = land, rnd = rng(land.nodes.length * 7919 + 13), EDGE = 26
  const tile = (x: number, y: number) => tiles[Math.max(0, Math.min(n - 1, y)) * n + Math.max(0, Math.min(n - 1, x))]
  // How deep inside rock or water a corner is: 0 on open ground.
  const deep = (kind: number[]) => {
    const w = n + 1, d = new Float32Array(w * w).fill(9)
    for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) for (const [i, j] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) if (!kind.includes(tile(x + i, y + j))) d[y * w + x] = 0
    for (let k = 0; k < 8; k++) for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) for (const [i, j, c] of [[-1, 0, 1], [1, 0, 1], [0, -1, 1], [0, 1, 1], [-1, -1, 1.4], [1, 1, 1.4], [1, -1, 1.4], [-1, 1, 1.4]]) {
      const a = x + i, b = y + j
      if (a >= 0 && b >= 0 && a < w && b < w) d[y * w + x] = Math.min(d[y * w + x], d[b * w + a] + c)
    }
    return d
  }
  const rock = deep([ROCK]), wet = deep([WATER, FORD])
  const bumps = Float32Array.from({ length: (n + 1) ** 2 }, () => rnd())
  const pos: number[] = [], col: number[] = [], idx: number[] = [], c = new THREE.Color(), size = n + 1 + EDGE * 2
  // The ground goes on beyond the map, up into hills: no edge of the world.
  for (let y = -EDGE; y <= n + EDGE; y++) for (let x = -EDGE; x <= n + EDGE; x++) {
    const ix = Math.max(0, Math.min(n, x)), iy = Math.max(0, Math.min(n, y)), q = iy * (n + 1) + ix, out = Math.max(ix - x, x - ix, iy - y, y - iy, 0), b = bumps[q]
    const wave = Math.sin(x * 0.31 + 1) * Math.cos(y * 0.27) + Math.sin((x + y) * 0.13)
    let h = 0
    if (out) h = Math.min(1, out / 9) * (3.2 + wave * 1.7) + (out > 12 ? (out - 12) * 0.45 : 0)
    else if (rock[q]) h = Math.min(7, rock[q] * 1.25) * (0.6 + b * 0.65)
    else if (wet[q]) h = tile(x, y) === FORD || tile(x - 1, y - 1) === FORD ? -0.16 : -0.35 - Math.min(0.5, wet[q] * 0.2)
    pos.push(x, h, y)
    const mix = Math.sin(x * 0.21) * Math.sin(y * 0.17 + 2) + b * 0.5
    if (out) c.set(h > 9 ? STONE[1] : GREEN[mix > 0.3 ? 1 : 2])
    else if (rock[q]) c.set(h > 3.4 ? SNOW : STONE[Math.floor(b * 3)])
    else if (wet[q]) c.set(h > -0.2 ? SAND : BED)
    else c.set(mix > 0.75 ? DRY : GREEN[mix > 0.25 ? 1 : mix < -0.3 ? 2 : 0]).lerp(new THREE.Color(GREEN[1]), mix > 0.75 ? 0.65 : 0)
    const own = paint && !out && paint(ix, iy)
    if (own) c.set(own)
    c.offsetHSL(0, 0, (b - 0.5) * 0.02)
    col.push(c.r, c.g, c.b)
  }
  for (let y = 0; y < size - 1; y++) for (let x = 0; x < size - 1; x++) {
    const a = y * size + x
    if ((x + y) % 2) idx.push(a, a + size, a + 1, a + 1, a + size, a + size + 1)
    else idx.push(a, a + size, a + size + 1, a, a + size + 1, a + 1)
  }
  let g: THREE.BufferGeometry = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  const ground = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true }))
  ground.receiveShadow = true
  root.add(ground)
  const water = new THREE.Mesh(new THREE.PlaneGeometry(n + 2, n + 2), new THREE.MeshLambertMaterial({ color: '#4f9fc4', transparent: true, opacity: 0.8 }))
  water.rotation.x = -Math.PI / 2
  water.position.set(n / 2, -0.1, n / 2)
  root.add(water)

  // ---------- small things ----------
  const spots = (count: number, ok: (x: number, y: number) => boolean, s = 1): Spot3[] => {
    const list: Spot3[] = []
    for (let i = 0; i < count * 6 && list.length < count; i++) {
      const x = 1 + rnd() * (n - 2), y = 1 + rnd() * (n - 2)
      if (ok(Math.floor(x), Math.floor(y))) list.push([x, 0, y, s * (0.7 + rnd() * 0.6), rnd() * 6])
    }
    return list
  }
  const share = low ? 0.4 : 1, grass = (x: number, y: number) => tile(x, y) === GRASS
  const tuft = G()
  for (let i = 0; i < 5; i++) M(tuft, cone(0.025, 0.2, 3), L(i % 2 ? '#6b9a3f' : '#94c05c'), [Math.cos(i * 1.3) * 0.08, 0.08, Math.sin(i * 1.3) * 0.08], [Math.sin(i) * 0.3, 0, Math.cos(i) * 0.3])
  scatter(root, bake(tuft), spots(700 * share, grass), { shadow: false })
  ;[0, 1, 2, 4].forEach((k) => {
    const f = G()
    for (let i = 0; i < 4; i++) M(f, sph(0.04, 5, 4), petals[k], [Math.cos(i * 1.7) * 0.12, 0.1, Math.sin(i * 1.7) * 0.12])
    scatter(root, bake(f), spots(110 * share, grass), { shadow: false })
  })
  const stone = G()
  M(stone, new THREE.IcosahedronGeometry(0.16, 0), L('#a3aab0'), [0, 0.05, 0], [0.4, 0.3, 0], [1.2, 0.7, 1])
  scatter(root, bake(stone), spots(60, grass), { shadow: false })
  const reed = G()
  for (let i = 0; i < 5; i++) M(reed, cyl(0.015, 0.02, 0.6, 3), S('#7f9a4a'), [Math.cos(i * 1.3) * 0.1, 0.2, Math.sin(i * 1.3) * 0.1], [Math.sin(i) * 0.12, 0, Math.cos(i) * 0.12])
  for (const x of [0.05, -0.07]) M(reed, cyl(0.035, 0.035, 0.14, 5), C.brown, [x, 0.52, x])
  const bank = (x: number, y: number) => tile(x, y) === WATER && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => tile(x + i, y + j) === GRASS)
  scatter(root, bake(reed), spots(90, bank), { shadow: false })
  // Stepping stones say where one can cross.
  const step = G()
  M(step, cyl(0.24, 0.28, 0.16, 7), L('#c9ccd0'), [0, -0.09, 0])
  scatter(root, bake(step), spots(140, (x, y) => tile(x, y) === FORD), { shadow: false })
  // Spruces on the hills around.
  const far: Spot3[] = []
  for (let i = 0; i < 420 * share; i++) {
    const side = i % 4, a = -14 + rnd() * (n + 28), b = 3 + rnd() * 13, [x, y] = [[a, -b], [a, n + b], [-b, a], [n + b, a]][side]
    const q = Math.floor(y + EDGE) * size + Math.floor(x + EDGE)
    far.push([x, pos[q * 3 + 1] - 0.15, y, 0.9 + rnd() * 0.6, rnd() * 6])
  }
  scatter(root, tree(0), far, { shadow: false })
  root.traverse((o) => ((o.matrixAutoUpdate = false), o.updateMatrix()))
  return root
}

/** Spruce, beech, and one that has been worked on. */
export function tree(kind: number): THREE.Object3D {
  const o = G()
  if (kind === 1) {
    M(o, cyl(0.07, 0.1, 0.6, 6), C.dark, [0, 0.3, 0])
    for (const [x, y, z, r] of [[0, 1.05, 0, 0.46], [0.24, 0.85, 0.1, 0.3], [-0.24, 0.88, -0.06, 0.31], [0, 0.86, 0.26, 0.28]]) M(o, new THREE.IcosahedronGeometry(r, r > 0.4 ? 1 : 0), L(r > 0.4 ? '#5d9a3d' : '#4d8a35'), [x, y, z])
    return bake(o)
  }
  M(o, cyl(0.07, 0.1, 0.4, 5), C.dark, [0, 0.2, 0])
  M(o, cone(0.52, 0.85, 7), C.spruce, [0, 0.72, 0])
  M(o, cone(0.4, 0.7, 7), C.spruce2, [0, 1.18, 0])
  M(o, cone(0.27, 0.62, 7), C.spruce, [0, 1.58, 0])
  return bake(o)
}
export function mushrooms(): THREE.Object3D {
  const o = G()
  for (const [x, z, r, c] of [[0, 0, 0.17, '#a8541c'], [0.25, 0.16, 0.12, '#c4731f'], [-0.23, 0.18, 0.13, '#8a4a22'], [0.12, -0.25, 0.11, '#e0a83a'], [-0.2, -0.2, 0.1, '#a8541c']] as const) {
    M(o, cyl(r * 0.36, r * 0.46, r * 1.5, 6), C.cream, [x, r * 0.7, z])
    M(o, sph(r, 9, 6), S(c), [x, r * 1.45, z], [0, 0, 0], [1.1, 0.65, 1.1])
  }
  return bake(o)
}
export function saltRock(): THREE.Object3D {
  const o = G()
  for (const [x, y, z, r] of [[0, 0.24, 0, 0.42], [0.26, 0.15, 0.2, 0.26], [-0.27, 0.13, 0.13, 0.24], [0.02, 0.56, -0.06, 0.22]]) M(o, new THREE.IcosahedronGeometry(r, 0), L(r > 0.4 ? '#d3dde3' : '#f1f7fa'), [x, y, z], [x * 5, z * 7, 0.4], [1, 0.95, 1])
  for (const [x, z] of [[0.3, -0.2], [-0.12, 0.34]]) M(o, box(0.13, 0.13, 0.13), S('#ffffff'), [x, 0.12, z], [0.4, x * 9, 0.3])
  return bake(o)
}
export function stump(): THREE.Object3D {
  const o = G()
  M(o, cyl(0.1, 0.13, 0.13, 7), C.dark, [0, 0.06, 0])
  M(o, cyl(0.09, 0.09, 0.015, 7), C.pale, [0, 0.13, 0])
  return bake(o)
}
/** A Marterl: a little roof over a picture, by the side of the way. `team` turns the colour of whoever holds it. */
export function shrine() {
  const body = G(), team = G()
  M(body, cyl(0.42, 0.5, 0.14, 8), C.stone, [0, 0.07, 0])
  M(body, box(0.2, 1.05, 0.2), C.dark, [0, 0.62, 0])
  M(body, box(0.6, 0.62, 0.28), C.white, [0, 1.35, 0])
  M(body, box(0.42, 0.44, 0.02), S('#3f78c9'), [0, 1.36, 0.15])
  M(body, sph(0.08, 7, 5), C.skin, [0, 1.46, 0.16], [0, 0, 0], [1, 1, 0.4]), M(body, cone(0.12, 0.24, 7), C.red, [0, 1.3, 0.16], [0, 0, 0], [1, 1, 0.4])
  for (const s of [-1, 1]) M(team, box(0.52, 0.06, 0.5), S('#ffffff'), [s * 0.2, 1.8, 0.02], [0, 0, -s * 0.6])
  M(body, box(0.04, 0.3, 0.04), C.gold, [0, 2.08, 0]), M(body, box(0.16, 0.04, 0.04), C.gold, [0, 2.12, 0])
  for (let i = 0; i < 5; i++) M(body, sph(0.06, 5, 4), petals[i], [-0.24 + i * 0.12, 1.02, 0.18])
  return { body: bake(body), team: bake(team) }
}
