import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { bake, box, frost, G, GLOW, L, live, M, S, scatter, silhouette, sph } from './kit'

const meshes = (o: THREE.Object3D) => o.children.filter((c) => (c as THREE.Mesh).isMesh) as THREE.Mesh[]
const colors = (m: THREE.Mesh) => new Set(Array.from({ length: m.geometry.attributes.color.count }, (_, i) => new THREE.Color().fromBufferAttribute(m.geometry.attributes.color as THREE.BufferAttribute, i).getHexString()))
const model = () => {
  const g = G()
  M(G(g, [0, 2, 0]), sph(1), S('#ff0000'))
  M(g, box(1, 1, 1), L('#00ff00'), [3, 0, 0], [0, 0, 0], [-1, 1, 1])
  return g
}

describe('modelling kit', () => {
  it('bakes a model into one painted mesh and leaves no empty groups', () => {
    const g = bake(model())
    expect(g.children).toHaveLength(1)
    expect(colors(meshes(g)[0])).toEqual(new Set(['ff0000', '00ff00']))
  })
  it('bakes everything that shines into one more', () => {
    const g = model()
    for (const c of ['#111111', '#222222', '#333333']) M(g, sph(0.1), GLOW(c))
    expect(bake(g).children).toHaveLength(2)
  })
  it('keeps colours when something is baked twice', () => expect(colors(meshes(bake(bake(model())))[0]).size).toBe(2))
  it('turns mirrored parts the right way out', () => {
    const g = G()
    M(g, box(1, 1, 1), S('#fff'), [0, 0, 0], [0, 0, 0], [-1, 1, 1])
    const { attributes: { position: p, normal: n }, index } = meshes(bake(g))[0].geometry, [a, b, c, q] = [0, 1, 2, 3].map(() => new THREE.Vector3())
    for (let i = 0; i < index!.count; i += 3) {
      ;[a, b, c].forEach((v, k) => v.fromBufferAttribute(p, index!.getX(i + k)))
      const face = b.clone().sub(a).cross(c.clone().sub(a))
      expect(face.dot(a)).toBeGreaterThan(0)
      expect(face.dot(q.fromBufferAttribute(n, index!.getX(i)))).toBeGreaterThan(0)
    }
  })
  it('leaves live parts movable', () => {
    const g = model(), wheel = live(G(g))
    M(wheel, sph(1), S('#0000ff'))
    bake(g)
    expect(g.children).toContain(wheel)
    expect(wheel.children).toHaveLength(1)
  })
  it('puts every copy in exactly one tile', () => {
    const list = scatter(G(), bake(model()), Array.from({ length: 50 }, (_, i) => [i * 9 - 200, 0, i * -7]))
    expect(list.length).toBeGreaterThan(5)
    expect(list.reduce((n, m) => n + m.count, 0)).toBe(50)
  })
  it('silhouettes are much smaller and the same size', () => {
    const g = bake(model()), { mesh } = silhouette(g, 0.4), size = (o: THREE.Object3D) => new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3())
    expect(mesh.geometry.index!.count).toBeLessThan(meshes(g)[0].geometry.index!.count * 0.6)
    expect(size(mesh).distanceTo(size(g))).toBeLessThan(0.6)
  })
  it('lays snow on top only', () => {
    const g = G()
    M(g, box(1, 1, 1), S('#ff0000'))
    frost(bake(g), '#ffffff')
    const { color, normal } = meshes(g)[0].geometry.attributes
    for (let i = 0; i < color.count; i++) expect(color.getY(i)).toBe(normal.getY(i) > 0.5 ? 1 : 0)
  })
})
