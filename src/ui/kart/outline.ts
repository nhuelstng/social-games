import type { Track } from '../../game/kart/track'

/** A course from above, in a square of 200. */
export interface Outline {
  at(x: number, z: number): [number, number]
  /** The course as an SVG path, and the finish line as another. */
  path: string
  finish: string
  /** How thick to draw it, out of 1: thinner where side roads run close by. */
  thick: number
  picture(): HTMLCanvasElement
}
const known = new Map<Track, Outline>()
export function outline(t: Track): Outline {
  const old = known.get(t)
  if (old) return old
  const pts = Array.from({ length: 120 }, (_, i) => t.at(i / 120)), xs = pts.map((p) => p.x), zs = pts.map((p) => p.z)
  const x0 = Math.min(...xs), z0 = Math.min(...zs), k = 172 / Math.max(Math.max(...xs) - x0, Math.max(...zs) - z0)
  const ox = (200 - (Math.max(...xs) - x0) * k) / 2, oz = (200 - (Math.max(...zs) - z0) * k) / 2
  // Seen from above with +x to the left, so right turns bend right on the map too.
  const at = (x: number, z: number): [number, number] => [200 - ((x - x0) * k + ox), 200 - ((z - z0) * k + oz)]
  const line = (list: { x: number; z: number }[]) => 'M' + list.map((p) => at(p.x, p.z).map((c) => c.toFixed(1)).join(' ')).join('L')
  // Side roads are part of the picture too.
  const forks = (t.def.forks ?? []).map((f) => line(Array.from({ length: 25 }, (_, i) => t.at(f.from + ((f.to - f.from) * i) / 24, f.side * (t.branchAt((f.from + ((f.to - f.from) * Math.min(23.9, Math.max(0.1, i))) / 24) * t.len, f.side)?.mid ?? 0)))))
  const path = line(pts) + 'Z' + forks.join(''), finish = line([t.at(0, -9), t.at(0, 9)])
  const thick = forks.length ? 0.5 : 1
  let drawn: HTMLCanvasElement | null = null
  const picture = () => {
    if (drawn) return drawn
    drawn = document.createElement('canvas')
    drawn.width = drawn.height = 200
    const x = drawn.getContext('2d')!
    x.lineJoin = 'round'
    for (const [d, w, c] of [[path, 17 / thick ** 0.4, '#12305c'], [path, 10, '#fbfaf2'], [finish, 6, '#2b78c5']] as const) {
      x.lineWidth = d === finish ? w : w * thick
      x.strokeStyle = c
      x.stroke(new Path2D(d))
    }
    return drawn
  }
  const o = { at, path, finish, thick, picture }
  known.set(t, o)
  return o
}
