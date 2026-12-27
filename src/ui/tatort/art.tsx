// The table at the Post, late in the evening, seen from the lamp above it. Something
// has been outlined on it in chalk.
import { Face } from './faces'

const PRETZEL = 'M33 87 C43 68 62 58 71 38 C79 18 98 22 98 48 C98 74 76 90 53 90 C30 90 8 74 8 48 C8 22 27 18 35 38 C44 58 63 68 73 87'

/** The victim, as the police draw it. */
export function ChalkPretzel({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="-4 8 114 94" aria-hidden>
      <path d={PRETZEL} fill="none" stroke="#f7eeda" strokeWidth="16" strokeLinecap="round" strokeLinejoin="round" />
      <path d={PRETZEL} fill="none" className="tt-chalk-in" strokeWidth="11.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
  )
}

/** A yellow number, as they put them next to everything that matters. */
export const Tent = ({ n, className }: { n: number; className?: string }) => (
  <svg className={className} viewBox="0 0 40 34" aria-hidden>
    <path fill="rgba(0,0,0,.35)" d="M6 30 H40 L34 34 H2Z" />
    <path fill="#c98a12" d="M30 4 L38 28 L33 30 L26 4Z" />
    <path fill="#f0b429" d="M9 4 H28 L34 30 H2Z" />
    <text x="18" y="24" textAnchor="middle" fontSize="19" fontWeight="700" fontFamily="Karla, sans-serif" fill="#2b1a29">
      {n}
    </text>
  </svg>
)

/** A mug from above. The handle says where its owner sits. */
export const Mug = ({ turn = 0, full = true, className }: { turn?: number; full?: boolean; className?: string }) => (
  <svg className={className} viewBox="0 0 100 100" aria-hidden>
    <ellipse cx="55" cy="58" rx="36" ry="35" fill="rgba(0,0,0,.35)" />
    <g transform={`rotate(${turn} 50 50)`}>
      <path fill="none" stroke="#b9cfd6" strokeWidth="9" d="M78 38 h12 q6 0 6 6 v12 q0 6 -6 6 H78" />
      <circle cx="50" cy="50" r="34" fill="#cfe0e4" />
      <circle cx="50" cy="50" r="28" fill={full ? '#fff6dc' : '#c9841d'} />
      {full ? (
        <path fill="#f3dfae" d="M34 40 a7 7 0 1 1 9 8 a6 6 0 1 1 -9 -8Z M55 34 a6 6 0 1 1 8 7 a5 5 0 1 1 -8 -7Z M50 60 a8 8 0 1 1 13 4 a6 6 0 1 1 -13 -4Z" />
      ) : (
        <path fill="none" stroke="#f3dfae" strokeWidth="4" strokeLinecap="round" d="M30 44 q4 -14 18 -14 M70 58 q-3 10 -12 12" />
      )}
    </g>
  </svg>
)

/** Dark on cream, for the menu. */
export const PRETZEL_BADGE = `<svg viewBox="0 0 106 106" aria-hidden="true"><path d="${PRETZEL}" fill="none" stroke="#3d2039" stroke-width="13" stroke-linecap="round"/><path fill="#a81f2a" d="M66 62h26l9 42H57z"/><path fill="#fff6e0" d="M77 71h6v26h-7v-17l-5 2v-6z"/></svg>`

export function Backdrop() {
  return (
    <div className="tt-back" aria-hidden>
      <ChalkPretzel className="tt-top-chalk" />
      <Tent n={3} className="tt-top-tent" />
      <div className="tt-round">
        <ChalkPretzel className="tt-round-chalk" />
        <Tent n={1} className="tt-round-t1" />
        <Tent n={2} className="tt-round-t2" />
        <Mug turn={150} className="tt-round-m1" />
        <Mug turn={40} full={false} className="tt-round-m2" />
        <Mug turn={-80} className="tt-round-m3" />
        <span className="tt-round-f1"><Face who="zenz" size={74} /></span>
        <span className="tt-round-f2"><Face who="schorsch" size={74} /></span>
        <span className="tt-round-f3"><Face who="levke" size={74} /></span>
      </div>
    </div>
  )
}
