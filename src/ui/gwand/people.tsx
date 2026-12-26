// Everybody on the cards, cut from paper: a head, a hat, what they wear and
// what they carry. "Kleider machen Leute", so a new guest is one line in WHO.
// Drawn on 60 x 78, bold enough to be told apart at the size of a thumbnail.
import type { ReactNode } from 'react'
import { Mug } from './mug'

const SKIN = '#e9b48c'
const TAN = '#c98d62'
const DARK = '#8a5a3c'
const RED = '#e58f73'

// ---------- clothes ----------
const BODY = 'M4 80C4 62 13 54 24 51H36C47 54 56 62 56 80Z'
type Part = (c?: string) => ReactNode

const wear = {
  lederhosen: (c = '#6d4426') => (
    <>
      <path d={BODY} fill="#f4ecd8" />
      <path d="M17 54 21 80H27L23 52ZM43 54 39 80H33L37 52Z" fill={c} />
      <path d="M20 64H40V71H20Z" fill={c} />
      <circle cx="30" cy="67.5" r="2.6" fill="#f4ecd8" />
      <circle cx="30" cy="67.5" r="1" fill="#d8a640" />
    </>
  ),
  dirndl: (c = '#a13a3a') => (
    <>
      <path d={BODY} fill="#fbf5e6" />
      <path d="M17 60C24 66 36 66 43 60L45 80H15Z" fill={c} />
      <path d="M30 65V80M26 68 34 71M34 68 26 71M26 74 34 77M34 74 26 77" stroke="#f4ecd8" strokeWidth="1.1" fill="none" />
    </>
  ),
  janker: (c = '#5d6660') => (
    <>
      <path d={BODY} fill={c} />
      <path d="M24 51 30 66 36 51Z" fill="#f4ecd8" />
      <path d="M22 51 30 70 27 74 16 56ZM38 51 30 70 33 74 44 56Z" fill="#3c6b46" />
      <circle cx="30" cy="75" r="1.7" fill="#e9dcb8" />
    </>
  ),
  habit: (c = '#6b4a32') => (
    <>
      <path d={BODY} fill={c} />
      <path d="M16 55C22 66 38 66 44 55L38 49H22Z" fill="#54371f" />
      <path d="M31 66 33 80" stroke="#e9dcb8" strokeWidth="2.2" />
    </>
  ),
  nun: (c = '#22252e') => (
    <>
      <path d={BODY} fill={c} />
      <path d="M17 53C20 65 40 65 43 53Z" fill="#fbf5e6" />
      <path d="M30 66V76M26.5 69.5H33.5" stroke="#d8a640" strokeWidth="2" />
    </>
  ),
  apron: (c = '#7c8ea0') => (
    <>
      <path d={BODY} fill={c} />
      <path d="M20 58H40L43 80H17Z" fill="#fbf5e6" />
      <path d="M20 58 24 51M40 58 36 51" stroke="#fbf5e6" strokeWidth="2.4" />
    </>
  ),
  suit: (c = '#e9e2d2') => (
    <>
      <path d={BODY} fill={c} />
      <path d="M22 51 30 74 38 51Z" fill={SKIN} />
      <path d="M22 50 30 74 24 77 14 56ZM38 50 30 74 36 77 46 56Z" fill="#fff" opacity="0.55" />
      <path d="M26 60Q30 65 34 60" stroke="#d8a640" strokeWidth="1.4" fill="none" />
    </>
  ),
  gilet: (c = '#2c3f63') => (
    <>
      <path d={BODY} fill="#cfe0ee" />
      <path d="M12 58 24 52 28 80H8ZM48 58 36 52 32 80H52Z" fill={c} />
      <path d="M10 66H27M9 73H27M50 66H33M51 73H33" stroke="#223250" strokeWidth="1.2" />
      <path d="M23 45 30 56 37 45 40 53 30 60 20 53Z" fill="#cfe0ee" />
    </>
  ),
  uniform: (c = '#32546e') => (
    <>
      <path d={BODY} fill={c} />
      <path d="M24 51 30 60 36 51Z" fill="#f4ecd8" />
      <path d="M30 60V80" stroke="#e4c06a" strokeWidth="1.2" />
      <path d="M8 62 17 56M52 62 43 56" stroke="#e4c06a" strokeWidth="2.6" />
      <circle cx="26" cy="68" r="1.3" fill="#e4c06a" />
      <circle cx="26" cy="75" r="1.3" fill="#e4c06a" />
    </>
  ),
  ermine: (c = '#2b4f9e') => (
    <>
      <path d={BODY} fill={c} />
      <path d="M11 60C18 50 42 50 49 60L44 68C36 62 24 62 16 68Z" fill="#fdf8ea" />
      <path d="M18 60V63M25 57V60M35 57V60M42 60V63" stroke="#22252e" strokeWidth="1.7" />
      <circle cx="30" cy="70" r="3" fill="#d8a640" />
    </>
  ),
  gown: (c = '#fdf8ea') => (
    <>
      <path d={BODY} fill={c} />
      <path d="M22 52 30 62 38 52" stroke="#d8a640" strokeWidth="2.2" fill="none" />
      <path d="M8 72C22 66 38 66 52 72" stroke="#d8a640" strokeWidth="1.6" fill="none" />
    </>
  ),
  wetsuit: (c = '#23303a') => (
    <>
      <path d={BODY} fill={c} />
      <path d="M12 62C20 58 40 58 48 62" stroke="#53b5b0" strokeWidth="3" fill="none" />
      <path d="M30 52V80" stroke="#4a5a66" strokeWidth="1.4" />
    </>
  ),
  coat: (c = '#38414f') => (
    <>
      <path d={BODY} fill={c} />
      <path d="M12 60C18 50 42 50 48 60L30 70Z" fill="#000" opacity="0.25" />
      <circle cx="30" cy="62" r="1.9" fill="#d8a640" />
    </>
  ),
  shirt: (c = '#c9563c') => (
    <>
      <path d={BODY} fill={c} />
      <path d="M14 56V80M22 52V80M38 52V80M46 56V80M5 68H55M6 76H54" stroke="#000" strokeWidth="1.6" opacity="0.2" />
      <path d="M24 51 30 58 36 51Z" fill={SKIN} />
    </>
  ),
} satisfies Record<string, Part>

// ---------- hair, hats, beards ----------
const hair = {
  short: (c = '#5b3a22') => <path d="M18.5 32C17 18 24 15 30 15S43 18 41.5 32C40 26 37 24 30 24S20 26 18.5 32Z" fill={c} />,
  long: (c = '#5b3a22') => <path d="M17 52C13 30 17 15 30 15S47 30 43 52L38 50C42 38 41 25 30 24 19 25 18 38 22 50Z" fill={c} />,
  braids: (c = '#d6a04a') => (
    <>
      <path d="M18.5 32C17 18 24 15 30 15S43 18 41.5 32C40 26 36 23 30 22 24 23 20 26 18.5 32Z" fill={c} />
      <path d="M18 33C12 42 15 50 13 60M42 33C48 42 45 50 47 60" stroke={c} strokeWidth="5" strokeLinecap="round" fill="none" />
      <path d="M11 57 16 58M44 58 49 57" stroke="#a13a3a" strokeWidth="2.4" />
    </>
  ),
  crown: (c = '#8a5a2c') => (
    <>
      <path d="M18.5 33C17 20 24 17 30 17S43 20 41.5 33C40 27 37 25 30 25S20 27 18.5 33Z" fill={c} />
      <path d="M17.5 24C19 13 41 13 42.5 24" stroke={c} strokeWidth="5.5" fill="none" strokeLinecap="round" />
      <path d="M20 19 23 16M27 15.5 30 13.8M34 15.5 37 17.5M40 20 42 23" stroke="#000" strokeWidth="1" opacity="0.3" />
    </>
  ),
  bun: (c = '#b9b2a4') => (
    <>
      <circle cx="30" cy="12.5" r="6" fill={c} />
      <path d="M18.5 32C17 18 24 16 30 16S43 18 41.5 32C40 26 37 24 30 24S20 26 18.5 32Z" fill={c} />
    </>
  ),
  curls: (c = '#e7c264') => (
    <g fill={c}>
      {[[19, 27], [20, 20], [26, 16], [33, 15.5], [39, 19], [41.5, 26], [17, 35], [43, 35], [16, 43], [44, 43]].map(([x, y]) => (
        <circle key={`${x}${y}`} cx={x} cy={y} r="5" />
      ))}
    </g>
  ),
  tonsure: (c = '#6b4a32') => (
    <path d="M18.5 35C16 27 19 23 21 22 21 27 23 25 30 25S39 27 39 22C41 23 44 27 41.5 35 41 30 39 28 38 27H22C21 28 19 30 18.5 35Z" fill={c} />
  ),
  tuft: (c = '#d9d3c4') => <path d="M18.5 36C14 28 17 24 20 24L21 30ZM41.5 36C46 28 43 24 40 24L39 30Z" fill={c} />,
  slick: (c = '#2b2320') => <path d="M18.5 31C16 16 25 13 33 13.5 41 14 44 20 41.5 31 41 25 38 22 33 21 27 25 21 24 18.5 31Z" fill={c} />,
} satisfies Record<string, Part>

const hat = {
  gamsbart: (c = '#3c6b46') => (
    <>
      <path d="M40 19C38 8 43 1 47 0 50 5 49 14 45 20Z" fill="#7c5a3a" />
      <path d="M41 14C42 8 45 3 47 0" stroke="#efe3c6" strokeWidth="1.3" fill="none" />
      <path d="M19 21C19 10 24 7 30 9 36 7 41 10 41 21Z" fill={c} />
      <path d="M19 18.5H41V21.5H19Z" fill="#d8a640" />
      <ellipse cx="30" cy="22" rx="17" ry="3.2" fill={c} />
      <ellipse cx="30" cy="21.5" rx="17" ry="2" fill="#000" opacity="0.18" />
    </>
  ),
  feather: (c = '#2f4d3a') => (
    <>
      <path d="M22 20C10 14 9 5 14 1 17 8 22 12 25 18Z" fill="#fdf8ea" />
      <path d="M20 21C21 10 26 9 30 9S39 10 40 21Z" fill={c} />
      <ellipse cx="30" cy="22" rx="16" ry="3.2" fill={c} />
      <path d="M20 19H40" stroke="#e4c06a" strokeWidth="2" />
    </>
  ),
  bucket: (c = '#d9c9a0') => (
    <>
      <path d="M20 21 23 9H37L40 21Z" fill={c} />
      <path d="M13 25C18 18 42 18 47 25L41 23H19Z" fill={c} />
      <path d="M21 18H39" stroke="#8c7a52" strokeWidth="2" />
    </>
  ),
  pilgrim: (c = '#5a4632') => (
    <>
      <path d="M21 21C21 10 25 8 30 8S39 10 39 21Z" fill={c} />
      <ellipse cx="30" cy="22" rx="20" ry="4" fill={c} />
      <path d="M30 10C25 12 26 18 30 19 34 18 35 12 30 10Z" fill="#fdf0dc" />
      <path d="M30 12V18M28 12.5 29 18M32 12.5 31 18" stroke="#c98d62" strokeWidth="0.7" />
    </>
  ),
  schaeffler: (c = '#2f6b45') => (
    <>
      <path d="M34 14C40 4 45 5 46 9 44 14 38 16 36 19Z" fill="#fdf8ea" />
      <path d="M18 23C18 12 24 10 31 11 38 11 42 15 42 23Z" fill={c} />
      <path d="M17.5 20H42.5V24H17.5Z" fill="#d8a640" />
    </>
  ),
  veil: (c = '#22252e') => (
    <>
      <path d="M14 56C11 26 17 12 30 12S49 26 46 56L40 52C43 40 41 25 30 24 19 25 17 40 20 52Z" fill={c} />
      <path d="M18.5 40C16 24 21 19 30 19S44 24 41.5 40C41 29 38 25 30 25S19 29 18.5 40Z" fill="#fbf5e6" />
    </>
  ),
  kerchief: (c = '#a13a3a') => (
    <>
      <path d="M18 27C17 15 24 12 30 12S43 15 42 27C37 21 23 21 18 27Z" fill={c} />
      <g fill="#fbf5e6">
        <circle cx="24" cy="18" r="1.2" />
        <circle cx="30" cy="16" r="1.2" />
        <circle cx="36" cy="18" r="1.2" />
      </g>
    </>
  ),
  king: (c = '#e4b84a') => (
    <>
      <path d="M19 21 17 7 24 13 30 4 36 13 43 7 41 21Z" fill={c} />
      <circle cx="30" cy="16" r="2" fill="#a13a3a" />
      <path d="M19 18.5H41V21.5H19Z" fill="#b98c2c" />
    </>
  ),
  kindl: (c = '#1f2126') => (
    <>
      <path d="M14 58C10 24 17 9 30 9S50 24 46 58L39 52C43 40 41 25 30 24 19 25 17 40 21 52Z" fill={c} />
      <path d="M21 50C17 38 19 24.5 30 23.5 41 24.5 43 38 39 50" stroke="#e4b84a" strokeWidth="2.2" fill="none" />
    </>
  ),
  fool: () => (
    <>
      <path d="M18 24C6 20 5 9 12 7 16 14 24 12 30 20Z" fill="#a13a3a" />
      <path d="M42 24C54 20 55 9 48 7 44 14 36 12 30 20Z" fill="#e4b84a" />
      <path d="M19 24C20 10 26 6 30 2 34 6 40 10 41 24Z" fill="#3f7a52" />
      <g fill="#fdf0c0">
        <circle cx="12" cy="7" r="2.4" />
        <circle cx="48" cy="7" r="2.4" />
        <circle cx="30" cy="3" r="2.4" />
      </g>
    </>
  ),
  slouch: (c = '#2a303b') => (
    <>
      <path d="M21 21C20 11 25 8 30 8S41 10 40 21Z" fill={c} />
      <path d="M9 24C16 15 44 15 51 24 40 21 20 21 9 24Z" fill={c} />
    </>
  ),
  cap: (c = '#32546e') => (
    <>
      <path d="M17 19C17 10 24 8 30 8S43 10 43 19L41 23H19Z" fill={c} />
      <path d="M19 21.5H41L44 26C36 23.5 24 23.5 16 26Z" fill="#1b2530" />
      <circle cx="30" cy="15.5" r="2.6" fill="#e4c06a" />
    </>
  ),
  star: () => (
    <>
      <path d="M18 22C22 14 38 14 42 22L41 25C36 19 24 19 19 25Z" fill="#e4b84a" />
      <path d="M30 0 32.5 7 40 7.2 34 11.5 36.2 18.5 30 14.3 23.8 18.5 26 11.5 20 7.2 27.5 7Z" fill="#ffe28a" />
    </>
  ),
  phones: () => (
    <>
      <path d="M18 32C15 12 45 12 42 32" stroke="#22252e" strokeWidth="3.6" fill="none" />
      <rect x="14" y="28" width="6.5" height="11" rx="3" fill="#a13a3a" />
      <rect x="39.5" y="28" width="6.5" height="11" rx="3" fill="#a13a3a" />
    </>
  ),
  cook: () => (
    <>
      <path d="M19 22V14C12 13 14 4 22 6 25 0 35 0 38 6 46 4 48 13 41 14V22Z" fill="#fdf8ea" />
      <path d="M19 19H41V23H19Z" fill="#e6dcc4" />
    </>
  ),
  shades: () => <path d="M20 29H29.5V32C29 36 21 36 20 32ZM30.5 29H40V32C39 36 31 36 30.5 32ZM18 29H42" fill="#1b1d22" stroke="#1b1d22" strokeWidth="1" />,
} satisfies Record<string, Part>

const beard = {
  tash: (c = '#5b3a22') => <path d="M30 37C26 35 22 37 20 41 25 41.5 28 41 30 39.5 32 41 35 41.5 40 41 38 37 34 35 30 37Z" fill={c} />,
  full: (c = '#5b3a22') => <path d="M19 33C19 48 24 53 30 53S41 48 41 33C39 38 35 37 30 37S21 38 19 33ZM26.5 41.5H33.5C32 44 28 44 26.5 41.5Z" fill={c} fillRule="evenodd" />,
  long: (c = '#d9d3c4') => <path d="M19 33C17 52 23 65 30 68 37 65 43 52 41 33 39 38 35 37 30 37S21 38 19 33ZM26.5 41.5H33.5C32 44 28 44 26.5 41.5Z" fill={c} fillRule="evenodd" />,
  goatee: (c = '#5b3a22') => <path d="M25 42C25 49 28 50 30 50S35 49 35 42C33 45.5 27 45.5 25 42ZM25 39.5C28 37.5 32 37.5 35 39.5L30 40Z" fill={c} />,
} satisfies Record<string, Part>

// ---------- what they carry ----------
const holds = {
  mug: () => <Mug x={41} y={54} />,
  mugs: () => (
    <>
      <Mug x={2} y={56} s={0.9} />
      <Mug x={9} y={60} s={0.9} />
      <Mug x={36} y={60} s={0.9} />
      <Mug x={44} y={56} s={0.9} />
    </>
  ),
  tuba: () => (
    <>
      <path d="M46 22C48 40 50 46 48 60 46 76 24 76 22 64" stroke="#d8a640" strokeWidth="7" fill="none" />
      <path d="M46 22C48 40 50 46 48 60" stroke="#f3cd74" strokeWidth="2" fill="none" />
      <ellipse cx="46" cy="16" rx="13" ry="9" fill="#e4b84a" />
      <ellipse cx="46" cy="15" rx="10" ry="6" fill="#7a5418" />
      <path d="M32 58V68M37 58V68" stroke="#f3cd74" strokeWidth="3" />
    </>
  ),
  alphorn: () => <path d="M31 41 9 66C4 72 6 78 14 78H22C16 74 16 70 20 66L33 43Z" fill="#b98146" stroke="#7a4f26" strokeWidth="1.2" />,
  flag: () => (
    <>
      <path d="M50 4V80" stroke="#7a4f26" strokeWidth="2.4" />
      <path d="M49 6C40 3 38 11 30 7V22C38 26 40 18 49 21Z" fill="#dfeaf2" transform="translate(9 0) scale(0.82 1)" />
      <path d="M38 8 42 13 38 18 34.5 13ZM45 6.5 49 11 46 17 42 13Z" fill="#3f79b5" />
    </>
  ),
  axe: () => (
    <>
      <path d="M50 28 42 80" stroke="#8a5a2c" strokeWidth="3.4" />
      <path d="M44 24C50 20 58 22 59 28 56 32 58 38 54 42 50 38 46 38 44 36Z" fill="#b9c4c9" />
    </>
  ),
  rope: () => (
    <>
      <path d="M8 62C18 60 42 74 52 80" stroke="#c94f3d" strokeWidth="4" fill="none" />
      <path d="M44 52 53 80" stroke="#8a5a2c" strokeWidth="2.6" />
      <path d="M36 54C42 50 50 49 55 52" stroke="#b9c4c9" strokeWidth="3" fill="none" />
    </>
  ),
  flask: () => (
    <>
      <path d="M44 54H50V59C55 62 55 78 47 78S39 62 44 59Z" fill="#5f8f4e" />
      <path d="M43 67H51V74H43Z" fill="#fdf0dc" />
      <path d="M44 51H50V55H44Z" fill="#8a5a2c" />
    </>
  ),
  herbs: () => (
    <>
      <path d="M46 78C44 66 42 60 38 54M46 78C47 66 48 60 47 50M46 78C49 68 53 62 56 57" stroke="#4d8a4e" strokeWidth="2" fill="none" />
      <g fill="#6fae5c">
        <ellipse cx="38" cy="55" rx="3" ry="4.5" />
        <ellipse cx="47" cy="51" rx="3" ry="4.5" />
        <ellipse cx="56" cy="58" rx="3" ry="4.5" />
      </g>
      <circle cx="42" cy="62" r="2.4" fill="#c99ad0" />
      <circle cx="51" cy="63" r="2.4" fill="#f3d36a" />
      <path d="M42 72H50" stroke="#fdf0dc" strokeWidth="2.6" />
    </>
  ),
  spoon: () => (
    <>
      <path d="M50 80 45 52" stroke="#c7ced1" strokeWidth="3" />
      <ellipse cx="44" cy="47" rx="6" ry="7.5" fill="#dfe5e7" />
      <ellipse cx="44" cy="47" rx="4" ry="5" fill="#7a3f5f" />
    </>
  ),
  ladle: () => (
    <>
      <path d="M12 80 9 44" stroke="#c7ced1" strokeWidth="3.2" />
      <path d="M1 34H17C17 44 13 47 9 47S1 44 1 34Z" fill="#dfe5e7" />
      <ellipse cx="9" cy="34" rx="8" ry="2.6" fill="#c47a35" />
    </>
  ),
  note: () => (
    <>
      <path d="M41 60 50 56 53 72 44 76Z" fill="#fdf8ea" />
      <path d="M44 62 50 60M45 66 51 64M46 70 52 68" stroke="#38414f" strokeWidth="1.2" />
      <path d="M48 24V38M48 24 56 21V35" stroke="#22252e" strokeWidth="2" fill="none" />
      <ellipse cx="46" cy="38" rx="3" ry="2.2" fill="#22252e" />
      <ellipse cx="54" cy="35" rx="3" ry="2.2" fill="#22252e" />
    </>
  ),
  bell: () => (
    <>
      <path d="M46 0V20" stroke="#c9b27a" strokeWidth="2.2" />
      <path d="M46 18C38 20 40 34 34 40H58C52 34 54 20 46 18Z" fill="#c99334" />
      <path d="M34 40H58" stroke="#8c621a" strokeWidth="2.6" />
      <circle cx="46" cy="43" r="3" fill="#8c621a" />
    </>
  ),
  pipes: () => (
    <g>
      {[[2, 22], [9, 12], [46, 12], [53, 22]].map(([x, y]) => (
        <g key={x}>
          <rect x={x} y={y} width="6" height={80 - y} fill="#c7ced1" />
          <path d={`M${x + 1} 58H${x + 5}V63H${x + 1}Z`} fill="#38414f" />
          <rect x={x} y={y} width="1.6" height={80 - y} fill="#fff" opacity="0.6" />
        </g>
      ))}
    </g>
  ),
  candle: () => (
    <>
      <rect x="45" y="50" width="7" height="30" fill="#fdf8ea" />
      <path d="M48.5 36C53 43 52 49 48.5 49S44 43 48.5 36Z" fill="#f3b53c" />
      <path d="M48.5 42C50.5 45 50 48 48.5 48S46.5 45 48.5 42Z" fill="#fdf0c0" />
    </>
  ),
  staff: () => (
    <>
      <path d="M50 24V80" stroke="#8a5a2c" strokeWidth="3.2" />
      <path d="M47 38C41 38 40 48 46 50S54 40 47 38Z" fill="#c98a3c" />
    </>
  ),
  camera: () => (
    <>
      <path d="M20 54 26 66M40 54 34 66" stroke="#22252e" strokeWidth="1.6" />
      <rect x="20" y="64" width="20" height="13" rx="2" fill="#22252e" />
      <circle cx="30" cy="70.5" r="4.6" fill="#7fa9c9" />
      <circle cx="30" cy="70.5" r="2" fill="#22252e" />
    </>
  ),
  phone: () => (
    <>
      <path d="M41 52 55 48 58 70 44 74Z" fill="#1b1d22" />
      <path d="M43 54 54 51 56 68 45 71Z" fill="#f2a7b8" />
      <path d="M50 57C48 54 44.5 57 50 63 55 56 51 54 50 57Z" fill="#fff" />
    </>
  ),
  card: () => (
    <>
      <path d="M40 58 58 54 60 65 43 69Z" fill="#e4b84a" />
      <path d="M41 61 58.5 57.2" stroke="#22252e" strokeWidth="2.2" />
    </>
  ),
  board: () => (
    <>
      <path d="M50 2C58 14 59 60 52 80H44C40 58 42 14 50 2Z" fill="#f3d36a" />
      <path d="M50 2C52 20 52 60 48 80" stroke="#3f79b5" strokeWidth="2.6" fill="none" />
    </>
  ),
  basket: () => (
    <>
      <circle cx="12" cy="64" r="5.5" fill="#d8432f" />
      <circle cx="21" cy="62" r="5.5" fill="#d8432f" />
      <path d="M26 66 32 50 36 66Z" fill="#6fae5c" />
      <circle cx="40" cy="63" r="5.5" fill="#e8a92e" />
      <circle cx="49" cy="64" r="5" fill="#d8432f" />
      <path d="M4 66H56L52 80H8Z" fill="#a9793f" />
      <path d="M6 71H54" stroke="#7a4f26" strokeWidth="1.4" />
    </>
  ),
  ticket: () => (
    <>
      <path d="M40 58 56 53 59 63 43 68Z" fill="#f4b9a8" />
      <path d="M44 60 54 57M45 64 55 61" stroke="#a13a3a" strokeWidth="1.3" />
    </>
  ),
  pad: () => (
    <>
      <path d="M38 58H54V78H38Z" fill="#fdf8ea" />
      <path d="M41 63H51M41 67H49M41 71H51" stroke="#8c8472" strokeWidth="1.2" />
      <path d="M57 52 49 68" stroke="#e8a92e" strokeWidth="2.6" />
    </>
  ),
  hoop: () => (
    <>
      <path d="M5 80C5 22 14 5 30 5S55 22 55 80" stroke="#4d8a4e" strokeWidth="6" fill="none" />
      <g fill="#fdf0dc">
        {[[6, 52], [9, 32], [17, 13], [30, 5], [43, 13], [51, 32], [54, 52]].map(([x, y]) => (
          <circle key={x} cx={x} cy={y} r="2.2" />
        ))}
      </g>
    </>
  ),
  bocksbeutel: () => (
    <>
      <path d="M45 42H50V54C60 57 60 76 47.5 76S35 57 45 54Z" fill="#3f6b3f" />
      <ellipse cx="47.5" cy="66" rx="6" ry="5" fill="#f3e6bf" />
      <path d="M44.5 40H50.5V45H44.5Z" fill="#a13a3a" />
    </>
  ),
  tree: () => (
    <>
      <path d="M51 14V80" stroke="#dfeaf2" strokeWidth="4" />
      <path d="M51 20V80" stroke="#a13a3a" strokeWidth="4" strokeDasharray="5 6" />
      <path d="M51 0 60 16H42Z" fill="#3f7a52" />
      <path d="M42 24C46 29 56 29 60 24" stroke="#4d8a4e" strokeWidth="3.6" fill="none" />
    </>
  ),
  heart: () => (
    <>
      <path d="M48 62C44 54 34 58 38 66 40 71 45 74 48 78 51 74 57 71 58 66 61 58 52 54 48 62Z" fill="#8a4f22" stroke="#fdf8ea" strokeWidth="1.8" />
      <circle cx="48" cy="67" r="2" fill="#d8432f" />
    </>
  ),
  ham: () => (
    <>
      <path d="M41 60H54L53 78H42Z" fill="#5a2f18" />
      <path d="M40 61C39 57 43 55 45 57 47 54 52 55 55 61Z" fill="#e8cfa6" />
      <path d="M46 50C42 45 50 43 46 37M52 50C48 45 56 43 52 37" stroke="#cfc8ba" strokeWidth="2.2" fill="none" opacity="0.8" />
    </>
  ),
  lantern: () => (
    <>
      <path d="M47 40V80" stroke="#5a4632" strokeWidth="2.6" />
      <path d="M41 30H53L51 46H43Z" fill="#f3b53c" />
      <path d="M40 30 47 22 54 30ZM42 46H52V49H42Z" fill="#22252e" />
      <circle cx="47" cy="38" r="3" fill="#fff3c0" />
    </>
  ),
  hare: () => (
    <>
      <path d="M41 58C36 46 39 40 41 40S45 48 45 57M48 57C49 45 53 41 55 42S55 52 50 59" fill="#9a6b3f" />
      <path d="M36 80C34 64 40 56 46 56S58 64 57 80Z" fill="#a9793f" />
      <circle cx="42.5" cy="64" r="1.5" fill="#22252e" />
      <circle cx="50" cy="64" r="1.5" fill="#22252e" />
      <path d="M44.5 68H48L46.2 70Z" fill="#e58f73" />
    </>
  ),
  wings: () => (
    <>
      <path d="M18 62C2 58-2 38 4 26 10 34 20 40 24 52Z" fill="#fdf8ea" />
      <path d="M42 62C58 58 62 38 56 26 50 34 40 40 36 52Z" fill="#fdf8ea" />
      <path d="M8 38C12 46 18 50 22 54M52 38C48 46 42 50 38 54" stroke="#cfc8ba" strokeWidth="1.4" fill="none" />
    </>
  ),
  scissors: () => (
    <>
      <path d="M13 62C14 54 20 54 22 58M47 62C46 54 40 54 38 58" stroke="#f3d36a" strokeWidth="2.4" fill="none" />
      <path d="M49 52 41 70M43 52 51 70" stroke="#c7ced1" strokeWidth="2.6" />
      <circle cx="40" cy="73" r="3.4" stroke="#a13a3a" strokeWidth="2.2" fill="none" />
      <circle cx="52" cy="73" r="3.4" stroke="#a13a3a" strokeWidth="2.2" fill="none" />
    </>
  ),
  belly: () => (
    <>
      <path d="M14 58C22 70 38 70 46 58" stroke="#d8a640" strokeWidth="2" fill="none" />
      {[18, 24, 30, 36, 42].map((x, i) => (
        <circle key={x} cx={x} cy={[63, 66.5, 68, 66.5, 63][i]} r="2.4" fill="#e6e9ea" stroke="#8c8472" strokeWidth="0.6" />
      ))}
    </>
  ),
  sceptre: () => (
    <>
      <path d="M50 36 46 80" stroke="#e4b84a" strokeWidth="2.8" />
      <circle cx="50.5" cy="31" r="5" fill="#e4b84a" />
      <circle cx="50.5" cy="31" r="2" fill="#a13a3a" />
    </>
  ),
  radish: () => (
    <>
      <path d="M46 56C40 58 41 70 47 79 53 70 54 58 48 56Z" fill="#fdf8ea" />
      <path d="M46 57C42 50 40 48 38 46M47 56C47 49 47 46 48 42M48 57C51 51 54 49 56 48" stroke="#4d8a4e" strokeWidth="2.6" fill="none" />
    </>
  ),
  swan: () => (
    <>
      <path d="M36 74C36 62 50 60 56 66 58 74 50 79 44 79S36 78 36 74Z" fill="#fdf8ea" />
      <path d="M40 70C34 60 46 56 42 48 40 44 35 46 34 49" stroke="#fdf8ea" strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M34 48 29 51 34 52Z" fill="#e58f33" />
    </>
  ),
} satisfies Record<string, Part>
/** Drawn behind the head instead of in front of the body. */
const BEHIND = new Set<keyof typeof holds>(['pipes', 'hoop', 'wings', 'flag', 'board', 'tree', 'bell'])

const mood = {
  smile: 'M26.5 38.5Q30 42 33.5 38.5',
  grin: 'M25 37.5Q30 45 35 37.5Z',
  flat: 'M27 40H33',
  sour: 'M26.5 41Q30 37.5 33.5 41',
  shout: 'M27 38.5Q30 36 33 38.5 34 45 30 45.5 26 45 27 38.5Z',
}

interface Who {
  skin?: string
  wear: [keyof typeof wear, string?]
  hair?: [keyof typeof hair, string?]
  hat?: [keyof typeof hat, string?]
  beard?: [keyof typeof beard, string?]
  holds?: (keyof typeof holds)[]
  mood?: keyof typeof mood
  /** Eyes closed, brows down, glasses. */
  face?: 'shut' | 'brows' | 'glasses' | 'lashes'
}

const WHO: Record<string, Who> = {
  kini: { wear: ['ermine'], hair: ['slick', '#2b2320'], beard: ['goatee', '#2b2320'], hat: ['king'], holds: ['swan'], mood: 'flat', face: 'shut' },
  aloisius: { wear: ['gown'], hair: ['tuft'], beard: ['full', '#b9b2a4'], holds: ['wings', 'mug'], mood: 'sour', face: 'brows', skin: RED },
  zenzi: { wear: ['apron', '#a13a3a'], hair: ['bun', '#8c8472'], hat: ['cook'], holds: ['ladle'], mood: 'grin', face: 'brows' },

  plattler: { wear: ['lederhosen'], hair: ['short'], hat: ['gamsbart'], mood: 'grin', beard: ['tash', '#8a5a2c'], holds: [] },
  schuetz: { wear: ['uniform', '#4a5b6a'], hair: ['short', '#3a2a1c'], hat: ['feather', '#38414f'], beard: ['full', '#3a2a1c'], holds: ['flag'] },
  tuba: { wear: ['janker', '#a13a3a'], hair: ['short', '#b0602c'], mood: 'shout', holds: ['tuba'], skin: RED },
  sennerin: { wear: ['dirndl', '#3f6b8a'], hair: ['braids'], holds: ['flask'], mood: 'smile', face: 'lashes' },
  holzknecht: { wear: ['shirt'], hair: ['short', '#3a2a1c'], beard: ['full', '#3a2a1c'], holds: ['axe'], face: 'brows', skin: TAN },
  bergfuehrer: { wear: ['shirt', '#4f86a8'], hair: ['short', '#8c8472'], hat: ['feather', '#6d4426'], holds: ['rope'], skin: TAN, mood: 'grin' },
  schneiderin: { wear: ['dirndl', '#6a4a86'], hair: ['crown', '#5b3a22'], holds: ['scissors'], face: 'glasses', mood: 'smile' },
  alphorn: { wear: ['lederhosen', '#38414f'], hair: ['tuft'], hat: ['gamsbart', '#6d4426'], holds: ['alphorn'], face: 'shut', mood: 'shout', skin: RED },
  preiss: { wear: ['shirt', '#e8a92e'], hair: ['short', '#d6a04a'], hat: ['bucket'], holds: ['camera'], mood: 'smile', skin: RED },
  huberbauer: { wear: ['janker'], hair: ['tuft', '#8c8472'], hat: ['gamsbart', '#2f4d3a'], beard: ['tash', '#8c8472'], holds: ['belly'], face: 'brows', mood: 'sour', skin: RED },

  novize: { wear: ['habit', '#8a6a48'], hair: ['tonsure', '#d6a04a'], holds: ['candle'], face: 'shut', mood: 'smile' },
  braubruder: { wear: ['habit'], hair: ['tonsure'], beard: ['full', '#6b4a32'], holds: ['mug'], mood: 'grin', skin: RED },
  kraeuter: { wear: ['nun', '#4b5a48'], hat: ['veil', '#4b5a48'], holds: ['herbs'], mood: 'smile' },
  apotheker: { wear: ['habit', '#54483e'], hair: ['tonsure', '#b9b2a4'], holds: ['spoon'], face: 'glasses', mood: 'smile' },
  chor: { wear: ['gown', '#fdf8ea'], hair: ['curls'], holds: ['note'], mood: 'shout' },
  gloeckner: { wear: ['coat', '#5a4a3a'], hair: ['short', '#8a3f1f'], holds: ['bell'], mood: 'shout', face: 'shut', skin: TAN },
  organist: { wear: ['coat', '#22252e'], hair: ['curls', '#d9d3c4'], holds: ['pipes'], mood: 'grin', face: 'glasses' },
  mesner: { wear: ['gown', '#a13a3a'], hair: ['tuft', '#5b3a22'], beard: ['tash'], holds: ['flask'], mood: 'smile', skin: RED },
  oberin: { wear: ['nun'], hat: ['veil'], mood: 'flat', face: 'brows' },
  pilger: { wear: ['coat', '#7c6a4a'], hair: ['long', '#6b4a32'], hat: ['pilgrim'], beard: ['full', '#6b4a32'], holds: ['staff'], face: 'shut', mood: 'smile', skin: TAN },
  barnabas: { wear: ['habit', '#4a3222'], hair: ['tonsure', '#2b2320'], beard: ['long', '#2b2320'], holds: ['mug'], face: 'brows', mood: 'shout' },

  bedienung: { wear: ['dirndl', '#3f7a52'], hair: ['crown', '#d6a04a'], holds: ['mugs'], mood: 'grin', face: 'lashes' },
  schaeffler: { wear: ['uniform', '#b5342c'], hair: ['short'], hat: ['schaeffler'], holds: ['hoop'], mood: 'grin' },
  influencer: { wear: ['dirndl', '#d8668a'], hair: ['long', '#e7c264'], holds: ['phone'], mood: 'smile', face: 'lashes' },
  justus: { wear: ['gilet'], hair: ['slick', '#a9793f'], hat: ['shades'], holds: ['card'], mood: 'grin' },
  surferin: { wear: ['wetsuit'], hair: ['long', '#c98a3c'], holds: ['board'], mood: 'grin', skin: TAN },
  marktfrau: { wear: ['apron', '#6a4a86'], hat: ['kerchief', '#3f79b5'], hair: ['short', '#8c8472'], holds: ['basket'], mood: 'shout', face: 'brows' },
  grantler: { wear: ['shirt', '#7d8a6a'], hair: ['tuft', '#b9b2a4'], hat: ['feather', '#5d6660'], beard: ['tash', '#b9b2a4'], mood: 'sour', face: 'brows', skin: RED, holds: ['radish'] },
  kontrolleur: { wear: ['uniform'], hair: ['short', '#2b2320'], hat: ['cap'], holds: ['ticket'], mood: 'flat', face: 'brows', skin: DARK },
  reporter: { wear: ['suit', '#b8a07a'], hair: ['slick', '#8c8472'], holds: ['pad'], face: 'glasses', mood: 'grin' },
  dj: { wear: ['shirt', '#53b5b0'], hair: ['short', '#22252e'], hat: ['phones'], beard: ['goatee', '#22252e'], holds: ['mug'], mood: 'grin', skin: TAN },
  kindl: { wear: ['habit', '#1f2126'], hat: ['kindl'], holds: ['mug'], mood: 'smile', face: 'lashes' },
  stenz: { wear: ['suit'], hair: ['slick'], beard: ['tash', '#2b2320'], mood: 'smile', holds: [], skin: TAN, face: 'lashes' },

  winzer: { wear: ['apron', '#6d7a3a'], hair: ['short', '#8c8472'], beard: ['tash', '#8c8472'], holds: ['bocksbeutel'], mood: 'grin', skin: RED },
  kerwabursch: { wear: ['shirt', '#b5342c'], hair: ['short', '#d6a04a'], hat: ['schaeffler', '#22252e'], holds: ['tree'], mood: 'shout' },
  lebkuchen: { wear: ['apron', '#8a4f22'], hat: ['kerchief'], hair: ['braids', '#5b3a22'], holds: ['heart'], mood: 'smile', face: 'lashes', skin: DARK },
  rauchbier: { wear: ['apron', '#4a3222'], hair: ['tuft', '#8a3f1f'], beard: ['full', '#8a3f1f'], holds: ['ham'], mood: 'grin', skin: RED },
  nachtwaechter: { wear: ['coat', '#2a303b'], hair: ['short', '#8c8472'], hat: ['slouch'], beard: ['full', '#8c8472'], holds: ['lantern'], mood: 'shout' },
  prinz: { wear: ['ermine', '#a13a3a'], hair: ['short', '#d6a04a'], hat: ['fool'], holds: ['sceptre'], mood: 'grin' },
  oberbayer: { wear: ['lederhosen'], hair: ['short', '#8a5a2c'], hat: ['gamsbart', '#5d6660'], beard: ['tash', '#8a5a2c'], holds: ['mug'], mood: 'flat', skin: RED },
  duerer: { wear: ['coat', '#5a3a22'], hair: ['long', '#a9713a'], beard: ['goatee', '#a9713a'], holds: ['hare'], mood: 'flat' },
  christkind: { wear: ['gown'], hair: ['curls'], hat: ['star'], holds: ['wings'], mood: 'smile', face: 'lashes' },
}

function Person({ w }: { w: Who }) {
  const skin = w.skin ?? SKIN
  const part = (set: Record<string, Part>, p?: [string, string?]) => p && set[p[0]](p[1])
  const props = (behind: boolean) => w.holds?.filter((h) => BEHIND.has(h) === behind).map((h) => <g key={h}>{holds[h]()}</g>)
  const lids = w.face === 'shut'
  return (
    <>
      {props(true)}
      {w.hair?.[0] === 'long' && part(hair, w.hair)}
      <path d="M25 40H35V54Q30 58 25 54Z" fill={skin} />
      <path d="M25 46Q30 51 35 46V49Q30 54 25 49Z" fill="#000" opacity="0.16" />
      {part(wear, w.wear)}
      <ellipse cx="19" cy="33" rx="2.2" ry="3.2" fill={skin} />
      <ellipse cx="41" cy="33" rx="2.2" ry="3.2" fill={skin} />
      <ellipse cx="30" cy="32" rx="11.3" ry="13" fill={skin} />
      <g fill="#d2533a" opacity="0.35">
        <circle cx="23" cy="37" r="2.8" />
        <circle cx="37" cy="37" r="2.8" />
      </g>
      {lids ? (
        <path d="M23 32Q25.5 34 28 32M32 32Q34.5 34 37 32" stroke="#2b2320" strokeWidth="1.3" fill="none" strokeLinecap="round" />
      ) : (
        <g fill="#2b2320">
          <circle cx="25.7" cy="32" r="1.6" />
          <circle cx="34.3" cy="32" r="1.6" />
        </g>
      )}
      {w.face === 'brows' && <path d="M22.5 27.5 28 29.5M37.5 27.5 32 29.5" stroke="#2b2320" strokeWidth="1.9" strokeLinecap="round" />}
      {w.face === 'lashes' && <path d="M23.5 30.5 22.3 29.2M36.5 30.5 37.7 29.2" stroke="#2b2320" strokeWidth="1.2" strokeLinecap="round" />}
      {w.face === 'glasses' && (
        <g stroke="#2b2320" strokeWidth="1.3" fill="#fff" fillOpacity="0.25">
          <circle cx="25.5" cy="32" r="3.9" />
          <circle cx="34.5" cy="32" r="3.9" />
        </g>
      )}
      <path d="M30 32.5Q32.3 36.5 29.5 36.5" stroke="#000" strokeWidth="1.3" fill="none" opacity="0.3" />
      <path
        d={mood[w.mood ?? 'smile']}
        fill={w.mood === 'grin' ? '#fff8ec' : w.mood === 'shout' ? '#5a1f1a' : 'none'}
        stroke="#7a2f25" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"
      />
      {part(beard, w.beard)}
      {w.hair && w.hair[0] !== 'long' && part(hair, w.hair)}
      {w.hair?.[0] === 'long' && hair.short(w.hair[1])}
      {part(hat, w.hat)}
      {props(false)}
    </>
  )
}

// ---------- those who are not people ----------
const diamond = (x: number, y: number) => <path key={`${x}${y}`} d={`M${x} ${y}l7.5 10-7.5 10-7.5-10Z`} fill="#4f8fc9" />

const THINGS: Record<string, ReactNode> = {
  wolpertinger: (
    <>
      <path d="M6 58C-2 44 2 34 8 30 12 40 20 44 24 54ZM54 58C62 44 58 34 52 30 48 40 40 44 36 54Z" fill="#6b4a32" />
      <path d="M22 26C16 20 18 10 12 6M20 17 13 17M38 26C44 20 42 10 48 6M40 17 47 17" stroke="#e9dcb8" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M22 28C16 16 20 4 24 4S29 16 28 26ZM38 28C44 16 40 4 36 4S31 16 32 26Z" fill="#a9793f" />
      <path d="M24 9C22 15 24 20 26 24M36 9C38 15 36 20 34 24" stroke="#e8b08c" strokeWidth="2.4" fill="none" />
      <path d="M10 80C10 60 18 50 30 50S50 60 50 80Z" fill="#8a5a2c" />
      <path d="M20 80C20 66 24 60 30 60S40 66 40 80Z" fill="#d9b98a" />
      <ellipse cx="30" cy="38" rx="15" ry="14" fill="#a9793f" />
      <ellipse cx="30" cy="44" rx="8" ry="6.5" fill="#e2c69c" />
      <circle cx="23.5" cy="35" r="3.2" fill="#f3d36a" />
      <circle cx="36.5" cy="35" r="3.2" fill="#f3d36a" />
      <circle cx="24" cy="35" r="1.5" fill="#1b1d22" />
      <circle cx="36" cy="35" r="1.5" fill="#1b1d22" />
      <path d="M27.5 41H32.5L30 43.5Z" fill="#5a2f18" />
      <path d="M28 46V51.5H30V46M30 46V51.5H32V46" fill="#fff8ec" stroke="#8c8472" strokeWidth="0.6" />
    </>
  ),
  bratwurst: (
    <>
      <path d="M6 46C4 30 18 24 32 26 48 26 58 34 55 46Z" fill="#e0ad62" />
      <path d="M14 35C22 30 38 30 47 35" stroke="#f3d09a" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      <g>
        {[0, 1, 2].map((i) => (
          <g key={i} transform={`translate(${i * 2 - 2} ${i * 7})`}>
            <path d="M5 43C16 50 44 50 55 43 60 47 56 53 50 54 38 57 22 57 10 54 4 53 1 47 5 43Z" fill={['#8a4a24', '#9a5528', '#a9602e'][i]} />
            <path d="M18 50 22 53M28 51 32 54M39 50 43 53" stroke="#5a2f18" strokeWidth="1.5" />
          </g>
        ))}
      </g>
      <path d="M8 63C20 70 40 70 52 63 54 72 46 77 30 77S6 72 8 63Z" fill="#d19a4e" />
      <path d="M10 45C14 42 18 47 22 44S30 47 34 44 44 46 50 43" stroke="#f0c02e" strokeWidth="2.8" fill="none" strokeLinecap="round" />
      <g fill="#2b2320">
        <circle cx="25" cy="37" r="1.6" />
        <circle cx="35" cy="37" r="1.6" />
      </g>
      <path d="M27 40Q30 42.5 33 40" stroke="#2b2320" strokeWidth="1.3" fill="none" />
    </>
  ),
  karpfen: (
    <>
      <path d="M0 62Q8 56 15 62T30 62 45 62 60 62V80H0Z" fill="#4f86a8" />
      <path d="M12 66C10 40 16 16 30 14S50 40 48 66Z" fill="#7d8a4a" />
      <path d="M20 66C18 46 22 34 30 32S42 46 40 66Z" fill="#d9c98a" />
      <path d="M12 46 2 38 6 56ZM48 46 58 38 54 56Z" fill="#a9602e" />
      <ellipse cx="30" cy="40" rx="8.5" ry="9.5" fill="#a9602e" />
      <ellipse cx="30" cy="41" rx="5.5" ry="6.8" fill="#3a1712" />
      <circle cx="20.5" cy="26" r="4.6" fill="#fff8ec" />
      <circle cx="39.5" cy="26" r="4.6" fill="#fff8ec" />
      <circle cx="21" cy="26" r="2" fill="#1b1d22" />
      <circle cx="39" cy="26" r="2" fill="#1b1d22" />
      <path d="M22 47C18 50 18 54 15 55M38 47C42 50 42 54 45 55" stroke="#a9602e" strokeWidth="1.8" fill="none" />
      <path d="M0 68Q8 62 15 68T30 68 45 68 60 68V80H0Z" fill="#3f6f8f" />
      <path d="M50 8V20M50 8 56 6V17" stroke="#22252e" strokeWidth="1.8" fill="none" />
      <ellipse cx="48.5" cy="20" rx="2.6" ry="2" fill="#22252e" />
      <ellipse cx="54.5" cy="17" rx="2.6" ry="2" fill="#22252e" />
    </>
  ),
  zwetschgen: (
    <>
      <g fill="#4a2a4a">
        <ellipse cx="30" cy="52" rx="9" ry="8" />
        <ellipse cx="30" cy="66" rx="10" ry="8" />
        <ellipse cx="16" cy="50" rx="6.5" ry="5" transform="rotate(-30 16 50)" />
        <ellipse cx="8" cy="42" rx="5.5" ry="4.5" transform="rotate(-50 8 42)" />
        <ellipse cx="44" cy="50" rx="6.5" ry="5" transform="rotate(30 44 50)" />
        <ellipse cx="52" cy="58" rx="5.5" ry="4.5" transform="rotate(60 52 58)" />
        <ellipse cx="23" cy="77" rx="5" ry="6" />
        <ellipse cx="37" cy="77" rx="5" ry="6" />
      </g>
      <path d="M25 48Q30 45 35 49M24 63Q30 59 37 64" stroke="#8a5f8a" strokeWidth="1.6" fill="none" />
      <circle cx="30" cy="32" r="11.5" fill="#c98a4a" />
      <path d="M22 26Q30 21 38 26M20 32Q21 38 25 41" stroke="#a9713a" strokeWidth="1.4" fill="none" />
      <circle cx="26" cy="31" r="1.7" fill="#2b2320" />
      <circle cx="34" cy="31" r="1.7" fill="#2b2320" />
      <path d="M25.5 36Q30 40.5 34.5 36" stroke="#5a1f1a" strokeWidth="1.5" fill="none" strokeLinecap="round" />
      <path d="M21 23C21 8 26 6 30 6S39 8 39 23Z" fill="#a13a3a" />
      <ellipse cx="30" cy="23" rx="15" ry="3" fill="#8a2f2f" />
      <path d="M23 45 30 48 37 45 36 51 30 49 24 51Z" fill="#e4b84a" />
    </>
  ),
  schnee: (
    <>
      <path d="M0 0H60V80H0Z" fill="#6f8ba6" />
      <path d="M10 80V56H50V80" stroke="#5a3a22" strokeWidth="4" fill="none" />
      <path d="M4 50H56V57H4Z" fill="#8a5a2c" />
      <path d="M3 51C4 44 12 47 15 43 20 38 28 42 32 42 38 38 44 44 48 43 54 43 58 47 57 51Z" fill="#fdfdf8" />
      <Mug x={23} y={26} s={1.05} />
      <path d="M21 26C22 19 27 22 30 18 35 19 39 22 38 27Z" fill="#fdfdf8" />
      <g stroke="#fdfdf8" strokeWidth="1.7" strokeLinecap="round">
        {[[10, 14], [46, 10], [52, 30], [8, 34], [28, 8]].map(([x, y]) => (
          <path key={x} d={`M${x - 4} ${y}h8M${x - 2} ${y - 3.5}l4 7M${x + 2} ${y - 3.5}l-4 7`} />
        ))}
      </g>
      <path d="M0 72Q14 66 30 71T60 69V80H0Z" fill="#fdfdf8" />
    </>
  ),
  regen: (
    <>
      <path d="M0 0H60V80H0Z" fill="#51677a" />
      <path d="M8 22C2 22 2 12 10 12 12 4 24 2 28 8 34 2 46 4 46 12 56 10 58 22 50 22Z" fill="#c9d3da" />
      <path d="M10 28 7 38M20 27 16 40M31 28 28 38M42 27 38 40M52 28 49 38M14 46 12 52M52 45 50 52" stroke="#a8d0e8" strokeWidth="2.2" strokeLinecap="round" />
      <ellipse cx="30" cy="70" rx="27" ry="8" fill="#7fb4d4" />
      <ellipse cx="30" cy="70" rx="18" ry="4.5" stroke="#dff0f8" strokeWidth="1.4" fill="none" />
      <path d="M22 66C20 58 23 48 27 46L33 48C32 54 32 58 36 61 42 62 44 66 42 68H24Z" fill="#6d4426" />
      <path d="M27 46 33 48" stroke="#fdf8ea" strokeWidth="3" />
    </>
  ),
  foehn: (
    <>
      <path d="M0 0H60V80H0Z" fill="#e58f4f" />
      <circle cx="42" cy="18" r="11" fill="#fdf0b0" />
      <path d="M0 62 14 36 24 50 36 28 48 48 60 40V80H0Z" fill="#5b7fa3" />
      <path d="M31 37 36 28 41 37 38 40 35 37ZM10 43 14 36 18 42 14 45Z" fill="#fdfdf8" />
      <path d="M4 22H24C32 22 31 12 25 13M2 30H36M8 54H40C50 54 48 66 41 63M0 62H26C34 62 33 72 27 71" stroke="#fff3da" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M46 62 50 56M52 66 58 63M48 72 54 76" stroke="#b5342c" strokeWidth="3" strokeLinecap="round" />
    </>
  ),
  himmel: (
    <>
      <path d="M0 0H60V80H0Z" fill="#f7fafc" />
      {[0, 1, 2, 3, 4].flatMap((r) => [0, 1, 2, 3, 4].map((i) => diamond(i * 15 + (r % 2 ? 7.5 : 0), r * 20 - 6)))}
      <circle cx="30" cy="38" r="15" fill="#f3c33c" />
      <circle cx="25.5" cy="36" r="1.8" fill="#7a4f16" />
      <circle cx="34.5" cy="36" r="1.8" fill="#7a4f16" />
      <path d="M23 41Q30 49 37 41Z" fill="#fff8ec" stroke="#7a4f16" strokeWidth="1.4" />
      <path d="M8 66C4 66 4 58 11 59 13 53 22 53 24 58 31 56 33 66 27 66Z" fill="#fff" />
    </>
  ),
  prosit: (
    <>
      <path d="M0 0H60V80H0Z" fill="#a13a3a" />
      <path d="M30 28 26 4M30 28 38 5M30 28 14 10M30 28 48 12M30 28 6 22M30 28 55 24" stroke="#e4b84a" strokeWidth="2.6" />
      <g transform="translate(9 34) rotate(-12)">
        <Mug x={0} y={0} s={1.65} />
      </g>
      <g transform="translate(51 30) scale(-1 1) rotate(-12)">
        <Mug x={0} y={0} s={1.65} />
      </g>
      <g fill="#fff8e6">
        <circle cx="30" cy="22" r="3" />
        <circle cx="23" cy="17" r="2" />
        <circle cx="38" cy="16" r="2.2" />
      </g>
    </>
  ),
  watschn: (
    <>
      <path d="M0 0H60V80H0Z" fill="#d9c08a" />
      <path d="M0 66H60V80H0Z" fill="#5f8f4e" />
      <g transform="rotate(28 30 66)">
        <path d="M26 68C27 52 27 44 24 34H36C33 44 33 52 34 68Z" fill="#6d4426" />
        <ellipse cx="30" cy="24" rx="20" ry="17" fill="#3f7a52" />
        <g fill={SKIN}>
          {[[18, 18, -40], [32, 10, 0], [43, 20, 40], [24, 32, -20], [38, 33, 25]].map(([x, y, a]) => (
            <g key={x} transform={`translate(${x} ${y}) rotate(${a})`}>
              <path d="M-4 5C-6-1-4-2-3 0V-6C-3-8-1-8-1-6V-7.5C-1-9 1-9 1-7.5V-6.5C1-8 3-8 3-6V0C3 5 0 7-1.5 7Z" />
            </g>
          ))}
        </g>
      </g>
      <path d="M50 62 56 58M52 68H59M49 56 52 50" stroke="#b5342c" strokeWidth="2.6" strokeLinecap="round" />
    </>
  ),
  brotzeit: (
    <>
      <path d="M0 0H60V80H0Z" fill="#7fa9c9" />
      <path d="M0 16H60M0 48H60M12 0V80M42 0V80" stroke="#fdf8ea" strokeWidth="7" opacity="0.5" />
      <rect x="4" y="22" width="52" height="46" rx="8" fill="#a9713a" />
      <rect x="7" y="25" width="46" height="40" rx="6" fill="#c98a4a" />
      <path d="M14 48C8 36 20 30 25 38 30 30 42 36 36 48 32 54 18 54 14 48ZM18 46C20 48 23 48 25 44 27 48 30 48 32 46 34 40 28 38 25 44 22 38 16 40 18 46Z" fill="#7a3f16" fillRule="evenodd" />
      <path d="M38 30H50V42Z" fill="#f3d36a" />
      <circle cx="46" cy="34" r="1.5" fill="#d1a93c" />
      <circle cx="44" cy="55" r="6" fill="#d8432f" />
      <circle cx="44" cy="55" r="4.3" fill="#fdf0ea" />
      <path d="M12 58H30" stroke="#dfe5e7" strokeWidth="3" />
      <path d="M22 58H32" stroke="#5a3a22" strokeWidth="4" strokeLinecap="round" />
    </>
  ),
  roast: (
    <>
      <path d="M0 0H60V80H0Z" fill="#3a2430" />
      <path d="M30 0 6 80H54Z" fill="#fdf0c0" opacity="0.22" />
      <path d="M30 14C40 26 46 32 42 44 40 52 34 54 30 54S20 52 18 44C16 36 22 34 23 26 27 30 28 28 30 14Z" fill="#e5653a" />
      <path d="M30 30C35 38 37 40 35 46 34 50 32 51 30 51S26 50 25 46C24 42 28 40 30 30Z" fill="#f3c33c" />
      <path d="M20 60 18 50 24 54 30 47 36 54 42 50 40 60Z" fill="#e4b84a" />
      <path d="M14 60H46L42 80H18Z" fill="#6d4426" />
      <path d="M12 58H48V63H12Z" fill="#8a5a2c" />
      <path d="M30 66V76M26 69.5H34" stroke="#e4b84a" strokeWidth="2.2" />
    </>
  ),
}

/** The picture of a card, without any frame. */
export function Portrait({ c }: { c: string }) {
  return (
    <svg className="gw-portrait" viewBox="0 0 60 78" preserveAspectRatio="xMidYMin slice" aria-hidden>
      {THINGS[c] ?? (WHO[c] && <Person w={WHO[c]} />)}
    </svg>
  )
}
