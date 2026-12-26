// Pictures for the buttons, taken of the same models that walk about on the map.
import * as THREE from 'three'
import { BUILDINGS, type BuildingId, type PeopleId, type UnitId, UNITS } from '../../game/bavaria/catalog'
import { buildHouse } from './houses'
import { FIGURES } from './units'

const SIZE = 132
const shots = new Map<string, string>()
const ears = new Set<() => void>()
export const onPics = (f: () => void) => (ears.add(f), () => void ears.delete(f))
export const picOf = (k: UnitId | BuildingId, people: PeopleId, color: string) => shots.get(`${k}/${people}/${color}`)

/** One after the other between frames, so nothing stutters. */
export function takePics(keys: (UnitId | BuildingId)[], people: PeopleId, color: string): () => void {
  const todo = keys.filter((k) => !picOf(k, people, color))
  let dead = false, r: THREE.WebGLRenderer | null = null
  const next = () => {
    const k = todo.shift()
    if (dead || !k) {
      r?.dispose()
      r?.forceContextLoss()
      return
    }
    try {
      if (!r) {
        r = new THREE.WebGLRenderer({ alpha: true, antialias: true })
        r.setSize(SIZE, SIZE, false)
        r.toneMapping = THREE.NeutralToneMapping
      }
      const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 0.5, 60), sun = new THREE.DirectionalLight('#fff0d0', 2.6), o = new THREE.Group()
      sun.position.set(-3, 5, 4)
      scene.add(new THREE.HemisphereLight('#eef6ff', '#8f9a5e', 1.9), sun, o)
      let tall: number, wide: number, team: THREE.Object3D
      if (Object.hasOwn(BUILDINGS, k)) {
        const h = buildHouse(k as BuildingId, people)
        ;({ tall, team } = h)
        wide = BUILDINGS[k as BuildingId].size
        o.add(h.body, team)
        o.rotation.y = -0.45
      } else {
        const f = FIGURES[k as UnitId]()
        ;({ tall, team } = f)
        wide = f.wide * (UNITS[k as UnitId].cls === 'horse' && k !== 'dackl' ? 3.2 : 2.4)
        o.add(f.body, team)
        for (const l of f.limbs) (l.o.position.set(...l.at), l.arm && (l.o.rotation.x = -0.35), o.add(l.o))
        o.rotation.y = 0.5
      }
      ;(team.children as THREE.Mesh[]).forEach((c) => (c.material = new THREE.MeshLambertMaterial({ color })))
      const span = Math.max(tall * 1.02, wide * 1.3), d = span / 2 / Math.tan((12 * Math.PI) / 180) + wide * 0.4, up = Object.hasOwn(BUILDINGS, k) ? 0.55 : 0.2
      cam.position.set(0, tall * 0.5 + Math.sin(up) * d, Math.cos(up) * d)
      cam.lookAt(0, tall * 0.46, 0)
      r.render(scene, cam)
      shots.set(`${k}/${people}/${color}`, r.domElement.toDataURL('image/png'))
      o.traverse((m) => (m as THREE.Mesh).geometry?.dispose())
      ears.forEach((f) => f())
    } catch {
      dead = true // no graphics: the buttons have names as well
    }
    setTimeout(next, 30)
  }
  setTimeout(next, 200)
  return () => (dead = true)
}
