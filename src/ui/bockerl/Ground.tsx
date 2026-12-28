// The printed sheet under the game: hills and peaks as the old map makers drew them, one
// little heap or summit per point, so the ground one sees is the ground one pays for.
import { memo } from 'react'
import { t } from '../../lang'
import { COLS, EDGES, groundAt, RISE, RIVERS, ROWS, spot, TOWNS } from '../../game/bockerl/land'
import { INK } from './art'

/** Drawing units per step on the map. */
export const U = 40
export const pt = (n: number) => {
  const p = spot(n)
  return { x: p.x * U, y: p.y * U }
}
/** The whole sheet. */
export const SHEET = { x: -0.72 * U, y: 0.3 * U, w: 13.95 * U, h: (ROWS - 1) * RISE * U + 0.62 * U }

const noise = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}
const f = (x: number) => x.toFixed(1)

const heap = (x: number, y: number, r: number) => `M${f(x - r)} ${f(y)}q${f(r * 0.9)} ${f(-r * 1.5)} ${f(r * 2)} 0`
const land = (() => {
  let hills = '', shade = '', faces = '', dark = '', rock = '', hatch = '', trees = ''
  const peak = (x: number, y: number, w: number, h: number, k: number) => {
    const tx = x + (noise(k) - 0.5) * 5, ty = y - h
    faces += `M${f(x - w)} ${f(y)}L${f(tx)} ${f(ty)}L${f(x + w)} ${f(y)}z`
    dark += `M${f(tx)} ${f(ty)}L${f(tx + 2)} ${f(ty + h * 0.35)}L${f(tx - 1)} ${f(ty + h * 0.6)}L${f(x + 2)} ${f(y)}H${f(x + w)}z`
    rock += `M${f(x - w)} ${f(y)}L${f(tx)} ${f(ty)}L${f(x + w)} ${f(y)}M${f(tx)} ${f(ty)}l2 ${f(h * 0.35)}l-3 ${f(h * 0.25)}`
    for (let i = 1; i < 5; i++) {
      const s = i / 5
      hatch += `M${f(tx + (x + w - tx) * s)} ${f(ty + h * s)}l${f(-3 - w * 0.12)} ${f(h * (1 - s) * 0.75 + 1)}`
    }
  }
  for (let n = COLS; n < COLS * ROWS; n++) {
    const g = groundAt(n), { x, y } = pt(n)
    if (g === 'h') {
      for (let i = 0; i < 3; i++) {
        const a = x + (i - 1) * 11 + (noise(n * 9 + i) - 0.5) * 7, b = y + (i % 2 ? -7 : 4) + (noise(n * 5 + i) - 0.5) * 5, r = 6 + noise(n + i * 17) * 2.5
        hills += heap(a, b, r)
        shade += `M${f(a + r * 0.5)} ${f(b - r * 0.55)}l2 ${f(r * 0.5)}m-4.500 ${f(-r * 0.6)}l1.500 ${f(r * 0.6)}`
      }
    }
    if (g === 'm') {
      peak(x - 9, y + 1, 11, 17 + noise(n) * 6, n)
      peak(x + 9, y + 5, 12, 20 + noise(n + 50) * 8, n + 99)
    }
    if (g === '.' && !TOWNS.some((t) => t.at === n) && noise(n * 3) > 0.45) {
      const a = x + 12 + noise(n) * 8, b = y + 12
      for (let i = 0; i < 3; i++) trees += `M${f(a + i * 5)} ${f(b + (i % 2) * 3)}v-3m-2 0l2-5 2 5z`
    }
  }
  return { hills, shade, faces, dark, rock, hatch, trees }
})()
const river = (path: readonly { x: number; y: number }[]) => {
  const p = path.map((q) => ({ x: q.x * U, y: q.y * U }))
  // Smooth through the middles, so the bends look like water.
  let d = `M${f(p[0].x)} ${f(p[0].y)}`
  for (let i = 1; i < p.length - 1; i++) d += `Q${f(p[i].x)} ${f(p[i].y)} ${f((p[i].x + p[i + 1].x) / 2)} ${f((p[i].y + p[i + 1].y) / 2)}`
  return `${d}L${f(p.at(-1)!.x)} ${f(p.at(-1)!.y)}`
}
const WATER = RIVERS.map((r) => ({ name: r.name, d: river(r.path) }))
const DOTS = [...new Set(EDGES.flatMap((e) => [e.a, e.b]))].map(pt).map((p) => `M${f(p.x)} ${f(p.y)}h.01`).join('')
/** Where a river has a name on it: point, turn. */
export const NAMES = [
  ['Danube', 8.15, 3.72, 42], ['Isar', 6.75, 6.62, -52], ['Inn', 8.62, 8.02, -40], ['Lech', 3.72, 7.72, -84], ['Salzach', 10.06, 8.15, 72],
] as const

export const Ground = memo(function Ground() {
  const { x, y, w, h } = SHEET
  return (
    <g>
      <rect x={-900} y={-900} width={2600} height={2600} fill="#e9d9b0" />
      <rect x={x} y={y} width={w} height={h} fill="#f3e7c6" />
      {/* Bohemia and what lies beyond the edge. */}
      <path d={`M${9.75 * U} ${y}L${10.4 * U} ${2 * RISE * U}L${11.6 * U} ${2.55 * RISE * U}L${12.2 * U} ${3.4 * RISE * U}L${x + w} ${4 * RISE * U}V${y}z`} fill="#e4d3a6" />
      <path d={`M${9.75 * U} ${y}L${10.4 * U} ${2 * RISE * U}L${11.6 * U} ${2.55 * RISE * U}L${12.2 * U} ${3.4 * RISE * U}L${x + w} ${4 * RISE * U}`} fill="none" stroke="#b5583f" strokeWidth="2.200" strokeDasharray="9 4 2 4" opacity=".7" />
      <path d={land.trees} fill="#8fa46a" stroke="#6f8550" strokeWidth=".9" opacity=".75" />
      <g fill="#a9cbd1" stroke="#5e8f9c" strokeWidth="1.300">
        <path d={`M${x} ${10.35 * RISE * U}q14 -8 26 4t30 18q6 10 -8 9t-48 -14z`} />
        <path d="M333 401q9-7 17-2t4 10-14 4-7-12z" />
        <path d="M222 376q5-3 5 5t-2 13-6-1 3-17zM242 381q4-3 4 6t-2 12-5-2 3-16z" />
      </g>
      {WATER.map((r) => (
        <g key={r.name} fill="none" strokeLinecap="round">
          <path d={r.d} stroke="#5e8f9c" strokeWidth={r.name === 'Danube' ? 7 : 5.5} />
          <path d={r.d} stroke="#b5d5d8" strokeWidth={r.name === 'Danube' ? 4.4 : 3.2} />
        </g>
      ))}
      <path d={land.hills} fill="#e2cf9a" stroke="#a5854c" strokeWidth="1.200" />
      <path d={land.shade} stroke="#a5854c" strokeWidth=".9" />
      <path d={land.faces} fill="#fbf4e0" />
      <path d={land.dark} fill="#cbb58a" />
      <path d={land.hatch} stroke="#8a6d41" strokeWidth=".9" />
      <path d={land.rock} fill="none" stroke="#6d5330" strokeWidth="1.400" strokeLinejoin="round" />
      {NAMES.map(([name, a, b, turn]) => (
        <text key={name} className="bk-river" transform={`translate(${a * U} ${b * RISE * U}) rotate(${turn})`}>{t(name)}</text>
      ))}
      <text className="bk-country" x={11.75 * U} y={1.75 * RISE * U}>{t('Bohemia')}</text>
      <path d={DOTS} stroke={INK} strokeWidth="4.200" strokeLinecap="round" opacity=".42" />
      <g fill="none" stroke={INK}>
        <rect x={x} y={y} width={w} height={h} strokeWidth="2.500" />
        <rect x={x - 6} y={y - 6} width={w + 12} height={h + 12} strokeWidth="7" strokeDasharray={`${U / 2} ${U / 2}`} stroke="#6d5330" />
        <rect x={x - 10.500} y={y - 10.500} width={w + 21} height={h + 21} strokeWidth="1.500" />
      </g>
    </g>
  )
})
