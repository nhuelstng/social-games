import { num, t } from '../../lang'
import { CLOCKS, type GmIntent, type GmView, TARGETS } from '../../game/gmoa/game'
import type { SeatIntent } from '../../game/party/party'
import { Choice, isHost, nameOf, PartyLobby } from '../party/kit'
import { PartyRoom, type PartyScreen } from '../party/PartyRoom'
import { useSettled } from '../party/settled'
import type { GameRoomProps } from '../Room'
import { Backcloth, COLOURS, Farm } from './art'
import { LandMap } from './LandMap'
import { HONOUR } from './words'
import { Table } from './Table'
import { Rules } from './rules'
import './gmoa.css'

/** null: a surprise. */
export const VALLEY = [[null, 'a surprise'], ['tal', 'The long valley'], ['see', 'Around the lake'], ['hang', 'On the slope'], ['wild', 'Grown wild']] as const

type Intent = GmIntent | SeatIntent
type Screen = PartyScreen<GmView, Intent>
const running = (v: GmView | null) => !!v?.table && v.table.stage.k !== 'over'

export default function GmoaRoom(props: GameRoomProps) {
  return (
    <PartyRoom<GmView, Intent>
      {...props}
      game="gmoa"
      className={(v) => `gm-room ${running(v) ? 'gm-at-table' : ''}`}
      where={(v) => v.table && (v.table.stage.k === 'over' ? t('the end') : t('to {n} points', { n: v.table.target }))}
      art={<Backcloth />}
      rules={<Rules />}
    >
      {(s) => {
        const tb = s.view.table
        if (!tb) return <Lobby {...s} />
        return tb.stage.k === 'over' ? <End key={tb.round} {...s} /> : <Table key={tb.round} view={s.view} tb={tb} now={s.now} send={s.send} />
      }}
    </PartyRoom>
  )
}

function Lobby({ view, send }: Screen) {
  const host = isHost(view), n = view.players.filter((p) => p.connected).length
  const set = (settings: Partial<GmView['settings']>) => send({ type: 'settings', settings })
  const all = Math.min(6, Math.max(2, n + view.settings.bots))
  return (
    <PartyLobby view={view} min={1} send={send} start={t('Settle the land')}>
      <Choice label={t('Neighbours from the computer')} value={view.settings.bots} disabled={!host} onPick={(bots) => set({ bots })} options={[[0, t('none')], [1, '1'], [2, '2'], [3, '3']] as const} />
      <p className="gm-hint">{t(all > 4 ? '{n} at the table, on the big map.' : '{n} at the table.', { n: all })} {all === 2 && t('It is more fun with at least three.')}</p>
      <Choice label={t('Which valley?')} value={view.settings.valley ?? 'any'} disabled={!host} onPick={(v) => set({ valley: v === 'any' ? null : v })} options={VALLEY.map(([v, name]) => [v ?? 'any', t(name)] as const)} />
      <Choice label={t('Points to win')} value={view.settings.target} disabled={!host} onPick={(target) => set({ target })} options={TARGETS.map((x) => [x, x === 9 ? t('9, short') : x === 12 ? '12' : t('15, long')] as const)} />
      <Choice label={t('Time per turn')} value={view.settings.clock} disabled={!host} onPick={(clock) => set({ clock })} options={CLOCKS.map((c) => [c, c ? t('{n} min', { n: num(c / 60, c % 60 ? 1 : 0) }) : t('no limit')] as const)} />
    </PartyLobby>
  )
}

function End({ view, send }: Screen) {
  const tb = view.table!, host = isHost(view), settled = useSettled()
  const list = tb.seats.map((s, i) => ({ ...s, i })).sort((a, b) => b.points - a.points)
  const won = tb.stage.k === 'over' ? tb.stage.winner : 0
  return (
    <>
      <div className="content gm-end">
        <h2>{won === tb.me ? t('You run the village now') : t('{name} runs the village now', { name: tb.seats[won].name })}</h2>
        <ul className="slips scores">
          {list.map((s) => (
            <li key={s.i} className="slip">
              <svg viewBox="-20 -20 40 36" className="gm-token" aria-hidden><Farm colour={COLOURS[s.i]} house={s.i === won ? 'wirt' : null} /></svg>
              <span className="name">
                {s.name}
                {s.i === tb.me && <span className="you"> ({t('you')})</span>}
              </span>
              <span className="meta">
                {[...tb.honours.filter((h) => h.seat === s.i).map((h) => t(HONOUR[h.kind].name)), s.id && view.wins[s.id] > 0 && t('{n} won so far', { n: view.wins[s.id] })].filter(Boolean).join(', ')}
              </span>
              <span className="pts">{s.points}</span>
            </li>
          ))}
        </ul>
        <LandMap tb={tb} pick={null} chosen={null} onChoose={() => {}} />
      </div>
      <div className="actions">
        {host ? (
          <>
            <button className="btn primary" disabled={!settled} onClick={() => send({ type: 'start' })}>{t('Another valley')}</button>
            <button className="btn ghost" disabled={!settled} onClick={() => send({ type: 'lobby' })}>{t('Back to the lobby')}</button>
          </>
        ) : (
          <p className="waiting">{t('Waiting for {name}…', { name: nameOf(view, view.hostId) })}</p>
        )}
      </div>
    </>
  )
}
