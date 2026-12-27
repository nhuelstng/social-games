// Pieces the party games are put together from.
import type { ReactNode } from 'react'
import { LanguagePick } from '../../lang/Speaks'
import { t } from '../../lang'
import type { PartyView, PlayerId } from '../../game/party/party'
import { Dial, Token } from '../art'
import { formatClock } from '../hooks'
import { Share } from '../Lobby'

export const isHost = (v: PartyView) => v.me === v.hostId
export const nameOf = (v: PartyView, id: PlayerId | null | undefined) => v.players.find((p) => p.id === id)?.name ?? t('Someone')
export const seatOf = (v: PartyView, id: PlayerId) => Math.max(0, v.players.findIndex((p) => p.id === id))

/** Code, invite, players. `children` is the place for settings or a summary of the rules. */
export function PartyLobby({
  view, min, send, start, children,
}: {
  view: PartyView
  min: number
  send: (i: { type: 'kick'; target: PlayerId } | { type: 'start' }) => void
  /** Text on the start button. */
  start: string
  children?: ReactNode
}) {
  const host = isHost(view)
  const missing = Math.max(0, min - view.players.filter((p) => p.connected).length)
  return (
    <>
      <div className="content">
        <p className="label">{t('Friends join with this code')}</p>
        <div className="room-code" aria-label={t('Room code {code}', { code: view.code.split('').join(' ') })}>
          {view.code}
        </div>
        <Share code={view.code} game={view.game} />
        <ul className="slips">
          {view.players.map((p, i) => (
            <li key={p.id} className={`slip ${p.connected ? '' : 'offline'}`}>
              <Token index={i} />
              <span className="name">
                {p.name}
                {p.id === view.me && <span className="you"> ({t('you')})</span>}
              </span>
              <span className="meta">{p.id === view.hostId ? t('host') : p.connected ? '' : t('offline')}</span>
              {host && p.id !== view.me && (
                <button className="kick" aria-label={t('Remove {name}', { name: p.name })} onClick={() => send({ type: 'kick', target: p.id })}>
                  ×
                </button>
              )}
            </li>
          ))}
          {Array.from({ length: Math.max(0, min - view.players.length) }, (_, i) => (
            <li key={`empty${i}`} className="slip empty">
              {t('waiting for a player…')}
            </li>
          ))}
        </ul>
        {children && <section className="settings">{children}</section>}
        <LanguagePick />
      </div>
      <div className="actions">
        {host ? (
          <button className="btn primary" disabled={missing > 0} onClick={() => send({ type: 'start' })}>
            {missing > 0 ? t(missing > 1 ? 'Need {n} more players' : 'Need {n} more player', { n: missing }) : start}
          </button>
        ) : (
          <p className="waiting">{t('Waiting for {name} to start…', { name: nameOf(view, view.hostId) })}</p>
        )}
      </div>
    </>
  )
}

/** One setting as a row of chips. Guests see the choice but can't change it. */
export function Choice<T extends string | number | boolean>({
  label, value, options, onPick, disabled,
}: {
  label: string
  value: T
  options: readonly (readonly [T, string])[]
  onPick: (v: T) => void
  disabled?: boolean
}) {
  return (
    <>
      <p className="label">{label}</p>
      <div className="chips" role="radiogroup" aria-label={label}>
        {options.map(([v, text]) => (
          <button
            key={String(v)}
            role="radio"
            aria-checked={v === value}
            className={`chip ${v === value ? 'on' : ''}`}
            disabled={disabled}
            onClick={() => onPick(v)}
          >
            {text}
          </button>
        ))}
      </div>
    </>
  )
}

export function Timer({ endsAt, total, now }: { endsAt: number | null; total: number; now: number }) {
  if (!endsAt) return null
  const left = endsAt - now
  return (
    <div className={`timer ${left < 10_000 ? 'urgent' : ''}`} role="timer" aria-label={t('{n} seconds left', { n: Math.max(0, Math.ceil(left / 1000)) })}>
      <Dial fraction={left / total} />
      <b>{formatClock(left)}</b>
    </div>
  )
}

/** Players by points, best first. `note` adds a word per player, e.g. "+200". */
export function Scores({ view, scores, note }: { view: PartyView; scores: Record<PlayerId, number>; note?: (id: PlayerId) => ReactNode }) {
  const ranking = [...view.players].sort((a, b) => (scores[b.id] ?? 0) - (scores[a.id] ?? 0))
  return (
    <ul className="slips scores">
      {ranking.map((p) => (
        <li key={p.id} className={`slip ${p.connected ? '' : 'offline'}`}>
          <Token index={seatOf(view, p.id)} />
          <span className="name">
            {p.name}
            {p.id === view.me && <span className="you"> ({t('you')})</span>}
          </span>
          <span className="meta">{note?.(p.id)}</span>
          <span className="pts">{scores[p.id] ?? 0}</span>
        </li>
      ))}
    </ul>
  )
}
