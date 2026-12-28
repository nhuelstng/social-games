import { listOf, t } from '../../lang'
import { rich } from '../../lang/rich'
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
      where={(v) => v.table && (v.table.over !== null ? t('the end') : t('deal {n}', { n: v.table.no }))}
      art={<Company className="wt-searching" />}
      rules={<Rules />}
    >
      {(s) => {
        const tb = s.view.table
        if (!tb) return <Lobby {...s} />
        return tb.over !== null ? <End key={tb.n} {...s} /> : <Table key={tb.n} {...s} tb={tb} />
      }}
    </PartyRoom>
  )
}

function Lobby({ view, send }: Screen) {
  const host = isHost(view), set = (settings: Partial<WattenView['settings']>) => send({ type: 'settings', settings })
  const people = view.players.length
  return (
    <PartyLobby view={view} min={1} send={send} start={t('Deal the cards')}>
      <p className="label">{t('Who plays with whom')}</p>
      <Places view={view} send={send} />
      <p className="wt-hint">
        {t(people > 1 ? 'Partners sit opposite each other. Tap a place to sit there, whoever has it moves to yours. Tap yourself for another face.' : 'Partners sit opposite each other. Tap a place to sit there. Tap yourself for another face.')}
      </p>
      <Choice label={t('A match goes to')} value={view.settings.target} disabled={!host} onPick={(target) => set({ target })} options={TARGETS.map((x) => [x, t(x === 11 ? '11 points' : '15, longer')] as const)} />
      <Choice
        label={t('Asking for new cards before the call')}
        value={view.settings.fresh}
        disabled={!host}
        onPick={(fresh) => set({ fresh })}
        options={[[false, t('no')], [true, t('allowed (Schönere)')]] as const}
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
          <button key={seat} className={`wt-place p${pos} t${pos % 2}`} onClick={() => (seat === mine ? next() : send({ type: 'sit', seat }))} aria-label={seat === mine ? t('You. Change your face') : t('Sit down in the place of {name}', { name: c.name })}>
            <Face face={c.face} size={62} />
            <b>{seat === mine ? t('You') : c.name}</b>
            <small>{c.id ? t(pos === 2 ? 'your partner' : pos ? 'against you' : 'change face') : t('computer')}</small>
          </button>
        )
      })}
    </div>
  )
}

function End({ view, send }: Screen) {
  const tb = view.table!, host = isHost(view), settled = useSettled()
  const side = tb.me === null ? null : tb.me % 2, won = tb.over!
  const names = (team: number) => tb.chairs.filter((_, i) => i % 2 === team)
  const title = side === null ? t('{names} win', { names: listOf(names(won).map((c) => c.name), t('Someone')) }) : t(won === side ? 'The match is yours' : 'You get the Bummerl')
  const clean = tb.scores[1 - won] === 0
  const group = (team: number, glad: boolean) => (
    <div className={`wt-pair ${glad ? 'glad' : 'sad'}`}>
      {names(team).map((c: Chair) => (
        <figure key={c.face}>
          <Face face={c.face} mood={glad ? 'glad' : 'sad'} />
          <figcaption>{c.id === view.me ? t('You') : c.name}</figcaption>
        </figure>
      ))}
      {!glad && <span className="wt-bummerl" role="img" aria-label={t('the Bummerl, a black ball for the losers')} />}
    </div>
  )
  const champs = view.players.filter((p) => view.wins[p.id])
  return (
    <>
      <div className="content wt-end">
        <h2>{title}</h2>
        <p className="wt-final">
          {rich(
            clean ? '<b>{won}</b> to <b>{lost}</b>, and not a single point for the others.'
            : side !== null && won !== side ? '<b>{won}</b> to <b>{lost}</b>. The Bummerl is the black ball chalked up for whoever loses.'
            : '<b>{won}</b> to <b>{lost}</b> in {n} deals.',
            { won: tb.scores[won], lost: tb.scores[1 - won], n: tb.slate.length },
          )}
        </p>
        <div className="wt-stage">
          {group(won, true)}
          {group(1 - won, false)}
        </div>
        <Slate tb={tb} />
        {champs.length > 0 && <p className="wt-hint">{t('Matches won: {list}', { list: champs.map((p) => `${p.name} ${view.wins[p.id]}`).join(', ') })}</p>}
      </div>
      <div className="actions">
        {host ? (
          <>
            <button className="btn primary" disabled={!settled} onClick={() => send({ type: 'start' })}>{t('Revenge')}</button>
            <button className="btn ghost" disabled={!settled} onClick={() => send({ type: 'lobby' })}>{t('Back to the lobby')}</button>
          </>
        ) : (
          <p className="waiting">{t('Waiting for {name}…', { name: nameOf(view, view.hostId) })}</p>
        )}
      </div>
    </>
  )
}
