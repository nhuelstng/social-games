// Glasses, Bierfuizl with pencil strokes, and the table they lie on.
import type { ReactNode } from 'react'
import type { Glass as Kind } from '../../game/hock/game'

/** One pencil per seat. Dark enough for cream paper. */
export const PENCILS = ['#b3361f', '#1f5c94', '#3c7430', '#8a3c84', '#a8610c', '#0f7070', '#5b4bb0', '#a32a5c', '#5e6a16', '#28408a', '#7a4020', '#44525e']
export const pencil = (seat: number) => PENCILS[seat % PENCILS.length]

const MUG = 'M14 12H42L40 58Q28 62 16 58Z'
const TUMBLER = 'M15 12H41L38 58Q28 61 18 58Z'
/** Outline, drink and foam of each. */
const SHAPE: Record<Kind, { body: string; drink: string; foam?: string; top: number; low: number; extra?: ReactNode }> = {
  kakao: { body: MUG, drink: '#7d4a2a', foam: '#fff6ea', top: 14, low: 60, extra: <path d="M41 21H48Q53 21 52.500 27L51 41Q50 47 44 47H40.500" fill="none" stroke="#dfeaec" strokeWidth="4" /> },
  schorle: { body: TUMBLER, drink: '#e6b53c', top: 15, low: 60 },
  limo: { body: TUMBLER, drink: '#f7e27a', top: 15, low: 60, extra: <><path d="M33 14L38 0" stroke="#3c7430" strokeWidth="3" /><circle cx="42" cy="13" r="8" fill="#f9e04a" stroke="#d9b21c" strokeWidth="2" /></> },
  eistee: { body: TUMBLER, drink: '#c46a24', top: 15, low: 60, extra: <path d="M22 14Q16 2 27 4Q30 9 25 14Z" fill="#5a9a3f" /> },
  spezi: { body: TUMBLER, drink: '#5a2c14', top: 15, low: 60, extra: <path d="M33 14L38 0" stroke="#d8452e" strokeWidth="3" /> },
  wasser: { body: TUMBLER, drink: '#9fd3e6', top: 15, low: 60 },
}

/** `level` 0…1: how much is left in it. Rooms from before the beer went may still name one. */
export function Glass({ kind, level = 1, size = 40, seat = 0 }: { kind: Kind; level?: number; size?: number; seat?: number | string }) {
  const g = SHAPE[kind] ?? SHAPE.spezi, y = g.top + (g.low - g.top) * (1 - level) * 0.8, id = `hk-${kind}-${seat}`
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
      <span className="hk-t-mat one"><Mat seat={0} strokes={7}><Glass kind="schorle" level={0.7} size={74} seat="t1" /></Mat></span>
      <span className="hk-t-mat two"><Mat seat={1} strokes={4}><Glass kind="spezi" level={0.45} size={74} seat="t2" /></Mat></span>
      <span className="hk-t-mat three"><Mat seat={2} strokes={12}><Glass kind="limo" level={0.85} size={74} seat="t3" /></Mat></span>
      <svg className="hk-t-pencil" viewBox="0 0 160 14"><path d="M0 7L18 1H150Q158 1 158 7T150 13H18Z" fill="#2f6b46" /><path d="M0 7L18 1V13Z" fill="#e8c794" /><path d="M0 7L6 5V9Z" fill="#2a2420" /><path d="M18 5H150" stroke="#fff" opacity=".3" strokeWidth="2" /></svg>
    </div>
  )
}

/** Two glasses that meet: Spezi and lemonade. */
export const CLINK = `<svg viewBox="0 0 64 64"><g stroke="#4a2710" stroke-width="2.500" stroke-linejoin="round" stroke-linecap="round">
<g transform="rotate(14 18 40)"><path d="M21 24L16 9" stroke="#b3361f" stroke-width="3.500"/><path d="M8 21h22l-3 33H11z" fill="#fffaf0"/><path d="M9 28h20l-2.300 26H11.200z" fill="#6b3417"/><path d="M15 34l1 13" stroke="#e9c9a8"/></g>
<g transform="rotate(-14 46 40)"><path d="M43 24L48 9" stroke="#3c7430" stroke-width="3.500"/><path d="M34 21h22l-3 33H37z" fill="#fffaf0"/><path d="M35 28h20l-2.300 26H37.200z" fill="#f2c230"/><path d="M41 34l1 13" stroke="#fff6cf"/></g>
<path d="M32 3v8" stroke="#b3361f" stroke-width="3"/></g></svg>`
