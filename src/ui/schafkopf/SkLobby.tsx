import { SEATS, TARIFFS } from '../../game/schafkopf/schafkopf'
import type { SkIntent, SkSettings, SkView } from '../../game/schafkopf/types'
import { Token } from '../art'
import { Share } from '../Lobby'

export function SkLobby({ view, send }: { view: SkView; send: (i: SkIntent) => void }) {
  const isHost = view.me === view.hostId
  const host = view.players.find((p) => p.id === view.hostId)
  const online = view.players.filter((p) => p.connected).length
  const missing = SEATS - view.players.length
  const offline = view.players.length - online
  const move = (i: number, d: -1 | 1) => {
    const ids = view.players.map((p) => p.id)
    ;[ids[i], ids[i + d]] = [ids[i + d], ids[i]]
    send({ type: 'seat', order: ids })
  }

  return (
    <div className="sk-lobby">
      <div className="sk-lobby-cols">
        <div>
          <p className="label">Friends join with this code</p>
          <div className="room-code" aria-label={`Room code ${view.code.split('').join(' ')}`}>
            {view.code}
          </div>
          <Share code={view.code} game="schafkopf" />

          <p className="label sk-seats-label">Seats, in playing order</p>
          <ol className="slips sk-seats">
            {view.players.map((p, i) => (
              <li key={p.id} className={`slip ${p.connected ? '' : 'offline'}`}>
                <Token index={i} />
                <span className="name">
                  {p.name}
                  {p.id === view.me && <span className="you"> (you)</span>}
                </span>
                <span className="meta">{p.id === view.hostId ? 'host' : !p.connected ? 'offline' : ''}</span>
                {isHost && view.players.length > 1 && (
                  <span className="sk-seat-move">
                    <button aria-label={`Move ${p.name} up`} disabled={i === 0} onClick={() => move(i, -1)}>
                      ↑
                    </button>
                    <button
                      aria-label={`Move ${p.name} down`}
                      disabled={i === view.players.length - 1}
                      onClick={() => move(i, 1)}
                    >
                      ↓
                    </button>
                  </span>
                )}
                {isHost && p.id !== view.me && (
                  <button className="kick" aria-label={`Remove ${p.name}`} onClick={() => send({ type: 'kick', target: p.id })}>
                    ×
                  </button>
                )}
              </li>
            ))}
            {Array.from({ length: Math.max(0, missing) }, (_, i) => (
              <li key={`empty${i}`} className="slip empty">
                free seat
              </li>
            ))}
          </ol>
        </div>

        <HouseRules view={view} send={send} editable={isHost} />
      </div>

      <div className="actions sk-actions">
        {isHost ? (
          <button className="btn primary" disabled={missing > 0 || offline > 0} onClick={() => send({ type: 'start' })}>
            {missing > 0
              ? `Waiting for ${missing} more player${missing > 1 ? 's' : ''}`
              : offline > 0
                ? 'Someone is offline'
                : view.handsPlayed
                  ? 'Deal the next game'
                  : 'Deal the cards'}
          </button>
        ) : (
          <p className="waiting">
            {missing > 0
              ? `Waiting for ${missing} more player${missing > 1 ? 's' : ''}…`
              : `Waiting for ${host?.name ?? 'the host'} to deal…`}
          </p>
        )}
      </div>
    </div>
  )
}

function HouseRules({ view, send, editable }: { view: SkView; send: (i: SkIntent) => void; editable: boolean }) {
  const s = view.settings
  const set = (patch: Partial<SkSettings>) => send({ type: 'settings', settings: patch })
  const choice = <T,>(label: string, value: T, options: [T, string][], on: (v: T) => void, eq = (a: T, b: T) => a === b) => (
    <>
      <p className="label">{label}</p>
      <div className="chips" role="radiogroup" aria-label={label}>
        {options.map(([v, text]) => (
          <button
            key={text}
            role="radio"
            aria-checked={eq(value, v)}
            className={`chip ${eq(value, v) ? 'on' : ''}`}
            disabled={!editable}
            onClick={() => on(v)}
          >
            {text}
          </button>
        ))}
      </div>
    </>
  )
  return (
    <section className="settings sk-house">
      <h3>House rules{editable ? '' : ' at this table'}</h3>
      {choice<SkSettings['nobodyPlays']>(
        'When nobody plays',
        s.nobodyPlays,
        [
          ['redeal', 'Throw in and redeal'],
          ['ramsch', 'Play a Ramsch'],
        ],
        (v) => set({ nobodyPlays: v }),
      )}
      {choice<boolean>('Knocking (Klopfen)', s.klopfen, [[true, 'On'], [false, 'Off']], (v) => set({ klopfen: v }))}
      {choice<boolean>('Kontra and Re', s.kontra, [[true, 'On'], [false, 'Off']], (v) => set({ kontra: v }))}
      {choice<boolean>('Geier and Farbwenz', s.extraGames, [[false, 'Not played'], [true, 'Allowed']], (v) => set({ extraGames: v }))}
      {choice(
        'Tariff (Sauspiel / Solo)',
        s.tariff,
        TARIFFS.map((t) => [t, `${t.base} / ${t.solo}`] as [SkSettings['tariff'], string]),
        (v) => set({ tariff: v }),
        (a, b) => a.base === b.base && a.solo === b.solo,
      )}
    </section>
  )
}
