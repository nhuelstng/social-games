// What comes down on marked spots (`strike`), standing on the origin.
import * as THREE from 'three'
import { cyl, G, GLOW, L, M, rng, sph } from './kit'

/** Lightning, 26 m high, with two branches. */
export function bolt(color: string) {
  const g = G(), r = rng(17), hot = GLOW('#ffffff'), glow = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.5, depthWrite: false })
  const line = (x: number, y: number, z: number, down: number, wide: number) => {
    while (y > down) {
      const nx = down ? x + (r() - 0.35) * 3 : y < 4 ? 0 : x * 0.75 + (r() - 0.5) * 3.4, nz = z * 0.75 + (r() - 0.5) * 2, ny = Math.max(down, y - 2.4 - r() * 1.6)
      const a = new THREE.Vector3(x, y, z), b = new THREE.Vector3(nx, ny, nz), way = b.clone().sub(a), mid = a.clone().add(b).multiplyScalar(0.5)
      for (const [w, m] of [[wide, hot], [wide * 3, glow]] as const) {
        const c = M(g, cyl(w, w, way.length() + w, 5), m, mid.toArray())
        c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize())
        c.castShadow = false
      }
      ;[x, y, z] = [nx, ny, nz]
    }
  }
  line(3, 26, 0, 0, 0.17)
  line(1.6, 17, 0.4, 9, 0.09)
  line(0.4, 11, -0.4, 5, 0.07)
  return g
}
/** A heap of snow or stones, `r` metres around. */
export function lump(color: string, r: number) {
  const g = G(), q = rng(23), paint = [0, 0.1, 0.2].map((d) => L(new THREE.Color(color).lerp(new THREE.Color('#33343c'), d).getStyle()))
  M(g, new THREE.DodecahedronGeometry(r * 0.75), paint[0], [0, r * 0.55, 0], [0.3, 0.5, 0])
  for (let i = 0; i < 9; i++) {
    const a = i * 0.7, d = r * (0.6 + q() * 0.5), s = r * (0.2 + q() * 0.25)
    M(g, i % 3 ? new THREE.DodecahedronGeometry(s) : sph(s, 7, 5), paint[i % 3], [Math.cos(a) * d, s * 0.7, Math.sin(a) * d], [q() * 3, q() * 3, 0])
  }
  return g
}
