// Side panels: the chalk slate with the score, the paper note with the
// current game, and the rules sheet.
import type { HandView, SkIntent, SkView } from '../../game/schafkopf/types'
import { CardFace, Suit } from './art'
import { contractName, contractShort, signed } from './words'

export const nameOf = (view: SkView, id: string | null | undefined) =>
  id === view.me ? 'You' : (view.players.find((p) => p.id === id)?.name ?? 'Someone')

/** Players in seat order: the hand's seats while playing, else the room order. */
const order = (view: SkView) => view.hand?.seats ?? view.players.map((p) => p.id)

/** Desktop: the full slate with every game. */
export function Slate({ view }: { view: SkView }) {
  const ids = order(view)
  const rows = view.history.slice(-8)
  return (
    <aside className="sk-side sk-slate" aria-label="Scores">
      <h3>Tafel</h3>
      <table>
        <thead>
          <tr>
            <th />
            {ids.map((id) => (
              <th key={id} scope="col">
                {nameOf(view, id)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr>
              <td colSpan={ids.length + 1} className="sk-chalk-empty">
                No games yet
              </td>
            </tr>
          )}
          {rows.map((r) => (
            <tr key={r.n}>
              <td>{r.contract ? contractShort(r.contract) : 'Thrown in'}</td>
              {ids.map((id) => (
                <td key={id}>{r.deltas[id] !== undefined ? signed(r.deltas[id]) : ''}</td>
              ))}
            </tr>
          ))}
          <tr className="sum">
            <td>Total</td>
            {ids.map((id) => (
              <td key={id}>{signed(view.scores[id] ?? 0)}</td>
            ))}
          </tr>
        </tbody>
      </table>
      {view.hand && <p className="sk-chalk">{nameOf(view, view.hand.seats[view.hand.dealer])} dealt</p>}
    </aside>
  )
}

/** Phones: totals only, hung on the wall. */
export function MiniSlate({ view }: { view: SkView }) {
  return (
    <div className="sk-w sk-mini-slate" aria-label="Scores">
      {order(view).map((id) => (
        <p key={id}>
          <span>{nameOf(view, id)}</span>
          <b>{signed(view.scores[id] ?? 0)}</b>
        </p>
      ))}
    </div>
  )
}

/** Desktop: what is being played, and the last trick. */
export function Note({ view, hand, send }: { view: SkView; hand: HandView; send: (i: SkIntent) => void }) {
  const c = hand.contract
  const isHost = view.me === view.hostId
  const first = hand.seats[(hand.dealer + 1) % 4]
  return (
    <aside className="sk-side sk-note" aria-label="This game">
      {c ? (
        <>
          <h3>{c.kind === 'ramsch' ? 'Ramsch' : contractShort(c)}</h3>
          <p className="sk-called">
            {c.kind === 'sauspiel' && (
              <>
                <Suit s={c.suit!} size={18} /> {nameOf(view, hand.declarer)} called the {contractName(c).split(' on the ')[1]}.
                <br />
                <span>
                  {hand.partner
                    ? `${nameOf(view, hand.partner)} ${hand.partner === view.me ? 'are' : 'is'} the partner.`
                    : 'The partner is still secret.'}
                </span>
              </>
            )}
            {c.kind === 'ramsch' && <span>Everyone for themselves. Most points loses.</span>}
            {c.kind !== 'sauspiel' && c.kind !== 'ramsch' && <span>{nameOf(view, hand.declarer)} against the other three.</span>}
          </p>
        </>
      ) : (
        <>
          <h3>{hand.phase === 'knock' ? 'Knocking' : 'Bidding'}</h3>
          <p className="sk-called">
            <span>{first === view.me ? 'You speak' : `${nameOf(view, first)} speaks`} first.</span>
          </p>
        </>
      )}
      <dl>
        {hand.phase === 'play' && (
          <>
            <dt>Trick</dt>
            <dd>{Math.min(8, Object.values(hand.trickCounts).reduce((a, b) => a + b, 0) + 1)} of 8</dd>
          </>
        )}
        {hand.knocks.length > 0 && (
          <>
            <dt>Knocked</dt>
            <dd>{hand.knocks.map((id) => nameOf(view, id)).join(', ')}</dd>
          </>
        )}
        {hand.kontra && (
          <>
            <dt>Kontra</dt>
            <dd>{nameOf(view, hand.kontra)}</dd>
          </>
        )}
        {hand.re && (
          <>
            <dt>Re</dt>
            <dd>{nameOf(view, hand.re)}</dd>
          </>
        )}
        <dt>Tariff</dt>
        <dd>
          {view.settings.tariff.base} / {view.settings.tariff.solo}
        </dd>
      </dl>
      {hand.lastTrick && (
        <>
          <h4>Last trick, won by {nameOf(view, hand.lastTrick.winner)}</h4>
          <div className="sk-last">
            {hand.lastTrick.cards.map((p) => (
              <CardFace key={p.card} card={p.card} />
            ))}
          </div>
        </>
      )}
      {isHost && hand.phase !== 'result' && (
        <div className="sk-note-actions">
          <button onClick={() => send({ type: 'lobby' })}>End game, back to lobby</button>
        </div>
      )}
    </aside>
  )
}

export function Rules({ view }: { view: SkView | null }) {
  const s = view?.settings
  return (
    <div className="sk-rules">
      <h3>How Schafkopf works</h3>
      <p>
        Four players, 32 cards, 8 each. Whoever wins a trick leads the next. Follow the suit that was led; trumps count
        as one suit. Card points: Sau 11, Zehn 10, König 4, Ober 3, Unter 2. There are 120 in the deck, and the playing
        side needs 61.
      </p>
      <p>
        <b>Trumps</b> in a Sauspiel and Solo are the four Ober, then the four Unter (Eichel, Gras, Herz, Schellen), then
        Herz (or the Solo suit). In a Wenz only the Unter are trumps.
      </p>
      <p>
        <b>Sauspiel:</b> call a Sau you don't hold, in a suit you do hold. Whoever has it plays with you, secretly. They
        must play it the first time its suit is led. <b>Wenz</b> and <b>Solo</b> are played alone against three.{' '}
        <b>Tout</b> means taking every trick, for double. <b>Sie</b> (all Ober and Unter) wins at once.
      </p>
      <p>
        <b>Paying:</b> a Sauspiel costs {s?.tariff.base ?? 10}, a Solo {s?.tariff.solo ?? 50}, plus {s?.tariff.base ?? 10}{' '}
        each for Schneider (under 31), Schwarz (no trick) and every Laufender (unbroken top trumps, from 3; Wenz from 2).
        Knocking, Kontra and Re each double it.
      </p>
      {s && (
        <p>
          <b>At this table:</b> when nobody plays, {s.nobodyPlays === 'ramsch' ? 'it’s Ramsch (most points pays)' : 'the cards are thrown in'}
          . Knocking {s.klopfen ? 'on' : 'off'}, Kontra and Re {s.kontra ? 'on' : 'off'}, Geier and Farbwenz{' '}
          {s.extraGames ? 'allowed' : 'not played'}.
        </p>
      )}
    </div>
  )
}
