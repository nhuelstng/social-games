import { CLOCKS, type GmIntent, type GmView, TARGETS } from '../../game/gmoa/game'
import type { SeatIntent } from '../../game/party/party'
import { Choice, isHost, nameOf, PartyLobby } from '../party/kit'
import { PartyRoom, type PartyScreen } from '../party/PartyRoom'
import { useSettled } from '../party/settled'
import type { GameRoomProps } from '../Room'
import { Backcloth, COLOURS, Farm } from './art'
import { LandMap } from './LandMap'
import { Table } from './Table'
import { Rules } from './rules'
import './gmoa.css'

type Intent = GmIntent | SeatIntent
type Screen = PartyScreen<GmView, Intent>
const running = (v: GmView | null) => !!v?.table && v.table.stage.k !== 'over'

export default function GmoaRoom(props: GameRoomProps) {
  return (
    <PartyRoom<GmView, Intent>
      {...props}
      game="gmoa"
      className={(v) => `gm-room ${running(v) ? 'gm-at-table' : ''}`}
      where={(v) => v.table && (v.table.stage.k === 'over' ? 'the end' : `to ${v.table.target} points`)}
      art={<Backcloth />}
      rules={<Rules />}
    >
      {(s) => {
        const t = s.view.table
        if (!t) return <Lobby {...s} />
        return t.stage.k === 'over' ? <End key={t.round} {...s} /> : <Table key={t.round} view={s.view} t={t} now={s.now} send={s.send} />
      }}
    </PartyRoom>
  )
}

function Lobby({ view, send }: Screen) {
  const host = isHost(view), n = view.players.filter((p) => p.connected).length
  const set = (settings: Partial<GmView['settings']>) => send({ type: 'settings', settings })
  const all = Math.min(6, Math.max(2, n + view.settings.bots))
  return (
    <PartyLobby view={view} min={1} send={send} start="Settle the land">
      <Choice label="Neighbours from the computer" value={view.settings.bots} disabled={!host} onPick={(bots) => set({ bots })} options={[[0, 'none'], [1, '1'], [2, '2'], [3, '3']] as const} />
      <p className="gm-hint">{all} at the table{all > 4 ? ', on the big map.' : '.'} {all === 2 && 'It is more fun with at least three.'}</p>
      <Choice label="Points to win" value={view.settings.target} disabled={!host} onPick={(target) => set({ target })} options={TARGETS.map((x) => [x, x === 7 ? '7, short' : x === 10 ? '10' : '12, long'] as const)} />
      <Choice label="Time per turn" value={view.settings.clock} disabled={!host} onPick={(clock) => set({ clock })} options={CLOCKS.map((c) => [c, c ? `${c / 60} min` : 'no limit'] as const)} />
    </PartyLobby>
  )
}

function End({ view, send }: Screen) {
  const t = view.table!, host = isHost(view), settled = useSettled()
  const list = t.seats.map((s, i) => ({ ...s, i })).sort((a, b) => b.points - a.points)
  const won = t.stage.k === 'over' ? t.stage.winner : 0
  return (
    <>
      <div className="content gm-end">
        <h2>{won === t.me ? 'You run the village now' : `${t.seats[won].name} runs the village now`}</h2>
        <ul className="slips scores">
          {list.map((s) => (
            <li key={s.i} className="slip">
              <svg viewBox="-20 -20 40 36" className="gm-token" aria-hidden><Farm colour={COLOURS[s.i]} market={s.i === won} /></svg>
              <span className="name">
                {s.name}
                {s.i === t.me && <span className="you"> (you)</span>}
              </span>
              <span className="meta">
                {[t.longest === s.i && 'longest road', t.maibaum === s.i && 'the Maibaum', s.id && view.wins[s.id] > 0 && `${view.wins[s.id]} won so far`].filter(Boolean).join(', ')}
              </span>
              <span className="pts">{s.points}</span>
            </li>
          ))}
        </ul>
        <LandMap t={t} pick={null} chosen={null} onChoose={() => {}} />
      </div>
      <div className="actions">
        {host ? (
          <>
            <button className="btn primary" disabled={!settled} onClick={() => send({ type: 'start' })}>Another valley</button>
            <button className="btn ghost" disabled={!settled} onClick={() => send({ type: 'lobby' })}>Back to the lobby</button>
          </>
        ) : (
          <p className="waiting">Waiting for {nameOf(view, view.hostId)}…</p>
        )}
      </div>
    </>
  )
}
