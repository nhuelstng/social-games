// Before and after a duel: exchanging cards, and the moment the trousers fall.
import { useState } from 'react'
import { card, VEREIN, VEREINE, type VereinId } from '../../game/gwand/cards'
import type { TableView } from '../../game/gwand/game'
import { other, type Seat, winnerOf } from '../../game/gwand/rules'
import { t } from '../../lang'
import { isHost, nameOf } from '../party/kit'
import { useSettled } from '../party/settled'
import { Button, CLOTH, Crest, Gentleman } from './art'
import { CardSheet, DeckSheet, Strip, Where } from './bits'
import type { Screen } from './GwRoom'
import { does, nameAt, opens, whoIs } from './talk'

type Props = Screen & { tb: TableView }

export function Swap({ view, tb, now, send }: Props) {
  const seat = tb.seat!
  const me = tb.sides[seat]
  const they = nameAt(view, tb, other(seat))
  const [k, setK] = useState<number | null>(null)
  const held = tb.hand.find((h) => h.k === k)
  const left = tb.endsAt ? Math.max(0, Math.ceil((tb.endsAt - now) / 1000)) : null
  return (
    <div className="gw-swap">
      <header>
        <Crest id={me.verein} size={38} />
        <h2>{t(me.busy ? 'Your ten cards' : 'Ready')}</h2>
        <span className="gw-vs">
          {t('against {name}, {club}', { name: they, club: t(VEREIN[tb.sides[other(seat)].verein].name) })}
        </span>
      </header>
      <p className="lede">
        {!me.busy
          ? t('{name} is still sorting cards.', { name: they })
          : me.swaps
            ? `${t(me.swaps === 1 ? 'They have to last for the whole game. You may exchange one.' : me.swaps === 2 ? 'They have to last for the whole game. You may exchange two.' : 'They have to last for the whole game. You may exchange three.')} ${opens(view, tb)}`
            : t('That was your last exchange.')}
      </p>
      <Strip className="grid" cards={tb.hand} on={held?.k ?? null} onPick={(h) => setK(h.k === k ? null : h.k)} />
      <div className="gw-about">
        {held ? (
          <div>
            <h3>{t(card(held.c).name)}</h3>
            <Where c={held.c} />
            <p>{does(card(held.c), tb.sides.map((s) => s.verein)) || t(card(held.c).line)}</p>
          </div>
        ) : (
          <p className="gw-hint">{t('Tap a card to see what it does.')}</p>
        )}
      </div>
      <div className="actions">
        {me.busy ? (
          <>
            {me.swaps > 0 && (
              <button className="btn secondary" disabled={!held} onClick={() => held && (setK(null), send({ type: 'swap', k: held.k }))}>
                {held ? t('Exchange {card}', { card: t(card(held.c).name) }) : t('Exchange a card')}
              </button>
            )}
            <button className="btn primary" onClick={() => send({ type: 'keep' })}>
              {t('Keep these')}{left !== null && left <= 30 ? ` (${left})` : ''}
            </button>
          </>
        ) : (
          <p className="waiting">{t('Waiting for {name}…', { name: they })}</p>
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
      <div className="gw-clubs" role="radiogroup" aria-label={t('Your club')}>
        {VEREINE.map((v) => (
          <button key={v} role="radio" aria-checked={v === mine} className={v === mine ? 'on' : ''} onClick={() => send({ type: 'club', club: v })}>
            <Crest id={v} size={46} />
            <b>{t(VEREIN[v].name)}</b>
          </button>
        ))}
      </div>
      {shown ? (
        <div className="gw-club">
          <p>{t(shown.style)}</p>
          <p>
            <b>{t('Always:')}</b> {t(shown.power)}
          </p>
          <p>
            <b>{t('{leader}, once:', { leader: t(shown.leader.name) })}</b> {t(shown.leader.does)}
          </p>
          <button className="btn small secondary" onClick={() => setDeck(mine)}>
            {t('See the cards')}
          </button>
        </div>
      ) : (
        <p className="gw-club">{t('Pick one, or let the draw decide.')}</p>
      )}
      {deck && <DeckSheet id={deck} onClose={() => setDeck(null)} onCard={setC} />}
      {c && <CardSheet c={c} onClose={() => setC(null)} />}
    </>
  )
}

export function Over({ view, tb, send }: Props) {
  const settled = useSettled()
  const host = isHost(view)
  const w = winnerOf(tb)
  const low: Seat = tb.seat ?? 0
  const pair = [low, other(low)] as const
  const you = tb.seat !== null
  const name = (s: Seat) => (s === tb.seat ? t('You') : nameAt(view, tb, s))
  const running = view.tables.filter((x) => !x.over)
  const many = view.tables.length > 1 || view.players.length > 2
  const mine = view.mine !== null && view.mine !== tb.id
  return (
    <>
      <div className="content gw-end">
        <h2>{w === null ? t('Nobody has any trousers left') : w === tb.seat ? t('You win, trousers and all') : you ? t('You lose. There they go') : t('{name} wins', { name: name(w) })}</h2>
        <p className="lede">
          {w === null
            ? t('A draw. The brass band looks at the ceiling.')
            : w === tb.seat
              ? t(tb.who[other(w)] === null ? '{name} will need a longer apron.' : '{name} will need a minute.', { name: name(other(w)) })
              : you
                ? t('{name} won {n} rounds. Nobody will mention it. Everybody saw it.', { name: name(w), n: tb.rounds.filter((r) => r.winner === w).length })
                : t('{name} will need a minute.', { name: name(other(w)) })}
        </p>
        <div className="gw-stage">
          {pair.map((s) => (
            <figure key={s}>
              <Gentleman cloth={CLOTH[tb.sides[s].verein]} down={tb.sides[s].buttons <= 0} />
              <figcaption>
                <b>{name(s)}</b>
                <span>{t(VEREIN[tb.sides[s].verein].name)}</span>
              </figcaption>
            </figure>
          ))}
        </div>
        <ul className="gw-rounds" aria-label={t('Rounds')}>
          {tb.rounds.map((r, i) => (
            <li key={i}>
              <b className={r.winner === low ? 'won' : ''}>{r.totals[low]}</b>
              <span>{t('Round {n}', { n: i + 1 })}</span>
              <b className={r.winner === other(low) ? 'won' : ''}>{r.totals[other(low)]}</b>
            </li>
          ))}
        </ul>
        {many && <Tables view={view} send={send} here={tb.id} />}
        {(many || view.heat > 1) && <Standings view={view} />}
        <section className="settings">
          <p className="label">{t('Your club for the next duel')}</p>
          <ClubPick view={view} send={send} />
        </section>
      </div>
      <div className="actions">
        {mine && (
          <button className="btn secondary" onClick={() => send({ type: 'watch', table: view.mine! })}>
            {t('Back to my duel')}
          </button>
        )}
        {running.length ? (
          <p className="waiting">
            {t(running.length === 1 ? 'One table is still playing…' : '{n} tables are still playing…', { n: running.length })}
          </p>
        ) : host ? (
          <>
            <button className="btn primary" disabled={!settled} onClick={() => send({ type: 'next' })}>
              {t(many ? 'Next duels, new pairs' : 'Another duel')}
            </button>
            <button className="btn ghost" disabled={!settled} onClick={() => send({ type: 'lobby' })}>
              {t('Back to the lobby')}
            </button>
          </>
        ) : (
          <p className="waiting">{t('Waiting for {name}…', { name: nameOf(view, view.hostId) })}</p>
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
      <p className="label">{t('All tables')}</p>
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
              <em>{t(x.id === here ? 'here' : x.over ? 'see the end' : 'watch')}</em>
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
      <p className="label">{t('The evening so far')}</p>
      <ul className="slips scores">
        {list.map((p) => (
          <li key={p.id} className={`slip ${p.connected ? '' : 'offline'}`}>
            <span className="name">
              {p.name}
              {p.id === view.me && <span className="you"> ({t('you')})</span>}
            </span>
            <span className="meta">
              {t(of(p.id).played === 1 ? '{n} duel' : '{n} duels', { n: of(p.id).played })}
            </span>
            <span className="pts">{of(p.id).won}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

