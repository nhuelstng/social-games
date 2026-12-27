import { useEffect, useRef } from 'react'
import type { Look } from '../../game/plattln/game'
import { drawDancer, dress, type Pose } from './dancer'

/** A foot and a hand on its way to it: dark on cream, for the menu. 24 units. */
export const SHOE_BADGE = `<svg viewBox="0 0 48 48"><g fill="none" stroke="#2c2318" stroke-linecap="round" stroke-linejoin="round" stroke-width="3">
<path d="M8 27c4 0 6-3 8-7l8 6c4 3 9 4 14 5 3 .6 4 3 4 6H8z" fill="#8a4b2a"/><path d="M8 37h34" stroke-width="4.5"/><path d="m20 24 3-3m1 6 3-3" stroke="#f0dfb4" stroke-width="2"/>
<path d="M16 20V9" stroke-width="7" stroke="#e8dcc0"/><path d="M12 9h8" stroke="#a63a34" stroke-width="4"/>
<path d="m30 17 3-9m3 12 8-6m-5 11 6-1" stroke="#a63a34"/></g></svg>`

/** One dancer who keeps dancing by themselves. */
export function Dancer({ i, look, pose, size = 120, className }: { i: number; look: Look; pose?: Partial<Pose>; size?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const steps = useRef(pose)
  steps.current = pose
  useEffect(() => {
    const c = ref.current!, g = c.getContext('2d')
    if (!g) return
    const dpr = Math.min(3, devicePixelRatio || 1), w = size * 0.72
    c.width = w * dpr
    c.height = size * dpr
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const ROUND = [1, 2, 1, 4, 2, 1, 0, 3]
    let raf = 0
    const draw = (t: number) => {
      const beat = t / 420 + i * 0.13, n = Math.floor(beat), part = beat - n
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      g.clearRect(0, 0, w, size)
      const auto: Pose = still ? { lane: 1, hit: 1, beat: 0 } : { lane: ROUND[(n + i * 3) % 8], hit: Math.max(0, 1 - part * 1.5), beat }
      drawDancer(g, w / 2, size * 0.96, size * 0.84, dress(i, look), { ...auto, ...steps.current })
      if (!still) raf = requestAnimationFrame(draw)
    }
    draw(performance.now())
    return () => cancelAnimationFrame(raf)
  }, [i, look, size])
  return <canvas ref={ref} className={className} style={{ width: size * 0.72, height: size }} aria-hidden />
}
