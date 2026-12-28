import { useEffect, useLayoutEffect, useState } from 'react'
import { lang, t } from '../../lang'
import { rich } from '../../lang/rich'
import { type Intent as GameIntent, type MatchView, TALK, type View } from '../../game/tatort/game'
import type { SeatIntent } from '../../game/party/party'
import { Choice, isHost, PartyLobby } from '../party/kit'
import { PartyRoom, type PartyScreen } from '../party/PartyRoom'
import type { GameRoomProps } from '../Room'
import { ChalkPretzel, Tent } from './art'
import { Careful, catName, useWide } from './bits'
import { Over, Reveal } from './End'
import { Face } from './faces'
import { PlaceIcon, QuarrelIcon, ThingIcon } from './icons'
import { Dossier, Mine, Role } from './Me'
import { Notebook } from './Notebook'
import { remember, told, useBook } from './notes'
import { Paper, Scene } from './Paper'
import { STORY } from './stories'
import { Accuse, Alibis, Search, Talk, waitingFor } from './Tasks'
import { Rules } from './rules'
import './tatort.css'

type Intent = GameIntent | SeatIntent
export type Screen = PartyScreen<View, Intent>
export type MatchProps = Screen & { m: MatchView; again: () => void }

const where = ({ phase, act }: MatchView) =>
  phase === 'talk'
    ? t('round {n} of 3', { n: act })
    : t(phase === 'case' ? 'the case' : phase === 'search' ? 'looking around' : phase === 'alibi' ? 'alibis' : phase === 'accuse' ? 'accusations' : phase === 'reveal' ? 'the truth' : 'the end')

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
      where={(v) => v.match && where(v.match)}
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
    <PartyLobby view={view} min={3} send={(i) => send(i.type === 'start' ? { type: 'start', seen: told() } : i)} start={t('Open the case')}>
      <div className="tt-lobby">
        <ChalkPretzel className="tt-lobby-chalk" />
        <Tent n={1} className="tt-lobby-tent" />
        <p>
          {t(n < 3
            ? 'You need at least three people. A Stammtisch of two is just a conversation.'
            : n <= 5
              ? 'A small table: some of the suspects are not here tonight. It can have been one of them.'
              : 'Everybody who could have done it is sitting at this table.')}
        </p>
      </div>
      <Choice
        label={t('How hard')}
        value={level}
        disabled={!host}
        onPick={(v) => send({ type: 'settings', settings: { level: v } })}
        options={[['cosy', t('First cases')], ['tricky', t('Seasoned detectives')]]}
      />
      <p className="about">
        {t(level === 'cosy' ? 'Many clues speak about the deed itself, and there are more than you need.' : 'Most clues only make sense together with others, and you need nearly all of them.')}
      </p>
      <Choice label={t('Time to talk, in each of three rounds')} value={talk} disabled={!host} onPick={(v) => send({ type: 'settings', settings: { talk: v } })} options={TALK.map((n) => [n, n ? t('{n} min', { n }) : t('no clock')] as const)} />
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
      <Paper no={m.n} head={t(st.head)} sub={t(st.sub)} picture={<Scene id={m.story} />}>
        <p>{t(st.text)}</p>
        <p>{t(st.where)}</p>
        <p>
          {rich('This much is certain: it happened at <b>nine o\'clock</b>.')}
        </p>
      </Paper>
    </div>
  )
  const quest = (
    <div>
      <section className="tt-quest">
        <h2>{t('Four questions')}</h2>
        <ul>
          <li>
            <Face who={m.cast[0]} size={44} />
            <b>{catName('s')}?</b>
          </li>
          <li>
            <PlaceIcon id={m.places[0]} size={44} />
            <b>{catName('p')}?</b>
          </li>
          <li>
            <ThingIcon id={m.things[0]} size={44} />
            <b>{catName('t')}?</b>
          </li>
          <li>
            <QuarrelIcon size={44} />
            <b>{catName('q')}?</b>
          </li>
        </ul>
        <p>
          {rich('There are {n} suspects. At nine, each of them was <b>alone in a different place</b>, with <b>a different thing</b> in their hands, and each had <b>a different quarrel</b> with {victim}.', { n: m.cast.length, victim: t(st.victim) })}
          {away > 0 && ` ${t(away === 1 ? 'One of them is not here tonight, and can have done it all the same.' : away === 2 ? 'Two of them are not here tonight, and can have done it all the same.' : '{n} of them are not here tonight, and can have done it all the same.', { n: away })}`}
        </p>
      </section>
      {m.seat >= 0 ? <Role m={m} open={open} onTurn={() => (setOpen(!open), setSeen(true))} /> : <p className="tt-help">{t('You came in the middle of a case. Watch this one, you are in from the next.')}</p>}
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
            {t('And who am I?')}
          </button>
        ) : (
          <>
            {m.seat >= 0 && !ready && (
              <button className="btn primary" disabled={!seen} onClick={() => (setOpen(false), send({ type: 'ready', on: true }))}>
                {t(seen ? 'I know who I am' : 'Turn over your mat first')}
              </button>
            )}
            {(ready || m.seat < 0) && <p className="waiting">{t('Still reading: {names}', { names: waiting.join(', ') })}</p>}
            {isHost(view) && ready && <Careful label={t('Don\'t wait for the others')} sure={t('Yes, everybody goes on')} onYes={() => send({ type: 'skip', phase: 'case', act: m.act, step: m.step })} />}
            {!wide && !ready && (
              <button className="btn ghost small" onClick={() => setPage('paper')}>
                {t('Back to the paper')}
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
    ['table', t('Table'), news],
    ['mine', t('My mats'), m.hand.length],
    ['book', t('Notebook'), 0],
  ] as const
  return (
    <>
      <div className={`content tt-desk ${wide ? 'wide' : ''}`}>
        <div className="tt-pane" hidden={!wide && tab !== 'mine'}>
          <Mine {...p} book={book} lang={lang} />
        </div>
        <div className="tt-pane tt-middle" hidden={!wide && tab !== 'table'}>
          {table}
        </div>
        <div className="tt-pane" hidden={!wide && tab !== 'book'}>
          <Notebook m={m} book={book} lang={lang} />
        </div>
      </div>
      {!wide && (
        <nav className="tt-tabs" aria-label={t('What to look at')}>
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
