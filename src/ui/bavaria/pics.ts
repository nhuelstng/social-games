// Pictures for the buttons, taken of the same models that walk about on the map.
import * as THREE from 'three'
import { BUILDINGS, type BuildingId, type PeopleId, type UnitId, UNITS } from '../../game/bavaria/catalog'
import { buildHouse } from './houses'
import { FIGURES, type Figure } from './units'

const SIZE = 132
const shots = new Map<string, string>()
const ears = new Set<() => void>()
export const onPics = (f: () => void) => (ears.add(f), () => void ears.delete(f))
export const shotOf = (key: string) => shots.get(key)
export const picOf = (k: UnitId | BuildingId, people: PeopleId, color: string) => shotOf(`${k}/${people}/${color}`)

export interface Model {
  body: THREE.Object3D
  team: THREE.Object3D
  tall: number
  wide: number
  limbs?: Figure['limbs']
  /** Houses are looked at from further above. */
  house?: boolean
}
/** One after the other between frames, so nothing stutters. */
export function takeShots(jobs: { key: string; make: () => Model }[], color: string): () => void {
  const todo = jobs.filter((j) => !shots.has(j.key))
  let dead = false, r: THREE.WebGLRenderer | null = null
  const next = () => {
    const job = todo.shift()
    if (dead || !job) {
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
      const { body, team, limbs, tall, wide, house } = job.make()
      o.add(body, team)
      for (const l of limbs ?? []) (l.o.position.set(...l.at), l.arm && (l.o.rotation.x = -0.35), o.add(l.o))
      o.rotation.y = house ? -0.45 : 0.5
      ;(team.children as THREE.Mesh[]).forEach((c) => (c.material = new THREE.MeshLambertMaterial({ color })))
      const span = Math.max(tall * 1.02, wide * 1.3), d = span / 2 / Math.tan((12 * Math.PI) / 180) + wide * 0.4, up = house ? 0.55 : 0.2
      cam.position.set(0, tall * 0.5 + Math.sin(up) * d, Math.cos(up) * d)
      cam.lookAt(0, tall * 0.46, 0)
      r.render(scene, cam)
      shots.set(job.key, r.domElement.toDataURL('image/png'))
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
export const takePics = (keys: (UnitId | BuildingId)[], people: PeopleId, color: string) =>
  takeShots(keys.map((k) => ({
    key: `${k}/${people}/${color}`,
    make: () => {
      if (Object.hasOwn(BUILDINGS, k)) return { ...buildHouse(k as BuildingId, people), wide: BUILDINGS[k as BuildingId].size, house: true }
      const f = FIGURES[k as UnitId]()
      return { ...f, wide: f.wide * (UNITS[k as UnitId].cls === 'horse' && k !== 'dackl' ? 3.2 : 2.4) }
    },
  })), color)
