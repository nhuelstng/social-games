// Places and things as they are printed on the beer mats: one dark ink, one red, one yellow.
import type { ReactNode } from 'react'
import type { Place, Thing } from '../../game/tatort/data'

const INK = '#2b1a29'
const RED = '#b3262e'
const YEL = '#eeb02c'
const PAP = '#f7eeda'

const PLACES: Record<Place, ReactNode> = {
  boathouse: (
    <>
      <path fill={RED} d="M6 26 L32 8 L58 26 L54 30 L32 15 L10 30Z" />
      <path fill={INK} d="M12 29 L32 16 L52 29 V48 H12Z" />
      <path fill={YEL} d="M22 34 H42 V48 H22Z" />
      <path fill={PAP} d="M18 41 H46 L42 49 H22Z" stroke={INK} strokeWidth="2" />
      <path fill="none" stroke={INK} strokeWidth="3" d="M4 54 q5 -5 10 0 t10 0 t10 0 t10 0 t10 0 t8 -1" />
    </>
  ),
  belfry: (
    <>
      <path fill={RED} d="M32 2 L46 24 H18Z" />
      <path fill={INK} d="M19 24 H45 V60 H19Z" />
      <path fill={PAP} d="M24 40 V34 a8 8 0 0 1 16 0 V40Z" />
      <path fill={YEL} d="M27 40 q0 -9 5 -9 t5 9 l2 2 H25Z" />
      <circle cx="32" cy="44" r="2" fill={YEL} />
      <path fill={PAP} d="M29 50 H35 V60 H29Z" />
    </>
  ),
  smithy: (
    <>
      <path fill={INK} d="M6 28 H20 V24 H54 q6 0 6 6 q-10 0 -14 8 h-4 v8 h8 v8 H18 v-8 h8 v-8 Q10 38 6 28Z" />
      <path fill={RED} d="M30 20 q-6 -7 2 -14 q0 5 5 6 q4 4 0 8Z" />
      <path fill={YEL} d="M33 20 q-2 -3 1 -6 q3 3 1 6Z" />
    </>
  ),
  hayloft: (
    <>
      <path fill={RED} d="M4 30 L32 6 L60 30 L56 34 L32 13 L8 34Z" />
      <path fill={INK} d="M11 32 L32 14 L53 32 V58 H11Z" />
      <path fill={YEL} d="M16 56 q-1 -14 16 -20 q17 6 16 20Z" />
      <path fill="none" stroke={INK} strokeWidth="1.6" d="M24 54 l3 -9 M32 54 v-13 M40 54 l-3 -9" />
    </>
  ),
  cheese: (
    <>
      <path fill={YEL} d="M6 34 L44 14 a22 22 0 0 1 14 20 V52 H6Z" />
      <path fill={INK} d="M6 34 H58 V38 H6Z" />
      <circle cx="20" cy="45" r="4" fill={INK} />
      <circle cx="37" cy="46" r="3" fill={INK} />
      <circle cx="50" cy="44" r="4" fill={INK} />
      <path fill={RED} d="M44 14 a22 22 0 0 1 14 20 l-4 0 a19 19 0 0 0 -14 -18Z" />
    </>
  ),
  sauna: (
    <>
      <path fill={INK} d="M10 38 H54 L50 58 H14Z" />
      <path fill={YEL} d="M12 43 H52 V46 H13Z M13 51 H51 V54 H14Z" />
      <path fill="none" stroke={RED} strokeWidth="4" strokeLinecap="round" d="M20 32 q-6 -6 0 -12 t0 -12 M32 32 q-6 -6 0 -12 t0 -12 M44 32 q-6 -6 0 -12 t0 -12" />
    </>
  ),
  confessional: (
    <>
      <path fill={INK} d="M8 16 Q32 -4 56 16 V60 H8Z" />
      <path fill={RED} d="M14 24 H28 V56 q-4 -4 -7 0 q-4 -4 -7 0Z" />
      <path fill={YEL} d="M36 24 H50 V40 H36Z" />
      <path fill="none" stroke={INK} strokeWidth="1.8" d="M40 24 V40 M45 24 V40 M36 29 H50 M36 35 H50" />
      <path fill={PAP} d="M31 5 h2 v3 h3 v2 h-3 v5 h-2 v-5 h-3 v-2 h3z" />
    </>
  ),
  alley: (
    <>
      <path fill={PAP} stroke={INK} strokeWidth="3" d="M40 4 q8 0 7 9 q-1 5 3 13 q6 16 -2 32 H32 q-8 -16 -2 -32 q4 -8 3 -13 q-1 -9 7 -9Z" />
      <path fill={RED} d="M33 16 H47 V21 H32Z" />
      <circle cx="19" cy="46" r="14" fill={INK} />
      <circle cx="15" cy="41" r="2.2" fill={YEL} />
      <circle cx="21" cy="39" r="2.2" fill={YEL} />
      <circle cx="20" cy="46" r="2.2" fill={YEL} />
    </>
  ),
  bees: (
    <>
      <path fill={YEL} d="M32 6 q12 0 14 10 q8 2 8 10 q6 4 4 12 q2 6 -4 10 v6 H10 v-6 q-6 -4 -4 -10 q-2 -8 4 -12 q0 -8 8 -10 q2 -10 14 -10Z" />
      <path fill="none" stroke={INK} strokeWidth="2.5" d="M17 17 H47 M10 27 H54 M7 38 H57 M9 48 H55" />
      <path fill={INK} d="M26 54 v-6 a6 6 0 0 1 12 0 v6Z M8 54 H56 V59 H8Z" />
      <ellipse cx="53" cy="12" rx="5" ry="3.5" fill={INK} />
      <path fill={RED} d="M50 9 q2 -7 5 -1Z" />
    </>
  ),
  fire: (
    <>
      <path fill={RED} d="M4 24 H40 V20 H52 L60 32 V48 H4Z" />
      <path fill={PAP} d="M43 24 H50 L55 32 H43Z" />
      <path fill={INK} d="M6 14 H42 V17 H6Z M10 17 h2 v5 h-2z M20 17 h2 v5 h-2z M30 17 h2 v5 h-2z M4 40 H60 V44 H4Z" />
      <circle cx="17" cy="49" r="7" fill={INK} />
      <circle cx="47" cy="49" r="7" fill={INK} />
      <circle cx="17" cy="49" r="2.5" fill={YEL} />
      <circle cx="47" cy="49" r="2.5" fill={YEL} />
      <path fill={YEL} d="M45 15 h5 v5 h-5z" />
    </>
  ),
  greenhouse: (
    <>
      <path fill={PAP} stroke={INK} strokeWidth="3" strokeLinejoin="round" d="M6 28 L32 8 L58 28 V56 H6Z" />
      <path fill="none" stroke={INK} strokeWidth="2" d="M6 28 H58 M19 18 V56 M32 8 V56 M45 18 V56 M6 42 H58" />
      <circle cx="25" cy="48" r="5" fill={RED} />
      <circle cx="39" cy="35" r="5" fill={RED} />
      <circle cx="51" cy="49" r="4" fill={YEL} />
    </>
  ),
  museum: (
    <>
      <path fill={RED} d="M4 22 L32 6 L60 22 V26 H4Z" />
      <path fill={INK} d="M8 29 h8 v20 h-8z M22 29 h8 v20 h-8z M35 29 h8 v20 h-8z M48 29 h8 v20 h-8z M4 51 H60 V58 H4Z" />
      <circle cx="32" cy="17" r="3.5" fill={YEL} />
    </>
  ),
}

const THINGS: Record<Thing, ReactNode> = {
  tuba: (
    <>
      <path fill={YEL} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" d="M22 4 H54 q-9 7 -9 16 V42 a15 15 0 0 1 -30 0 V30 h8 v12 a7 7 0 0 0 14 0 V20 Q36 10 22 4Z" />
      <path fill={INK} d="M6 26 H20 V31 H6Z M27 26 h5 v14 h-5z" />
      <circle cx="29" cy="25" r="2.6" fill={RED} />
      <circle cx="29" cy="32" r="2.6" fill={RED} />
    </>
  ),
  ladle: (
    <>
      <path fill={INK} d="M44 4 q8 0 8 7 h-5 q0 -3 -3 -3 q-3 0 -3 5 V38 h-5 V13 q0 -9 8 -9Z" />
      <path fill={INK} d="M8 36 H42 a17 19 0 0 1 -34 0Z" />
      <path fill={RED} d="M11 34 q14 -7 28 0 v4 H11Z" />
      <circle cx="20" cy="34" r="2.5" fill={YEL} />
    </>
  ),
  trout: (
    <>
      <path fill={INK} d="M4 32 Q20 14 42 27 L58 16 Q54 32 58 48 L42 37 Q20 50 4 32Z" />
      <path fill={YEL} d="M12 33 Q24 24 40 32 Q24 42 12 33Z" />
      <circle cx="13" cy="29" r="2.4" fill={PAP} />
      <path fill={RED} d="M26 19 q6 -7 12 1 l-2 5Z" />
      <path fill={PAP} d="M46 6 l2 5 5 1 -4 3 1 5 -4 -3 -4 3 1 -5 -4 -3 5 -1z M20 48 l1.5 4 4 .5 -3 2.5 1 4 -3.5 -2.5 -3.5 2.5 1 -4 -3 -2.5 4 -.5z" stroke={INK} strokeWidth="1.2" />
    </>
  ),
  stone: (
    <>
      <path fill={INK} d="M29 6 h6 l1 26 h-8z" />
      <path fill={RED} d="M27 3 h10 v8 h-10z" />
      <path fill={YEL} stroke={INK} strokeWidth="2.5" d="M12 36 q20 -12 40 0 l4 8 H8Z" />
      <path fill={INK} d="M5 44 H59 V52 q-27 6 -54 0Z" />
    </>
  ),
  pretzel: (
    <g transform="translate(3.2 3) scale(.9)">
      <path fill="none" stroke={INK} strokeWidth="12" strokeLinecap="round" d="M20 55 C26 43 38 37 43 25 C48 13 60 15 60 31 C60 47 46 56 32 56 C18 56 4 47 4 31 C4 15 16 13 21 25 C26 37 38 43 44 55" />
      <path fill="none" stroke={YEL} strokeWidth="7" strokeLinecap="round" d="M20 55 C26 43 38 37 43 25 C48 13 60 15 60 31 C60 47 46 56 32 56 C18 56 4 47 4 31 C4 15 16 13 21 25 C26 37 38 43 44 55" />
      <path fill={PAP} d="M2 28 h3 v3 h-3z M59 28 h3 v3 h-3z M10 45 h3 v3 h-3z M51 45 h3 v3 h-3z M25 54 h3 v3 h-3z M37 54 h3 v3 h-3z" />
    </g>
  ),
  cowbell: (
    <>
      <path fill={RED} d="M14 4 H50 V13 H44 V18 H20 V13 H14Z" />
      <path fill={YEL} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" d="M20 18 H44 L54 50 H10Z" />
      <path fill={INK} d="M26 50 h12 a6 6 0 0 1 -12 0Z M12 43 H52 V46 H11Z" />
    </>
  ),
  gnome: (
    <>
      <path fill={RED} d="M30 2 Q46 14 44 28 H18 Q18 12 30 2Z" />
      <path fill={PAP} stroke={INK} strokeWidth="2" d="M20 28 H42 V36 q2 14 -11 18 q-13 -4 -11 -18Z" />
      <circle cx="26" cy="33" r="1.8" fill={INK} />
      <circle cx="36" cy="33" r="1.8" fill={INK} />
      <circle cx="31" cy="37" r="3" fill={RED} />
      <path fill={INK} d="M16 48 q2 -8 5 -10 q1 14 10 18 q9 -4 10 -18 q4 2 6 10 v14 H16Z M50 14 h2.5 V52 h-2.5z" />
      <path fill="none" stroke={INK} strokeWidth="1.5" d="M51 14 q10 4 8 18" />
    </>
  ),
  clock: (
    <>
      <path fill={RED} d="M4 24 L32 3 L60 24 L55 29 L32 12 L9 29Z" />
      <path fill={INK} d="M14 26 L32 13 L50 26 V48 H14Z" />
      <circle cx="32" cy="35" r="10" fill={PAP} />
      <path fill="none" stroke={INK} strokeWidth="2.2" strokeLinecap="round" d="M32 35 V28 M32 35 L27 35" />
      <path fill={YEL} d="M27 16 H37 V23 H27Z" />
      <path fill={INK} d="M23 48 h2 v8 h-2z M39 48 h2 v5 h-2z" />
      <path fill={YEL} d="M21 55 q3 -4 6 0 q0 7 -3 8 q-3 -1 -3 -8Z M37 52 q3 -4 6 0 q0 7 -3 8 q-3 -1 -3 -8Z" />
    </>
  ),
  accordion: (
    <>
      <path fill={INK} d="M4 14 H18 V52 H4Z M46 14 H60 V52 H46Z" />
      <path fill={RED} d="M18 18 L23 15 V51 L18 48Z M27 18 L32 15 V51 L27 48Z M37 18 L41 15 V51 L37 48Z" />
      <path fill={YEL} d="M23 15 L27 18 V48 L23 51Z M32 15 L37 18 V48 L32 51Z M41 15 L46 18 V48 L41 51Z" />
      <path fill={PAP} d="M7 18 h8 v4 h-8z M7 24 h8 v4 h-8z M7 30 h8 v4 h-8z M7 36 h8 v4 h-8z M7 42 h8 v4 h-8z" />
      <circle cx="53" cy="22" r="2.3" fill={PAP} />
      <circle cx="53" cy="33" r="2.3" fill={PAP} />
      <circle cx="53" cy="44" r="2.3" fill={PAP} />
    </>
  ),
  salami: (
    <>
      <path fill={RED} stroke={INK} strokeWidth="2.5" d="M10 40 Q8 30 18 27 L46 13 Q56 10 58 20 Q58 28 50 31 L22 47 Q12 50 10 40Z" />
      <path fill={PAP} d="M20 34 l3 2 -2 3 -3 -2z M30 28 l3 2 -2 3 -3 -2z M40 24 l3 1 -2 3 -3 -1z M48 18 l3 1 -2 3 -3 -1z M28 37 l3 1 -2 3 -3 -1z" />
      <path fill="none" stroke={INK} strokeWidth="2" d="M57 14 q6 -4 2 -9 M10 44 l-5 5" />
      <circle cx="15" cy="55" r="6.5" fill={RED} stroke={INK} strokeWidth="2" />
      <circle cx="31" cy="56" r="5.5" fill={RED} stroke={INK} strokeWidth="2" />
    </>
  ),
  ski: (
    <>
      <path fill={RED} stroke={INK} strokeWidth="2.2" d="M26 60 V14 Q26 5 32 2 Q38 5 38 14 V60Z" />
      <path fill={YEL} d="M27 20 h10 v5 h-10z" />
      <path fill={INK} d="M24 34 h16 v14 h-16z M28 30 h8 v4 h-8z" />
      <path fill={PAP} d="M27 39 h10 v3 h-10z" />
    </>
  ),
  hymnal: (
    <>
      <path fill={INK} d="M8 10 q0 -5 5 -5 H54 V52 H14 q-3 0 -3 3 t3 3 H54 v3 H14 q-6 0 -6 -6Z" />
      <path fill={PAP} d="M14 53 H53 V57 H14 q-2 0 -2 -2 t2 -2Z" />
      <path fill={YEL} d="M31 14 h5 v7 h7 v5 h-7 v16 h-5 v-16 h-7 v-5 h7z" />
      <path fill={RED} d="M44 52 h5 v11 l-2.5 -3 l-2.5 3z" />
    </>
  ),
}

const Svg = ({ size, children }: { size: number; children: ReactNode }) => (
  <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden>
    {children}
  </svg>
)

export const PlaceIcon = ({ id, size = 40 }: { id: Place; size?: number }) => <Svg size={size}>{PLACES[id]}</Svg>
export const ThingIcon = ({ id, size = 40 }: { id: Thing; size?: number }) => <Svg size={size}>{THINGS[id]}</Svg>

/** Somebody is cross: the same for all quarrels, the words say which. */
export const QuarrelIcon = ({ size = 40 }: { size?: number }) => (
  <Svg size={size}>
    <path fill={INK} d="M6 8 H58 V42 H30 L16 56 V42 H6Z" />
    <path fill={YEL} d="M34 11 L18 27 H29 L24 40 L44 22 H33 L42 11Z" />
  </Svg>
)
export const DeedIcon = ({ size = 40 }: { size?: number }) => (
  <Svg size={size}>
    <path fill={RED} d="M32 4 L38 18 L52 10 L47 25 L62 29 L48 36 L57 50 L41 46 L38 61 L30 48 L18 58 L19 43 L3 42 L15 32 L5 19 L21 21Z" />
    <path fill={PAP} d="M29 17 h7 l-1 19 h-5z M29 40 h7 v7 h-7z" />
  </Svg>
)

/** Little signs for hat, glasses and dog, for lists. */
export function TraitIcon({ trait, size = 20 }: { trait: 'hat' | 'glasses' | 'dog'; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden fill="currentColor">
      {trait === 'hat' && <path d="M7 15 V8 q5 -4 10 0 V15 q5 0 6 2 q-11 4 -22 0 q1 -2 6 -2Z" />}
      {trait === 'glasses' && <path fillRule="evenodd" d="M1 9 H10.5 q1.5 -1 3 0 H23 V11 q-1 6 -5 6 t-5 -5 h-2 q-1 5 -5 5 t-5 -6Z M3.5 11 q.5 4 3 4 t3 -4Z M14.5 11 q.5 4 3 4 t3 -4Z" />}
      {trait === 'dog' && <path d="M12 11 q5 0 6.5 5 q1 5 -3.5 4.5 q-3 -.8 -6 0 q-4.5 .5 -3.5 -4.5 q1.5 -5 6.5 -5Z M4.2 7.5 a2.2 3 0 1 1 0 5.5 a2.2 3 0 1 1 0 -5.500Z M9 2.5 a2.3 3.2 0 1 1 0 6.2 a2.3 3.2 0 1 1 0 -6.200Z M15 2.5 a2.3 3.2 0 1 1 0 6.2 a2.3 3.2 0 1 1 0 -6.200Z M19.8 7.5 a2.2 3 0 1 1 0 5.5 a2.2 3 0 1 1 0 -5.500Z" />}
    </svg>
  )
}
