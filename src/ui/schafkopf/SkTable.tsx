import { type CSSProperties, type ReactNode, useEffect, useMemo, useState } from 'react'
import { type Card, isTrump, SUIT_NAME, suitOf } from '../../game/schafkopf/cards'
import { sameContract, trumpRule } from '../../game/schafkopf/schafkopf'
import type { Contract, HandView, Kind, SkIntent, SkView } from '../../game/schafkopf/types'
import { listOf, t } from '../../lang'
import { rich } from '../../lang/rich'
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
        <div className="sk-trick" aria-label={t('Cards on the table')} aria-live="polite">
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
  if (hand.declarer === id) return id === view.me ? t('you play') : t(hand.contract?.kind === 'sauspiel' ? 'plays' : 'plays alone')
  if (hand.partner === id) return t('partner')
  return null
}

function bidLabel(hand: HandView, id: string): string | null {
  if (hand.phase !== 'bid') return null
  const b = hand.bids[id]
  if (!b) return null
  return 'pass' in b ? t('passes') : contractShort(b.contract)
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
        {hand.dealer === hand.seats.indexOf(id) && <span className="sk-dealer" title={t('Dealer')}>{t('deals')}</span>}
      </div>
      <TrickLine>
        {bid ??
          (hand.phase === 'knock'
            ? hand.knocks.includes(id)
              ? t('knocked')
              : hand.knockAnswered.includes(id)
                ? t('no knock')
                : t('thinking…')
            : hand.phase === 'bid'
              ? turn
                ? t('thinking…')
                : null
              : tricks(n))}
        {hand.knocks.includes(id) && hand.phase !== 'knock' && ` · ${t('knocked')}`}
        {hand.kontra === id && ` · ${t('Kontra')}`}
        {hand.re === id && ` · ${t('Re')}`}
        {p?.connected === false && ` · ${t('offline')}`}
      </TrickLine>
      {isHost && needsMove && (
        <button className="sk-move-for" onClick={() => send({ type: 'autoplay', target: id })}>
          {t('Move for {name}', { name: p.name })}
        </button>
      )}
    </div>
  )
}

const tricks = (n: number) => (n === 0 ? t('no tricks') : n === 1 ? t('1 trick') : t('{n} tricks', { n }))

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
      <b>{t('You')}</b>
      {r && <span className="sk-role">{r}</span>}
      {hand.dealer === hand.seats.indexOf(view.me) && <span className="sk-dealer">{t('deal')}</span>}
      {hand.phase === 'play' && (
        <span>
          · {tricks(n)}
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
          rich('<b>Ramsch</b>: most points pays')
        ) : c.kind === 'sauspiel' ? (
          rich(hand.declarer === view.me ? '<b>You</b> play with the <b>{suit}-Sau</b>' : '<b>{name}</b> plays with the <b>{suit}-Sau</b>', {
            name: nameOf(view, hand.declarer),
            suit: t(SUIT_NAME[c.suit!]),
          })
        ) : (
          rich(hand.declarer === view.me ? '<b>You</b> play <b>{game}</b>' : '<b>{name}</b> plays <b>{game}</b>', {
            name: nameOf(view, hand.declarer),
            game: contractName(c),
          })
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

  if (!seated) return <p className="sk-turn">{t('You are watching this game.')}</p>

  if (hand.phase === 'knock') {
    const answered = hand.knockAnswered.includes(me)
    if (!answered) {
      return (
        <div className="sk-ask">
          <p className="sk-turn">
            {rich('<b>Your first four cards.</b> Knock to double the game?')}
          </p>
          <div className="sk-ask-row">
            <button className="btn primary small" onClick={() => send({ type: 'knock', knock: true })}>
              {t('Knock')}
            </button>
            <button className="btn small" onClick={() => send({ type: 'knock', knock: false })}>
              {t('No')}
            </button>
          </div>
        </div>
      )
    }
    const waiting = hand.seats.filter((id) => !hand.knockAnswered.includes(id)).map((id) => nameOf(view, id))
    return <p className="sk-turn">{t('Waiting for {names} to decide on knocking…', { names: waiting.join(', ') })}</p>
  }

  if (hand.phase === 'bid') {
    if (hand.turn === me) return <BidPanel view={view} hand={hand} send={send} />
    return (
      <p className="sk-turn">
        {rich(hand.turn && hand.bids[hand.turn] ? '<b>{name}</b> was outbid. Going higher?' : '<b>{name}</b> is deciding whether to play…', { name: turnName })}
      </p>
    )
  }

  if (hand.phase === 'play') {
    const lead = hand.collecting || hand.trick.cards.length === 0 || hand.trick.cards.length === 4
    const doubling = hand.canKontra ? (
      <button className="sk-double" onClick={() => send({ type: 'kontra' })}>
        {t('Kontra!')}
      </button>
    ) : hand.canRe ? (
      <button className="sk-double" onClick={() => send({ type: 're' })}>
        {t('Re!')}
      </button>
    ) : null
    const last = hand.lastTrick && (
      <button className="sk-last-btn" aria-pressed={showLast} onClick={() => setShowLast(!showLast)}>
        {t(showLast ? 'Back' : 'Last trick')}
      </button>
    )
    return (
      <div className="sk-turn-row">
        <p className="sk-turn">
          {hand.turn === me ? (
            <>
              <b>{t('Your turn.')}</b>{' '}
              {lead ? t('Lead any card.') : <FollowHint hand={hand} />}
            </>
          ) : (
            rich('<b>{name}</b> is playing…', { name: turnName })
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
  const rule = trumpRule(hand.contract)
  const led = hand.trick.cards[0]?.card
  if (!led) return null
  if (isTrump(led, rule)) return <>{t('Trump was led.')}</>
  const s = suitOf(led)
  const follows = hand.legal.some((c) => !isTrump(c, rule) && suitOf(c) === s)
  return follows ? (
    <span className="sk-follow">
      {rich('Follow suit: {suit}', { suit: <Suit s={s} size={16} /> })}
    </span>
  ) : (
    <>{t("You can't follow, so play any card.")}</>
  )
}

export const KIND_ROWS: { kind: Kind; tout: boolean; label: string }[] = [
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
    <div className="sk-bid" role="group" aria-label={t('Announce a game')}>
      <p className="sk-turn">
        <b>{t(outbid ? 'You were outbid.' : 'Do you want to play?')}</b>{' '}
        {top ? (
          t('Highest so far: {name}, {game}.', { name: nameOf(view, top.id), game: contractShort(top.c) })
        ) : (
          t('Nobody has announced a game yet.')
        )}
      </p>
      <div className="sk-bid-rows">
        {shown.map((r) => (
          <div key={`${r.kind}${r.tout}`} className="sk-bid-row">
            <span className="sk-bid-label">{t(r.label)}</span>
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
                        <Suit s={o.suit} size={16} /> {r.kind === 'sauspiel' ? t('{suit}-Sau', { suit: t(SUIT_NAME[o.suit]) }) : t(SUIT_NAME[o.suit])}
                      </>
                    ) : (
                      t(r.label)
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
          {t(tout ? 'Back to normal games' : 'Tout: take every trick, for double…')}
        </button>
      )}
      <div className="sk-ask-row">
        <button className="btn small" onClick={() => send({ type: 'bid', bid: { pass: true } })}>
          {t(outbid ? 'Give way' : 'Pass')}
        </button>
        <button
          className="btn primary small"
          disabled={!pick}
          onClick={() => pick && send({ type: 'bid', bid: { contract: pick } })}
        >
          {pick ? t('Play {game}', { game: contractShort(pick) }) : t('Pick a game')}
        </button>
      </div>
    </div>
  )
}

const rankOf = (c: Contract) =>
  c.kind === 'sie' ? 6 : c.kind === 'sauspiel' ? 1 : c.kind === 'solo' ? (c.tout ? 5 : 3) : c.tout ? 4 : 2

// ---------- my cards ----------

function Hand({ view, hand, send }: Props) {
  const [picked, setPicked] = useState<Card | null>(null)
  useEffect(() => setPicked(null), [hand.turn, hand.trick.cards.length])
  const cards = hand.myCards
  const myTurn = hand.phase === 'play' && hand.turn === view.me
  const rule = hand.contract ? trumpRule(hand.contract) : null
  const n = cards.length
  const tap = (c: Card) => {
    if (!myTurn || !hand.legal.includes(c)) return
    if (coarse() && picked !== c) return setPicked(c)
    send({ type: 'play', card: c })
  }
  return (
    <div className={`sk-hand n${n}`} role="group" aria-label={t('Your cards')}>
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
            aria-label={t('Play {card}', { card: c })}
            onClick={() => tap(c)}
          >
            <CardFace card={c} trump={!!rule && isTrump(c, rule)} dim={myTurn && !legal} />
          </button>
        )
      })}
      {picked && <p className="sk-tap-again">{t('Tap again to play')}</p>}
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
  const names = (ids: string[]) => listOf(ids.map((id, i) => (i && id === view.me ? t('You##in the middle of a sentence') : nameOf(view, id))))
  /** Whose verb it is: mine, somebody else's, ours, or that of several others. */
  const who = (ids: string[]) => (ids.length > 1 ? (ids.includes(view.me) ? 'us' : 'all') : ids[0] === view.me ? 'me' : 'one')
  const offline = view.players.filter((p) => !p.connected).map((p) => p.name)
  let head: string
  let sub: string
  if (!c) {
    head = t('Thrown in')
    sub = t('Nobody wanted to play. The deal moves on.')
  } else if (c.kind === 'ramsch') {
    const lost = { names: names(r.losers) }, none = { names: names(r.jungfrau) }
    head = r.durchmarsch
      ? r.durchmarsch === view.me ? t('Durchmarsch by You!') : t('Durchmarsch by {name}!', { name: nameOf(view, r.durchmarsch) })
      : { me: t('You pay'), one: t('{names} pays', lost), us: t('{names} pay##you are one of them', lost), all: t('{names} pay', lost) }[who(r.losers)]
    sub = r.durchmarsch ? t('Every trick in a Ramsch: the other three pay.') : t('Most points: {n}.', { n: r.points[r.losers[0]] })
    if (!r.durchmarsch && r.jungfrau.length)
      sub += ` ${{
        me: t('You took no trick (Jungfrau) and get double.'),
        one: t('{names} took no trick (Jungfrau) and gets double.', none),
        us: t('{names} took no trick (Jungfrau) and get double.##you are one of them', none),
        all: t('{names} took no trick (Jungfrau) and get double.', none),
      }[who(r.jungfrau)]}`
  } else if (c.kind === 'sie') {
    head = r.declarer === view.me ? t('You have a Sie!') : t('{name} has a Sie!', { name: nameOf(view, r.declarer) })
    sub = t('All four Ober and all four Unter. Nobody can take a trick against that.')
  } else {
    const vars = { names: names(side), game: contractShort(c) }
    head = {
      me: t(r.won ? 'You win the {game}' : 'You lose the {game}', vars),
      one: t(r.won ? '{names} wins the {game}' : '{names} loses the {game}', vars),
      us: t(r.won ? '{names} win the {game}##you are one of them' : '{names} lose the {game}##you are one of them', vars),
      all: t(r.won ? '{names} win the {game}' : '{names} lose the {game}', vars),
    }[who(side)]
    sub =
      r.note === 'tout-lost'
        ? t('A Tout needs every trick, and the others took one.')
        : c.tout
          ? t('Every single trick.')
          : t('{n} points to {m}.', { n: r.declarerPoints, m: 120 - r.declarerPoints })
  }
  const extras = [
    r.schneider && t('Schneider'),
    r.schwarz && t('Schwarz'),
    r.laufende > 0 && t('{n} Laufende', { n: r.laufende }),
    hand.knocks.length > 0 && t('knocked ×{n}', { n: 2 ** hand.knocks.length }),
    hand.kontra && t('Kontra'),
    hand.re && t('Re'),
  ].filter(Boolean) as string[]

  return (
    <div className="sk-result" role="dialog" aria-label={t('Result of this game')}>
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
          {t(c.kind === 'sauspiel' ? 'Worth {n} each' : 'Worth {n} from each of the three', { n: r.value })}
        </p>
      )}
      <table className="sk-deltas">
        <tbody>
          {hand.seats.map((id) => (
            <tr key={id} className={id === view.me ? 'me' : ''}>
              <th scope="row">{nameOf(view, id)}</th>
              <td>{c ? t('{n} pts', { n: r.points[id] }) : ''}</td>
              <td className={r.deltas[id] > 0 ? 'plus' : r.deltas[id] < 0 ? 'minus' : ''}>{signed(r.deltas[id])}</td>
              <td className="total">{signed(view.scores[id] ?? 0)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {offline.length > 0 && (
        <p className="sk-worth">
          {t('Waiting for {names} to come back before the next deal.', { names: listOf(offline) })}
          {isHost ? ` ${t('Or go back to the lobby and remove them.')}` : ''}
        </p>
      )}
      <div className="sk-ask-row">
        {(seated || isHost) && (
          <button className="btn primary" disabled={offline.length > 0} onClick={() => send({ type: 'next', n: hand.n })}>
            {t('Next game')}
          </button>
        )}
        {isHost && (
          <button className="btn ghost" onClick={() => send({ type: 'lobby' })}>
            {t('Lobby')}
          </button>
        )}
      </div>
    </div>
  )
}
