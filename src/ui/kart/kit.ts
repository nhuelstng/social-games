// Small modelling helpers on top of three.js. Models are built from many
// primitives and then baked: everything plain-coloured ends up in one mesh with
// vertex colours, so a whole kart costs a handful of draw calls.
import * as THREE from 'three'

export const TAU = Math.PI * 2
export type V = [number, number, number]
export const rng = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647
export const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}

// ---------- materials ----------
const memo = new Map<string, THREE.MeshLambertMaterial>()
const lambert = (color: string, flat: boolean, double: boolean) => {
  const k = `${color}${flat}${double}`
  let m = memo.get(k)
  if (!m) memo.set(k, (m = new THREE.MeshLambertMaterial({ color, flatShading: flat, side: double ? THREE.DoubleSide : THREE.FrontSide })))
  return m
}
/** Faceted and smooth paint. */
export const L = (color: string) => lambert(color, true, false)
export const S = (color: string, double = false) => lambert(color, false, double)
export const GLOW = (color: string) => new THREE.MeshBasicMaterial({ color })
export const TEX = (map: THREE.Texture, o: THREE.MeshLambertMaterialParameters = {}) => new THREE.MeshLambertMaterial({ map, ...o })

/** Like PAINT, for what shines by itself: bulbs, flames, lit windows. */
const SHINE = new THREE.MeshBasicMaterial({ vertexColors: true })
const PAINT = [THREE.FrontSide, THREE.DoubleSide].map((side) => new THREE.MeshLambertMaterial({ vertexColors: true, side }))

// ---------- shapes ----------
export const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d)
export const cyl = (rt: number, rb: number, h: number, n = 14, open = false) => new THREE.CylinderGeometry(rt, rb, h, n, 1, open)
export const sph = (r: number, n = 14, m = 10) => new THREE.SphereGeometry(r, n, m)
export const cone = (r: number, h: number, n = 10) => new THREE.ConeGeometry(r, h, n)
export const torus = (r: number, t: number, n = 6, m = 20, arc = TAU) => new THREE.TorusGeometry(r, t, n, m, arc)
export const lathe = (pts: [number, number][], n = 20) => new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), n)
export const tube = (pts: V[], r: number, n = 24) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), n, r, 7)
export function shape(pts: [number, number][]) {
  const s = new THREE.Shape()
  pts.forEach((p, i) => (i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1])))
  return s
}
export const slab = (s: THREE.Shape, d: number, bevel = 0) =>
  new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 10 })
/** Rounded box centred on the origin. */
export function rbox(w: number, h: number, d: number, r = 0.1) {
  const x = w / 2 - r, y = h / 2 - r, q = Math.min(r, x, y) * 0.9
  const s = new THREE.Shape()
  s.moveTo(-x + q, -y)
  s.lineTo(x - q, -y)
  s.quadraticCurveTo(x, -y, x, -y + q)
  s.lineTo(x, y - q)
  s.quadraticCurveTo(x, y, x - q, y)
  s.lineTo(-x + q, y)
  s.quadraticCurveTo(-x, y, -x, y - q)
  s.lineTo(-x, -y + q)
  s.quadraticCurveTo(-x, -y, -x + q, -y)
  const g = slab(s, d - 2 * r, r)
  g.translate(0, 0, -(d - 2 * r) / 2)
  return g
}

type Mat = THREE.Material
/** Add a mesh to a parent. */
export function M(parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: Mat | Mat[], p: V = [0, 0, 0], r: V = [0, 0, 0], s: V | number = 1) {
  const m = new THREE.Mesh(geo, mat)
  m.position.set(...p)
  m.rotation.set(...r)
  if (typeof s === 'number') m.scale.setScalar(s)
  else m.scale.set(...s)
  m.castShadow = m.receiveShadow = true
  parent.add(m)
  return m
}
export function G(parent?: THREE.Object3D | null, p: V = [0, 0, 0], r: V = [0, 0, 0]) {
  const g = new THREE.Group()
  g.position.set(...p)
  g.rotation.set(...r)
  parent?.add(g)
  return g
}
/** A part that keeps moving after baking (wheels, the steered front, propellers). */
export function live<T extends THREE.Object3D>(o: T): T {
  o.userData.live = true
  return o
}

export function canvasTex(w: number, h: number, draw: (x: CanvasRenderingContext2D, w: number, h: number) => void, repeat?: [number, number]) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d')!, w, h)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(...repeat)
  }
  return t
}

/** Merge a finished model. Parts marked `live` are merged on their own and stay movable. */
export function bake<T extends THREE.Object3D>(root: T): T {
  root.updateMatrixWorld(true)
  const inv = root.matrixWorld.clone().invert()
  const by = new Map<Mat, THREE.Mesh[]>()
  const walk = (o: THREE.Object3D) => {
    for (const c of [...o.children]) {
      if (c.userData.live) {
        bake(c)
        continue
      }
      const m = c as THREE.Mesh
      if (m.isMesh && !Array.isArray(m.material) && !(m as unknown as THREE.InstancedMesh).isInstancedMesh) {
        const lam = m.material as THREE.MeshLambertMaterial
        const plain = lam.isMeshLambertMaterial && !lam.map && !lam.transparent && !lam.vertexColors
        const bulb = (m.material as THREE.MeshBasicMaterial).isMeshBasicMaterial && !lam.map && !lam.transparent && !lam.vertexColors && lam.side === THREE.FrontSide
        const key = plain ? PAINT[lam.side === THREE.DoubleSide ? 1 : 0] : bulb ? SHINE : m.material
        by.set(key, [...(by.get(key) ?? []), m])
      }
      walk(c)
    }
  }
  walk(root)
  for (const [mat, list] of by) {
    const painted = mat === SHINE || PAINT.includes(mat as THREE.MeshLambertMaterial)
    const parts = list.map((m) => {
      const lam = m.material as THREE.MeshLambertMaterial, facets = painted && lam.flatShading
      // Shared corners stay shared; only facets need corners of their own.
      const g = facets && m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()
      const mx = inv.clone().multiply(m.matrixWorld), mirrored = mx.determinant() < 0, count = g.attributes.position.count
      g.applyMatrix4(mx)
      const index = g.index ? g.index.array : Uint32Array.from({ length: count }, (_, i) => i)
      if (mirrored) for (let t = 0; t < index.length; t += 3) [index[t + 1], index[t + 2]] = [index[t + 2], index[t + 1]]
      if (facets) {
        g.setIndex(new THREE.BufferAttribute(index as Uint32Array, 1))
        g.computeVertexNormals()
      }
      return { g, index, count, color: lam.color }
    })
    const n = parts.reduce((a, p) => a + p.count, 0), idx = new (n > 65535 ? Uint32Array : Uint16Array)(parts.reduce((a, p) => a + p.index.length, 0))
    let v0 = 0, i0 = 0
    for (const { index, count } of parts) {
      for (let q = 0; q < index.length; q++) idx[i0 + q] = index[q] + v0
      v0 += count
      i0 += index.length
    }
    const out = new THREE.BufferGeometry()
    out.setIndex(new THREE.BufferAttribute(idx, 1))
    for (const [k, d] of [['position', 3], ['normal', 3], painted ? ['color', 3] : ['uv', 2]] as [string, number][]) {
      const a = new Float32Array(n * d)
      let i = 0
      for (const { g, color, count } of parts) {
        if (g.attributes[k]) a.set(g.attributes[k].array as Float32Array, i)
        else if (k === 'color') for (let v = 0; v < count; v++) color.toArray(a, i + v * 3)
        i += count * d
      }
      out.setAttribute(k, new THREE.BufferAttribute(a, d))
    }
    const m = new THREE.Mesh(out, mat)
    m.castShadow = m.receiveShadow = true
    root.add(m)
  }
  for (const list of by.values()) for (const m of list) m.removeFromParent(), m.geometry.dispose()
  // Groups that only held baked parts have done their job.
  const prune = (o: THREE.Object3D) => {
    for (const c of [...o.children]) if (!c.userData.live) prune(c)
    if (o !== root && !(o as THREE.Mesh).isMesh && !o.children.length) o.removeFromParent()
  }
  prune(root)
  return root
}
/** Snow on everything that faces up. For models that are already baked. */
export function frost(root: THREE.Object3D, color = '#eef4ff') {
  const c = new THREE.Color(color)
  root.traverse((o) => {
    const { normal, color: paint } = (o as THREE.Mesh).geometry?.attributes ?? {}
    if (!normal || !paint || (o as THREE.Mesh).material === SHINE) return
    const a = paint.array as Float32Array
    for (let i = 0; i < normal.count; i++) {
      const w = smooth(0.3, 0.62, normal.getY(i))
      a[i * 3] += (c.r - a[i * 3]) * w
      a[i * 3 + 1] += (c.g - a[i * 3 + 1]) * w
      a[i * 3 + 2] += (c.b - a[i * 3 + 2]) * w
    }
  })
}

const NO_INK = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })
/**
 * One coarse mesh for a whole model: corners closer than `cell` become one. Stands in
 * for the model far away, and close up (after `shadowOnly(true)`) casts its shadow.
 */
export function silhouette(root: THREE.Object3D, cell: number) {
  root.updateMatrixWorld(true)
  const inv = root.matrixWorld.clone().invert(), at = new Map<number, number>(), pos: number[] = [], col: number[] = [], n: number[] = [], idx: number[] = []
  const v = new THREE.Vector3(), c = new THREE.Color()
  root.traverse((o) => {
    const m = o as THREE.Mesh
    if (!m.isMesh || !m.visible) return
    const { position: p, color } = m.geometry.attributes, mx = inv.clone().multiply(m.matrixWorld), index = m.geometry.index
    const ids = Array.from({ length: p.count }, (_, i) => {
      v.fromBufferAttribute(p, i).applyMatrix4(mx)
      if (color) c.fromBufferAttribute(color, i)
      else c.copy((m.material as THREE.MeshLambertMaterial).color)
      const part = (Math.round(c.r * 3) * 4 + Math.round(c.g * 3)) * 4 + Math.round(c.b * 3)
      const key = (((Math.round(v.x / cell) + 128) * 256 + Math.round(v.y / cell) + 128) * 256 + Math.round(v.z / cell) + 128) * 64 + part
      let q = at.get(key)
      if (q === undefined) {
        at.set(key, (q = n.length))
        n.push(0)
        pos.push(0, 0, 0)
        col.push(c.r, c.g, c.b)
      }
      n[q]++
      pos[q * 3] += v.x
      pos[q * 3 + 1] += v.y
      pos[q * 3 + 2] += v.z
      return q
    })
    for (let i = 0; i < (index?.count ?? p.count); i += 3) {
      const [a, b, d] = [0, 1, 2].map((k) => ids[index ? index.getX(i + k) : i + k])
      if (a !== b && b !== d && a !== d) idx.push(a, b, d)
    }
  })
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos.map((x, i) => x / n[Math.floor(i / 3)]), 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  const mesh = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(g, PAINT[1])
  mesh.castShadow = true
  return { mesh, shadowOnly: (on: boolean) => void (mesh.material = on ? NO_INK : PAINT[1]) }
}

/** Seconds, for everything that moves in the shader. */
export const clock = { value: 0 }
/** Paint for instances that hop on the spot, each in its own time. */
const HOPPING = new THREE.MeshLambertMaterial({ vertexColors: true })
HOPPING.onBeforeCompile = (s) => {
  s.uniforms.clock = clock
  s.vertexShader = 'uniform float clock;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\ntransformed.y += abs(sin(clock * 5. + instanceMatrix[3].x * 1.7 + instanceMatrix[3].z)) * .35;\n#endif')
}

export type Spot3 = [x: number, y: number, z: number, scale?: number, yaw?: number]
export interface Scatter {
  shadow?: boolean
  /** Hop on the spot, like people at the fence. */
  hop?: boolean
  /** One colour per spot. */
  colors?: THREE.Color[]
}
/**
 * Many copies of one baked model, in tiles of `CELL` metres: what is behind the camera
 * or out of the sun's reach is skipped a tile at a time.
 */
const CELL = 80
export function scatter(parent: THREE.Object3D, model: THREE.Object3D, spots: Spot3[], { shadow = true, hop = false, colors }: Scatter = {}) {
  const tiles = new Map<string, number[]>()
  spots.forEach(([x, , z], i) => {
    const k = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`
    tiles.set(k, [...(tiles.get(k) ?? []), i])
  })
  const o = new THREE.Object3D()
  return [...tiles.values()].flatMap((list) =>
    model.children.map((c) => {
      const m = c as THREE.Mesh, im = new THREE.InstancedMesh(m.geometry, hop && PAINT.includes(m.material as THREE.MeshLambertMaterial) ? HOPPING : m.material, list.length)
      list.forEach((n, i) => {
        const [x, y, z, s = 1, yaw = 0] = spots[n]
        o.position.set(x, y, z)
        o.scale.setScalar(s)
        o.rotation.set(0, yaw, 0)
        o.updateMatrix()
        im.setMatrixAt(i, o.matrix)
        if (colors) im.setColorAt(i, colors[n])
      })
      im.castShadow = im.receiveShadow = shadow
      im.computeBoundingSphere()
      parent.add(im)
      return im
    }),
  )
}

/** Canvas textures need the web font before they are drawn; after 2.5 s the fallback has to do. */
export const loadFont = () => {
  const id = 'kart-fonts'
  const css = new Promise<void>((done) => {
    if (document.getElementById(id)) return done()
    const l = document.createElement('link')
    l.id = id
    l.rel = 'stylesheet'
    l.href = 'https://fonts.googleapis.com/css2?family=Grenze+Gotisch:wght@600;800&family=Grenze:wght@500;700&display=swap'
    l.onload = l.onerror = () => done()
    document.head.append(l)
  })
  const face = css.then(() => document.fonts.load('800 74px "Grenze Gotisch"', 'Aä1'))
  return Promise.race([face, new Promise((r) => setTimeout(r, 2500))]).then(() => {}, () => {})
}
export const DISPLAY = '"Grenze Gotisch", Georgia, serif'

/**
 * Frees what the graphics card holds; the tree itself stays usable and is uploaded again
 * when drawn. `all` includes materials, which models share: only when the renderer goes too.
 */
export function disposeTree(root: THREE.Object3D, all = false) {
  root.traverse((o) => {
    const m = o as THREE.InstancedMesh
    m.geometry?.dispose()
    if (m.isInstancedMesh) m.dispose()
    for (const x of [m.material ?? []].flat() as THREE.MeshLambertMaterial[]) {
      x.map?.dispose()
      if (all) x.dispose()
    }
  })
}
