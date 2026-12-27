// Flat pictures: goods, faces, and the castle behind the name screen.
import type { ReactNode } from 'react'
import type { Good } from '../../game/fortress/catalog'

const INK = '#26313a'
const barrel = <path d="M9 5h14c3 7 3 15 0 22H9C6 20 6 12 9 5z" fill="#b5702f" stroke="#5a3417" strokeWidth="2" strokeLinejoin="round" />
const sack = (c: string) => <path d="M12 9L9 4h14l-3 5c6 4 8 9 7 15-1 4-21 4-22 0-1-6 1-11 7-15z" fill={c} stroke="#5a4a32" strokeWidth="2" strokeLinejoin="round" />
const PICTURES = {
  wood: (
    <>
      <path d="M9 9h16a6 6 0 0 1 0 13H9z" fill="#8a5226" />
      <ellipse cx="9" cy="15.500" rx="5" ry="6.500" fill="#e2b06c" stroke="#8a5226" strokeWidth="1.500" />
      <ellipse cx="9" cy="15.500" rx="2" ry="2.800" fill="none" stroke="#a8733a" strokeWidth="1.300" />
    </>
  ),
  stone: <path d="M3 17h12v10H3zM17 17h12v10H17zM9 6h13v9H9z" fill="#b3b6b6" stroke="#5c6468" strokeWidth="2" strokeLinejoin="round" />,
  iron: <path d="M3 25l3-7h11l3 7zM14 15l3-7h9l3 7z" fill="#7d8894" stroke="#3a434c" strokeWidth="2" strokeLinejoin="round" />,
  wheat: <path d="M16 29V13M16 13c-3-3-3-6 0-10 3 4 3 7 0 10zM16 19c-5 0-7-3-7-7 4 0 7 3 7 7zM16 19c5 0 7-3 7-7-4 0-7 3-7 7zM16 26c-5 0-7-3-7-7 4 0 7 3 7 7zM16 26c5 0 7-3 7-7-4 0-7 3-7 7z" fill="#e3b53a" stroke="#8a6512" strokeWidth="1.500" strokeLinejoin="round" />,
  flour: sack('#f7f1e2'),
  hops: <path d="M16 3v4M16 7c-5 1-8 4-8 9 0 6 4 10 8 13 4-3 8-7 8-13 0-5-3-8-8-9zM9 13c3 3 11 3 14 0M9 19c3 3 11 3 14 0" fill="#9cc05a" stroke="#4d6b22" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />,
  beer: <>{barrel}<path d="M7.500 11h17M7.500 21h17" stroke="#454c55" strokeWidth="2.400" /></>,
  apples: (
    <>
      <path d="M16 10c-4-3-11-1-11 7 0 6 4 11 8 11 2 0 2-1 3-1s1 1 3 1c4 0 8-5 8-11 0-8-7-10-11-7z" fill="#cf3528" stroke="#6e1812" strokeWidth="2" />
      <path d="M16 10c0-3 1-5 3-7" stroke="#5a3a20" strokeWidth="2.200" strokeLinecap="round" fill="none" />
    </>
  ),
  cheese: (
    <>
      <path d="M3 18L22 7c4 1 7 5 7 9v2zM3 18h26v8H3z" fill="#f3bf3f" stroke="#8a6212" strokeWidth="2" strokeLinejoin="round" />
      <path d="M10 22h.1M18 21.500h.1M24 23h.1" stroke="#b27f16" strokeWidth="3.600" strokeLinecap="round" />
    </>
  ),
  bread: (
    <>
      <path d="M3 19c0-7 6-11 13-11s13 4 13 11c0 5-3 6-13 6S3 24 3 19z" fill="#c98a45" stroke="#6b421a" strokeWidth="2" />
      <path d="M10 12l3 5M16 11l3 5M22 13l2 4" stroke="#f3d9a8" strokeWidth="2.200" strokeLinecap="round" />
    </>
  ),
  bows: <path d="M9 3c14 4 14 22 0 26M9 3v26M4 16h24M24 12l4 4-4 4" fill="none" stroke="#6b421a" strokeWidth="2.400" strokeLinecap="round" strokeLinejoin="round" />,
  spears: (
    <>
      <path d="M5 27L23 9" stroke="#8a5a32" strokeWidth="3" strokeLinecap="round" />
      <path d="M28 4l-3 9-6-6z" fill="#aab4bf" stroke="#4a525c" strokeWidth="2" strokeLinejoin="round" />
    </>
  ),
  swords: (
    <>
      <path d="M27 5L13 19M9 16l7 7M12 20l-6 6" stroke="#59616c" strokeWidth="3.600" strokeLinecap="round" />
      <path d="M26 6L14 18" stroke="#cfd6dc" strokeWidth="1.400" />
    </>
  ),
  gold: <><circle cx="16" cy="16" r="12" fill="#f0b429" stroke="#7a5210" strokeWidth="2.200" /><path d="M16 9l2 5 5 .300-4 3.300 1.400 5L16 19.800l-4.400 2.800 1.400-5-4-3.300 5-.300z" fill="#fff0b8" /></>,
  folk: <><circle cx="16" cy="9" r="6" fill="#f0c49a" stroke={INK} strokeWidth="2" /><path d="M5 29c0-8 5-12 11-12s11 4 11 12z" fill="#5f8a4a" stroke={INK} strokeWidth="2" strokeLinejoin="round" /></>,
  food: <><path d="M16 25C6 25 3 18 4 12c1-5 8-6 10 0l5 13M16 25c10 0 13-7 12-13-1-5-8-6-10 0l-5 13" fill="none" stroke="#c4651f" strokeWidth="4.200" strokeLinecap="round" /></>,
  bark: <path d="M4 13c0-3 2-4 4-4h3l3-3 2 4h6c4 0 6 3 6 6v9h-4v-5H12v5H8v-8l-4-1z" fill="#8a4a22" stroke={INK} strokeWidth="2" strokeLinejoin="round" />,
  soldiers: <path d="M16 4c6 0 9 4 9 10v6H7v-6C7 8 10 4 16 4zM7 15h18M16 15v5M5 28c0-5 3-7 6-8h10c3 1 6 3 6 8z" fill="#aab4bf" stroke={INK} strokeWidth="2.200" strokeLinejoin="round" />,
  mend: <path d="M7 25L18 14M14 7l10 10 3-3-10-10zM5 27l3-3" fill="none" stroke="currentColor" strokeWidth="3.400" strokeLinecap="round" strokeLinejoin="round" />,
} satisfies Record<Good | 'gold' | 'folk' | 'food' | 'bark' | 'soldiers' | 'mend', ReactNode>
export type PictureName = keyof typeof PICTURES
export const Picture = ({ of, className = '' }: { of: PictureName; className?: string }) => <svg className={`bv-icon ${className}`} viewBox="0 0 32 32" aria-hidden>{PICTURES[of]}</svg>

/** How people feel about it, 0 to 100. */
export function Mood({ mood }: { mood: number }) {
  const c = mood >= 65 ? '#8fc05a' : mood >= 50 ? '#e8c65a' : '#e0806a', k = (mood - 50) / 50
  return (
    <svg className="bv-icon" viewBox="0 0 32 32" aria-hidden>
      <circle cx="16" cy="16" r="12.500" fill={c} stroke={INK} strokeWidth="2.200" />
      <path d="M11.500 12v2M20.500 12v2" stroke={INK} strokeWidth="2.800" strokeLinecap="round" />
      <path d={`M10 ${20 - k * 1.5}Q16 ${20 + k * 7} 22 ${20 - k * 1.5}`} fill="none" stroke={INK} strokeWidth="2.400" strokeLinecap="round" />
    </svg>
  )
}

/** The castle on its rock at first light, with visitors on the road. */
export function Crag() {
  const tower = (x: number, y: number, w: number, h: number, roof: string | null) => (
    <g key={`${x}${y}`} stroke={INK} strokeWidth="4" strokeLinejoin="round">
      <path d={`M${x} ${y}v${-h}h${w}v${h}z`} fill="#dfdccf" />
      <path d={`M${x + w * 0.62} ${y}v${-h}h${w * 0.38}v${h}z`} fill="#b9b8ae" stroke="none" />
      {roof ? <path d={`M${x - 7} ${y - h}L${x + w / 2} ${y - h - w * 1.35}L${x + w + 7} ${y - h}z`} fill={roof} /> : <path d={`M${x - 6} ${y - h}v-20h${w * 0.2 + 2}v9h${w * 0.24}v-9h${w * 0.24}v9h${w * 0.24}v-9h${w * 0.2 + 2}v20z`} fill="#dfdccf" />}
      <path d={`M${x + w * 0.4} ${y - h * 0.62}v18`} strokeWidth="7" strokeLinecap="round" />
    </g>
  )
  const wall = (x: number, y: number, w: number, h: number) => {
    const n = Math.max(2, Math.round(w / 34)), step = w / n
    return (
      <g key={`w${x}`} stroke={INK} strokeWidth="4" strokeLinejoin="round">
        <path d={`M${x} ${y}v${-h}${Array.from({ length: n }, () => `v-13h${step * 0.55}v13h${step * 0.45}`).join('')}v${h}z`} fill="#cfccbf" />
      </g>
    )
  }
  const flag = (x: number, y: number, c: string) => <path key={`f${x}`} d={`M${x} ${y}v-52M${x} ${y - 52}c14-8 22 8 38 0v22c-16 8-24-8-38 0`} fill={c} stroke={INK} strokeWidth="4" strokeLinejoin="round" />
  const spruce = (x: number, y: number, k: number) => <path key={`s${x}`} transform={`translate(${x} ${y}) scale(${k})`} d="M0 0l26-44H14l20-34H22L40-116 58-78H46l20 34H54L80 0z" fill="#2f5548" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
  return (
    <div className="bv-old ft-old" aria-hidden>
      <svg viewBox="0 0 1200 900" preserveAspectRatio="xMidYMax slice">
        <path d="M0 0h1200v900H0z" fill="#d5dfe0" />
        <path d="M0 560l130-150 90 80 150-190 120 150 90-70 140 130 130-170 110 110 120-90 120 120v420H0z" fill="#b3c3c8" />
        <path d="M0 640l170-110 160 90 190-120 210 130 180-110 290 130v250H0z" fill="#93a9ac" />
        <path d="M250 900c20-90 70-110 90-170 30-40 60-30 90-60h340c30 30 70 20 90 60 30 60 80 70 110 170z" fill="#8d9390" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        <path d="M430 670h340c30 30 70 20 90 60 30 60 80 70 110 170H760c0-90-60-90-60-150z" fill="#767e7d" />
        {tower(560, 560, 90, 190, '#8c2340')}
        {tower(500, 620, 74, 150, '#8c2340')}
        {tower(640, 620, 84, 170, null)}
        {wall(400, 690, 400, 78)}
        {tower(372, 700, 66, 130, null)}
        {tower(762, 700, 66, 130, null)}
        <g stroke={INK} strokeWidth="4" strokeLinejoin="round">
          <path d="M540 696V566h120v130z" fill="#dfdccf" />
          <path d="M534 566v-20h26v10h26v-10h28v10h26v-10h26v20z" fill="#dfdccf" />
          <path d="M572 696v-54a28 28 0 0 1 56 0v54z" fill="#3b2a22" />
          <path d="M586 624v72M600 616v80M614 624v72M572 660h56" fill="none" strokeWidth="3" stroke="#8d7a5a" />
        </g>
        {flag(605, 262, '#2f86e8')}
        {flag(682, 432, '#2f86e8')}
        <path d="M560 900c-30-60 50-90 20-140-14-26 6-44 10-64h30c0 30-10 40 6 66 30 50-50 80-6 138z" fill="#c9b793" stroke={INK} strokeWidth="4" />
        {[[20, 890, 1.500], [130, 900, 1.150], [215, 905, 0.800], [960, 895, 1], [1035, 905, 1.600]].map(([x, y, k]) => spruce(x, y, k))}
      </svg>
    </div>
  )
}
