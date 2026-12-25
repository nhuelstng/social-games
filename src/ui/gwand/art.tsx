// The clubs' crests, the horn buttons, and the two gentlemen of the last
// screen, one of whom is about to lose his trousers.
import type { ReactNode } from 'react'
import type { Row, VereinId } from '../../game/gwand/cards'
import { Mug } from './mug'

const SHIELD = 'M4 4H44V26C44 38 34 46 24 50 14 46 4 38 4 26Z'
const EMBLEM: Record<VereinId, { cloth: string; art: ReactNode }> = {
  oberland: {
    cloth: '#2f6b45',
    art: (
      <>
        <path d="M4 36 17 14 24 25 31 17 44 34V26C44 38 34 46 24 50 14 46 4 38 4 26Z" fill="#dfeaf2" />
        <path d="M4 40 16 30 24 36 34 28 44 38C38 46 30 48 24 50 16 47 8 43 4 40Z" fill="#1f4a30" />
        <g transform="translate(24 38)" fill="#fdf8ea">
          {[0, 60, 120, 180, 240, 300].map((a) => (
            <ellipse key={a} cx="0" cy="-4.5" rx="2" ry="4" transform={`rotate(${a})`} />
          ))}
          <circle r="2.2" fill="#e4b84a" />
        </g>
      </>
    ),
  },
  kloster: {
    cloth: '#6b4a32',
    art: (
      <>
        <path d="M17 48V25H31V48C29 49 26 50 24 50S19 49 17 48Z" fill="#fdf8ea" />
        <path d="M15 25C13 18 20 17 22 12L24 7 26 12C28 17 35 18 33 25Z" fill="#3f7a6a" />
        <path d="M24 3V9M21.5 5.5H26.5" stroke="#e4b84a" strokeWidth="1.6" />
        <path d="M21 32H27V38C27 34 21 34 21 38Z" fill="#54371f" />
        <circle cx="24" cy="29" r="2" fill="#54371f" />
      </>
    ),
  },
  minga: {
    cloth: '#1f2126',
    art: (
      <>
        <path d="M11 45V20H20V48.5ZM28 48.5V20H37V45Z" fill="#c2694a" />
        <path d="M10 20C10 13 14 11 15.5 8 17 11 21 13 21 20ZM27 20C27 13 31 11 32.5 8 34 11 38 13 38 20Z" fill="#4d9a80" />
        <path d="M20 32H28V50L24 50 20 48.5Z" fill="#a9553a" />
        <path d="M13.5 25H17.5V31H13.5ZM30.5 25H34.5V31H30.5Z" fill="#3a1712" />
        <path d="M4 4H44V7H4Z" fill="#e4b84a" />
      </>
    ),
  },
  franken: {
    cloth: '#c23a30',
    art: <path d="M4 4H44V18L37.3 27 30.7 18 24 27 17.3 18 10.7 27 4 18Z" fill="#fdf8ea" />,
  },
}
export const CLOTH = Object.fromEntries(Object.entries(EMBLEM).map(([k, v]) => [k, v.cloth])) as Record<VereinId, string>

export function Crest({ id, size = 40 }: { id: VereinId; size?: number }) {
  const { cloth, art } = EMBLEM[id]
  return (
    <svg className="gw-crest" width={size} height={(size * 54) / 48} viewBox="0 0 48 54" aria-hidden>
      <clipPath id={`gw-shield-${id}`}>
        <path d={SHIELD} />
      </clipPath>
      <path d={SHIELD} fill={cloth} />
      <g clipPath={`url(#gw-shield-${id})`}>{art}</g>
      <path d={SHIELD} fill="none" stroke="#f3e3b8" strokeWidth="2.6" />
      <path d={SHIELD} fill="none" stroke="#8c6a2a" strokeWidth="1" strokeDasharray="3 2" />
    </svg>
  )
}

/** A trouser button, or the loose thread where one used to be. */
export const Button = ({ on }: { on: boolean }) => (
  <svg className={`gw-button ${on ? '' : 'off'}`} viewBox="0 0 20 20" aria-hidden>
    {on ? (
      <>
        <circle cx="10" cy="11" r="8.5" fill="#000" opacity="0.3" />
        <circle cx="10" cy="10" r="8.5" fill="#eadfc2" />
        <circle cx="10" cy="10" r="6" fill="none" stroke="#a98f5c" strokeWidth="1.5" />
        <path d="M8 8 12 12M12 8 8 12" stroke="#a13a3a" strokeWidth="1.5" strokeLinecap="round" />
        <g fill="#5a4a2c">
          <circle cx="8" cy="8" r="1.1" />
          <circle cx="12" cy="8" r="1.1" />
          <circle cx="8" cy="12" r="1.1" />
          <circle cx="12" cy="12" r="1.1" />
        </g>
      </>
    ) : (
      <path d="M8 9C5 5 9 3 10 7 12 3 16 6 12 10 16 14 11 17 10 12 7 16 3 12 8 9Z" stroke="#e58f73" strokeWidth="1.3" fill="none" />
    )}
  </svg>
)

export const ROW_ICON: Record<Row, ReactNode> = {
  0: <path d="M3 9H21V12H3ZM6 12V20M18 12V20M9 3H14V9H9ZM14 4.5H16.5V7.5H14" />,
  1: <path d="M8 3V12C8 15 5 15 3 18V20H13V16C16 16 21 17 21 20M13 16V3ZM8 7H13" />,
  2: <path d="M9 18V5L20 3V16M9 18A3 2.4 0 1 1 3 18 3 2.4 0 0 1 9 18ZM20 16A3 2.4 0 1 1 14 16 3 2.4 0 0 1 20 16Z" />,
}
export const RowIcon = ({ r }: { r: Row }) => (
  <svg className="gw-rowicon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" aria-hidden>
    {ROW_ICON[r]}
  </svg>
)

/**
 * He stands there in full Tracht. `down`: both buttons are gone, and gravity
 * does the rest (the falling is CSS, see .gw-breeches).
 */
export function Gentleman({ cloth, down }: { cloth: string; down: boolean }) {
  return (
    <svg className={`gw-man ${down ? 'down' : 'proud'}`} viewBox="0 0 120 190" aria-hidden>
      <ellipse cx="60" cy="182" rx="40" ry="6" fill="#000" opacity="0.25" />
      {/* legs, socks, shoes */}
      <path d="M45 112H57V172H45ZM63 112H75V172H63Z" fill="#e9b48c" />
      <path d="M43.5 146H58V172H43.5ZM62 146H76.5V172H62Z" fill="#dfe5e0" />
      <path d="M43.5 146H58V151H43.5ZM62 146H76.5V151H62Z" fill="#3c6b46" />
      <path d="M36 172H58V181H33C32 176 34 173 36 172ZM62 172H84C86 173 88 176 87 181H62Z" fill="#3a2416" />
      {/* what was never meant to be seen */}
      <path d="M41 96H79L82 128H62L60 116 58 128H38Z" fill="#fdf8ea" />
      <g fill="#d8432f">
        {[[48, 106], [60, 104], [72, 106], [46, 119], [74, 119]].map(([x, y]) => (
          <path key={`${x}${y}`} d={`M${x} ${y + 4}C${x - 6} ${y - 1} ${x - 3} ${y - 4} ${x} ${y - 1} ${x + 3} ${y - 4} ${x + 6} ${y - 1} ${x} ${y + 4}Z`} />
        ))}
      </g>
      {/* shirt */}
      <path d="M38 62C44 56 52 55 60 55S76 56 82 62L80 102H40Z" fill="#f4ecd8" />
      <path d="M60 58V100" stroke="#cfc4a6" strokeWidth="1.5" />
      <g className="gw-breeches">
        <path d="M39 94H81L85 142H63L60 122 57 142H35Z" fill="#7a4d2b" />
        <path d="M39 94H81V101H39Z" fill="#5a3518" />
        <path d="M50 101V116H70V101" fill="none" stroke="#3c6b46" strokeWidth="2.4" />
        <path d="M36 136H57.5M62.5 136H84" stroke="#3c6b46" strokeWidth="2.4" />
      </g>
      <g className="gw-braces">
        <path d="M46 57 50 95M74 57 70 95" stroke={cloth} strokeWidth="7" />
        <path d="M46 57 50 95M74 57 70 95" stroke="#f3e3b8" strokeWidth="1.3" strokeDasharray="3 2.5" />
        <path d="M48 76H72" stroke={cloth} strokeWidth="8" />
        <circle cx="50" cy="96" r="3.6" fill="#eadfc2" stroke="#8c6a2a" />
        <circle cx="70" cy="96" r="3.6" fill="#eadfc2" stroke="#8c6a2a" />
      </g>
      {/* arms */}
      {down ? (
        <path d="M40 64C30 74 30 88 50 104M80 64C90 74 90 88 70 104" stroke="#f4ecd8" strokeWidth="11" fill="none" strokeLinecap="round" />
      ) : (
        <>
          <path d="M40 65C26 76 26 90 42 98" stroke="#f4ecd8" strokeWidth="11" fill="none" strokeLinecap="round" />
          <path d="M80 65C92 62 98 52 98 40" stroke="#f4ecd8" strokeWidth="11" fill="none" strokeLinecap="round" />
          <Mug x={91} y={15} s={1.25} />
        </>
      )}
      <circle cx={down ? 53 : 43} cy={down ? 105 : 98} r="5.5" fill="#e9b48c" />
      {down && <circle cx="67" cy="105" r="5.5" fill="#e9b48c" />}
      {!down && <circle cx="98" cy="37" r="5.5" fill="#e9b48c" />}
      {/* head */}
      <path d="M54 46H66V58Q60 63 54 58Z" fill="#d9a07a" />
      <ellipse cx="60" cy="36" rx="14.5" ry="16.5" fill="#e9b48c" />
      <circle cx="51" cy="42" r="4" fill="#d2533a" opacity={down ? 0.7 : 0.35} />
      <circle cx="69" cy="42" r="4" fill="#d2533a" opacity={down ? 0.7 : 0.35} />
      <circle cx="54.5" cy="35" r={down ? 3 : 1.9} fill={down ? '#fff' : '#2b2320'} />
      <circle cx="65.5" cy="35" r={down ? 3 : 1.9} fill={down ? '#fff' : '#2b2320'} />
      {down && <path d="M54.5 35V36.5M65.5 35V36.5" stroke="#2b2320" strokeWidth="2.4" strokeLinecap="round" />}
      <path d="M60 41C55 38 50 41 47 46 53 46.5 58 46 60 44 62 46 67 46.5 73 46 70 41 65 38 60 41Z" fill="#5b3a22" />
      {down ? <ellipse cx="60" cy="49" rx="3" ry="2.5" fill="#5a1f1a" /> : <path d="M55 48Q60 53 65 48Z" fill="#fff8ec" stroke="#7a2f25" />}
      <path d="M74 20C74 8 79 0 83-1 86 6 84 16 79 22Z" fill="#7c5a3a" />
      <path d="M45 24C45 10 52 7 60 10 68 7 75 10 75 24Z" fill="#3c6b46" />
      <path d="M45 20H75V24H45Z" fill="#d8a640" />
      <ellipse cx="60" cy="25" rx="21" ry="4" fill="#335c3c" />
    </svg>
  )
}

/** On the menu dial: a pair of Lederhosen with one button left. Dark on cream. */
export const BREECHES_BADGE = `<svg viewBox="0 0 64 64" aria-hidden="true"><g fill="#222a38"><path d="M16 24H48L52 58H36L32 40 28 58H12Z"/><path d="M19 4 25 24M45 4 39 24" stroke="#222a38" stroke-width="6"/><path d="M21 13H43" stroke="#222a38" stroke-width="6"/></g><circle cx="24" cy="27" r="4" fill="#efe6d2"/><path d="M39 27C43 20 48 26 42 29 48 33 40 37 39 31" stroke="#efe6d2" stroke-width="2" fill="none"/><path d="M26 34V41H38V34M15 52H27M37 52H49" stroke="#efe6d2" stroke-width="2" fill="none"/></svg>`
