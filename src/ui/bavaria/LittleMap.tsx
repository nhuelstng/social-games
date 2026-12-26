// The whole land in a corner. Tap to look there, right-click to send people there.
import { useEffect, useRef } from 'react'
import type { BattleRuntime } from '../../game/bavaria/battle'
import { BUILDINGS } from '../../game/bavaria/catalog'
import { FORD, ROCK, WATER } from '../../game/bavaria/land'
import { type BattleScene, COLORS } from './scene'

export function LittleMap({ runtime, scene, onGo, onSend }: { runtime: BattleRuntime; scene: BattleScene | null; onGo: (x: number, y: number) => void; onSend: (x: number, y: number) => void }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const { n } = runtime.sim!.land
  useEffect(() => {
    const cv = ref.current!, x = cv.getContext('2d')!, base = document.createElement('canvas'), k = 3
    cv.width = cv.height = n * k
    base.width = base.height = n
    const img = new ImageData(n, n)
    const paint = () => {
      const sim = runtime.sim
      if (!sim) return
      const known = scene?.seeing ? sim.s.players[runtime.slot]?.seen : null, { tiles, nodes, shrines } = sim.land
      for (let i = 0; i < n * n; i++) {
        const t = tiles[i], c = known && !known[i] ? [168, 184, 194] : t === WATER ? [86, 158, 194] : t === ROCK ? [150, 158, 166] : t === FORD ? [196, 184, 140] : [134, 178, 84], dim = known && scene?.seeing && known[i] && !scene.seeing[i] ? 0.68 : 1
        img.data.set([c[0] * dim, c[1] * dim, c[2] * dim, 255], i * 4)
      }
      nodes.forEach((o, i) => {
        const q = o.y * n + o.x
        if (sim.s.nodes[i] > 0 && (!known || known[q])) img.data.set(o.k === 0 ? [58, 104, 58, 255] : o.k === 1 ? [190, 96, 40, 255] : [246, 250, 252, 255], q * 4)
      })
      base.getContext('2d')!.putImageData(img, 0, 0)
      x.imageSmoothingEnabled = false
      x.drawImage(base, 0, 0, n * k, n * k)
      shrines.forEach((p, i) => {
        if (known && !known[p.y * n + p.x]) return
        x.fillStyle = sim.s.shrines[i].own >= 0 ? COLORS[sim.s.shrines[i].own] : '#fff'
        x.strokeStyle = '#1c2436'
        x.lineWidth = 2
        x.beginPath()
        x.arc((p.x + 0.5) * k, (p.y + 0.5) * k, 5, 0, 7)
        x.fill()
        x.stroke()
      })
      for (const b of sim.s.buildings) if (b.k !== 'acker' && (!scene || scene.shows(b))) {
        const s = Math.max(2, BUILDINGS[b.k].size) * k
        x.fillStyle = '#1c2436'
        x.fillRect(b.x * k - 1, b.y * k - 1, s + 2, s + 2)
        x.fillStyle = COLORS[b.own]
        x.fillRect(b.x * k, b.y * k, s, s)
      }
      for (const u of sim.s.units) if (!scene || scene.visible(u.x, u.y)) {
        x.fillStyle = COLORS[u.own]
        x.fillRect(u.x * k - 2.5, u.y * k - 2.5, 5, 5)
      }
      if (scene) {
        x.strokeStyle = '#fff'
        x.lineWidth = 3
        x.beginPath()
        scene.corners().forEach((p, i) => (i ? x.lineTo(p.x * k, p.y * k) : x.moveTo(p.x * k, p.y * k)))
        x.closePath()
        x.stroke()
      }
    }
    paint()
    const t = setInterval(paint, 200)
    return () => clearInterval(t)
  }, [runtime, scene, n])
  const at = (e: React.PointerEvent | React.MouseEvent) => {
    const r = ref.current!.getBoundingClientRect()
    return [((e.clientX - r.left) / r.width) * n, ((e.clientY - r.top) / r.height) * n] as const
  }
  return (
    <canvas
      ref={ref} className="bv-little" role="img" aria-label="Map of the land"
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
