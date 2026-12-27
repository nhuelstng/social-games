import type { Rink } from '../../game/eisstock/rinks'
import { SIDES } from './words'

const BODY = (c: string, x: number, y: number, s: number) =>
  `<g transform="translate(${x} ${y}) scale(${s})"><ellipse cx="0" cy="4" rx="21" ry="5.5" fill="#2a2d33"/><path d="M-20 1c0-9 11-13 20-13s20 4 20 13c0 4-9 6.500-20 6.500S-20 5-20 1z" fill="${c}"/><path d="M-19.500-1c1 4 9 6 19.500 6s18.500-2 19.500-6" fill="none" stroke="#c9d2df" stroke-width="2.600"/><ellipse cx="0" cy="-9.500" rx="9" ry="2.600" fill="none" stroke="#f6ead0" stroke-width="1.800"/><path d="M0-11v-15c0-6 3-9 9-9" fill="none" stroke="#a8713a" stroke-width="5.500" stroke-linecap="round"/></g>`

/** The Stock and the Daube, for the menu: dark on cream. */
export const STOCK_BADGE = `<svg viewBox="0 0 48 48"><path d="M3 41h42" stroke="#2c2318" stroke-width="3" stroke-linecap="round"/><path d="M4 33h6M2 27h7" stroke="#2c2318" stroke-width="2.400" stroke-linecap="round"/>${BODY('#7a2f6d', 25, 33, 0.86)}</svg>`

export function StockPic({ side, size = 64 }: { side: number; size?: number }) {
  return <svg viewBox="-24 -38 48 50" width={size} height={size} aria-hidden dangerouslySetInnerHTML={{ __html: BODY(SIDES[side % SIDES.length].c, 0, 0, 1) }} />
}

/** Cut paper: the lake at the blue hour, lamps along the edge and their light in the ice. */
export function Lake() {
  const lamps = [[52, 268], [338, 268], [26, 300], [364, 300], [-12, 344], [402, 344]]
  return (
    <svg className="es-lake" viewBox="0 0 390 420" preserveAspectRatio="xMidYMax slice" aria-hidden>
      <defs>
        <radialGradient id="es-glow"><stop offset="0" stopColor="#ffd08a" stopOpacity=".9" /><stop offset="1" stopColor="#ff9d4a" stopOpacity="0" /></radialGradient>
        <linearGradient id="es-ice" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#4a679c" /><stop offset="1" stopColor="#16305c" /></linearGradient>
      </defs>
      <path d="M-200 210 -120 120-60 170 10 90 70 160 130 104 190 178 250 82 320 168 380 110 460 180 590 100V260H-200z" fill="#5a5f92" />
      <path d="m10 90-22 31 16 8 12-9 12 14 8-9zM250 82l-24 34 17 6 11-10 14 13 10-11zM380 110l-18 18 14 6 9-7 12 9 8-8z" fill="#f0b79c" />
      <path d="M-200 240-90 190 20 222l90-38 100 40 110-36 90 34 180-40v90H-200z" fill="#333f6e" />
      <g fill="#1c2a50"><path d="M296 236v-34l-7-3 12-30 12 30-7 3v34z" /><path d="M268 236v-16l22-12 22 12v16z" /></g>
      <path d="M279 224h5v7h-5zM297 224h5v7h-5zM299 205h4v7h-4z" fill="#ffc65c" />
      <path d="M-200 236H590V440H-200z" fill="#d9e4f5" />
      <path d="M150 240h90l190 190H-40z" fill="url(#es-ice)" />
      <g stroke="#f6ead0" fill="none" opacity=".85"><path d="M142 262h106l14 26H128z" strokeWidth="2.500" /><ellipse cx="195" cy="274" rx="26" ry="5.500" strokeWidth="1.500" /></g>
      <path d="M190 266h10v8h-10z" fill="#ffeec4" /><path d="M190 269h10v2.500h-10z" fill="#d6503c" />
      {lamps.map(([x, y], i) => {
        const s = (y - 220) / 60
        return (
          <g key={i} transform={`translate(${x} ${y}) scale(${s})`}>
            <circle r="26" fill="url(#es-glow)" />
            <path d="M-5 5-4-6h8l1 11z" fill="#ffc979" />
            <path d="M-3 8h6l-1 24h-4z" fill="#ffc979" opacity=".28" />
          </g>
        )
      })}
      <g transform="translate(272 226)">
        <path d="M-26 22V0h52v22z" fill="#5b3a28" /><path d="M-22 4h44v9h-44z" fill="#ffc65c" /><path d="M-32 0 -26-13h52L32 0z" fill="#a8322c" />
        <path d="M-20 0-17-13h8L-10 0zM2 0V-13h9L13 0z" fill="#f3ead8" />
        <path className="es-steam" d="M-9 3c-6-8 6-10 0-18s4-10 1-16" fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth="3" strokeLinecap="round" />
      </g>
      <g dangerouslySetInnerHTML={{ __html: `<path d="M196 440C200 400 214 384 230 366" stroke="#dcecff" stroke-opacity=".5" stroke-width="7" fill="none"/>${BODY(SIDES[0].c, 236, 356, 1.25)}${BODY(SIDES[1].c, 152, 314, 0.72)}` }} />
    </svg>
  )
}

/** A rink from above, for picking one. */
export function RinkPic({ rink }: { rink: Rink }) {
  const h = rink.half
  return (
    <svg viewBox="-3 0 6 27" width="42" height="150" aria-hidden className="es-rinkpic">
      <g transform="matrix(1 0 0 -1 0 26.500)">
        <rect x="-3" y="-1" width="6" height="28" fill="#d5e0f2" />
        <rect x={-h} y="0" width={h * 2} height={rink.end} fill="#24508a" stroke={rink.boards ? '#8a5c36' : 'none'} strokeWidth=".5" />
        {rink.patches.map((p, i) => <ellipse key={i} cx={p.x} cy={p.y} rx={p.rx} ry={p.ry} fill={p.k < 1 ? '#d9982f' : '#d5e0f2'} />)}
        {rink.bumps.map((b, i) => <circle key={i} cx={b.x} cy={b.y} r={b.r * 0.8} fill={b.h > 0 ? '#5f92cc' : '#173566'} />)}
        <rect x="-1.500" y="17" width="3" height="6" fill="none" stroke="#f6ead0" strokeWidth=".22" />
        {rink.posts.map((p, i) => <rect key={i} x={p.x - p.r} y={p.y - p.r} width={p.r * 2} height={p.r * 2} fill="#b5553a" />)}
        <rect x="-.35" y="19.650" width=".7" height=".7" fill="#ffeec4" />
      </g>
    </svg>
  )
}
