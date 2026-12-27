// The table during a round: their rows, the strap with the news, your rows,
// your hand. Everything to decide about a card happens in one panel above the
// hand, so nobody has to aim at a small row with a thumb.
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { card, ROWS, type Row, SKY, VEREIN } from '../../game/gwand/cards'
import type { TableView } from '../../game/gwand/game'
import { comebacks, type Happening, type Held, leaderReady, type Move, needs, other, playable, recallable, roastable, rowStrengths, rowsFor, type Seat, total } from '../../game/gwand/rules'
import { listOf, t } from '../../lang'
import { formatClock } from '../hooks'
import { isHost } from '../party/kit'
import { Button, Crest, RowIcon } from './art'
import { CardFace, CardSheet, Strip, Where } from './bits'
import type { Screen } from './GwRoom'
import { does, listNames, nameAt, opens, preview, tell, titleOf } from './talk'

type Props = Screen & { tb: TableView }
/** A card in the hand, the leader, or passing. */
type Choice = number | 'leader' | 'pass'
/** Without a clock, the host may have the Wirt move for someone who is asleep. */
const ASLEEP = 45_000

export function Board({ view, tb, now, send }: Props) {
  const seat = tb.seat
  const low: Seat = seat ?? 0
  const high = other(low)
  const [choice, setChoice] = useState<Choice | null>(null)
  const [close, setClose] = useState<{ c: string; value?: number } | null>(null)
  const [side, setSide] = useState<Seat | null>(null)
  const [story, setStory] = useState(false)
  const myTurn = seat !== null && tb.phase === 'play' && tb.turn === seat
  const show = useNews(tb)
  const last = tb.log.at(-1)

  // The chosen card has been played (perhaps by the clock).
  const chosen = typeof choice === 'number' ? tb.hand.find((h) => h.k === choice) : undefined
  const open = choice !== null && (typeof choice !== 'number' || chosen) ? choice : null
  const play = (m: Move) => {
    setChoice(null)
    send(m)
  }
  const pick = (c: Choice) => setChoice(open === c ? null : c)
  const up = seat !== null ? tb.sides[seat] : null
  const they = tb.sides[high]
  const ahead = up && total(up, tb.weather) > total(they, tb.weather)

  return (
    <div className={`gw-table ${myTurn ? 'mine' : ''} ${seat === null ? 'watching' : ''}`}>
      <Bar {...{ view, tb }} s={high} onOpen={() => setSide(high)} />
      <Half {...{ tb }} s={high} far onCard={setClose} />
      <Strap {...{ view, tb, now }} last={last} onOpen={() => setStory(true)} onNudge={isHost(view) && tb.phase === 'play' && !tb.endsAt && now - tb.since > ASLEEP ? () => send({ type: 'skip', table: tb.id }) : undefined} />
      <Half {...{ tb }} s={low} onCard={setClose} />
      <Bar {...{ view, tb }} s={low} onOpen={() => setSide(low)}>
        {up && tb.phase === 'play' && !up.passed && (
          <>
            {up.leader && (
              <button className={`gw-act ${open === 'leader' ? 'on' : ''}`} disabled={!myTurn || !leaderReady(up)} onClick={() => pick('leader')}>
                {t(titleOf(up.verein))}
              </button>
            )}
            <button className={`gw-act pass ${open === 'pass' ? 'on' : ''}`} disabled={!myTurn} onClick={() => (they.passed && ahead ? play({ type: 'pass' }) : pick('pass'))}>
              {t(they.passed && ahead ? 'Pass and win' : 'Pass')}
            </button>
          </>
        )}
      </Bar>
      <div className="gw-hand">
        {seat === null ? (
          <p className="gw-hint">{t('You are watching. Nobody sees any hands from here.')}</p>
        ) : (
          <Strip cards={tb.hand} on={chosen?.k ?? null} onPick={(h) => pick(h.k)} off={(h) => !playable(card(h.c), up!, they)} />
        )}
        {seat !== null && !tb.hand.length && <p className="gw-hint">{t('Your hand is empty.')}</p>}
      </div>
      {open !== null && up && (
        <Panel key={`panel ${open}`} {...{ tb, myTurn, play }} choice={open} held={chosen} onClose={() => setChoice(null)} />
      )}
      <aside className="gw-log" aria-hidden>
        <h3>{t('Round {n}', { n: tb.round })}</h3>
        <Moves {...{ view, tb }} />
      </aside>
      {/* Whoever is already choosing has seen enough; the strap still says it. */}
      {show && open === null && <News key={`news ${show.n}`} {...tell(view, tb, show)} h={show} />}
      {tb.phase === 'round' && <RoundOver {...{ view, tb, now, send }} />}
      {close && <CardSheet {...close} onClose={() => setClose(null)} />}
      {side !== null && <SideSheet {...{ view, tb }} s={side} onClose={() => setSide(null)} />}
      {story && <Story {...{ view, tb, send }} onClose={() => setStory(false)} />}
    </div>
  )
}

/** The other side's newest move, for a moment. Your own you have just made yourself. */
function useNews(tb: TableView): Happening | null {
  const seen = useRef({ n: tb.n, id: tb.id })
  const [show, setShow] = useState<Happening | null>(null)
  useEffect(() => {
    const fresh = seen.current.id === tb.id && tb.n > seen.current.n
    seen.current = { n: tb.n, id: tb.id }
    const h = tb.log.at(-1)
    if (!fresh || !h || h.by === tb.seat) return setShow(null)
    setShow(h)
    const timer = setTimeout(() => setShow(null), h.what === 'pass' ? 1500 : 2300)
    return () => clearTimeout(timer)
    // The log only changes together with its number.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tb.n, tb.id])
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
function Bar({ view, tb, s, onOpen, children }: { view: Screen['view']; tb: TableView; s: Seat; onOpen: () => void; children?: ReactNode }) {
  const me = tb.sides[s]
  const sum = total(me, tb.weather)
  const you = s === tb.seat, name = you ? t('You') : nameAt(view, tb, s)
  return (
    <div className={`gw-bar ${s === (tb.seat ?? 0) ? 'low' : 'high'} ${tb.phase === 'play' && tb.turn === s ? 'turn' : ''}`}>
      <button className="gw-who" onClick={onOpen} aria-label={t('{name}: {n} of 2 buttons, {cards} cards in hand. Show more', { name, n: me.buttons, cards: me.handLeft })}>
        <Crest id={me.verein} size={30} />
        <span>
          <b>{name}</b>
          <i>
            <Button on={me.buttons > 0} />
            <Button on={me.buttons > 1} />
            {!you && (
              <em>
                {t(me.handLeft === 1 ? '{n} card' : '{n} cards', { n: me.handLeft })}
              </em>
            )}
          </i>
        </span>
      </button>
      {me.passed && <span className="gw-passed">{t('passed')}</span>}
      {children}
      <output className={`gw-sum ${sum > total(tb.sides[other(s)], tb.weather) ? 'ahead' : ''}`} aria-label={t('{n} in all', { n: sum })}>
        <span key={sum}>{sum}</span>
      </output>
    </div>
  )
}

const SKY_NAME = ['snow', 'rain', 'foehn'] as const
function Half({ tb, s, far, onCard }: { tb: TableView; s: Seat; far?: boolean; onCard: (c: { c: string; value: number }) => void }) {
  const me = tb.sides[s]
  const rows: Row[] = far ? [2, 1, 0] : [0, 1, 2]
  return (
    <div className={`gw-half ${far ? 'far' : ''}`}>
      {rows.map((r) => {
        const values = rowStrengths(me, tb.weather, r)
        const sum = values.reduce((a, b) => a + b, 0)
        const extra = [tb.weather[r] && t(card(SKY[r]).name), me.prosit[r] && t('counts double')].filter(Boolean).join(', ')
        return (
          <section key={r} className={`gw-row r${r} ${tb.weather[r] ? SKY_NAME[r] : ''} ${me.prosit[r] ? 'prosit' : ''}`} aria-label={`${t(ROWS[r])}: ${sum}${extra && `, ${extra}`}`}>
            <span className="gw-rowhead">
              <b>{sum}</b>
              <RowIcon r={r} />
              {me.prosit[r] && <em>×2</em>}
            </span>
            {me.rows[r].length ? (
              <Strip cards={me.rows[r]} values={values} onPick={(h) => onCard({ c: h.c, value: values[me.rows[r].findIndex((u) => u.k === h.k)] })} />
            ) : (
              <span className="gw-rowname">{t(ROWS[r])}</span>
            )}
            {tb.weather[r] && <span className="gw-sky" aria-hidden />}
          </section>
        )
      })}
    </div>
  )
}

/** The leather strap across the middle: whose turn, how long, and what happened last. */
function Strap({ view, tb, now, last, onOpen, onNudge }: { view: Screen['view']; tb: TableView; now: number; last?: Happening; onOpen: () => void; onNudge?: () => void }) {
  const mine = tb.turn === tb.seat
  const on = view.players.find((p) => p.id === tb.who[tb.turn])
  const they = nameAt(view, tb, tb.turn)
  const passed = tb.sides[other(tb.turn)].passed
  const left = tb.endsAt ? tb.endsAt - now : null
  const head =
    tb.phase === 'round' ? t('Round {n} is over', { n: tb.round })
    : mine ? (passed ? t('{name} has passed. Your turn', { name: nameAt(view, tb, other(tb.turn)) }) : t('Your turn'))
    : on && !on.connected ? t('{name} is offline, the Wirt steps in', { name: they })
    : passed && tb.seat !== null ? t('You have passed. {name} plays on', { name: they })
    : t('{name} is thinking…', { name: they })
  const news = last ? tell(view, tb, last) : null
  const stayed = (tb.rounds.at(-1)?.stays ?? []).flatMap((c) => (c ? [t(card(c).name)] : []))
  return (
    <div className={`gw-strap ${mine && tb.phase === 'play' ? 'mine' : ''}`}>
      <button onClick={onOpen} aria-label={t('{what}. Show what happened', { what: head })}>
        <b>
          {head}
          {left !== null && tb.phase === 'play' && left < 60_000 && <time className={left < 15_000 ? 'hurry' : ''}>{formatClock(left)}</time>}
        </b>
        <span aria-live="polite">{news ? `${news.head}. ${news.more}` : [stayed.length ? t('{names} stayed from last round.', { names: listOf(stayed) }) : t('Round {n}.', { n: tb.round }), opens(view, tb)].join(' ')}</span>
      </button>
      {onNudge && !mine && (
        <button className="gw-act" onClick={onNudge}>
          {t('Move for them')}
        </button>
      )}
    </div>
  )
}

/** Everything about the chosen card, and every way to play it. */
function Panel({ tb, choice, held, myTurn, play, onClose }: {
  tb: TableView
  choice: Choice
  held?: Held
  myTurn: boolean
  play: (m: Move) => void
  onClose: () => void
}) {
  const me = tb.sides[tb.seat!]
  const they = tb.sides[other(tb.seat!)]

  let title: ReactNode
  let text: string
  let picture: ReactNode = null
  let ways: ReactNode = null
  if (choice === 'pass') {
    title = t('Pass for this round?')
    text = t(me.handLeft === 1 ? "You keep your {n} card for later, but you can't come back before the next round." : "You keep your {n} cards for later, but you can't come back before the next round.", { n: me.handLeft })
    ways = (
      <button className="btn small primary" disabled={!myTurn} onClick={() => play({ type: 'pass' })}>
        {t('Yes, pass')}
      </button>
    )
  } else if (choice === 'leader') {
    const { leader } = VEREIN[me.verein]
    title = t(leader.name)
    text = `${t(leader.does)} ${t('Only once in the game, and it counts as your move.')}`
    picture = <Crest id={me.verein} size={54} />
    const can = myTurn && leaderReady(me)
    if (leader.needs === 'row') ways = <Rows {...{ tb, me, can }} rows={([0, 1, 2] as const).filter((r) => !me.prosit[r])} make={(row) => ({ type: 'leader', row })} play={play} />
    else if (leader.needs === 'gone') ways = <Strip className="pick" cards={comebacks(me)} onPick={(h) => can && play({ type: 'leader', target: h.k })} />
    else if (leader.needs === 'sky')
      ways = (
        <Strip className="pick" cards={SKY.map((c, i) => ({ k: i, c }))} onPick={(h) => can && play({ type: 'leader', sky: h.k })} />
      )
    else
      ways = (
        <button className="btn small primary" disabled={!can} onClick={() => play({ type: 'leader' })}>
          {t('Draw a card')}
        </button>
      )
  } else {
    const h = held!
    const c = card(h.c)
    title = t(c.name)
    text = does(c, tb.sides.map((s) => s.verein)) || t(c.line)
    picture = <CardFace c={h.c} />
    const need = needs(c)
    const base = { type: 'play' as const, k: h.k }
    if (!playable(c, me, they)) text += ` ${t(c.kind === 'prosit' ? 'All your rows are singing already.' : c.kind === 'roast' ? 'Nobody sits over there yet.' : 'You have nobody to call back yet.')}`
    else if (need === 'row') ways = <Rows {...{ tb, me }} can={myTurn} rows={rowsFor(c, me)} make={(row) => ({ ...base, row })} play={play} />
    else {
      const whom = need === 'mine' ? recallable(me) : need === 'theirs' ? roastable(they) : need === 'comeback' ? comebacks(me) : []
      ways = whom.length ? (
        <Strip className="pick" cards={whom} onPick={(u) => myTurn && play({ ...base, target: u.k })} />
      ) : (
        <button className="btn small primary" disabled={!myTurn} onClick={() => play(base)}>
          {c.kind !== 'guest' ? t('Play it') : t(c.ability === 'spy' ? 'To their {row}' : 'To the {row}', { row: t(ROWS[c.rows[0]]) })}
          <Effect tb={tb} m={base} />
        </button>
      )
      if (need === 'comeback' && !whom.length) text += ` ${t('Nobody has gone home yet.')}`
      if (whom.length) text += ` ${t(need === 'comeback' ? 'Whom?' : need === 'mine' ? 'Whom do you call?' : 'Who gets it?')}`
    }
    if (c.kind === 'watschn') {
      const hit = preview(tb, base)?.gone ?? []
      text += ` ${hit.length ? t('Right now: {names}.', { names: listNames(hit) }) : t('Right now: nobody.')}`
    }
  }

  return (
    <div className="gw-panel" role="dialog" aria-label={t('Your move')}>
      <button className="gw-x" aria-label={t('Put it back')} onClick={onClose}>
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
      {!myTurn && <p className="gw-hint">{t('Not your turn yet. You can already think.')}</p>}
    </div>
  )
}

function Rows({ tb, me, rows, make, play, can }: { tb: TableView; me: { prosit: boolean[] }; rows: Row[]; make: (r: Row) => Move; play: (m: Move) => void; can: boolean }) {
  return rows.length ? (
    rows.map((r) => (
      <button key={r} className="btn small primary" disabled={!can} onClick={() => play(make(r))}>
        <RowIcon r={r} />
        {t(ROWS[r])}
        <Effect tb={tb} m={make(r)} />
      </button>
    ))
  ) : (
    <p className="gw-hint">{me.prosit.every(Boolean) && t('All your rows are singing already.')}</p>
  )
}

const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '±0')
/** What it would do to both sums. */
function Effect({ tb, m }: { tb: TableView; m: Move }) {
  const p = preview(tb, m)
  if (!p) return null
  return (
    <span className="gw-effect">
      {(p.mine !== 0 || p.theirs === 0) && (
        <i>
          {t(p.more ? 'you {n} or more' : 'you {n}', { n: signed(p.mine) })}
        </i>
      )}
      {p.theirs !== 0 && <i>{t('them {n}', { n: signed(p.theirs) })}</i>}
    </span>
  )
}

function RoundOver({ view, tb, now, send }: Props) {
  const r = tb.rounds.at(-1)!
  const low: Seat = tb.seat ?? 0
  const loser = r.winner === null ? null : other(r.winner)
  const name = (s: Seat) => (s === tb.seat ? t('You') : nameAt(view, tb, s))
  const tie = r.totals[0] === r.totals[1]
  const order = [low, other(low)] as const
  const wirt = tb.seat !== null && tb.who[other(tb.seat)] === null
  return (
    <div className="gw-over-round" role="dialog" aria-label={t('Round {n}', { n: tb.round })}>
      <div>
        <p className="gw-small">{t('Round {n}', { n: tb.round })}</p>
        <p className="gw-count">
          <b className={r.winner === low ? 'won' : ''}>{r.totals[low]}</b>
          <i>:</i>
          <b className={r.winner === other(low) ? 'won' : ''}>{r.totals[other(low)]}</b>
        </p>
        <h2>{r.winner === null ? t('A draw. Both lose a button.') : r.winner === tb.seat ? t('The round is yours') : t('{name} takes the round', { name: name(r.winner) })}</h2>
        {!tie && loser !== null && <p className="gw-small">{loser === tb.seat ? t('You lose a button.') : t('{name} loses a button.', { name: name(loser) })}</p>}
        {tie && r.winner !== null && <p>{t('A draw counts as a win for Minga.')}</p>}
        <ul>
          {order.map((s) => (
            <li key={s}>
              <span>{name(s)}</span>
              <Button on={tb.sides[s].buttons > 0} />
              <span className={r.winner !== s && tb.sides[s].buttons === 1 ? 'gw-pop' : ''}>
                <Button on={tb.sides[s].buttons > 1} />
              </span>
            </li>
          ))}
        </ul>
        {order.map((s) => r.stays[s] && <p key={s}>{t(s === tb.seat ? '{card} stays at your table.' : "{card} stays at {name}'s table.", { card: t(card(r.stays[s]).name), name: name(s) })}</p>)}
        {r.winner !== null && tb.sides[r.winner].verein === 'oberland' && <p>{r.winner === tb.seat ? t('You draw a card.') : t('{name} draws a card.', { name: name(r.winner) })}</p>}
        {wirt ? (
          <button className="btn small primary" onClick={() => send({ type: 'on' })}>
            {t('Next round')}
          </button>
        ) : (
          <p className="gw-hint">{t('Next round in {n} s', { n: Math.max(0, Math.ceil(((tb.endsAt ?? now) - now) / 1000)) })}</p>
        )}
      </div>
    </div>
  )
}

/** Club, leader, and everybody who has gone home. */
function SideSheet({ view, tb, s, onClose }: { view: Screen['view']; tb: TableView; s: Seat; onClose: () => void }) {
  const me = tb.sides[s]
  const v = VEREIN[me.verein]
  const you = s === tb.seat
  const gone = me.gone
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet gw-deck" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <header>
          <Crest id={me.verein} size={44} />
          <h3>
            {you ? t('You') : nameAt(view, tb, s)}, {t(v.name)}
          </h3>
        </header>
        <p>
          {t(you
            ? (me.handLeft === 1 ? '{n} card in your hand, {left} left in the deck.' : '{n} cards in your hand, {left} left in the deck.')
            : (me.handLeft === 1 ? '{n} card in their hand, {left} left in the deck.' : '{n} cards in their hand, {left} left in the deck.'), { n: me.handLeft, left: me.deckLeft })}
        </p>
        <p>
          <b>{t('Always:')}</b> {t(v.power)}
        </p>
        <p>
          <b>{t(v.leader.name)}:</b> {t(me.leader ? v.leader.does : 'has been called already.')}
        </p>
        <p>
          <b>{t('Gone home:')}</b> {!gone.length && t('nobody yet.')}
        </p>
        {!!gone.length && (
          <ul>
            {gone.map((h) => (
              <li key={h.k}>
                <CardFace c={h.c} />
                <span>{t(card(h.c).name)}</span>
              </li>
            ))}
          </ul>
        )}
        <button className="btn primary" onClick={onClose}>
          {t('Close')}
        </button>
      </div>
    </div>
  )
}

function Moves({ view, tb }: Pick<Props, 'view' | 'tb'>) {
  return tb.log.length ? (
    <ol className="gw-moves">
      {tb.log.map((h) => {
        const x = tell(view, tb, h)
        return (
          <li key={h.n} className={h.by === (tb.seat ?? 0) ? 'low' : 'high'}>
            <b>{x.head}.</b> {x.more}
          </li>
        )
      })}
    </ol>
  ) : (
    <p>{t('Nobody has played a card yet.')}</p>
  )
}

/** The last few moves in words, and the host's way out. */
function Story({ view, tb, send, onClose }: Omit<Props, 'now'> & { onClose: () => void }) {
  const [sure, setSure] = useState(false)
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet gw-story" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <h3>{t('Round {n} so far', { n: tb.round })}</h3>
        <Moves {...{ view, tb }} />
        <button className="btn primary" onClick={onClose}>
          {t('Close')}
        </button>
        {isHost(view) && (
          <button className="btn ghost" onClick={() => (sure ? send({ type: 'lobby' }) : setSure(true))}>
            {t(sure ? 'Sure? This ends it for everybody' : 'End the evening')}
          </button>
        )}
      </div>
    </div>
  )
}
