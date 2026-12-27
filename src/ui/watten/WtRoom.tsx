import type { SeatIntent } from '../../game/party/party'
import { type Chair, FACES, TARGETS, type WattenIntent, type WattenView } from '../../game/watten/game'
import { Choice, isHost, nameOf, PartyLobby } from '../party/kit'
import { PartyRoom, type PartyScreen } from '../party/PartyRoom'
import { useSettled } from '../party/settled'
import type { GameRoomProps } from '../Room'
import { Company, Face, Garland, Leaves } from './art'
import { Slate, Table } from './Table'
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

function Rules() {
  return (
    <div className="wt-rules">
      <p>Two against two, partners opposite. Five cards each, and whoever gets three tricks wins the deal. First to 11 points wins the match.</p>
      <p><b>Naming.</b> The player after the dealer names the Schlag, a rank. Then the dealer names the Farbe, a suit. Only then do the others pick up their cards.</p>
      <p><b>What beats what,</b> from the top:</p>
      <ol>
        <li><b className="krit">Kritische:</b> Herz-König (Maxi), Schellen-Sieben (Belli), Eichel-Sieben (Spitz). Always, in this order.</li>
        <li><b className="rechte">Rechte:</b> the Schlag in the named suit.</li>
        <li><b className="schlag">Schläge:</b> the same rank in the other suits. They are equal, the first one played wins.</li>
        <li><b className="trump">Trumps:</b> the named suit: Sau, König, Ober, Unter, 10, 9, 8, 7.</li>
        <li>Then the suit that was led. Anything else can’t win.</li>
      </ol>
      <p>You may play any card you like. One exception: if the very first card is the Rechte, the others need to play a trump or a Kritischer if they have one.</p>
      <p><b>Bidding.</b> A deal counts 2. At any moment you may bid three, then they may say four, and so on. Whoever folds gives away what was on the table before. No answer means you stay.</p>
      <p><b>Gespannt.</b> With 2 points to go you can’t bid any more. The others would always bid three, so that happens by itself: play for 3, or fold for 2.</p>
      <p><b>Signs.</b> Once per trick you may pull a face for your partner. The others see that something twitches, not what. If they tap that face while it lasts, they know as much as your partner. But everyone can look only once per trick. You may lie with a sign. Your partner won’t know either. The computer never lies with one, but it does scratch its nose at times, which means nothing.</p>
    </div>
  )
}
