import { type CSSProperties, type ReactNode, useEffect, useMemo, useState } from 'react'
import { type Card, isTrump, suitOf } from '../../game/schafkopf/cards'
import { sameContract, trumpRule } from '../../game/schafkopf/schafkopf'
import type { Contract, HandView, Kind, SkIntent, SkView } from '../../game/schafkopf/types'
import { Token } from '../art'
import { CardBack, CardFace, Suit } from './art'
import { nameOf } from './Panels'
import { contractName, contractShort, signed } from './words'

type Pos = 'bottom' | 'left' | 'top' | 'right'
const POS: Pos[] = ['bottom', 'left', 'top', 'right']

interface Props {
  view: SkView
  hand: HandView
  send: (i: SkIntent) => void
}

/** Touch screens need a second tap to play, so a stray touch can't throw a card away. */
const coarse = () => typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches

export function SkTable({ view, hand, send }: Props) {
  const me = view.me
  const base = hand.seats.includes(me) ? hand.seats.indexOf(me) : 0
  const posOf = (id: string): Pos => POS[(hand.seats.indexOf(id) - base + 4) % 4]
  const at = (p: Pos) => hand.seats[(base + POS.indexOf(p)) % 4]
  const seatIndex = (id: string) => view.players.findIndex((p) => p.id === id)
  const [showLast, setShowLast] = useState(false)
  useEffect(() => setShowLast(false), [hand.lastTrick])

  const trick = showLast && hand.lastTrick ? hand.lastTrick : hand.trick
  const winner = hand.collecting || showLast ? (hand.lastTrick?.winner ?? null) : null

  return (
    <div className="sk-play">
      <section className="sk-table">
        <div className="sk-surface" />
        {(['left', 'top', 'right'] as Pos[]).map((p) => (
          <Seat key={p} pos={p} id={at(p)} view={view} hand={hand} token={seatIndex(at(p))} send={send} />
        ))}
        <div className="sk-trick" aria-label="Cards on the table" aria-live="polite">
          {trick.cards.map((c) => (
            <CardFace
              key={c.card}
              card={c.card}
              className={`t-${posOf(c.by)} ${winner === c.by ? 'won' : ''}`}
            />
          ))}
          {hand.phase === 'play' && hand.turn === me && !hand.collecting && !showLast && <div className="t-bottom sk-slot" />}
        </div>
        <Call view={view} hand={hand} />
      </section>

      <section className="sk-me">
        <Actions view={view} hand={hand} send={send} showLast={showLast} setShowLast={setShowLast} />
        <Hand view={view} hand={hand} send={send} />
        <MySeat view={view} hand={hand} token={seatIndex(me)} />
      </section>

      {hand.phase === 'result' && hand.result && <Result view={view} hand={hand} send={send} />}
    </div>
  )
}

function role(view: SkView, hand: HandView, id: string): string | null {
  if (hand.declarer === id) return hand.contract?.kind === 'sauspiel' ? 'plays' : 'plays alone'
  if (hand.partner === id) return 'partner'
  return null
}

function bidLabel(hand: HandView, id: string): string | null {
  if (hand.phase !== 'bid') return null
  const b = hand.bids[id]
  if (!b) return null
  return 'pass' in b ? 'passes' : contractShort(b.contract)
}

function Seat({ pos, id, view, hand, token, send }: { pos: Pos; id: string; view: SkView; hand: HandView; token: number; send: Props['send'] }) {
  const p = view.players.find((q) => q.id === id)
  const isHost = view.me === view.hostId
  const turn = hand.turn === id && hand.phase !== 'result' && !(hand.phase === 'knock')
  const waitingKnock = hand.phase === 'knock' && !hand.knockAnswered.includes(id)
  const needsMove = p && !p.connected && (turn || waitingKnock)
  const n = hand.trickCounts[id] ?? 0
  const r = role(view, hand, id)
  const bid = bidLabel(hand, id)
  return (
    <div className={`sk-seat ${pos} ${turn ? 'turn' : ''} ${p?.connected === false ? 'offline' : ''}`}>
      <div className="sk-backs" style={{ '--n': hand.counts[id] || 2.6 } as CSSProperties}>
        {Array.from({ length: hand.counts[id] ?? 0 }, (_, i) => (
          <CardBack key={i} />
        ))}
      </div>
      <div className="sk-tag">
        <Token index={token} />
        <b>{p?.name ?? '…'}</b>
        {r && <span className="sk-role">{r}</span>}
        {hand.dealer === hand.seats.indexOf(id) && <span className="sk-dealer" title="Dealer">deals</span>}
      </div>
      <TrickLine>
        {bid ??
          (hand.phase === 'knock'
            ? hand.knocks.includes(id)
              ? 'knocked'
              : hand.knockAnswered.includes(id)
                ? 'no knock'
                : 'thinking…'
            : hand.phase === 'bid'
              ? turn
                ? 'thinking…'
                : null
              : `${n ? n : 'no'} trick${n === 1 ? '' : 's'}`)}
        {hand.knocks.includes(id) && hand.phase !== 'knock' && ' · knocked'}
        {hand.kontra === id && ' · Kontra'}
        {hand.re === id && ' · Re'}
        {p?.connected === false && ' · offline'}
      </TrickLine>
      {isHost && needsMove && (
        <button className="sk-move-for" onClick={() => send({ type: 'autoplay', target: id })}>
          Move for {p.name}
        </button>
      )}
    </div>
  )
}

/** The small line under a seat; hidden when there's nothing to say. */
function TrickLine({ children }: { children: ReactNode }) {
  const parts = (Array.isArray(children) ? children : [children]).filter((c) => c !== null && c !== false && c !== undefined)
  return parts.length ? <div className="sk-tricks">{parts}</div> : null
}

function MySeat({ view, hand, token }: { view: SkView; hand: HandView; token: number }) {
  if (!hand.seats.includes(view.me)) return null
  const n = hand.trickCounts[view.me] ?? 0
  const r = role(view, hand, view.me)
  return (
    <p className="sk-my-seat">
      <Token index={token} />
      <b>You</b>
      {r && <span className="sk-role">{r === 'plays' || r === 'plays alone' ? 'you play' : 'partner'}</span>}
      {hand.dealer === hand.seats.indexOf(view.me) && <span className="sk-dealer">deal</span>}
      {hand.phase === 'play' && (
        <span>
          · {n ? n : 'no'} trick{n === 1 ? '' : 's'}
        </span>
      )}
    </p>
  )
}

function Call({ view, hand }: { view: SkView; hand: HandView }) {
  const c = hand.contract
  if (!c || hand.phase === 'result') return null
  const mult = 2 ** (hand.knocks.length + (hand.kontra ? 1 : 0) + (hand.re ? 1 : 0))
  return (
    <div className="sk-call">
      {c.suit && c.kind !== 'ramsch' && <Suit s={c.suit} size={22} />}
      <span>
        {c.kind === 'ramsch' ? (
          <>
            <b>Ramsch</b>: most points pays
          </>
        ) : (
          <>
            <b>{nameOf(view, hand.declarer)}</b> {hand.declarer === view.me ? 'play' : 'plays'}{' '}
            {c.kind === 'sauspiel' ? (
              <>
                with the <b>{contractName(c).split(' on the ')[1]}</b>
              </>
            ) : (
              <b>{contractName(c)}</b>
            )}
          </>
        )}
        {mult > 1 && <span className="sk-mult"> ×{mult}</span>}
      </span>
    </div>
  )
}

// ---------- what I can do now ----------

function Actions({
  view,
  hand,
  send,
  showLast,
  setShowLast,
}: Props & { showLast: boolean; setShowLast: (v: boolean) => void }) {
  const me = view.me
  const seated = hand.seats.includes(me)
  const turnName = nameOf(view, hand.turn)

  if (!seated) return <p className="sk-turn">You are watching this game.</p>

  if (hand.phase === 'knock') {
    const answered = hand.knockAnswered.includes(me)
    if (!answered) {
      return (
        <div className="sk-ask">
          <p className="sk-turn">
            <b>Your first four cards.</b> Knock to double the game?
          </p>
          <div className="sk-ask-row">
            <button className="btn primary small" onClick={() => send({ type: 'knock', knock: true })}>
              Knock
            </button>
            <button className="btn small" onClick={() => send({ type: 'knock', knock: false })}>
              No
            </button>
          </div>
        </div>
      )
    }
    const waiting = hand.seats.filter((id) => !hand.knockAnswered.includes(id)).map((id) => nameOf(view, id))
    return <p className="sk-turn">Waiting for {waiting.join(', ')} to decide on knocking…</p>
  }

  if (hand.phase === 'bid') {
    if (hand.turn === me) return <BidPanel view={view} hand={hand} send={send} />
    return (
      <p className="sk-turn">
        <b>{turnName}</b> {hand.turn && hand.bids[hand.turn] ? 'was outbid. Going higher?' : 'is deciding whether to play…'}
      </p>
    )
  }

  if (hand.phase === 'play') {
    const lead = hand.collecting || hand.trick.cards.length === 0 || hand.trick.cards.length === 4
    const doubling = hand.canKontra ? (
      <button className="sk-double" onClick={() => send({ type: 'kontra' })}>
        Kontra!
      </button>
    ) : hand.canRe ? (
      <button className="sk-double" onClick={() => send({ type: 're' })}>
        Re!
      </button>
    ) : null
    const last = hand.lastTrick && (
      <button className="sk-last-btn" aria-pressed={showLast} onClick={() => setShowLast(!showLast)}>
        {showLast ? 'Back' : 'Last trick'}
      </button>
    )
    return (
      <div className="sk-turn-row">
        <p className="sk-turn">
          {hand.turn === me ? (
            <>
              <b>Your turn.</b>{' '}
              {lead ? 'Lead any card.' : <FollowHint hand={hand} />}
            </>
          ) : (
            <>
              <b>{turnName}</b> is playing…
            </>
          )}
        </p>
        {doubling}
        {last}
      </div>
    )
  }
  return null
}

function FollowHint({ hand }: { hand: HandView }) {
  const t = trumpRule(hand.contract)
  const led = hand.trick.cards[0]?.card
  if (!led) return null
  if (isTrump(led, t)) return <>Trump was led.</>
  const s = suitOf(led)
  const follows = hand.legal.some((c) => !isTrump(c, t) && suitOf(c) === s)
  return follows ? (
    <span className="sk-follow">
      Follow suit: <Suit s={s} size={16} />
    </span>
  ) : (
    <>You can't follow, so play any card.</>
  )
}

const KIND_ROWS: { kind: Kind; tout: boolean; label: string }[] = [
  { kind: 'sauspiel', tout: false, label: 'Sauspiel, call a Sau' },
  { kind: 'wenz', tout: false, label: 'Wenz' },
  { kind: 'geier', tout: false, label: 'Geier' },
  { kind: 'farbwenz', tout: false, label: 'Farbwenz' },
  { kind: 'solo', tout: false, label: 'Solo' },
  { kind: 'wenz', tout: true, label: 'Wenz Tout' },
  { kind: 'geier', tout: true, label: 'Geier Tout' },
  { kind: 'farbwenz', tout: true, label: 'Farbwenz Tout' },
  { kind: 'solo', tout: true, label: 'Solo Tout' },
  { kind: 'sie', tout: false, label: 'Sie' },
]

function BidPanel({ view, hand, send }: Props) {
  const [pick, setPick] = useState<Contract | null>(null)
  const [tout, setTout] = useState(false)
  const top = useMemo(() => {
    let best: { id: string; c: Contract } | null = null
    for (const id of hand.seats) {
      const b = hand.bids[id]
      if (b && 'contract' in b) best = !best || rankOf(b.contract) > rankOf(best.c) ? { id, c: b.contract } : best
    }
    return best
  }, [hand])
  const rows = KIND_ROWS.map((r) => ({
    ...r,
    opts: hand.bidOptions.filter((o) => o.kind === r.kind && !!o.tout === r.tout),
  })).filter((r) => r.opts.length)
  const hasTout = rows.some((r) => r.tout)
  const shown = rows.filter((r) => r.kind === 'sie' || r.tout === (tout && hasTout))
  const outbid = !!hand.bids[view.me]

  return (
    <div className="sk-bid" role="group" aria-label="Announce a game">
      <p className="sk-turn">
        <b>{outbid ? 'You were outbid.' : 'Do you want to play?'}</b>{' '}
        {top ? (
          <>
            Highest so far: {nameOf(view, top.id)}, {contractShort(top.c)}.
          </>
        ) : (
          'Nobody has announced a game yet.'
        )}
      </p>
      <div className="sk-bid-rows">
        {shown.map((r) => (
          <div key={`${r.kind}${r.tout}`} className="sk-bid-row">
            <span className="sk-bid-label">{r.label}</span>
            <div className="chips">
              {r.opts.map((o) => {
                const on = !!pick && sameContract(pick, o)
                return (
                  <button
                    key={`${o.kind}${o.suit ?? ''}${o.tout ? 't' : ''}`}
                    className={`chip ${on ? 'on' : ''}`}
                    aria-pressed={on}
                    onClick={() => setPick(on ? null : o)}
                  >
                    {o.suit ? (
                      <>
                        <Suit s={o.suit} size={16} /> {r.kind === 'sauspiel' ? `${suitWord(o.suit)}-Sau` : suitWord(o.suit)}
                      </>
                    ) : (
                      r.label
                    )}
                  </button>
                )
              })}
            </div>
          </div>
        ))}
      </div>
      {hasTout && (
        <button className={`chip sk-tout-toggle ${tout ? 'on' : ''}`} aria-pressed={tout} onClick={() => (setTout(!tout), setPick(null))}>
          {tout ? 'Back to normal games' : 'Tout: take every trick, for double…'}
        </button>
      )}
      <div className="sk-ask-row">
        <button className="btn small" onClick={() => send({ type: 'bid', bid: { pass: true } })}>
          {outbid ? 'Give way' : 'Pass'}
        </button>
        <button
          className="btn primary small"
          disabled={!pick}
          onClick={() => pick && send({ type: 'bid', bid: { contract: pick } })}
        >
          {pick ? `Play ${contractShort(pick)}` : 'Pick a game'}
        </button>
      </div>
    </div>
  )
}

const suitWord = (s: 'E' | 'G' | 'H' | 'S') => ({ E: 'Eichel', G: 'Gras', H: 'Herz', S: 'Schellen' })[s]
const rankOf = (c: Contract) =>
  c.kind === 'sie' ? 6 : c.kind === 'sauspiel' ? 1 : c.kind === 'solo' ? (c.tout ? 5 : 3) : c.tout ? 4 : 2

// ---------- my cards ----------

function Hand({ view, hand, send }: Props) {
  const [picked, setPicked] = useState<Card | null>(null)
  useEffect(() => setPicked(null), [hand.turn, hand.trick.cards.length])
  const cards = hand.myCards
  const myTurn = hand.phase === 'play' && hand.turn === view.me
  const t = hand.contract ? trumpRule(hand.contract) : null
  const n = cards.length
  const tap = (c: Card) => {
    if (!myTurn || !hand.legal.includes(c)) return
    if (coarse() && picked !== c) return setPicked(c)
    send({ type: 'play', card: c })
  }
  return (
    <div className={`sk-hand n${n}`} role="group" aria-label="Your cards">
      {cards.map((c, i) => {
        const legal = hand.legal.includes(c)
        const mid = (n - 1) / 2
        const rot = (i - mid) * (n > 6 ? 4 : 5)
        const drop = Math.abs(i - mid) ** 1.6 * 2.2
        const lift = myTurn && legal ? (picked === c ? 30 : 12) : 0
        return (
          <button
            key={c}
            className="sk-hand-card"
            style={{ transform: `rotate(${rot}deg) translateY(${drop - lift}px)`, zIndex: i }}
            disabled={!myTurn || !legal}
            aria-label={`Play ${c}`}
            onClick={() => tap(c)}
          >
            <CardFace card={c} trump={!!t && isTrump(c, t)} dim={myTurn && !legal} />
          </button>
        )
      })}
      {picked && <p className="sk-tap-again">Tap again to play</p>}
    </div>
  )
}

// ---------- result ----------

function Result({ view, hand, send }: Props) {
  const r = hand.result!
  const c = r.contract
  const isHost = view.me === view.hostId
  const seated = hand.seats.includes(view.me)
  const side = [r.declarer, r.partner].filter(Boolean) as string[]
  const names = (ids: string[]) => ids.map((id) => nameOf(view, id)).join(' and ')
  const offline = view.players.filter((p) => !p.connected).map((p) => p.name)
  let head: string
  let sub: string
  if (!c) {
    head = 'Thrown in'
    sub = 'Nobody wanted to play. The deal moves on.'
  } else if (c.kind === 'ramsch') {
    head = r.durchmarsch ? `Durchmarsch by ${nameOf(view, r.durchmarsch)}!` : `${names(r.losers)} ${r.losers.length > 1 || r.losers[0] === view.me ? 'pay' : 'pays'}`
    sub = r.durchmarsch
      ? 'Every trick in a Ramsch: the other three pay.'
      : `Most points: ${r.points[r.losers[0]]}.${r.jungfrau.length ? ` ${names(r.jungfrau)} took no trick (Jungfrau) and get${r.jungfrau.length === 1 && r.jungfrau[0] !== view.me ? 's' : ''} double.` : ''}`
  } else if (c.kind === 'sie') {
    head = `${nameOf(view, r.declarer)} ${r.declarer === view.me ? 'have' : 'has'} a Sie!`
    sub = 'All four Ober and all four Unter. Nobody can take a trick against that.'
  } else {
    const who = names(side)
    const plural = side.length > 1 || side[0] === view.me
    head = `${who} ${r.won ? (plural ? 'win' : 'wins') : plural ? 'lose' : 'loses'} the ${contractShort(c)}`
    sub =
      r.note === 'tout-lost'
        ? 'A Tout needs every trick, and the others took one.'
        : c.tout
          ? 'Every single trick.'
          : `${r.declarerPoints} points to ${120 - r.declarerPoints}.`
  }
  const extras = [
    r.schneider && 'Schneider',
    r.schwarz && 'Schwarz',
    r.laufende > 0 && `${r.laufende} Laufende`,
    hand.knocks.length > 0 && `knocked ×${2 ** hand.knocks.length}`,
    hand.kontra && 'Kontra',
    hand.re && 'Re',
  ].filter(Boolean) as string[]

  return (
    <div className="sk-result" role="dialog" aria-label="Result of this game">
      <h2>{head}</h2>
      <p className="sk-result-sub">{sub}</p>
      {extras.length > 0 && (
        <ul className="sk-extras">
          {extras.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}
      {c && c.kind !== 'ramsch' && r.value > 0 && (
        <p className="sk-worth">
          Worth {r.value} {c.kind === 'sauspiel' ? 'each' : 'from each of the three'}
        </p>
      )}
      <table className="sk-deltas">
        <tbody>
          {hand.seats.map((id) => (
            <tr key={id} className={id === view.me ? 'me' : ''}>
              <th scope="row">{nameOf(view, id)}</th>
              <td>{c ? `${r.points[id]} pts` : ''}</td>
              <td className={r.deltas[id] > 0 ? 'plus' : r.deltas[id] < 0 ? 'minus' : ''}>{signed(r.deltas[id])}</td>
              <td className="total">{signed(view.scores[id] ?? 0)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {offline.length > 0 && (
        <p className="sk-worth">
          Waiting for {offline.join(' and ')} to come back before the next deal.
          {isHost ? ' Or go back to the lobby and remove them.' : ''}
        </p>
      )}
      <div className="sk-ask-row">
        {(seated || isHost) && (
          <button className="btn primary" disabled={offline.length > 0} onClick={() => send({ type: 'next', n: hand.n })}>
            Next game
          </button>
        )}
        {isHost && (
          <button className="btn ghost" onClick={() => send({ type: 'lobby' })}>
            Lobby
          </button>
        )}
      </div>
    </div>
  )
}
