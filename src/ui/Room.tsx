import { createContext, lazy, type ReactNode, Suspense, useEffect, useState } from 'react'
import { t } from '../lang'
import { canReachSignaling, connectionDetails } from '../app/connect'
import { Speaks } from '../lang/Speaks'
import type { GameId } from '../game/registry'
import type { Intent, PlayerView } from '../game/types'
import { isOut, type Session, type Snapshot } from '../net/session'
import { AgeNote } from './Age'
import { Mask, Scenery } from './art'
import { useHostNow, useOnline, useSnapshot, useWakeLock } from './hooks'
import { Rules as ImposterRules } from './imposter/rules'
import { Lobby } from './Lobby'
import { Music } from './music/Music'
import { partyUi } from './party'
import { Round } from './Round'
import { RulesSheet } from './Rules'
import { SkRoom } from './schafkopf/SkRoom'

// three.js only travels to phones that open a kart room.
const KartRoom = lazy(() => import('./kart/KartRoom'))

interface Props {
  code: string
  game: GameId | null
  session: Session
  onLeave: () => void
}

/** The room around whatever is shown, for the invite and the lock on the door (`Share`). */
export const InRoom = createContext<{ session: Session; snap: Snapshot } | null>(null)

export function Room(props: Props) {
  const snap = useSnapshot(props.session)
  return (
    <Speaks game={snap.view?.game ?? props.game}>
      <InRoom value={{ session: props.session, snap }}>
        <GameRoom {...props} snap={snap} />
      </InRoom>
      <AgeNote id={snap.view?.game ?? props.game} />
    </Speaks>
  )
}

function GameRoom({ code, game, session, snap, onLeave }: Props & { snap: Snapshot }) {
  // The view says which game the host runs; before it arrives, trust the link.
  const g = snap.view?.game ?? game
  if (g === 'schafkopf') return <SkRoom code={code} session={session} snap={snap} onLeave={onLeave} />
  // Races send positions many times a second, which only a direct connection can carry.
  const slow = snap.detour && (g === 'kart' || g === 'wiesn') && <NoFastLane />
  if (g === 'kart')
    return (
      <Suspense fallback={<main className="kt-loading-room">{t('Bringing out the cows…')}</main>}>
        <KartRoom code={code} session={session} snap={snap} onLeave={onLeave} />
        {slow}
      </Suspense>
    )
  const party = partyUi(g)
  if (party)
    return (
      <Suspense fallback={<main className={`screen ${party.homeClass}`} />}>
        <party.Room code={code} session={session} snap={snap} onLeave={onLeave} />
        {slow}
      </Suspense>
    )
  return <ImposterRoom code={code} session={session} snap={snap} onLeave={onLeave} />
}

/** Copies what happened while connecting, to send to whoever can make sense of it. */
function CopyDetails({ status, detour }: { status: string; detour?: boolean }) {
  const [copied, setCopied] = useState(false)
  const [text, setText] = useState('')
  const copy = async () => {
    const details = connectionDetails(status, detour)
    try {
      await navigator.clipboard.writeText(details)
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    } catch {
      setText(details) // no clipboard here: show it, ready to be copied by hand
    }
  }
  return (
    <>
      <button className="link copy-details" onClick={copy}>
        <span aria-live="polite">{t(copied ? 'Copied' : 'Copy connection details')}</span>
      </button>
      {text && <textarea className="details-text" aria-label={t('Connection details')} readOnly rows={6} value={text} onFocus={(e) => e.target.select()} />}
    </>
  )
}

function NoFastLane() {
  return (
    <div className="no-fast-lane" role="alert">
      {t('No direct connection to the host, and this game needs one. Turn off any VPN, or connect both devices to the same phone hotspot. The card and party games work without.')}{' '}
      <CopyDetails status="connected" detour />
    </div>
  )
}

export interface GameRoomProps {
  code: string
  session: Session
  snap: Snapshot
  onLeave: () => void
}

function ImposterRoom({ code, session, snap, onLeave }: GameRoomProps) {
  const { status, clockOffset } = snap
  const view = snap.view?.game === 'imposter' ? (snap.view as PlayerView) : null
  const now = useHostNow(clockOffset)
  const send = (i: Intent) => session.send(i)
  const [sheet, setSheet] = useState<'leave' | 'rules' | null>(null)
  useWakeLock(true)

  const round = view?.round ?? null
  const phase = round?.phase ?? 'lobby'

  return (
    <main className={`screen room zg-room phase-${phase}`}>
      <Scenery moon={phase === 'lobby' ? 'small' : 'none'} hills={phase === 'lobby'} />
      <header className="topbar">
        {round && (
          <span className="where">
            <span className="code-chip" aria-label={t('Room code {code}', { code })}>
              {code}
            </span>{' '}
            {t('round {n}', { n: round.n })}
          </span>
        )}
        <Status status={status} />
        <span className="zg-bar-actions">
          <Music game="imposter" />
          <button className="link" onClick={() => setSheet('rules')}>
            {t('Rules')}
          </button>
          <button className="link" onClick={() => setSheet('leave')}>
            {t('Leave')}
          </button>
        </span>
      </header>

      {!view || isOut(status) ? (
        <Connecting code={code} status={status} onLeave={onLeave} />
      ) : round ? (
        <Round view={view} round={round} now={now} send={send} />
      ) : (
        <Lobby view={view} send={send} />
      )}

      {sheet === 'leave' && (
        <LeaveSheet code={code} isHost={session.isHost} onLeave={onLeave} onStay={() => setSheet(null)} />
      )}
      {sheet === 'rules' && (
        <RulesSheet onClose={() => setSheet(null)}>
          <ImposterRules />
        </RulesSheet>
      )}
    </main>
  )
}

export function LeaveSheet({ code, isHost, onLeave, onStay }: { code: string; isHost: boolean; onLeave: () => void; onStay: () => void }) {
  return (
    <div className="sheet-backdrop" onClick={onStay}>
      <div className="sheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <h3>{t('Leave room {code}?', { code })}</h3>
        <p>
          {t(isHost ? 'You are the host. If you leave, the game ends for everyone.' : 'You can come back with the same code.')}
        </p>
        <button className="btn primary" onClick={onLeave}>
          {t(isHost ? 'Close the room' : 'Leave the room')}
        </button>
        <button className="btn ghost" onClick={onStay}>
          {t('Stay')}
        </button>
      </div>
    </div>
  )
}

/** Why somebody can't come in. For `content/core.ts` as well. */
export const OUT = {
  full: { short: 'Room full', title: 'This room is full', text: 'Room {code} already has the maximum number of players.' },
  locked: { short: 'Room locked', title: 'This room is locked', text: 'The host of room {code} isn’t letting anybody new in. Ask them to unlock it, then try again.' },
  removed: { short: 'Removed', title: 'You’re out of this room', text: 'The host of room {code} removed you. Only they can let you back in.' },
}

/** Says nothing while the connection is fine; only problems are worth the space. */
export function Status({ status }: { status: string }) {
  const online = useOnline()
  const problem = !online
    ? 'No internet'
    : status === 'closed'
      ? 'Room closed'
      : isOut(status)
        ? OUT[status as keyof typeof OUT].short
        : status === 'connected'
          ? null
          : status === 'reconnecting'
            ? 'Reconnecting…'
            : 'Connecting…'
  return problem ? (
    <span className="status" role="status">
      {t(problem)}
    </span>
  ) : null
}

export function Connecting({
  code,
  status,
  onLeave,
  art = <Mask face="hidden" size={120} />,
}: {
  code: string
  status: string
  onLeave: () => void
  art?: ReactNode
}) {
  const [slow, setSlow] = useState(false)
  const [blocked, setBlocked] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setSlow(true), 8_000)
    const check = setInterval(() => setBlocked(!canReachSignaling()), 2_000)
    return () => (clearTimeout(t), clearInterval(check))
  }, [])

  if (isOut(status)) {
    const why = status === 'closed' ? null : OUT[status as keyof typeof OUT]
    return (
      <div className="content center">
        {art}
        <h2>{t(why?.title ?? 'The room was closed')}</h2>
        <p className="lede">
          {why
            ? t(why.text, { code })
            : t('The host closed the room. Thanks for playing.')}
        </p>
        <button className="btn primary" onClick={onLeave}>
          {t('Back')}
        </button>
      </div>
    )
  }
  return (
    <div className="content center">
      <div className="searching">{art}</div>
      <h2>{t('Finding room {code}…', { code })}</h2>
      {slow && blocked ? (
        <p className="lede">
          {t('This phone can’t reach the online service that connects phones to each other. Check that you’re online. Some public or work Wi-Fi networks block it, so mobile data may work better.')}
        </p>
      ) : slow ? (
        <p className="lede">
          {t('Still searching. Check the code and make sure the host has the game open on their screen, not in the background.')}
        </p>
      ) : (
        <p className="lede">{t('Connecting to the other phones.')}</p>
      )}
      {slow && (
        <button className="btn ghost" onClick={onLeave}>
          {t('Try another code')}
        </button>
      )}
      {slow && <CopyDetails status={status} />}
    </div>
  )
}
