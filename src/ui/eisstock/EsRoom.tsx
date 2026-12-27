import { useEffect, useRef } from 'react'
import { t } from '../../lang'
import { rich } from '../../lang/rich'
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
import { Rules } from './rules'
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
      <p className="label">{t('Rink')}</p>
      <div className="es-rinks" role="radiogroup" aria-label={t('Rink')}>
        {RINKS.map((r) => (
          <button key={r.id} role="radio" aria-checked={r === on} disabled={!host} onClick={() => send({ type: 'settings', settings: { rink: r.id } })}>
            <RinkPic rink={r} />
            <b>{r.name}</b>
          </button>
        ))}
      </div>
      <p className="es-about">{t(on.about)}</p>
    </>
  )
}
function Teams({ view, send }: Pick<Screen, 'view' | 'send'>) {
  const teams = teamsOf(view), mine = teams[view.me]
  return (
    <div className="es-teams">
      {[0, 1].map((team) => (
        <div key={team} style={{ '--c': SIDES[team].c, '--ink': SIDES[team].ink } as React.CSSProperties}>
          <h3><StockPic side={team} size={34} /> {t(SIDES[team].name)}</h3>
          <ul>
            {view.players.filter((p) => teams[p.id] === team).map((p) => <li key={p.id}>{p.name}{p.id === view.me && ` (${t('you')})`}</li>)}
            {!view.players.some((p) => teams[p.id] === team && p.connected) && <li className="es-pc">{t('the computer')}</li>}
          </ul>
          {mine !== team && <button onClick={() => send({ type: 'team', team })}>{t('Join {team}', { team: t(SIDES[team].name) })}</button>}
        </div>
      ))}
    </div>
  )
}

function Lobby({ view, send }: Screen) {
  const host = isHost(view), { settings: s } = view, set = (settings: Partial<typeof s>) => send({ type: 'settings', settings })
  const people = view.players.filter((p) => p.connected).length, time = minutes(sidesFor(people, s), s.mode, s.ends)
  return (
    <PartyLobby view={view} min={1} send={send} start={t('Onto the ice')}>
      <RinkPick view={view} send={send} />
      <Choice label={t('Who against whom')} value={s.mode} disabled={!host} options={MODES.map((x) => [x, t(MODE[x])] as const)} onPick={(mode) => set({ mode })} />
      {s.mode === 'teams' && <Teams view={view} send={send} />}
      <Choice label={t('More players from the computer')} value={people < 2 ? Math.max(1, s.bots) : s.bots} disabled={!host} options={([[0, t('none')], [1, '1'], [2, '2'], [3, '3']] as const).filter(([n]) => n || people > 1)} onPick={(bots) => set({ bots })} />
      <Choice label={t('How well the computer throws')} value={s.level} disabled={!host} options={LEVELS.map((l) => [l, t(LEVEL[l])] as const)} onPick={(level) => set({ level })} />
      <Choice label={t('Ends')} value={s.ends} disabled={!host} options={ENDS.map((n) => [n, String(n)] as const)} onPick={(ends) => set({ ends })} />
      <p className="es-about">{t('In every end each side throws all its Stöcke once. This makes about {n} minutes.', { n: time })}</p>
      <Choice label={t('Time for a throw')} value={s.clock} disabled={!host} options={CLOCKS.map((n) => [n, `${n} s`] as const)} onPick={(clock) => set({ clock })} />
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
          <h2>{!one ? t('A draw') : happy && m.mode !== 'teams' ? t('You win') : t('{name} wins', { name: sideName(m, won[0]) })}</h2>
          <p>{t(!one ? 'Then everybody pays for their own Glühwein.' : happy ? 'The Glühwein is on the others.' : mine ? 'You’re paying for the Glühwein.' : 'The others pay for the Glühwein.')}</p>
        </div>
        <div className="es-slate">
          <table>
            <thead>
              <tr><th scope="col">{t('End##round')}</th>{m.tally.map((_, i) => <th key={i} scope="col">{i < m.ends ? i + 1 : '+'}</th>)}<th scope="col">{t('Sum')}</th></tr>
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
          {near && <li>{rich('<b>{name}</b> threw nearest: {far} from the Daube.', { name: near.name, far: far(near.near! / 100) })}</li>}
          {rough.away > 0 && <li>{rich('<b>{name}</b> knocked {n} of the others’ Stöcke out.', { name: rough.name, n: rough.away })}</li>}
          {duck.ducks > 0 && <li>{rich(duck.ducks > 2 ? '<b>{name}</b> startled the duck {n} times.' : duck.ducks > 1 ? '<b>{name}</b> startled the duck twice.' : '<b>{name}</b> startled the duck.', { name: duck.name, n: duck.ducks })}</li>}
        </ul>
        {evening.length > 0 && (m.n > 1 || evening.some((p) => view.wins[p.id] > 1)) && <p className="es-evening">{t('Games won so far: {list}', { list: evening.map((p) => `${p.name} ${view.wins[p.id]}`).join(', ') })}</p>}
        <section className="settings"><RinkPick view={view} send={send} /></section>
      </div>
      <div className="actions">
        {host ? (
          <>
            <button className="btn primary" disabled={!settled} onClick={() => send({ type: 'start' })}>{t('Another game')}</button>
            <button className="btn ghost" disabled={!settled} onClick={() => send({ type: 'lobby' })}>{t('Back to the lobby')}</button>
          </>
        ) : <p className="waiting">{t('Waiting for {name}…', { name: nameOf(view, view.hostId) })}</p>}
      </div>
    </>
  )
}
