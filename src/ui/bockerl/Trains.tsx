// The little trains, on their own sheet above the map so that only they are redrawn. Where
// a train is follows from the clock alone; a reload finds it exactly where it was.
import { useEffect, useRef } from 'react'
import { EDGES } from '../../game/bockerl/land'
import type { Good } from '../../game/bockerl/rules'
import { COLOURS, GoodMark, Loco, Wagon } from './art'
import { pt } from './Ground'

export interface Ride {
  key: string
  seat: number
  /** Points of the map, in travelling order. */
  points: number[]
  /** Host time. It waits before and after. */
  from: number
  to: number
  /** Back and forth for good. */
  loop?: boolean
  /** Turns back at this share of the way. */
  back?: number
  good?: Good
  king?: boolean
  /** Beside the track, for races: 0 on it, 1 a train's height further down. */
  lane?: number
  size?: number
}
/** Sections in travelling order, from a point, as points. */
export function points(path: number[], from: number): number[] {
  const out = [from]
  for (const e of path) out.push(EDGES[e].a === out[out.length - 1] ? EDGES[e].b : EDGES[e].a)
  return out
}

interface Rail {
  p: { x: number; y: number }[]
  at: number[]
  len: number
}
function rail(points: number[]): Rail {
  const p = points.map(pt), at = [0]
  for (let i = 1; i < p.length; i++) at.push(at[i - 1] + Math.hypot(p[i].x - p[i - 1].x, p[i].y - p[i - 1].y))
  return { p, at, len: at[at.length - 1] }
}
function along(r: Rail, s: number) {
  const d = Math.min(r.len, Math.max(0, s))
  let i = 1
  while (i < r.at.length - 1 && r.at[i] < d) i++
  const a = r.p[i - 1], b = r.p[i] ?? a, k = (d - r.at[i - 1]) / Math.max(0.01, r.at[i] - r.at[i - 1])
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, dx: b.x - a.x, dy: b.y - a.y }
}

const SMOKE = 5
export function Trains({ rides, offset }: { rides: Ride[]; offset: number }) {
  const root = useRef<SVGGElement>(null)
  const live = useRef({ rides, offset })
  live.current = { rides, offset }
  const still = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

  useEffect(() => {
    let id = 0
    const rails = new Map<string, Rail>()
    const draw = () => {
      const now = Date.now() + live.current.offset
      live.current.rides.forEach((ride, n) => {
        const g = root.current?.children[n] as SVGGElement | undefined
        if (!g) return
        const name = ride.points.join()
        let r = rails.get(name)
        if (!r) rails.set(name, (r = rail(ride.points)))
        const size = ride.size ?? 1, length = 24 * size
        let k = (now - ride.from) / Math.max(1, ride.to - ride.from), forward = true
        if (ride.loop) {
          const turn = ((k % 2) + 2) % 2
          forward = turn < 1
          k = forward ? turn : 2 - turn
        } else if (ride.back) {
          k = Math.min(1, Math.max(0, k)) * 2 * ride.back
          forward = k < ride.back
          if (!forward) k = 2 * ride.back - k
        }
        k = Math.min(1, Math.max(0, still && ride.loop ? 0.5 : k))
        g.style.opacity = now < ride.from - 400 && !ride.loop ? '0' : '1'
        const dir = forward ? 1 : -1, room = Math.max(0, r.len - length), side = (ride.lane ?? 0) * 19
        // The wagon stays on the track as well, behind the engine.
        const s = forward ? r.len - room + k * room : k * room, moving = !still && k > 0 && k < 1
        for (let c = 0; c < 2; c++) {
          const part = g.children[c + 1] as SVGGElement | undefined
          if (!part) continue
          const q = along(r, s - dir * c * length), x = q.dx * dir, y = q.dy * dir
          const flip = x < -0.01 ? -1 : 1, tilt = Math.max(-32, Math.min(32, (Math.atan2(y, Math.abs(x)) * 180) / Math.PI))
          const hop = moving ? Math.sin(now / 45 + c) * 0.35 : 0
          part.setAttribute('transform', `translate(${q.x.toFixed(1)} ${(q.y + 1 + hop + side).toFixed(1)}) scale(${flip * size} ${size}) rotate(${tilt.toFixed(1)})`)
        }
        const smoke = g.children[0]
        for (let i = 0; i < SMOKE; i++) {
          const c = smoke.children[i] as SVGCircleElement, age = (now / 900 + i / SMOKE) % 1
          const q = along(r, s - dir * age * 30 * size)
          c.setAttribute('cx', (q.x + (q.dx * dir > 0 ? 8 : -8) * size).toFixed(1))
          c.setAttribute('cy', (q.y + side - (18 + age * 16) * size).toFixed(1))
          c.setAttribute('r', ((2 + age * 5) * size).toFixed(1))
          c.setAttribute('opacity', moving ? ((1 - age) * 0.85).toFixed(2) : '0')
        }
      })
      if (!still) id = requestAnimationFrame(draw)
    }
    if (!still) id = requestAnimationFrame(draw)
    const slow = still ? setInterval(draw, 300) : 0
    return () => {
      cancelAnimationFrame(id)
      clearInterval(slow)
    }
  }, [still])

  return (
    <g ref={root}>
      {rides.map((r) => (
        <g key={r.key} style={{ opacity: 0 }}>
          <g fill="#fffdf4" stroke="#b9ab8b" strokeWidth=".6">{Array.from({ length: SMOKE }, (_, i) => <circle key={i} r="0" />)}</g>
          <g><Loco colour={COLOURS[r.seat]} king={r.king} /></g>
          <g>
            <Wagon colour={COLOURS[r.seat]}>{r.good && <g transform="translate(0 -13)"><GoodMark good={r.good} scale={0.62} /></g>}</Wagon>
          </g>
        </g>
      ))}
    </g>
  )
}
