import { useLayoutEffect } from 'react'
import { CLOCKS, type GwandIntent, type GwandView } from '../../game/gwand/game'
import type { SeatIntent } from '../../game/party/party'
import { t } from '../../lang'
import { Choice, isHost, PartyLobby } from '../party/kit'
import { PartyRoom, type PartyScreen } from '../party/PartyRoom'
import type { GameRoomProps } from '../Room'
import { Gentleman } from './art'
import { ClubPick, Over, Swap, Tables } from './Between'
import { Board } from './Board'
import { Rules } from './rules'
import './gwand.css'

type Intent = GwandIntent | SeatIntent
export type Screen = PartyScreen<GwandView, Intent>

/** Playing takes the whole screen, everything else scrolls like a page. */
const playing = (v: GwandView | null) => v?.table?.phase === 'play' || v?.table?.phase === 'round'

export default function GwandRoom(props: GameRoomProps) {
  return (
    <PartyRoom<GwandView, Intent>
      {...props}
      game="gwand"
      className={(v) => `gw-room gw-at-${v?.table ? (playing(v) ? 'play' : v.table.phase) : 'lobby'}`}
      where={(v) => v.table && (v.table.phase === 'over' ? t('the end') : v.table.phase === 'swap' ? t('before the start') : t('round {n}', { n: v.table.round }))}
      art={
        <div className="gw-loading">
          <Gentleman cloth="#2f6b45" down={false} />
        </div>
      }
      rules={<Rules />}
    >
      {(s) => <Phase {...s} />}
    </PartyRoom>
  )
}

function Phase(s: Screen) {
  const table = s.view.table
  const at = table ? `${s.view.heat}-${table.id}-${playing(s.view) ? 'play' : table.phase}` : ''
  useLayoutEffect(() => {
    // In braces: new browsers return a promise here, which React would take for a clean-up.
    window.scrollTo(0, 0)
  }, [at])
  if (!table) return <Lobby {...s} />
  if (table.phase === 'over') return <Over key={at} {...s} tb={table} />
  if (table.phase === 'swap')
    return table.seat !== null ? (
      <Swap key={at} {...s} tb={table} />
    ) : (
      <div className="content gw-late">
        <h2>{t('Cards are being sorted')}</h2>
        <p className="lede">{t('You are in from the next duel. Until then, choose whose shoulder to look over.')}</p>
        <Tables view={s.view} send={s.send} here={-1} />
        <p className="label">{t('Your club for then')}</p>
        <ClubPick view={s.view} send={s.send} />
      </div>
    )
  const away = table.seat === null
  return (
    <>
      {away && (
        <nav className="gw-watch">
          {s.view.mine !== null && <button onClick={() => s.send({ type: 'watch', table: s.view.mine! })}>← {t('My duel')}</button>}
          {s.view.tables.map((x) => x.id !== table.id && x.id !== s.view.mine && (
            <button key={x.id} onClick={() => s.send({ type: 'watch', table: x.id })}>
              {t('Table {n}', { n: x.id + 1 })}
            </button>
          ))}
        </nav>
      )}
      <Board key={at} {...s} tb={table} />
    </>
  )
}

function Lobby({ view, send }: Screen) {
  const host = isHost(view)
  const n = view.players.filter((p) => p.connected).length
  return (
    <PartyLobby view={view} min={1} send={send} start={t(n === 1 ? 'Play against the Wirt' : 'Shuffle the cards')}>
      <p className="label">{t('Your club')}</p>
      <ClubPick view={view} send={send} />
      <Choice
        label={t('Time per turn')}
        value={view.settings.clock}
        disabled={!host}
        onPick={(clock) => send({ type: 'settings', settings: { clock } })}
        options={CLOCKS.map((c) => [c, c ? t('{n} min', { n: c / 60 }) : t('no limit')] as const)}
      />
      <p className="gw-hint">
        {t(n === 1 ? 'Alone you play the Wirt. He has done this before.' : n % 2 ? 'Everybody plays at once, two at a table. One of you gets the Wirt.' : n > 2 ? 'Everybody plays at once, two at a table.' : 'A duel for two.')}
      </p>
    </PartyLobby>
  )
}
