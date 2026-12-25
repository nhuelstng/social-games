// Before and after a duel: exchanging cards, and the moment the trousers fall.
import { useState } from 'react'
import { doing, card, VEREIN, VEREINE, type VereinId } from '../../game/gwand/cards'
import type { TableView } from '../../game/gwand/game'
import { other, type Seat, winnerOf } from '../../game/gwand/rules'
import { isHost, nameOf } from '../party/kit'
import { useSettled } from '../party/settled'
import { Button, CLOTH, Crest, Gentleman } from './art'
import { CardSheet, DeckSheet, Strip, Where } from './bits'
import type { Screen } from './GwRoom'
import { nameAt, whoIs } from './talk'

type Props = Screen & { t: TableView }

export function Swap({ view, t, now, send }: Props) {
  const seat = t.seat!
  const me = t.sides[seat]
  const they = nameAt(view, t, other(seat))
  const [k, setK] = useState<number | null>(null)
  const held = t.hand.find((h) => h.k === k)
  const left = t.endsAt ? Math.max(0, Math.ceil((t.endsAt - now) / 1000)) : null
  return (
    <div className="gw-swap">
      <header>
        <Crest id={me.verein} size={38} />
        <h2>{me.busy ? 'Your ten cards' : 'Ready'}</h2>
        <span className="gw-vs">
          against {they}, {VEREIN[t.sides[other(seat)].verein].name}
        </span>
      </header>
      <p className="lede">
        {!me.busy
          ? `${they} is still sorting cards.`
          : me.swaps
            ? `They have to last for the whole game. You may exchange ${me.swaps === 1 ? 'one' : me.swaps === 2 ? 'two' : 'three'}. ${t.first === seat ? 'You open.' : `${they} opens.`}`
            : 'That was your last exchange.'}
      </p>
      <Strip className="grid" cards={t.hand} on={held?.k ?? null} onPick={(h) => setK(h.k === k ? null : h.k)} />
      <div className="gw-about">
        {held ? (
          <div>
            <h3>{card(held.c).name}</h3>
            <Where c={held.c} />
            <p>{doing(card(held.c), t.sides.map((s) => s.verein)) || card(held.c).line}</p>
          </div>
        ) : (
          <p className="gw-hint">Tap a card to see what it does.</p>
        )}
      </div>
      <div className="actions">
        {me.busy ? (
          <>
            {me.swaps > 0 && (
              <button className="btn secondary" disabled={!held} onClick={() => held && (setK(null), send({ type: 'swap', k: held.k }))}>
                {held ? `Exchange ${card(held.c).name}` : 'Exchange a card'}
              </button>
            )}
            <button className="btn primary" onClick={() => send({ type: 'keep' })}>
              Keep these{left !== null && left <= 30 ? ` (${left})` : ''}
            </button>
          </>
        ) : (
          <p className="waiting">Waiting for {they}…</p>
        )}
      </div>
    </div>
  )
}

/** Choose what you bring to the next duel. */
export function ClubPick({ view, send }: Pick<Screen, 'view' | 'send'>) {
  const mine = view.clubs[view.me]
  const [deck, setDeck] = useState<VereinId | null>(null)
  const [c, setC] = useState<string | null>(null)
  const shown = mine && VEREIN[mine]
  return (
    <>
      <div className="gw-clubs" role="radiogroup" aria-label="Your club">
        {VEREINE.map((v) => (
          <button key={v} role="radio" aria-checked={v === mine} className={v === mine ? 'on' : ''} onClick={() => send({ type: 'club', club: v })}>
            <Crest id={v} size={46} />
            <b>{VEREIN[v].name}</b>
          </button>
        ))}
      </div>
      {shown ? (
        <div className="gw-club">
          <p>{shown.style}</p>
          <p>
            <b>Always:</b> {shown.power}
          </p>
          <p>
            <b>{shown.leader.name}, once:</b> {shown.leader.does}
          </p>
          <button className="btn small secondary" onClick={() => setDeck(mine)}>
            See the cards
          </button>
        </div>
      ) : (
        <p className="gw-club">Pick one, or let the draw decide.</p>
      )}
      {deck && <DeckSheet id={deck} onClose={() => setDeck(null)} onCard={setC} />}
      {c && <CardSheet c={c} onClose={() => setC(null)} />}
    </>
  )
}

export function Over({ view, t, send }: Props) {
  const settled = useSettled()
  const host = isHost(view)
  const w = winnerOf(t)
  const low: Seat = t.seat ?? 0
  const pair = [low, other(low)] as const
  const you = t.seat !== null
  const name = (s: Seat) => (s === t.seat ? 'You' : nameAt(view, t, s))
  const running = view.tables.filter((x) => !x.over)
  const many = view.tables.length > 1 || view.players.length > 2
  const mine = view.mine !== null && view.mine !== t.id
  return (
    <>
      <div className="content gw-end">
        <h2>{w === null ? 'Nobody has any trousers left' : w === t.seat ? 'You win, trousers and all' : you ? 'You lose. There they go' : `${name(w)} wins`}</h2>
        <p className="lede">
          {w === null
            ? 'A draw. The brass band looks at the ceiling.'
            : w === t.seat
              ? `${name(other(w))} ${t.who[other(w)] === null ? 'will need a longer apron.' : 'will need a minute.'}`
              : you
                ? `${name(w)} won ${t.rounds.filter((r) => r.winner === w).length} rounds. Nobody will mention it. Everybody saw it.`
                : `${name(other(w))} will need a minute.`}
        </p>
        <div className="gw-stage">
          {pair.map((s) => (
            <figure key={s}>
              <Gentleman cloth={CLOTH[t.sides[s].verein]} down={t.sides[s].buttons <= 0} />
              <figcaption>
                <b>{name(s)}</b>
                <span>{VEREIN[t.sides[s].verein].name}</span>
              </figcaption>
            </figure>
          ))}
        </div>
        <ul className="gw-rounds" aria-label="Rounds">
          {t.rounds.map((r, i) => (
            <li key={i}>
              <b className={r.winner === low ? 'won' : ''}>{r.totals[low]}</b>
              <span>Round {i + 1}</span>
              <b className={r.winner === other(low) ? 'won' : ''}>{r.totals[other(low)]}</b>
            </li>
          ))}
        </ul>
        {many && <Tables view={view} send={send} here={t.id} />}
        {(many || view.heat > 1) && <Standings view={view} />}
        <section className="settings">
          <p className="label">Your club for the next duel</p>
          <ClubPick view={view} send={send} />
        </section>
      </div>
      <div className="actions">
        {mine && (
          <button className="btn secondary" onClick={() => send({ type: 'watch', table: view.mine! })}>
            Back to my duel
          </button>
        )}
        {running.length ? (
          <p className="waiting">
            {running.length === 1 ? 'One table is' : `${running.length} tables are`} still playing…
          </p>
        ) : host ? (
          <>
            <button className="btn primary" disabled={!settled} onClick={() => send({ type: 'next' })}>
              {many ? 'Next duels, new pairs' : 'Another duel'}
            </button>
            <button className="btn ghost" disabled={!settled} onClick={() => send({ type: 'lobby' })}>
              Back to the lobby
            </button>
          </>
        ) : (
          <p className="waiting">Waiting for {nameOf(view, view.hostId)}…</p>
        )}
      </div>
    </>
  )
}

/** The other tables, with a way to look over somebody's shoulder. */
export function Tables({ view, send, here }: Pick<Screen, 'view' | 'send'> & { here: number }) {
  if (view.tables.length < 2) return null
  return (
    <section>
      <p className="label">All tables</p>
      <ul className="gw-tables">
        {view.tables.map((x) => (
          <li key={x.id} className={x.id === here ? 'here' : ''}>
            <button disabled={x.id === here} onClick={() => send({ type: 'watch', table: x.id })}>
              {([0, 1] as const).map((s) => (
                <span key={s}>
                  <Crest id={x.clubs[s]} size={22} />
                  <b>{whoIs(view, x.who[s])}</b>
                  <Button on={x.buttons[s] > 0} />
                  <Button on={x.buttons[s] > 1} />
                </span>
              ))}
              <em>{x.id === here ? 'here' : x.over ? 'see the end' : 'watch'}</em>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Standings({ view }: { view: Screen['view'] }) {
  const of = (id: string) => view.scores[id] ?? { won: 0, played: 0 }
  const list = [...view.players].sort((a, b) => of(b.id).won - of(a.id).won || of(a.id).played - of(b.id).played)
  return (
    <section>
      <p className="label">The evening so far</p>
      <ul className="slips scores">
        {list.map((p) => (
          <li key={p.id} className={`slip ${p.connected ? '' : 'offline'}`}>
            <span className="name">
              {p.name}
              {p.id === view.me && <span className="you"> (you)</span>}
            </span>
            <span className="meta">
              {of(p.id).played} {of(p.id).played === 1 ? 'duel' : 'duels'}
            </span>
            <span className="pts">{of(p.id).won}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

