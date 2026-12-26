// Flat art that must not pull three.js into the menu.

/** Cow with flower wreath and bell, dark on cream, for the clock dial. */
export const COW_BADGE = (() => {
  const wreath = Array.from({ length: 7 }, (_, i) => {
    const x = 30 + i * 6.6, y = 33 - Math.sin((i / 6) * Math.PI) * 8
    return `<circle cx="${x}" cy="${y}" r="4.6" fill="${['#a3202b', '#e9b13a', '#17417f'][i % 3]}"/><circle cx="${x}" cy="${y}" r="1.5" fill="#fbfaf2"/>`
  }).join('')
  return `<svg viewBox="4 4 92 92" aria-hidden="true"><path d="M28 32C16 30 13 19 16 9c4 9 10 13 19 15zM72 32c12-2 15-13 12-23-4 9-10 13-19 15z" fill="#c9b27c"/><path d="M27 40C17 34 9 37 7 44c7 6 15 6 21 3zM73 40c10-6 18-3 20 4-7 6-15 6-21 3z" fill="#4a2c1d"/><path d="M50 25c17 0 24 11 23 25-1 10-5 16-7 23-2 9-8 14-16 14s-14-5-16-14c-2-7-6-13-7-23-1-14 6-25 23-25z" fill="#5b3522"/><path d="M50 27c5 0 6 9 5 20l-1 12h-8l-1-12c-1-11 0-20 5-20z" fill="#efe6d2"/><ellipse cx="50" cy="73" rx="17" ry="12.5" fill="#d99a8c"/><circle cx="43.500" cy="72" r="2.500" fill="#5b3522"/><circle cx="56.500" cy="72" r="2.500" fill="#5b3522"/><circle cx="38" cy="49" r="3.600" fill="#1d1613"/><circle cx="62" cy="49" r="3.600" fill="#1d1613"/>${wreath}</svg>`
})()

export function Bell({ size = 26 }: { size?: number }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden>
      <path d="M22 16V9a5 5 0 0 1 5-5h10a5 5 0 0 1 5 5v7" fill="none" stroke="#a3202b" strokeWidth="5" />
      <path d="M20 15h24l3 5 6 29H11l6-29z" fill="#f0b429" />
      <path d="M11 49h42v5H11z" fill="#c98a12" />
      <path d="M22 20h8l-3 25h-9z" fill="#ffd977" />
      <circle cx="32" cy="57" r="5" fill="#7a4d08" />
    </svg>
  )
}

// The scene is 800 units wide. Mirrored copies continue it to both sides, so a wide
// screen shows more of the Alps instead of cutting off the peaks.
const COPIES = [-2, -1, 0, 1, 2].map((n) => (n % 2 ? `translate(${(n + 1) * 800} 0) scale(-1 1)` : `translate(${n * 800} 0)`))

/** Mountains, meadow and a chalet behind the "Your name" form. */
export function Alps() {
  return (
    <div className="kt-alps" aria-hidden>
      <svg viewBox="0 0 800 420">
        {COPIES.map((t) => (
          <g key={t} transform={t}>
            <path d="M-40 300 70 170 130 225 240 95 330 200 400 150 500 240 610 110 700 205 760 165 840 290 840 420 -40 420z" fill="#8fa8c0" />
            <path d="M70 170L94 192l-14 4-10-9-12 13-12-9-8 8L46 198zM240 95L276 137l-14 4-10-9-12 13-12-9-8 8L204 138zM400 150L424 172l-14 4-10-9-12 13-12-9-8 8L376 167zM610 110L646 148l-14 4-10-9-12 13-12-9-8 8L574 153zM760 165L784 203l-14 4-10-9-12 13-12-9-8 8L736 181z" fill="#fbfaf2" />
          </g>
        ))}
        {COPIES.map((t) => (
          <g key={t} transform={t}>
            <path d="M-1 300c120-50 230-40 381-10s280 10 421-30v160H-1z" fill="#86b356" />
            <path d="M-1 350c160-40 300-30 441-8s250 4 361-22v100H-1z" fill="#5f9440" />
            {[60, 100, 130, 700, 735, 770].map((x, i) => (
              <path key={x} d={`M${x} ${330 + (i % 3) * 8}l-22 0 14-22h-9l17-34 17 34h-9l14 22z`} fill="#2f6b34" />
            ))}
          </g>
        ))}
        <g transform="translate(560 262)">
          <path d="M0 20h70l8 60H-8z" fill="#fbfaf2" />
          <path d="M-16 24 35-14l51 38z" fill="#8a3d24" />
          <path d="M-10 44h90v7h-90z" fill="#6d4527" />
          <path d="M10 56h12v24H10zM46 54h14v12H46z" fill="#35506e" />
        </g>
      </svg>
    </div>
  )
}
