// Daytime Wirtsstube around the menu clock: bunting, a window on the Alps and a laid table.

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

/** Alps, a meadow and an onion-domed church in the morning sun. Wide screens only. */
export const StubeWindow = () => (
  <svg className="cw-window" viewBox="0 0 220 260">
    <path d="M14 14H212V236H14Z" fill="rgba(0,0,0,.35)" />
    <path d="M10 8H210V230H10Z" fill="#a9c4dc" />
    <circle cx="160" cy="56" r="17" fill="#f1e3c0" />
    <path d="M30 62c8-12 24-10 28 0c10-4 18 4 14 10H28c-6-2-4-10 2-10Z" fill="#efe6d2" />
    <path d="M10 150L52 92L78 122L116 70L160 132L184 108L210 140V230H10Z" fill="#7f97bb" />
    <path d="M52 92L66 108L56 112L50 106L40 110ZM116 70L134 95L122 100L114 92L102 98L98 95ZM184 108L195 121L184 122L174 119Z" fill="#efe6d2" />
    <path d="M10 164C60 140 110 162 210 146V230H10Z" fill="#6f8a6b" />
    <path d="M10 190C80 172 140 196 210 178V230H10Z" fill="#8aa56f" />
    <path d="M66 178V136H82V178ZM82 158H116V180H82Z" fill="#efe6d2" />
    <path d="M80 160L88 146H112L120 160Z" fill="#b8402f" />
    <path d="M64 136C62 126 70 124 72 118L74 106L76 118C78 124 86 126 84 136Z" fill="#4f6a4c" />
    <path d="M71 144h6v9h-6zM92 165h5v7h-5zM103 165h5v7h-5z" fill="#5a3f2b" />
    <path d="M10 8H210V230H10ZM110 8V230M10 112H210" fill="none" stroke="#8a6238" strokeWidth="9" />
    <path d="M0 230H220V242H0Z" fill="#a97b41" />
    {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
      <g key={i} transform={`translate(${26 + i * 21} ${220 - (i % 2) * 6})`}>
        <circle cy="4" r="10" fill="#4f6a4c" />
        <circle cx="-4" cy="-3" r="5.5" fill="#c8463c" />
        <circle cx="5" cy="1" r="5" fill="#e07a4f" />
      </g>
    ))}
    <path d="M16 230H204L198 254H22Z" fill="#8a6238" />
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
