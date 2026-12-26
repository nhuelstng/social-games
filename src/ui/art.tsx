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
        <>
          <div className="layer back">
            <svg viewBox="0 0 400 160" preserveAspectRatio="none">
              <path d="M0 96 L34 58 L52 74 L96 18 L128 60 L150 46 L186 88 L226 40 L250 66 L292 10 L330 62 L352 44 L400 90 V160 H0Z" />
              <path className="snow" d="M96 18 L114 42 L104 38 L98 48 L90 38 L78 41Z M292 10 L314 40 L302 35 L294 48 L284 34 L271 39Z M226 40 L238 53 L228 52 L222 58 L216 52Z" />
            </svg>
          </div>
          <div className="layer mid">
            <svg viewBox="0 0 400 140" preserveAspectRatio="none">
              <path d="M0 66 Q90 96 190 70 T400 78 V140 H0Z" />
            </svg>
          </div>
          <Village />
        </>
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

/** Church, farmhouses and the maypole. Somebody is still up. */
function Village() {
  return (
    <div className="layer village">
      <svg viewBox="0 0 400 150">
        <path className="land" d="M20 150 Q90 112 200 118 T384 150Z" />
        <path
          className="walls"
          d="M150 128 V66 H172 V88 H214 V128Z M64 134 V104 H126 V132Z M236 132 V108 H288 V136Z"
        />
        <path
          className="roofs"
          d="M147 66 C147 60 153 60 152 55 C143 51 143 41 152 35 C157 32 160 29 161 19 C162 29 165 32 170 35 C179 41 179 51 170 55 C169 60 175 60 175 66Z M160 6 h2 v4 h4 v2 h-4 v9 h-2 v-9 h-4 v-2 h4z M170 90 L176 74 H210 L220 90Z M54 108 L95 80 L136 108 L131 111 L95 88 L59 111Z M228 112 L262 88 L296 112 L291 115 L262 95 L233 115Z M66 118 h58 v3 h-58z M238 121 h48 v3 h-48z"
        />
        <path className="lit" d="M157 74 h8 v11 h-8z M182 98 q4 -7 8 0 v14 h-8z M198 98 q4 -7 8 0 v14 h-8z M76 110 h8 v7 h-8z M92 110 h8 v7 h-8z M106 124 h8 v8 h-8z M247 114 h7 v6 h-7z M266 126 h7 v8 h-7z" />
        <path className="pole" d="M325 138 L327 14 H330 L332 138Z" />
        <path className="wreath" d="M328.5 0 L336 16 H321Z M312 34 h33 v4 h-33z M306 62 h45 v4 h-45z M302 90 h53 v4 h-53z" />
        <path className="signs" d="M314 40 h8 v9 l-4 4 l-4 -4z M335 40 h8 v9 l-4 4 l-4 -4z M308 68 h9 v10 l-4.5 4 l-4.5 -4z M340 68 h9 v10 l-4.5 4 l-4.5 -4z M304 96 h10 v11 l-5 4 l-5 -4z M343 96 h10 v11 l-5 4 l-5 -4z" />
      </svg>
    </div>
  )
}

const FACE = 'M100 10 C160 10 190 60 185 120 C180 190 140 250 100 250 C60 250 20 190 15 120 C10 60 40 10 100 10Z'
const MOUSTACHE =
  'M100 166 C86 150 62 154 50 170 C42 180 32 178 29 167 C26 190 56 199 76 191 C90 186 96 179 100 175 C104 179 110 186 124 191 C144 199 174 190 171 167 C168 178 158 180 150 170 C138 154 114 150 100 166Z'
const CROWN = 'M34 84 C36 32 58 -6 82 1 C94 7 106 7 118 1 C142 -6 164 32 166 84 C130 96 70 96 34 84Z'
const BAND = 'M34 84 C34 75 35 68 37 61 C72 73 128 73 163 61 C165 68 166 75 166 84 C130 96 70 96 34 84Z'
const BRIM = 'M-6 76 C34 92 166 92 206 76 C200 98 158 106 100 106 C42 106 0 98 -6 76Z'
const TUFT = 'M148 74 C140 34 146 -8 172 -40 C196 -22 190 36 164 76Z'

/**
 * The papercut mask used for secret roles, under a hat with a Gamsbart. `sly` is
 * the Zuagroaste: the moustache is coming off and the price is still on the hat.
 */
export function Mask({ face = 'calm', size = 180 }: { face?: 'calm' | 'sly' | 'hidden'; size?: number }) {
  const [hat, brim, band, tuft] =
    face === 'hidden' ? ['#24304a', '#1f2a41', '#3f5275', '#3f5275'] : ['#4f6b56', '#42594a', '#c4643c', '#8a6a4a']
  return (
    <svg className="mask" viewBox="-8 -44 216 298" width={size} height={(size * 298) / 216} aria-hidden>
      <path d={FACE} fill={face === 'hidden' ? '#2f3e5e' : '#efe6d2'} />
      {face === 'sly' && (
        <>
          <path d="M48 128 Q72 120 92 134 Q70 144 48 128Z M152 128 Q128 120 108 134 Q130 144 152 128Z" fill="#1a2233" />
          <path d="M80 212 Q106 226 128 204" stroke="#1a2233" strokeWidth="5" fill="none" strokeLinecap="round" />
          <path d={MOUSTACHE} fill="#8a6a4a" transform="rotate(24 40 160) translate(4 -6)" />
        </>
      )}
      {face === 'calm' && (
        <>
          <path d="M50 134 Q70 114 92 136 Q70 148 50 134Z M150 134 Q130 114 108 136 Q130 148 150 134Z" fill="#1a2233" />
          <path d="M80 208 Q100 224 120 208" stroke="#1a2233" strokeWidth="5" fill="none" strokeLinecap="round" />
          <path d={MOUSTACHE} fill="#8a6a4a" />
        </>
      )}
      <g transform={face === 'sly' ? 'rotate(7 100 80)' : undefined}>
        <path d={TUFT} fill={tuft} />
        {face !== 'hidden' && <path d="M153 -8 C157 -20 164 -31 172 -40 C181 -33 186 -20 187 -6 C176 -14 164 -15 153 -8Z" fill="#efe6d2" />}
        <path d={CROWN} fill={hat} />
        <path d={BAND} fill={band} />
        <path d={BRIM} fill={brim} />
        {face === 'sly' && (
          <g transform="translate(30 98) rotate(6)">
            <path d="M0 0 L-6 26" stroke="#1a2233" strokeWidth="2" />
            <path d="M-6 22 L13 34 V64 H-25 V34Z" fill="#f1e3c0" stroke="#1a2233" strokeWidth="1.5" />
            <text x="-6" y="54" textAnchor="middle" fontSize="14" fontWeight="700" fill="#c4643c" fontFamily="Karla, sans-serif">
              9,99
            </text>
          </g>
        )}
      </g>
      {face === 'hidden' && (
        <text x="100" y="196" textAnchor="middle" fontSize="88" fill="#efe6d2" fontFamily="Cormorant Garamond, serif">
          ?
        </text>
      )}
    </svg>
  )
}

/** The same face for the menu dial, dark on cream. */
export const MASK_BADGE = `<svg viewBox="-8 -44 216 298" aria-hidden="true"><path d="${FACE}" fill="#222a38"/><path d="M46 134 Q70 112 94 136 Q70 150 46 134Z M154 134 Q130 112 106 136 Q130 150 154 134Z" fill="#efe6d2"/><path d="${MOUSTACHE}" fill="#efe6d2"/><path d="${TUFT}" fill="#8a6a4a"/><path d="${CROWN}" fill="#222a38"/><path d="${BAND}" fill="#c4643c"/><path d="${BRIM}" fill="#222a38" stroke="#efe6d2" stroke-width="5"/></svg>`

/** What lies about on a Stammtisch: Brezn, Maß, heart, Edelweiß, hat, bell, Radi and maypole wreath. */
const TOKENS = [
  <path
    key="brezn"
    d="M11 17 C4 17 2 12 3 8.5 C4 5 8.5 5 10 8.5 C11 11 9 15 6 19 M11 17 C18 17 20 12 19 8.5 C18 5 13.5 5 12 8.5 C11 11 13 15 16 19"
    fill="none"
    stroke="#b8743a"
    strokeWidth="3"
    strokeLinecap="round"
  />,
  <g key="mass">
    <path d="M15 9 H19 V17 H15" fill="none" stroke="#d29a35" strokeWidth="2.2" />
    <path d="M4 7 H15 V20 H4Z" fill="#d29a35" />
    <path d="M3 8 C2 4 6 2 8 3.5 C10 1 14 2 14 4 C17 4 17 8 15 8.5Z" fill="#a9bcd6" />
  </g>,
  <path key="heart" d="M11 20 C2 13 1 8 3 5 C5 2 9.5 2.5 11 6 C12.5 2.5 17 2 19 5 C21 8 20 13 11 20Z" fill="#c9503c" />,
  <g key="edelweiss">
    <path d="M11 1 L13.3 7.5 L20 5.5 L15.5 11 L20 16.5 L13.3 14.5 L11 21 L8.7 14.5 L2 16.5 L6.5 11 L2 5.5 L8.7 7.5Z" fill="#7f93b5" />
    <circle cx="11" cy="11" r="3" fill="#d29a35" />
  </g>,
  <g key="hat">
    <path d="M14 13 C13 7 15 3 18 1 C20 5 19 10 17 13Z" fill="#8a6a4a" />
    <path d="M5 15 C5 8 7 5 9.5 6 C12 5 15 8 15 15Z M1 14 C6 17 15 17 21 14 C20 19 2 19 1 14Z" fill="#4f7a5c" />
  </g>,
  <g key="bell">
    <path d="M7 5 V2 H15 V5" fill="none" stroke="#8a5a3a" strokeWidth="2" />
    <path d="M6 5 H16 L19 17 H3Z" fill="#a98236" />
    <circle cx="11" cy="19" r="2" fill="#8a5a3a" />
  </g>,
  <g key="radi">
    <path d="M11 21 C4 15 4 8 11 8 C18 8 18 15 11 21Z" fill="#b65a7d" />
    <path d="M11 9 C5 7 5 3 6 1 C9 2 11 4 11 6 C11 4 13 2 16 1 C17 3 17 7 11 9Z" fill="#5f8a5a" />
  </g>,
  <g key="wreath">
    <circle cx="11" cy="10" r="6.5" fill="none" stroke="#5f8a5a" strokeWidth="4" />
    <path d="M9 14 L6 21 L10 19 L11 16 L12 19 L16 21 L13 14Z" fill="#4d6fa3" />
  </g>,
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

/** The clock is a Maß: when it is empty, time is up. */
export function Mass({ fraction }: { fraction: number }) {
  const f = Math.min(1, Math.max(0, fraction))
  const top = 48 - 34 * f
  return (
    <svg className="mass" viewBox="0 0 56 56" aria-hidden>
      <path d="M38 20 H45 Q50 20 50 25 V37 Q50 42 45 42 H38" fill="none" stroke="#3f5275" strokeWidth="5" />
      <path d="M8 8 H40 V52 H8Z" fill="#3f5275" />
      <path d="M12 8 H36 V48 H12Z" fill="#24304a" />
      {f > 0 && <path d={`M12 ${top} H36 V48 H12Z`} fill="#dc9d3a" />}
      <path d={`M12 ${top + 2} V${top - 2} Q15 ${top - 6} 19 ${top - 3} Q24 ${top - 8} 29 ${top - 3} Q33 ${top - 6} 36 ${top - 2} V${top + 2}Z`} fill="#f7eeda" opacity={f > 0 ? 1 : 0.5} />
      <path d="M18 14 V44 M30 14 V44" stroke="#efe6d2" strokeWidth="2" opacity="0.22" />
    </svg>
  )
}
