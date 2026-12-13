import { useEffect, useState } from 'react'
import { canReachSignaling } from '../app/connect'
import type { Session } from '../net/session'
import { Mask, Scenery } from './art'
import { useHostNow, useOnline, useSnapshot, useWakeLock } from './hooks'
import { Lobby } from './Lobby'
import { Round } from './Round'

interface Props {
  code: string
  session: Session
  onLeave: () => void
}

export function Room({ code, session, onLeave }: Props) {
  const { view, status, clockOffset } = useSnapshot(session)
  const now = useHostNow(clockOffset)
  const [confirmLeave, setConfirmLeave] = useState(false)
  useWakeLock(true)

  const round = view?.round ?? null
  const phase = round?.phase ?? 'lobby'

  return (
    <main className={`screen room phase-${phase}`}>
      <Scenery moon={phase === 'lobby' ? 'small' : 'none'} hills={phase === 'lobby'} />
      <header className="topbar">
        <span className="code-chip" aria-label="Room code">
          {code}
        </span>
        <StatusPill status={status} isHost={session.isHost} />
        <button className="link" onClick={() => setConfirmLeave(true)}>
          Leave
        </button>
      </header>

      {!view || status === 'closed' || status === 'full' ? (
        <Connecting code={code} status={status} onLeave={onLeave} />
      ) : round ? (
        <Round view={view} round={round} now={now} send={(i) => session.send(i)} />
      ) : (
        <Lobby view={view} send={(i) => session.send(i)} />
      )}

      {confirmLeave && (
        <div className="sheet-backdrop" onClick={() => setConfirmLeave(false)}>
          <div className="sheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <h3>Leave room {code}?</h3>
            <p>
              {session.isHost
                ? 'You are the host. If you leave, the game ends for everyone.'
                : 'You can come back with the same code.'}
            </p>
            <button className="btn primary" onClick={onLeave}>
              {session.isHost ? 'Close the room' : 'Leave the room'}
            </button>
            <button className="btn ghost" onClick={() => setConfirmLeave(false)}>
              Stay
            </button>
          </div>
        </div>
      )}
    </main>
  )
}

function StatusPill({ status, isHost }: { status: string; isHost: boolean }) {
  const online = useOnline()
  if (!online) return <span className="status warn">no internet</span>
  if (status === 'closed') return <span className="status warn">closed</span>
  if (status === 'full') return <span className="status warn">full</span>
  if (status === 'connected') return <span className="status ok">{isHost ? 'hosting' : 'connected'}</span>
  return <span className="status warn">{status === 'reconnecting' ? 'reconnecting…' : 'connecting…'}</span>
}

function Connecting({ code, status, onLeave }: { code: string; status: string; onLeave: () => void }) {
  const [slow, setSlow] = useState(false)
  const [blocked, setBlocked] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setSlow(true), 8_000)
    const check = setInterval(() => setBlocked(!canReachSignaling()), 2_000)
    return () => (clearTimeout(t), clearInterval(check))
  }, [])

  if (status === 'full' || status === 'closed') {
    return (
      <div className="content center">
        <Mask face="hidden" size={120} />
        <h2>{status === 'full' ? 'This room is full' : 'The room was closed'}</h2>
        <p className="lede">
          {status === 'full'
            ? `Room ${code} already has the maximum number of players.`
            : 'The host closed the room. Thanks for playing.'}
        </p>
        <button className="btn primary" onClick={onLeave}>
          Back
        </button>
      </div>
    )
  }
  return (
    <div className="content center">
      <div className="searching">
        <Mask face="hidden" size={120} />
      </div>
      <h2>Finding room {code}…</h2>
      {slow && blocked ? (
        <p className="lede">
          This phone can't reach the online service that connects phones to each other. Check that you're online. Some
          public or work Wi‑Fi networks block it, so mobile data may work better.
        </p>
      ) : slow ? (
        <p className="lede">
          Still searching. Check the code and make sure the host still has the game open. It helps if everyone is on
          the same Wi‑Fi.
        </p>
      ) : (
        <p className="lede">Connecting to the other phones.</p>
      )}
      {slow && (
        <button className="btn ghost" onClick={onLeave}>
          Try another code
        </button>
      )}
    </div>
  )
}
