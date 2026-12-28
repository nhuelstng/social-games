// Pieces the screens of Wolpertinger share: the shutters you hold open, the houses you
// tap, and the host's row at the bottom.
import { type KeyboardEvent, type PointerEvent, type ReactNode, useEffect, useState } from 'react'
import type { Intent, Role, RoundView, View } from '../../game/wolpertinger/game'
import { listOf, t } from '../../lang'
import type { PartyScreen } from '../party/PartyRoom'
import { isHost } from '../party/kit'
import { Portrait, Shutter } from './art'
import { HOUSES, noteText, ROLES } from './roles'

export interface RoundProps extends PartyScreen<View, Intent> {
  r: RoundView
}

export const nameIn = (v: View, id: string | null | undefined): string =>
  v.players.find((p) => p.id === id)?.name ?? (id && v.round && Object.hasOwn(v.round.names, id) ? v.round.names[id] : t('Somebody'))

/** Open only while held down, so nobody reads along when the phone lies on the table. */
function useHold(onOpen?: () => void) {
  const [open, setOpen] = useState(false)
  const show = () => (setOpen(true), onOpen?.())
  const hide = () => setOpen(false)
  return {
    open,
    hold: {
      onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        show()
      },
      onPointerUp: hide,
      onPointerCancel: hide,
      onLostPointerCapture: hide,
      onKeyDown: (e: KeyboardEvent) => (e.key === ' ' || e.key === 'Enter') && !e.repeat && show(),
      onKeyUp: hide,
      onBlur: hide,
      onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault(),
    },
  }
}

export function Window({ role, open, className }: { role: Role | null; open: boolean; className?: string }) {
  return (
    <span className={`wp-window ${open ? 'open' : ''} ${className ?? ''}`}>
      <span className="wp-room">{open && role && <Portrait role={role} />}</span>
      <Shutter side="l" />
      <Shutter side="r" />
    </span>
  )
}

const packOf = (v: View, r: RoundView) => r.ids.filter((id) => id !== v.me && r.roles[id] === 'wolpi')

/** The big window on the first screen of a game. */
export function BigWindow({ view, r, onSeen }: { view: View; r: RoundView; onSeen: () => void }) {
  const { open, hold } = useHold(onSeen)
  const role = r.role!
  const pack = packOf(view, r)
  return (
    <button className="wp-big" {...hold} aria-label={t('Hold to see who you are')}>
      <Window role={role} open={open} />
      <span className="wp-big-text" aria-live="polite">
        {open ? (
          <>
            <span className="wp-role">{t('You are {role}', { role: t(ROLES[role].a) })}</span>
            <span className="wp-you">{t(ROLES[role].you)}</span>
            {role === 'wolpi' && (
              <span className="wp-you">
                <b>{t(pack.length ? 'With you: {names}.' : 'You are the only one.', { names: listOf(pack.map((id) => nameIn(view, id))) })}</b>
              </span>
            )}
          </>
        ) : (
          <>
            <span className="wp-role">{t('Hold the shutters open')}</span>
            <span className="wp-you">{t('Behind them is who you are. Don’t let anybody look over your shoulder.')}</span>
          </>
        )}
      </span>
    </button>
  )
}

/** The same thing small, at the bottom of every other screen, with what the nights told you. */
export function Peek({ view, r, label }: { view: View; r: RoundView; label?: string }) {
  const { open, hold } = useHold()
  if (!r.role) return null
  const ghost = r.status === 'ghost' && Object.keys(r.roles).length === r.ids.length
  const pack = packOf(view, r)
  const notes = [...r.notes].reverse()
  return (
    <>
      <button className={`wp-peek ${open ? 'open' : ''}`} {...hold}>
        <span className="wp-peek-shutters" aria-hidden>
          <i />
          <i />
        </span>
        {label ?? t(ghost ? 'Hold to see who is who' : 'Hold to check who you are')}
      </button>
      {open && (
        <div className="wp-secret" aria-live="polite">
          {ghost ? (
            <>
              <p className="wp-secret-title">{t('Ghosts know everything')}</p>
              <ul className="wp-who">
                {r.ids.map((id) => (
                  <li key={id} className={r.alive.includes(id) ? '' : 'gone'}>
                    <b>{nameIn(view, id)}</b> {t(ROLES[r.roles[id]].name)}
                    {r.pack && Object.hasOwn(r.pack, id) && <em> {t('points at {name}', { name: nameIn(view, r.pack[id]) })}</em>}
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <>
              <div className="wp-secret-head">
                <Window role={r.role} open />
                <div>
                  <p className="wp-secret-title">{t('You are {role}', { role: t(ROLES[r.role].a) })}</p>
                  {pack.length > 0 && <p>{t('With you: {names}.', { names: listOf(pack.map((id) => nameIn(view, id))) })}</p>}
                </div>
              </div>
              {notes.length ? (
                <ul className="wp-notes">
                  {notes.map((n, i) => (
                    <li key={i}>
                      <span>{t('Night {n}', { n: n.night })}</span> {noteText(n, (id) => nameIn(view, id))}
                    </li>
                  ))}
                </ul>
              ) : (
                <p>{t(ROLES[r.role].you)}</p>
              )}
            </>
          )}
        </div>
      )}
    </>
  )
}

/** One house per person. `sub` is the small line under the name. */
export function Houses({
  view, r, ids, sel, sub, badge, onPick, disabled, label,
}: {
  view: View
  r: RoundView
  ids: string[]
  sel: string | null | undefined
  sub?: (id: string) => ReactNode
  badge?: (id: string) => ReactNode
  onPick: (id: string) => void
  disabled?: boolean
  label: string
}) {
  return (
    <ul className={`wp-houses ${ids.length > 8 ? 'many' : ''}`} role="radiogroup" aria-label={label}>
      {ids.map((id) => {
        const me = id === view.me
        const mark = badge?.(id)
        return (
          <li key={id}>
            <button role="radio" aria-checked={sel === id} disabled={disabled || me} className={`wp-house ${sel === id ? 'sel' : ''}`} onClick={() => onPick(id)}>
              <span className="wp-gable" aria-hidden />
              <span className="wp-name">{nameIn(view, id)}</span>
              <span className="wp-sub">{(me ? t('your house') : sub?.(id)) || HOUSES[r.ids.indexOf(id) % HOUSES.length]}</span>
              {mark ? <span className="wp-badge">{mark}</span> : null}
            </button>
          </li>
        )
      })}
    </ul>
  )
}

/** Needs a second tap within three seconds, for things that hurt when they happen by accident. */
function Twice({ label, sure, onGo }: { label: string; sure: string; onGo: () => void }) {
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    if (!armed) return
    const timer = setTimeout(() => setArmed(false), 3000)
    return () => clearTimeout(timer)
  }, [armed])
  return (
    <button className={`btn ghost small ${armed ? 'wp-armed' : ''}`} onClick={() => (armed ? (setArmed(false), onGo()) : setArmed(true))}>
      {armed ? sure : label}
    </button>
  )
}

export function HostRow({ view, r, send, skip }: RoundProps & { skip?: string }) {
  if (!isHost(view)) return null
  return (
    <div className="wp-host">
      {skip && <Twice key={r.phase} label={skip} sure={t('Sure? Tap again')} onGo={() => send({ type: 'skip', phase: r.phase })} />}
      <Twice label={t('End the game')} sure={t('Tap again to end')} onGo={() => send({ type: 'lobby' })} />
    </div>
  )
}
