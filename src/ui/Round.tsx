import { useState } from 'react'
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

const name = (view: PlayerView, id: string | null) => view.players.find((p) => p.id === id)?.name ?? 'Someone'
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
      aria-label="Hold to see your secret role"
    >
      {!compact && <Mask face={open ? (round.role === 'imposter' ? 'sly' : 'calm') : 'hidden'} size={150} />}
      {open ? (
        <span className="secret" aria-live="polite">
          <span className="label">{round.role === 'imposter' ? 'You are the' : 'You are'}</span>
          <span className={`role ${round.role}`}>{round.role === 'imposter' ? 'Zuagroaste' : 'Vo do'}</span>
          {round.role === 'imposter' ? (
            <span className="hint">
              You only just moved here. The others know a secret word from <b>{round.category}</b>
              {about(round.category) && ` (${about(round.category)})`}. Listen to their clues and act like a local.
            </span>
          ) : (
            <span className="hint">
              That means from here. The word is <Word round={round} />
            </span>
          )}
        </span>
      ) : (
        <span className="secret closed">
          <span className="role">{compact ? 'Hold to check your role' : 'Hold to see your role'}</span>
          <span className="hint">Keep your screen hidden from the others.</span>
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
      <b className="word">{round.word}</b>
      {means && <span className="gloss">{means}</span>}
    </>
  )
}

function Spectating({ view }: { view: PlayerView }) {
  return (
    <div className="content center">
      <Mask face="hidden" size={120} />
      <h2>You're watching this round</h2>
      <p className="lede">You joined during a round. You'll get a role when {name(view, view.hostId)} starts the next one.</p>
    </div>
  )
}

function Timer({ round, now, total }: { round: RoundView; now: number; total: number }) {
  if (!round.endsAt) return null
  const left = round.endsAt - now
  return (
    <div className={`timer ${left < 10_000 ? 'urgent' : ''}`} role="timer" aria-label={`${Math.ceil(left / 1000)} seconds left`}>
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
        <h2>Your secret role</h2>
        <HoldToReveal round={round} />
        <p className="count">
          {round.ready.length} of {round.playerIds.length} players have seen their role
        </p>
      </div>
      <div className="actions">
        <button className="btn primary" disabled={ready} onClick={() => send({ type: 'ready' })}>
          {ready ? 'Waiting for the others…' : "I've seen it"}
        </button>
        <HostSkip view={view} send={send} label="Start talking now" />
      </div>
    </>
  )
}

function Discuss({ view, round, now, send }: Props) {
  return (
    <>
      <div className="content">
        <h2>Give your clues</h2>
        <Timer round={round} now={now} total={view.settings.discussSeconds * 1000} />
        <div className="note">
          <Token index={seat(view, round.starterId)} />
          <p>
            <b>{round.starterId === view.me ? 'You go first.' : `${name(view, round.starterId)} goes first.`}</b>{' '}
            The category is {round.category}{about(round.category) && `, ${about(round.category)}`}.{' '}
            {round.role === 'imposter'
              ? "Take turns around the table. You don't know the word, so listen to the others and give a clue that sounds as if you did."
              : "Take turns around the table. Each player gives one short clue about the word. Keep it vague so the Zuagroaste can't work out the word, but clear enough that the others believe you're from here."}
          </p>
        </div>
        {round.role !== 'spectator' && <HoldToReveal round={round} compact />}
      </div>
      <div className="actions">
        <HostSkip view={view} send={send} label="Start the vote now" />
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
        <h2>Who isn't from here?</h2>
        <Timer round={round} now={now} total={view.settings.voteSeconds * 1000} />
        <ul className="slips" role="radiogroup" aria-label="Vote">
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
                <span className="meta">{mine === id ? 'your vote' : round.voted.includes(id) ? '✓ voted' : ''}</span>
              </button>
            </li>
          ))}
        </ul>
        <p className="count">
          {round.voted.length} of {round.playerIds.length} have voted{mine ? '. You can change your vote until everyone has voted.' : ''}
        </p>
      </div>
      <div className="actions">
        <HostSkip view={view} send={send} label="Close the vote" />
      </div>
    </>
  )
}

function Guess({ view, round, now, send }: Props) {
  const isImp = view.me === round.imposterId
  return (
    <>
      <div className="content center">
        <h2>{isImp ? 'Dawischt!' : `${name(view, round.imposterId)} was caught`}</h2>
        <Timer round={round} now={now} total={30_000} />
        {isImp ? (
          <>
            <p className="lede">They caught you. Guess the secret word: if you're right, you still win.</p>
            <div className="chips words">
              {round.guessOptions.map((w) => (
                <button key={w} className="chip big" onClick={() => send({ type: 'guess', word: w })}>
                  {w}
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <Mask face="sly" size={120} />
            <p className="lede">{name(view, round.imposterId)} gets one guess at the secret word. If they're right, they still win.</p>
          </>
        )}
      </div>
      <div className="actions">
        <HostSkip view={view} send={send} label="Out of time" />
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
        <h2 className={`verdict ${crewWon ? 'crew' : 'imposter'}`}>{crewWon ? 'The Stammtisch wins' : 'The Zuagroaste wins'}</h2>
        {round.role !== 'spectator' && <p className="lede">{iWon ? 'You won this round.' : 'You lost this round.'}</p>}
        <div className="note">
          <Token index={seat(view, round.imposterId!)} />
          <p>
            {round.imposterId === view.me ? <b>You were the Zuagroaste.</b> : <><b>{name(view, round.imposterId)}</b> was the Zuagroaste.</>} The word was <b className="word">{round.word}</b>{gloss(round.word) && ` (${gloss(round.word)!.replace(/\.$/, '')})`}.{' '}
            {o.accusedId === null
              ? Object.keys(round.votes ?? {}).length === 0
                ? 'Nobody voted in time, so nobody noticed.'
                : 'The vote was a tie, so nobody was sent home and the Zuagroaste wins.'
              : !o.imposterCaught
                ? `${name(view, o.accusedId)} got the most votes (${counts[o.accusedId]} of ${Object.keys(round.votes ?? {}).length}) and was sent home, but has lived here for ever.`
                : o.winner === 'imposter'
                  ? `They were caught, but guessed the word correctly.`
                  : o.guess
                    ? `They were caught and guessed “${o.guess}”, which was wrong.`
                    : 'They were caught and ran out of time to guess.'}
          </p>
        </div>
        {missed.length > 0 && (
          <p className="count">
            {missed.map((id) => name(view, id)).join(', ')} didn't vote in time.
          </p>
        )}
        <p className="label">Scores after {round.n} {round.n === 1 ? 'round' : 'rounds'}</p>
        <ul className="slips scores">
          {ranking.map((p) => (
            <li key={p.id} className={`slip ${p.id === round.imposterId ? 'sel' : ''}`}>
              <Token index={seat(view, p.id)} />
              <span className="name">
                {p.name}
                {p.id === view.me && <span className="you"> (you)</span>}
              </span>
              <span className="meta">{counts[p.id] ? `${counts[p.id]} vote${counts[p.id] > 1 ? 's' : ''}` : ''}</span>
              <span className="pts">{view.scores[p.id] ?? 0}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="actions">
        {isHost ? (
          <>
            <button className="btn primary" onClick={() => send({ type: 'next' })}>
              Another round
            </button>
            <button className="btn ghost small" onClick={() => send({ type: 'lobby' })}>
              Back to the lobby
            </button>
          </>
        ) : (
          <p className="waiting">Waiting for {name(view, view.hostId)} to start the next round…</p>
        )}
      </div>
    </>
  )
}
