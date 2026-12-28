import { awards, type MatchView } from '../../game/hock/game'
import { t } from '../../lang'
import { isHost, nameOf, seatOf } from '../party/kit'
import { useSettled } from '../party/settled'
import { Glass, Mat } from './art'
import type { Screen } from './HockRoom'
import { seen } from './memory'
import { AWARD, names } from './words'

/** Your Fuizl, and what the evening has shown about people. */
export function End({ view, m, send }: Screen & { m: MatchView }) {
  const settled = useSettled()
  const mine = m.stats.sips[view.me] ?? 0
  return (
    <>
      <div className="content hk-end">
        <div className="hk-mine">
          <Mat seat={seatOf(view, view.me)} strokes={mine} fresh={Math.min(3, mine)}><Glass kind={view.glasses[view.me] ?? 'helles'} level={0.12} size={96} seat="mine" /></Mat>
          <h1>{'Schee war’s!'}</h1>
          <p>{t(!mine ? 'A clean Fuizl. Take it home and frame it.' : mine === 1 ? '{n} stroke on your Fuizl. Take it home.' : '{n} strokes on your Fuizl. Take it home.', { n: mine })}</p>
        </div>
        <ul className="hk-awards">
          {awards(m.stats, view.players.map((p) => p.id)).map((a) => (
            <li key={a.id}>
              <span className="hk-award-mats" aria-hidden>{a.who.map((id) => <Mat key={id} seat={seatOf(view, id)} strokes={0}><Glass kind={view.glasses[id] ?? 'helles'} size={26} seat={`${a.id}${seatOf(view, id)}`} /></Mat>)}</span>
              <span><small>{t(AWARD[a.id].title)}</small><b>{names(view, [...a.who].sort((x, y) => Number(y === view.me) - Number(x === view.me)), true)}</b>{AWARD[a.id].why(a.n)}</span>
            </li>
          ))}
        </ul>
        <p className="hk-small">{t('One more glass of water, and leave the car where it is.')}</p>
      </div>
      <div className="actions">
        {isHost(view) ? (
          <>
            <button className="btn primary" disabled={!settled} onClick={() => send({ type: 'start', seen: seen() })}>{t('Another round')}</button>
            <button className="btn ghost" disabled={!settled} onClick={() => send({ type: 'lobby' })}>{t('Back to the table')}</button>
          </>
        ) : (
          <p className="waiting">{t('{name} decides whether there’s another round.', { name: nameOf(view, view.hostId) })}</p>
        )}
      </div>
    </>
  )
}
