// Everybody who sits in the Boazn, drawn from a few parts. `mood` moves brows and
// mouth, `pegel` reddens nose and cheeks and closes the eyes. A new regular needs a
// line in LOOK; without one they get the postman's face.
import type { ReactNode } from 'react'

interface Look {
  skin: string
  hair: string
  shirt: string
  /** Wide or narrow head, 1 = usual. */
  wide?: number
  /** Drawn behind the head. */
  back?: ReactNode
  /** Drawn over the head: hair, hat. */
  top?: ReactNode
  /** Moustache, beard, glasses. */
  over?: ReactNode
  /** On the chest: braces, collar. */
  chest?: ReactNode
  lashes?: boolean
}
const INK = '#2b1a12'
const glasses = (c = INK, r = 9) => (
  <g fill="rgba(255,255,255,.18)" stroke={c} strokeWidth="2.6">
    <circle cx="38" cy="52" r={r} />
    <circle cx="62" cy="52" r={r} />
    <path d={`M${38 + r} 51h${24 - 2 * r}`} />
  </g>
)
const tash = (c: string) => <path d="M50 66c-6-5-16-4-20 5 7 1 14 1 20-2 6 3 13 3 20 2-4-9-14-10-20-5z" fill={c} />
const beard = (c: string) => <path d="M25 58c0 26 12 38 25 38s25-12 25-38c-4 8-10 9-14 8-7-3-15-3-22 0-4 1-10 0-14-8z" fill={c} />
const bald = (c: string) => <path d="M22 54c-3-10-1-18 3-22 1 8 1 14 0 20zM78 54c3-10 1-18-3-22-1 8-1 14 0 20z" fill={c} />
const short = (c: string) => <path d="M23 46c-3-24 12-34 27-34s31 10 27 34c-3-9-7-14-12-16-10 4-22 4-32 0-4 3-8 8-10 16z" fill={c} />
const braces = <path d="M32 96l4 24M68 96l-4 24" stroke="#5a2e18" strokeWidth="6" />
const collar = <path d="M38 92l12 14 12-14 6 6-12 18H44L32 98z" fill="#fff8ea" />

const LOOK: Record<string, Look> = {
  sepp: {
    skin: '#e9b48e', hair: '#d9d6cf', shirt: '#2f4a6b', top: (
      <>
        {bald('#d9d6cf')}
        <path d="M22 34c0-18 12-24 28-24s28 6 28 24c-18-6-38-6-56 0z" fill="#23364f" />
        <path d="M24 34c16-7 36-7 52 0 1 4-1 6-4 6-14-5-30-5-44 0-3 0-5-2-4-6z" fill="#14202f" />
        <path d="M44 20h12v7H44z" fill="#e0b23c" />
      </>
    ), over: tash('#d9d6cf'),
  },
  gerda: {
    skin: '#efc3a4', hair: '#8f5fa8', shirt: '#b5476b', lashes: true, wide: 1.04,
    back: <circle cx="50" cy="40" r="38" fill="#7d4f96" />,
    top: <path d="M20 48C8 22 30 2 50 6c22-6 42 18 30 42-3-8-8-12-12-16-6 4-12 0-16 0-6 4-14 2-18 0-6 4-10 8-14 16z" fill="#8f5fa8" />,
    chest: <g fill="#fff3d6">{[34, 42, 50, 58, 66].map((x, i) => <circle key={x} cx={x} cy={97 + [0, 4, 6, 4, 0][i]} r="3.4" />)}</g>,
  },
  girgl: {
    skin: '#e6a47c', hair: '#5a3b22', shirt: '#4f6b3a', wide: 1.12, top: (
      <>
        {short('#5a3b22')}
        <path d="M16 32c10-6 58-6 68 0 4 4-2 8-6 7-18-5-38-5-56 0-4 1-10-3-6-7z" fill="#3f5a32" />
        <path d="M27 30C28 12 38 8 50 11c12-3 22 1 23 19-14-3-32-3-46 0z" fill="#4d6c3d" />
        <path d="M27 30c14-4 32-4 46 0v-5c-14-4-32-4-46 0z" fill="#caa14a" />
        <path d="M70 25c4-12 10-16 14-18-1 8-4 16-11 20z" fill="#eee4cc" />
      </>
    ), over: beard('#6b4729'), chest: braces,
  },
  rosi: {
    skin: '#f0c5a8', hair: '#c4452d', shirt: '#2d6b62', lashes: true, wide: 0.94,
    back: <path d="M18 44C16 14 34 6 50 6s34 8 32 38c2 18 2 28-4 36H22c-6-8-6-18-4-36z" fill="#a83822" />,
    top: <path d="M22 48c-2-26 12-36 28-36 18 0 30 12 28 36-8-4-16-14-20-22-8 12-22 16-36 22z" fill="#c4452d" />,
    over: glasses('#c89b2b', 8.5), chest: <path d="M36 92c8 8 20 8 28 0l4 8c-10 9-26 9-36 0z" fill="#e8b93e" />,
  },
  kare: {
    skin: '#dd9a76', hair: '#2f2a28', shirt: '#8a2b25', wide: 1.14,
    top: <path d="M20 44c-2-22 8-32 30-32s32 10 30 32c-4-7-6-11-8-14-14 3-30 3-44 0-2 3-5 7-8 14z" fill="#2f2a28" />,
    over: <path d="M28 66c4 14 12 20 22 20s18-6 22-20c1 20-9 28-22 28s-23-8-22-28z" fill="#2f2a28" opacity=".45" />,
    chest: <path d="M44 92h12v28H44z" fill="#e9dfc8" />,
  },
  luggi: {
    skin: '#e8ad86', hair: '#e2b04a', shirt: '#e6dcc3', top: (
      <path d="M20 46C14 20 34 8 48 12c14-10 36 4 32 34-2-10-8-14-12-14-4-4-8-8-14-8-10 8-24 6-30 10-2 4-3 8-4 12z" fill="#e2b04a" />
    ), over: tash('#c8923a'), chest: <><path d="M20 98c10-6 14-6 18-6l4 28H18zM80 98c-10-6-14-6-18-6l-4 28h24z" fill="#8b2f2f" /><path d="M44 96l6 5 6-5v9l-6-4-6 4z" fill="#2b1a12" /></>,
  },
  hansj: {
    skin: '#f3cdb2', hair: '#c9a26a', shirt: '#7fa3c4', wide: 0.92, top: short('#c9a26a'), over: glasses('#30435c', 9.5),
    chest: <><path d="M18 100c16 4 48 4 64 0v8c-16 5-48 5-64 0z" fill="#f3b63f" />{collar}</>,
  },
  huber: {
    skin: '#edc2a6', hair: '#c7c5c4', shirt: '#33313d', lashes: true, wide: 0.92,
    back: <circle cx="50" cy="10" r="13" fill="#aeabab" />,
    top: <path d="M23 48C18 20 34 11 50 11s32 9 27 37c-4-12-12-20-27-22-15 2-23 10-27 22z" fill="#c7c5c4" />,
    over: glasses('#33313d', 8), chest: collar,
  },
  zenz: {
    skin: '#d9a27c', hair: '#3b2a4a', shirt: '#d9a514', lashes: true, wide: 1.06,
    back: <path d="M16 46C14 14 34 8 50 8s36 6 34 38c1 10 0 16-4 20H20c-4-4-5-10-4-20z" fill="#3b2a4a" />,
    top: <><path d="M22 44c0-14 6-22 28-22s28 8 28 22c-10-9-46-9-56 0z" fill="#3b2a4a" /><path d="M20 32c4-18 56-18 60 0-18-6-42-6-60 0z" fill="#1d1d1f" /><path d="M66 34c10-1 20 0 24 5-9 3-20 1-26-1z" fill="#1d1d1f" /></>,
  },
  done: {
    skin: '#e3b08c', hair: '#6b6258', shirt: '#6a5a86', wide: 0.96, top: <>{bald('#6b6258')}<path d="M40 14c4-5 14-6 18 0M36 18c8-6 22-6 28 1" stroke="#6b6258" strokeWidth="2.4" fill="none" strokeLinecap="round" /></>,
    over: <path d="M30 68c6 8 34 8 40 0" stroke="#6b6258" strokeWidth="1" strokeDasharray="1 3" fill="none" />, chest: <path d="M36 92l14 12 14-12 4 6-18 16-18-16z" fill="#9484b4" />,
  },
  alois: {
    skin: '#f0bd9a', hair: '#efeae0', shirt: '#1e1e22', wide: 1.12, top: bald('#efeae0'),
    over: <path d="M30 41c4-3 10-3 13-1M57 40c4-2 9-2 13 1" stroke="#efeae0" strokeWidth="5" strokeLinecap="round" fill="none" />,
    chest: <path d="M38 91h24v9H38z" fill="#fff" />,
  },
  franzi: {
    skin: '#f4cbb0', hair: '#3f9c8f', shirt: '#e2674a', lashes: true, wide: 0.94,
    back: <path d="M20 44C18 14 36 8 50 8s32 6 30 36v26H20z" fill="#2f7d72" />,
    top: <path d="M22 46c-4-26 12-36 28-36s32 10 28 36c-3-5-5-9-6-13-14 4-30 4-44 0-1 4-3 8-6 13z" fill="#3f9c8f" />,
    over: <circle cx="58" cy="65" r="1.8" fill="#d8b13c" />,
  },
  post: { skin: '#e8b28c', hair: '#5d4632', shirt: '#e8b617', top: <>{short('#5d4632')}<path d="M22 32c4-20 52-20 56 0-18-5-38-5-56 0z" fill="#e8b617" /><path d="M24 33c16-6 36-6 52 0l2 6c-18-5-38-5-56 0z" fill="#1f2a44" /></> },
  plumber: { skin: '#dca27c', hair: '#7a3b1e', shirt: '#2c5f8a', wide: 1.08, top: short('#7a3b1e'), over: tash('#7a3b1e'), chest: braces },
  tourist: {
    skin: '#f6cdb6', hair: '#b98a4a', shirt: '#cf4f5c', top: <><path d="M18 36c8-8 56-8 64 0 2 5-4 6-8 5-14-4-34-4-48 0-4 1-10 0-8-5z" fill="#e7dcc0" /><path d="M28 32c0-24 44-24 44 0-14-4-30-4-44 0z" fill="#efe6cf" /></>,
    over: glasses('#1c1c1f', 9), chest: <><path d="M34 92l14 20M66 92l-14 20" stroke="#222" strokeWidth="2.5" /><rect x="40" y="106" width="20" height="13" rx="2" fill="#222" /></>,
  },
  bowler: { skin: '#e2aa84', hair: '#8a8580', shirt: '#2f7a4f', wide: 1.1, top: short('#8a8580'), chest: <path d="M46 92h8v28h-8z" fill="#f3e6c8" /> },
  nurse: { skin: '#c98d66', hair: '#231a18', shirt: '#8fc4c9', lashes: true, back: <circle cx="50" cy="12" r="14" fill="#231a18" />, top: short('#231a18'), chest: <path d="M38 91l12 12 12-12" stroke="#fff" strokeWidth="4" fill="none" /> },
  groom: { skin: '#eebd9b', hair: '#4a2d1c', shirt: '#26262c', top: short('#4a2d1c'), chest: <>{collar}<path d="M41 97l9 5 9-5v11l-9-5-9 5z" fill="#fff" stroke="#b9b2a4" /><circle cx="72" cy="104" r="5" fill="#e4577c" /></> },
}

export interface FaceProps {
  who: string
  mood?: number
  pegel?: number
  asleep?: boolean
  sings?: boolean
  angry?: boolean
  className?: string
}
export function Face({ who, mood = 60, pegel = 0, asleep, sings, angry, className = '' }: FaceProps) {
  const l = LOOK[who] ?? LOOK.post, low = angry || mood < 25, happy = mood > 65 && !angry
  const lid = asleep ? 1 : pegel > 78 ? 0.62 : pegel > 50 ? 0.32 : 0
  const red = Math.max(0, Math.min(1, (pegel - 20) / 65))
  const wide = l.wide ?? 1
  return (
    <svg className={`bz-face ${className}`} viewBox="0 0 100 118" aria-hidden>
      <path d="M8 120c0-22 14-30 32-32h20c18 2 32 10 32 32z" fill={l.shirt} />
      {l.chest}
      <g className={asleep ? 'asleep' : ''}>
        <g transform={`translate(${50 - 50 * wide} 0) scale(${wide} 1)`}>
          {l.back}
          <path d="M40 78h20v14c-6 6-14 6-20 0z" fill={l.skin} />
          <path d="M40 80c6 5 14 5 20 0v5c-6 5-14 5-20 0z" fill="rgba(80,30,10,.22)" />
          <ellipse cx="22" cy="54" rx="5" ry="8" fill={l.skin} />
          <ellipse cx="78" cy="54" rx="5" ry="8" fill={l.skin} />
          <path d="M22 46c0-22 12-30 28-30s28 8 28 30c0 26-12 40-28 40S22 72 22 46z" fill={l.skin} />
          <g fill="#d8392b" opacity={red * 0.62}>
            <ellipse cx="33" cy="64" rx="8" ry="6" />
            <ellipse cx="67" cy="64" rx="8" ry="6" />
          </g>
          {[38, 62].map((x) => (
            <g key={x}>
              <ellipse cx={x} cy="52" rx="5.4" ry="5.8" fill="#fffaf0" />
              <circle cx={x + (low ? 0 : 0.6)} cy="52.6" r="3" fill={INK} />
              <path d={`M${x - 6.5} 45h13v${1.5 + lid * 12}c-4 2-9 2-13 0z`} fill={l.skin} opacity={lid ? 1 : 0} />
              {asleep && <path d={`M${x - 5} 55c3 2 7 2 10 0`} stroke={INK} strokeWidth="2" fill="none" />}
              {l.lashes && !asleep && <path d={`M${x - 6} 48c3-4 9-4 12 0`} stroke={INK} strokeWidth="2.4" fill="none" strokeLinecap="round" />}
            </g>
          ))}
          <path
            d={low ? 'M30 40l13 5M70 40l-13 5' : happy ? 'M31 41c4-4 9-4 12-2M69 41c-4-4-9-4-12-2' : 'M31 42h12M57 42h12'}
            stroke={INK} strokeWidth="3" strokeLinecap="round" fill="none"
          />
          <path d="M50 52c-1 5-7 9-5 13 2 3 8 3 10 0 2-4-4-8-5-13z" fill="#c9764f" opacity=".5" />
          <ellipse cx="50" cy="63" rx="6" ry="5" fill="#d8392b" opacity={red * 0.8} />
          {l.top}
          {sings || angry ? (
            <ellipse cx="50" cy="75" rx="7" ry={sings ? 6 : 4.5} fill="#5a1512" />
          ) : asleep ? (
            <ellipse cx="51" cy="75" rx="3.5" ry="3" fill="#5a1512" />
          ) : (
            <path d={low ? 'M42 78c4-5 12-5 16 0' : happy ? 'M39 73c5 8 17 8 22 0z' : 'M43 75c4 2 10 2 14 0'} stroke={INK} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" fill={happy ? '#7a1f1a' : 'none'} />
          )}
          {l.over}
        </g>
      </g>
    </svg>
  )
}
