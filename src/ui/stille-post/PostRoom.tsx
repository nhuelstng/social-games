// Stille Post: the room, its lobby, and which screen is up.
import { type ReactNode, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { game, kindOf, PACE, type Pace, type RoundView, type StilleIntent, type StilleView, stopsFor } from '../../game/stille-post/game'
import { Choice, isHost, PartyLobby } from '../party/kit'
import { PartyRoom } from '../party/PartyRoom'
import type { GameRoomProps } from '../Room'
import { Horn, INK, Ridge } from './art'
import { useBag } from './bag'
import { Prizes, Reveal } from './Reveal'
import { toTop } from './scroll'
import { Work } from './Work'
import './home.css'
import './post.css'

/** Handwriting for the letters. Loaded like the other fonts: if it doesn't come, a system one does. */
function useHandwriting() {
  useEffect(() => {
    if (document.getElementById('sp-font')) return
    const link = document.createElement('link')
    link.id = 'sp-font'
    link.rel = 'stylesheet'
    link.href = 'https://fonts.googleapis.com/css2?family=Kalam:wght@400;700&display=swap'
    document.head.append(link)
  }, [])
}

const where = (r: RoundView) =>
  r.phase === 'work' ? `stop ${r.step + 1} of ${r.stops}` : r.phase === 'reveal' ? `letter ${r.show!.chain + 1} of ${r.seats.length}` : `round ${r.n}`

export default function PostRoom(props: GameRoomProps) {
  const bag = useBag(props.session)
  useHandwriting()
  const v = props.snap.view as StilleView | null
  const r = v?.game === game.id ? v.round : null
  const screen = r ? `${r.n}${r.phase}${r.step}` : ''
  useEffect(toTop, [screen])
  return (
    <PartyRoom<StilleView, StilleIntent>
      {...props}
      game="stille-post"
      className={(v) => {
        const r = v?.round
        const kind = r?.work && !r.work.task?.done && r.work.task ? `sp-${r.work.task.kind}ing` : ''
        return `sp-room ${r ? `phase-${r.phase}` : 'phase-lobby'} ${kind}`
      }}
      backdrop={<Ridge />}
      art={<Horn size={130} body={INK} />}
      where={(v) => v.round && where(v.round)}
      rules={<Rules />}
    >
      {({ view, now, send }) => {
        const { round } = view
        if (!round) return <Lobby view={view} send={send} />
        const shared = { view, round, now, bag, send }
        return (
          <>
            {isHost(view) && round.phase !== 'awards' && <HostMenu round={round} send={send} />}
            {round.work ? <Work {...shared} /> : round.show ? <Reveal {...shared} session={props.session} /> : <Prizes {...shared} />}
          </>
        )
      }}
    </PartyRoom>
  )
}

const PACES: readonly (readonly [Pace, string])[] = [['relaxed', 'Relaxed'], ['normal', 'Normal'], ['quick', 'Quick'], ['none', 'No timer']]

function Lobby({ view, send }: { view: StilleView; send: (i: StilleIntent) => void }) {
  const { settings } = view
  const n = Math.max(game.min, view.players.filter((p) => p.connected).length)
  const stops = stopsFor(n, settings.trip)
  const whole = stopsFor(n)
  const time = PACE[settings.pace]
  const guest = !isHost(view)
  const seconds = Array.from({ length: stops }, (_, k) => (time ?? PACE.relaxed!)[kindOf(k)]).reduce((a, b) => a + b, 0) * 0.8 + n * stops * 9
  return (
    <PartyLobby view={view} min={game.min} send={send} start="Hand out the paper">
      <Choice label="Time per task" value={settings.pace} options={PACES} disabled={guest} onPick={(pace) => send({ type: 'settings', settings: { pace } })} />
      <p className="sp-tip">{time ? `${time.write} seconds to write, ${time.draw} to draw, ${time.describe} to describe.` : 'Everybody takes as long as they like. The host can close the post office.'}</p>
      {whole > stopsFor(n, 'short') && (
        <Choice
          label="Way of a letter"
          value={settings.trip}
          options={[['whole', `Whole table (${whole} stops)`], ['short', `Short (${stopsFor(n, 'short')} stops)`]] as const}
          disabled={guest}
          onPick={(trip) => send({ type: 'settings', settings: { trip } })}
        />
      )}
      <p className="sp-tip">
        With {n} players there are {n} letters with {stops} stops each. That takes about {Math.max(5, Math.round(seconds / 60 / 5) * 5)} minutes, reading included.
      </p>
    </PartyLobby>
  )
}

/** The host's emergency exits, behind a word in the top bar and a question. */
function HostMenu({ round, send }: { round: RoundView; send: (i: StilleIntent) => void }) {
  const [bar, setBar] = useState<Element | null>(null)
  const [open, setOpen] = useState(false)
  useEffect(() => setBar(document.querySelector('.sp-room .pt-bar-actions')), [])
  const go = (i: StilleIntent) => () => {
    send(i)
    setOpen(false)
  }
  const row = (text: string, note: string, i: StilleIntent): ReactNode => (
    <>
      <button className="btn secondary" onClick={go(i)}>
        {text}
      </button>
      <p>{note}</p>
    </>
  )
  return (
    <>
      {bar && createPortal(<button className="link sp-hostlink" onClick={() => setOpen(true)}>Host</button>, bar)}
      {open && (
        <div className="sheet-backdrop" onClick={() => setOpen(false)}>
          <div className="sheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <h3>Head of the post office</h3>
            {round.phase === 'work'
              ? row('Close this stop now', 'Everybody hands in what they have, and the letters move on.', { type: 'skip' })
              : row('Skip this letter', 'Go straight to the next one.', { type: 'skip' })}
            {row('Back to the lobby', 'Ends the round for everybody. The letters are gone.', { type: 'lobby' })}
            <button className="btn ghost" onClick={() => setOpen(false)}>
              Never mind
            </button>
          </div>
        </div>
      )}
    </>
  )
}

function Rules() {
  return (
    <>
      <ol>
        <li>Everybody writes a sentence. The sillier, the better, as long as it can be drawn.</li>
        <li>All letters move on at once. You get somebody's sentence and draw it.</li>
        <li>The next one gets only your drawing, and writes down what they see. The one after that draws that sentence.</li>
        <li>So it goes until the letters have been round the table. You never get the same letter twice.</li>
        <li>Then you open them together. Whoever started a letter turns its pages. Everybody sticks one edelweiss on the best part.</li>
      </ol>
      <p>There are no points and nobody loses. If the time runs out, what you have so far counts. If you have nothing, the postman does it for you, and he is not a gifted man.</p>
    </>
  )
}
