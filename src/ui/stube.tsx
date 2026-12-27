// The Wirtsstube around the menu: bunting above, a laid table below.

/** Blue and white pennants along the top edge; the pattern repeats, so it fits any width. */
export const Bunting = () => (
  <svg className="cw-bunting" width="100%" height="54">
    <defs>
      <pattern id="cw-flags" width="156" height="54" patternUnits="userSpaceOnUse" x="50%">
        <path d="M0 2Q78 26 156 2" fill="none" stroke="#c39a55" strokeWidth="2" />
        {[0, 1, 2, 3].map((i) => {
          const x = 9 + i * 36
          const y = i === 0 || i === 3 ? 8 : 13
          return (
            <g key={i} transform={`translate(${x} ${y})`}>
              <path d="M3 3H33L18 37Z" fill="rgba(0,0,0,.3)" />
              <path d="M0 0H30L15 34Z" fill={i % 2 ? '#efe6d2' : '#5b7bb0'} />
            </g>
          )
        })}
      </pattern>
    </defs>
    <rect width="100%" height="54" fill="url(#cw-flags)" />
  </svg>
)

/** The near edge of a table with a Rauten cloth, a mug and a pretzel. */
export const StubeTable = () => (
  <div className="cw-table">
    <svg className="cw-mug" viewBox="0 0 60 76">
      <path d="M42 28c17 0 17 32 0 32" fill="none" stroke="#b9b1a0" strokeWidth="6" />
      <path d="M6 18H44V74H6Z" fill="#b9b1a0" />
      <path d="M25 32L34 46L25 60L16 46Z" fill="#5b7bb0" />
      <path d="M4 20C0 8 10 6 14 9C18 0 32 2 34 8C44 4 50 14 46 20C40 28 34 20 28 24C20 28 10 26 4 20Z" fill="#fbf7ec" />
    </svg>
    <svg className="cw-pretzel" viewBox="0 0 90 62">
      <path
        d="M30 54C6 46 2 8 24 7C42 6 48 34 66 54M60 54C84 46 88 8 66 7C48 6 42 34 24 54"
        fill="none"
        stroke="#a8642f"
        strokeWidth="10"
        strokeLinecap="round"
      />
      <path d="M12 22l2 3M20 12l3-1M66 12l3 1M77 22l-1 3M44 26l3 1M38 40l2-2M52 38l2 2" stroke="#fbf7ec" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  </div>
)
