// The kitchen: Zenzi the cook, her enamel, her pan. All cut paper in inline SVG.
// This file loads with the menu, so only what the name screen needs plus small pieces.
import type { ReactNode } from 'react'

const INK = '#3a2218'
const SKIN = '#f2c49a'
const HAIR = '#8a4b22'

/** Iron pan with golden pieces and powdered sugar, dark on cream, for the clock dial. */
export const PAN_BADGE = `<svg viewBox="4 6 94 92" aria-hidden="true"><path d="M66 33 89 10c4-4 10 2 6 6L72 39z" fill="#2c2826"/><circle cx="44" cy="57" r="38" fill="#2c2826"/><circle cx="44" cy="57" r="31" fill="#47403b"/><path d="M22 44l15-9 9 10-7 13-16-2z" fill="#f2b63c"/><path d="M50 38l15 4 1 14-13 3-8-9z" fill="#e39a2c"/><path d="M25 62l14 0 6 13-13 7-10-9z" fill="#e39a2c"/><path d="M48 63l16-2 3 13-12 9-9-7z" fill="#f2b63c"/><g fill="#fffaf0"><circle cx="31" cy="45" r="2.300"/><circle cx="38" cy="51" r="1.700"/><circle cx="57" cy="47" r="2.300"/><circle cx="55" cy="69" r="2.300"/><circle cx="33" cy="71" r="2"/><circle cx="60" cy="74" r="1.600"/><circle cx="44" cy="58" r="1.700"/></g></svg>`

export type Mood = 'smile' | 'whisper' | 'laugh' | 'wow' | 'wink' | 'sly'

const eye = (x: number, dx = 0) => (
  <g>
    <ellipse cx={x} cy="99" rx="8" ry="8.500" fill="#fffaf0" />
    <circle cx={x + dx} cy="100" r="4.800" fill={INK} />
  </g>
)
const shut = (x: number, up = true) => (
  <path d={up ? `M${x - 9} 102q9-12 18 0` : `M${x - 9} 98q9 9 18 0`} stroke={INK} strokeWidth="4" fill="none" strokeLinecap="round" />
)
const line = (d: string) => <path d={d} stroke="#a5281c" strokeWidth="5" fill="none" strokeLinecap="round" />

const FACE: Record<Mood, ReactNode> = {
  smile: <>{eye(80)}{eye(120)}{line('M82 125q18 15 36 0')}</>,
  sly: <>{eye(80, 3)}{eye(120, 3)}{line('M84 129q18 6 32-7')}</>,
  whisper: (
    <>
      {eye(80, -3)}
      {eye(120, -3)}
      <ellipse cx="92" cy="128" rx="7" ry="5" fill="#a5281c" />
    </>
  ),
  laugh: (
    <>
      {shut(80)}
      {shut(120)}
      <path d="M78 119h44c0 16-9 24-22 24s-22-8-22-24z" fill="#7c1f22" />
      <path d="M82 119h36v6H82z" fill="#fffaf0" />
    </>
  ),
  wow: (
    <>
      {eye(80)}
      {eye(120)}
      <ellipse cx="100" cy="130" rx="8" ry="10" fill="#7c1f22" />
    </>
  ),
  wink: <>{eye(80)}{shut(120, false)}{line('M82 125q18 15 36 0')}</>,
}

// the plait around her head: a band with links across it, this way and that way
const at = (deg: number, r: number) => {
  const a = (deg * Math.PI) / 180
  return `${(100 + Math.cos(a) * r).toFixed(1)} ${(90 - Math.sin(a) * r).toFixed(1)}`
}
const LINKS = Array.from({ length: 13 }, (_, i) => {
  const d = -4 + i * 15.7
  return `M${at(d - 7, 42)}Q${at(d + 9, 47)} ${at(d + 3, 53)}T${at(d + 9, 64)}`
}).join('')

export function Zenzi({ mood = 'smile', size = 120, ladle = false, className = '' }: { mood?: Mood; size?: number; ladle?: boolean; className?: string }) {
  return (
    <svg className={`sm-zenzi ${className}`} viewBox="0 10 214 200" width={size} height={(size * 200) / 214} aria-hidden>
      {ladle && (
        <g className="sm-ladle">
          <path d="M184 206 L190 74" stroke="#5b5f66" strokeWidth="8" strokeLinecap="round" />
          <path d="M166 40h48c0 21-9 34-24 34s-24-13-24-34z" fill="#7d838c" />
          <ellipse cx="190" cy="40" rx="24" ry="7" fill="#aeb4bb" />
        </g>
      )}
      <circle cx="100" cy="96" r="49" fill={HAIR} />
      <path d="M40 210c0-36 24-54 60-54s60 18 60 54z" fill="#fffaf0" />
      <ellipse cx="44" cy="186" rx="24" ry="25" fill="#fffaf0" />
      <ellipse cx="156" cy="186" rx="24" ry="25" fill="#fffaf0" />
      <path d="M22 200q22 14 42 2M136 202q20 12 42-2" stroke="#e3d5b4" strokeWidth="4" fill="none" />
      <path d="M62 210l6-48q32 26 64 0l6 48z" fill="#2a5a9b" />
      <path d="M76 159q24 36 48 0l-7-16H83z" fill={SKIN} />
      <path d="M78 185h44v25H78z" fill="#b5341f" />
      <path d="M88 192h24M88 201h24" stroke="#fffaf0" strokeWidth="2.500" />
      <circle cx="53" cy="108" r="8" fill={SKIN} />
      <circle cx="147" cy="108" r="8" fill={SKIN} />
      <circle cx="52" cy="119" r="4" fill="#f2b63c" />
      <circle cx="148" cy="119" r="4" fill="#f2b63c" />
      <path d="M54 96c0-28 18-44 46-44s46 16 46 44c0 36-20 58-46 58s-46-22-46-58z" fill={SKIN} />
      <path d="M52 100c-2-34 18-50 48-50s50 16 48 50c-5-20-22-31-48-41-26 10-43 21-48 41z" fill={HAIR} />
      <path d={`M${at(-8, 53)}A53 53 0 1 0 ${at(188, 53)}`} stroke="#9a5727" strokeWidth="21" fill="none" strokeLinecap="round" />
      <path d={LINKS} stroke="#5f3216" strokeWidth="3.500" fill="none" strokeLinecap="round" />
      <circle cx="68" cy="119" r="9" fill="#e07c5c" opacity=".75" />
      <circle cx="132" cy="119" r="9" fill="#e07c5c" opacity=".75" />
      <path d="M71 92l-6-4M73 88l-4-6M129 92l6-4M127 88l4-6" stroke={INK} strokeWidth="2.500" strokeLinecap="round" />
      <path d="M100 104q9 10-1 13" stroke="#c98a5c" strokeWidth="4" fill="none" strokeLinecap="round" />
      {FACE[mood]}
      {mood === 'whisper' && <path d="M52 170c-4-14 4-30 16-42l10 3-4 12 4 6-7 24z" fill={SKIN} stroke="#c98a5c" strokeWidth="2" />}
    </svg>
  )
}

/** The currency of this kitchen. */
export function Plum({ size = 18 }: { size?: number }) {
  return (
    <svg className="sm-plum" viewBox="0 0 24 24" width={size} height={size} aria-hidden>
      <path d="M12 7c6 0 9 4 9 8.500S17 23 12 23s-9-3-9-7.500S6 7 12 7z" fill="#6d1f45" />
      <path d="M12 8c-3 3-3 10-1 14" stroke="#9a3c68" strokeWidth="1.800" fill="none" strokeLinecap="round" />
      <path d="M12 8q0-4 2-6" stroke="#5b3a1c" strokeWidth="2" fill="none" strokeLinecap="round" />
      <path d="M14 5q4-4 8-2-3 4-8 2z" fill="#5f8a3c" />
    </svg>
  )
}

export function Fork({ className = '' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 60" aria-hidden>
      <path d="M4 58V42M9.300 58V42M14.700 58V42M20 58V42" stroke="#e9edf1" strokeWidth="2.600" strokeLinecap="round" />
      <path d="M2.700 44c0-9 5-10 7.300-12L10.500 3h3L14 32c2.300 2 7.300 3 7.300 12z" fill="#e9edf1" />
      <path d="M12.500 5v26" stroke="#9aa3ad" strokeWidth="1.500" />
    </svg>
  )
}

/** Enamel lid with a blue rim. */
export function Cloche({ className = '' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 300 172" aria-hidden>
      <circle cx="150" cy="17" r="13" fill="#2a5a9b" />
      <path d="M142 26h16v10h-16z" fill="#1d4274" />
      <path d="M18 156C18 74 74 33 150 33s132 41 132 123z" fill="#fdf6e3" />
      <path d="M212 47c44 20 70 56 70 109h-34c0-48-10-84-36-109z" fill="#e6d8b4" />
      <path d="M42 138c4-46 28-72 62-84" stroke="#ffffff" strokeWidth="10" fill="none" strokeLinecap="round" />
      <path d="M6 152h288v16H6z" fill="#2a5a9b" />
      <g fill="#2a5a9b" opacity=".8">
        <path d="M150 74c6-8 14 0 8 7 9 0 9 11 0 11 6 7-2 15-8 7-6 8-14 0-8-7-9 0-9-11 0-11-6-7 2-15 8-7z" />
        <path d="M150 104q-4 14-20 16M150 104q4 14 20 16" stroke="#2a5a9b" strokeWidth="4" fill="none" strokeLinecap="round" />
      </g>
      <circle cx="150" cy="86" r="4.500" fill="#f2b63c" />
    </svg>
  )
}

const HOOKS: [number, ReactNode][] = [
  [34, <path key="ladle" d="M-2.500 6h5v62c10 1 15 8 15 18h-35c0-10 5-17 15-18z" fill="#7d838c" />],
  [
    92,
    <g key="whisk">
      <path d="M-3.500 6h7v36h-7z" fill="#8a4b22" />
      <path d="M0 42c-18 14-16 46 0 50 16-4 18-36 0-50zM0 42c-8 16-7 44 0 50 7-6 8-34 0-50z" stroke="#7d838c" strokeWidth="2.500" fill="none" />
    </g>,
  ],
  [
    150,
    <g key="pan">
      <path d="M-4 6h8v44h-8z" fill="#2c2826" />
      <circle cx="0" cy="72" r="27" fill="#2c2826" />
      <circle cx="0" cy="72" r="20" fill="#47403b" />
    </g>,
  ],
  [
    212,
    <g key="sieve">
      <path d="M-2.500 6h5v34h-5z" fill="#2a5a9b" />
      <path d="M-20 40h40c0 20-8 30-20 30S-20 60-20 40z" fill="#fdf6e3" />
      <path d="M-22 37h44v6h-44z" fill="#2a5a9b" />
      <path d="M-10 51h.1M0 51h.1M10 51h.1M-5 59h.1M5 59h.1" stroke="#2a5a9b" strokeWidth="4" strokeLinecap="round" />
    </g>,
  ],
  [268, <path key="spoon" d="M-3 6h6v46c9 2 12 11 12 20s-6 18-15 18-15-9-15-18 3-18 12-20z" fill="#b87a3e" />],
]

/** A row of kitchen tools on a rail. */
export function Tools({ className = '' }: { className?: string }) {
  return (
    <svg className={`sm-tools ${className}`} viewBox="0 0 300 104" preserveAspectRatio="xMidYMin meet" aria-hidden>
      <path d="M-900 3h2100v6H-900z" fill="#8a4b22" />
      {HOOKS.map(([x, tool]) => (
        <g key={x} transform={`translate(${x} 3)`}>
          <path d="M0-3v10" stroke="#5b5f66" strokeWidth="3" />
          {tool}
        </g>
      ))}
    </svg>
  )
}

/** Name screen: the wall, the tools, Zenzi behind her checked tablecloth. */
export function Kitchen() {
  return (
    <div className="sm-kitchen" aria-hidden>
      <Tools />
      <Zenzi className="sm-home-zenzi" size={230} ladle mood="sly" />
      <div className="sm-cloth" />
      <div className="sm-home-pan" dangerouslySetInnerHTML={{ __html: PAN_BADGE }} />
    </div>
  )
}
