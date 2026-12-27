// Cards in all sizes, and the sheet that shows one up close.
import type { ReactNode } from 'react'
import { ABILITY, type Ability, card, type CardDef, type Kind, ROWS, VEREIN, type VereinId } from '../../game/gwand/cards'
import type { Held, Unit } from '../../game/gwand/rules'
import { lang, t } from '../../lang'
import { Crest, RowIcon } from './art'
import { Portrait } from './people'
import { does } from './talk'

const SIGN: Record<Ability, ReactNode> = {
  spy: <path d="M2 10C6 4 14 4 18 10 14 16 6 16 2 10ZM10 7A3 3 0 1 0 10 13 3 3 0 0 0 10 7Z" fillRule="evenodd" />,
  medic: <path d="M8 2H12V8H18V12H12V18H8V12H2V8H8Z" />,
  bond: <path d="M7 4A5.5 5.5 0 0 0 7 16M13 4A5.5 5.5 0 0 1 13 16M7 10H13" fill="none" stroke="currentColor" strokeWidth="3" />,
  muster: <path d="M2 16V9L5 5 8 9V16ZM8 16V9L11 5 13 8V16ZM13 16V8L15.5 4 18 8V16Z" />,
  cheer: <path d="M10 1 12.6 7 19 7.5 14 11.7 15.7 18 10 14.5 4.3 18 6 11.7 1 7.5 7.4 7Z" />,
  slap: <path d="M4 9V6C4 4 6 4 6 6V4C6 2 8.5 2 8.5 4V3C8.5 1 11 1 11 3V4C11 2.5 13.5 2.5 13.5 4.5V10L15 8C16.5 7 18 8 17 10L14 16C13 18 11 19 9 19 6 19 4 17 4 14Z" />,
}
export const Glyph = ({ a }: { a: Ability }) => (
  <svg className="gw-glyph" viewBox="0 0 20 20" fill="currentColor" aria-hidden>
    {SIGN[a]}
  </svg>
)

export const KIND: Record<Exclude<Kind, 'guest'>, string> = {
  weather: 'Weather', clear: 'Weather', prosit: 'Song', watschn: 'Trouble', brotzeit: 'Snack', roast: 'Speech',
}

/** One card, as big as its box. `value`: worth right now, if that differs from what is printed. */
export function CardFace({ c, value, roasted }: { c: string; value?: number; roasted?: boolean }) {
  const d = card(c)
  const v = value ?? d.power
  return (
    <span className={`gw-face ${d.star && !roasted ? 'star' : ''} ${d.kind === 'guest' ? `r${d.rows.length > 1 ? 'x' : d.rows[0]}` : `k-${d.kind}`}`}>
      <Portrait c={c} />
      {d.kind === 'guest' && <b className={`gw-num ${v > d.power ? 'up' : v < d.power ? 'low' : ''}`}>{v}</b>}
      {d.ability && <Glyph a={d.ability} />}
      {roasted && <i className="gw-burnt" />}
    </span>
  )
}

export function label(c: string, value?: number): string {
  const d = card(c)
  if (d.kind !== 'guest') return `${t(d.name)}, ${lang === 'en' ? KIND[d.kind].toLowerCase() : t(KIND[d.kind])}`
  return [t(d.name), value ?? d.power, seats(d), d.star && t('Prominenz'), d.ability && t(ABILITY[d.ability].name)].filter((x) => x !== false && x !== undefined).join(', ')
}
const seats = (d: CardDef) => (d.rows.length > 1 ? t('{one} or {two}', { one: t(ROWS[d.rows[0]]), two: t(ROWS[d.rows[1]]) }) : t(ROWS[d.rows[0]]))

/** Where it sits and what kind of card it is, in one line. */
export function Where({ c }: { c: string }) {
  const d = card(c)
  return (
    <span className="gw-where">
      {d.star && <em>{t('Prominenz')}</em>}
      {d.kind === 'guest' ? (
        <span>
          {d.rows.map((r) => (
            <RowIcon key={r} r={r} />
          ))}
          {seats(d)}
        </span>
      ) : (
        <span>{t(KIND[d.kind])}</span>
      )}
      {d.ability && (
        <span>
          <Glyph a={d.ability} />
          {t(ABILITY[d.ability].name)}
        </span>
      )}
    </span>
  )
}

/** A strip of cards that slide under each other when it gets crowded. */
export function Strip({ cards, onPick, className = '', on, values, off }: {
  cards: readonly (Held | Unit)[]
  onPick?: (h: Held) => void
  className?: string
  /** Chosen card. */
  on?: number | null
  values?: number[]
  /** Can't be played now. */
  off?: (h: Held) => boolean
}) {
  return (
    <ul className={`gw-strip ${className}`}>
      {cards.map((h, i) => (
        <li key={h.k} className={`${on === h.k ? 'on' : ''} ${off?.(h) ? 'off' : ''}`} data-c={h.c}>
          <button onClick={() => onPick?.(h)} aria-label={label(h.c, values?.[i])} aria-pressed={on === undefined ? undefined : on === h.k}>
            <CardFace c={h.c} value={values?.[i]} roasted={(h as Unit).roasted} />
          </button>
        </li>
      ))}
    </ul>
  )
}

/** One card up close. */
export function CardSheet({ c, value, note, onClose }: { c: string; value?: number; note?: string; onClose: () => void }) {
  const d = card(c)
  const what = does(d)
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="gw-close" role="dialog" aria-modal="true" aria-label={t(d.name)} onClick={(e) => e.stopPropagation()}>
        <CardFace c={c} value={value} />
        <h3>{t(d.name)}</h3>
        <Where c={c} />
        {what && <p>{what}</p>}
        {note && <p>{note}</p>}
        <p className="gw-line">{t(d.line)}</p>
        <button className="btn small" onClick={onClose}>
          {t('Close')}
        </button>
      </div>
    </div>
  )
}

/** Everything a club brings. */
export function DeckSheet({ id, onClose, onCard }: { id: VereinId; onClose: () => void; onCard: (c: string) => void }) {
  const v = VEREIN[id]
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet gw-deck" role="dialog" aria-modal="true" aria-label={t('{club}, all cards', { club: t(v.name) })} onClick={(e) => e.stopPropagation()}>
        <header>
          <Crest id={id} size={44} />
          <h3>{t(v.name)}</h3>
        </header>
        <p>
          <b>{t('Always:')}</b> {t(v.power)}
        </p>
        <p>
          <b>{t('{leader}, once:', { leader: t(v.leader.name) })}</b> {t(v.leader.does)}
        </p>
        <ul>
          {Object.entries(v.deck).map(([c, n]) => (
            <li key={c}>
              <button onClick={() => onCard(c)} aria-label={n > 1 ? t('{n} times {card}', { n, card: label(c) }) : label(c)}>
                <CardFace c={c} />
                <span>{t(card(c).name)}</span>
                {n > 1 && <b>×{n}</b>}
              </button>
            </li>
          ))}
        </ul>
        <button className="btn primary" onClick={onClose}>
          {t('Close')}
        </button>
      </div>
    </div>
  )
}
