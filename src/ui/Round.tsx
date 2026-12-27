import { useState } from 'react'
import { listOf, t } from '../lang'
import { rich } from '../lang/rich'
import { tally } from '../game/imposter'
import type { Intent, PlayerView, RoundView } from '../game/types'
import { about, gloss } from '../game/words'
import { Mass, Mask, Token } from './art'
import { formatClock } from './hooks'

interface Props {
  view: PlayerView
  round: RoundView
  now: number
  send: (i: Intent) => void
}

const name = (view: PlayerView, id: string | null) => view.players.find((p) => p.id === id)?.name ?? t('Someone')
const seat = (view: PlayerView, id: string) => view.players.findIndex((p) => p.id === id)

export function Round(props: Props) {
  switch (props.round.phase) {
    case 'reveal':
      return <Reveal {...props} />
    case 'discuss':
      return <Discuss {...props} />
    case 'vote':
      return <Vote {...props} />
    case 'guess':
      return <Guess {...props} />
    case 'result':
      return <Result {...props} />
  }
}

/** Press and hold to peek. Releasing hides the role again, so nobody shoulder-surfs. */
function HoldToReveal({ round, compact = false }: { round: RoundView; compact?: boolean }) {
  const [open, setOpen] = useState(false)
  const show = () => setOpen(true)
  const hide = () => setOpen(false)
  return (
    <button
      className={`reveal ${open ? 'open' : ''} ${compact ? 'compact' : ''}`}
      onPointerDown={show}
      onPointerUp={hide}
      onPointerLeave={hide}
      onPointerCancel={hide}
      onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && show()}
      onKeyUp={hide}
      onBlur={hide}
      onContextMenu={(e) => e.preventDefault()}
      aria-label={t('Hold to see your secret role')}
    >
      {!compact && <Mask face={open ? (round.role === 'imposter' ? 'sly' : 'calm') : 'hidden'} size={150} />}
      {open ? (
        <span className="secret" aria-live="polite">
          <span className="label">{t(round.role === 'imposter' ? 'You are the' : 'You are')}</span>
          <span className={`role ${round.role}`}>{round.role === 'imposter' ? t('Zuagroaste') : 'Vo do'}</span>
          {round.role === 'imposter' ? (
            <span className="hint">
              {rich('You only just moved here. The others know a secret word from {category}. Listen to their clues and act like a local.', { category: <><b>{t(round.category)}</b>{about(round.category) && ` (${t(about(round.category)!)})`}</> })}
            </span>
          ) : (
            <span className="hint">
              {rich('That means from here. The word is {word}', { word: <Word round={round} /> })}
            </span>
          )}
        </span>
      ) : (
        <span className="secret closed">
          <span className="role">{t(compact ? 'Hold to check your role' : 'Hold to see your role')}</span>
          <span className="hint">{t('Keep your screen hidden from the others.')}</span>
        </span>
      )}
    </button>
  )
}

/** The secret word, with a translation for those who need one. */
function Word({ round }: { round: RoundView }) {
  const means = gloss(round.word)
  return (
    <>
      <b className="word">{t(round.word!)}</b>
      {means && <span className="gloss">{t(means)}</span>}
    </>
  )
}

function Spectating({ view }: { view: PlayerView }) {
  return (
    <div className="content center">
      <Mask face="hidden" size={120} />
      <h2>{t('You’re watching this round')}</h2>
      <p className="lede">{t('You joined during a round. You’ll get a role when {name} starts the next one.', { name: name(view, view.hostId) })}</p>
    </div>
  )
}

function Timer({ round, now, total }: { round: RoundView; now: number; total: number }) {
  if (!round.endsAt) return null
  const left = round.endsAt - now
  return (
    <div className={`timer ${left < 10_000 ? 'urgent' : ''}`} role="timer" aria-label={t('{n} seconds left', { n: Math.max(0, Math.ceil(left / 1000)) })}>
      <Mass fraction={left / total} />
      <b>{formatClock(left)}</b>
    </div>
  )
}

function HostSkip({ view, send, label }: { view: PlayerView; send: Props['send']; label: string }) {
  if (view.me !== view.hostId) return null
  return (
    <button className="btn ghost small" onClick={() => send({ type: 'skip' })}>
      {label}
    </button>
  )
}

function Reveal({ view, round, send }: Props) {
  if (round.role === 'spectator') return <Spectating view={view} />
  const ready = round.ready.includes(view.me)
  return (
    <>
      <div className="content center">
        <h2>{t('Your secret role')}</h2>
        <HoldToReveal round={round} />
        <p className="count">
          {t('{n} of {all} players have seen their role', { n: round.ready.length, all: round.playerIds.length })}
        </p>
      </div>
      <div className="actions">
        <button className="btn primary" disabled={ready} onClick={() => send({ type: 'ready' })}>
          {t(ready ? 'Waiting for the others…' : 'I’ve seen it')}
        </button>
        <HostSkip view={view} send={send} label={t('Start talking now')} />
      </div>
    </>
  )
}

function Discuss({ view, round, now, send }: Props) {
  return (
    <>
      <div className="content">
        <h2>{t('Give your clues')}</h2>
        <Timer round={round} now={now} total={view.settings.discussSeconds * 1000} />
        <div className="note">
          <Token index={seat(view, round.starterId)} />
          <p>
            <b>{round.starterId === view.me ? t('You go first.') : t('{name} goes first.', { name: name(view, round.starterId) })}</b>{' '}
            {t('The category is {category}.', { category: t(round.category) + (about(round.category) ? `, ${t(about(round.category)!)}` : '') })}{' '}
            {t(round.role === 'imposter'
              ? 'Take turns around the table. You don’t know the word, so listen to the others and give a clue that sounds as if you did.'
              : 'Take turns around the table. Each player gives one short clue about the word. Keep it vague so the Zuagroaste can’t work out the word, but clear enough that the others believe you’re from here.')}
          </p>
        </div>
        {round.role !== 'spectator' && <HoldToReveal round={round} compact />}
      </div>
      <div className="actions">
        <HostSkip view={view} send={send} label={t('Start the vote now')} />
      </div>
    </>
  )
}

function Vote({ view, round, now, send }: Props) {
  const [picked, setPicked] = useState<string | null>(null)
  const mine = picked ?? round.myVote
  const canVote = round.role !== 'spectator'
  const candidates = round.playerIds.filter((id) => id !== view.me)
  const choose = (id: string) => {
    setPicked(id)
    send({ type: 'vote', target: id })
  }
  return (
    <>
      <div className="content">
        <h2>{t('Who isn’t from here?')}</h2>
        <Timer round={round} now={now} total={view.settings.voteSeconds * 1000} />
        <ul className="slips" role="radiogroup" aria-label={t('Vote')}>
          {candidates.map((id) => (
            <li key={id}>
              <button
                role="radio"
                aria-checked={mine === id}
                disabled={!canVote}
                className={`slip ${mine === id ? 'sel' : ''}`}
                onClick={() => choose(id)}
              >
                <Token index={seat(view, id)} />
                <span className="name">{name(view, id)}</span>
                <span className="meta">{mine === id ? t('your vote') : round.voted.includes(id) ? `✓ ${t('voted')}` : ''}</span>
              </button>
            </li>
          ))}
        </ul>
        <p className="count">
          {t(mine ? '{n} of {all} have voted. You can change your vote until everyone has voted.' : '{n} of {all} have voted', { n: round.voted.length, all: round.playerIds.length })}
        </p>
      </div>
      <div className="actions">
        <HostSkip view={view} send={send} label={t('Close the vote')} />
      </div>
    </>
  )
}

function Guess({ view, round, now, send }: Props) {
  const isImp = view.me === round.imposterId
  return (
    <>
      <div className="content center">
        <h2>{isImp ? 'Dawischt!' : t('{name} was caught', { name: name(view, round.imposterId) })}</h2>
        <Timer round={round} now={now} total={30_000} />
        {isImp ? (
          <>
            <p className="lede">{t('They caught you. Guess the secret word: if you’re right, you still win.')}</p>
            <div className="chips words">
              {round.guessOptions.map((w) => (
                <button key={w} className="chip big" onClick={() => send({ type: 'guess', word: w })}>
                  {t(w)}
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <Mask face="sly" size={120} />
            <p className="lede">{t('{name} gets one guess at the secret word. If they’re right, they still win.', { name: name(view, round.imposterId) })}</p>
          </>
        )}
      </div>
      <div className="actions">
        <HostSkip view={view} send={send} label={t('Out of time')} />
      </div>
    </>
  )
}

function Result({ view, round, send }: Props) {
  const o = round.outcome!
  const isHost = view.me === view.hostId
  const counts = tally(round.votes ?? {}).counts
  const crewWon = o.winner === 'crew'
  const missed = round.playerIds.filter((id) => !(id in (round.votes ?? {})))
  const iWon = crewWon ? round.role === 'crew' : round.role === 'imposter'
  const ranking = [...view.players].sort((a, b) => (view.scores[b.id] ?? 0) - (view.scores[a.id] ?? 0))
  return (
    <>
      <div className="content">
        <h2 className={`verdict ${crewWon ? 'crew' : 'imposter'}`}>{t(crewWon ? 'The Stammtisch wins' : 'The Zuagroaste wins')}</h2>
        {round.role !== 'spectator' && <p className="lede">{t(iWon ? 'You won this round.' : 'You lost this round.')}</p>}
        <div className="note">
          <Token index={seat(view, round.imposterId!)} />
          <p>
            {round.imposterId === view.me ? <b>{t('You were the Zuagroaste.')}</b> : rich('<b>{name}</b> was the Zuagroaste.', { name: name(view, round.imposterId) })}{' '}
            {rich('The word was {word}.', { word: <><b className="word">{t(round.word!)}</b>{gloss(round.word) && ` (${t(gloss(round.word)!).replace(/\.$/, '')})`}</> })}{' '}
            {o.accusedId === null
              ? Object.keys(round.votes ?? {}).length === 0
                ? t('Nobody voted in time, so nobody noticed.')
                : t('The vote was a tie, so nobody was sent home and the Zuagroaste wins.')
              : !o.imposterCaught
                ? t('{name} got the most votes ({n} of {all}) and was sent home, but has lived here for ever.', { name: name(view, o.accusedId), n: counts[o.accusedId], all: Object.keys(round.votes ?? {}).length })
                : o.winner === 'imposter'
                  ? t('They were caught, but guessed the word correctly.')
                  : o.guess
                    ? t('They were caught and guessed “{guess}”, which was wrong.', { guess: t(o.guess) })
                    : t('They were caught and ran out of time to guess.')}
          </p>
        </div>
        {missed.length > 0 && (
          <p className="count">
            {t(missed.length > 1 ? '{names} didn’t vote in time.##several' : '{names} didn’t vote in time.##one', { names: listOf(missed.map((id) => name(view, id))) })}
          </p>
        )}
        <p className="label">{t(round.n === 1 ? 'Scores after {n} round' : 'Scores after {n} rounds', { n: round.n })}</p>
        <ul className="slips scores">
          {ranking.map((p) => (
            <li key={p.id} className={`slip ${p.id === round.imposterId ? 'sel' : ''}`}>
              <Token index={seat(view, p.id)} />
              <span className="name">
                {p.name}
                {p.id === view.me && <span className="you"> ({t('you')})</span>}
              </span>
              <span className="meta">{counts[p.id] ? t(counts[p.id] > 1 ? '{n} votes' : '{n} vote', { n: counts[p.id] }) : ''}</span>
              <span className="pts">{view.scores[p.id] ?? 0}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="actions">
        {isHost ? (
          <>
            <button className="btn primary" onClick={() => send({ type: 'next' })}>
              {t('Another round')}
            </button>
            <button className="btn ghost small" onClick={() => send({ type: 'lobby' })}>
              {t('Back to the lobby')}
            </button>
          </>
        ) : (
          <p className="waiting">{t('Waiting for {name} to start the next round…', { name: name(view, view.hostId) })}</p>
        )}
      </div>
    </>
  )
}
