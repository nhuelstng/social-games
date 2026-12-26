// Three gentlemen who all claim to be from here. Loads with the start page: keep it small.
import type { ReactNode } from 'react'
import type { Role } from '../../game/geheimrat/game'

export const INK = '#1c2733'
export const SKIN = '#edb992'

// ---------- heads ----------
const TrachtHat = () => (
  <>
    <path d="M66 26C64 12 70 2 76-2 81 6 80 18 74 28Z" fill="#7c5a3a" />
    <path d="M68 22C69 12 73 4 76-1" stroke="#f3e6c8" strokeWidth="1.8" fill="none" />
    <path d="M27 33C27 15 35 11 48 15 61 11 71 15 71 33Z" fill="#3c6b46" />
    <path d="M27 28H71V33H27Z" fill="#d8a640" />
    <ellipse cx="49" cy="34" rx="30" ry="5.5" fill="#335c3c" />
  </>
)
const face = (extra: ReactNode, cheeks = 0.35) => (
  <>
    <path d="M41 66H57V80Q49 87 41 80Z" fill="#dba27a" />
    <ellipse cx="29" cy="52" rx="3.5" ry="5.5" fill={SKIN} />
    <ellipse cx="69" cy="52" rx="3.5" ry="5.5" fill={SKIN} />
    <path d="M30 40C30 30 68 30 68 40V54C68 70 58 76 49 76S30 70 30 54Z" fill={SKIN} />
    <circle cx="37" cy="59" r="5" fill="#d2533a" opacity={cheeks} />
    <circle cx="61" cy="59" r="5" fill="#d2533a" opacity={cheeks} />
    <path d="M49 50Q53 58 48 58" stroke="#b9774f" strokeWidth="2" fill="none" />
    {extra}
  </>
)
const Braces = () => (
  <>
    <path d="M6 122C6 92 20 82 40 78H58C78 82 92 92 92 122Z" fill="#fbf5e6" />
    <path d="M24 84 32 122H42L36 80ZM74 84 66 122H56L62 80Z" fill="#6d4426" />
    <path d="M33 98H65V109H33Z" fill="#6d4426" />
    <circle cx="49" cy="103.5" r="4" fill="#fbf5e6" />
    <circle cx="49" cy="103.5" r="1.6" fill="#d8a640" />
  </>
)

const PORTRAIT: Record<Role, ReactNode> = {
  local: (
    <>
      <Braces />
      {face(
        <>
          <circle cx="41" cy="48" r="2.6" fill={INK} />
          <circle cx="57" cy="48" r="2.6" fill={INK} />
          <path d="M40 66Q49 76 58 66Z" fill="#fff8ec" stroke="#7a2f25" strokeWidth="1.5" />
          <path d="M49 60C42 56 35 60 31 67 39 68 46 67 49 64 52 67 59 68 67 67 63 60 56 56 49 60Z" fill="#6b4326" />
        </>,
        0.55,
      )}
      <TrachtHat />
    </>
  ),
  // The hat fits. Almost.
  preiss: (
    <>
      <Braces />
      <path d="M36 80 49 92 62 80 58 77H40Z" fill="#2b3a55" />
      {face(
        <>
          <path d="M36 43H45M53 43H62" stroke={INK} strokeWidth="2.2" />
          <circle cx="44" cy="48.5" r="2.6" fill={INK} />
          <circle cx="60" cy="48.5" r="2.6" fill={INK} />
          <path d="M43 69H55" stroke="#7a2f25" strokeWidth="2.2" strokeLinecap="round" />
          <g transform="rotate(9 49 62)">
            <path d="M49 60C42 56 35 60 31 67 39 68 46 67 49 64 52 67 59 68 67 67 63 60 56 56 49 60Z" fill="#6b4326" />
          </g>
          <path d="M65 60 72 53" stroke="#fff" strokeWidth="1.2" strokeDasharray="2 1.5" />
        </>,
      )}
      <path d="M45 13 49-8 53 13Z" fill="#c9ced3" />
      <circle cx="49" cy="-8" r="2.4" fill="#e4b84a" />
      <TrachtHat />
    </>
  ),
  geheimrat: (
    <>
      <path d="M6 122C6 92 20 82 40 78H58C78 82 92 92 92 122Z" fill="#26324a" />
      <path d="M38 78 49 100 60 78Z" fill="#fff" />
      <path d="M46 84 49 88 52 84 54 104 49 110 44 104Z" fill="#a52a20" />
      <path d="M18 96H34M18 102H30" stroke="#e4b84a" strokeWidth="3" />
      <path d="M69 92 72 98 78 99 73.5 103 75 109 69 106 63 109 64.5 103 60 99 66 98Z" fill="#e4b84a" />
      {face(
        <>
          <path d="M34 41 45 44M53 43 64 38" stroke={INK} strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="41" cy="49" r="2.6" fill={INK} />
          <circle cx="58" cy="48.5" r="8" fill="#dff0fa" stroke="#d8a640" strokeWidth="2" />
          <circle cx="58" cy="49" r="2.8" fill={INK} />
          <path d="M65 53C72 62 72 76 66 88" stroke="#d8a640" strokeWidth="1.3" fill="none" />
          <path d="M49 61C43 59 36 62 33 60 30 57 30 52 26 50 26 60 31 68 40 67 45 67 48 65 49 63 50 65 53 67 58 67 67 68 72 60 72 50 68 52 68 57 65 60 62 62 55 59 49 61Z" fill="#8c8f94" />
          <path d="M44 71H54" stroke="#7a2f25" strokeWidth="2" strokeLinecap="round" />
        </>,
        0.15,
      )}
      <path d="M45 2 49-16 53 2Z" fill="#e4b84a" />
      <circle cx="49" cy="2" r="5" fill="#e4b84a" />
      <path d="M25 36C24 12 36 4 49 4S74 12 73 36Z" fill="#1d2430" />
      <path d="M30 26C31 14 38 9 44 8" stroke="#5f6b7d" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <path d="M22 35C35 29 63 29 76 35L74 40C62 34 36 34 24 40Z" fill="#e4b84a" />
      <path d="M49 13 53 21 61 19 57 26 49 30 41 26 37 19 45 21Z" fill="#e4b84a" />
    </>
  ),
}
export const Portrait = ({ role, className = '' }: { role: Role; className?: string }) => (
  <svg className={`gh-portrait ${className}`} viewBox="0 -20 98 142" aria-hidden>
    {PORTRAIT[role]}
  </svg>
)

/** For the menu dial, dark on cream: a spiked helmet wearing a Gamsbart. */
export const HELMET_BADGE = `<svg viewBox="0 0 64 64" aria-hidden="true"><g fill="#222a38"><path d="M29 18 32 3 35 18Z"/><path d="M12 42C10 24 20 16 32 16S54 24 52 42Z"/><path d="M6 43C20 36 44 36 58 43L56 50C42 43 22 43 8 50Z"/><path d="M46 24C46 12 52 6 57 5 60 13 57 24 51 30Z"/></g><circle cx="32" cy="29" r="5" fill="#efe6d2"/><path d="M24 57C28 53 31 55 32 57 33 55 36 53 40 57 37 61 33 60 32 58 31 60 27 61 24 57Z" fill="#222a38"/></svg>`
