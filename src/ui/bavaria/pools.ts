// Drawing many copies of a model with few calls, set anew every frame.
import * as THREE from 'three'

const WHITE = new THREE.Color('#fff')

/** Copies of one baked model; `tint` multiplies a colour in, copy by copy. */
export class Pool {
  readonly ims: THREE.InstancedMesh[]
  private n = 0
  constructor(scene: THREE.Object3D, model: THREE.Object3D, private max: number, private tint = false, shadow = true) {
    const meshes = (model as THREE.Mesh).isMesh ? [model as THREE.Mesh] : (model.children as THREE.Mesh[])
    this.ims = meshes.map((m) => {
      const im = new THREE.InstancedMesh(m.geometry, m.material, max)
      im.frustumCulled = false
      im.castShadow = im.receiveShadow = shadow
      im.renderOrder = m.renderOrder
      if (tint) im.setColorAt(0, WHITE)
      im.count = 0
      scene.add(im)
      return im
    })
  }
  start() {
    this.n = 0
  }
  put(m: THREE.Matrix4, color?: THREE.Color) {
    if (this.n >= this.max) return
    for (const im of this.ims) {
      im.setMatrixAt(this.n, m)
      if (this.tint && color) im.setColorAt(this.n, color)
    }
    this.n++
  }
  done() {
    for (const im of this.ims) {
      im.count = this.n
      im.visible = this.n > 0
      if (!this.n) continue
      im.instanceMatrix.needsUpdate = true
      if (im.instanceColor) im.instanceColor.needsUpdate = true
    }
  }
}

/** Splinters, feathers, snow, foam. */
export class Bits {
  private im: THREE.InstancedMesh
  private a: { x: number; y: number; z: number; vx: number; vy: number; vz: number; s: number; life: number; max: number; g: number }[]
  private i = 0
  private o = new THREE.Object3D()
  private c = new THREE.Color()
  constructor(scene: THREE.Object3D, private n: number) {
    this.im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ flatShading: true }), n)
    this.im.frustumCulled = false
    this.a = Array.from({ length: n }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 0, life: 0, max: 1, g: 0 }))
    for (let i = 0; i < n; i++) this.im.setColorAt(i, WHITE)
    scene.add(this.im)
  }
  add(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, life: number, color: string, g = 9) {
    Object.assign(this.a[this.i], { x, y, z, vx, vy, vz, s: size, life, max: life, g })
    this.im.setColorAt(this.i, this.c.set(color))
    this.im.instanceColor!.needsUpdate = true
    this.i = (this.i + 1) % this.n
  }
  burst(x: number, y: number, z: number, count: number, colors: string[], { speed = 1.6, up = 2, size = 0.06, life = 0.7, g = 9 } = {}) {
    for (let k = 0; k < count; k++) {
      const a = Math.random() * 6.3, v = speed * (0.4 + Math.random() * 0.6)
      this.add(x, y, z, Math.sin(a) * v, up * (0.5 + Math.random() * 0.7), Math.cos(a) * v, size * (0.6 + Math.random() * 0.8), life, colors[k % colors.length], g)
    }
  }
  step(dt: number) {
    let most = 0
    this.a.forEach((p, i) => {
      if (p.life > 0) {
        p.life -= dt
        p.vy -= p.g * dt
        p.x += p.vx * dt
        p.y = Math.max(0.03, p.y + p.vy * dt)
        p.z += p.vz * dt
        most = i + 1
      }
      this.o.position.set(p.x, p.y, p.z)
      this.o.scale.setScalar(p.life > 0 ? p.s * Math.min(1, (p.life / p.max) * 2) : 0)
      this.o.updateMatrix()
      this.im.setMatrixAt(i, this.o.matrix)
    })
    this.im.count = most
    this.im.visible = most > 0
    this.im.instanceMatrix.needsUpdate = true
  }
}
