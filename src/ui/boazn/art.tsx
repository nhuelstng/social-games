// Glasses, furniture and the street outside.
import { t } from '../../lang'
import type { ReactNode } from 'react'
import type { Gear, Item, Lure, Occasion, Trick } from '../../game/boazn/types'
import { Face } from './faces'

const ITEMS: Record<Item, ReactNode> = {
  helles: <><path d="M9 6h14l-2 23H11z" fill="#f2ae22" /><path d="M12 13l1 13" stroke="#ffd766" strokeWidth="2" /><path d="M7 8c-1-4 3-6 5-4 2-3 7-3 9 0 3-1 5 2 4 5-4 3-14 3-18-1z" fill="#fffaf0" stroke="#cdb98f" /></>,
  weiss: <><path d="M10 5h12c1 7-3 10-3 16l1 8h-8l1-8c0-6-4-9-3-16z" fill="#e39b2d" /><path d="M9 7c-1-4 3-6 5-4 2-2 6-2 7 0 3-1 4 3 2 5-4 2-10 2-14-1z" fill="#fffaf0" stroke="#cdb98f" /></>,
  schnaps: <><path d="M9 9h14l-3 18h-8z" fill="#dfeef0" opacity=".9" /><path d="M10 14h12l-2 11h-8z" fill="#f6dc8f" /><path d="M12 27h8v2h-8z" fill="#c4d8dc" /></>,
  spezi: <><path d="M9 8h14l-2 21H11z" fill="#6b3418" /><path d="M9 8h14l-.5 5H9.500z" fill="#a9572a" /><path d="M18 12L22 1" stroke="#e8dcc0" strokeWidth="2" /><circle cx="23" cy="9" r="4" fill="#f0a02c" /></>,
  leberkas: <><path d="M4 15C4 7 10 5 16 5s12 2 12 10z" fill="#d6934a" /><path d="M2 14h28l-2 6H5z" fill="#d97f73" /><path d="M4 20h24c0 6-5 7-12 7S4 26 4 20z" fill="#c07f3a" /><path d="M9 20l4 3 4-3" fill="#eebf2e" /></>,
  wasser: <><path d="M9 6h14l-2 23H11z" fill="#cfe6ee" opacity=".55" /><path d="M10 12h12l-1.5 16h-9z" fill="#8fc7de" /></>,
}
export const ItemIcon = ({ item }: { item: Item }) => (
  <svg className="bz-item" viewBox="0 0 32 32" aria-hidden>
    {ITEMS[item]}
  </svg>
)

const SIGNS: Record<Gear | Lure | Trick | Occasion, ReactNode> = {
  jukebox: <><path d="M6 30V13a10 10 0 0 1 20 0v17z" fill="#b3261e" /><path d="M10 18v-5a6 6 0 0 1 12 0v5z" fill="#f2b84b" /><path d="M10 21h12M10 25h12" stroke="#f3e6c8" strokeWidth="2" /></>,
  slot: <><rect x="4" y="4" width="22" height="25" rx="3" fill="#2f5d3a" /><rect x="7" y="9" width="16" height="9" fill="#f3e6c8" /><g fill="#b3261e"><circle cx="10" cy="14" r="2" /><circle cx="15" cy="14" r="2" /><circle cx="20" cy="14" r="2" /></g><path d="M29 8v10" stroke="#f2b84b" strokeWidth="2.5" /><circle cx="29" cy="7" r="2.5" fill="#b3261e" /></>,
  tv: <><path d="M10 2l6 6 6-6" stroke="#8a6a48" strokeWidth="2" fill="none" /><rect x="3" y="8" width="26" height="19" rx="3" fill="#6b4226" /><rect x="6" y="11" width="16" height="13" rx="2" fill="#4c8a4f" /><circle cx="14" cy="17" r="3" fill="none" stroke="#fff" /><path d="M14 11v13" stroke="#fff" /></>,
  door: <><rect x="6" y="2" width="20" height="28" rx="2" fill="#6b2f22" /><g fill="#f2b84b">{[8, 15, 22].flatMap((y) => [11, 16, 21].map((x) => <circle key={`${x}${y}`} cx={x} cy={y} r="1.3" />))}</g></>,
  sign: <><rect x="2" y="8" width="28" height="15" rx="7" fill="#241a16" /><path d="M8 19v-7l4 4 4-4v7M21 12v7M21 12h5M21 15.500h4M21 19h5" stroke="#ff6a4d" strokeWidth="2" fill="none" strokeLinecap="round" /></>,
  none: <path d="M8 16h16" stroke="#8a6a48" strokeWidth="3" strokeLinecap="round" />,
  cards: <><rect x="6" y="6" width="14" height="21" rx="2" fill="#f3e6c8" transform="rotate(-12 13 16)" /><rect x="13" y="6" width="14" height="21" rx="2" fill="#fffaf0" stroke="#c8b48a" transform="rotate(10 20 16)" /><path d="M21 13c-2-3-6 0-3 3l2 3 4-2c3-2 0-6-3-4z" fill="#b3261e" /></>,
  music: <><path d="M4 22L10 8l18 6-4 13z" fill="#a9682f" /><path d="M9 20l15 4M10 16l15 5M11 12l15 5" stroke="#f3e6c8" /></>,
  roast: <><ellipse cx="16" cy="22" rx="14" ry="6" fill="#f3e6c8" /><path d="M6 20c0-9 5-13 11-12 7 1 9 7 8 12z" fill="#9a5226" /><path d="M9 18l3-8M14 18l2-10M20 18l1-9" stroke="#e0a04c" strokeWidth="2" /></>,
  free: <>{ITEMS.helles}<path d="M22 20l8 8M30 20l-8 8" stroke="#b3261e" strokeWidth="3" /></>,
  rumour: <><path d="M3 5h22a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3H14l-7 7v-7H6a3 3 0 0 1-3-3z" fill="#f3e6c8" /><path d="M9 12h.1M15.5 12h.1M22 12h.1" stroke="#b3261e" strokeWidth="4" strokeLinecap="round" /></>,
  report: <><path d="M5 9c4-6 18-6 22 0l-4 4-4-3h-6l-4 3z" fill="#b3261e" /><path d="M9 14h14l3 13H6z" fill="#8f1d17" /><circle cx="16" cy="20" r="4" fill="#f3e6c8" /></>,
  send: <path d="M3 14h15V7l11 9-11 9v-7H3z" fill="#f2b84b" />,
  quiet: <><path d="M20 5a11 11 0 1 0 7 17A12 12 0 0 1 20 5z" fill="#f2d48b" /></>,
  football: <><circle cx="16" cy="16" r="12" fill="#fffaf0" /><path d="M16 10l6 4-2 7h-8l-2-7z" fill="#241a16" /><path d="M16 4v6M27 12l-5 2M23 26l-3-5M9 26l3-5M5 12l5 2" stroke="#241a16" strokeWidth="1.5" /></>,
  heat: <><circle cx="16" cy="16" r="7" fill="#f2ae22" /><path d="M16 2v4M16 26v4M2 16h4M26 16h4M6 6l3 3M23 23l3 3M26 6l-3 3M9 23l-3 3" stroke="#f2ae22" strokeWidth="2.5" strokeLinecap="round" /></>,
  payday: <><path d="M3 10h26v15H3z" fill="#5d8a5a" /><circle cx="16" cy="17.5" r="5" fill="#f3e6c8" /><path d="M18.5 15.500c-3-2-5 0-5 2s2 4 5 2M12.5 17h4" stroke="#2f5d3a" strokeWidth="1.5" fill="none" /></>,
  funeral: <path d="M14 3h4v8h7v4h-7v14h-4V15H7v-4h7z" fill="#cbbfa8" />,
  rain: <><path d="M9 15a6 6 0 0 1 1-12 8 8 0 0 1 14 3 5 5 0 0 1 0 9z" fill="#a9b7bd" /><path d="M10 19l-2 6M16 19l-2 8M22 19l-2 6" stroke="#8fc7de" strokeWidth="2.5" strokeLinecap="round" /></>,
  fete: <><path d="M2 6c9 6 19 6 28 0" stroke="#cbbfa8" strokeWidth="1.5" fill="none" /><path d="M5 8l5 2-4 6zM13 10.500l6 0-3 7zM22 10l5-2-1 8z" fill="#b3261e" /><path d="M10 29c0-8 12-8 12 0z" fill="#f2ae22" /></>,
}
export const Sign = ({ name }: { name: keyof typeof SIGNS }) => (
  <svg className="bz-sign" viewBox="0 0 32 32" aria-hidden>
    {SIGNS[name]}
  </svg>
)

/** The pages of the day. */
export type Tab = 'shelf' | 'board' | 'gear' | 'tricks' | 'people'
export const TABS: [Tab, string][] = [['shelf', 'Shelf'], ['board', 'Board'], ['gear', 'Fittings'], ['tricks', 'Tricks'], ['people', 'Regulars']]
export const WINDOW = ['The neighbour is asleep', 'Her light is on', 'She is at the window', 'She has the phone in her hand!']
/** The window across the street. What she does tells how long this can go on. */
export function Neighbour({ heat }: { heat: number }) {
  const stage = heat < 12 ? 0 : heat < 42 ? 1 : heat < 72 ? 2 : 3
  const word = t(WINDOW[stage])
  return (
    <span className={`bz-window s${stage}`} role="img" aria-label={word} title={word}>
      <svg viewBox="0 0 48 44" aria-hidden>
        <rect x="1" y="1" width="46" height="42" rx="2" fill="#8a7a66" />
        <rect x="5" y="5" width="38" height="34" fill={stage ? '#f5cf73' : '#1b2430'} />
        {stage > 1 && (
          <g fill="#2a1a14">
            <circle cx="24" cy="21" r="8" />
            <circle cx="21" cy="12" r="4" />
            <circle cx="27" cy="12" r="4" />
            <path d="M10 39c0-9 7-11 14-11s14 2 14 11z" />
            {stage > 2 && <path d="M31 15l4 1-2 13-4-1z" fill="#b3261e" />}
          </g>
        )}
        <path d="M24 5v34M5 20h38" stroke="#8a7a66" strokeWidth={stage > 1 ? 0 : 2.5} />
        <path d="M5 5h9c-1 12-4 20-9 24zM43 5h-9c1 12 4 20 9 24z" fill="#e7dcc4" opacity=".85" />
      </svg>
    </span>
  )
}

/** The back wall: a stag, two pennants, a photo of better days, and whatever the landlord has bought. */
export function Wall({ gear }: { gear: Gear[] }) {
  return (
    <div className="bz-wall" aria-hidden>
      <svg viewBox="0 0 60 60">
        <path d="M22 30C10 28 6 18 8 6M10 18L2 14M14 25L6 26M38 30c12-2 16-12 14-24M50 18l8-4M46 25l8 1" stroke="#cbb58a" strokeWidth="3.4" fill="none" strokeLinecap="round" />
        <path d="M22 28c-4-2-8-1-10 1 3 4 7 5 11 4zM38 28c4-2 8-1 10 1-3 4-7 5-11 4z" fill="#8a5a34" />
        <path d="M22 28c4-4 12-4 16 0 1 10-2 16-4 24-2 4-6 4-8 0-2-8-5-14-4-24z" fill="#9c6a3f" />
        <circle cx="25.5" cy="35" r="1.8" fill="#1c120c" /><circle cx="34.5" cy="35" r="1.8" fill="#1c120c" />
        <ellipse cx="30" cy="51" rx="4" ry="3" fill="#1c120c" />
      </svg>
      <svg viewBox="0 0 60 60">
        <path d="M4 8h22L15 50z" fill="#b3261e" /><path d="M9 14h12l-6 22z" fill="#f3e6c8" />
        <path d="M34 8h22L45 46z" fill="#3f7fae" /><path d="M39 14h12l-6 18z" fill="#fffaf0" />
      </svg>
      <svg viewBox="0 0 60 60">
        <rect x="6" y="10" width="48" height="36" fill="#7d4a2b" /><rect x="10" y="14" width="40" height="28" fill="#d8c39a" />
        <g fill="#6d5940">{[17, 26, 35, 43].map((x, i) => <g key={x}><circle cx={x} cy={25 + (i % 2) * 2} r="3.6" /><path d={`M${x - 5} 42c0-12 10-12 10 0z`} /></g>)}</g>
      </svg>
      {gear.map((g) => <Sign key={g} name={g} />)}
    </div>
  )
}

/** Drawn on a beer mat, five by five. */
export function Tally({ n }: { n: number }) {
  const five = Math.floor(n / 5), rest = n % 5, w = five * 34 + rest * 7 + 6
  return (
    <svg className="bz-tally" viewBox={`0 0 ${Math.max(10, w)} 26`} style={{ width: Math.max(10, w) * 0.8 }} aria-hidden>
      <g stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
        {Array.from({ length: five }, (_, k) => (
          <g key={k}>
            {[0, 1, 2, 3].map((i) => <path key={i} d={`M${5 + k * 34 + i * 7} 4l-1 18`} />)}
            <path d={`M${1 + k * 34} 19l28-12`} />
          </g>
        ))}
        {Array.from({ length: rest }, (_, i) => <path key={i} d={`M${5 + five * 34 + i * 7} 4l-1 18`} />)}
      </g>
    </svg>
  )
}

/** The place itself, behind the name screen: three regulars under the lamp. */
export function Stube() {
  return (
    <div className="bz-stube" aria-hidden>
      <i className="lamp" />
      <div className="three">
        <Face who="girgl" mood={80} pegel={70} />
        <Face who="gerda" mood={50} pegel={35} />
        <Face who="sepp" mood={30} pegel={10} />
      </div>
      <i className="bar" />
    </div>
  )
}
