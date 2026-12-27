// Cut-paper pictures around the game: the hill with the thieves for the name
// screen, crates of beer for the count, a plan of each village for the lobby.
import { useMemo } from 'react'
import { type MapId, villageOf } from '../../game/maibaum/maps'

const Sneak = ({ x, y, hat, flip }: { x: number; y: number; hat: string; flip?: boolean }) => (
  <g transform={`translate(${x} ${y}) scale(${flip ? -1 : 1} 1)`}>
    <path d="M-9-4-14 22-6 24 0 4 8 22 17 20 7-6z" fill="#3a4a80" />
    <path d="M-12 0c-2-18 1-34 8-38h11c7 6 7 24 5 38z" fill="#5b6ba6" />
    <path d="M-8-20-4-50 1-50-2-18zM4-20 9-49 14-48 9-16z" fill="#8a94c4" />
    <circle cx="3" cy="-50" r="9" fill="#c99c7c" />
    <path d="M-4-52c5-3 11-3 16 0l-1 6c-5 3-10 3-14 0z" fill="#3a2d33" />
    <circle cx="4" cy="-50" r="2.4" fill="#fff" />
    <circle cx="9.500" cy="-50" r="2.200" fill="#fff" />
    <circle cx="5" cy="-50" r="1" />
    <circle cx="10.200" cy="-50" r="1" />
    <path d="M-10-55c8 3 19 3 27-1l-1-4c-3-1-5-1-6-2l-3-9-6 2-5-2-3 11z" fill={hat} />
    <path d="M-3-68c-5-6-6-10-5-16 3 4 6 9 7 15z" fill="#efe6d2" />
    <path d="M-7-42c6 3 13 3 19 0l1 5c-7 4-15 4-21 0z" fill="#e8694a" />
  </g>
)
/** Three hats, one pole, and a village that is asleep. */
export function Hill() {
  return (
    <div className="mb-hill" aria-hidden>
      <i className="mb-moon" />
      <svg viewBox="0 0 800 330" preserveAspectRatio="xMidYMax slice">
        <path d="M0 175C120 120 210 170 330 138S560 96 800 150v180H0z" fill="#26305c" />
        <g fill="#1a2146">
          <path d="M470 172v-44l34-22 34 22v44zM548 170v-36l28-18 28 18v40zM392 176v-32l30-18 30 18v30zM640 178v-38l32-20 32 20v40z" />
          <path d="M610 172V92h26v82zM608 92c-6-12 4-20 12-26l3-16 3 16c8 6 18 14 12 26z" />
        </g>
        <g fill="#f3b75a">
          <path d="M484 136h11v13h-11zM514 136h11v13h-11zM566 142h9v12h-9zM412 150h9v11h-9zM664 148h10v12h-10zM618 104h9v13h-9z" />
        </g>
        <path d="M0 232c160-46 320-10 470-30s230-26 330-2v130H0z" fill="#161c3c" />
        <path d="M0 286c220-34 420-20 800-28v72H0z" fill="#10163a" />
        <g className="mb-gang-at"><g className="mb-gang">
          <Sneak x={286} y={262} hat="#4f6b4a" />
          <Sneak x={400} y={256} hat="#6b3f49" />
          <g transform="rotate(-3 400 200)">
            <path d="M196 199 604 203v9L196 215z" fill="#eef2f8" />
            <path d="M214 199.500l12 0 9 14.500h-12zM246 200l12 0 9 14h-12zM278 200l12 0 9 14h-12zM310 200.500l12 0 9 13.500h-12zM342 201l12 0 9 13h-12zM374 201l12 0 9 13h-12zM406 201l12 0 9 12h-12zM438 201.500l12 0 9 12h-12zM470 202l12 0 9 11h-12zM502 202l12 0 9 11h-12zM534 202l12 0 9 10h-12zM566 202.500l12 0 9 10h-12z" fill="#4a86cc" />
            <circle cx="607" cy="207" r="7" fill="#e4c163" />
            <ellipse cx="560" cy="222" rx="19" ry="16" fill="none" stroke="#4f8a63" strokeWidth="8" />
            <path d="M546 236l-4 24 8-2zM560 238l1 26 6-3zM573 236l8 22 4-6z" fill="#e8694a" />
            <path d="M322 212l26 0 3 34-9 0-4-20-5 20-10-1z" fill="#efe6d2" />
            <path d="M440 212h22l10 9-6 7-5-4v22h-19v-22l-6 4-5-7z" fill="#c9d6ec" />
          </g>
          <Sneak x={512} y={250} hat="#39506a" />
        </g></g>
      </svg>
    </div>
  )
}

export const POLE_BADGE = `<svg viewBox="0 0 64 64" aria-hidden="true">
  <path d="M7 50 52 8l5 5L13 56z" fill="#fff" stroke="#222a38" stroke-width="3.500" stroke-linejoin="round"/>
  <path d="M15 43l9 3M23 35l9 3M31 28l9 3M39 20l9 3" stroke="#3f7fc9" stroke-width="5"/>
  <circle cx="38" cy="34" r="10" fill="none" stroke="#3f7a5a" stroke-width="6.500"/>
  <path d="M33 43l-4 14 7-4 5 6 1-15z" fill="#d1573c" stroke="#222a38" stroke-width="2.500" stroke-linejoin="round"/>
  <path d="M4 25c5 2 14 2 19-1l-1-4-4-1-2-8-4 2-4-2-2 9z" fill="#222a38"/>
</svg>`

export function Crate({ empty, className }: { empty?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 48 40" className={`mb-crate ${empty ? 'empty' : ''} ${className ?? ''}`} aria-hidden>
      {!empty && [8, 18, 28, 38].map((x) => <path key={x} d={`M${x - 3} 18V8l1.500-3V1h3v4l1.500 3v10z`} fill="#7a4a1e" stroke="#2a1a10" strokeWidth="1.200" />)}
      <path d="M2 14h44l-2 24H4z" fill="currentColor" stroke="#1b1420" strokeWidth="2" strokeLinejoin="round" />
      <path d="M17 19h14v6H17z" fill="#1b1420" opacity=".55" />
      <path d="M4 31h40" stroke="#1b1420" strokeWidth="1.500" opacity=".5" />
    </svg>
  )
}

/** A village from above, for choosing. */
export function Plan({ id }: { id: MapId }) {
  const { def, w, h } = useMemo(() => villageOf(id), [id]), c = 4
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="mb-plan" aria-hidden>
      <path d={`M0 0h${w}v${h}H0z`} fill="#1b3038" />
      <path d={`M${c} ${c}h${w - 2 * c}v${h - 2 * c}H${c}z`} fill="#33505a" stroke="#dfe8f5" strokeWidth=".3" strokeDasharray="1 .8" />
      <g stroke="#567480" strokeWidth="2.600" strokeLinecap="round">
        {def.exits.map((e) => <path key={e.name} d={`M${def.home.x} ${def.home.y}L${e.x} ${e.y}`} />)}
      </g>
      {def.water.map(([x, y, a, b]) => <rect key={`${x},${y}`} x={x} y={y} width={a} height={b} fill="#2d5f8a" />)}
      {def.bridges.map(([x, y, a, b]) => <rect key={`${x},${y}`} x={x} y={y} width={a} height={b} fill="#9a7d5e" />)}
      <circle cx={def.home.x} cy={def.home.y} r="6" fill="#3d6d5f" stroke="#eef3fa" strokeWidth=".4" strokeDasharray="1.200 .8" />
      {def.houses.map(([x, y, a, b, k]) => (
        <g key={`${x},${y}`}>
          <rect x={x + 0.8} y={y + 0.8} width={a} height={b} fill="#0c1230" opacity=".5" />
          <rect x={x} y={y} width={a} height={b / 2} fill={['#8b6a72', '#8389a3', '#7f909c', '#7d7062'][k]} />
          <rect x={x} y={y + b / 2} width={a} height={b / 2} fill={['#5c485a', '#575c77', '#4d5c69', '#554b42'][k]} />
        </g>
      ))}
      {def.lamps.map(([x, y]) => <circle key={`${x},${y}`} cx={x} cy={y} r=".9" fill="#ffd27a" />)}
      <path d={`M${def.home.x - 4} ${def.home.y}h8`} stroke="#fff" strokeWidth="1.100" transform={`rotate(${(def.home.a * 180) / Math.PI} ${def.home.x} ${def.home.y})`} />
      {def.exits.map((e) => <circle key={e.name} cx={e.x} cy={e.y} r="1.300" fill="#e8bf3c" />)}
    </svg>
  )
}
