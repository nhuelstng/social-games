// Side panels: the chalk slate with the score, the paper note with the
// current game, and the rules sheet.
import type { HandView, SkIntent, SkView } from '../../game/schafkopf/types'
import { SUIT_NAME } from '../../game/schafkopf/cards'
import { t } from '../../lang'
import { CardFace, Suit } from './art'
import { contractShort, signed } from './words'

export const nameOf = (view: SkView, id: string | null | undefined) =>
  id === view.me ? t('You') : (view.players.find((p) => p.id === id)?.name ?? t('Someone'))

/** Players in seat order: the hand's seats while playing, else the room order. */
const order = (view: SkView) => view.hand?.seats ?? view.players.map((p) => p.id)

/** Desktop: the full slate with every game. */
export function Slate({ view }: { view: SkView }) {
  const ids = order(view)
  const rows = view.history.slice(-8)
  const dealer = view.hand?.seats[view.hand.dealer]
  return (
    <aside className="sk-side sk-slate" aria-label={t('Scores')}>
      <h3>{t('Tafel')}</h3>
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
                {t('No games yet')}
              </td>
            </tr>
          )}
          {rows.map((r) => (
            <tr key={r.n}>
              <td>{r.contract ? contractShort(r.contract) : t('Thrown in')}</td>
              {ids.map((id) => (
                <td key={id}>{r.deltas[id] !== undefined ? signed(r.deltas[id]) : ''}</td>
              ))}
            </tr>
          ))}
          <tr className="sum">
            <td>{t('Total')}</td>
            {ids.map((id) => (
              <td key={id}>{signed(view.scores[id] ?? 0)}</td>
            ))}
          </tr>
        </tbody>
      </table>
      {dealer && <p className="sk-chalk">{dealer === view.me ? t('You dealt') : t('{name} dealt', { name: nameOf(view, dealer) })}</p>}
    </aside>
  )
}

/** Phones: totals only, hung on the wall. */
export function MiniSlate({ view }: { view: SkView }) {
  return (
    <div className="sk-w sk-mini-slate" aria-label={t('Scores')}>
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
    <aside className="sk-side sk-note" aria-label={t('This game')}>
      {c ? (
        <>
          <h3>{contractShort(c)}</h3>
          <p className="sk-called">
            {c.kind === 'sauspiel' && (
              <>
                <Suit s={c.suit!} size={18} /> {hand.declarer === view.me ? t('You called the {suit}-Sau.', { suit: t(SUIT_NAME[c.suit!]) }) : t('{name} called the {suit}-Sau.', { name: nameOf(view, hand.declarer), suit: t(SUIT_NAME[c.suit!]) })}
                <br />
                <span>
                  {hand.partner
                    ? hand.partner === view.me ? t('You are the partner.') : t('{name} is the partner.', { name: nameOf(view, hand.partner) })
                    : t('The partner is still secret.')}
                </span>
              </>
            )}
            {c.kind === 'ramsch' && <span>{t('Everyone for themselves. Most points loses.')}</span>}
            {c.kind !== 'sauspiel' && c.kind !== 'ramsch' && <span>{hand.declarer === view.me ? t('You against the other three.') : t('{name} against the other three.', { name: nameOf(view, hand.declarer) })}</span>}
          </p>
        </>
      ) : (
        <>
          <h3>{t(hand.phase === 'knock' ? 'Knocking' : 'Bidding')}</h3>
          <p className="sk-called">
            <span>{first === view.me ? t('You speak first.') : t('{name} speaks first.', { name: nameOf(view, first) })}</span>
          </p>
        </>
      )}
      <dl>
        {hand.phase === 'play' && (
          <>
            <dt>{t('Trick')}</dt>
            <dd>{t('{n} of {all}', { n: Math.min(8, Object.values(hand.trickCounts).reduce((a, b) => a + b, 0) + 1), all: 8 })}</dd>
          </>
        )}
        {hand.knocks.length > 0 && (
          <>
            <dt>{t('Knocked')}</dt>
            <dd>{hand.knocks.map((id) => nameOf(view, id)).join(', ')}</dd>
          </>
        )}
        {hand.kontra && (
          <>
            <dt>{t('Kontra')}</dt>
            <dd>{nameOf(view, hand.kontra)}</dd>
          </>
        )}
        {hand.re && (
          <>
            <dt>{t('Re')}</dt>
            <dd>{nameOf(view, hand.re)}</dd>
          </>
        )}
        <dt>{t('Tariff')}</dt>
        <dd>
          {view.settings.tariff.base} / {view.settings.tariff.solo}
        </dd>
      </dl>
      {hand.lastTrick && (
        <>
          <h4>{hand.lastTrick.winner === view.me ? t('Last trick, won by You') : t('Last trick, won by {name}', { name: nameOf(view, hand.lastTrick.winner) })}</h4>
          <div className="sk-last">
            {hand.lastTrick.cards.map((p) => (
              <CardFace key={p.card} card={p.card} />
            ))}
          </div>
        </>
      )}
      {isHost && hand.phase !== 'result' && (
        <div className="sk-note-actions">
          <button onClick={() => send({ type: 'lobby' })}>{t('End game, back to lobby')}</button>
        </div>
      )}
    </aside>
  )
}
