// Glasses, Bierfuizl with pencil strokes, and the table they lie on.
import type { ReactNode } from 'react'
import type { Glass as Kind } from '../../game/hock/game'

/** One pencil per seat. Dark enough for cream paper. */
export const PENCILS = ['#b3361f', '#1f5c94', '#3c7430', '#8a3c84', '#a8610c', '#0f7070', '#5b4bb0', '#a32a5c', '#5e6a16', '#28408a', '#7a4020', '#44525e']
export const pencil = (seat: number) => PENCILS[seat % PENCILS.length]

const MUG = 'M14 12H42L40 58Q28 62 16 58Z'
const TULIP = 'M19 6Q15 24 21 42Q23 52 20 58Q28 61 36 58Q33 52 35 42Q41 24 37 6Z'
const TUMBLER = 'M15 12H41L38 58Q28 61 18 58Z'
const WINE = 'M16 8Q14 34 28 36Q42 34 40 8Z'
/** Outline, drink and foam of each. */
const SHAPE: Record<Kind, { body: string; drink: string; foam?: string; top: number; low: number; extra?: ReactNode }> = {
  helles: { body: MUG, drink: '#eda51f', foam: '#fffaf0', top: 14, low: 60, extra: <path d="M41 21H48Q53 21 52.500 27L51 41Q50 47 44 47H40.500" fill="none" stroke="#dfeaec" strokeWidth="4" /> },
  weissbier: { body: TULIP, drink: '#d98f2b', foam: '#fffaf0', top: 10, low: 60 },
  radler: { body: MUG, drink: '#f6d355', foam: '#fffdf2', top: 14, low: 60, extra: <path d="M41 21H48Q53 21 52.500 27L51 41Q50 47 44 47H40.500" fill="none" stroke="#dfeaec" strokeWidth="4" /> },
  wein: { body: WINE, drink: '#8d1f3f', top: 14, low: 36, extra: <path d="M28 36V56M18 58.500H38" fill="none" stroke="#dfeaec" strokeWidth="3.500" strokeLinecap="round" /> },
  spezi: { body: TUMBLER, drink: '#5a2c14', top: 15, low: 60, extra: <path d="M33 14L38 0" stroke="#d8452e" strokeWidth="3" /> },
  wasser: { body: TUMBLER, drink: '#9fd3e6', top: 15, low: 60 },
}

/** `level` 0…1: how much is left in it. */
export function Glass({ kind, level = 1, size = 40, seat = 0 }: { kind: Kind; level?: number; size?: number; seat?: number | string }) {
  const g = SHAPE[kind], y = g.top + (g.low - g.top) * (1 - level) * 0.8, id = `hk-${kind}-${seat}`
  return (
    <svg className="hk-glass" viewBox="0 0 56 64" width={size * 0.875} height={size} aria-hidden>
      <clipPath id={id}><path d={g.body} /></clipPath>
      {g.extra}
      <path d={g.body} fill="#f3f7f5" fillOpacity="0.75" />
      <g clipPath={`url(#${id})`}>
        <g className="hk-drink" style={{ transform: `translateY(${y}px)` }}>
          <rect width="56" height="64" fill={g.drink} />
          {g.foam ? <path d="M0 -4Q7 -9 14 -4T28 -4T42 -4T56 -4V4H0Z" fill={g.foam} /> : <rect width="56" height="2" fill="#fff" opacity="0.5" />}
        </g>
        <path d="M20 4V60" stroke="#fff" strokeWidth="3" opacity="0.4" />
      </g>
      <path d={g.body} fill="none" stroke="#7d6a55" strokeWidth="1.600" />
    </svg>
  )
}

/** Where stroke `i` is on the mat: in bundles of five around the rim, the fifth across. */
function stroke(i: number): string {
  const bundle = Math.floor(i / 5), at = i % 5, turn = -90 + bundle * 32
  const p = (deg: number, r: number) => `${(100 + r * Math.cos((deg * Math.PI) / 180)).toFixed(1)} ${(100 + r * Math.sin((deg * Math.PI) / 180)).toFixed(1)}`
  // Drawn by hand: never quite straight, never quite the same length.
  const wobble = ((i * 37) % 7) / 4 - 0.8
  if (at === 4) return `M${p(turn - 5, 73)}L${p(turn + 23, 88)}`
  return `M${p(turn + at * 6 + wobble, 70 + wobble)}L${p(turn + at * 6 - wobble * 0.6, 91 - wobble)}`
}
const FULL = 55

/** Somebody's mat. The last `fresh` strokes are being drawn right now. */
export function Mat({ seat, strokes, fresh = 0, children }: { seat: number; strokes: number; fresh?: number; children?: ReactNode }) {
  const color = pencil(seat), shown = Math.min(FULL, strokes)
  return (
    <span className="hk-mat" style={{ rotate: `${((seat * 7) % 11) - 5}deg` }}>
      <svg viewBox="0 0 200 200" aria-hidden>
        <circle cx="100" cy="100" r="58" fill="none" stroke={color} strokeWidth="9" />
        <circle cx="100" cy="100" r="50" fill="none" stroke={color} strokeWidth="1.500" />
        {Array.from({ length: shown }, (_, i) => {
          const nth = i - (shown - fresh)
          return <path key={i} d={stroke(i)} className={nth >= 0 ? 'hk-stroke new' : 'hk-stroke'} pathLength={1} style={nth >= 0 ? { animationDelay: `${0.5 + nth * 0.35}s` } : undefined} />
        })}
      </svg>
      <span className="hk-mat-in">{children}</span>
    </span>
  )
}

const brezn = (
  <g fill="none" strokeLinecap="round" strokeLinejoin="round">
    <path id="hk-brezn" d="M34 66C14 44 14 14 38 14C58 14 66 40 50 60C44 68 40 72 40 80M66 66C86 44 86 14 62 14C42 14 34 40 50 60C56 68 60 72 60 80M34 66Q50 84 66 66" stroke="#6d3310" strokeWidth="15" />
    <path d="M34 66C14 44 14 14 38 14C58 14 66 40 50 60M66 66C86 44 86 14 62 14C42 14 34 40 50 60M34 66Q50 84 66 66" stroke="#b4641f" strokeWidth="10" />
    <path d="M27 30l2-3M31 48l3 1M44 21l3 1M70 26l-2-3M72 46l-3 2M56 20l-3 0M50 74l2 0M41 71l-2-2" stroke="#fff6e2" strokeWidth="3" />
  </g>
)
export const Brezn = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 100 92" aria-hidden>{brezn}</svg>
)

/** The table from above, with what has been left on it. */
export function Table() {
  return (
    <div className="hk-table" aria-hidden>
      <Brezn className="hk-t-brezn" />
      <span className="hk-t-mat one"><Mat seat={0} strokes={7}><Glass kind="helles" level={0.7} size={74} seat="t1" /></Mat></span>
      <span className="hk-t-mat two"><Mat seat={1} strokes={4}><Glass kind="spezi" level={0.45} size={74} seat="t2" /></Mat></span>
      <span className="hk-t-mat three"><Mat seat={2} strokes={12}><Glass kind="weissbier" level={0.85} size={74} seat="t3" /></Mat></span>
      <svg className="hk-t-pencil" viewBox="0 0 160 14"><path d="M0 7L18 1H150Q158 1 158 7T150 13H18Z" fill="#2f6b46" /><path d="M0 7L18 1V13Z" fill="#e8c794" /><path d="M0 7L6 5V9Z" fill="#2a2420" /><path d="M18 5H150" stroke="#fff" opacity=".3" strokeWidth="2" /></svg>
    </div>
  )
}

/** Two glasses that meet. */
export const CLINK = `<svg viewBox="0 0 64 64"><g stroke="#4a2710" stroke-width="2.500" stroke-linejoin="round" stroke-linecap="round">
<g transform="rotate(14 18 40)"><path d="M12 27H5q-3 0-3 4v11q0 4 4 4h6" fill="none" stroke-width="3.500"/><path d="M11 23h18l-1 30H12z" fill="#eda51f"/><path d="M9 24q0-6 6-5q3-5 8-2q8-1 7 7z" fill="#fffdf4"/><path d="M17 31v15M23 31v15" stroke="#fff3cf"/></g>
<g transform="rotate(-14 46 40)"><path d="M52 27h7q3 0 3 4v11q0 4-4 4h-6" fill="none" stroke-width="3.500"/><path d="M35 23h18l-1 30H36z" fill="#eda51f"/><path d="M34 24q-1-8 7-7q5-3 8 2q6-1 6 5z" fill="#fffdf4"/><path d="M41 31v15M47 31v15" stroke="#fff3cf"/></g>
<path d="M32 3v8M22 6l3 6M42 6l-3 6" stroke="#b3361f" stroke-width="3"/></g></svg>`
