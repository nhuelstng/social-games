// Cut-paper illustrations. Everything is inline SVG so it's crisp on any
// screen and costs no extra downloads.

export function Scenery({ moon = 'top', hills = true }: { moon?: 'top' | 'small' | 'none'; hills?: boolean }) {
  return (
    <div className="scenery" aria-hidden>
      <div className="stars">
        {STARS.map(([x, y], i) => (
          <i key={i} style={{ left: `${x}%`, top: `${y}%` }} />
        ))}
      </div>
      {moon !== 'none' && <div className={`moon moon-${moon}`} />}
      {hills && (
        <div className="layer back">
          <svg viewBox="0 0 400 160" preserveAspectRatio="none">
            <path d="M0 70 Q70 20 140 60 T280 40 T400 60 V160 H0Z" />
          </svg>
        </div>
      )}
      {hills && (
        <div className="layer mid">
          <svg viewBox="0 0 400 140" preserveAspectRatio="none">
            <path d="M0 60 Q90 100 190 50 T400 70 V140 H0Z M240 66 v-20 l12 -12 l12 12 v20z M270 70 v-14 l9 -9 l9 9 v14z M60 78 v-16 l10 -10 l10 10 v16z" />
          </svg>
        </div>
      )}
      <div className="layer front">
        <svg viewBox="0 0 400 90" preserveAspectRatio="none">
          <path d="M0 40 l14 -34 l14 34 l10 -22 l12 22 l18 -38 l18 38 l12 -18 l12 18 H290 l16 -36 l16 36 l12 -24 l14 24 l14 -30 l14 30 l14 -20 L400 20 V90 H0Z" />
        </svg>
      </div>
    </div>
  )
}

const STARS: [number, number][] = [
  [8, 6], [22, 14], [35, 4], [48, 11], [61, 7], [14, 24], [72, 18], [86, 9], [93, 22], [42, 22], [28, 30], [66, 28],
]

/** The papercut mask used for secret roles. `face` changes its expression. */
export function Mask({ face = 'calm', size = 180 }: { face?: 'calm' | 'sly' | 'hidden'; size?: number }) {
  return (
    <svg className="mask" viewBox="0 0 200 260" width={size} height={(size * 260) / 200} aria-hidden>
      <path
        d="M100 10 C160 10 190 60 185 120 C180 190 140 250 100 250 C60 250 20 190 15 120 C10 60 40 10 100 10Z"
        fill={face === 'hidden' ? '#2f3e5e' : '#efe6d2'}
      />
      {face !== 'hidden' && (
        <>
          <path d="M100 10 L100 60 M60 30 L75 70 M140 30 L125 70" stroke="#d8ccb2" strokeWidth="2" />
          {face === 'sly' ? (
            <>
              <path d="M48 104 Q72 96 92 110 Q70 120 48 104Z M152 104 Q128 96 108 110 Q130 120 152 104Z" fill="#1a2233" />
              <path d="M74 184 Q104 200 128 176" stroke="#1a2233" strokeWidth="5" fill="none" strokeLinecap="round" />
            </>
          ) : (
            <>
              <path d="M50 110 Q70 90 92 112 Q70 124 50 110Z M150 110 Q130 90 108 112 Q130 124 150 110Z" fill="#1a2233" />
              <path d="M80 180 Q100 196 120 180" stroke="#1a2233" strokeWidth="5" fill="none" strokeLinecap="round" />
            </>
          )}
        </>
      )}
      {face === 'hidden' && (
        <text x="100" y="150" textAnchor="middle" fontSize="72" fill="#efe6d2" fontFamily="Cormorant Garamond, serif">
          ?
        </text>
      )}
    </svg>
  )
}

const TOKENS = [
  <path key="t" d="M2 20 L11 3 L20 20Z" fill="#e07a4f" />,
  <path key="h" d="M3 20 Q3 6 11 6 Q19 6 19 20Z M11 2 l3 4 h-6z" fill="#4d6390" />,
  <g key="m">
    <circle cx="11" cy="11" r="8" fill="#4d6390" />
    <circle cx="15" cy="8" r="7" fill="#efe6d2" />
  </g>,
  <path key="k" d="M4 20 V10 L11 3 L18 10 V20Z" fill="#8a6a4a" />,
  <path key="s" d="M11 2 L13.5 8.5 L20 9 L15 13.5 L16.5 20 L11 16.5 L5.5 20 L7 13.5 L2 9 L8.5 8.5Z" fill="#c9a24a" />,
  <path key="l" d="M11 2 C18 7 18 15 11 20 C4 15 4 7 11 2Z" fill="#6f8a6b" />,
]

/** A small paper sigil per seat, so players are recognisable at a glance. */
export function Token({ index }: { index: number }) {
  return (
    <svg className="token" viewBox="0 0 22 22" aria-hidden>
      {TOKENS[index % TOKENS.length]}
    </svg>
  )
}

/** Paper pie-clock: the cream wedge shrinks as time runs out. */
export function Dial({ fraction }: { fraction: number }) {
  const f = Math.min(1, Math.max(0, fraction))
  const a = f * Math.PI * 2
  const x = 28 + 24 * Math.sin(a)
  const y = 28 - 24 * Math.cos(a)
  return (
    <svg className="dial" viewBox="0 0 56 56" aria-hidden>
      <circle cx="28" cy="28" r="24" fill="#24304a" />
      {f >= 0.999 ? (
        <circle cx="28" cy="28" r="24" fill="#f1e3c0" />
      ) : (
        f > 0 && <path d={`M28 28 L28 4 A24 24 0 ${a > Math.PI ? 1 : 0} 1 ${x} ${y} Z`} fill="#f1e3c0" />
      )}
    </svg>
  )
}
