// Pictures for Gmoa: goods, the painted land, farms, the Maibaum, and Kneißl himself.
import type { ReactNode } from 'react'
import { t } from '../../lang'
import type { Good, Terrain } from '../../game/gmoa/board'

const INK = '#2a2018'
/** One colour per seat; the dark rim keeps them apart from the land. */
export const COLOURS = ['#d23a2e', '#2f6fd6', '#f6f1e2', '#f2c21f', '#9a4fc4', '#f28cb8'] as const

/** Dark on cream, for the menu: a farm between two hills with a signpost. */
export const FARM_BADGE = `<svg viewBox="0 0 48 48"><g stroke="#2a2018" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">
<path d="M24 4 41.300 14v20L24 44 6.700 34V14z" fill="#7fa650"/><path d="M7 31c7-6 13-3 17 0s11 4 17-1v4L24 44 6.700 34z" fill="#c99a3a"/>
<path d="M15 21v11h18V21" fill="#f6f1e2"/><path d="m11.500 22.500 12.500-10 12.500 10z" fill="#a63a2c"/><path d="M21.500 32v-6h5v6" fill="#6b4526"/></g></svg>`

const GOOD: Record<Good, ReactNode> = {
  wood: (
    <>
      <path d="M3 15.500 16 8l5 3v5L8 22l-5-2z" fill="#8a5630" stroke={INK} />
      <ellipse cx="5.600" cy="18" rx="3" ry="3.800" fill="#e2b47c" stroke={INK} />
      <path d="M5.600 16.300v3.300M10 14l7-4" stroke={INK} strokeWidth=".9" />
    </>
  ),
  barley: (
    <>
      <path d="M12 23V8" stroke="#a87a1c" strokeWidth="2" />
      {[6, 10, 14].map((y) => (
        <g key={y} fill="#f0c038" stroke={INK} strokeWidth="1">
          <ellipse cx="8.800" cy={y + 2} rx="2" ry="3.500" transform={`rotate(-32 8.800 ${y + 2})`} />
          <ellipse cx="15.200" cy={y + 2} rx="2" ry="3.500" transform={`rotate(32 15.200 ${y + 2})`} />
        </g>
      ))}
      <ellipse cx="12" cy="4.500" rx="2" ry="3.500" fill="#f0c038" stroke={INK} strokeWidth="1" />
    </>
  ),
  hops: (
    <>
      <path d="M12 5c1-3 3-3 5-3" stroke="#4d7a2a" strokeWidth="1.800" fill="none" />
      <path d="M12 22c-5-3-7-7-6-13 2-3 10-3 12 0 1 6-1 10-6 13z" fill="#a4cf5a" stroke={INK} />
      <path d="M6 10c2 3 4 3 6 0 2 3 4 3 6 0M6.500 14.500c2 2.500 4 2.500 5.500 0 1.500 2.500 3.500 2.500 5.500 0M9.500 19c1 1 2 .5 2.500-1 .5 1.500 1.500 2 2.500 1" stroke="#4d7a2a" strokeWidth="1.300" fill="none" />
    </>
  ),
  cheese: (
    <>
      <path d="M2 14 17 5c3 1 5 4 5 7L2 14z" fill="#ffe07a" stroke={INK} />
      <path d="M2 14l20-2v7L2 21z" fill="#f5c53d" stroke={INK} />
      <circle cx="8" cy="17.500" r="1.700" fill="#c78f1e" />
      <circle cx="15" cy="15.600" r="1.300" fill="#c78f1e" />
      <circle cx="18" cy="18" r="1" fill="#c78f1e" />
    </>
  ),
  salt: (
    <>
      <path d="M4 10l8-5 8 5v8l-8 5-8-5z" fill="#eef6fb" stroke={INK} />
      <path d="M4 10l8 4 8-4M12 14v9" stroke={INK} strokeWidth="1.200" fill="none" />
      <path d="M4 10l8 4v9l-8-5z" fill="#b9d3e4" />
    </>
  ),
}
export const GOOD_NAME: Record<Good, string> = { wood: 'wood', barley: 'barley', hops: 'hops', cheese: 'cheese', salt: 'salt' }
export function GoodIcon({ good, className = '' }: { good: Good; className?: string }) {
  return (
    <svg viewBox="0 0 24 25" className={`gm-good ${className}`} role="img" aria-label={t(GOOD_NAME[good])} strokeLinejoin="round" strokeLinecap="round" strokeWidth="1.400">
      {GOOD[good]}
    </svg>
  )
}
export const BrotzeitIcon = () => (
  <svg viewBox="0 0 24 25" className="gm-good" role="img" aria-label={t('Brotzeit')} fill="none" strokeLinecap="round" strokeLinejoin="round">
    {[[INK, 5], ['#b5672a', 3]].map(([c, w]) => (
      <path key={c} d="M8 19c-6-3-7-14 0-14 5 0 5 8 9 13M16 19c6-3 7-14 0-14-5 0-5 8-9 13" stroke={c as string} strokeWidth={w} />
    ))}
  </svg>
)

// ---------- the land: a hexagon with side 60, centre (0, 0) ----------

export const HEX = 'M0-60 52-30V30L0 60-52 30V-30z'
const fir = (x: number, y: number, s: number, c: string) => (
  <g key={`${x} ${y}`} transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M-2 0h4v5h-4z" fill="#4a3018" />
    <path d="M0-26 8-13H4l8 13h-24l8-13h-4z" fill={c} />
  </g>
)
const SCENE: Record<Terrain, { ground: string; art: ReactNode }> = {
  wood: {
    ground: '#4f7d46',
    art: (
      <>
        <path d="M-52 4C-30-10-6 2 14-6s28-6 38 0v32L0 60l-52-30z" fill="#3f6b3b" />
        {[[-30, -14, 0.9], [-12, -26, 1], [10, -24, 0.9], [30, -12, 1]].map(([x, y, s]) => fir(x, y, s, '#2b5233'))}
        {[[-38, 20, 1], [36, 22, 1.050], [-20, 42, 1], [20, 43, 1]].map(([x, y, s]) => fir(x, y, s, '#23462c'))}
      </>
    ),
  },
  barley: {
    ground: '#e3b645',
    art: (
      <>
        <path d="M-52-12C-20-26 20-4 52-20v50L0 60l-52-30z" fill="#d6a231" />
        <path d="M-52 10C-18-6 16 20 52 2M-52 26C-18 10 14 36 52 20M-34 40C-10 28 12 46 32 38M-40-36C-14-22 16-36 42-34" stroke="#b98420" strokeWidth="3" fill="none" />
        {[[-30, -14], [28, -16], [-28, 34], [30, 32]].map(([x, y]) => (
          <g key={`${x}${y}`} transform={`translate(${x} ${y})`}>
            <path d="M-8 10c4-6 4-8 1-16h14c-3 8-3 10 1 16z" fill="#f4d678" stroke="#8a5f14" strokeWidth="1.500" />
            <path d="M-6 2H7" stroke="#a63a2c" strokeWidth="2.500" />
          </g>
        ))}
      </>
    ),
  },
  hops: {
    ground: '#9dbb58',
    art: (
      <>
        <path d="M-52 14C-20 2 20 24 52 8v22L0 60l-52-30z" fill="#87a845" />
        {[-34, -17, 17, 34].map((x) => (
          <g key={x}>
            <path d={`M${x} ${x % 34 ? -36 : -20}V${x % 34 ? 44 : 30}`} stroke="#6b4a26" strokeWidth="2.500" />
            {[0, 1, 2, 3, 4].map((i) => (
              <ellipse key={i} cx={x + (i % 2 ? 4 : -4)} cy={(x % 34 ? -28 : -12) + i * (x % 34 ? 14 : 9)} rx="5.500" ry="7" fill={i % 2 ? '#4f7f2c' : '#5f9334'} />
            ))}
          </g>
        ))}
        <path d="M-34-20-17-36 17-36 34-20" stroke="#6b4a26" strokeWidth="1.500" fill="none" />
      </>
    ),
  },
  cheese: {
    ground: '#a7d178',
    art: (
      <>
        <path d="M-52-6C-30-34-10-20 6-12s30-14 46-6v48L0 60l-52-30z" fill="#8fc160" />
        <path d="M-52 22C-20 10 24 32 52 14v16L0 60l-52-30z" fill="#7bb04f" />
        {[[-31, -4, 1], [32, 26, -1], [-26, 34, 1]].map(([x, y, m]) => (
          <g key={`${x}`} transform={`translate(${x} ${y}) scale(${m} 1)`}>
            <path d="M-10-7H7l5-4 3 3-1 5-4 1v9H7V2H-5v5h-3V1c-2-1-3-4-2-8z" fill="#fbf4e4" stroke={INK} strokeWidth="1.300" />
            <path d="M-7-7h7c0 4-6 5-7 0zM3-3h4v3H3z" fill="#7a4a2a" />
          </g>
        ))}
        {[[20, -20], [40, 2], [-6, 46], [10, 40], [-44, 14]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="2.200" fill="#fff" />)}
      </>
    ),
  },
  salt: {
    ground: '#8fa3b5',
    art: (
      <>
        <path d="M-52 22-26-26-8 2 14-38 52 14v16L0 60l-52-30z" fill="#6f8599" />
        <path d="M-26-26-37-6l9 3 6-6 6 7 8-0zM14-38 0-12l10 5 6-7 8 9 9-8z" fill="#f7fbfd" />
        <path d="M-52 26C-20 14 20 34 52 20v10L0 60l-52-30z" fill="#7d9a68" />
        <path d="M22 40V30c0-7 14-7 14 0v10z" fill="#2c2a30" stroke="#5d4022" strokeWidth="3" />
        {[[-28, 36], [-19, 38], [-24, 29]].map(([x, y]) => <path key={`${x}${y}`} d={`M${x} ${y}l5-3 5 3v5l-5 3-5-3z`} fill="#f7fbfd" stroke="#4a5b6b" strokeWidth="1.200" />)}
      </>
    ),
  },
  moor: {
    ground: '#7c7452',
    art: (
      <>
        <ellipse cx="-14" cy="20" rx="30" ry="12" fill="#3d4a48" />
        <ellipse cx="22" cy="-14" rx="22" ry="9" fill="#3d4a48" />
        {[[-40, 12], [-34, 36], [10, 34], [40, -4], [4, -22], [30, 22]].map(([x, y]) => (
          <path key={`${x}${y}`} d={`M${x} ${y}l-4-17M${x} ${y}V${y - 22}M${x} ${y}l5-16`} stroke="#4f4a28" strokeWidth="2.400" />
        ))}
        <path d="M-30-22c4-14-6-18-2-30M-30-34c6-2 9-7 9-12" stroke="#3b2c1c" strokeWidth="3.500" fill="none" />
      </>
    ),
  },
}
export const Tile = ({ terrain }: { terrain: Terrain }) => (
  <>
    <path d={HEX} fill={SCENE[terrain].ground} />
    <g clipPath="url(#gm-hex)" strokeLinecap="round" strokeLinejoin="round">{SCENE[terrain].art}</g>
    <path d={HEX} fill="none" stroke="#e9dcb8" strokeWidth="5" />
  </>
)

export function Farm({ colour, market }: { colour: string; market: boolean }) {
  return market ? (
    // A market town: church, two houses.
    <g stroke={INK} strokeWidth="2.200" strokeLinejoin="round">
      <path d="M-20 14V0l9-8 9 8v14z" fill={colour} />
      <path d="M-2 14v-24h11v24z" fill="#fff8e6" />
      <path d="M-4-10c0-5 5-5 7.500-13 2.500 8 7.500 8 7.500 13z" fill={colour} />
      <path d="M9 14V2l6-6 6 6v12z" fill={colour} />
      <path d="M3.500-23v-6M1-26.500h5" />
    </g>
  ) : (
    <g stroke={INK} strokeWidth="2.200" strokeLinejoin="round">
      <path d="M-12 11V-2h24v13z" fill="#fff8e6" />
      <path d="M-16-1 0-15 16-1z" fill={colour} />
      <path d="M-3 11V3h6v8z" fill={colour} />
    </g>
  )
}

export const Maibaum = () => (
  <g strokeLinecap="round">
    <path d="M0 0v-52" stroke={INK} strokeWidth="6.500" />
    <path d="M0 0v-52" stroke="#fff" strokeWidth="4" />
    <path d="M0 0v-52" stroke="#2f7fd6" strokeWidth="4" strokeDasharray="5 5" strokeLinecap="butt" />
    <ellipse cx="0" cy="-45" rx="8" ry="2.800" fill="none" stroke="#2f7a3a" strokeWidth="3" />
    <path d="M-9-32H9M-7-20H7" stroke={INK} strokeWidth="2" />
    <path d="M-9-31v5h5v-5zM4-31v5h5v-5z" fill="#d23a2e" stroke={INK} strokeWidth="1" />
    <path d="M0-62 5-52H-5z" fill="#2f7a3a" stroke={INK} strokeWidth="1.200" />
  </g>
)

/** Räuber Kneißl: hat, moustache, collar up. */
export const Robber = () => (
  <g stroke={INK} strokeWidth="1.800" strokeLinejoin="round" strokeLinecap="round">
    <ellipse cx="0" cy="19" rx="17" ry="5" fill="rgba(0,0,0,.35)" stroke="none" />
    <path d="M-14 18C-15 4-8-2 0-2S15 4 14 18z" fill="#4a3a2e" />
    <path d="M-7-1 0 7 7-1" fill="#a63a2c" />
    <circle cx="0" cy="-9" r="8.500" fill="#e8bd94" />
    <path d="M-15-14c8-4 22-4 30 0l-6-2c0-9-3-12-9-10-6-2-9 1-9 10z" fill="#26201c" />
    <path d="M9-20c5-2 6-8 5-12" stroke="#e9dcb8" strokeWidth="3" />
    <path d="M-6-4c3-3 5-2 6 0 1-2 3-3 6 0" stroke={INK} strokeWidth="2.600" fill="none" />
    <path d="M-3.500-10v.5M3.500-10v.5" strokeWidth="2.400" />
    <path d="M12 16-14-12" stroke="#6b4526" strokeWidth="3" />
  </g>
)

/** The bit of country behind the name screen. */
export function Backcloth() {
  const T: [Terrain, number, number, number][] = [['wood', -104, 0, 5], ['barley', 0, 0, 8], ['cheese', 104, 0, 10], ['salt', -156, 90, 6], ['hops', -52, 90, 9], ['cheese', 52, 90, 4], ['wood', 156, 90, 3], ['barley', -104, 180, 11], ['moor', 0, 180, 0], ['hops', 104, 180, 5]]
  return (
    <svg viewBox="-215 -70 430 320" className="gm-cloth" aria-hidden>
      <defs>
        <clipPath id="gm-hex">
          <path d={HEX} />
        </clipPath>
      </defs>
      {T.map(([t, x, y]) => (
        <g key={`${x} ${y}`} transform={`translate(${x} ${y})`}>
          <Tile terrain={t} />
        </g>
      ))}
      <path d="M-52 30V-30M0 60-52 30M0 60 52 30" stroke={INK} strokeWidth="13" strokeLinecap="round" />
      <path d="M-52 30V-30M0 60-52 30" stroke={COLOURS[0]} strokeWidth="8" strokeLinecap="round" />
      <path d="M0 60 52 30" stroke={COLOURS[1]} strokeWidth="8" strokeLinecap="round" />
      <g transform="translate(-52 -34) scale(1.350)"><Farm colour={COLOURS[0]} market={false} /></g>
      <g transform="translate(52 26) scale(1.350)"><Farm colour={COLOURS[1]} market /></g>
      <g transform="translate(-28 -30)"><Maibaum /></g>
      <g transform="translate(0 176) scale(1.300)"><Robber /></g>
    </svg>
  )
}
