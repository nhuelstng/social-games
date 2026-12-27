// Cut-paper Bavarian cards and the Wirtshausschild. All inline SVG built from
// constant strings, so nothing extra to download and crisp at any size.
import type { CSSProperties } from 'react'
import { t } from '../../lang'
import { type Card as CardT, RANK_NAME, rankOf, SUIT_NAME, type Suit as SuitT, suitOf } from '../../game/schafkopf/cards'

const INK = '#222a38'

export const SUIT_SVG: Record<SuitT, string> = {
  E: `<path d="M19 1h2.4v6h-2.4z" fill="#4a3826"/>
    <path d="M11.5 17 C11.5 29 16 37.5 20.2 37.5 C24.4 37.5 28.8 29 28.8 17Z" fill="#c9923f"/>
    <path d="M15 20 C15.5 27 17.5 32 20 34" stroke="#e7b96a" stroke-width="1.6" fill="none" stroke-linecap="round"/>
    <path d="M7.5 18 C7.5 9 13.5 5.5 20.2 5.5 C26.9 5.5 32.8 9 32.8 18 C28 19.6 12.4 19.6 7.5 18Z" fill="#6b4f35"/>
    <path d="M11 13h18M10 16h20M13 10h14" stroke="#8a6a4a" stroke-width="1" stroke-dasharray="1.6 1.6"/>`,
  G: `<path d="M19.2 31h1.8v8h-1.8z" fill="#3f5a3c"/>
    <path d="M20 2 C27 7 36 14 34 24 C32.5 31 25 31.5 20 34 C15 31.5 7.5 31 6 24 C4 14 13 7 20 2Z" fill="#6f8a6b"/>
    <path d="M20 6 V32 M20 14 L27 10 M20 14 L13 10 M20 21 L29 17 M20 21 L11 17 M20 27 L27 24 M20 27 L13 24" stroke="#4f6a4c" stroke-width="1.4" fill="none" stroke-linecap="round"/>`,
  H: `<path d="M20 36 C8 27 2.5 19.5 2.5 12.5 C2.5 6.5 7 3 12 3 C16 3 18.8 5.5 20 8.8 C21.2 5.5 24 3 28 3 C33 3 37.5 6.5 37.5 12.5 C37.5 19.5 32 27 20 36Z" fill="#c8463c"/>
    <path d="M9 9 C10.5 7 13 6.5 14.5 7" stroke="#e57a6c" stroke-width="2" fill="none" stroke-linecap="round"/>`,
  S: `<circle cx="20" cy="4.5" r="3" fill="none" stroke="#8a6a3a" stroke-width="2"/>
    <circle cx="20" cy="21" r="14" fill="#d9a441"/>
    <path d="M6.6 17.5 H33.4 V22 H6.6Z" fill="#b8402f"/>
    <path d="M12 28.5 C15 30.5 25 30.5 28 28.5" stroke="${INK}" stroke-width="2.6" fill="none" stroke-linecap="round"/>
    <circle cx="20" cy="31" r="1.6" fill="${INK}"/>
    <path d="M11 12 C13 9.5 16 8.5 18 8.5" stroke="#f0c977" stroke-width="2" fill="none" stroke-linecap="round"/>`,
}

const boar = (ink: string, eye: string) => `<g fill="${ink}">
  <path d="M8 22 C8 14 16 10 28 10 C38 10 44 12 48 16 L55.5 18.5 L55.5 23.5 L50 24 C48 28 44 30 42 30 L42 36.5 L38.2 36.5 L37 30.5 L21 30.5 L19.6 36.5 L15.6 36.5 L14.5 29 C10.5 28 8 25.8 8 22Z"/>
  <path d="M43 12.5 L46.5 5.5 L49 14.5Z"/>
  <path d="M8.5 20 C4 18.5 4 13.5 7.5 14.6" fill="none" stroke="${ink}" stroke-width="1.6" stroke-linecap="round"/>
</g>${eye ? `<circle cx="49.5" cy="18" r="1.3" fill="${eye}"/>` : ''}`

export function Suit({ s, size = 18, className }: { s: SuitT; size?: number; className?: string }) {
  return (
    <svg
      className={`suit ${className ?? ''}`}
      viewBox="0 0 40 40"
      width={size}
      height={size}
      aria-hidden
      dangerouslySetInnerHTML={{ __html: SUIT_SVG[s] }}
    />
  )
}

/** Ober holds the suit up, Unter holds it low, König wears a crown. */
function figure(s: SuitT, r: 'O' | 'U' | 'K') {
  const hat =
    r === 'K'
      ? `<path d="M21.5 25 L22.5 17 L26 21 L30 15 L34 21 L37.5 17 L38.5 25Z" fill="#c9a24a"/>`
      : r === 'O'
        ? `<path d="M20 26 C22 20 38 20 40 26Z" fill="${INK}"/><path d="M36 22 C40 15 44 14 46 13" stroke="#e07a4f" stroke-width="2" fill="none" stroke-linecap="round"/>`
        : `<path d="M22.5 27 C23 21 37 21 37.5 27Z" fill="${INK}"/>`
  const sym =
    r === 'O'
      ? `<g transform="translate(21 -1) scale(.45)">${SUIT_SVG[s]}</g>`
      : r === 'U'
        ? `<g transform="translate(21 41) scale(.45)">${SUIT_SVG[s]}</g>`
        : `<g transform="translate(40 36) scale(.36)">${SUIT_SVG[s]}</g>`
  return `<path d="M14 58 C14 46 20 41 30 41 C40 41 46 46 46 58Z" fill="${INK}"/><circle cx="30" cy="32" r="8" fill="${INK}"/>${hat}${sym}`
}

const LABEL: Record<string, string> = { A: 'A', X: '10', K: 'K', O: 'O', U: 'U', 9: '9', 8: '8', 7: '7' }
const PIPS: Record<string, number> = { X: 4, 9: 3, 8: 2, 7: 1 }

interface CardProps {
  card: CardT
  trump?: boolean
  dim?: boolean
  lift?: boolean
  className?: string
  style?: CSSProperties
}

export function CardFace({ card, trump, dim, lift, className, style }: CardProps) {
  const s = suitOf(card)
  const r = rankOf(card)
  let face
  if (r === 'O' || r === 'U' || r === 'K') {
    face = <svg className="fig" viewBox="0 0 60 60" aria-hidden dangerouslySetInnerHTML={{ __html: figure(s, r) }} />
  } else if (r === 'A') {
    face = (
      <div className="sau">
        <svg viewBox="0 0 60 40" aria-hidden dangerouslySetInnerHTML={{ __html: boar(INK, '#efe6d2') }} />
        <Suit s={s} />
      </div>
    )
  } else {
    face = (
      <div className={`pips n${r}`}>
        {Array.from({ length: PIPS[r] }, (_, i) => (
          <Suit key={i} s={s} />
        ))}
      </div>
    )
  }
  return (
    <div
      className={['sk-card', trump && 'trump', dim && 'dim', lift && 'lift', className].filter(Boolean).join(' ')}
      style={style}
      role="img"
      aria-label={t('{suit}-{rank}', { suit: t(SUIT_NAME[s]), rank: t(RANK_NAME[r]) })}
    >
      <span className="idx">
        <b>{LABEL[r]}</b>
        <Suit s={s} />
      </span>
      <div className="face">{face}</div>
    </div>
  )
}

export function CardBack({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <div className={`sk-card back ${className ?? ''}`} style={style} aria-hidden>
      <span />
    </div>
  )
}

// ---------- the Wirtshausschild: iron ring with the Sau ----------

interface SignPalette {
  iron: string
}
export const SIGN_ON_WOOD: SignPalette = { iron: '#c39a55' }
export const SIGN_ON_NIGHT: SignPalette = { iron: '#8a9ab8' }

const ring = (iron: string) => `<circle cx="68" cy="72" r="40" fill="none" stroke="${iron}" stroke-width="3.4"/>
  <circle cx="68" cy="72" r="34" fill="none" stroke="${iron}" stroke-width="1.4"/>
  <path d="M68 32 v-4 M68 112 v4 M28 72 h-4 M108 72 h4" stroke="${iron}" stroke-width="3" stroke-linecap="round"/>
  <g transform="translate(37 52) scale(1.03)">${boar(iron, '')}</g>`

const bracket = (iron: string) => `<g stroke="${iron}" fill="none" stroke-linecap="round">
  <rect x="4" y="6" width="7" height="36" rx="1.5" fill="${iron}" stroke="none"/>
  <path d="M11 14 H110" stroke-width="3.6"/>
  <path d="M110 14 c5 0 7 -6 2 -8 c-3 -1 -5 2 -3 4" stroke-width="2.4"/>
  <path d="M11 36 C26 36 34 26 40 18 C44 14 50 14 56 14" stroke-width="3"/>
  <path d="M40 20 c8 -2 10 6 4 8 c-4 1 -6 -3 -3 -5" stroke-width="2.2"/>
  <path d="M60 14 c4 -7 14 -7 16 0" stroke-width="2"/>
  <path d="M80 14 c2 -5 8 -5 10 0" stroke-width="2"/>
  <circle cx="44" cy="19" r="3" stroke-width="2"/><path d="M44 22 V30" stroke-width="2"/>
  <circle cx="92" cy="19" r="3" stroke-width="2"/><path d="M92 22 V30" stroke-width="2"/>
</g>`

/** The full sign hanging from its bracket. */
export function Sign({ palette = SIGN_ON_WOOD, className }: { palette?: SignPalette; className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 120 122"
      aria-hidden
      dangerouslySetInnerHTML={{ __html: bracket(palette.iron) + ring(palette.iron) }}
    />
  )
}

/** Ring only, for small places (game dial, favicon). */
export const SIGN_BADGE = (iron = INK) =>
  `<svg viewBox="24 28 88 88" aria-hidden="true">${ring(iron)}</svg>`
