// Noon on the village square: the maypole on one side, a black and white border
// post on the other.
import type { ReactNode } from 'react'
import { t } from '../../lang'
import type { Power } from '../../game/geheimrat/game'
import { INK, SKIN } from './heads'

// ---------- small signs ----------
export const LocalMark = () => (
  <g>
    <path d="M6-3H10.5C14.5-3 14.5 7 10.5 7H6" stroke="#8fb9d6" strokeWidth="2.4" fill="none" />
    <path d="M-7-6H7L6 10H-6Z" fill="#e8a92e" />
    <path d="M-3.8-1V7M0-1V7M3.8-1V7" stroke="#c07d14" strokeWidth="1.3" />
    <path d="M-7-3C-11-4-10-9-6.5-9-5.5-13-1-13 0-10.5 2-13 6-12 6.5-9 10-9 10-4 7-3 5-4 3-1.500 1-3-1-1-3-1-4-3Z" fill="#fff" stroke="#9db4c2" strokeWidth="0.8" />
  </g>
)
export const PrussianMark = ({ c = '#fff' }: { c?: string }) => (
  <g fill={c}>
    <path d="M-1.6-6 0-14 1.6-6Z" />
    <path d="M-9 5C-10-4-5-7 0-7S10-4 9 5Z" />
    <path d="M-11 5C-5 2 5 2 11 5L10 8C4 5-4 5-10 8Z" />
  </g>
)

const POWER: Record<Power, ReactNode> = {
  drawer: <path d="M-9-7H9V8H-9ZM-9 0H9M-2-3.5H2M-2 4H2" />,
  papers: <path d="M-7-9H7V9H-7ZM-3 5H3M-4 2H4M0-6A2.5 2.5 0 1 1 0-1 2.5 2.5 0 0 1 0-6Z" />,
  chain: <path d="M-9-7C-8 1-4 4 0 4S8 1 9-7M0 4A3 3 0 1 1 0 10 3 3 0 0 1 0 4Z" />,
  ticket: <path d="M-10-5H10V-1.5A1.8 1.8 0 0 0 10 2V6H-10V2A1.8 1.8 0 0 0-10-1.5ZM4-5V6M-6-1H0M-6 2H-1" />,
}
export const PowerIcon = ({ p, size = 24 }: { p: Power; size?: number }) => (
  <svg className="gh-icon" width={size} height={size} viewBox="-12 -12 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" aria-hidden>
    {POWER[p]}
  </svg>
)
export const ChainIcon = () => (
  <svg className="gh-badge" viewBox="0 0 24 24" aria-hidden>
    <path d="M3 3C4 13 8 16 12 16S20 13 21 3" stroke="#c08a1e" strokeWidth="3" strokeDasharray="2.5 1.5" fill="none" />
    <circle cx="12" cy="18" r="5" fill="#f2b632" stroke="#8c6212" strokeWidth="1.4" />
  </svg>
)
export const QuillIcon = () => (
  <svg className="gh-badge" viewBox="0 0 24 24" aria-hidden>
    <path d="M21 2C11 3 6 9 5 17L3 22 8 18C16 17 21 11 21 2Z" fill="#fff" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
    <path d="M5 18 15 8" stroke={INK} strokeWidth="1.3" />
  </svg>
)

// ---------- the square ----------
const Hills = () => (
  <>
    <path d="M0 150 52 96 86 128 128 78 176 132 214 92 262 138 306 104 346 134 390 108V230H0Z" fill="#8fb6cf" />
    <path d="M128 78 146 98 136 95 128 102 118 94 112 97ZM52 96 64 107 54 105 44 109 40 108ZM214 92 226 104 214 101 204 106Z" fill="#fff" />
    <path d="M0 176C60 150 130 168 200 158S330 150 390 166V230H0Z" fill="#8dbb63" />
    <path d="M0 200C80 184 150 200 230 190S340 188 390 196V230H0Z" fill="#74a550" />
  </>
)
const Church = () => (
  <g transform="translate(176 104)">
    <path d="M0 40H18V84H0ZM18 58H48V84H18Z" fill="#fffaf0" />
    <path d="M16 60 33 44 51 60Z" fill="#c2563a" />
    <path d="M-2 40C-3 32 5 30 6 24L9 16 12 24C13 30 21 32 20 40Z" fill="#3f7a6a" />
    <path d="M9 9V17M6 12H12" stroke="#c08a1e" strokeWidth="1.8" />
    <circle cx="9" cy="50" r="4" fill="#fff" stroke={INK} strokeWidth="1.2" />
    <path d="M9 47V50H11" stroke={INK} strokeWidth="1" fill="none" />
    <path d="M25 66H30V74H25ZM36 66H41V74H36Z" fill="#7fb0d0" />
  </g>
)

/** Where the signs hang, alternately left and right of the pole, bottom to top. */
const spot = (i: number, gap: number, base: number) => ({ x: i % 2 ? 1 : -1, y: base - i * gap })

function Sign({ i, side, hung, power, fresh, mark }: { i: number; side: 'local' | 'prussian'; hung: boolean; power?: Power | null; fresh?: boolean; mark?: boolean }) {
  const local = side === 'local'
  const { x, y } = spot(i, local ? 25 : 21, local ? 182 : 184)
  const cx = x * 34
  return (
    <g>
      <path d={`M0 ${y - 13}H${x * 50}`} stroke={local ? '#8a5a2c' : INK} strokeWidth="3" />
      <g transform={`translate(${cx} ${y})`}>
        <g className={fresh ? 'gh-hang' : ''}>
          {hung ? (
            <>
              <path d="M-19-11H19V12H-19Z" fill={local ? '#2f7fbf' : '#1c2733'} />
              <path d="M-16.5-8.5H16.5V9.5H-16.5Z" fill={local ? '#fff' : '#1c2733'} stroke={local ? 'none' : '#fff'} strokeWidth="1.3" />
              <g transform={local ? 'translate(1 1) scale(0.85)' : 'translate(0 3) scale(0.85)'}>{local ? <LocalMark /> : <PrussianMark />}</g>
            </>
          ) : (
            <>
              <path d="M-19-11H19V12H-19Z" fill="#fff" fillOpacity={mark ? 0.85 : 0.5} stroke={mark ? '#a52a20' : local ? '#2f7fbf' : INK} strokeWidth="1.6" strokeDasharray={mark ? undefined : '3.5 2.5'} />
              {power && (
                <g transform="scale(0.8)" fill="none" stroke={INK} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
                  {POWER[power]}
                </g>
              )}
            </>
          )}
        </g>
      </g>
    </g>
  )
}

/** The whole state of the village in one picture. */
export function Square({ local, prussian, powers, fresh }: { local: number; prussian: number; powers: (Power | null)[]; fresh?: 'local' | 'prussian' | null }) {
  return (
    <svg className="gh-square" viewBox="0 18 390 196" preserveAspectRatio="xMidYMax slice" aria-hidden>
      <g fill="#fff" opacity="0.9" transform="translate(4 16)">
        <path d="M150 34C140 34 140 22 151 23 154 13 170 13 173 22 184 19 188 34 178 34Z" />
        <path d="M228 58C221 58 221 49 229 50 231 43 243 43 245 49 253 47 255 58 248 58Z" />
      </g>
      <Hills />
      <Church />
      <g transform="translate(82 0)">
        <clipPath id="gh-pole">
          <path d="M-5 46H5L6 214H-6Z" />
        </clipPath>
        <path d="M-5 46H5L6 214H-6Z" fill="#fff" />
        <g clipPath="url(#gh-pole)" stroke="#2f7fbf" strokeWidth="9">
          {Array.from({ length: 11 }, (_, i) => (
            <path key={i} d={`M-14 ${38 + i * 19}L14 ${22 + i * 19}`} />
          ))}
        </g>
        <g transform="translate(0 20)">
        <path d="M0 0 9 18H4L12 32H-12L-4 18H-9Z" fill="#2f6b45" />
        <ellipse cx="0" cy="38" rx="19" ry="6" fill="none" stroke="#3f8a55" strokeWidth="5" />
        <path d="M-17 40V50M17 40V50M0 44V54" stroke="#d2413a" strokeWidth="2.5" />
        </g>
        {Array.from({ length: 5 }, (_, i) => (
          <Sign key={i} i={i} side="local" hung={i < local} fresh={fresh === 'local' && i === local - 1} />
        ))}
      </g>
      <g transform="translate(308 0)">
        <clipPath id="gh-post">
          <path d="M-7 52H7V214H-7Z" />
        </clipPath>
        <path d="M-7 52H7V214H-7Z" fill="#fff" />
        <g clipPath="url(#gh-post)" stroke={INK} strokeWidth="10">
          {Array.from({ length: 10 }, (_, i) => (
            <path key={i} d={`M-16 ${52 + i * 21}L16 ${36 + i * 21}`} />
          ))}
        </g>
        <g transform="translate(0 20)">
          <path d="M-10 26H10V33H-10Z" fill={INK} />
          <circle cx="0" cy="18" r="8.5" fill="#e4b84a" />
          <path d="M-2.5 10 0 0 2.5 10Z" fill="#e4b84a" />
        </g>
        {Array.from({ length: 6 }, (_, i) => (
          <Sign key={i} i={i} side="prussian" hung={i < prussian} power={powers[i]} mark={i === 5} fresh={fresh === 'prussian' && i === prussian - 1} />
        ))}
      </g>
    </svg>
  )
}

/** Three mugs on the Stammtisch: how much patience is left. */
export const Patience = ({ fails }: { fails: number }) => (
  <span className="gh-patience" role="img" aria-label={t('{n} of 3 elections failed in a row', { n: fails })}>
    {[0, 1, 2].map((i) => (
      <svg key={i} viewBox="-11 -14 28 26" aria-hidden>
        {i < 3 - fails ? (
          <LocalMark />
        ) : (
          <>
            <path d="M6-3H10.5C14.5-3 14.5 7 10.5 7H6" stroke="#6f8ca3" strokeWidth="2" fill="none" />
            <path d="M-7-8H7L6 10H-6Z" fill="#fff" fillOpacity="0.6" stroke="#6f8ca3" strokeWidth="1.6" />
          </>
        )}
      </svg>
    ))}
  </span>
)

/** One way, second class. */
export const Train = () => (
  <svg className="gh-train" viewBox="0 0 300 96" aria-hidden>
    <path d="M0 88H300" stroke={INK} strokeWidth="3" />
    <path d="M0 93H300" stroke="#8a5a2c" strokeWidth="5" strokeDasharray="12 9" />
    <g className="gh-ride">
      <g fill="#fff" opacity="0.9">
        <circle cx="66" cy="12" r="9" />
        <circle cx="82" cy="6" r="7" />
        <circle cx="98" cy="10" r="10" />
      </g>
      <path d="M58 26H70V44H58Z" fill={INK} />
      <path d="M40 42H100V74H30C30 60 34 50 40 42Z" fill="#a52a20" />
      <path d="M92 26H134V74H92Z" fill="#a52a20" />
      <path d="M88 22H138V28H88Z" fill={INK} />
      <path d="M100 34H126V52H100Z" fill="#dff0fa" />
      <path d="M144 32H262V74H144Z" fill="#2f6b45" />
      <path d="M140 27H266V34H140Z" fill={INK} />
      <path d="M154 42H180V60H154ZM190 42H216V60H190ZM226 42H252V60H226Z" fill="#dff0fa" />
      <path d="M197 60C197 48 209 48 209 60Z" fill={SKIN} />
      <path d="M195 50C196 44 210 44 211 50Z" fill="#3c6b46" />
      <path d="M212 56 222 46" stroke={SKIN} strokeWidth="3.5" strokeLinecap="round" />
      <path d="M134 68H146" stroke={INK} strokeWidth="4" />
      <g fill={INK} stroke="#dfe5e7" strokeWidth="2">
        {[46, 68, 90, 118, 162, 186, 222, 246].map((x) => (
          <circle key={x} cx={x} cy="77" r="9" />
        ))}
      </g>
    </g>
  </svg>
)
