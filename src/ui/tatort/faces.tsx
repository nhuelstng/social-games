// The villagers, cut out of paper and stuck on round beer mats. Hat, glasses and dog
// have to be seen at a glance: clues are about them.
import { type ReactNode, useId } from 'react'
import { has, type Person } from '../../game/tatort/data'

const INK = '#2b1a29'

interface Look {
  back: string
  skin: string
  coat: string
  /** Behind the head. */
  behind?: ReactNode
  /** Hair and beard, over the face. */
  hair: ReactNode
  hat?: ReactNode
  glasses?: ReactNode
  collar?: ReactNode
  mouth?: ReactNode
  dog?: [body: string, ear: string]
  brows?: string
}

const round = (
  <g fill="rgba(255,255,255,.45)" stroke={INK} strokeWidth="2.2">
    <circle cx="41" cy="50" r="7.5" />
    <circle cx="59" cy="50" r="7.5" />
    <path fill="none" d="M48.5 49 q1.5 -2 3 0" />
  </g>
)
const square = (
  <g fill="rgba(255,255,255,.45)" stroke={INK} strokeWidth="2.6">
    <path d="M32 44 H48 V55 H32Z M52 44 H68 V55 H52Z" />
    <path fill="none" d="M48 48 H52" />
  </g>
)
const cat = (
  <g fill="rgba(255,255,255,.45)" stroke="#b3262e" strokeWidth="2.6" strokeLinejoin="round">
    <path d="M29 43 L48 46 Q48 57 40 57 Q32 56 29 43Z M71 43 L52 46 Q52 57 60 57 Q68 56 71 43Z" />
  </g>
)
const smile = <path fill="none" stroke={INK} strokeWidth="2.2" strokeLinecap="round" d="M43 66 q7 5 14 0" />
const flat = <path fill="none" stroke={INK} strokeWidth="2.2" strokeLinecap="round" d="M44 67 H56" />

const LOOK: Record<Person, Look> = {
  vroni: {
    back: '#f0b93a', skin: '#f0c6a0', coat: '#2f4f86', brows: '#5b3320', dog: ['#8a5a34', '#5b3320'],
    hair: <path fill="#5b3320" d="M29 46 q-3 -18 21 -18 t21 18 l-4 -6 H33Z M28 42 q-7 14 -4 32 q5 3 7 -2 q-3 -14 1 -26Z" />,
    hat: <path fill="#2f4f86" d="M27 34 q2 -18 23 -18 t23 18 q-22 -7 -46 0Z M26 33 q24 -9 48 0 l5 6 q-29 -9 -58 0Z" />,
    collar: <path fill="#f0b93a" d="M46 20 h9 v7 h-9z" />,
  },
  loisl: {
    back: '#8fa6b8', skin: '#eec39c', coat: '#2c2a35', brows: '#8a8580', glasses: round,
    hair: <path fill="#a9a49c" d="M27 44 q-3 12 2 18 l3 -14Z M73 44 q3 12 -2 18 l-3 -14Z M46 27 q3 -5 5 0 q3 -4 4 1 l-4 2Z" />,
    mouth: flat,
    collar: <path fill="#f7eeda" d="M40 80 L50 88 L60 80 L56 94 H44Z" />,
  },
  burgl: {
    back: '#c96a4a', skin: '#f3c3a3', coat: '#f7eeda', brows: '#a8762c',
    behind: <circle cx="50" cy="20" r="11" fill="#d9a441" />,
    hair: <path fill="#d9a441" d="M27 50 q-4 -26 23 -26 t23 26 q-6 -14 -20 -16 q-18 2 -26 16Z" />,
    mouth: <><path fill="none" stroke={INK} strokeWidth="2.2" strokeLinecap="round" d="M44 68 q6 -4 12 0" /><circle cx="66" cy="60" r="4" fill="#fffaf0" /></>,
    collar: <path fill="#b3262e" d="M36 80 q14 10 28 0 v6 q-14 9 -28 0Z" />,
  },
  pfnuer: {
    back: '#7fae9a', skin: '#eebf98', coat: '#eef0ea', brows: '#6d6a68', glasses: square, dog: ['#efe6d2', '#8a5a34'],
    hair: <><path fill="#77736f" d="M27 46 q0 -22 24 -22 q22 0 22 22 l-5 -8 q-18 2 -26 -6 q-8 4 -10 8Z" /><path fill="#77736f" d="M38 64 q6 -5 12 -1 q6 -4 12 1 q-6 5 -12 2 q-6 3 -12 -2Z" /></>,
    mouth: <></>,
    collar: <path fill="#2f6e5c" d="M46 82 H54 L52 96 H48Z" />,
  },
  zenz: {
    back: '#b58bb0', skin: '#efc9ab', coat: '#3a2a3e', brows: '#d8d3cc', glasses: round,
    behind: <circle cx="50" cy="26" r="20" fill="#e9e4dc" />,
    hair: <path fill="#e9e4dc" d="M27 52 q-4 -24 23 -24 t23 24 q-5 -12 -23 -13 q-18 1 -23 13Z" />,
    hat: <><path fill={INK} d="M34 27 q2 -15 16 -15 t16 15Z M24 27 q26 -6 52 0 q-26 7 -52 0Z" /><circle cx="63" cy="20" r="4.5" fill="#b3262e" /><circle cx="63" cy="20" r="1.6" fill="#f0b93a" /></>,
    mouth: <path fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" d="M44 67 q6 3 12 -1 M33 60 l3 2 M67 60 l-3 2" />,
    collar: <circle cx="50" cy="86" r="3.5" fill="#f0b93a" />,
  },
  girgl: {
    back: '#8f7a4c', skin: '#e2b088', coat: '#5a4a2c', brows: '#4a382a', glasses: round, dog: ['#4a382a', '#2b1a29'],
    hair: <path fill="#8a7460" opacity=".55" d="M30 58 q2 20 20 21 q18 -1 20 -21 q-4 6 -10 5 q-10 -5 -20 0 q-6 1 -10 -5Z" />,
    hat: <path fill="#4c5a2c" d="M31 36 q-4 -26 12 -23 q6 5 13 0 q15 -2 13 23Z M17 39 q33 -14 66 0 q-10 5 -33 3 q-23 2 -33 -3Z" />,
    mouth: flat,
  },
  fanny: {
    back: '#5fa3a0', skin: '#f5ccae', coat: '#7a2f5a', brows: '#8f2d18', glasses: cat,
    behind: <path fill="#c2452a" d="M50 14 q10 -6 14 4 q12 0 11 12 q9 6 3 15 q5 10 -5 14 q-1 9 -10 6 H37 q-9 3 -10 -6 q-10 -4 -5 -14 q-6 -9 3 -15 q-1 -12 11 -12 q4 -10 14 -4Z" />,
    hair: <path fill="#c2452a" d="M29 46 q0 -18 21 -18 t21 18 q-6 -10 -12 -7 q-6 -6 -12 1 q-9 -5 -18 6Z" />,
    mouth: <ellipse cx="50" cy="68" rx="5.5" ry="6.5" fill="#6d1f2c" />,
    collar: <path fill="none" stroke="#f0b93a" strokeWidth="3" strokeDasharray=".1 5" strokeLinecap="round" d="M36 82 q14 12 28 0" />,
  },
  bartl: {
    back: '#d3b07a', skin: '#eab48e', coat: '#2a3350', brows: '#5b3320',
    hair: <path fill="#5b3320" d="M28 64 q8 2 12 -4 q6 -3 10 1 q4 -4 10 -1 q4 6 12 4 q-3 9 -13 7 q-6 0 -9 -4 q-3 4 -9 4 q-10 2 -13 -7Z" />,
    hat: <><path fill="#b3262e" d="M27 38 q0 -25 23 -25 t23 25Z M22 38 H78 q2 6 -4 6 q-24 -6 -48 0 q-6 0 -4 -6Z" /><path fill="#f0b93a" d="M47 10 h6 v28 h-6z M43 24 h14 v9 l-7 5 l-7 -5z" /></>,
    mouth: <></>,
    collar: <path fill="#f0b93a" d="M30 86 H70 V90 H30Z" />,
  },
  rosa: {
    back: '#8fb8d8', skin: '#f4c9ab', coat: '#d85a86', brows: '#a0416a', dog: ['#fffaf0', '#d8c8c0'],
    behind: <path fill="#e07a9c" d="M50 -2 q20 0 22 18 q9 16 3 34 H25 q-6 -18 3 -34 q2 -18 22 -18Z" />,
    hair: <path fill="#c95c84" d="M28 50 q-2 -18 22 -20 q24 2 22 20 q-8 -12 -22 -11 q-14 -1 -22 11Z M34 14 q16 8 32 0 v4 q-16 8 -32 0Z" />,
    mouth: <path fill="#b3262e" d="M43 66 q4 -4 7 -1 q3 -3 7 1 q-7 8 -14 0Z" />,
    collar: <path fill="none" stroke="#fffaf0" strokeWidth="4" strokeDasharray=".1 6" strokeLinecap="round" d="M36 82 q14 10 28 0" />,
  },
  korbinian: {
    back: '#d9c48c', skin: '#efc19c', coat: '#241f2b', brows: '#c8c2ba', glasses: square,
    hair: <path fill="#d8d3cc" d="M27 42 q-2 12 1 18 l4 -14Z M73 42 q2 12 -1 18 l-4 -14Z" />,
    hat: <path fill="#241f2b" d="M33 33 q0 -18 17 -18 t17 18Z M14 35 q36 -10 72 0 q-10 7 -36 6 q-26 1 -36 -6Z" />,
    mouth: smile,
    collar: <path fill="#fffaf0" d="M40 79 q10 6 20 0 v7 q-10 6 -20 0Z" />,
  },
  toni: {
    back: '#79b4e0', skin: '#c98a5a', coat: '#d8452e', brows: '#d9b25a',
    behind: <path fill="#e8c35e" d="M24 60 q-6 -38 26 -38 t26 38 l-6 6 H30Z" />,
    hair: <path fill="#e8c35e" d="M27 44 q-1 -24 26 -22 q24 2 20 24 q-4 -10 -12 -10 q-18 6 -34 8Z" />,
    collar: <path fill="#fffaf0" d="M30 83 q20 12 40 0 v5 q-20 12 -40 0Z" />,
    mouth: <path fill="#fffaf0" stroke={INK} strokeWidth="1.8" d="M41 64 q9 3 18 0 q-2 9 -9 9 t-9 -9Z" />,
  },
  lena: {
    back: '#9cb85a', skin: '#f2c49e', coat: '#b3262e', brows: '#a86a24', dog: ['#2b2a35', '#fffaf0'],
    behind: <path fill="#c98832" d="M24 52 q-8 16 -4 32 q8 3 9 -4 q-1 -14 4 -24Z M76 52 q8 16 4 32 q-8 3 -9 -4 q1 -14 -4 -24Z" />,
    hair: <><path fill="#c98832" d="M27 52 q-4 -26 23 -26 t23 26 q-4 -16 -22 -18 v-6 h-2 v6 q-18 2 -22 18Z" /><path fill="#f0b93a" d="M19 76 h9 v4 h-9z M72 76 h9 v4 h-9z" /></>,
    mouth: <>{smile}<path fill="#c98458" d="M36 58 h2 v2 h-2z M40 60 h2 v2 h-2z M62 58 h2 v2 h-2z M58 60 h2 v2 h-2z" /></>,
    collar: <path fill="none" stroke="#fffaf0" strokeWidth="2" opacity=".7" d="M32 80 V100 M44 84 V100 M56 84 V100 M68 80 V100 M24 90 H76" />,
  },
  schorsch: {
    back: '#a9b88a', skin: '#e6b48c', coat: '#4c5a34', brows: '#6a4224', dog: ['#9c5a2c', '#6a3a1a'],
    hair: <path fill="#6a4224" d="M28 48 q-3 34 22 36 q25 -2 22 -36 q-3 14 -10 14 q-12 -5 -24 0 q-7 0 -10 -14Z" />,
    hat: <><path fill="#38502c" d="M32 34 q2 -20 18 -20 t18 20Z M22 36 q28 -10 56 0 q-28 8 -56 0Z" /><path fill="#b3262e" d="M31 30 h38 v4 h-38z" /><path fill="#d8c8a0" d="M66 30 q0 -22 9 -26 q5 12 -3 26Z" /></>,
    mouth: <path fill="none" stroke="#f7eeda" strokeWidth="2" strokeLinecap="round" d="M45 68 q5 3 10 0" />,
  },
  traudl: {
    back: '#d88a5a', skin: '#f0c8a8', coat: '#4a5f6e', brows: '#6d6a68', glasses: cat, dog: ['#c9b08a', '#8a6a44'],
    behind: <path fill="#a7a5a6" d="M24 66 q-6 -44 26 -44 t26 44Z" />,
    hair: <path fill="#bdbbbc" d="M27 62 q-3 -36 23 -36 t23 36 q-1 -20 -7 -24 q-16 4 -32 0 q-6 4 -7 24Z" />,
    mouth: flat,
    collar: <path fill="#b3262e" d="M34 80 q16 10 32 0 l-2 8 q-6 3 -9 2 l3 10 h-8 l-2 -10 q-8 0 -12 -3Z" />,
  },
  hias: {
    back: '#7f93b0', skin: '#e0ae86', coat: '#6e5b46', brows: '#f0ebe2', glasses: round, dog: ['#1f1d26', '#f7eeda'],
    hair: <path fill="#f0ebe2" d="M28 50 q-4 44 22 48 q26 -4 22 -48 q-3 13 -10 13 q-12 -4 -24 0 q-7 0 -10 -13Z" />,
    hat: <path fill="#5a4030" d="M32 32 q-2 -21 18 -21 t18 21Z M10 33 q40 -9 80 0 q-6 9 -40 8 q-34 1 -40 -8Z" />,
    mouth: <path fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" d="M45 69 H55" />,
  },
  levke: {
    back: '#6fa8b4', skin: '#f6d2b8', coat: '#f0b429', brows: '#c9a860',
    behind: <path fill="#ecd9a0" d="M27 40 q-5 20 0 38 H73 q5 -18 0 -38Z" />,
    hair: <path fill="#ecd9a0" d="M28 56 q-2 -16 2 -20 h40 q4 4 2 20 q-3 -12 -9 -14 H37 q-6 2 -9 14Z" />,
    hat: <path fill="#f0b429" stroke="#c98a12" strokeWidth="1.5" d="M29 36 q0 -24 21 -24 t21 24 l12 10 q-6 3 -14 -2 q-19 -8 -38 0 q-8 5 -14 2Z M50 12 V34" />,
    mouth: smile,
    collar: <path fill="#2f4f86" d="M36 80 q14 8 28 0 v4 q-14 9 -28 0Z" />,
  },
}

export function Face({ who, size = 56, ring = true, className = '' }: { who: Person; size?: number; ring?: boolean; className?: string }) {
  const l = LOOK[who]
  const clip = `tt${useId().replace(/\W/g, '')}`
  return (
    <svg className={`tt-face ${className}`} viewBox="0 0 100 100" width={size} height={size} aria-hidden>
      <clipPath id={clip}>
        <circle cx="50" cy="50" r="46" />
      </clipPath>
      <circle cx="50" cy="50" r="50" fill="#f7eeda" />
      <g clipPath={`url(#${clip})`}>
        <circle cx="50" cy="50" r="46" fill={l.back} />
        <g transform="translate(0 4)">
          {l.behind}
          <path fill={l.coat} d="M12 104 q2 -26 26 -27 h24 q24 1 26 27Z" />
          <path fill={l.skin} d="M42 70 h16 v14 q-8 6 -16 0Z" />
          {l.collar}
          <ellipse cx="50" cy="52" rx="22" ry="26" fill={l.skin} />
          <path fill={l.skin} d="M27 48 q-5 0 -4 6 t6 6Z M73 48 q5 0 4 6 t-6 6Z" />
          <circle cx="41" cy="50" r="2.7" fill={INK} />
          <circle cx="59" cy="50" r="2.7" fill={INK} />
          <path stroke={l.brows ?? INK} strokeWidth="3" strokeLinecap="round" fill="none" d="M36 42 q5 -3 9 0 M55 42 q5 -3 9 0" />
          <path fill="rgba(150,60,30,.28)" d="M47 51 q-4 9 -1 10 q4 2 8 0 q2 -2 -1 -10Z" />
          {l.mouth ?? smile}
          {l.hair}
          {l.glasses}
          {l.hat}
        </g>
        {has(who, 'dog') && l.dog && <Dog coat={l.dog[0]} ear={l.dog[1]} />}
      </g>
      {ring && <circle cx="50" cy="50" r="46" fill="none" stroke={INK} strokeWidth="2" />}
    </svg>
  )
}

const Dog = ({ coat, ear }: { coat: string; ear: string }) => (
  <g transform="translate(62 62)">
    <path fill="#f7eeda" opacity=".9" d="M-3 40 V12 Q4 -4 18 -3 Q34 0 32 40Z" />
    <path fill={coat} d="M1 40 V18 Q2 2 15 2 Q29 2 28 18 V40Z" />
    <path fill={ear} d="M3 8 Q-5 14 -1 24 Q5 24 6 12Z M26 8 Q34 14 30 24 Q24 24 23 12Z" />
    <circle cx="9.5" cy="14" r="2" fill={coat === '#1f1d26' || coat === '#2b2a35' ? '#f7eeda' : INK} />
    <circle cx="19.5" cy="14" r="2" fill={coat === '#1f1d26' || coat === '#2b2a35' ? '#f7eeda' : INK} />
    <ellipse cx="14.5" cy="22" rx="6" ry="5" fill="#f7eeda" />
    <ellipse cx="14.5" cy="19.5" rx="3" ry="2.2" fill={INK} />
    <path fill="#d8567a" d="M13 26 h4 v4 q-2 2 -4 0Z" />
  </g>
)
