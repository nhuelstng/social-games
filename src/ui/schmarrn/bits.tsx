// Small pieces that several screens share.
import { type ReactNode, useState } from 'react'
import type { Cat, MatchView, SchmarrnView } from '../../game/schmarrn/game'
import { Token } from '../art'
import { formatClock } from '../hooks'
import { nameOf, seatOf } from '../party/kit'
import { Plum } from './art'

export const CAT: Record<Cat, { name: string; about: string; ask: string }> = {
  boarisch: { name: 'Boarisch', about: 'What does this dialect word mean?', ask: 'What does this word mean?' },
  wirklich: { name: "Des gibt's wirklich", about: 'Strange but true, with a hole in it.', ask: 'True story. What is missing?' },
  sprueche: { name: 'Sprüch', about: 'How does the old saying go on?', ask: 'A real saying. What is missing?' },
}

/** "+3" with the right number of plums is hard to read, so: number and one plum. */
export const Plums = ({ n }: { n: number }) => (
  <b className={`sm-plums ${n < 0 ? 'minus' : ''}`}>
    {n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0'} <Plum />
  </b>
)

/** The order slip with the question. `fill` puts the truth into the blank. */
export function Question({ m, fill, small = false, children }: { m: MatchView; fill?: string; small?: boolean; children?: ReactNode }) {
  const [before, after] = m.q.split('___')
  const long = m.q.length > 95
  return (
    <section className={`sm-order ${small ? 'small' : ''} ${long ? 'long' : ''}`}>
      <p className="sm-order-cat">
        <b>{CAT[m.cat].name}</b>
        {!fill && <span>{CAT[m.cat].ask}</span>}
        {m.double && <em>counts double</em>}
      </p>
      {m.cat === 'boarisch' ? (
        <h2 className="sm-q word-q" lang="bar">
          {m.q}
          {fill && <span className="sm-fill">{fill}</span>}
        </h2>
      ) : (
        <h2 className="sm-q">
          {before}
          {fill ? <span className="sm-fill">{fill}</span> : <span className="sm-gap" role="img" aria-label="blank" />}
          {after}
        </h2>
      )}
      {children}
    </section>
  )
}

/** An egg timer: the red wedge is what is left. */
export function EggTimer({ endsAt, total, now }: { endsAt: number | null; total: number; now: number }) {
  if (!endsAt) return null
  const left = Math.max(0, endsAt - now)
  const f = Math.min(1, left / total)
  const a = f * Math.PI * 2
  return (
    <div className={`sm-timer ${left < 10_000 ? 'urgent' : ''}`} role="timer" aria-label={`${Math.ceil(left / 1000)} seconds left`}>
      <svg viewBox="0 0 40 46" width="34" height="39" aria-hidden>
        <path d="M20 1c9 0 18 13 18 25a18 18 0 0 1-36 0C2 14 11 1 20 1z" fill="#2a5a9b" />
        <circle cx="20" cy="26" r="13.500" fill="#fffaf0" />
        {f > 0.995 ? (
          <circle cx="20" cy="26" r="11.500" fill="#c0392b" />
        ) : (
          <path d={`M20 26V14.500A11.500 11.500 0 ${a > Math.PI ? 1 : 0} 1 ${20 + 11.5 * Math.sin(a)} ${26 - 11.5 * Math.cos(a)}z`} fill="#c0392b" />
        )}
      </svg>
      <b>{formatClock(left)}</b>
    </div>
  )
}

/** Everybody's order slip on the rail: who is done, and whom we are waiting for. */
export function Rail({ view, m, busy, done }: { view: SchmarrnView; m: MatchView; busy: string; done: string }) {
  return (
    <ul className={`sm-rail ${m.ids.length === 4 ? 'four' : ''}`} aria-label="Who is done">
      {m.ids.map((id) => {
        const ok = m.done.includes(id)
        const here = view.players.find((p) => p.id === id)?.connected
        return (
          <li key={id} className={ok ? 'ok' : here ? '' : 'away'}>
            <Token index={seatOf(view, id)} />
            <b>{id === view.me ? 'You' : nameOf(view, id)}</b>
            <span>{ok ? done : here ? busy : 'offline'}</span>
          </li>
        )
      })}
    </ul>
  )
}

/** `plums`: what each of them has just earned. */
export const Names = ({ view, ids, plums }: { view: SchmarrnView; ids: string[]; plums?: number[] }) => (
  <>
    {ids.map((id, i) => (
      <span key={id} className={`sm-name ${id === view.me ? 'me' : ''}`}>
        <Token index={seatOf(view, id)} />
        {id === view.me ? 'You' : nameOf(view, id)}
        {!!plums?.[i] && <Plums n={plums[i]} />}
      </span>
    ))}
  </>
)

/** "Anna, Ben and you" */
export function listed(view: SchmarrnView, ids: string[]): string {
  const names = [...ids].sort((a, b) => Number(a === view.me) - Number(b === view.me)).map((id) => (id === view.me ? 'you' : nameOf(view, id)))
  return names.length < 2 ? (names[0] ?? 'nobody') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`
}

/** For the host: asks back, so that nobody ends a phase with the thumb by accident. */
export function Careful({ label, sure, onYes }: { label: string; sure: string; onYes: () => void }) {
  const [asked, setAsked] = useState(false)
  return asked ? (
    <span className="sm-careful">
      <button className="link" onClick={() => (setAsked(false), onYes())}>
        {sure}
      </button>
      <button className="link" onClick={() => setAsked(false)}>
        No
      </button>
    </span>
  ) : (
    <button className="link sm-careful" onClick={() => setAsked(true)}>
      {label}
    </button>
  )
}
