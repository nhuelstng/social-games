import { useState, type ReactNode } from 'react'
import { tally } from '../game/imposter'
import type { Intent, PlayerView, RoundView } from '../game/types'
import { Dial, Mask, Token } from './art'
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
          <span className="small">you are {round.role === 'imposter' ? 'the' : 'part of the'}</span>
          <span className={`role ${round.role}`}>{round.role === 'imposter' ? 'Imposter' : 'Crew'}</span>
          {round.role === 'imposter' ? (
            <span className="hint">
              Everyone else knows a word from <b>{round.category}</b>. Blend in.
            </span>
          ) : (
            <span className="hint">
              The word is <b className="word">{round.word}</b>
            </span>
          )}
        </span>
      ) : (
        <span className="secret closed">
          <span className="role">{compact ? 'Hold to peek' : 'Hold to see your role'}</span>
          <span className="hint">Shield your screen</span>
        </span>
      )}
    </button>
  )
}

function Spectating({ view }: { view: PlayerView }) {
  return (
    <div className="content center">
      <Mask face="hidden" size={120} />
      <h2>Watch this round</h2>
      <p className="lede">You joined while a round was running. You'll get a role when {name(view, view.hostId)} starts the next one.</p>
    </div>
  )
}

function Header({ round, children }: { round: RoundView; children: ReactNode }) {
  return (
    <>
      <p className="small">
        Round {round.n} · {round.category}
      </p>
      <h2>{children}</h2>
    </>
  )
}

function Timer({ round, now, total }: { round: RoundView; now: number; total: number }) {
  if (!round.endsAt) return null
  const left = round.endsAt - now
  return (
    <div className={`timer ${left < 10_000 ? 'urgent' : ''}`} role="timer" aria-label={`${Math.ceil(left / 1000)} seconds left`}>
      <Dial fraction={left / total} />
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
        <Header round={round}>What are you tonight?</Header>
        <HoldToReveal round={round} />
        <p className="count">
          {round.ready.length} of {round.playerIds.length} have looked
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
        <Header round={round}>Give your clues</Header>
        <Timer round={round} now={now} total={view.settings.discussSeconds * 1000} />
        <div className="note">
          <Token index={seat(view, round.starterId)} />
          <p>
            <b>{round.starterId === view.me ? 'You start.' : `${name(view, round.starterId)} starts.`}</b> Go around the
            table. Each person says one word or short clue about the secret, vague enough to fool the imposter but clear
            enough to prove you know it.
          </p>
        </div>
        {round.role !== 'spectator' && <HoldToReveal round={round} compact />}
      </div>
      <div className="actions">
        <HostSkip view={view} send={send} label="Everyone ready, vote now" />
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
        <Header round={round}>Who wears the mask?</Header>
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
                <span className="meta">{round.voted.includes(id) ? 'has voted' : ''}</span>
              </button>
            </li>
          ))}
        </ul>
        <p className="count">
          {round.voted.length} of {round.playerIds.length} votes in{mine ? ' · you can still change yours' : ''}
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
        <Header round={round}>{isImp ? 'Caught! One last chance' : `${name(view, round.imposterId)} was caught`}</Header>
        <Timer round={round} now={now} total={30_000} />
        {isImp ? (
          <>
            <p className="lede">Guess the secret word to steal the win.</p>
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
            <p className="lede">The imposter is trying to guess the word. If they get it, they still win.</p>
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
  const iWon = crewWon ? round.role === 'crew' : round.role === 'imposter'
  const ranking = [...view.players].sort((a, b) => (view.scores[b.id] ?? 0) - (view.scores[a.id] ?? 0))
  return (
    <>
      <div className="content">
        <p className="small">Round {round.n} is over</p>
        <h2 className={`verdict ${crewWon ? 'crew' : 'imposter'}`}>{crewWon ? 'The crew wins' : 'The imposter wins'}</h2>
        {round.role !== 'spectator' && <p className="lede">{iWon ? 'Well played.' : 'Next time.'}</p>}
        <div className="note">
          <Token index={seat(view, round.imposterId!)} />
          <p>
            <b>{name(view, round.imposterId)}</b> was the imposter. The word was <b className="word">{round.word}</b>.{' '}
            {o.accusedId === null
              ? 'The vote was tied, so they slipped away.'
              : !o.imposterCaught
                ? `The village accused ${name(view, o.accusedId)} instead.`
                : o.winner === 'imposter'
                  ? `Caught, but they guessed “${o.guess}”.`
                  : o.guess
                    ? `Caught, and they guessed “${o.guess}”.`
                    : 'Caught, and out of time to guess.'}
          </p>
        </div>
        <p className="small">Votes & scores</p>
        <ul className="slips scores">
          {ranking.map((p) => (
            <li key={p.id} className={`slip ${p.id === round.imposterId ? 'sel' : ''}`}>
              <Token index={seat(view, p.id)} />
              <span className="name">{p.name}</span>
              <span className="meta">
                {counts[p.id] ? `${counts[p.id]} vote${counts[p.id] > 1 ? 's' : ''} · ` : ''}
                {view.scores[p.id] ?? 0} {view.scores[p.id] === 1 ? 'pt' : 'pts'}
              </span>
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
