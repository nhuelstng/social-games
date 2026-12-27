// The faces around the beer table, and what they can do with them. Everything is cut paper as inline SVG.
import type { CSSProperties, ReactNode } from 'react'
import { type Card as CardT, rankOf, suitOf } from '../../game/schafkopf/cards'
import type { SignKind } from '../../game/watten/rules'
import { Suit } from '../schafkopf/art'

const INK = '#2b1a2e'

export type Mood = 'calm' | SignKind | 'glad' | 'sad' | 'shout' | 'sly'
/** Where the pupils go: -1 to 1 each way. */
export type Gaze = readonly [number, number]

interface Person {
  skin: string
  shade: string
  hair: string
  coat: string
  shirt: string
  behind?: ReactNode
  /** Over the face: hats, fringes, beards. Drawn last. */
  front: ReactNode
  /** Under the nose, over the mouth line. */
  beard?: ReactNode
  glasses?: boolean
  lips?: string
}

/** Same order as FACES in game.ts. */
const PEOPLE: Person[] = [
  // Wiggerl: hat with a feather, moustache
  {
    skin: '#eab48a', shade: '#d18f66', hair: '#5a3420', coat: '#3f6b4c', shirt: '#f4ead4',
    front: (
      <>
        <path d="M66 20C70 6 78 0 86 0c1 9-5 18-15 24z" fill="#e8493a" />
        <path d="M27 27C28 8 40 6 50 9c10-3 22-1 23 18z" fill="#2f5a3c" />
        <path d="M27 23c14 5 32 5 46 0l1 6c-15 5-33 5-48 0z" fill="#f2b632" />
        <path d="M14 27c22 9 50 9 72 0-1 7-14 11-36 11S15 34 14 27z" fill="#264a31" />
      </>
    ),
    beard: <path d="M50 62c-5-5-14-4-19 2-2 3-5 3-7 1 1 7 10 9 17 6 4-1 7-3 9-5 2 2 5 4 9 5 7 3 16 1 17-6-2 2-5 2-7-1-5-6-14-7-19-2z" fill="#5a3420" />,
  },
  // Vroni: braids laid around the head
  {
    skin: '#f3c6a2', shade: '#dc9d78', hair: '#c9822a', coat: '#b3313f', shirt: '#fbf4e2', lips: '#c0392f',
    behind: <path d="M22 52C16 20 34 10 50 10s34 10 28 42l-4 10H26z" fill="#b06f1e" />,
    front: (
      <>
        <path d="M25 44c2-14 12-20 25-22 13 2 23 8 25 22-9-3-19-9-25-17-6 8-16 14-25 17z" fill="#d8923a" />
        <g fill="#e3a148" stroke="#a8661a" strokeWidth="1.6">
          {[[24, 30, -60], [30, 20, -40], [39, 13.500, -18], [50, 11, 0], [61, 13.500, 18], [70, 20, 40], [76, 30, 60]].map(([x, y, r]) => (
            <ellipse key={x} cx={x} cy={y} rx="7.500" ry="5.500" transform={`rotate(${r} ${x} ${y})`} />
          ))}
        </g>
        <g fill="#fff"><circle cx="35" cy="16" r="2.600" /><circle cx="65" cy="16" r="2.600" /></g>
      </>
    ),
  },
  // Korbinian: bald, with a beard for two
  {
    skin: '#dfa67c', shade: '#c28157', hair: '#8f3f1d', coat: '#33507e', shirt: '#dfe6ee',
    front: <path d="M26 45c-2-6-1-10 1-14 2 4 2 8 2 12zM74 45c2-6 1-10-1-14-2 4-2 8-2 12z" fill="#8f3f1d" />,
    beard: <path d="M25 50c1 7 5 10 11 10 5-3 9-3 14-1 5-2 9-2 14 1 6 0 10-3 11-10 5 20-4 45-25 45S20 70 25 50zM40 68c3 7 17 7 20 0-6-3-14-3-20 0z" fill="#a34a22" fillRule="evenodd" />,
  },
  // Zenzi: bun, glasses, has seen every trick
  {
    skin: '#efc5a8', shade: '#d49c7c', hair: '#c9c3cc', coat: '#5d3f7d', shirt: '#f0d9e4', lips: '#a8434f', glasses: true,
    behind: <><circle cx="50" cy="12" r="11" fill="#d9d4dc" /><path d="M24 54C20 26 34 16 50 16s30 10 26 38z" fill="#b5aebb" /></>,
    front: (
      <>
        <path d="M25 44c0-15 11-24 25-24s25 9 25 24c-6-9-14-14-25-14s-19 5-25 14z" fill="#d9d4dc" />
        <path d="M36 27c4-3 9-4 14-4M64 27c-4-3-9-4-14-4" stroke="#a49dab" strokeWidth="1.600" fill="none" />
        <path d="M58 4 71 0" stroke="#e0a02e" strokeWidth="2.600" strokeLinecap="round" />
      </>
    ),
  },
  // Beppo: flat cap, stubble, a tooth pick
  {
    skin: '#d99b6c', shade: '#b97848', hair: '#241a1c', coat: '#7a5230', shirt: '#e8d9b8',
    behind: <path d="M24 52c-3-10-1-20 3-24h46c4 4 6 14 3 24l-4 4H28z" fill="#241a1c" />,
    front: (
      <>
        <path d="M22 31C22 14 36 9 52 9c17 0 27 7 27 20 0 2-1 3-3 3-15-4-32-4-46 1-5 2-8 2-8-2z" fill="#8a8f98" />
        <path d="M24 33c12-7 34-8 48-3-2 6-46 11-57 8 1-3 4-4 9-5z" fill="#666b75" />
        <circle cx="51" cy="9" r="2.600" fill="#666b75" />
      </>
    ),
    beard: <g fill="#241a1c" opacity=".55">{[[33, 66], [37, 71], [42, 75], [50, 77], [58, 75], [63, 71], [67, 66], [46, 72], [54, 72]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="1.300" />)}</g>,
  },
  // Resi: curls and a red headscarf
  {
    skin: '#c98f66', shade: '#a96d45', hair: '#3a221c', coat: '#1f7a78', shirt: '#fbe9c8', lips: '#a32f36',
    behind: <g fill="#3a221c">{[[25, 40], [22, 52], [24, 64], [75, 40], [78, 52], [76, 64], [30, 72], [70, 72]].map(([x, y]) => <circle key={`${x} ${y}`} cx={x} cy={y} r="9" />)}</g>,
    front: (
      <>
        <g fill="#4a2c22"><circle cx="36" cy="30" r="8" /><circle cx="50" cy="27" r="8.500" /><circle cx="64" cy="30" r="8" /></g>
        <path d="M23 34C24 16 36 9 50 9s26 7 27 25c-9-9-18-12-27-12s-18 3-27 12z" fill="#e2472f" />
        <path d="M73 24c6-6 12-6 15-3-2 3-6 5-11 5 5 2 7 6 6 10-5 0-9-4-11-9z" fill="#c23520" />
        <g fill="#fbe9c8"><circle cx="37" cy="17" r="2" /><circle cx="50" cy="14" r="2" /><circle cx="63" cy="17" r="2" /></g>
      </>
    ),
  },
]

function Eye({ x, shut, gaze, up }: { x: number; shut?: 'wink' | 'happy'; gaze: Gaze; up?: boolean }) {
  if (shut === 'wink') return <path d={`M${x - 7} 47q7 5 14 0M${x - 6} 43.500q6 1.500 12-.5`} stroke={INK} strokeWidth="2.800" fill="none" strokeLinecap="round" />
  if (shut === 'happy') return <path d={`M${x - 6} 49q6-8 12 0`} stroke={INK} strokeWidth="2.800" fill="none" strokeLinecap="round" />
  return (
    <>
      <ellipse cx={x} cy="47" rx="6.600" ry={up ? 6.600 : 5.600} fill="#fffaf0" />
      <circle className="wt-pupil" cx={x + gaze[0] * 3} cy={47 + gaze[1] * 2.600} r="3" fill={INK} />
    </>
  )
}

const HAND = (skin: string) => (
  <g fill={skin} stroke={INK} strokeOpacity=".35" strokeWidth="1">
    <path d="M22 112c-1-9 3-14 11-15l20 0c7 1 10 6 9 15z" />
    <rect x="25" y="86" width="7.500" height="17" rx="3.700" />
    <rect className="wt-tap" x="33.500" y="80" width="7.500" height="22" rx="3.700" />
    <rect x="42" y="85" width="7.500" height="17" rx="3.700" />
    <rect x="50" y="89" width="7" height="14" rx="3.500" />
  </g>
)

/** One of the six, pulling a face. `mood` is a sign or a state of mind. */
export function Face({ face, mood = 'calm', gaze = [0, 0.3], size, className = '', style }: { face: number; mood?: Mood; gaze?: Gaze; size?: number; className?: string; style?: CSSProperties }) {
  const p = PEOPLE[face] ?? PEOPLE[0]
  const eyes: Gaze = mood === 'blank' ? [0.2, -1.5] : mood === 'sad' ? [0, 1] : gaze
  // Left and right are theirs, as at a real table: their right eye is on our left.
  const left = mood === 'belli' ? 'wink' : mood === 'glad' ? 'happy' : undefined
  const right = mood === 'spitz' ? 'wink' : mood === 'glad' ? 'happy' : undefined
  const brow = { schlag: -5, blank: -4, shout: -3, rechte: 3.500, sad: -1 }[mood as string] ?? 0
  const lips = p.lips ?? '#8c3b30'
  const mouth = {
    maxi: <><ellipse cx="50" cy="67.500" rx="5" ry="4.600" fill={lips} /><path d="M45.500 67.500h9" stroke={INK} strokeWidth="1.400" /><path d="M66 60c-3-3-6 0-3 3l3 3 3-3c3-3 0-6-3-3z" fill="#e8493a" className="wt-heart" /></>,
    blank: <ellipse cx="52" cy="68" rx="3" ry="3.400" fill={INK} />,
    shout: <path d="M39 63q11-4 22 0 0 15-11 15T39 63z" fill={INK} />,
    glad: <path d="M38 63q12 4 24 0-2 12-12 12T38 63z" fill={INK} />,
    sad: <path d="M41 71q9-7 18 0" stroke={INK} strokeWidth="2.600" fill="none" strokeLinecap="round" />,
    schlag: <path d="M42 68h16" stroke={INK} strokeWidth="2.600" strokeLinecap="round" />,
    sly: <path d="M41 67q10 5 19-3" stroke={INK} strokeWidth="2.600" fill="none" strokeLinecap="round" />,
  }[mood as string] ?? <path d={mood === 'belli' ? 'M42 69q8 3 17-3' : mood === 'spitz' ? 'M41 66q9 6 17 3' : 'M42 67q8 4 16 0'} stroke={p.lips ?? INK} strokeWidth="2.600" fill="none" strokeLinecap="round" />
  return (
    <svg className={`wt-face ${mood} ${className}`} viewBox="0 0 100 112" width={size} height={size && size * 1.12} style={style} aria-hidden>
      <g className="wt-shoulders" transform={mood === 'schlag' ? 'translate(0 -11)' : undefined}>
        <path d="M6 114c0-20 12-28 30-30h28c18 2 30 10 30 30z" fill={p.coat} />
        <path d="M37 83h26l-13 22z" fill={p.shirt} />
        <path d="M36 84 50 106 64 84l8 3-20 27h-4L28 87z" fill="#000" opacity=".16" />
      </g>
      <path d="M42 70h16v16q-8 6-16 0z" fill={p.shade} />
      {p.behind}
      <g className="wt-head">
        <ellipse cx="25.500" cy="51" rx="4.500" ry="7" fill={p.shade} />
        <ellipse cx="74.500" cy="51" rx="4.500" ry="7" fill={p.shade} />
        <path d="M26 42c0-15 10-23 24-23s24 8 24 23c0 22-8 38-24 38S26 64 26 42z" fill={p.skin} />
        <g fill="#e8604a" opacity=".32"><circle cx="33" cy="59" r="5.500" /><circle cx="67" cy="59" r="5.500" /></g>
        {!(p.beard && face === 0) && mouth}
        <g className="wt-eyes">
          <Eye x={39} shut={left as 'wink'} gaze={eyes} up={mood === 'blank'} />
          <Eye x={61} shut={right as 'wink'} gaze={eyes} up={mood === 'blank'} />
          <g stroke={face === 3 ? '#8f8796' : p.hair} strokeWidth="3" strokeLinecap="round" transform={`translate(0 ${brow})`}>
            <path d={mood === 'rechte' ? 'M32 36l12 4M68 36l-12 4' : mood === 'sad' ? 'M32 40l12-3M68 40l-12-3' : 'M32 38.500q6-3 12-.5M68 38.500q-6-3-12-.5'} fill="none" />
          </g>
        </g>
        {p.glasses && <g fill="none" stroke="#e0a02e" strokeWidth="2"><circle cx="39" cy="48" r="9" /><circle cx="61" cy="48" r="9" /><path d="M48 47q2-2 4 0" /></g>}
        <path d="M50 47c-1 5-6 9-4 12 2 2 6 2 8 0 2-3-3-7-4-12z" fill={p.shade} />
        {mood === 'rechte' && <path d="M43 50l5 2M42 54l5 1M57 50l-5 2M58 54l-5 1M46 46l4 2 4-2" stroke={INK} strokeWidth="2" strokeLinecap="round" fill="none" />}
        {p.beard && face !== 0 && p.beard}
        {face === 2 && mouth}
        {p.beard && face === 0 && (
          <>
            <g transform={mood === 'maxi' ? 'translate(50 62) scale(.8) translate(-50 -64)' : undefined}>{p.beard}</g>
            <g transform={mood === 'maxi' ? 'translate(0 5)' : 'translate(0 6)'}>{mouth}</g>
          </>
        )}
        {p.front}
      </g>
      {mood === 'trumps' && HAND(p.skin)}
      {mood === 'scratch' && (
        <g className="wt-scratch" fill={p.skin} stroke={INK} strokeOpacity=".35" strokeWidth="1">
          <path d="M96 112c0-14-6-26-16-34l-12-8c-5-2-9 2-7 6l8 9c-2 10 0 20 4 27z" />
          <path d="M66 80 53 63c-3-4 2-8 6-5l16 15z" />
        </g>
      )}
    </svg>
  )
}

// ---------- small signs and symbols ----------

const RANK_SHORT: Record<string, string> = { A: 'A', X: '10', K: 'K', O: 'O', U: 'U', 9: '9', 8: '8', 7: '7' }
export const rankShort = (r: string) => RANK_SHORT[r]

/** A card the size of a thumbnail, for the ladder. */
export function Mini({ card, className = '', label }: { card: CardT; className?: string; label?: string }) {
  return (
    <span className={`wt-mini ${className}`} role="img" aria-label={label}>
      <b>{RANK_SHORT[rankOf(card)]}</b>
      <Suit s={suitOf(card)} size={14} />
    </span>
  )
}

export function EyeIcon({ open }: { open: boolean }) {
  return (
    <svg viewBox="0 0 24 16" width="21" height="14" aria-hidden className="wt-eyeicon">
      {open ? (
        <><path d="M1.500 8C6 1.500 18 1.500 22.500 8 18 14.500 6 14.500 1.500 8z" fill="#fffaf0" stroke="currentColor" strokeWidth="1.800" /><circle cx="12" cy="8" r="3.600" fill="#2b1a2e" /></>
      ) : (
        <path d="M2 6c5 6.500 15 6.500 20 0M6 10l-2 3M12 11.500V15M18 10l2 3" fill="none" stroke="currentColor" strokeWidth="1.800" strokeLinecap="round" />
      )}
    </svg>
  )
}
export const Crown = () => (
  <svg viewBox="0 0 24 18" width="22" height="17" aria-hidden className="wt-crown">
    <path d="M2 16 1 4l6 5 5-8 5 8 6-5-1 12z" fill="#f7c12f" stroke={INK} strokeWidth="1.600" strokeLinejoin="round" />
  </svg>
)
export const Speaker = ({ on }: { on: boolean }) => (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 9h4l5-4v14l-5-4H3z" fill="currentColor" />
    {on ? <path d="M16 9c1.500 2 1.500 4 0 6M19 6c3 4 3 8 0 12" /> : <path d="m16 9 6 6M22 9l-6 6" />}
  </svg>
)

/** Dark on cream, for the menu: a face that winks at somebody. */
export const WINK_BADGE = `<svg viewBox="0 0 48 48"><path d="M10 22C10 10 16 5 24 5s14 5 14 17c0 13-6 22-14 22S10 35 10 22z" fill="#eab48a" stroke="#2b1a2e" stroke-width="2.4"/>
<path d="M4 17c12 5 28 5 40 0-2 5-9 7-20 7S6 22 4 17z" fill="#5b3a73" stroke="#2b1a2e" stroke-width="2.200" stroke-linejoin="round"/><path d="M11 17C10 6 16 3 24 5c8-2 14 1 13 12-8 3-18 3-26 0z" fill="#7a4f98" stroke="#2b1a2e" stroke-width="2.200" stroke-linejoin="round"/>
<path d="M34 9c0-5 4-8 9-8 0 5-3 9-8 11z" fill="#e8493a" stroke="#2b1a2e" stroke-width="1.800" stroke-linejoin="round"/>
<path d="M14 28.500q4 3 8 0" stroke="#2b1a2e" stroke-width="2.600" fill="none" stroke-linecap="round"/><circle cx="30" cy="28.500" r="2.600" fill="#2b1a2e"/>
<path d="M18 37q7 3 12-2" stroke="#2b1a2e" stroke-width="2.600" fill="none" stroke-linecap="round"/></svg>`

// ---------- the beer garden ----------

const BULBS = ['#ffd45e', '#ff7f5c', '#7fd6c2', '#ffd45e', '#f29ac0', '#8fc3f0']
/** Coloured bulbs under the chestnut trees. */
export function Garland({ className = '' }: { className?: string }) {
  const dots = Array.from({ length: 16 }, (_, i) => {
    const x = 20 + i * 50, t = ((x % 200) / 200) * Math.PI
    return [x, 12 + Math.sin(t) * 24, BULBS[i % BULBS.length]] as const
  })
  return (
    <svg className={`wt-garland ${className}`} viewBox="0 0 800 60" preserveAspectRatio="xMidYMin slice" aria-hidden>
      <path d="M0 10Q100 58 200 10Q300 58 400 10Q500 58 600 10Q700 58 800 10" fill="none" stroke="#1c0f24" strokeWidth="2.500" />
      {dots.map(([x, y, c], i) => (
        <g key={x} transform={`translate(${x} ${y})`} className="wt-bulb" style={{ animationDelay: `${(i * 0.7) % 4}s` }}>
          <circle r="14" cy="9" fill={c} opacity=".16" />
          <path d="M-3-1h6v5h-6z" fill="#1c0f24" />
          <path d="M-3 4h6c3 3 3.500 6 2 9-2 3-8 3-10 0-1.500-3-1-6 2-9z" fill={c} />
        </g>
      ))}
    </svg>
  )
}
const LEAF = 'M0 0c-4-10-14-16-18-28 6 2 11 6 14 11-2-10-3-20 4-32 7 12 6 22 4 32 3-5 8-9 14-11C14-16 4-10 0 0z'
export function Leaves() {
  return (
    <svg className="wt-leaves" viewBox="0 0 400 110" preserveAspectRatio="xMidYMin slice" aria-hidden>
      {[[18, 2, 200, '#2a5140'], [60, -8, 170, '#1f3f38'], [104, -14, 190, '#2a5140'], [300, -14, 165, '#1f3f38'], [340, -4, 190, '#2a5140'], [384, 4, 150, '#1f3f38']].map(([x, y, r, c]) => (
        <path key={x as number} d={LEAF} transform={`translate(${x} ${y}) rotate(${r}) scale(1.5)`} fill={c as string} />
      ))}
    </svg>
  )
}

/** Winking across the table while the neighbours almost look. The whole game in one picture. */
export function Company({ className = '' }: { className?: string }) {
  return (
    <div className={`wt-company ${className}`} aria-hidden>
      <Face face={4} mood="sly" gaze={[1, 0]} />
      <Face face={1} mood="belli" gaze={[0, 0.9]} />
      <Face face={0} mood="calm" gaze={[-1, 0]} />
      <div className="wt-plank" />
    </div>
  )
}
