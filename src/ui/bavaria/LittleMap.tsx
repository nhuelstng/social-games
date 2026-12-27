// The whole land in a corner. Tap to look there, right-click to send people there.
import { useEffect, useRef } from 'react'
import { t } from '../../lang'
import type { BattleRuntime } from '../../game/bavaria/battle'
import { BUILDINGS } from '../../game/bavaria/catalog'
import { FORD, ROCK, WATER } from '../../game/bavaria/land'
import type { BattleScene } from './scene'
import { COLORS } from './stage'

/** Pixels per tile. */
const K = 3
export interface MapPainter {
  n: number
  /** One pixel per tile. */
  ground: (data: Uint8ClampedArray) => void
  /** Whatever is on it, `k` pixels per tile. */
  things: (x: CanvasRenderingContext2D, k: number) => void
  corners?: () => { x: number; y: number }[]
}
export function MiniMap({ painter, onGo, onSend }: { painter: MapPainter; onGo: (x: number, y: number) => void; onSend: (x: number, y: number) => void }) {
  const ref = useRef<HTMLCanvasElement>(null), now = useRef(painter), { n } = painter
  now.current = painter
  useEffect(() => {
    const cv = ref.current!, x = cv.getContext('2d')!, base = document.createElement('canvas')
    cv.width = cv.height = n * K
    base.width = base.height = n
    const img = new ImageData(n, n)
    const paint = () => {
      now.current.ground(img.data)
      base.getContext('2d')!.putImageData(img, 0, 0)
      x.imageSmoothingEnabled = false
      x.drawImage(base, 0, 0, n * K, n * K)
      now.current.things(x, K)
      const c = now.current.corners?.()
      if (!c) return
      x.strokeStyle = '#fff'
      x.lineWidth = 3
      x.beginPath()
      c.forEach((p, i) => (i ? x.lineTo(p.x * K, p.y * K) : x.moveTo(p.x * K, p.y * K)))
      x.closePath()
      x.stroke()
    }
    paint()
    const t = setInterval(paint, 200)
    return () => clearInterval(t)
  }, [n])
  const at = (e: React.PointerEvent | React.MouseEvent) => {
    const r = ref.current!.getBoundingClientRect()
    return [((e.clientX - r.left) / r.width) * n, ((e.clientY - r.top) / r.height) * n] as const
  }
  return (
    <canvas
      ref={ref} className="bv-little" role="img" aria-label={t('Map of the land')}
      onPointerDown={(e) => {
        if (e.button === 2) return
        e.currentTarget.setPointerCapture(e.pointerId)
        onGo(...at(e))
      }}
      onPointerMove={(e) => e.buttons & 1 && onGo(...at(e))}
      onContextMenu={(e) => (e.preventDefault(), onSend(...at(e)))}
    />
  )
}
export function square(x: CanvasRenderingContext2D, k: number, a: number, b: number, size: number, color: string) {
  x.fillStyle = '#1c2436'
  x.fillRect(a * k - 1, b * k - 1, size * k + 2, size * k + 2)
  x.fillStyle = color
  x.fillRect(a * k, b * k, size * k, size * k)
}
export function dot(x: CanvasRenderingContext2D, k: number, a: number, b: number, color: string) {
  x.fillStyle = color
  x.fillRect(a * k - 2.5, b * k - 2.5, 5, 5)
}

export function LittleMap({ runtime, scene, onGo, onSend }: { runtime: BattleRuntime; scene: BattleScene | null; onGo: (x: number, y: number) => void; onSend: (x: number, y: number) => void }) {
  const known = () => (scene?.seeing ? runtime.sim!.s.players[runtime.slot]?.seen : null)
  const painter: MapPainter = {
    n: runtime.sim!.land.n,
    ground(data) {
      const sim = runtime.sim!, seen = known(), { tiles, nodes, n } = sim.land
      for (let i = 0; i < n * n; i++) {
        const t = tiles[i], c = seen && !seen[i] ? [168, 184, 194] : t === WATER ? [86, 158, 194] : t === ROCK ? [150, 158, 166] : t === FORD ? [196, 184, 140] : [134, 178, 84], dim = seen && scene?.seeing && seen[i] && !scene.seeing[i] ? 0.68 : 1
        data.set([c[0] * dim, c[1] * dim, c[2] * dim, 255], i * 4)
      }
      nodes.forEach((o, i) => {
        const q = o.y * n + o.x
        if (sim.s.nodes[i] > 0 && (!seen || seen[q])) data.set(o.k === 0 ? [58, 104, 58, 255] : o.k === 1 ? [190, 96, 40, 255] : [246, 250, 252, 255], q * 4)
      })
    },
    things(x, k) {
      const sim = runtime.sim!, seen = known(), { shrines, n } = sim.land
      shrines.forEach((p, i) => {
        if (seen && !seen[p.y * n + p.x]) return
        x.fillStyle = sim.s.shrines[i].own >= 0 ? COLORS[sim.s.shrines[i].own] : '#fff'
        x.strokeStyle = '#1c2436'
        x.lineWidth = 2
        x.beginPath()
        x.arc((p.x + 0.5) * k, (p.y + 0.5) * k, 5, 0, 7)
        x.fill()
        x.stroke()
      })
      for (const b of sim.s.buildings) if (b.k !== 'acker' && (!scene || scene.shows(b))) square(x, k, b.x, b.y, Math.max(2, BUILDINGS[b.k].size), COLORS[b.own])
      for (const u of sim.s.units) if (!scene || scene.visible(u.x, u.y)) dot(x, k, u.x, u.y, COLORS[u.own])
    },
    corners: scene?.corners,
  }
  return <MiniMap painter={painter} onGo={onGo} onSend={onSend} />
}
