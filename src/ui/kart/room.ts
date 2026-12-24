// Four walls and a ceiling for courses that run indoors.
import * as THREE from 'three'
import { canvasTex, TEX } from './kit'
import type { Site } from './world'

type Paint = (x: CanvasRenderingContext2D, w: number, h: number) => void
const R = 306

/** `wall` is painted once per `every` metres, over the full height. */
export function room(site: Site, { height, every, wall, ceiling }: { height: number; every: number; wall: Paint; ceiling: Paint }) {
  const add = (geo: THREE.BufferGeometry, tex: THREE.Texture) => {
    const m = new THREE.Mesh(geo, TEX(tex))
    m.matrixAutoUpdate = true
    site.root.add(m)
    return m
  }
  const paper = canvasTex(1024, 512, wall, [Math.round((R * 2) / every), 1])
  for (let i = 0; i < 4; i++) {
    const m = add(new THREE.PlaneGeometry(R * 2, height + 8), paper), a = (i * Math.PI) / 2
    m.position.set(-Math.sin(a) * R, height / 2 - 4, -Math.cos(a) * R)
    m.rotation.y = a
  }
  const top = add(new THREE.PlaneGeometry(R * 2, R * 2), canvasTex(512, 512, ceiling, [8, 8]))
  top.position.y = height
  top.rotation.x = Math.PI / 2
}

/** Planks of a floor or a table, for `floor.paint` and road surfaces. */
export const boards = (colors: string[], n = 6, gap = 'rgba(40,20,5,.55)'): Paint => (x, w, h) => {
  for (let i = 0; i < n; i++) {
    x.fillStyle = colors[i % colors.length]
    x.fillRect((i * w) / n, 0, w / n + 1, h)
    for (let q = 0; q < 16; q++) {
      x.fillStyle = q % 2 ? 'rgba(60,30,8,.10)' : 'rgba(255,235,200,.10)'
      x.fillRect(((i + ((q * 37) % 100) / 100) * w) / n, (q * h * 0.37) % h, 1.5 + (q % 3), h * (0.2 + (q % 4) * 0.12))
    }
    x.fillStyle = gap
    x.fillRect((i * w) / n, 0, 3, h)
    x.fillRect((i * w) / n, ((i * 0.37) % 1) * h, w / n, 3)
  }
}
/** Tiles, `n` by `n`. */
export const tiles = (colors: string[], n = 4, joint = 'rgba(40,40,50,.45)'): Paint => (x, w, h) => {
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      x.fillStyle = colors[(i + j) % colors.length]
      x.fillRect((i * w) / n, (j * h) / n, w / n + 1, h / n + 1)
    }
  x.fillStyle = joint
  for (let i = 0; i < n; i++) x.fillRect((i * w) / n, 0, 3, h), x.fillRect(0, (i * h) / n, w, 3)
}
