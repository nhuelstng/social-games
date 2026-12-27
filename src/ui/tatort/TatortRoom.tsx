import { useEffect, useLayoutEffect, useState } from 'react'
import { AWAY_WITH_IT, type Intent as GameIntent, KEPT, type MatchView, REST, type View, WHO } from '../../game/tatort/game'
import type { SeatIntent } from '../../game/party/party'
import { Choice, isHost, PartyLobby } from '../party/kit'
import { PartyRoom, type PartyScreen } from '../party/PartyRoom'
import type { GameRoomProps } from '../Room'
import { ChalkPretzel, Tent } from './art'
import { Careful, CAT_NAME, useWide } from './bits'
import { Over, Reveal } from './End'
import { Face } from './faces'
import { DeedIcon, PlaceIcon, QuarrelIcon, ThingIcon } from './icons'
import { Dossier, Mine, Role } from './Me'
import { Notebook } from './Notebook'
import { remember, told, useBook } from './notes'
import { Paper, Scene } from './Paper'
import { STORY } from './stories'
import { Accuse, Alibis, Search, Talk, waitingFor } from './Tasks'
import './tatort.css'

type Intent = GameIntent | SeatIntent
export type Screen = PartyScreen<View, Intent>
export type MatchProps = Screen & { m: MatchView; again: () => void }

const WHERE: Record<MatchView['phase'], string> = {
  case: 'the case', talk: 'round', search: 'looking around', alibi: 'alibis', accuse: 'accusations', reveal: 'the truth', over: 'the end',
}

export default function TatortRoom(props: GameRoomProps) {
  // The host's phone remembers which stories it has told, over all rooms.
  const view = props.snap.view as View | null
  const story = props.session.isHost && view?.game === 'tatort' && view.match?.phase === 'over' ? view.match.story : null
  useEffect(() => {
    if (story) remember(story)
  }, [story])
  return (
    <PartyRoom<View, Intent>
      {...props}
      game="tatort"
      className={(v) => `tt-room tt-at-${v?.match?.phase ?? 'lobby'}`}
      where={(v) => v.match && (v.match.phase === 'talk' ? `round ${v.match.act} of 3` : WHERE[v.match.phase])}
      art={<ChalkPretzel className="tt-looking" />}
      rules={<Rules />}
    >
      {(screen) => <Phase {...screen} />}
    </PartyRoom>
  )
}

function Phase(s: Screen) {
  const m = s.view.match
  useLayoutEffect(() => {
    // In braces: new browsers return a promise here, which React would take for a clean-up.
    window.scrollTo(0, 0)
  }, [m?.key, m?.phase, m?.act])
  if (!m) return <Lobby {...s} />
  const p: MatchProps = { ...s, m, again: () => s.send({ type: 'start', seen: told() }) }
  if (m.phase === 'case') return <Opening key={m.key} {...p} />
  if (m.phase === 'reveal') return <Reveal {...p} />
  if (m.phase === 'over') return <Over {...p} />
  return <Desk key={m.key} {...p} />
}

function Lobby({ view, send }: Screen) {
  const host = isHost(view)
  const { talk, level } = view.settings
  const n = view.players.filter((p) => p.connected).length
  return (
    <PartyLobby view={view} min={3} send={(i) => send(i.type === 'start' ? { type: 'start', seen: told() } : i)} start="Open the case">
      <div className="tt-lobby">
        <ChalkPretzel className="tt-lobby-chalk" />
        <Tent n={1} className="tt-lobby-tent" />
        <p>
          {n < 3
            ? 'You need at least three people. A Stammtisch of two is just a conversation.'
            : n <= 5
              ? 'A small table: some of the suspects are not here tonight. It can have been one of them.'
              : 'Everybody who could have done it is sitting at this table.'}
        </p>
      </div>
      <Choice
        label="How hard"
        value={level}
        disabled={!host}
        onPick={(v) => send({ type: 'settings', settings: { level: v } })}
        options={[['cosy', 'First cases'], ['tricky', 'Seasoned detectives']]}
      />
      <p className="about">
        {level === 'cosy' ? 'Many clues speak about the deed itself, and there are more than you need.' : 'Most clues only make sense together with others, and you need nearly all of them.'}
      </p>
      <Choice label="Time to talk, in each of three rounds" value={talk} disabled={!host} onPick={(v) => send({ type: 'settings', settings: { talk: v } })} options={[[4, '4 min'], [6, '6 min'], [9, '9 min'], [0, 'no clock']]} />
    </PartyLobby>
  )
}

/** First the newspaper, for everybody, then who I am, for me alone. */
function Opening(p: MatchProps) {
  const { m, view, send } = p
  const [page, setPage] = useState<'paper' | 'me'>('paper')
  const [open, setOpen] = useState(false)
  const [seen, setSeen] = useState(false)
  const wide = useWide()
  const st = STORY[m.story]
  const ready = m.ready.includes(m.seat)
  const waiting = waitingFor(p)
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [page])
  const away = m.cast.length - m.seats.length
  const paper = (
    <div>
      <Paper no={m.n} head={st.head} sub={st.sub} picture={<Scene id={m.story} />}>
        <p>{st.text}</p>
        <p>{st.where}</p>
        <p>
          This much is certain: it happened at <b>nine o'clock</b>.
        </p>
      </Paper>
    </div>
  )
  const quest = (
    <div>
      <section className="tt-quest">
        <h2>Four questions</h2>
        <ul>
          <li>
            <Face who={m.cast[0]} size={44} />
            <b>{CAT_NAME.s}?</b>
          </li>
          <li>
            <PlaceIcon id={m.places[0]} size={44} />
            <b>{CAT_NAME.p}?</b>
          </li>
          <li>
            <ThingIcon id={m.things[0]} size={44} />
            <b>{CAT_NAME.t}?</b>
          </li>
          <li>
            <QuarrelIcon size={44} />
            <b>{CAT_NAME.q}?</b>
          </li>
        </ul>
        <p>
          There are {m.cast.length} suspects. At nine, each of them was <b>alone in a different place</b>, with <b>a different thing</b> in their hands, and each had <b>a different quarrel</b> with {st.victim}.
          {away > 0 && ` ${away === 1 ? 'One of them is' : `${away === 2 ? 'Two' : away} of them are`} not here tonight, and can have done it all the same.`}
        </p>
      </section>
      {m.seat >= 0 ? <Role m={m} open={open} onTurn={() => (setOpen(!open), setSeen(true))} /> : <p className="tt-help">You came in the middle of a case. Watch this one, you are in from the next.</p>}
    </div>
  )
  return (
    <>
      <div className="content tt-open">
        {(wide || page === 'paper') && paper}
        {(wide || page === 'me') && quest}
      </div>
      <div className="actions">
        {!wide && page === 'paper' ? (
          <button className="btn primary" onClick={() => setPage('me')}>
            And who am I?
          </button>
        ) : (
          <>
            {m.seat >= 0 && !ready && (
              <button className="btn primary" disabled={!seen} onClick={() => (setOpen(false), send({ type: 'ready', on: true }))}>
                {seen ? 'I know who I am' : 'Turn over your mat first'}
              </button>
            )}
            {(ready || m.seat < 0) && <p className="waiting">Still reading: {waiting.join(', ')}</p>}
            {isHost(view) && ready && <Careful label="Don't wait for the others" sure="Yes, everybody goes on" onYes={() => send({ type: 'skip', phase: 'case', act: m.act, step: m.step })} />}
            {!wide && !ready && (
              <button className="btn ghost small" onClick={() => setPage('paper')}>
                Back to the paper
              </button>
            )}
          </>
        )}
      </div>
    </>
  )
}

const TASK = { talk: Talk, search: Search, alibi: Alibis, accuse: Accuse } as const

/**
 * The table in the middle, my mats on one side and my notebook on the other. A phone shows
 * one of them; the others are only hidden, so that they are as one left them.
 */
function Desk(p: MatchProps) {
  const { m, view } = p
  const book = useBook(m, view.me)
  const wide = useWide()
  const [tab, setTab] = useState<'table' | 'mine' | 'book'>('table')
  const [open, setOpen] = useState<number | null>(null)
  // Something new to do: back to the table, wherever one was.
  useEffect(() => setTab('table'), [m.phase, m.act])
  useLayoutEffect(() => {
    window.scrollTo(0, 0)
  }, [tab])
  const Task = TASK[m.phase as keyof typeof TASK]
  const table = <Task key={`${m.phase}${m.act}`} {...p} book={book} onOpen={setOpen} />
  const news = m.table.filter((c) => !book.noted.includes(`m${c.id}`)).length
  const tabs = [
    ['table', 'Table', news],
    ['mine', 'My mats', m.hand.length],
    ['book', 'Notebook', 0],
  ] as const
  return (
    <>
      <div className={`content tt-desk ${wide ? 'wide' : ''}`}>
        <div className="tt-pane" hidden={!wide && tab !== 'mine'}>
          <Mine {...p} book={book} />
        </div>
        <div className="tt-pane tt-middle" hidden={!wide && tab !== 'table'}>
          {table}
        </div>
        <div className="tt-pane" hidden={!wide && tab !== 'book'}>
          <Notebook m={m} book={book} />
        </div>
      </div>
      {!wide && (
        <nav className="tt-tabs" aria-label="What to look at">
          {tabs.map(([id, text, n]) => (
            <button key={id} aria-current={tab === id ? 'page' : undefined} onClick={() => setTab(id)}>
              {text}
              {n > 0 && <i>{n}</i>}
            </button>
          ))}
        </nav>
      )}
      {open !== null && <Dossier m={m} s={open} onClose={() => setOpen(null)} />}
    </>
  )
}

function Rules() {
  return (
    <>
      <p>Something terrible has happened. At nine o'clock, each suspect was alone in a different place, with a different thing in their hands, and each had a different quarrel with the victim. One of them did it.</p>
      <ol>
        <li>Everybody is a villager and gets clues on beer mats, a few more in each of three rounds. Tell each other what is on them.</li>
        <li>In rounds one and two each of you may put one mat on the table, in round three two. What lies on the table is always true.</li>
        <li>Nobody may lie, except whoever did it. But you may say that you would rather not say where you were.</li>
        <li>After round one, each of you searches one place. After round two, everybody has to say where they were.</li>
        <li>At the end everybody accuses on their own.</li>
      </ol>
      <p>
        <DeedIcon size={22} /> {WHO} points for the right person, {REST} each for where, with what and why, {KEPT} for keeping your secret until you are asked. If at most half of the innocent name the culprit, the culprit gets {AWAY_WITH_IT}.
      </p>
      <p>The clues of the innocent always lead to exactly one answer. Whatever the culprit says, you can find it out without guessing.</p>
      <p>With up to five people, some of the suspects are not at the table. They can have done it as well, and then nobody lies.</p>
    </>
  )
}

