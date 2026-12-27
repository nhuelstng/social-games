// Cut-paper pictures of the post office: horn, stamps, letterboxes, reactions.
import type { ReactNode } from 'react'

const RED = '#b3261e'
export const INK = '#23262f'
const CREAM = '#fffaf0'
const GOLD = '#f2b50c'
const BLUE = '#2467b0'
const GREEN = '#4c8c3a'

const HORN = (body: string, cord: string) =>
  `<path d="M34 70c-6 6-4 14-10 20M40 71c0 8 6 12 4 20" fill="none" stroke="${cord}" stroke-width="4" stroke-linecap="round"/><path d="M19 86l10 3-4 9-10-3zM39 88l10 1-1 10-10-1z" fill="${cord}"/>` +
  `<circle cx="46" cy="42" r="21" fill="none" stroke="${body}" stroke-width="9"/><path d="M8 58h40c14 0 24-4 34-17l4-5 8 44-6-2C76 70 64 68 48 68H8z" fill="${body}"/><path d="M84 33l7-2 9 50-7 2z" fill="${body}"/><path d="M3 56h7v14H3z" fill="${body}"/><path d="M30 55h5v16h-5zM58 54h5v15h-5z" fill="${cord}"/>`

/** Dark on cream, for the clock dial. */
export const HORN_BADGE = `<svg viewBox="0 8 104 94" aria-hidden="true">${HORN(INK, RED)}</svg>`

export function Horn({ size = 120, className = '', body = GOLD }: { size?: number; className?: string; body?: string }) {
  return (
    <svg
      viewBox="0 8 104 94"
      width={size}
      height={size * 0.9}
      className={`sp-horn ${className}`}
      aria-hidden
      dangerouslySetInnerHTML={{ __html: HORN(body, RED) }}
    />
  )
}

/** The view on the big stamp: a village, its church, and the yellow post bus on its way down. */
const Village = () => (
  <svg viewBox="0 0 300 230" preserveAspectRatio="xMidYMax slice" aria-hidden>
    <path d="M0 0h300v230H0z" fill="#bfe0ea" />
    <circle cx="238" cy="42" r="21" fill={CREAM} />
    <path d="M18 60q12-14 26-4 14-12 26 4z M150 34q12-14 26-4 14-12 26 4z" fill={CREAM} />
    <path d="M-10 170 60 62l34 44 46-74 58 88 30-34 82 96v60H-10z" fill="#6f95b0" />
    <path d="M60 62l17 22-9 5-8-8-9 9-11-3zM140 32l25 38-11 5-9-11-12 13-9-9-9 3zM228 86l20 23-11 3-8-7-9 7-8-9z" fill={CREAM} />
    <path d="M0 160q70-34 150-8t150-22v100H0z" fill="#7db04d" />
    <path d="M0 196q90-34 170-10t130-18v62H0z" fill={GREEN} />
    <path d="M300 178q-60 4-96 22t-96 32H62q46-22 104-42t134-24z" fill="#efe1bd" />
    {/* church */}
    <path d="M62 118h16v44H62zM78 136h34v26H78z" fill={CREAM} />
    <path d="M58 120l12-34 12 34zM76 138l8-14h24l8 14z" fill={RED} />
    <path d="M67 130h6v9h-6zM88 146h6v9h-6zM100 146h6v9h-6z" fill={INK} />
    {/* houses */}
    <path d="M124 146h30v22h-30zM22 156h28v20H22z" fill={CREAM} />
    <path d="M119 148l20-17 20 17zM17 158l19-16 19 16z" fill="#7d4b2a" />
    <path d="M134 156h8v12h-8zM32 164h7v12h-7z" fill={INK} />
    {/* post bus */}
    <g transform="translate(176 164) rotate(-9)">
      <path d="M4 0h68q8 0 10 9l3 14v11H0V4q0-4 4-4z" fill={GOLD} />
      <path d="M6 6h13v11H6zM23 6h13v11H23zM40 6h13v11H40zM58 6h13q4 0 6 11H58z" fill="#23415c" />
      <path d="M0 22h85v4H0z" fill={RED} />
      <circle cx="18" cy="35" r="7" fill={INK} />
      <circle cx="66" cy="35" r="7" fill={INK} />
      <circle cx="18" cy="35" r="2.500" fill={CREAM} />
      <circle cx="66" cy="35" r="2.500" fill={CREAM} />
    </g>
    <path d="M14 214l9-24 9 24zM262 212l10-28 10 28zM280 220l8-22 8 22z" fill="#2c6130" />
  </svg>
)

/** Rings and waves of a rubber stamp. `children` is what stands in the middle. */
export function Postmark({ children, top, className = '' }: { children?: ReactNode; top?: string; className?: string }) {
  return (
    <span className={`sp-mark ${className}`}>
      <svg viewBox="0 0 150 90" aria-hidden>
        <g fill="none" stroke="currentColor" strokeWidth="3">
          <circle cx="45" cy="45" r="41" />
          <circle cx="45" cy="45" r="30" strokeWidth="1.800" />
          {[24, 38, 52, 66].map((y) => (
            <path key={y} d={`M${y === 24 || y === 66 ? 82 : 87} ${y}q8-8 16 0t16 0 16 0 14-3`} />
          ))}
        </g>
      </svg>
      {top && <i>{top}</i>}
      <b>{children}</b>
    </span>
  )
}

/** Paper with the edge of a postage stamp. */
export function Stamp({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <span className={`sp-stamp ${className}`}>
      <span className="sp-stamp-in">{children}</span>
    </span>
  )
}

/** The name screen is the front of an airmail envelope. */
export function Envelope() {
  return (
    <div className="sp-envelope" aria-hidden>
      <div className="sp-envelope-paper" />
      <Stamp className="sp-bigstamp">
        <Village />
        <em>{'Stille Post'}</em>
        <u>50</u>
      </Stamp>
      <Postmark className="sp-bigmark" top="BERGPOST">
        <Horn size={34} />
      </Postmark>
    </div>
  )
}

/** Behind every screen of the room: post yellow, with the mountains cut from darker paper. */
export function Ridge() {
  return (
    <div className="sp-ridge" aria-hidden>
      <svg viewBox="0 0 800 300" preserveAspectRatio="none">
        <path d="M0 190 90 80l60 70L270 20l110 150 70-60 90 90L650 60l80 90 70-60v210H0z" fill="#eeb51d" />
        <path d="M0 230q120-60 260-24t290-14 250-30v138H0z" fill="#e5a714" />
        <path d="M0 268q160-46 330-16t470-24v72H0z" fill="#d8980c" />
      </svg>
    </div>
  )
}

export const SEAT_COLOURS = [RED, BLUE, GREEN, '#7d4b2a', '#7a3f86', '#1d7a78', '#c2571a', '#46536b', '#a83a68', '#5d6b1e'] as const
export const seatColour = (i: number) => SEAT_COLOURS[(i + SEAT_COLOURS.length) % SEAT_COLOURS.length]

/** One per player: the flag goes up and a letter sticks out once they have handed in. */
export function Letterbox({ colour, full }: { colour: string; full: boolean }) {
  return (
    <svg className={`sp-box ${full ? 'full' : ''}`} viewBox="0 0 80 84" aria-hidden>
      <path d="M35 50h10v34H35z" fill="#7d4b2a" />
      <g className="sp-box-letter">
        <path d="M22 6h38v26H22z" fill={CREAM} />
        <path d="M22 6l19 15L60 6" fill="none" stroke={RED} strokeWidth="2.500" />
      </g>
      <path d="M10 60V34q0-14 15-14h30q15 0 15 14v26z" fill={colour} />
      <path d="M10 60V34q0-14 14-14t14 14v26z" fill="rgba(0,0,0,.22)" />
      <path d="M44 34h20v5H44z" fill="rgba(0,0,0,.45)" />
      <g className="sp-box-flag">
        <path d="M69 26h5v24h-5z" fill={INK} />
        <path d="M74 26h5v11h-5z" fill={RED} />
      </g>
    </svg>
  )
}

export function Quill() {
  return (
    <svg viewBox="0 0 60 80" width="46" height="61" aria-hidden>
      <path d="M2 78 14 52l6 4z" fill={INK} />
      <path d="M13 54C14 30 28 8 56 2c4 24-10 46-36 56z" fill={CREAM} stroke={INK} strokeWidth="1.500" />
      <path d="M17 54C24 36 36 20 52 6" fill="none" stroke={RED} strokeWidth="2" />
    </svg>
  )
}

// ---------- reactions ----------

export const REACTIONS = ['haha', 'heart', 'horn', 'gasp', 'cheers'] as const
export type Reaction = (typeof REACTIONS)[number]
export const REACTION_NAMES: Record<Reaction, string> = { haha: 'Laugh', heart: 'Love it', horn: 'Toot', gasp: 'Oh no', cheers: 'Cheers' }

const FACE = 'M32 5c17 0 27 11 27 27S48 59 32 59 5 48 5 32 15 5 32 5z'
const ART: Record<Reaction, ReactNode> = {
  haha: (
    <>
      <path d={FACE} fill="#efd9a8" />
      <path d="M14 27l10-6 1 3-7 5 7 3-1 3zM50 27l-10-6-1 3 7 5-7 3 1 3z" fill={INK} />
      <path d="M15 37h34q-2 16-17 16T15 37z" fill={INK} />
      <path d="M22 47q10-6 20 0-4 6-10 6t-10-6z" fill={RED} />
      <path d="M10 34q-7 8-3 12t7-3zM54 34q7 8 3 12t-7-3z" fill="#5da4cf" />
    </>
  ),
  heart: (
    <>
      <path d="M32 60C10 44 3 32 5 20 8 6 25 4 32 17 39 4 56 6 59 20c2 12-5 24-27 40z" fill="#7d4b2a" />
      <path d="M32 52C15 40 10 31 11 22c2-9 14-10 21 2 7-12 19-11 21-2 1 9-4 18-21 30z" fill="none" stroke={CREAM} strokeWidth="3" strokeDasharray="5 4" />
      <path d="M32 44c-9-6-12-11-11-16 1-4 7-5 11 2 4-7 10-6 11-2 1 5-2 10-11 16z" fill={RED} />
    </>
  ),
  horn: <g transform="translate(1 -1) scale(.6)" dangerouslySetInnerHTML={{ __html: HORN(BLUE, RED) }} />,
  gasp: (
    <>
      <path d={FACE} fill="#efd9a8" />
      <circle cx="22" cy="26" r="7.500" fill={CREAM} />
      <circle cx="42" cy="26" r="7.500" fill={CREAM} />
      <circle cx="22" cy="26" r="3" fill={INK} />
      <circle cx="42" cy="26" r="3" fill={INK} />
      <ellipse cx="32" cy="46" rx="6.500" ry="8" fill={INK} />
      <path d="M12 14l9-5M52 14l-9-5" stroke={INK} strokeWidth="3" strokeLinecap="round" />
    </>
  ),
  cheers: (
    <>
      <path d="M46 24h7q8 0 8 9v8q0 10-10 10h-5v-6h4q5 0 5-5v-6q0-4-4-4h-5z" fill="#8fa6b5" />
      <path d="M10 18h38l-2 42H12z" fill={GOLD} />
      <path d="M17 26h5v28h-5zM27 26h5v28h-5zM37 26h5v28h-5z" fill="#d8980c" />
      <path d="M8 22c-5-8 2-15 8-12 3-8 14-8 17-1 7-5 17 1 16 10 0 5-6 7-9 3-2 5-9 5-11 0-3 5-10 5-12-1-2 4-7 4-9 1z" fill={CREAM} />
    </>
  ),
}

export function ReactionArt({ kind }: { kind: Reaction }) {
  return (
    <svg viewBox="0 0 64 64" className="sp-react-art" aria-hidden>
      {ART[kind]}
    </svg>
  )
}

/** The stamp you stick on the link you like best. */
export function Edelweiss() {
  return (
    <svg viewBox="0 0 64 64" aria-hidden>
      {Array.from({ length: 8 }, (_, i) => (
        <path key={i} d="M32 32c-7-9-6-20 0-29 6 9 7 20 0 29z" fill={i % 2 ? '#e4eadf' : '#fff'} stroke="#8fa58c" strokeWidth="1.200" transform={`rotate(${i * 45} 32 32)`} />
      ))}
      {[[32, 32], [26, 29], [38, 29], [28, 38], [37, 37], [32, 25]].map(([x, y]) => (
        <circle key={`${x}${y}`} cx={x} cy={y} r="4" fill={GOLD} stroke="#a77a08" />
      ))}
    </svg>
  )
}

// ---------- prizes ----------

const stroke = { fill: 'none', stroke: INK, strokeWidth: 4, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
export const PRIZE_ART: Record<string, ReactNode> = {
  horn: <g transform="translate(1 -1) scale(.6)" dangerouslySetInnerHTML={{ __html: HORN(GOLD, RED) }} />,
  lunch: (
    <>
      <circle cx="32" cy="34" r="24" fill={CREAM} stroke={BLUE} strokeWidth="3" />
      <path d="M14 38c6-14 22-18 34-9 4 3 3 8-1 9-10-6-20-4-27 6-4 2-8-2-6-6z" fill="#b5582a" />
      <path d="M23 34l5 4M31 29l4 6M40 28l1 6" stroke="#7d3517" strokeWidth="2.500" />
      <circle cx="42" cy="46" r="6" fill={GOLD} />
    </>
  ),
  rubber: (
    <>
      <path d="M8 40 36 12l20 20-20 20H20z" fill={RED} />
      <path d="M8 40l14-14 20 20-6 6H20z" fill={CREAM} />
      <path d="M8 56h48" {...stroke} />
    </>
  ),
  intact: (
    <>
      <path d="M6 16h52v36H6z" fill={CREAM} stroke={INK} strokeWidth="2.500" />
      <path d="M6 16l26 20 26-20" fill="none" stroke={INK} strokeWidth="2.500" />
      <circle cx="32" cy="38" r="9" fill={RED} />
      <path d="M28 38l3 3 6-6" fill="none" stroke={CREAM} strokeWidth="3" />
    </>
  ),
  lost: (
    <>
      <path d="M4 14l24-2-6 14 8 8-8 16-18 2z" fill={CREAM} stroke={INK} strokeWidth="2.500" />
      <path d="M36 14l24 4-2 34-24 2 7-16-7-9z" fill={CREAM} stroke={INK} strokeWidth="2.500" />
      <path d="M4 14l22 12M60 18 40 28" stroke={INK} strokeWidth="2.500" />
    </>
  ),
  rainbow: (
    <>
      <path d="M32 6c16 0 27 11 27 25 0 9-7 11-13 9-7-2-10 3-7 8 2 5-1 10-9 10C14 58 5 47 5 32S16 6 32 6z" fill="#c99a5b" />
      {[[20, 20, RED], [34, 15, GOLD], [47, 24, GREEN], [15, 34, BLUE], [21, 46, '#ef9f9a']].map(([x, y, c]) => (
        <circle key={String(c)} cx={x} cy={y} r="5.500" fill={String(c)} />
      ))}
    </>
  ),
  inkpot: (
    <>
      <path d="M22 10h20v10l10 8v28H12V28l10-8z" fill={BLUE} />
      <path d="M12 38q20-7 40 0v18H12z" fill={INK} />
      <path d="M20 6h24v8H20z" fill={INK} />
    </>
  ),
  novel: (
    <>
      <path d="M14 6h32q8 0 8 8t-8 6h-2v34q0 6-7 6H12q8-1 8-8V14q0-8-6-8z" fill={CREAM} stroke={INK} strokeWidth="2.500" />
      <path d="M26 18h12M26 26h12M26 34h12M26 42h8" stroke={INK} strokeWidth="2.500" />
    </>
  ),
  express: (
    <>
      <path d="M22 18h30q6 0 8 8l3 12v8H22z" fill={GOLD} />
      <path d="M27 23h10v9H27zM41 23h9q4 0 5 9H41z" fill="#23415c" />
      <circle cx="32" cy="47" r="6" fill={INK} />
      <circle cx="54" cy="47" r="6" fill={INK} />
      <path d="M2 24h14M6 33h12M2 42h14" stroke={RED} strokeWidth="4" strokeLinecap="round" />
    </>
  ),
  thrifty: (
    <>
      <path d="M32 6C46 26 50 32 50 41a18 18 0 0 1-36 0c0-9 4-15 18-35z" fill={BLUE} />
      <path d="M22 42q1 9 10 10" fill="none" stroke={CREAM} strokeWidth="4" strokeLinecap="round" />
    </>
  ),
  snail: (
    <>
      <path d="M4 52h48q8 0 8-14l-2-16-4 0v18q0 6-8 6H12z" fill="#c99a5b" />
      <circle cx="28" cy="32" r="18" fill={RED} />
      <path d="M28 32q5-4 6 2t-8 6-10-9 13-11 14 13-9 14" fill="none" stroke={CREAM} strokeWidth="3" />
      <path d="M55 24l-4-12M58 24l5-11" stroke={INK} strokeWidth="2.500" strokeLinecap="round" />
    </>
  ),
  telegram: (
    <>
      <path d="M6 14h52v36H6z" fill={CREAM} stroke={INK} strokeWidth="2.500" />
      <path d="M6 14h52v9H6z" fill={RED} />
      <circle cx="18" cy="36" r="3.500" fill={INK} />
      <path d="M27 36h12M46 36h4" stroke={INK} strokeWidth="6" />
    </>
  ),
  steady: (
    <>
      <path d="M12 28q0-16 20-16t20 16v4H12z" fill={BLUE} />
      <path d="M8 32h48v6q-24-8-48 0z" fill={INK} />
      <path d="M12 24h40v5H12z" fill={RED} />
      <circle cx="32" cy="20" r="5" fill={GOLD} />
      <path d="M16 40q16 14 32 0l-3 12q-13 9-26 0z" fill="#efd9a8" />
      <path d="M20 47q6-5 12 0 6-5 12 0-6 6-12 2-6 4-12-2z" fill="#7d4b2a" />
    </>
  ),
}
