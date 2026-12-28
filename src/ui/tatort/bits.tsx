// Pieces that turn up on several screens: beer mats, faces with names, the clock.
import { type ReactNode, useEffect, useState, useSyncExternalStore } from 'react'
import { t } from '../../lang'
import type { Laid, MatchView } from '../../game/tatort/game'
import type { Cat, Clue } from '../../game/tatort/logic'
import { formatClock } from '../hooks'
import { Face } from './faces'
import { DeedIcon, PlaceIcon, QuarrelIcon, ThingIcon, TraitIcon } from './icons'
import { type Book, marksOf } from './notes'
import { at, excuse, fact, personOf, placeOf, quarrelOf, story, thingOf, upper } from './say'

export const catName = (c: Cat) => t(c === 's' ? 'Who' : c === 'p' ? 'Where' : c === 't' ? 'With what' : 'Why')
export const nameIn = (m: MatchView, seat: number) => m.seats[seat]?.name ?? t('Someone')
export const spots = (m: MatchView) => m.cast.map((_, i) => i)

/** What an entry of one of the four lists is called. */
export function label(m: MatchView, cat: Cat, x: number): string {
  return cat === 's' ? personOf(m, x).name : cat === 'p' ? upper(t(placeOf(m, x).name)) : cat === 't' ? upper(t(thingOf(m, x).name)) : t(quarrelOf(m, x).short)
}

export function Icon({ m, cat, x, size = 36 }: { m: MatchView; cat: Cat; x: number; size?: number }) {
  if (cat === 's') return <Face who={m.cast[x]} size={size} />
  if (cat === 'p') return <PlaceIcon id={m.places[x]} size={size} />
  if (cat === 't') return <ThingIcon id={m.things[x]} size={size} />
  return <QuarrelIcon size={size} />
}

function pictures(m: MatchView, c: Clue): ReactNode[] {
  const icon = (cat: Cat, x: number) => <Icon key={`${cat}${x}`} m={m} cat={cat} x={x} size={44} />
  const deed = <DeedIcon key="deed" size={44} />
  switch (c.k) {
    case 'link':
      return [icon(c.a, c.x), icon(c.b, c.y)]
    case 'trait':
      return [icon(c.a, c.x), <TraitIcon key="t" trait={c.trait} size={40} />]
    case 'pair':
      return [icon('s', c.s[0]), icon('s', c.s[1]), icon(c.a, c.x)]
    case 'not':
      return [deed, icon(c.a, c.x)]
    case 'few':
      return c.xs.map((x) => icon(c.a, x))
    case 'who':
      return [deed, <TraitIcon key="t" trait={c.trait} size={40} />]
  }
}
/** Does it say that something is not so? Then the pictures get a line through them. */
const negative = (c: Clue) => ('no' in c && c.no) || c.k === 'not'

/** A clue on a beer mat. `short` leaves out how somebody came to know it. */
export function Mat({ m, card, book, from, children }: { m: MatchView; card: Laid; book?: Book; from?: ReactNode; children?: ReactNode }) {
  const noted = book?.noted.includes(`m${card.id}`)
  return (
    <li className={`tt-mat t${card.id % 5}`}>
      <span className={`tt-pics ${negative(card.c) ? 'no' : ''}`} aria-hidden>
        {pictures(m, card.c)}
      </span>
      <p className="tt-tale">{story(m, card.c, card.at !== undefined)}</p>
      <p className="tt-fact">{fact(m, card.c)}</p>
      {from && children && <p className="tt-from">{from}</p>}
      {(book || children || from) && (
        <div className="tt-mat-do">
          {from && !children && <p className="tt-from">{from}</p>}
          {children}
          {book && (
            <button className="tt-small" disabled={noted} onClick={() => book.note(`m${card.id}`, marksOf(card.c, m.cast))}>
              {t(noted ? 'In your notebook' : 'Note it')}
            </button>
          )}
        </div>
      )}
    </li>
  )
}

/** Where somebody says they were. */
export function Alibi({ m, seat, book }: { m: MatchView; seat: number; book?: Book }) {
  const said = m.seats[seat].said
  if (said === null) return null
  const id = `a${seat}`
  const noted = book?.noted.includes(id)
  const clash = m.seats.some((x, i) => i !== seat && x.said === said)
  return (
    <li className={`tt-alibi ${clash ? 'clash' : ''}`}>
      <Face who={m.cast[seat]} size={52} />
      <div>
        <p>
          <b>{personOf(m, seat).name}</b> <span className="tt-who">{nameIn(m, seat)}</span>
        </p>
        <p className="tt-speech">
          {t('“I was {at}. {excuse}”', { at: at(m, said), excuse: excuse(m, seat, said) })}
        </p>
        {clash && <p className="tt-clash">{t('Two people say this. Only one can have been there.')}</p>}
        {book && seat !== m.seat && (
          <button className="tt-small" disabled={noted} onClick={() => book.note(id, { [`s${seat}p${said}`]: 2 })}>
            {t(noted ? 'In your notebook' : 'I believe it, note it')}
          </button>
        )}
      </div>
      <PlaceIcon id={m.places[said]} size={36} />
    </li>
  )
}

export function Clock({ endsAt, now }: { endsAt: number | null; now: number }) {
  if (!endsAt) return null
  const left = endsAt - now
  return (
    <span className={`tt-clock ${left < 20_000 ? 'urgent' : ''}`} role="timer" aria-label={t('{n} seconds left', { n: Math.max(0, Math.ceil(left / 1000)) })}>
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden>
        <path fill="currentColor" d="M10 1 h4 v3 h-4z" />
        <circle cx="12" cy="14" r="8.5" fill="none" stroke="currentColor" strokeWidth="2.4" />
        <path fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" d="M12 14 V9.5" />
      </svg>
      {formatClock(left)}
    </span>
  )
}

/** For what concerns everybody and can't be taken back: asks once more, in the same place. */
export function Careful({ label, sure, onYes, className = 'btn ghost small' }: { label: string; sure: string; onYes: () => void; className?: string }) {
  const [asking, setAsking] = useState(false)
  useEffect(() => {
    if (!asking) return
    const timer = setTimeout(() => setAsking(false), 5000)
    return () => clearTimeout(timer)
  }, [asking])
  return asking ? (
    <button className="btn secondary small" onClick={() => (setAsking(false), onYes())}>
      {sure}
    </button>
  ) : (
    <button className={className} onClick={() => setAsking(true)}>
      {label}
    </button>
  )
}

/** All suspects in a row. Tap one to see what is known. */
export function Suspects({ m, onOpen, done }: { m: MatchView; onOpen: (s: number) => void; done?: number[] }) {
  return (
    <ul className="tt-people" style={{ '--n': m.cast.length } as React.CSSProperties}>
      {spots(m).map((s) => (
        <li key={s}>
          <button onClick={() => onOpen(s)} aria-label={m.seats[s] ? t('{who}, played by {name}', { who: t(personOf(m, s).full), name: m.seats[s].name }) : t('{who}, played by nobody', { who: t(personOf(m, s).full) })}>
            <Face who={m.cast[s]} size={64} className={m.seats[s] && !m.seats[s].left ? '' : 'away'} />
            {done?.includes(s) && <i className="tt-tick">✓</i>}
            <b>{personOf(m, s).name}</b>
            <span>{m.seats[s] ? (s === m.seat ? t('you') : m.seats[s].gone ? t('gone') : m.seats[s].name) : t('not here')}</span>
          </button>
        </li>
      ))}
    </ul>
  )
}

const WIDE = '(min-width: 1080px)'
/** Is there room for everything at once? */
export function useWide(): boolean {
  return useSyncExternalStore(
    (cb) => {
      const q = matchMedia(WIDE)
      q.addEventListener('change', cb)
      return () => q.removeEventListener('change', cb)
    },
    () => matchMedia(WIDE).matches,
  )
}
