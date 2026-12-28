import { t } from '../../lang'
import type { Ending, Role } from '../../game/geheimrat/game'
import { Token } from '../art'
import { isHost, nameOf, seatOf } from '../party/kit'
import { useSettled } from '../party/settled'
import { Square } from './art'
import type { RoundProps } from './bits'
import { Portrait } from './heads'
import { Minutes } from './Minutes'
import { nameIn, ROLE } from './words'

const RANK: Record<Role, number> = { geheimrat: 0, preiss: 1, local: 2 }

export function End({ view, r, send }: RoundProps) {
  const settled = useSettled()
  const local = r.winner === 'local'
  const boss = r.ids.find((id) => r.known[id] === 'geheimrat')
  const won = r.role && (r.role === 'local') === local
  const who = nameIn(view, boss)
  const text: Record<Ending, string> = {
    decrees: t(local ? 'Five white-blue decrees hang on the maypole. The Geheimrat may stay, as a tourist.' : 'Six Prussian decrees hang. From tomorrow the pretzels are straight.'),
    train: t('{who} was the Geheimrat, and sits on the train to Berlin.', { who }),
    elected: t('{who} was elected clerk, and is the Geheimrat. Grüß Gott now requires a permit.', { who }),
    left: t(local ? '{who} was the Geheimrat, and has left the room.' : 'Too many have left the council. Prussia takes over the rest.', { who }),
  }
  const cast = [...r.ids].sort((a, b) => RANK[r.known[a]] - RANK[r.known[b]])
  return (
    <>
      <Square local={r.local.length} prussian={r.prussian.length} powers={r.powers} />
      <div className="content gh-main">
        <h2 aria-live="polite">{t(local ? 'The village stays Bavarian' : 'The village is Prussian now')}</h2>
        <p className="gh-sub">
          {text[r.ending!]} {r.role && <b>{t(won ? 'You win.' : 'You lose.')}</b>}
        </p>
        <ul className="gh-cast">
          {cast.map((id) => {
            const role = r.known[id]
            return (
              <li key={id} className={role}>
                <Portrait role={role} />
                <span className="gh-name">
                  <Token index={seatOf(view, id)} /> {nameIn(view, id)}
                  {id === view.me && <i> ({t('you')})</i>}
                </span>
                <span className="gh-note">
                  {t(ROLE[role].name)}
                  {r.out.includes(id) && r.ending !== 'left' && `, ${t('in Berlin')}`}
                </span>
                {!!view.wins[id] && <span className="gh-wins">{t(view.wins[id] === 1 ? '{n} win so far' : '{n} wins so far', { n: view.wins[id] })}</span>}
              </li>
            )
          })}
        </ul>
        <div className="gh-tools">
          <Minutes view={view} r={r} />
        </div>
      </div>
      <div className="actions">
        {isHost(view) ? (
          <>
            <button className="btn primary" disabled={!settled} onClick={() => send({ type: 'again' })}>
              {t('Another game')}
            </button>
            <button className="btn ghost small" disabled={!settled} onClick={() => send({ type: 'lobby' })}>
              {t('Back to the lobby')}
            </button>
          </>
        ) : (
          <p className="waiting">{t('{name} can start another game.', { name: nameOf(view, view.hostId) })}</p>
        )}
      </div>
    </>
  )
}
