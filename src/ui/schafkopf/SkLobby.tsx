import { SEATS, TARIFFS } from '../../game/schafkopf/schafkopf'
import type { SkIntent, SkSettings, SkView } from '../../game/schafkopf/types'
import { t } from '../../lang'
import { LanguagePick } from '../../lang/Speaks'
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
          <p className="label">{t('Friends join with this code')}</p>
          <div className="room-code" aria-label={t('Room code {code}', { code: view.code.split('').join(' ') })}>
            {view.code}
          </div>
          <Share code={view.code} game="schafkopf" />

          <p className="label sk-seats-label">{t('Seats, in playing order')}</p>
          <ol className="slips sk-seats">
            {view.players.map((p, i) => (
              <li key={p.id} className={`slip ${p.connected ? '' : 'offline'}`}>
                <Token index={i} />
                <span className="name">
                  {p.name}
                  {p.id === view.me && <span className="you"> ({t('you')})</span>}
                </span>
                <span className="meta">{p.id === view.hostId ? t('host') : !p.connected ? t('offline') : ''}</span>
                {isHost && view.players.length > 1 && (
                  <span className="sk-seat-move">
                    <button aria-label={t('Move {name} up', { name: p.name })} disabled={i === 0} onClick={() => move(i, -1)}>
                      ↑
                    </button>
                    <button
                      aria-label={t('Move {name} down', { name: p.name })}
                      disabled={i === view.players.length - 1}
                      onClick={() => move(i, 1)}
                    >
                      ↓
                    </button>
                  </span>
                )}
                {isHost && p.id !== view.me && (
                  <button className="kick" aria-label={t('Remove {name}', { name: p.name })} onClick={() => send({ type: 'kick', target: p.id })}>
                    ×
                  </button>
                )}
              </li>
            ))}
            {Array.from({ length: Math.max(0, missing) }, (_, i) => (
              <li key={`empty${i}`} className="slip empty">
                {t('free seat')}
              </li>
            ))}
          </ol>
        </div>

        <div>
          <HouseRules view={view} send={send} editable={isHost} />
          <LanguagePick className="sk-lang" />
        </div>
      </div>

      <div className="actions sk-actions">
        {isHost ? (
          <button className="btn primary" disabled={missing > 0 || offline > 0} onClick={() => send({ type: 'start' })}>
            {missing > 0
              ? missing > 1 ? t('Waiting for {n} more players', { n: missing }) : t('Waiting for 1 more player')
              : offline > 0
                ? t('Someone is offline')
                : view.handsPlayed
                  ? t('Deal the next game')
                  : t('Deal the cards')}
          </button>
        ) : (
          <p className="waiting">
            {missing > 0
              ? missing > 1 ? t('Waiting for {n} more players…', { n: missing }) : t('Waiting for 1 more player…')
              : host ? t('Waiting for {name} to deal…', { name: host.name }) : t('Waiting for the host to deal…')}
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
      <h3>{t(editable ? 'House rules' : 'House rules at this table')}</h3>
      {choice<SkSettings['nobodyPlays']>(
        t('When nobody plays'),
        s.nobodyPlays,
        [
          ['redeal', t('Throw in and redeal')],
          ['ramsch', t('Play a Ramsch')],
        ],
        (v) => set({ nobodyPlays: v }),
      )}
      {choice<boolean>(t('Knocking (Klopfen)'), s.klopfen, [[true, t('On')], [false, t('Off')]], (v) => set({ klopfen: v }))}
      {choice<boolean>(t('Kontra and Re'), s.kontra, [[true, t('On')], [false, t('Off')]], (v) => set({ kontra: v }))}
      {choice<boolean>(t('Geier and Farbwenz'), s.extraGames, [[false, t('Not played')], [true, t('Allowed')]], (v) => set({ extraGames: v }))}
      {choice(
        t('Tariff (Sauspiel / Solo)'),
        s.tariff,
        TARIFFS.map((x) => [x, `${x.base} / ${x.solo}`] as [SkSettings['tariff'], string]),
        (v) => set({ tariff: v }),
        (a, b) => a.base === b.base && a.solo === b.solo,
      )}
    </section>
  )
}
