import { useState } from 'react'
import type { SkIntent, SkView } from '../../game/schafkopf/types'
import { t } from '../../lang'
import { LanguagePick } from '../../lang/Speaks'
import type { Session, Snapshot } from '../../net/session'
import { useWakeLock } from '../hooks'
import { Music } from '../music/Music'
import { Connecting, Status } from '../Room'
import { Sign, SIGN_ON_NIGHT } from './art'
import { MiniSlate, Note, Slate } from './Panels'
import { LegalLink } from '../Legal'
import { Rules } from './rules'
import { SkLobby } from './SkLobby'
import { SkTable } from './SkTable'
import { Wall } from './Wall'
import './schafkopf.css'

interface Props {
  code: string
  session: Session
  snap: Snapshot
  onLeave: () => void
}

export function SkRoom({ code, session, snap, onLeave }: Props) {
  const { status } = snap
  const view = snap.view?.game === 'schafkopf' ? (snap.view as SkView) : null
  const [sheet, setSheet] = useState<'leave' | 'rules' | null>(null)
  useWakeLock(true)
  const send = (i: SkIntent) => session.send(i)
  const hand = view?.hand ?? null
  const ready = view && status !== 'closed' && status !== 'full'

  return (
    <main className={`sk-screen ${hand ? `sk-phase-${hand.phase}` : 'sk-phase-lobby'}`}>
      <header className="sk-bar">
        <span className="sk-where">
          <span className="code-chip" aria-label={t('Room code {code}', { code })}>
            {code}
          </span>
          {hand && <span className="sk-game-no">{t('Game {n}', { n: hand.n })}</span>}
        </span>
        <Status status={status} />
        <span className="sk-bar-actions">
          <Music game="schafkopf" />
          <button className="link" onClick={() => setSheet('rules')}>
            {t('Rules')}
          </button>
          <button className="link" onClick={() => setSheet('leave')}>
            {t('Leave')}
          </button>
        </span>
      </header>

      <Wall slate={ready && view.handsPlayed > 0 ? <MiniSlate view={view} /> : undefined} />

      {!ready ? (
        <section className="sk-main sk-connecting">
          <Connecting code={code} status={status} onLeave={onLeave} art={<Sign palette={SIGN_ON_NIGHT} className="sk-connect-sign" />} />
        </section>
      ) : (
        <>
          <Slate view={view} />
          <section className="sk-main">
            {hand ? <SkTable view={view} hand={hand} send={send} /> : <SkLobby view={view} send={send} />}
          </section>
          {hand && <Note view={view} hand={hand} send={send} />}
        </>
      )}

      {sheet && (
        <div className="sheet-backdrop" onClick={() => setSheet(null)}>
          <div className="sheet sk-sheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            {sheet === 'rules' ? (
              <>
                <h3>{t('How Schafkopf works')}</h3>
                <Rules view={view} />
                <LanguagePick />
                <button className="btn primary" onClick={() => setSheet(null)}>
                  {t('Back to the table')}
                </button>
                <LegalLink className="on-sheet" />
              </>
            ) : (
              <>
                <h3>{t('Leave room {code}?', { code })}</h3>
                <p>
                  {session.isHost
                    ? t('You are the host. If you leave, the game ends for everyone.')
                    : t('You keep your seat and your cards. Come back with the same code.')}
                </p>
                <button className="btn primary" onClick={onLeave}>
                  {t(session.isHost ? 'Close the room' : 'Leave the room')}
                </button>
                <button className="btn ghost" onClick={() => setSheet(null)}>
                  {t('Stay')}
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </main>
  )
}
