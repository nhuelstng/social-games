// Everything that is drawn, except the map: engines, wagons, goods, the poster.
import { memo, type ReactNode } from 'react'
import type { Good } from '../../game/bockerl/rules'

export const INK = '#2a2118'
export const CREAM = '#f6ecd2'
/** One per seat. Drawn next to cream on the map, so none of them is pale. */
export const COLOURS = ['#b5281d', '#1f55a8', '#1f7d47', '#7d3390', '#df8f0c'] as const

export const LOCO_BADGE = `<svg viewBox="0 0 48 48"><g stroke="#2a2118" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">
<path d="M4 41h40" stroke-width="3"/><path d="M8 33V17h12v16z" fill="#b5281d"/><path d="M6 17h16" stroke-width="4"/><path d="M11 21h6v5h-6z" fill="#f6ecd2"/>
<path d="M20 23h17c3 0 4 2 4 5v5H20z" fill="#2f7a4a"/><path d="M32 23v-9m-3-1h6" stroke-width="4"/><path d="M41 33l4 5h-6"/>
<circle cx="14" cy="36" r="4.500" fill="#f6ecd2"/><circle cx="26" cy="37" r="3.500" fill="#f6ecd2"/><circle cx="35" cy="37" r="3.500" fill="#f6ecd2"/>
<path d="M31 9c-3-4 1-7 4-5 1-3 7-2 6 2 3 1 2 5-1 4-2 2-6 2-9-1z" fill="#fff" stroke-width="1.800"/></g></svg>`

/** An engine seen from the side, about 30 wide, standing on y = 0 and looking right. */
export const Loco = ({ colour, king = false }: { colour: string; king?: boolean }) => (
  <g stroke={INK} strokeWidth="1.500" strokeLinejoin="round" strokeLinecap="round">
    <path d="M-14 -4V-15H-5V-4z" fill={colour} />
    <path d="M-16 -15.500H-3.500" strokeWidth="2.800" />
    <path d="M-11.700 -12.500h4v4h-4z" fill={CREAM} strokeWidth="1" />
    <path d="M-5 -10.500H9c2.500 0 3.500 1.500 3.500 3.500v3H-5z" fill={colour} />
    <path d="M1.500 -10.500v-1.800c0-1.800 3-1.800 3 0v1.800" fill="#d9a93a" />
    <path d="M8.500 -10.500V-17M6.300 -17.500h4.400" strokeWidth="2.600" />
    <path d="M12.500 -4 16 0h-5" fill={INK} />
    <circle cx="-9.500" cy="-3" r="3.300" fill={CREAM} />
    <circle cx="1" cy="-2.400" r="2.600" fill={CREAM} />
    <circle cx="8" cy="-2.400" r="2.600" fill={CREAM} />
    {king && <path d="M-14 -17l-1-6 3 2.500 2.500-4 2.500 4 3-2.500-1 6z" fill="#f2c230" strokeWidth="1.200" />}
  </g>
)
export const Wagon = ({ colour, children }: { colour: string; children?: ReactNode }) => (
  <g stroke={INK} strokeWidth="1.500" strokeLinejoin="round">
    {children}
    <path d="M-10 -10H10L9 -3.500H-9z" fill={colour} />
    <path d="M-13 -4h3m20 0h3" />
    <circle cx="-5" cy="-2.300" r="2.500" fill={CREAM} />
    <circle cx="5" cy="-2.300" r="2.500" fill={CREAM} />
  </g>
)

const GOOD: Record<Good, ReactNode> = {
  beer: <><path d="M5 7h10v13H5z" fill="#e3a21c" /><path d="M15 10h3.500v7H15" fill="none" /><path d="M4.500 8c-1-4 3-5 5-3.500 2-2 6.500-.5 6 3.500z" fill="#fff" /></>,
  salt: <><path d="M4 20c0-6 3-7 3-10h10c0 3 3 4 3 10z" fill="#f3efe4" /><path d="M7 10 6 6l3 1.500L12 5l3 2.500L18 6l-1 4z" fill="#d9cdb0" /><path d="M9.500 15h5" /></>,
  cheese: <><path d="M3 13 17 5l4 6v8H3z" fill="#f0c23f" /><path d="M3 13h18" /><circle cx="9" cy="16.500" r="1.300" fill="#c98f1a" /><circle cx="15.500" cy="16" r="1.600" fill="#c98f1a" /></>,
  hops: <><path d="M12 6c5 3 6 9 0 15-6-6-5-12 0-15z" fill="#7da542" /><path d="M8 11c2.500 0 4 1.500 4 3.500 0-2 1.500-3.500 4-3.500M9 15.500c2 0 3 1 3 2.500 0-1.500 1-2.500 3-2.500M12 6V3" fill="none" /></>,
  glass: <><path d="M7 4h10c0 6-1.500 9-5 9s-5-3-5-9z" fill="#a9d3cf" /><path d="M12 13v6m-4 1.500h8" fill="none" /></>,
  granite: <><path d="M3 19 6 9l7-4 7 6 1 8z" fill="#a3a39c" /><path d="m6 9 6 3 8-1m-8 1 1 7" fill="none" /></>,
  toys: <><path d="M5 18V9l4 3h5l2-5 4 1-1 4-2 1v5" fill="#c24a32" /><path d="M3 20c5 2 12 2 18-1" fill="none" /></>,
  timber: <><path d="M4 14.500 16 8l4 2.500v5L8 21l-4-2z" fill="#9a6638" /><ellipse cx="6" cy="17.300" rx="2.600" ry="3.200" fill="#e6bd88" /><path d="M11 9 9 5" /></>,
  pilgrims: <><path d="M12 3v18M7.500 8h9" strokeWidth="3.200" /><path d="M5 21h14" /></>,
  guests: <><path d="M3 15c0-1 4-2 9-2s9 1 9 2-4 2.500-9 2.500S3 16 3 15z" fill="#e7d29a" /><path d="M7 13.500C7 8 9 6 12 6s5 2 5 7.500" fill="#e7d29a" /><path d="M7 12c3 1.300 7 1.300 10 0" stroke="#b5281d" strokeWidth="2.600" fill="none" /></>,
  grain: <><path d="M12 21V7" fill="none" /><path d="M12 8c-3-1-3-4 0-5 3 1 3 4 0 5zm0 4c-4 0-5-2-4.500-4.500C10 8 12 9 12 12zm0 0c4 0 5-2 4.500-4.500C14 8 12 9 12 12zm0 5c-4 0-5-2-4.500-4.500C10 13 12 14 12 17zm0 0c4 0 5-2 4.500-4.500C14 13 12 14 12 17z" fill="#e0b13c" /></>,
  marble: <><path d="M6 6h12v3H6zM5 18h14v3H5z" fill="#f4eee4" /><path d="M8 9h8v9H8z" fill="#f4eee4" /><path d="M10.700 9v9m2.800-9v9" /></>,
}
export const GoodIcon = ({ good, size = 24 }: { good: Good; size?: number }) => (
  <svg className="bk-good" viewBox="0 0 24 24" width={size} height={size} aria-hidden>
    <g stroke={INK} strokeWidth="1.700" strokeLinejoin="round" strokeLinecap="round">{GOOD[good]}</g>
  </svg>
)
export const Crown = () => (
  <svg className="bk-good" viewBox="0 0 24 24" width="26" height="26" aria-hidden>
    <path d="M4 19 2.500 8 8 12l4-7 4 7 5.500-4L20 19z" fill="#f2c230" stroke={INK} strokeWidth="1.700" strokeLinejoin="round" />
  </svg>
)
export const Stopwatch = () => (
  <svg className="bk-good" viewBox="0 0 24 24" width="26" height="26" aria-hidden>
    <g stroke={INK} strokeWidth="1.700" strokeLinecap="round">
      <path d="M9.500 2h5M12 2v3M18.500 6.500l1.500-1.500" stroke={CREAM} strokeWidth="2.400" />
      <circle cx="12" cy="13.500" r="8.500" fill={CREAM} />
      <path d="M12 13.500 15.500 9" stroke="#b5281d" strokeWidth="2.400" />
    </g>
  </svg>
)
/** The same inside another drawing, around the origin. */
export const GoodMark = ({ good, scale = 1 }: { good: Good; scale?: number }) => (
  <g transform={`scale(${scale}) translate(-12 -12)`} stroke={INK} strokeWidth="1.700" strokeLinejoin="round" strokeLinecap="round">{GOOD[good]}</g>
)

export const Token = ({ colour }: { colour: string }) => (
  <svg className="bk-token" viewBox="-18 -20 36 23" aria-hidden>
    <Loco colour={colour} />
  </svg>
)

const puff = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`
const ARCHES = [0, 1, 2, 3, 4, 5].map((i) => i * 84 - 30)
/** The poster behind the name screen: the first train over the new viaduct. */
export const Poster = memo(function Poster() {
  return (
    <svg className="bk-poster" viewBox="0 0 430 330" preserveAspectRatio="xMidYMax slice" aria-hidden>
      <circle cx="318" cy="92" r="58" fill="#f2b632" />
      <path d="M0 214 46 142l26 30 54-92 40 60 34-34 54 74 48-82 44 66 38-40 46 76v116H0z" fill="#5b83b4" />
      <path d="m126 80 40 60-17-6-14 14-12-18-14 11zM302 98l44 66-19-7-10 11-14-18-17 7zM46 142l26 30-14-3-9 8-13-14z" fill={CREAM} />
      <path d="M0 236c50-34 96-18 140-4s110-34 160-12 90-20 130 0v110H0z" fill="#2f5f56" />
      <path d="M18 252l9-26 9 26zm26 4 8-23 8 23zm318-16 9-27 9 27zm26 6 8-24 8 24zM196 250l7-20 7 20z" fill="#1d4740" />
      <path d="M0 292c70-22 130 8 210-4s150-16 220 4v38H0z" fill="#1d4740" />
      <g>
        <path d={`M-10 218H440V330H-10z${ARCHES.map((x) => `M${x + 12} 330V276a30 30 0 0 1 60 0v54z`).join('')}`} fill="#d9c08c" fillRule="evenodd" />
        <path d={ARCHES.map((x) => `M${x + 12} 330V276a30 30 0 0 1 60 0v54`).join('')} fill="none" stroke="#8b6b3b" strokeWidth="4" />
        <path d="M-10 226H440" stroke="#8b6b3b" strokeWidth="3" />
        <path d="M-10 215H440" stroke={INK} strokeWidth="5" />
      </g>
      <g className="bk-poster-train">
        <g className="bk-poster-smoke" fill="#fdf6e4">
          <path d={puff(286, 128, 15) + puff(262, 112, 21) + puff(228, 104, 26) + puff(188, 96, 20) + puff(158, 92, 13)} />
        </g>
        <g transform="translate(262 213) scale(3.500)"><Loco colour="#b5281d" /></g>
        <g transform="translate(172 213) scale(3.500)"><Wagon colour="#2f7d4a"><path d="M-8 -10c2-6 6-3 8-5s7-1 8 5z" fill="#9a6638" /></Wagon></g>
        <g transform="translate(88 213) scale(3.500)"><Wagon colour="#1f55a8"><path d="M-7 -10v-6h5v6m2 0v-6h5v6" fill="#e3a21c" /></Wagon></g>
        <g transform="translate(4 213) scale(3.500)"><Wagon colour="#df8f0c"><circle cy="-13" r="4" fill="#fff" /></Wagon></g>
      </g>
    </svg>
  )
})
