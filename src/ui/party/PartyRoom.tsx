// The frame around every party game: top bar, connection trouble, rules, leaving.
import { type ReactNode, useState } from 'react'
import type { PartyIntent, PartyView } from '../../game/party/party'
import { useHostNow, useWakeLock } from '../hooks'
import { Music } from '../music/Music'
import { Connecting, type GameRoomProps, LeaveSheet, Status } from '../Room'
import './party.css'

export interface PartyScreen<V, I> {
  view: V
  /** The host's clock, for `endsAt`. Refreshes four times a second. */
  now: number
  send: (i: I) => void
}

interface Props<V, I> extends GameRoomProps {
  game: string
  /** Class on the screen, e.g. to set the palette. Gets the phase from you if you need it. */
  className?: string | ((view: V | null) => string)
  /** Drawn behind everything. */
  backdrop?: ReactNode | ((view: V | null) => ReactNode)
  /** Short text next to the room code once a round runs, e.g. "round 2". */
  where?: (view: V) => string | null
  /** Shown while looking for the room. */
  art?: ReactNode
  /** The rules, for the "Rules" sheet. */
  rules: ReactNode
  children: (screen: PartyScreen<V, I>) => ReactNode
}

export function PartyRoom<V extends PartyView, I extends PartyIntent>({
  code, session, snap, onLeave, game, className, backdrop, where, art, rules, children,
}: Props<V, I>) {
  const view = snap.view?.game === game ? (snap.view as V) : null
  const now = useHostNow(snap.clockOffset)
  const [sheet, setSheet] = useState<'leave' | 'rules' | null>(null)
  useWakeLock(true)
  const lost = snap.status === 'closed' || snap.status === 'full'
  const place = view && where?.(view)

  return (
    <main className={`screen room party ${typeof className === 'function' ? className(view) : (className ?? '')}`}>
      {typeof backdrop === 'function' ? backdrop(view) : backdrop}
      <header className="topbar">
        {place && (
          <span className="where">
            <span className="code-chip" aria-label={`Room code ${code}`}>
              {code}
            </span>{' '}
            {place}
          </span>
        )}
        <Status status={snap.status} />
        <span className="pt-bar-actions">
          <Music game={game} />
          <button className="link" onClick={() => setSheet('rules')}>
            Rules
          </button>
          <button className="link" onClick={() => setSheet('leave')}>
            Leave
          </button>
        </span>
      </header>

      {!view || lost ? (
        <Connecting code={code} status={snap.status} onLeave={onLeave} art={art} />
      ) : (
        children({ view, now, send: (i) => session.send(i) })
      )}

      {sheet === 'leave' && (
        <LeaveSheet code={code} isHost={session.isHost} onLeave={onLeave} onStay={() => setSheet(null)} />
      )}
      {sheet === 'rules' && (
        <div className="sheet-backdrop" onClick={() => setSheet(null)}>
          <div className="sheet pt-rules" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <h3>How to play</h3>
            {rules}
            <button className="btn primary" onClick={() => setSheet(null)}>
              Got it
            </button>
          </div>
        </div>
      )}
    </main>
  )
}
