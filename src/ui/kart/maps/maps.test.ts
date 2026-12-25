import * as THREE from 'three'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { MAPS, trackOf } from '../../../game/kart/maps'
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
    const inTheWay = new Set<string>(), cells = new Map<number, boolean>(), seen = new Set<number>()
    const close = (c: THREE.Vector3, r: number) => {
      if (r > 60) return true
      return track.around(c.x, c.z, 45 + r).some((n) => n.d < track.edge(n.s, n.lat) + r)
    }
    for (const [m, p] of points(world.site.root, close)) {
      if ((m.material as THREE.Material).transparent) continue
      // Most points are nowhere near a road: ask once for every two metres.
      const cx = Math.round(p.x / 2), cz = Math.round(p.z / 2), cell = cx * 100_000 + cz
      if (!cells.has(cell)) cells.set(cell, track.around(cx * 2, cz * 2, 36).some((n) => n.d < track.edge(n.s, n.lat) + 6))
      if (!cells.get(cell)) continue
      // Triangles share their corners.
      const spot = ((Math.round(p.x * 5) + 4000) * 8000 + Math.round(p.z * 5) + 4000) * 2000 + Math.round(p.y * 5) + 500
      if (seen.has(spot)) continue
      seen.add(spot)
      // Where the course crosses itself, both roads have to be free.
      for (const near of track.around(p.x, p.z, 34)) {
        // Where rough land tapers off in a bend, the fence itself is a few metres further on or back.
        const edges = [-5, 0, 5].map((d) => track.laneAt(near.s + d, near.lat)), lo = Math.max(...edges.map((e) => e.lo)), hi = Math.min(...edges.map((e) => e.hi))
        if (near.lat < lo + 0.8 || near.lat > hi - 0.8) continue
        const road = track.spotAt(near.s, near.lat)
        if (Math.hypot(road.x - p.x, road.z - p.z) > 2) continue
        // Up to the lens of the camera; flags, arches and roofs may hang above.
        const deck = Math.max(...[-1, 0, 1].map((d) => track.rampAt(near.s + d, near.lat))) - track.rampAt(near.s, near.lat), up = p.y - road.y - deck, kerb = track.groundAt(near.s, near.lat * 1.04) === 'grass'
        if (up > (kerb ? 0.75 : 0.5) && up < 4.4) inTheWay.add(`lap ${(near.s / track.len).toFixed(3)}, lat ${near.lat.toFixed(1)}, ${up.toFixed(1)} m up, ${m.geometry.attributes.position.count} corners`)
      }
    }
    expect([...inTheWay].slice(0, 8), 'something stands on the road').toEqual([])
  }, 30_000)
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
