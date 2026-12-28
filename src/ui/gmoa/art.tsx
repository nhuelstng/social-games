// Pictures for Gmoa: goods, the painted land, farms, the Maibaum, and Kneißl himself.
import type { ReactNode } from 'react'
import { t } from '../../lang'
import type { Good, Sign, Terrain } from '../../game/gmoa/board'
import type { House } from '../../game/gmoa/rules'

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
/** A favour somebody owes: a note with a promise on it. */
export const FavourIcon = () => (
  <svg viewBox="0 0 24 25" className="gm-good" aria-hidden stroke={INK} strokeWidth={1.8} strokeLinejoin="round" strokeLinecap="round">
    <path d="M5 3h14v17l-3-2-2 3-3-3-3 3-3-2z" fill="#fdf1d6" />
    <path d="M12 13.5c-6-4-3-7 0-4.5 3-2.5 6 .5 0 4.5z" fill="#c8372d" strokeWidth={1.2} />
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
  lake: {
    ground: '#4f9cc4',
    art: (
      <>
        <path d="M-52-10C-30-24 0-4 52-22v52L0 60l-52-30z" fill="#4188b4" />
        <path d="M-40-26q7-6 14 0t14 0M4-38q7-6 14 0M-42 12q7-6 14 0t14 0M12 22q7-6 14 0t14 0M-18 40q7-6 14 0t14 0" stroke="#d6eef8" strokeWidth="3" fill="none" />
        <path d="M-8-4H24L17 6H-1z" fill="#8a5630" stroke={INK} strokeWidth="2" />
        <path d="M7-4v-28l17 22H7" fill="#fff8e6" stroke={INK} strokeWidth="2" />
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

/** On its field, like the little board that says what grows there. */
export const FieldSign = ({ sign }: { sign: Sign }) => (
  <>
    <circle r="20" fill="#fdf3d9" stroke={INK} strokeWidth="2.200" />
    <g transform="scale(.92)"><SignArt sign={sign} /></g>
  </>
)

/** A farm, or what it has grown into: barn, tavern, chapel. */
export function Farm({ colour, house }: { colour: string; house: House | null }) {
  switch (house) {
    case 'stadl':
      return (
        <g stroke={INK} strokeWidth="2.200" strokeLinejoin="round">
          <path d="M-19 14V-3h38v17z" fill="#a8733f" />
          <path d="M-12-3V14M-5-3V14M5-3V14M12-3V14" strokeWidth="1.200" />
          <path d="M-24-1-15-19h30l9 18z" fill={colour} />
          <path d="M-7 14V2H7v12z" fill="#5d3a1c" />
          <path d="M-7 14 7 2M-7 2 7 14" stroke="#e2b47c" strokeWidth="1.800" />
        </g>
      )
    case 'wirt':
      return (
        <g stroke={INK} strokeWidth="2.200" strokeLinejoin="round">
          <path d="M-17 14V-7h34v21z" fill="#fff8e6" />
          <path d="M-22-5 0-22 22-5z" fill={colour} />
          <path d="M-4 14V4h8v10z" fill="#6b4526" />
          <path d="M-13-1h6v6h-6zM7-1h6v6H7z" fill="#ffd978" />
          <path d="M17-4h9M24-4v3" fill="none" />
          <circle cx="24" cy="4" r="5" fill="#ffd23e" />
        </g>
      )
    case 'kapelle':
      return (
        <g stroke={INK} strokeWidth="2.200" strokeLinejoin="round">
          <path d="M-4 14V0l10-8 10 8v14z" fill={colour} />
          <path d="M-15 14v-26h12v26z" fill="#fff8e6" />
          <path d="M-17-10c0-6 5-6 8-14 3 8 8 8 8 14z" fill={colour} />
          <path d="M-9-24v-7M-12-28h6" fill="none" />
          <path d="M4 14V8a3 3 0 0 1 6 0v6z" fill="#fff8e6" />
        </g>
      )
    default:
      return (
        <g stroke={INK} strokeWidth="2.200" strokeLinejoin="round">
          <path d="M-12 11V-2h24v13z" fill="#fff8e6" />
          <path d="M-16-1 0-15 16-1z" fill={colour} />
          <path d="M-3 11V3h6v8z" fill={colour} />
        </g>
      )
  }
}

const CLOUD = 'M-12 4a6 6 0 0 1 1-12 8.500 8.500 0 0 1 16-2 6.500 6.500 0 0 1 6 14z'
/** The weather a field waits for. Told apart by shape, not only by colour. Drawn around (0, 0), 32 wide. */
const SIGN: Record<Sign, ReactNode> = {
  sun: (
    <>
      <path d="M0-14v28M-14 0h28M-10-10l20 20M10-10-10 10" stroke="#e08a12" strokeWidth="3" />
      <circle r="7.500" fill="#ffc62e" stroke={INK} strokeWidth="1.800" />
    </>
  ),
  rain: (
    <>
      <path d={CLOUD} fill="#c3d2de" stroke={INK} strokeWidth="1.800" />
      <path d="M-7 8l-3 6M1 8l-3 6M9 8l-3 6" stroke="#2467b0" strokeWidth="3" />
    </>
  ),
  wind: <path d="M-14-5H5c6 0 6-8 0-8-3 0-4 2-4 4M-14 2h22c7 0 7 9 0 9-3 0-4-2-4-4M-14 9H-3" stroke="#2f8a7c" strokeWidth="3.200" fill="none" />,
  fog: <path d="M-13-9c4-4 8 4 13 0s9 4 13 0M-13 0c4-4 8 4 13 0s9 4 13 0M-13 9c4-4 8 4 13 0s9 4 13 0" stroke="#75808c" strokeWidth="3.400" fill="none" />,
  storm: (
    <>
      <path d={CLOUD} fill="#6e6690" stroke={INK} strokeWidth="1.800" />
      <path d="M2-3-5 6h5l-3 9L8 3H2l4-6z" fill="#ffd23e" stroke={INK} strokeWidth="1.400" />
    </>
  ),
  frost: <path d="M0-14v28M-12-7l24 14M12-7-12 7M-4-12l4 4 4-4M-4 12l4-4 4 4M-13-2l5-2-1-5M13 2l-5 2 1 5M13-2l-5-2 1-5M-13 2l5 2-1 5" stroke="#3a8fd0" strokeWidth="2.400" fill="none" />,
}
export const SignArt = ({ sign }: { sign: Sign }) => <g strokeLinecap="round" strokeLinejoin="round">{SIGN[sign]}</g>
export const SIGN_NAME: Record<Sign, string> = { sun: 'sun', rain: 'rain', wind: 'wind', fog: 'fog', storm: 'thunder', frost: 'frost' }
export const SignIcon = ({ sign, className = '' }: { sign: Sign; className?: string }) => (
  <svg viewBox="-17 -17 34 34" className={`gm-sign ${className}`} role="img" aria-label={t(SIGN_NAME[sign])}><SignArt sign={sign} /></svg>
)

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
  const T: [Terrain, number, number, Sign | null][] = [['wood', -104, 0, 'rain'], ['barley', 0, 0, 'sun'], ['cheese', 104, 0, 'fog'], ['salt', -156, 90, 'frost'], ['hops', -52, 90, 'wind'], ['cheese', 52, 90, 'storm'], ['wood', 156, 90, 'sun'], ['barley', -104, 180, 'sun'], ['lake', 0, 180, null], ['hops', 104, 180, 'rain']]
  return (
    <svg viewBox="-215 -70 430 320" className="gm-cloth" aria-hidden>
      <defs>
        <clipPath id="gm-hex">
          <path d={HEX} />
        </clipPath>
      </defs>
      {T.map(([t, x, y, sign]) => (
        <g key={`${x} ${y}`} transform={`translate(${x} ${y})`}>
          <Tile terrain={t} />
          {sign && <FieldSign sign={sign} />}
        </g>
      ))}
      <path d="M-52 30V-30M0 60-52 30M0 60 52 30" stroke={INK} strokeWidth="13" strokeLinecap="round" />
      <path d="M-52 30V-30M0 60-52 30" stroke={COLOURS[0]} strokeWidth="8" strokeLinecap="round" />
      <path d="M0 60 52 30" stroke={COLOURS[1]} strokeWidth="8" strokeLinecap="round" />
      <g transform="translate(-52 -34) scale(1.350)"><Farm colour={COLOURS[0]} house={null} /></g>
      <g transform="translate(52 26) scale(1.350)"><Farm colour={COLOURS[1]} house="kapelle" /></g>
      <g transform="translate(-28 -30)"><Maibaum /></g>
      <g transform="translate(-66 92) scale(1.300)"><Robber /></g>
    </svg>
  )
}
