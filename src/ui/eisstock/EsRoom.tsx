import { useEffect, useRef } from 'react'
import { LEVELS } from '../../game/eisstock/bot'
import { CLOCKS, ENDS, type EsIntent, type EsView, leaders, type Match, minutes, MODES, sidesFor, sum, teamsOf } from '../../game/eisstock/game'
import { RINKS } from '../../game/eisstock/rinks'
import type { SeatIntent } from '../../game/party/party'
import { Choice, isHost, nameOf, PartyLobby } from '../party/kit'
import { PartyRoom, type PartyScreen } from '../party/PartyRoom'
import { useSettled } from '../party/settled'
import type { GameRoomProps } from '../Room'
import { Lake, RinkPic, StockPic } from './art'
import { IceView } from './IceView'
import { play, wake } from './sound'
import { far, LEVEL, MODE, sideName, SIDES } from './words'
import './eisstock.css'

type Intent = EsIntent | SeatIntent
type Screen = PartyScreen<EsView, Intent>

export default function EisstockRoom(props: GameRoomProps) {
  // A view is always a little older than it says. The one that was quickest has the best clock.
  const best = useRef(-Infinity)
  if (props.snap.view) best.current = Math.max(best.current, props.snap.clockOffset)
  useEffect(() => {
    addEventListener('pointerdown', wake)
    addEventListener('keydown', wake)
    return () => (removeEventListener('pointerdown', wake), removeEventListener('keydown', wake))
  }, [])
  return (
    <PartyRoom<EsView, Intent>
      {...props}
      game="eisstock"
      className={(v) => `es-room ${v?.match && v.match.stage !== 'over' ? 'es-play' : ''}`}
      backdrop={(v) => !v?.match && <div className="es-lobby-back" aria-hidden><Lake /></div>}
      where={(v) => v.match && (RINKS.find((r) => r.id === v.match!.rink)?.name ?? null)}
      art={<StockPic side={0} size={130} />}
      rules={<Rules />}
    >
      {(s) => {
        const m = s.view.match
        if (!m) return <Lobby {...s} />
        return (
          <IceView key={m.n} view={s.view} m={m} now={s.now} offset={best.current} send={s.send} rt={props.session.rt} host={props.session.isHost}>
            <Result {...s} m={m} />
          </IceView>
        )
      }}
    </PartyRoom>
  )
}

function RinkPick({ view, send }: Pick<Screen, 'view' | 'send'>) {
  const host = isHost(view), on = RINKS.find((r) => r.id === view.settings.rink)!
  return (
    <>
      <p className="label">Rink</p>
      <div className="es-rinks" role="radiogroup" aria-label="Rink">
        {RINKS.map((r) => (
          <button key={r.id} role="radio" aria-checked={r === on} disabled={!host} onClick={() => send({ type: 'settings', settings: { rink: r.id } })}>
            <RinkPic rink={r} />
            <b>{r.name}</b>
          </button>
        ))}
      </div>
      <p className="es-about">{on.about}</p>
    </>
  )
}
function Teams({ view, send }: Pick<Screen, 'view' | 'send'>) {
  const teams = teamsOf(view), mine = teams[view.me]
  return (
    <div className="es-teams">
      {[0, 1].map((t) => (
        <div key={t} style={{ '--c': SIDES[t].c, '--ink': SIDES[t].ink } as React.CSSProperties}>
          <h3><StockPic side={t} size={34} /> {SIDES[t].name}</h3>
          <ul>
            {view.players.filter((p) => teams[p.id] === t).map((p) => <li key={p.id}>{p.name}{p.id === view.me && ' (you)'}</li>)}
            {!view.players.some((p) => teams[p.id] === t && p.connected) && <li className="es-pc">the computer</li>}
          </ul>
          {mine !== t && <button onClick={() => send({ type: 'team', team: t })}>Join {SIDES[t].name}</button>}
        </div>
      ))}
    </div>
  )
}

function Lobby({ view, send }: Screen) {
  const host = isHost(view), { settings: s } = view, set = (settings: Partial<typeof s>) => send({ type: 'settings', settings })
  const people = view.players.filter((p) => p.connected).length, time = minutes(sidesFor(people, s), s.mode, s.ends)
  return (
    <PartyLobby view={view} min={1} send={send} start="Onto the ice">
      <RinkPick view={view} send={send} />
      <Choice label="Who against whom" value={s.mode} disabled={!host} options={MODES.map((x) => [x, MODE[x]] as const)} onPick={(mode) => set({ mode })} />
      {s.mode === 'teams' && <Teams view={view} send={send} />}
      <Choice label="More players from the computer" value={people < 2 ? Math.max(1, s.bots) : s.bots} disabled={!host} options={([[0, 'none'], [1, '1'], [2, '2'], [3, '3']] as const).filter(([n]) => n || people > 1)} onPick={(bots) => set({ bots })} />
      <Choice label="How well the computer throws" value={s.level} disabled={!host} options={LEVELS.map((l) => [l, LEVEL[l]] as const)} onPick={(level) => set({ level })} />
      <Choice label="Ends" value={s.ends} disabled={!host} options={ENDS.map((n) => [n, String(n)] as const)} onPick={(ends) => set({ ends })} />
      <p className="es-about">In every end each side throws all its Stöcke once. This makes about {time} minutes.</p>
      <Choice label="Time for a throw" value={s.clock} disabled={!host} options={CLOCKS.map((n) => [n, `${n} s`] as const)} onPick={(clock) => set({ clock })} />
    </PartyLobby>
  )
}

function Result({ view, send, m }: Screen & { m: Match }) {
  const host = isHost(view), settled = useSettled(), won = leaders(m), total = sum(m), one = won.length === 1
  const mine = m.seats.find((s) => s.id === view.me), happy = one && mine?.side === won[0]
  useEffect(() => (play('end'), play('yay')), [])
  const seats = [...m.seats], near = seats.filter((s) => s.near !== null).sort((a, b) => a.near! - b.near!)[0]
  const rough = seats.sort((a, b) => b.away - a.away)[0], duck = [...m.seats].sort((a, b) => b.ducks - a.ducks)[0]
  const evening = view.players.filter((p) => view.wins[p.id]).sort((a, b) => view.wins[b.id] - view.wins[a.id])
  const rows = total.map((p, i) => ({ p, i })).sort((a, b) => b.p - a.p)
  return (
    <>
      <div className="content es-result">
        <div className="es-winner">
          {won.slice(0, 3).map((i) => <StockPic key={i} side={i} size={one ? 110 : 76} />)}
          <h2>{one ? (m.mode === 'teams' ? `${SIDES[won[0]].name} wins` : happy ? 'You win' : `${sideName(m, won[0])} wins`) : 'A draw'}</h2>
          <p>{one ? (happy ? 'The Glühwein is on the others.' : mine ? 'You’re paying for the Glühwein.' : 'The others pay for the Glühwein.') : 'Then everybody pays for their own Glühwein.'}</p>
        </div>
        <div className="es-slate">
          <table>
            <thead>
              <tr><th scope="col">End</th>{m.tally.map((_, i) => <th key={i} scope="col">{i < m.ends ? i + 1 : '+'}</th>)}<th scope="col">Sum</th></tr>
            </thead>
            <tbody>
              {rows.map(({ i, p }) => (
                <tr key={i} className={won.includes(i) ? 'won' : ''}>
                  <th scope="row"><i className="es-dot" style={{ background: SIDES[i].c }} />{sideName(m, i)}</th>
                  {m.tally.map((t, e) => <td key={e}>{t[i] || '·'}</td>)}
                  <td><b>{p}</b></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ul className="es-honours">
          {near && <li><b>{near.name}</b> threw nearest: {far(near.near! / 100)} from the Daube.</li>}
          {rough.away > 0 && <li><b>{rough.name}</b> knocked {rough.away} of the others’ Stöcke out.</li>}
          {duck.ducks > 0 && <li><b>{duck.name}</b> startled the duck{duck.ducks > 2 ? ` ${duck.ducks} times` : duck.ducks > 1 ? ' twice' : ''}.</li>}
        </ul>
        {evening.length > 0 && (m.n > 1 || evening.some((p) => view.wins[p.id] > 1)) && <p className="es-evening">Games won so far: {evening.map((p) => `${p.name} ${view.wins[p.id]}`).join(', ')}</p>}
        <section className="settings"><RinkPick view={view} send={send} /></section>
      </div>
      <div className="actions">
        {host ? (
          <>
            <button className="btn primary" disabled={!settled} onClick={() => send({ type: 'start' })}>Another game</button>
            <button className="btn ghost" disabled={!settled} onClick={() => send({ type: 'lobby' })}>Back to the lobby</button>
          </>
        ) : <p className="waiting">Waiting for {nameOf(view, view.hostId)}…</p>}
      </div>
    </>
  )
}

function Rules() {
  return (
    <>
      <p>Slide your Stock as near to the <b>Daube</b>, the small block of wood, as you can.</p>
      <ul>
        <li><b>Pull back</b> anywhere on the ice: that aims, like a sling, and the further back, the further it goes. The band shows how far.</li>
        <li><b>Flick forward</b> to let go. A quick flick lands at the far end of the band, a gentle one at the near end.</li>
        <li>Let the flick <b>bend</b> to one side, and the Stock curls that way, most of all at the end.</li>
        <li>Whoever doesn’t lie best throws next. That can be several times in a row.</li>
        <li>When all are thrown, the nearest Stock in the house gets <b>3 points</b>, and each other one of that colour <b>2</b>, up to the first of another colour. If more than two play for themselves, the second best gets 1.</li>
        <li>The Daube can be knocked about too. If it leaves the house, it goes back to the cross.</li>
        <li>While others aim, you have a <b>broom</b>: one tap on the ice makes it faster there, for this throw. Good for your own team, and good against the others.</li>
      </ul>
      <p>On a keyboard: arrows aim, Q and E give it spin. Hold space, let go at the right moment.</p>
      <p>At home on the lakes and village ponds of Upper Bavaria, where the ice only has to hold and the losers pay.</p>
    </>
  )
}
