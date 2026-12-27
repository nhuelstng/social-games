// The "Dorfbote", the village newspaper: it opens a case and closes it.
import type { ReactNode } from 'react'
import { t } from '../../lang'

export function Paper({ no, head, sub, picture, children }: { no: number; head: string; sub: string; picture?: ReactNode; children: ReactNode }) {
  return (
    <article className="tt-paper">
      <header>
        <b>{'Der Dorfbote'}</b>
        <span>
          <i>{t('Special edition')}</i>
          <i>{t('No. {n}', { n: no })}</i>
          <i>{t('Price: one beer')}</i>
        </span>
      </header>
      <h2>{head}</h2>
      <p className="tt-sub">{sub}</p>
      {picture && <figure>{picture}</figure>}
      <div className="tt-cols">{children}</div>
    </article>
  )
}

/** One picture for each story, made from few shapes, like the prints on old crime novels. */
const INK = '#2b1a29'
const RED = '#a81f2a'
const YEL = '#eeb02c'
const PAP = '#f7eeda'
const SCENES: Record<string, ReactNode> = {
  landlord: (
    <>
      <path fill={INK} d="M0 0 H320 V130 H0Z" />
      <path fill={YEL} d="M150 0 h20 l70 130 H80Z" />
      <path fill={INK} d="M60 96 q4 -20 30 -20 q20 0 26 12 h70 q40 0 60 22 v20 H60Z" />
      <circle cx="76" cy="86" r="15" fill={PAP} />
      <path fill={PAP} d="M120 92 h62 l10 38 h-84Z" />
      <path fill={RED} d="M70 68 q8 -9 14 2z M224 60 h40 v60 h-40z" />
      <path fill={PAP} d="M224 60 q4 -14 12 -9 q6 -10 14 -2 q12 -4 14 11z" />
      <path fill="none" stroke={RED} strokeWidth="8" d="M264 72 h14 v32 h-14" />
    </>
  ),
  mayor: (
    <>
      <path fill={YEL} d="M0 0 H320 V130 H0Z" />
      <circle cx="160" cy="78" r="58" fill={PAP} />
      <path fill={INK} d="M102 58 q0 -46 58 -46 t58 46 q-20 -24 -58 -24 t-58 24Z" />
      <path fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" d="M128 68 h18 M174 68 h18 M146 116 q14 -8 28 0" />
      <path fill="none" stroke={RED} strokeWidth="3" strokeDasharray="7 6" d="M160 92 q-14 -12 -30 0 q-18 12 -40 -2 q12 24 40 20 q18 0 30 -10 q12 10 30 10 q28 4 40 -20 q-22 14 -40 2 q-16 -12 -30 0Z" />
      <path fill={INK} d="M262 108 l36 -34 l5 5 l-33 37 q6 10 -3 13 t-10 -8 q-9 0 -7 -8 t12 -5z M270 82 l34 36 l-6 5 l-33 -36z" />
    </>
  ),
  pumpkin: (
    <>
      <path fill={INK} d="M0 0 H320 V130 H0Z" />
      <circle cx="262" cy="34" r="20" fill={PAP} />
      <path fill={YEL} d="M60 130 q-24 -60 40 -74 l10 22 l14 -26 q14 -2 20 2 l-4 30 l22 -24 q56 6 48 70Z" />
      <path fill={RED} d="M118 60 q-2 -24 16 -30 l8 8 q-12 6 -10 20Z M86 74 q-14 24 -6 56 h12 q-10 -30 4 -54Z M176 76 q18 24 12 54 h-12 q6 -30 -8 -50Z" />
      <path fill={PAP} d="M232 104 l18 -8 l6 14 l-18 8z M270 116 l14 -4 l4 12 l-14 4z M30 108 l14 6 l-6 12 l-14 -6z" />
    </>
  ),
  butter: (
    <>
      <path fill={RED} d="M0 0 H320 V130 H0Z" />
      <path fill={YEL} d="M30 118 q-10 -20 30 -22 q20 -18 60 -10 q40 -20 80 2 q50 -8 70 14 q34 6 14 24 q-120 12 -254 -8Z" />
      <path fill={PAP} d="M70 108 q30 -12 60 -4 q-20 10 -60 4Z" />
      <path fill={YEL} stroke={INK} strokeWidth="4" strokeLinejoin="round" d="M116 72 l-8 -46 l24 20 l18 -30 l18 30 l24 -20 l-8 46Z" transform="rotate(-14 150 60)" />
      <path fill={INK} d="M206 104 v-44 h22 v28 q22 0 24 16Z M240 108 v-40 h20 v26 q20 0 22 14Z" />
    </>
  ),
  band: (
    <>
      <path fill={YEL} d="M0 0 H320 V130 H0Z" />
      <path fill={INK} d="M0 104 H320 V130 H0Z" />
      <circle cx="150" cy="70" r="54" fill={RED} />
      <circle cx="150" cy="70" r="42" fill={PAP} />
      <path fill={INK} d="M128 70 q0 -24 22 -24 q8 0 12 8 l26 -34 l5 4 l-24 38 q8 20 -6 36 h-30 q-6 -14 -5 -28Z" />
      <path fill={RED} d="M234 30 v44 a10 8 0 1 1 -5 -7 v-30 l34 -8 v40 a10 8 0 1 1 -5 -7 v-28z" />
      <path fill={INK} d="M52 26 v34 a8 6 0 1 1 -4 -5 v-29z" />
    </>
  ),
  tax: (
    <>
      <path fill={RED} d="M0 0 H320 V130 H0Z" />
      <path fill={YEL} d="M70 60 H250 L232 130 H88Z" />
      <path fill="none" stroke={INK} strokeWidth="4" d="M78 82 H242 M83 104 H237 M110 60 l8 70 M160 60 v70 M210 60 l-8 70" />
      <path fill={INK} d="M66 52 H254 V62 H66Z" />
      <path fill={PAP} d="M150 52 V12 l46 -8 l8 44Z" />
      <path fill="none" stroke={INK} strokeWidth="3" d="M158 20 l30 -5 M159 29 l32 -5 M160 38 l22 -4" />
      <path fill={INK} d="M96 52 q-6 -26 16 -28 q22 2 16 28Z M206 52 q10 -12 34 -8 v8Z" />
    </>
  ),
  cards: (
    <>
      <path fill={INK} d="M0 0 H320 V130 H0Z" />
      {[-42, -30, -18, -6, 6, 18, 30, 42].map((a, i) => (
        <g key={a} transform={`rotate(${a} 160 170)`}>
          <path fill={PAP} stroke={INK} strokeWidth="2" d="M140 34 h40 v70 h-40z" />
          <path fill={i % 2 ? RED : YEL} d="M160 50 q14 14 8 24 q-4 5 -8 0 q-4 5 -8 0 q-6 -10 8 -24Z" />
        </g>
      ))}
      <path fill={YEL} d="M116 130 q4 -28 44 -28 t44 28Z" />
    </>
  ),
  maypole: (
    <>
      <path fill={YEL} d="M0 0 H320 V130 H0Z" />
      <path fill={INK} d="M0 112 q80 -12 160 0 t160 -2 V130 H0Z" />
      <g transform="rotate(-6 160 100)">
        {[10, 118, 226].map((x) => (
          <g key={x}>
            <path fill={PAP} d={`M${x} 88 h92 v18 h-92z`} />
            <path fill={RED} d={`M${x + 8} 88 h14 l12 18 h-14z M${x + 36} 88 h14 l12 18 h-14z M${x + 64} 88 h14 l12 18 h-14z`} />
            <ellipse cx={x + 92} cy="97" rx="4" ry="9" fill={INK} />
          </g>
        ))}
      </g>
      <path fill={INK} d="M66 20 h60 l14 26 h-10 l-9 -16 h-46 v16 h-16 v-20z" />
      <path fill={PAP} stroke={INK} strokeWidth="2" d="M136 44 l60 34 l-4 6 l-6 -1 l-3 -6 l-6 -1 l-3 -6 l-6 -1 l-3 -6 l-6 -1 l-3 -6 l-22 -6z" />
      <circle cx="262" cy="34" r="18" fill={RED} />
    </>
  ),
}
export const Scene = ({ id }: { id: string }) => (
  <svg viewBox="0 0 320 130" aria-hidden preserveAspectRatio="xMidYMid slice">
    {SCENES[id]}
  </svg>
)
