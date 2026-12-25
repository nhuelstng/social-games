// The table during a round: their rows, the strap with the news, your rows,
// your hand. Everything to decide about a card happens in one panel above the
// hand, so nobody has to aim at a small row with a thumb.
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { card, doing, ROWS, type Row, SKY, VEREIN } from '../../game/gwand/cards'
import type { TableView } from '../../game/gwand/game'
import { comebacks, type Happening, type Held, leaderReady, type Move, needs, other, playable, recallable, roastable, rowStrengths, rowsFor, type Seat, total } from '../../game/gwand/rules'
import { formatClock } from '../hooks'
import { isHost } from '../party/kit'
import { Button, Crest, RowIcon } from './art'
import { CardFace, CardSheet, Strip, Where } from './bits'
import type { Screen } from './GwRoom'
import { listNames, nameAt, preview, tell } from './talk'

type Props = Screen & { t: TableView }
/** A card in the hand, the leader, or passing. */
type Choice = number | 'leader' | 'pass'
/** Without a clock, the host may have the Wirt move for someone who is asleep. */
const ASLEEP = 45_000

export function Board({ view, t, now, send }: Props) {
  const seat = t.seat
  const low: Seat = seat ?? 0
  const high = other(low)
  const [choice, setChoice] = useState<Choice | null>(null)
  const [close, setClose] = useState<{ c: string; value?: number } | null>(null)
  const [side, setSide] = useState<Seat | null>(null)
  const [story, setStory] = useState(false)
  const myTurn = seat !== null && t.phase === 'play' && t.turn === seat
  const show = useNews(t)
  const last = t.log.at(-1)

  // The chosen card has been played (perhaps by the clock).
  const chosen = typeof choice === 'number' ? t.hand.find((h) => h.k === choice) : undefined
  const open = choice !== null && (typeof choice !== 'number' || chosen) ? choice : null
  const play = (m: Move) => {
    setChoice(null)
    send(m)
  }
  const pick = (c: Choice) => setChoice(open === c ? null : c)
  const up = seat !== null ? t.sides[seat] : null
  const they = t.sides[high]
  const ahead = up && total(up, t.weather) > total(they, t.weather)

  return (
    <div className={`gw-table ${myTurn ? 'mine' : ''} ${seat === null ? 'watching' : ''}`}>
      <Bar {...{ view, t }} s={high} onOpen={() => setSide(high)} />
      <Half {...{ t }} s={high} far onCard={setClose} />
      <Strap {...{ view, t, now }} last={last} onOpen={() => setStory(true)} onNudge={isHost(view) && t.phase === 'play' && !t.endsAt && now - t.since > ASLEEP ? () => send({ type: 'skip', table: t.id }) : undefined} />
      <Half {...{ t }} s={low} onCard={setClose} />
      <Bar {...{ view, t }} s={low} onOpen={() => setSide(low)}>
        {up && t.phase === 'play' && !up.passed && (
          <>
            {up.leader && (
              <button className={`gw-act ${open === 'leader' ? 'on' : ''}`} disabled={!myTurn || !leaderReady(up)} onClick={() => pick('leader')}>
                {VEREIN[up.verein].leader.name.replace('The ', '')}
              </button>
            )}
            <button className={`gw-act pass ${open === 'pass' ? 'on' : ''}`} disabled={!myTurn} onClick={() => (they.passed && ahead ? play({ type: 'pass' }) : pick('pass'))}>
              {they.passed && ahead ? 'Pass and win' : 'Pass'}
            </button>
          </>
        )}
      </Bar>
      <div className="gw-hand">
        {seat === null ? (
          <p className="gw-hint">You are watching. Nobody sees any hands from here.</p>
        ) : (
          <Strip cards={t.hand} on={chosen?.k ?? null} onPick={(h) => pick(h.k)} off={(h) => !playable(card(h.c), up!, they)} />
        )}
        {seat !== null && !t.hand.length && <p className="gw-hint">Your hand is empty.</p>}
      </div>
      {open !== null && up && (
        <Panel key={`panel ${open}`} {...{ t, myTurn, play }} choice={open} held={chosen} onClose={() => setChoice(null)} />
      )}
      <aside className="gw-log" aria-hidden>
        <h3>Round {t.round}</h3>
        <Moves {...{ view, t }} />
      </aside>
      {/* Whoever is already choosing has seen enough; the strap still says it. */}
      {show && open === null && <News key={`news ${show.n}`} {...tell(view, t, show)} h={show} />}
      {t.phase === 'round' && <RoundOver {...{ view, t, now, send }} />}
      {close && <CardSheet {...close} onClose={() => setClose(null)} />}
      {side !== null && <SideSheet {...{ view, t }} s={side} onClose={() => setSide(null)} />}
      {story && <Story {...{ view, t, send }} onClose={() => setStory(false)} />}
    </div>
  )
}

/** The other side's newest move, for a moment. Your own you have just made yourself. */
function useNews(t: TableView): Happening | null {
  const seen = useRef({ n: t.n, id: t.id })
  const [show, setShow] = useState<Happening | null>(null)
  useEffect(() => {
    const fresh = seen.current.id === t.id && t.n > seen.current.n
    seen.current = { n: t.n, id: t.id }
    const h = t.log.at(-1)
    if (!fresh || !h || h.by === t.seat) return setShow(null)
    setShow(h)
    const timer = setTimeout(() => setShow(null), h.what === 'pass' ? 1500 : 2300)
    return () => clearTimeout(timer)
    // The log only changes together with its number.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t.n, t.id])
  return show
}

function News({ head, more, h }: { head: string; more: string; h: Happening }) {
  return (
    <div className="gw-news" aria-hidden>
      {h.c && <CardFace c={h.c} />}
      <p>
        <b>{head}</b>
        <span>{more}</span>
      </p>
    </div>
  )
}

/** Who sits on this side, their buttons, what they have left, and the sum of it all. */
function Bar({ view, t, s, onOpen, children }: { view: Screen['view']; t: TableView; s: Seat; onOpen: () => void; children?: ReactNode }) {
  const me = t.sides[s]
  const sum = total(me, t.weather)
  const you = s === t.seat
  return (
    <div className={`gw-bar ${s === (t.seat ?? 0) ? 'low' : 'high'} ${t.phase === 'play' && t.turn === s ? 'turn' : ''}`}>
      <button className="gw-who" onClick={onOpen} aria-label={`${you ? 'You' : nameAt(view, t, s)}: ${me.buttons} of 2 buttons, ${me.handLeft} cards in hand. Show more`}>
        <Crest id={me.verein} size={30} />
        <span>
          <b>{you ? 'You' : nameAt(view, t, s)}</b>
          <i>
            <Button on={me.buttons > 0} />
            <Button on={me.buttons > 1} />
            {!you && (
              <em>
                {me.handLeft} card{me.handLeft === 1 ? '' : 's'}
              </em>
            )}
          </i>
        </span>
      </button>
      {me.passed && <span className="gw-passed">passed</span>}
      {children}
      <output className={`gw-sum ${sum > total(t.sides[other(s)], t.weather) ? 'ahead' : ''}`} aria-label={`${sum} in all`}>
        <span key={sum}>{sum}</span>
      </output>
    </div>
  )
}

const SKY_NAME = ['snow', 'rain', 'foehn'] as const
function Half({ t, s, far, onCard }: { t: TableView; s: Seat; far?: boolean; onCard: (c: { c: string; value: number }) => void }) {
  const me = t.sides[s]
  const rows: Row[] = far ? [2, 1, 0] : [0, 1, 2]
  return (
    <div className={`gw-half ${far ? 'far' : ''}`}>
      {rows.map((r) => {
        const values = rowStrengths(me, t.weather, r)
        const sum = values.reduce((a, b) => a + b, 0)
        const extra = [t.weather[r] && card(SKY[r]).name, me.prosit[r] && 'counts double'].filter(Boolean).join(', ')
        return (
          <section key={r} className={`gw-row r${r} ${t.weather[r] ? SKY_NAME[r] : ''} ${me.prosit[r] ? 'prosit' : ''}`} aria-label={`${ROWS[r]}: ${sum}${extra && `, ${extra}`}`}>
            <span className="gw-rowhead">
              <b>{sum}</b>
              <RowIcon r={r} />
              {me.prosit[r] && <em>×2</em>}
            </span>
            {me.rows[r].length ? (
              <Strip cards={me.rows[r]} values={values} onPick={(h) => onCard({ c: h.c, value: values[me.rows[r].findIndex((u) => u.k === h.k)] })} />
            ) : (
              <span className="gw-rowname">{ROWS[r]}</span>
            )}
            {t.weather[r] && <span className="gw-sky" aria-hidden />}
          </section>
        )
      })}
    </div>
  )
}

/** The leather strap across the middle: whose turn, how long, and what happened last. */
function Strap({ view, t, now, last, onOpen, onNudge }: { view: Screen['view']; t: TableView; now: number; last?: Happening; onOpen: () => void; onNudge?: () => void }) {
  const mine = t.turn === t.seat
  const on = view.players.find((p) => p.id === t.who[t.turn])
  const they = nameAt(view, t, t.turn)
  const passed = t.sides[other(t.turn)].passed
  const left = t.endsAt ? t.endsAt - now : null
  const head =
    t.phase === 'round' ? `Round ${t.round} is over`
    : mine ? (passed ? `${nameAt(view, t, other(t.turn))} has passed. Your turn` : 'Your turn')
    : on && !on.connected ? `${they} is offline, the Wirt steps in`
    : passed && t.seat !== null ? `You have passed. ${they} plays on`
    : `${they} is thinking…`
  const news = last ? tell(view, t, last) : null
  const stayed = (t.rounds.at(-1)?.stays ?? []).flatMap((c) => (c ? [card(c).name] : []))
  return (
    <div className={`gw-strap ${mine && t.phase === 'play' ? 'mine' : ''}`}>
      <button onClick={onOpen} aria-label={`${head}. Show what happened`}>
        <b>
          {head}
          {left !== null && t.phase === 'play' && left < 60_000 && <time className={left < 15_000 ? 'hurry' : ''}>{formatClock(left)}</time>}
        </b>
        <span aria-live="polite">{news ? `${news.head}. ${news.more}` : `${stayed.length ? `${stayed.join(' and ')} stayed from last round.` : `Round ${t.round}.`} ${t.seat === t.first ? 'You open' : `${nameAt(view, t, t.first)} opens`}.`}</span>
      </button>
      {onNudge && !mine && (
        <button className="gw-act" onClick={onNudge}>
          Move for them
        </button>
      )}
    </div>
  )
}

/** Everything about the chosen card, and every way to play it. */
function Panel({ t, choice, held, myTurn, play, onClose }: {
  t: TableView
  choice: Choice
  held?: Held
  myTurn: boolean
  play: (m: Move) => void
  onClose: () => void
}) {
  const me = t.sides[t.seat!]
  const they = t.sides[other(t.seat!)]

  let title: ReactNode
  let text: string
  let picture: ReactNode = null
  let ways: ReactNode = null
  if (choice === 'pass') {
    title = 'Pass for this round?'
    text = `You keep your ${me.handLeft} card${me.handLeft === 1 ? '' : 's'} for later, but you can't come back before the next round.`
    ways = (
      <button className="btn small primary" disabled={!myTurn} onClick={() => play({ type: 'pass' })}>
        Yes, pass
      </button>
    )
  } else if (choice === 'leader') {
    const { leader } = VEREIN[me.verein]
    title = leader.name
    text = `${leader.does} Only once in the game, and it counts as your move.`
    picture = <Crest id={me.verein} size={54} />
    const can = myTurn && leaderReady(me)
    if (leader.needs === 'row') ways = <Rows {...{ t, me, can }} rows={([0, 1, 2] as const).filter((r) => !me.prosit[r])} make={(row) => ({ type: 'leader', row })} play={play} />
    else if (leader.needs === 'gone') ways = <Strip className="pick" cards={comebacks(me)} onPick={(h) => can && play({ type: 'leader', target: h.k })} />
    else if (leader.needs === 'sky')
      ways = (
        <Strip className="pick" cards={SKY.map((c, i) => ({ k: i, c }))} onPick={(h) => can && play({ type: 'leader', sky: h.k })} />
      )
    else
      ways = (
        <button className="btn small primary" disabled={!can} onClick={() => play({ type: 'leader' })}>
          Draw a card
        </button>
      )
  } else {
    const h = held!
    const c = card(h.c)
    title = c.name
    text = doing(c, t.sides.map((s) => s.verein)) || c.line
    picture = <CardFace c={h.c} />
    const need = needs(c)
    const base = { type: 'play' as const, k: h.k }
    if (!playable(c, me, they)) text += ` ${c.kind === 'prosit' ? 'All your rows are singing already.' : c.kind === 'roast' ? 'Nobody sits over there yet.' : 'You have nobody to call back yet.'}`
    else if (need === 'row') ways = <Rows {...{ t, me }} can={myTurn} rows={rowsFor(c, me)} make={(row) => ({ ...base, row })} play={play} />
    else {
      const whom = need === 'mine' ? recallable(me) : need === 'theirs' ? roastable(they) : need === 'comeback' ? comebacks(me) : []
      ways = whom.length ? (
        <Strip className="pick" cards={whom} onPick={(u) => myTurn && play({ ...base, target: u.k })} />
      ) : (
        <button className="btn small primary" disabled={!myTurn} onClick={() => play(base)}>
          {c.kind !== 'guest' ? 'Play it' : c.ability === 'spy' ? `To their ${ROWS[c.rows[0]]}` : `To the ${ROWS[c.rows[0]]}`}
          <Effect t={t} m={base} />
        </button>
      )
      if (need === 'comeback' && !whom.length) text += ' Nobody has gone home yet.'
      if (whom.length) text += need === 'comeback' ? ' Whom?' : need === 'mine' ? ' Whom do you call?' : ' Who gets it?'
    }
    if (c.kind === 'watschn') {
      const hit = preview(t, base)?.gone ?? []
      text += hit.length ? ` Right now: ${listNames(hit)}.` : ' Right now: nobody.'
    }
  }

  return (
    <div className="gw-panel" role="dialog" aria-label="Your move">
      <button className="gw-x" aria-label="Put it back" onClick={onClose}>
        ×
      </button>
      <div className="gw-about">
        {picture}
        <div>
          <h3>{title}</h3>
          {held && <Where c={held.c} />}
          <p>{text}</p>
        </div>
      </div>
      <div className="gw-ways">{ways}</div>
      {!myTurn && <p className="gw-hint">Not your turn yet. You can already think.</p>}
    </div>
  )
}

function Rows({ t, me, rows, make, play, can }: { t: TableView; me: { prosit: boolean[] }; rows: Row[]; make: (r: Row) => Move; play: (m: Move) => void; can: boolean }) {
  return rows.length ? (
    rows.map((r) => (
      <button key={r} className="btn small primary" disabled={!can} onClick={() => play(make(r))}>
        <RowIcon r={r} />
        {ROWS[r]}
        <Effect t={t} m={make(r)} />
      </button>
    ))
  ) : (
    <p className="gw-hint">{me.prosit.every(Boolean) ? 'All your rows are singing already.' : ''}</p>
  )
}

const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '±0')
/** What it would do to both sums. */
function Effect({ t, m }: { t: TableView; m: Move }) {
  const p = preview(t, m)
  if (!p) return null
  return (
    <span className="gw-effect">
      {(p.mine !== 0 || p.theirs === 0) && (
        <i>
          you {signed(p.mine)}
          {p.more && ' or more'}
        </i>
      )}
      {p.theirs !== 0 && <i>them {signed(p.theirs)}</i>}
    </span>
  )
}

function RoundOver({ view, t, now, send }: Props) {
  const r = t.rounds.at(-1)!
  const low: Seat = t.seat ?? 0
  const winner = r.winner === null ? null : r.winner === t.seat ? 'You' : nameAt(view, t, r.winner)
  const nameOrYou = (s: Seat) => (s === t.seat ? 'You' : nameAt(view, t, s))
  const tie = r.totals[0] === r.totals[1]
  const order = [low, other(low)] as const
  const wirt = t.seat !== null && t.who[other(t.seat)] === null
  return (
    <div className="gw-over-round" role="dialog" aria-label={`Round ${t.round}`}>
      <div>
        <p className="gw-small">Round {t.round}</p>
        <p className="gw-count">
          <b className={r.winner === low ? 'won' : ''}>{r.totals[low]}</b>
          <i>:</i>
          <b className={r.winner === other(low) ? 'won' : ''}>{r.totals[other(low)]}</b>
        </p>
        <h2>{winner === null ? 'A draw. Both lose a button.' : winner === 'You' ? 'The round is yours' : `${winner} takes the round`}</h2>
        {!tie && r.winner !== null && <p className="gw-small">{r.winner === low ? nameOrYou(other(low)) : nameOrYou(low)} lose{(r.winner === low ? other(low) : low) === t.seat ? '' : 's'} a button.</p>}
        {tie && r.winner !== null && <p>A draw counts as a win for Minga.</p>}
        <ul>
          {order.map((s) => (
            <li key={s}>
              <span>{s === t.seat ? 'You' : nameAt(view, t, s)}</span>
              <Button on={t.sides[s].buttons > 0} />
              <span className={r.winner !== s && t.sides[s].buttons === 1 ? 'gw-pop' : ''}>
                <Button on={t.sides[s].buttons > 1} />
              </span>
            </li>
          ))}
        </ul>
        {order.map((s) => r.stays[s] && <p key={s}>{card(r.stays[s]).name} stays at {s === t.seat ? 'your' : `${nameAt(view, t, s)}'s`} table.</p>)}
        {r.winner !== null && t.sides[r.winner].verein === 'oberland' && <p>{winner} {winner === 'You' ? 'draw' : 'draws'} a card.</p>}
        {wirt ? (
          <button className="btn small primary" onClick={() => send({ type: 'on' })}>
            Next round
          </button>
        ) : (
          <p className="gw-hint">Next round in {Math.max(0, Math.ceil(((t.endsAt ?? now) - now) / 1000))} s</p>
        )}
      </div>
    </div>
  )
}

/** Club, leader, and everybody who has gone home. */
function SideSheet({ view, t, s, onClose }: { view: Screen['view']; t: TableView; s: Seat; onClose: () => void }) {
  const me = t.sides[s]
  const v = VEREIN[me.verein]
  const you = s === t.seat
  const gone = me.gone
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet gw-deck" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <header>
          <Crest id={me.verein} size={44} />
          <h3>
            {you ? 'You' : nameAt(view, t, s)}, {v.name}
          </h3>
        </header>
        <p>
          {me.handLeft} card{me.handLeft === 1 ? '' : 's'} in {you ? 'your' : 'their'} hand, {me.deckLeft} left in the deck.
        </p>
        <p>
          <b>Always:</b> {v.power}
        </p>
        <p>
          <b>{v.leader.name}:</b> {me.leader ? v.leader.does : 'has been called already.'}
        </p>
        <p>
          <b>Gone home:</b> {gone.length ? '' : 'nobody yet.'}
        </p>
        {!!gone.length && (
          <ul>
            {gone.map((h) => (
              <li key={h.k}>
                <CardFace c={h.c} />
                <span>{card(h.c).name}</span>
              </li>
            ))}
          </ul>
        )}
        <button className="btn primary" onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  )
}

function Moves({ view, t }: Pick<Props, 'view' | 't'>) {
  return t.log.length ? (
    <ol className="gw-moves">
      {t.log.map((h) => {
        const x = tell(view, t, h)
        return (
          <li key={h.n} className={h.by === (t.seat ?? 0) ? 'low' : 'high'}>
            <b>{x.head}.</b> {x.more}
          </li>
        )
      })}
    </ol>
  ) : (
    <p>Nobody has played a card yet.</p>
  )
}

/** The last few moves in words, and the host's way out. */
function Story({ view, t, send, onClose }: Omit<Props, 'now'> & { onClose: () => void }) {
  const [sure, setSure] = useState(false)
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet gw-story" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <h3>Round {t.round} so far</h3>
        <Moves {...{ view, t }} />
        <button className="btn primary" onClick={onClose}>
          Close
        </button>
        {isHost(view) && (
          <button className="btn ghost" onClick={() => (sure ? send({ type: 'lobby' }) : setSure(true))}>
            {sure ? 'Sure? This ends it for everybody' : 'End the evening'}
          </button>
        )}
      </div>
    </div>
  )
}
