// The village above every screen of Wolpertinger: one house per player, light in the
// window as long as they are there, and a sky that goes from dusk through the night to
// morning. Colours come from the mood class (`wp-night` …) so everything fades over together.
import { memo, useMemo } from 'react'
import { BeastShadow } from './art'

export type Mood = 'lobby' | 'dusk' | 'night' | 'dawn' | 'day' | 'blood'

export interface House {
  id: string
  name: string
  /** Light in the window, shutters nailed up, or somebody who isn't at home (offline). */
  state: 'lit' | 'dark' | 'gone'
  /** Look at this one. */
  focus?: boolean
}

/** Wide roofs, wooden top floor, a balcony with geraniums. 48 wide, standing on (0, 0). */
function Cottage({ look }: { look: number }) {
  const roof = `wp-roof${look % 3}`
  const wide = look % 4 === 1
  const w = wide ? 21 : 18
  const top = look % 5 === 2 ? -48 : -43
  return (
    <>
      <path d={`M${look % 2 ? 8 : -12} ${top + 2}v-7h5v11z`} className="wp-stone" />
      <path d={`M${-w} 0V-24L0 ${top + 4}L${w} -24V0Z`} className="wp-wall" />
      <path d={`M${-w} -14V-24L0 ${top + 4}L${w} -24V-14Z`} className="wp-wood" />
      <path d={`M${-w - 6} -21L0 ${top}L${w + 6} -21L${w + 4} -17L0 ${top + 6}L${-w - 4} -17Z`} className={roof} />
      <path d={`M${-w} -14H${w}V-11H${-w}Z`} className="wp-balcony" />
      <path d={`M${-w + 2} -15.500h5v2h-5zM${w - 7} -15.500h5v2h-5z`} className="wp-geranium" />
      <path d={look % 2 ? 'M-14 0V-9H-7V0Z' : 'M7 0V-9H14V0Z'} className="wp-door" />
      <path d={look % 2 ? 'M5 -8h7v5h-7z' : 'M-12 -8h7v5h-7z'} className="wp-pane small" />
    </>
  )
}

/** Where the houses stand: a front row, and the others looking through the gaps from up the slope. */
export function places(n: number): { x: number; y: number; k: number }[] {
  const back = n < 4 ? 0 : Math.floor(n / 2)
  const front = n - back
  const k = Math.min(1.3, 420 / ((front + 0.35) * 48))
  const step = 400 / front
  const out = Array.from({ length: n }, (_, i) => {
    const row = back ? i % 2 : 0
    const j = back ? i >> 1 : i
    return row
      ? { x: step * (j + 1) - (front === back ? step / 2 - step * 0.02 : 0), y: 128 - (j % 2) * 5, k: k * 0.82 }
      : { x: step * (j + 0.5) - (front === back ? step * 0.18 : 0), y: 170 + (j % 3) * 4, k }
  })
  return out.map((p) => ({ ...p, x: Math.min(400 - 24 * p.k, Math.max(24 * p.k, p.x)) }))
}

const FIRS = 'M0 60L9 30H5L13 8L21 30H17L26 60ZM24 60L31 38H28L34 20L40 38H37L45 60ZM42 60L52 26H47L56 0L65 26H60L70 60ZM66 60L73 36H70L77 16L84 36H81L89 60Z'

export const Scene = memo(function Scene({
  mood, houses, clock = 0, beast = false,
}: {
  mood: Mood
  houses: House[]
  /** 0 to 1: how far the night is, for the church clock. */
  clock?: number
  /** Something with antlers stands in front of the village and looks at you. */
  beast?: boolean
}) {
  const spots = useMemo(() => places(houses.length), [houses.length])
  const hand = Math.round(clock * 60) * 6
  return (
    <div className="wp-scene" aria-hidden>
      {(['dusk', 'night', 'dawn', 'day', 'blood'] as const).map((m) => (
        <div key={m} className={`wp-sky ${m} ${m === mood || (m === 'night' && mood === 'lobby') ? 'on' : ''}`} />
      ))}
      <div className="wp-stars" />
      <div className="wp-moon" />
      <div className="wp-sun" />
      <svg className="wp-far" viewBox="0 0 400 120" preserveAspectRatio="none">
        <path d="M0 120V70L38 34L60 56L104 8L136 46L160 30L196 66L236 22L262 48L300 14L338 60L364 42L400 72V120Z" className="wp-hill3" />
        <path d="M104 8L136 46L122 40L114 48L104 34L94 44L84 30ZM300 14L322 41L310 38L300 46L290 34L282 38ZM236 22L250 36L238 34L228 40L222 36Z" className="wp-snow" />
        <path d="M0 120V92C40 70 80 82 130 88C190 94 220 66 280 74C330 80 360 96 400 84V120Z" className="wp-hill2" />
      </svg>
      <svg className="wp-village" viewBox="0 0 400 216" preserveAspectRatio="xMidYMax meet">
        <defs>
          <radialGradient id="wp-glow">
            <stop offset="0" stopColor="#ffc65a" stopOpacity=".75" />
            <stop offset="1" stopColor="#ffc65a" stopOpacity="0" />
          </radialGradient>
        </defs>
        <g className="wp-firs">
          <path d={FIRS} transform="translate(-14 74) scale(.95)" />
          <path d={FIRS} transform="translate(330 70) scale(1)" />
          <path d={FIRS} transform="translate(74 78) scale(.7)" />
          <path d={FIRS} transform="translate(256 80) scale(.7)" />
        </g>
        <path d="M-400 700V150C-200 120 -80 124 0 122C80 118 130 104 200 106C280 108 330 122 400 120C500 118 640 130 800 150V700H-400Z" className="wp-slope" />
        {/* church with an onion dome; the hand is the night going by */}
        <g transform="translate(200 108)">
          <path d="M-34 6V-18L-20 -32H10V6Z" className="wp-wall" />
          <path d="M-38 -15L-20 -36H12V-15Z" className="wp-roof1" />
          <path d="M8 6V-52H28V6Z" className="wp-wall" />
          <path d="M6 -52H30C30 -58 36 -61 34 -68C32 -75 20 -76 18 -88C16 -76 4 -75 2 -68C0 -61 6 -58 6 -52Z" className="wp-dome" />
          <path d="M17.200 -100H18.800V-86H17.200ZM14.500 -96.500H21.500V-95H14.500Z" className="wp-dome" />
          <circle cx="18" cy="-41" r="7" className="wp-dial" />
          <g className="wp-hand" transform={`rotate(${hand} 18 -41)`}>
            <path d="M17.200 -47H18.800V-41H17.200Z" />
          </g>
          <path d="M14 -28a4 4 0 0 1 8 0v8h-8z" className="wp-door" />
        </g>
        {houses
          .map((h, i) => ({ h, i, ...spots[i] }))
          .sort((a, b) => a.y - b.y)
          .map(({ h, i, x, y, k }) => (
            <g key={h.id} transform={`translate(${x} ${y}) scale(${k})`} className={`wp-cot ${h.state} ${h.focus ? 'focus' : ''}`}>
              <circle r="30" cy="-24" className="wp-halo" fill="url(#wp-glow)" />
              <Cottage look={i * 7 + 3} />
              <path d="M-7 -31H7V-17H-7Z" className="wp-pane" />
              <path d="M-.7 -31H.7V-17H-.7ZM-7 -24.700H7V-23.300H-7Z" className="wp-door" />
              <path d="M-9 -30L-7 -33L9 -18L7 -15ZM9 -30L7 -33L-9 -18L-7 -15Z" className="wp-planks" />
              <text y={y < 150 ? -50 : 11} className="wp-label">
                {h.name}
              </text>
            </g>
          ))}
      </svg>
      <BeastShadow className={`wp-lurk ${beast ? 'up' : ''}`} />
      <svg className="wp-near" viewBox="0 0 400 40" preserveAspectRatio="none">
        <path d="M0 22C60 6 120 10 190 18C260 26 330 8 400 14V40H0Z" />
      </svg>
    </div>
  )
})
