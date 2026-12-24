import * as THREE from 'three'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { MAPS, trackOf } from '../../../game/kart/maps'
import { FENCE, HALF } from '../../../game/kart/track'
import { World } from '../world'
import { LOOKS } from '.'

// Textures are painted on a canvas, which node doesn't have. Nobody looks at them here.
beforeAll(() => {
  const nothing: unknown = new Proxy(() => {}, { get: (_, k) => (k === 'width' ? 100 : nothing), apply: () => nothing, set: () => true })
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => nothing }) })
})

/** Corners, edge middles and centre of every triangle that might be near the road, in world coordinates. */
function* points(root: THREE.Object3D, near: (c: THREE.Vector3, r: number) => boolean) {
  const ball = new THREE.Sphere()
  const mx = new THREE.Matrix4(), [a, b, c] = [0, 1, 2].map(() => new THREE.Vector3())
  const meshes: THREE.Mesh[] = []
  root.traverse((o) => (o as THREE.Mesh).isMesh && meshes.push(o as THREE.Mesh))
  for (const m of meshes) {
    const im = m as THREE.InstancedMesh, { index } = m.geometry, p = m.geometry.attributes.position
    for (let n = 0; n < (im.isInstancedMesh ? im.count : 1); n++) {
      if (im.isInstancedMesh) im.getMatrixAt(n, mx), mx.premultiply(m.matrixWorld)
      else mx.copy(m.matrixWorld)
      if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere()
      ball.copy(m.geometry.boundingSphere!).applyMatrix4(mx)
      if (!near(ball.center, ball.radius)) continue
      for (let i = 0; i < (index?.count ?? p.count); i += 3) {
        ;[a, b, c].forEach((v, q) => v.fromBufferAttribute(p, index ? index.getX(i + q) : i + q).applyMatrix4(mx))
        yield [m, a.clone().add(b).add(c).divideScalar(3)] as const
        for (const [u, v] of [[a, b], [b, c], [c, a]]) yield [m, u.clone()] as const, yield [m, u.clone().add(v).divideScalar(2)] as const
      }
    }
  }
}

describe.each(MAPS.map((m) => [m.id] as const))('scenery of %s', (id) => {
  const track = trackOf(id)
  let world: World
  beforeAll(() => {
    world = new World(track, LOOKS[id], 1)
    while (world.step());
  })

  it('leaves the road free', () => {
    const inTheWay = new Set<string>()
    const close = (c: THREE.Vector3, r: number) => {
      if (r > 60) return true
      const n = track.locate(c.x, c.z), q = track.spotAt(n.s)
      return Math.hypot(q.x - c.x, q.z - c.z) < track.edge(n.s, n.lat) + r
    }
    for (const [m, p] of points(world.site.root, close)) {
      const near = track.locate(p.x, p.z)
      // Where rough land tapers off in a bend, the fence itself is a few metres further on or back.
      const edge = Math.min(...[-5, 0, 5].map((d) => track.edge(near.s + d, near.lat)))
      if (Math.abs(near.lat) > edge - 0.8 || (m.material as THREE.Material).transparent) continue
      const road = track.spotAt(near.s, near.lat)
      if (Math.hypot(road.x - p.x, road.z - p.z) > 2) continue
      // Up to the lens of the camera; flags, arches and roofs may hang above.
      const deck = Math.max(...[-1, 0, 1].map((d) => track.rampAt(near.s + d))) - track.rampAt(near.s), up = p.y - road.y - deck
      if (up > (Math.abs(near.lat) > HALF - 0.3 && Math.abs(near.lat) < FENCE ? 0.75 : 0.5) && up < 4.4) inTheWay.add(`lap ${(near.s / track.len).toFixed(2)}, lat ${near.lat.toFixed(0)}, ${up.toFixed(1)} m up, ${m.geometry.attributes.position.count} corners`)
    }
    expect([...inTheWay].slice(0, 8), 'something stands on the road').toEqual([])
  })
  it('stays light enough for a phone', () => {
    let triangles = 0, meshes = 0
    world.root.traverse((o) => {
      const m = o as THREE.InstancedMesh
      if (!m.isMesh) return
      expect(Object.keys(m.geometry.attributes), m.type).toContain('position')
      meshes++
      triangles += ((m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3) * (m.isInstancedMesh ? m.count : 1)
    })
    // Of the whole map. Only what the camera sees is drawn, about a quarter.
    expect(triangles).toBeLessThan(330_000)
    expect(meshes).toBeLessThan(700)
  })
})
