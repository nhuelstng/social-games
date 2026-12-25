import QRCode from 'qrcode'
import { useState } from 'react'
import { linkTo } from '../app/route'
import { MIN_PLAYERS } from '../game/imposter'
import type { Intent, PlayerView } from '../game/types'
import { about, CHOICES } from '../game/words'
import { Token } from './art'
import { useShare } from './share'

export function Lobby({ view, send }: { view: PlayerView; send: (i: Intent) => void }) {
  const isHost = view.me === view.hostId
  const online = view.players.filter((p) => p.connected).length
  const host = view.players.find((p) => p.id === view.hostId)
  const missing = Math.max(0, MIN_PLAYERS - online)

  return (
    <>
      <div className="content">
        <p className="label">Friends join with this code</p>
        <div className="room-code" aria-label={`Room code ${view.code.split('').join(' ')}`}>
          {view.code}
        </div>
        <Share code={view.code} />

        <ul className="slips">
          {view.players.map((p, i) => (
            <li key={p.id} className={`slip ${p.connected ? '' : 'offline'}`}>
              <Token index={i} />
              <span className="name">
                {p.name}
                {p.id === view.me && <span className="you"> (you)</span>}
              </span>
              <span className="meta">
                {p.id === view.hostId ? 'host' : !p.connected ? 'offline' : ''}
              </span>
              {isHost && p.id !== view.me && (
                <button className="kick" aria-label={`Remove ${p.name}`} onClick={() => send({ type: 'kick', target: p.id })}>
                  ×
                </button>
              )}
            </li>
          ))}
          {view.players.length < MIN_PLAYERS &&
            Array.from({ length: MIN_PLAYERS - view.players.length }, (_, i) => (
              <li key={`empty${i}`} className="slip empty">
                this chair is still free
              </li>
            ))}
        </ul>

        {isHost ? <HostSettings view={view} send={send} /> : <GameRules view={view} />}
      </div>

      <div className="actions">
        {isHost ? (
          <button className="btn primary" disabled={missing > 0} onClick={() => send({ type: 'start' })}>
            {missing > 0 ? `Need ${missing} more player${missing > 1 ? 's' : ''}` : 'Start round'}
          </button>
        ) : (
          <p className="waiting">Waiting for {host?.name ?? 'the host'} to start the round…</p>
        )}
      </div>
    </>
  )
}

export function Share({ code, game = 'imposter' }: { code: string; game?: string }) {
  const [qr, setQr] = useState<string | null>(null)
  const link = linkTo({ code, game })
  const [share, copied] = useShare({ title: 'Join my game', text: `Join my game: room ${code}`, url: link })

  const toggleQr = async () => {
    if (qr) return setQr(null)
    setQr(await QRCode.toDataURL(link, { margin: 1, width: 480, color: { dark: '#1a2233', light: '#efe6d2' } }))
  }

  return (
    <>
      <div className="share-row">
        <button className="btn small" onClick={share}>
          {copied ? 'Link copied' : 'Send invite'}
        </button>
        <button className="btn small ghost" onClick={toggleQr} aria-expanded={!!qr}>
          {qr ? 'Hide QR' : 'Show QR'}
        </button>
      </div>
      {qr && (
        <figure className="qr">
          <img src={qr} alt={`QR code to join room ${code}`} />
          <figcaption>Scan with your phone camera to join</figcaption>
        </figure>
      )}
    </>
  )
}

const MINUTES = [1, 2, 3, 5, 8]

function HostSettings({ view, send }: { view: PlayerView; send: (i: Intent) => void }) {
  const s = view.settings
  return (
    <section className="settings">
      <p className="label">Pick the secret word from</p>
      <div className="chips" role="radiogroup" aria-label="Category">
        {Object.keys(CHOICES).map((c) => (
          <button
            key={c}
            role="radio"
            aria-checked={s.category === c}
            className={`chip ${s.category === c ? 'on' : ''}`}
            onClick={() => send({ type: 'settings', settings: { category: c } })}
          >
            {c}
          </button>
        ))}
      </div>
      {about(s.category) && (
        <p className="about" aria-live="polite">
          {s.category}: {about(s.category)}.
        </p>
      )}
      <p className="label">Time for clues</p>
      <div className="chips" role="radiogroup" aria-label="Discussion time">
        {MINUTES.map((m) => (
          <button
            key={m}
            role="radio"
            aria-checked={s.discussSeconds === m * 60}
            className={`chip ${s.discussSeconds === m * 60 ? 'on' : ''}`}
            onClick={() => send({ type: 'settings', settings: { discussSeconds: m * 60 } })}
          >
            {m} min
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
        Everyone at the Stammtisch gets the same secret word, except one: the <em>Zuagroaste</em> only just moved here
        and sees nothing but the category. Take turns giving one clue each, then vote for whoever you think isn't from
        here. Category: <b>{view.settings.category}</b>
        {about(view.settings.category) && ` (${about(view.settings.category)})`}. Time for clues: <b>{Math.round(view.settings.discussSeconds / 60)} min</b>.
      </p>
    </section>
  )
}
