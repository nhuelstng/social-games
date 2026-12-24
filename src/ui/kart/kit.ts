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
        const key = plain ? PAINT[lam.side === THREE.DoubleSide ? 1 : 0] : m.material
        by.set(key, [...(by.get(key) ?? []), m])
      }
      walk(c)
    }
  }
  walk(root)
  for (const [mat, list] of by) {
    const painted = PAINT.includes(mat as THREE.MeshLambertMaterial)
    const parts = list.map((m) => {
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()
      const lam = m.material as THREE.MeshLambertMaterial
      const mx = inv.clone().multiply(m.matrixWorld)
      g.applyMatrix4(mx)
      if (mx.determinant() < 0) flip(g)
      if (painted && lam.flatShading) g.computeVertexNormals()
      return { g, color: lam.color }
    })
    const n = parts.reduce((a, { g }) => a + g.attributes.position.count, 0)
    const out = new THREE.BufferGeometry()
    for (const [k, d] of [['position', 3], ['normal', 3], painted ? ['color', 3] : ['uv', 2]] as [string, number][]) {
      const a = new Float32Array(n * d)
      let i = 0
      for (const { g, color } of parts) {
        const count = g.attributes.position.count
        if (k === 'color') for (let v = 0; v < count; v++) a.set([color.r, color.g, color.b], i + v * 3)
        else if (g.attributes[k]) a.set(g.attributes[k].array as Float32Array, i)
        i += count * d
      }
      out.setAttribute(k, new THREE.BufferAttribute(a, d))
    }
    const m = new THREE.Mesh(out, mat)
    m.castShadow = m.receiveShadow = true
    root.add(m)
  }
  for (const list of by.values()) for (const m of list) m.removeFromParent(), m.geometry.dispose()
  return root
}
/** Mirrored parts come out inside-out; swap two corners of every triangle. */
function flip(g: THREE.BufferGeometry) {
  for (const a of Object.values(g.attributes)) {
    const arr = a.array as Float32Array, d = a.itemSize
    for (let t = 0; t < a.count; t += 3) for (let c = 0; c < d; c++) [arr[(t + 1) * d + c], arr[(t + 2) * d + c]] = [arr[(t + 2) * d + c], arr[(t + 1) * d + c]]
  }
}

export type Spot3 = [x: number, y: number, z: number, scale?: number, yaw?: number]
/** Many copies of one baked model. */
export function scatter(parent: THREE.Object3D, model: THREE.Object3D, spots: Spot3[], shadow = true) {
  bake(model)
  const o = new THREE.Object3D()
  return model.children.map((c) => {
    const m = c as THREE.Mesh
    const im = new THREE.InstancedMesh(m.geometry, m.material, spots.length)
    spots.forEach(([x, y, z, s = 1, yaw = 0], i) => {
      o.position.set(x, y, z)
      o.scale.setScalar(s)
      o.rotation.set(0, yaw, 0)
      o.updateMatrix()
      im.setMatrixAt(i, o.matrix)
    })
    im.castShadow = im.receiveShadow = shadow
    im.computeBoundingSphere()
    parent.add(im)
    return im
  })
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

export function disposeTree(root: THREE.Object3D) {
  root.traverse((o) => {
    const m = o as THREE.Mesh
    m.geometry?.dispose()
  })
}
