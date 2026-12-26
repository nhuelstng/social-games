// Flat pictures: coats of arms, what is gathered, and the painted map behind the name screen.
import type { ReactNode } from 'react'
import type { PeopleId, PowerId, Res } from '../../game/bavaria/catalog'

const INK = '#1c2436'
const LOZENGES = [0, 1, 2].flatMap((r) => [0, 1, 2, 3, 4].map((c) => `M${c * 10 + r * 4 - 6} ${r * 17 - 2}l6 8.5-4 8.5-6-8.5z`)).join('')
/** Loosely after the real ones, boiled down to what one recognises. Drawn in a 40 × 46 shield. */
const ARMS: Record<PeopleId, ReactNode> = {
  oberbayern: (
    <>
      <path d="M0 0h40v46H0z" fill="#fff" />
      <path d={LOZENGES} fill="#2f7fd6" />
    </>
  ),
  niederbayern: (
    <>
      <path d="M0 0h40v46H0z" fill="#f2efe4" />
      <path d="M12 36c-2-9 0-15 5-19-4 0-6-2-6-5l6 1c1-4 4-6 8-5l4 3-2 3c2 6 1 10-1 13l3 9h-4l-3-7-4 1 0 6h-5z" fill="#2f7fd6" />
      <path d="M17 9l-1-5 3 3 2-4 2 4 3-3-1 5z" fill="#d9a02b" />
      <path d="M6 40c5-3 9-3 14 0s9 3 14 0v6H6z" fill="#3a8f4a" />
    </>
  ),
  franken: (
    <>
      <path d="M0 0h40v46H0z" fill="#d8342a" />
      <path d="M0 14L6.700 4l6.600 10L20 4l6.700 10L33.300 4 40 14V0H0z" fill="#fff" />
      <path d="M20 18v22M12 26h16" stroke="#fff" strokeWidth="4" />
    </>
  ),
  schwaben: (
    <>
      <path d="M0 0h20v46H0z" fill="#d8342a" />
      <path d="M20 0h20v46H20z" fill="#fff" />
      <path d="M20 12c5 0 8 4 7 9 4 0 5 4 3 7-3 1-5 0-6-1v4h2v3H14v-3h2v-4c-1 1-3 2-6 1-2-3-1-7 3-7-1-5 2-9 7-9z" fill="#2f8f4a" />
      <path d="M17 38h6v4h-6z" fill="#d9a02b" />
    </>
  ),
  tirol: (
    <>
      <path d="M0 0h40v46H0z" fill="#fff" />
      <path d="M20 12c-2 0-3 1-3 3l1 4c-5 0-8-3-13-6 0 8 2 14 9 17l-3 5 5-1 1 6 3-4 3 4 1-6 5 1-3-5c7-3 9-9 9-17-5 3-8 6-13 6l1-4c0-2-1-3-3-3z" fill="#d8342a" />
      <path d="M15 11l1-5 3 3 1-4 1 4 3-3 1 5z" fill="#d9a02b" />
      <path d="M8 18c2 4 5 6 8 6M32 18c-2 4-5 6-8 6" stroke="#d9a02b" strokeWidth="1.600" fill="none" />
    </>
  ),
  salzburg: (
    <>
      <path d="M0 0h20v46H0z" fill="#f2c230" />
      <path d="M20 0h20v46H20z" fill="#d8342a" />
      <path d="M20 14h20v8H20z" fill="#fff" />
      <path d="M8 34c-1-7 0-12 3-15-2 0-3-2-3-4l4 1c1-3 3-4 5-3l1 3c1 5 0 8-1 11l2 8h-3l-2-6-2 0v5z" fill={INK} />
    </>
  ),
  steiermark: (
    <>
      <path d="M0 0h40v46H0z" fill="#2f8f3a" />
      <path d="M12 38c-1-8 0-14 5-18-4-1-5-4-4-7l5 2c2-4 6-5 9-3l3 4-3 2c2 6 0 11-2 14l4 7h-5l-3-6-4 1v4z" fill="#fff" />
      <path d="M31 15c3-2 4 1 6-2-1 4-2 4-3 5" fill="#f2882a" />
      <path d="M17 11l1-4 3 2 2-4 1 4 3-1-1 4z" fill="#d9a02b" />
    </>
  ),
  wien: (
    <>
      <path d="M0 0h40v46H0z" fill="#d8342a" />
      <path d="M16 0h8v46h-8zM0 17h40v8H0z" fill="#fff" />
    </>
  ),
}
export function Arms({ of, className = '' }: { of: PeopleId; className?: string }) {
  const id = `bv-${of}`
  return (
    <svg className={`bv-arms ${className}`} viewBox="-2 -2 44 50" aria-hidden>
      <clipPath id={id}>
        <path d="M0 0h40v24c0 12-9 18-20 22C9 42 0 36 0 24z" />
      </clipPath>
      <g clipPath={`url(#${id})`}>{ARMS[of]}</g>
      <path d="M0 0h40v24c0 12-9 18-20 22C9 42 0 36 0 24z" fill="none" stroke={INK} strokeWidth="2.500" />
    </svg>
  )
}

const ICONS = {
  food: <path d="M16 25C6 25 3 18 4 12c1-5 8-6 10 0l5 13M16 25c10 0 13-7 12-13-1-5-8-6-10 0l-5 13" fill="none" stroke="#c4651f" strokeWidth="4.200" strokeLinecap="round" />,
  wood: (
    <>
      <path d="M9 9h16a6 6 0 0 1 0 13H9z" fill="#8a5226" />
      <path d="M13 13h11M12 18h10" stroke="#6b3b18" strokeWidth="1.600" />
      <ellipse cx="9" cy="15.500" rx="5" ry="6.500" fill="#e2b06c" stroke="#8a5226" strokeWidth="1.500" />
      <ellipse cx="9" cy="15.500" rx="2" ry="2.800" fill="none" stroke="#a8733a" strokeWidth="1.300" />
    </>
  ),
  salt: (
    <>
      <path d="M6 14l8-6 9 3 4 9-7 8-11-2z" fill="#e4f0f6" stroke="#7d9aa8" strokeWidth="1.800" strokeLinejoin="round" />
      <path d="M6 14l9 4 8-7M15 18l-6 8M15 18l12 2" fill="none" stroke="#9fb8c4" strokeWidth="1.500" />
    </>
  ),
  lore: (
    <>
      <path d="M16 8c-4-3-8-3-12-2v19c4-1 8-1 12 2 4-3 8-3 12-2V6c-4-1-8-1-12 2z" fill="#fff6dc" stroke="#8a3fc0" strokeWidth="2" strokeLinejoin="round" />
      <path d="M16 8v19M7 11c2 0 4 0 6 1M7 15c2 0 4 0 6 1M19 12c2-1 4-1 6-1M19 16c2-1 4-1 6-1" stroke="#a77fc4" strokeWidth="1.500" fill="none" />
    </>
  ),
  beds: (
    <>
      <path d="M4 15L16 5l12 10v13H4z" fill="#f3e3bd" stroke="#6b3f1d" strokeWidth="2" strokeLinejoin="round" />
      <path d="M2.500 16L16 4.500 29.500 16" fill="none" stroke="#b4442c" strokeWidth="3.600" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M12.500 28v-8h7v8" fill="#6b3f1d" />
    </>
  ),
  menu: <path d="M5 8h22M5 16h22M5 24h22" stroke="currentColor" strokeWidth="3.600" strokeLinecap="round" />,
  stop: <path d="M9 9h14v14H9z" fill="currentColor" />,
  run: <path d="M6 24l7-6-4-5 7-6 4 5h6M13 18l6 4v6" fill="none" stroke="currentColor" strokeWidth="3.200" strokeLinecap="round" strokeLinejoin="round" />,
  flag: <path d="M8 29V4M8 5h17l-5 6 5 6H8" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />,
  build: <path d="M6 27L18 15M14 7l11 11 3-3-4-4 1-3-6-4z" fill="none" stroke="currentColor" strokeWidth="3.200" strokeLinecap="round" strokeLinejoin="round" />,
  frame: <path d="M5 11V5h6M21 5h6v6M27 21v6h-6M11 27H5v-6" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />,
  sleep: <path d="M6 8h9l-9 11h9M19 15h7l-7 9h7" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />,
  sword: <path d="M26 5L12 19M9 16l7 7M12 20l-6 6M26 5l-1 6L14 22M26 5l-6 1L10 17" fill="none" stroke="currentColor" strokeWidth="2.400" strokeLinecap="round" strokeLinejoin="round" />,
  home: <path d="M4 16L16 5l12 11M8 14v13h16V14" fill="none" stroke="currentColor" strokeWidth="3.200" strokeLinecap="round" strokeLinejoin="round" />,
  close: <path d="M8 8l16 16M24 8L8 24" stroke="currentColor" strokeWidth="3.800" strokeLinecap="round" />,
  ok: <path d="M6 17l7 7L26 9" fill="none" stroke="currentColor" strokeWidth="4.200" strokeLinecap="round" strokeLinejoin="round" />,
  trash: <path d="M7 10h18M13 10V6h6v4M9 10l1 17h12l1-17" fill="none" stroke="currentColor" strokeWidth="2.800" strokeLinecap="round" strokeLinejoin="round" />,
  age: <path d="M16 4l3.600 8 8.400.900-6.300 5.700 1.800 8.400L16 22.700 8.500 27l1.800-8.400L4 12.900l8.400-.900z" fill="#f0b429" stroke="#7a5210" strokeWidth="1.800" strokeLinejoin="round" />,
  tools: <path d="M7 26L20 11M15 6c4 0 8 2 11 6M22 9l3-3" fill="none" stroke="#6b4a2e" strokeWidth="3.600" strokeLinecap="round" />,
  arms: <path d="M25 6L11 20M8 17l7 7M10 22l-4 4" fill="none" stroke="#59616c" strokeWidth="3.600" strokeLinecap="round" />,
  armour: <path d="M6 6h20v10c0 6-5 9-10 11C11 25 6 22 6 16z" fill="#aab4bf" stroke="#4a525c" strokeWidth="2.400" strokeLinejoin="round" />,
} satisfies Record<string, ReactNode>
export type IconName = keyof typeof ICONS
export const Icon = ({ name, className = '' }: { name: IconName | Res; className?: string }) => (
  <svg className={`bv-icon ${className}`} viewBox="0 0 32 32" aria-hidden>{ICONS[name]}</svg>
)
const POWER_ART: Record<PowerId, ReactNode> = {
  freibier: <path d="M22 12h4v11h-4M7 11h15v17H7zM6 12c-2-5 4-7 6-4 1-4 7-3 7 0 4-1 5 4 2 5z" fill="#fff" stroke="#c98a10" strokeWidth="2.400" strokeLinejoin="round" />,
  wolfauslassen: <path d="M12 6h8M11 9h10l4 16H7zM16 25v4" fill="#f0b429" stroke="#7a5210" strokeWidth="2.400" strokeLinejoin="round" strokeLinecap="round" />,
  kirchweih: <path d="M16 3v5M5 14c6-6 16-6 22 0zM8 14v14M24 14v14M16 14v14M5 28h22" fill="#e0402f" stroke="#5a1f18" strokeWidth="2.400" strokeLinejoin="round" strokeLinecap="round" />,
  fugger: <><circle cx="12" cy="19" r="8" fill="#f0b429" stroke="#7a5210" strokeWidth="2.200" /><circle cx="21" cy="12" r="7" fill="#ffd95e" stroke="#7a5210" strokeWidth="2.200" /><path d="M21 8v8M19 10h4M19 14h4" stroke="#7a5210" strokeWidth="1.800" /></>,
  lawine: <path d="M2 28L13 6l5 9 3-4 9 17z" fill="#f7fbff" stroke="#4b6078" strokeWidth="2.400" strokeLinejoin="round" />,
  schnuerlregen: <path d="M8 16a5 5 0 0 1 1-10 7 7 0 0 1 13 1 5 5 0 0 1 2 9zM10 20l-2 7M16 20l-2 7M22 20l-2 7" fill="#dbe7ee" stroke="#3f78a8" strokeWidth="2.400" strokeLinecap="round" strokeLinejoin="round" />,
  kernoel: <path d="M16 4c6 8 9 12 9 16a9 9 0 0 1-18 0c0-4 3-8 9-16z" fill="#2f5a22" stroke="#163010" strokeWidth="2.400" />,
  walzer: <path d="M11 25V7l14-3v17M11 25a4 3.500 0 1 1-8 0 4 3.500 0 1 1 8 0zM25 21a4 3.500 0 1 1-8 0 4 3.500 0 1 1 8 0z" fill="#8a3fc0" stroke="#5a2080" strokeWidth="1.800" />,
}
export const PowerIcon = ({ of }: { of: PowerId }) => <svg className="bv-icon" viewBox="0 0 32 32" aria-hidden>{POWER_ART[of]}</svg>

/** The country as an old painted map: mountains in the south, the Danube, a castle for everybody. */
export function OldMap() {
  const peak = (x: number, y: number, k: number) => (
    <g key={`${x}${y}`} transform={`translate(${x} ${y}) scale(${k})`}>
      <path d="M-46 0L-12-58 2-42 16-66 52 0z" fill="#8fa3b4" />
      <path d="M-12-58L2-42 16-66 34-32 22-38 14-28 4-36-8-26-18-34-24-37z" fill="#fdfaf0" />
      <path d="M16-66L30 0h22z" fill="#5f7488" opacity=".7" />
      <path d="M-46 0L-12-58 2-42 16-66 52 0" fill="none" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
    </g>
  )
  const wood = (x: number, y: number) => <path key={`${x}w${y}`} transform={`translate(${x} ${y})`} d="M0 0l7-20 7 20zM10 4l8-24 8 24zM22 1l6-17 6 17z" fill="#4f7a4a" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
  const town = (x: number, y: number, c: string, k = 1) => (
    <g key={`${x}t${y}`} transform={`translate(${x} ${y}) scale(${k})`} stroke={INK} strokeWidth="2.500" strokeLinejoin="round">
      <path d="M-22 0v-16h16V0zM8 0v-20h16V0z" fill="#fdf6e0" />
      <path d="M-25-15l11-12 11 12zM5-19l11-13 11 13z" fill={c} />
      <path d="M-5 0v-32H7V0z" fill="#fdf6e0" />
      <path d="M-7-31c0-8 5-8 8-18 3 10 8 10 8 18z" fill="#3f8f78" />
    </g>
  )
  return (
    <div className="bv-old" aria-hidden>
      <svg viewBox="0 0 1200 900" preserveAspectRatio="xMidYMax slice">
        <path d="M0 0h1200v900H0z" fill="#dfe6c4" />
        <path d="M0 0h1200v330C980 280 860 360 640 310S200 380 0 300z" fill="#cfdcae" />
        <path d="M-20 420c160-60 240 30 400 0s230-90 380-40 240 40 460-20" fill="none" stroke={INK} strokeWidth="30" />
        <path d="M-20 420c160-60 240 30 400 0s230-90 380-40 240 40 460-20" fill="none" stroke="#7fb6cf" strokeWidth="24" />
        <path d="M480 900c10-120 70-190 40-280s20-140 10-215" fill="none" stroke={INK} strokeWidth="17" />
        <path d="M480 900c10-120 70-190 40-280s20-140 10-215" fill="none" stroke="#7fb6cf" strokeWidth="12" />
        {[[60, 250], [180, 200], [890, 230], [1010, 180], [1090, 270], [330, 170], [760, 560], [250, 520], [640, 640]].map(([x, y]) => wood(x, y))}
        {town(150, 370, '#b4442c')}
        {town(420, 330, '#c4603a', 1.1)}
        {town(790, 320, '#b4442c')}
        {town(1040, 430, '#d9a02b', 1.25)}
        {town(330, 610, '#8c4a2b', 1.1)}
        {town(850, 610, '#5b6670', 1.1)}
        {[[60, 720, 1.2], [200, 760, 1.5], [390, 740, 1.2], [620, 770, 1.6], [790, 740, 1.2], [960, 780, 1.6], [1130, 730, 1.3], [90, 860, 1.8], [300, 890, 1.9], [510, 870, 1.7], [720, 900, 2], [900, 880, 1.7], [1090, 890, 2]].map(([x, y, k]) => peak(x, y, k))}
      </svg>
    </div>
  )
}
