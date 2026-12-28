// A Bierfuizl: the round cardboard mat under the glass. Every game in the menu is one,
// printed like a brewery's, with the name around the top and who it is for around the bottom.
import { t } from '../lang'
import type { GameInfo } from './games'

/** Someone has already had a drink on some of them: where the glass stood. */
const STAINS: readonly ([number, number] | null)[] = [null, [128, 118], null, null, [66, 126], null, null, [118, 74], null, null, null]
/** Nobody lays them down straight. */
const TILT = [-5, 3, -2, 6, -4, 2, 5, -3, 4, -6]

/** The longer the name, the smaller the letters: this much of the ring is free for it, in units of the drawing. */
const ARC = 236
const lettering = (name: string) => Math.min(25, ARC / (name.length * 0.55))

const seats = ([a, b]: GameInfo['players']) => (a === b ? `${a}` : `${a}–${b}`)

export function Fuizl({ game: g, nth, onPlay }: { game: GameInfo; nth: number; onPlay: () => void }) {
  const stain = STAINS[nth % STAINS.length]
  return (
    <button className="fz" aria-label={g.name} aria-describedby={`fz-${g.id}`} onClick={onPlay}>
      <span className="fz-mat" style={{ rotate: `${TILT[nth % TILT.length]}deg` }}>
        <svg viewBox="0 0 200 200" aria-hidden>
          <defs>
            <path id={`fz-top-${g.id}`} d="M27 100A73 73 0 0 1 173 100" />
            <path id={`fz-low-${g.id}`} d="M13 100A87 87 0 0 0 187 100" />
          </defs>
          <circle cx="100" cy="100" r="80" fill="none" stroke={g.sign} strokeWidth="29" />
          <circle cx="100" cy="100" r="61" fill="none" stroke={g.sign} strokeWidth="1.5" />
          <text className="fz-name" fontSize={lettering(g.name)}>
            <textPath href={`#fz-top-${g.id}`} startOffset="50%">{g.name}</textPath>
          </text>
          <text className="fz-seats">
            <textPath href={`#fz-low-${g.id}`} startOffset="50%">{t('{n} players', { n: seats(g.players) })}</textPath>
          </text>
          {[20.5, 179.5].map((x) => <path key={x} d={`M${x} 109l5 8-5 8-5-8z`} fill="#f7efdb" />)}
          {stain && (
            <g className="fz-stain" transform={`rotate(${nth * 47} ${stain[0]} ${stain[1]})`}>
              <circle cx={stain[0]} cy={stain[1]} r="52" strokeWidth="5" strokeDasharray="215 14 70 28" />
              <circle cx={stain[0] + 1} cy={stain[1] + 1} r="49" strokeWidth="1.5" strokeDasharray="120 40" />
            </g>
          )}
        </svg>
        <span className="fz-art" aria-hidden dangerouslySetInnerHTML={{ __html: g.icon }} />
      </span>
      <span className="fz-short" id={`fz-${g.id}`}>{t(g.short)}</span>
    </button>
  )
}
