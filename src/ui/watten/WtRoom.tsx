import type { SeatIntent } from '../../game/party/party'
import { type Chair, FACES, TARGETS, type WattenIntent, type WattenView } from '../../game/watten/game'
import { Choice, isHost, nameOf, PartyLobby } from '../party/kit'
import { PartyRoom, type PartyScreen } from '../party/PartyRoom'
import { useSettled } from '../party/settled'
import type { GameRoomProps } from '../Room'
import { Company, Face, Garland, Leaves } from './art'
import { Slate, Table } from './Table'
import { Rules } from './rules'
import './watten.css'

export type Intent = WattenIntent | SeatIntent
export type Screen = PartyScreen<WattenView, Intent>
const playing = (v: WattenView | null) => !!v?.table && v.table.over === null

export default function WattenRoom(props: GameRoomProps) {
  return (
    <PartyRoom<WattenView, Intent>
      {...props}
      game="watten"
      className={(v) => `wt-room ${playing(v) ? 'wt-playing' : ''}`}
      backdrop={(v) =>
        !playing(v) && <div className="wt-sky" aria-hidden><Leaves /><Garland /></div>
      }
      where={(v) => v.table && (v.table.over !== null ? 'the end' : `deal ${v.table.no}`)}
      art={<Company className="wt-searching" />}
      rules={<Rules />}
    >
      {(s) => {
        const t = s.view.table
        if (!t) return <Lobby {...s} />
        return t.over !== null ? <End key={t.n} {...s} /> : <Table key={t.n} {...s} t={t} />
      }}
    </PartyRoom>
  )
}

function Lobby({ view, send }: Screen) {
  const host = isHost(view), set = (settings: Partial<WattenView['settings']>) => send({ type: 'settings', settings })
  const people = view.players.length
  return (
    <PartyLobby view={view} min={1} send={send} start="Deal the cards">
      <p className="label">Who plays with whom</p>
      <Places view={view} send={send} />
      <p className="wt-hint">
        Partners sit opposite each other. Tap a place to sit there{people > 1 ? ', whoever has it moves to yours' : ''}. Tap yourself for another face.
      </p>
      <Choice label="A match goes to" value={view.settings.target} disabled={!host} onPick={(target) => set({ target })} options={TARGETS.map((x) => [x, x === 11 ? '11 points' : '15, longer'] as const)} />
      <Choice
        label="Asking for new cards before the call"
        value={view.settings.fresh}
        disabled={!host}
        onPick={(fresh) => set({ fresh })}
        options={[[false, 'no'], [true, 'allowed (Schönere)']] as const}
      />
    </PartyLobby>
  )
}

function Places({ view, send }: Pick<Screen, 'view' | 'send'>) {
  const mine = view.chairs.findIndex((c) => c.id === view.me)
  const next = () => {
    const taken = view.chairs.filter((c) => c.id && c.id !== view.me).map((c) => c.face), now = view.chairs[mine].face
    const free = FACES.map((_, i) => (now + 1 + i) % FACES.length).find((f) => !taken.includes(f))
    if (free !== undefined) send({ type: 'face', face: free })
  }
  return (
    <div className="wt-places">
      <div className="wt-board" aria-hidden />
      {view.chairs.map((c, seat) => {
        // You sit at the bottom, as you will during the game.
        const pos = mine < 0 ? seat : (seat - mine + 4) % 4
        return (
          <button key={seat} className={`wt-place p${pos} t${pos % 2}`} onClick={() => (seat === mine ? next() : send({ type: 'sit', seat }))} aria-label={seat === mine ? 'You. Change your face' : `Sit down in the place of ${c.name}`}>
            <Face face={c.face} size={62} />
            <b>{seat === mine ? 'You' : c.name}</b>
            <small>{c.id ? (pos === 2 ? 'your partner' : pos ? 'against you' : 'change face') : 'computer'}</small>
          </button>
        )
      })}
    </div>
  )
}

function End({ view, send }: Screen) {
  const t = view.table!, host = isHost(view), settled = useSettled()
  const side = t.me === null ? null : t.me % 2, won = t.over!
  const names = (team: number) => t.chairs.filter((_, i) => i % 2 === team)
  const title = side === null ? `${names(won).map((c) => c.name).join(' and ')} win` : won === side ? 'The match is yours' : 'You get the Bummerl'
  const clean = t.scores[1 - won] === 0
  const group = (team: number, glad: boolean) => (
    <div className={`wt-pair ${glad ? 'glad' : 'sad'}`}>
      {names(team).map((c: Chair) => (
        <figure key={c.face}>
          <Face face={c.face} mood={glad ? 'glad' : 'sad'} />
          <figcaption>{c.id === view.me ? 'You' : c.name}</figcaption>
        </figure>
      ))}
      {!glad && <span className="wt-bummerl" role="img" aria-label="the Bummerl, a black ball for the losers" />}
    </div>
  )
  const champs = view.players.filter((p) => view.wins[p.id])
  return (
    <>
      <div className="content wt-end">
        <h2>{title}</h2>
        <p className="wt-final">
          <b>{t.scores[won]}</b> to <b>{t.scores[1 - won]}</b>
          {clean ? ', and not a single point for the others.' : side !== null && won !== side ? '. The Bummerl is the black ball chalked up for whoever loses.' : ' in '}
          {!clean && (side === null || won === side) && `${t.slate.length} deals.`}
        </p>
        <div className="wt-stage">
          {group(won, true)}
          {group(1 - won, false)}
        </div>
        <Slate t={t} />
        {champs.length > 0 && <p className="wt-hint">Matches won: {champs.map((p) => `${p.name} ${view.wins[p.id]}`).join(', ')}</p>}
      </div>
      <div className="actions">
        {host ? (
          <>
            <button className="btn primary" disabled={!settled} onClick={() => send({ type: 'start' })}>Revenge</button>
            <button className="btn ghost" disabled={!settled} onClick={() => send({ type: 'lobby' })}>Back to the lobby</button>
          </>
        ) : (
          <p className="waiting">Waiting for {nameOf(view, view.hostId)}…</p>
        )}
      </div>
    </>
  )
}
