// Flat pictures: what is on an order, the gingerbread heart, the tent behind the name screen.
import type { ReactNode } from 'react'
import type { TentDef } from '../../game/wiesn/tents'
import type { Good } from '../../game/wiesn/types'

const ICONS: Record<Good | 'empty' | 'coin' | 'whistle' | 'angry' | 'note' | 'keg', ReactNode> = {
  beer: (
    <>
      <path d="M22 11h4.5a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H22" fill="none" stroke="#9fc4d3" strokeWidth="3" />
      <path d="M7 8h16l-1 21H8z" fill="#f2a71b" />
      <path d="M11.5 13v12M15 13v12M18.5 13v12" stroke="#d98a0c" strokeWidth="1.6" />
      <path d="M5.5 9.5c-1-4 3-6 5.5-4.5 1.5-3 7-3 8.5 0 3-1.2 6 1.5 4.5 5-1.5 2-4 1.5-5 .5-1.5 1.5-3.5 1.5-5 .2-2 1.5-7 1.5-8.5-1.2z" fill="#fff" stroke="#e3d9c3" />
    </>
  ),
  brezn: (
    <path
      d="M16 24c-9 0-13-6-12-12 .8-5 8-6 10 0l5 13M16 24c9 0 13-6 12-12-.8-5-8-6-10 0l-5 13"
      fill="none" stroke="#a8541c" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"
    />
  ),
  radi: (
    <>
      <path d="M12 9c-3-4-7-3-8-6 5-1 8 0 9.5 4C14 3 17 1 21 2c0 4-3 5-6 7z" fill="#3c8a3f" />
      <path d="M9 9c5-3 13 0 13 7 0 5-4 9-3 15-4-3-12-8-13-14-.5-3 .5-6.5 3-8z" fill="#fff" stroke="#cfc6b4" />
      <path d="M8 15c4 1 8 0 13-2M9.5 20c4 0 7-1 11-2.5M13 25c2 0 4-.5 5.5-1.5" stroke="#cfc6b4" fill="none" strokeWidth="1.5" />
    </>
  ),
  hendl: (
    <>
      <path d="M21 20l6 6M25.5 29.5a2.3 2.3 0 1 0 1.5-3.5 2.3 2.3 0 1 0 2.5-2.5" stroke="#f0e2c4" strokeWidth="3" strokeLinecap="round" fill="none" />
      <path d="M4 12C4 5 11 2 17 5c6 3 9 9 6 14s-9 5-13 2-6-5-6-9z" fill="#c4731f" />
      <path d="M8 11c1-4 5-5 8-4" stroke="#eaa04c" strokeWidth="2.5" strokeLinecap="round" fill="none" />
    </>
  ),
  empty: (
    <>
      <path d="M22 11h4.5a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H22" fill="none" stroke="#9fc4d3" strokeWidth="3" />
      <path d="M7 6h16l-1 23H8z" fill="#dcebf0" stroke="#9fc4d3" strokeWidth="1.5" />
    </>
  ),
  coin: (
    <>
      <circle cx="16" cy="16" r="13" fill="#ffd23e" stroke="#c98a0a" strokeWidth="2.5" />
      <path d="M21 11.5c-4-4-10-1-10 4.5s6 8.5 10 4.5M8.5 14.5h8M8.5 18h8" stroke="#8a5a08" strokeWidth="2.4" fill="none" strokeLinecap="round" />
    </>
  ),
  whistle: (
    <>
      <path d="M12 11h18v6h-7a8.5 8.5 0 1 1-11-6z" fill="currentColor" />
      <circle cx="14" cy="19" r="3" fill="#fff8ec" />
      <path d="M8 3l2 4M15 2v4M22 3l-2 4" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </>
  ),
  angry: <path d="M12 3v7H4M20 3v7h8M12 29v-7H4M20 29v-7h8" fill="none" stroke="#d8321f" strokeWidth="4.5" strokeLinejoin="round" strokeLinecap="round" />,
  note: <path d="M11 25V6l14-3v18M11 25a4 3.5 0 1 1-8 0 4 3.5 0 1 1 8 0zM25 21a4 3.5 0 1 1-8 0 4 3.5 0 1 1 8 0z" fill="currentColor" stroke="currentColor" strokeWidth="2" />,
  keg: (
    <>
      <path d="M8 4h16c4 7 4 17 0 24H8C4 21 4 11 8 4z" fill="#a9682f" />
      <path d="M6 10h20M6 22h20" stroke="#4a4f57" strokeWidth="3" />
    </>
  ),
}
export type IconName = keyof typeof ICONS
export const Icon = ({ name, className = '' }: { name: IconName; className?: string }) => (
  <svg className={`wz-icon ${className}`} viewBox="0 0 32 32" aria-hidden>
    {ICONS[name]}
  </svg>
)

/** Gingerbread with icing. `won` hearts are glazed, the others are still dough. */
export function Heart({ won = true, className = '' }: { won?: boolean; className?: string }) {
  return (
    <svg className={`wz-heart ${won ? 'won' : ''} ${className}`} viewBox="0 0 64 60" aria-hidden>
      <path d="M32 57C10 40 2 29 4 17 6 4 24 1 32 14 40 1 58 4 60 17c2 12-6 23-28 40z" fill={won ? '#7a3f1d' : '#d9c3a3'} />
      <path d="M32 49C15 36 9 28 10 19c1-9 14-11 22 3 8-14 21-12 22-3 1 9-5 17-22 30z" fill="none" stroke={won ? '#fff8ec' : '#c4aa85'} strokeWidth="3" strokeDasharray="1 5" strokeLinecap="round" />
      {won && <path d="M32 42C22 34 18 29 19 24c1-5 9-6 13 2 4-8 12-7 13-2 1 5-3 10-13 18z" fill="#e8487f" />}
    </svg>
  )
}

const PLAN: Record<string, string> = { T: '#f2a71b', F: '#a9682f', S: '#5fa8c9', B: '#a8541c', R: '#ffffff', K: '#e0562a', C: '#d9b98a', M: '#b3232f', X: '#2f8f4e', t: '#7fa7c9', u: '#7fa7c9', '#': '#7a3f1d' }
/** The drawing the tent is built from, in colours. */
export function Plan({ def }: { def: TentDef }) {
  const w = def.map[0].length, h = def.map.length
  return (
    <svg className="wz-plan" viewBox={`0 0 ${w} ${h}`} aria-hidden>
      <rect width={w} height={h} fill="#f3e3bd" />
      {def.map.flatMap((row, y) => [...row].map((c, x) => PLAN[c] && <rect key={`${x},${y}`} x={x} y={y} width="1.03" height="1.03" fill={PLAN[c]} />))}
    </svg>
  )
}

/** Places left and right of the drawing's own 800 units, so wide screens show more of it instead of cropping it. */
const across = (from: number, to: number) => Array.from({ length: to - from }, (_, i) => from + i)

/** Behind the name screen: canvas in stripes, a garland, hearts on ribbons, full tables. */
export function TentFront() {
  return (
    <div className="wz-front" aria-hidden>
      <svg className="wz-roof" viewBox="0 0 800 120">
        {across(-24, 34).map((i) => (
          <path key={i} d={`M${i * 80} 0h80v70a40 34 0 0 1-80 0z`} fill={i % 2 ? '#fffaf0' : '#3f8fd0'} stroke="rgba(60,30,10,.18)" />
        ))}
      </svg>
      <div className="wz-hang">
        <Heart />
        <Heart />
        <Heart />
      </div>
      <svg className="wz-table" viewBox="0 0 800 190">
        {across(-16, 28).map((i) => (
          <g key={i} transform={`translate(${30 + i * 88} ${i % 2 ? 26 : 14}) scale(${i % 2 ? 2.7 : 3.1})`}>
            {(i & 3) === 2 ? ICONS.brezn : (i & 3) === 3 ? ICONS.radi : ICONS.beer}
          </g>
        ))}
        <path d="M-1400 108h3600v82H-1400z" fill="#c98f4e" />
        <path d="M-1400 108h3600v9H-1400z" fill="#e0ad6d" />
        <path d="M-1400 146h3600" stroke="#a9682f" strokeWidth="3" />
      </svg>
    </div>
  )
}
