import QRCode from 'qrcode'
import { useContext, useState } from 'react'
import { LanguagePick } from '../lang/Speaks'
import { t } from '../lang'
import { rich } from '../lang/rich'
import { linkTo } from '../app/route'
import { MIN_PLAYERS } from '../game/imposter'
import type { Intent, PlayerView } from '../game/types'
import { about, CHOICES } from '../game/words'
import { Token } from './art'
import { InRoom } from './Room'
import { useShare } from './share'

export function Lobby({ view, send }: { view: PlayerView; send: (i: Intent) => void }) {
  const isHost = view.me === view.hostId
  const online = view.players.filter((p) => p.connected).length
  const host = view.players.find((p) => p.id === view.hostId)
  const missing = Math.max(0, MIN_PLAYERS - online)

  return (
    <>
      <div className="content">
        <p className="label">{t('Friends join with this code')}</p>
        <div className="room-code" aria-label={t('Room code {code}', { code: view.code.split('').join(' ') })}>
          {view.code}
        </div>
        <Share code={view.code} />

        <ul className="slips">
          {view.players.map((p, i) => (
            <li key={p.id} className={`slip ${p.connected ? '' : 'offline'}`}>
              <Token index={i} />
              <span className="name">
                {p.name}
                {p.id === view.me && <span className="you"> ({t('you')})</span>}
              </span>
              <span className="meta">
                {p.id === view.hostId ? t('host') : !p.connected ? t('offline') : ''}
              </span>
              {isHost && p.id !== view.me && (
                <button className="kick" aria-label={t('Remove {name}', { name: p.name })} onClick={() => send({ type: 'kick', target: p.id })}>
                  ×
                </button>
              )}
            </li>
          ))}
          {view.players.length < MIN_PLAYERS &&
            Array.from({ length: MIN_PLAYERS - view.players.length }, (_, i) => (
              <li key={`empty${i}`} className="slip empty">
                {t('this chair is still free')}
              </li>
            ))}
        </ul>

        {isHost ? <HostSettings view={view} send={send} /> : <GameRules view={view} />}
        <LanguagePick />
      </div>

      <div className="actions">
        {isHost ? (
          <button className="btn primary" disabled={missing > 0} onClick={() => send({ type: 'start' })}>
            {missing > 0 ? t(missing > 1 ? 'Need {n} more players' : 'Need {n} more player', { n: missing }) : t('Start round')}
          </button>
        ) : (
          <p className="waiting">{t('Waiting for {name} to start the round…', { name: host?.name ?? t('the host') })}</p>
        )}
      </div>
    </>
  )
}

export function Share({ code, game = 'imposter' }: { code: string; game?: string }) {
  const [qr, setQr] = useState<string | null>(null)
  const room = useContext(InRoom)
  const link = linkTo({ code, game, host: room?.snap.view?.hostId })
  const [share, copied] = useShare({ title: t('Join my game'), text: t('Join my game: room {code}', { code }), url: link })

  const toggleQr = async () => {
    if (qr) return setQr(null)
    setQr(await QRCode.toDataURL(link, { margin: 1, width: 480, color: { dark: '#1a2233', light: '#efe6d2' } }))
  }

  return (
    <>
      <div className="share-row">
        <button className="btn small" onClick={share}>
          {t(copied ? 'Link copied' : 'Send invite')}
        </button>
        <button className="btn small ghost" onClick={toggleQr} aria-expanded={!!qr}>
          {t(qr ? 'Hide QR' : 'Show QR')}
        </button>
      </div>
      {qr && (
        <figure className="qr">
          <img src={qr} alt={t('QR code to join room {code}', { code })} />
          <figcaption>{t('Scan with your phone camera to join')}</figcaption>
        </figure>
      )}
      <Door />
    </>
  )
}

/** Host only: nobody new comes in any more, and whoever was removed by mistake can come back. */
function Door() {
  const room = useContext(InRoom), door = room?.snap.door
  if (!room || !door) return null
  const { locked, removed } = door
  return (
    <div className="door">
      <button className="link" role="switch" aria-checked={locked} onClick={() => room.session.setDoor?.({ locked: !locked })}>
        {t(locked ? 'Locked. Let new people in again' : 'Lock the room for new people')}
      </button>
      {removed.length > 0 && (
        <button className="link" onClick={() => room.session.setDoor?.({ removed: [] })}>
          {t('Let removed people back in')}
        </button>
      )}
    </div>
  )
}

const MINUTES = [1, 2, 3, 5, 8]

function HostSettings({ view, send }: { view: PlayerView; send: (i: Intent) => void }) {
  const s = view.settings
  return (
    <section className="settings">
      <p className="label">{t('Pick the secret word from')}</p>
      <div className="chips" role="radiogroup" aria-label={t('Category')}>
        {Object.keys(CHOICES).map((c) => (
          <button
            key={c}
            role="radio"
            aria-checked={s.category === c}
            className={`chip ${s.category === c ? 'on' : ''}`}
            onClick={() => send({ type: 'settings', settings: { category: c } })}
          >
            {t(c)}
          </button>
        ))}
      </div>
      {about(s.category) && (
        <p className="about" aria-live="polite">
          {t(s.category)}: {t(about(s.category)!)}.
        </p>
      )}
      <p className="label">{t('Time for clues')}</p>
      <div className="chips" role="radiogroup" aria-label={t('Time for clues')}>
        {MINUTES.map((m) => (
          <button
            key={m}
            role="radio"
            aria-checked={s.discussSeconds === m * 60}
            className={`chip ${s.discussSeconds === m * 60 ? 'on' : ''}`}
            onClick={() => send({ type: 'settings', settings: { discussSeconds: m * 60 } })}
          >
            {t('{n} min', { n: m })}
          </button>
        ))}
      </div>
    </section>
  )
}

function GameRules({ view }: { view: PlayerView }) {
  return (
    <section className="rules">
      <p>
        {rich('Everyone at the Stammtisch gets the same secret word, except one: the <em>Zuagroaste</em> only just moved here and sees nothing but the category. Take turns giving one clue each, then vote for whoever you think isn’t from here.')}{' '}
        {rich('Category: <b>{category}</b>. Time for clues: <b>{n} min</b>.', {
          category: t(view.settings.category) + (about(view.settings.category) ? ` (${t(about(view.settings.category)!)})` : ''),
          n: Math.round(view.settings.discussSeconds / 60),
        })}
      </p>
    </section>
  )
}
