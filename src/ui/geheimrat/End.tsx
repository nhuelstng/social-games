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
  const text: Record<Ending, string> = {
    decrees: local ? 'Five white-blue decrees hang on the maypole. The Geheimrat may stay, as a tourist.' : 'Six Prussian decrees hang. From tomorrow the pretzels are straight.',
    train: `${nameIn(view, boss)} was the Geheimrat, and sits on the train to Berlin.`,
    elected: `${nameIn(view, boss)} was elected clerk, and is the Geheimrat. Grüß Gott now requires a permit.`,
    left: local ? `${nameIn(view, boss)} was the Geheimrat, and has left the room.` : 'Too many have left the council. Prussia takes over the rest.',
  }
  const cast = [...r.ids].sort((a, b) => RANK[r.known[a]] - RANK[r.known[b]])
  return (
    <>
      <Square local={r.local.length} prussian={r.prussian.length} powers={r.powers} />
      <div className="content gh-main">
        <h2 aria-live="polite">{local ? 'The village stays Bavarian' : 'The village is Prussian now'}</h2>
        <p className="gh-sub">
          {text[r.ending!]} {r.role && <b>{won ? 'You win.' : 'You lose.'}</b>}
        </p>
        <ul className="gh-cast">
          {cast.map((id) => {
            const role = r.known[id]
            return (
              <li key={id} className={role}>
                <Portrait role={role} />
                <span className="gh-name">
                  <Token index={seatOf(view, id)} /> {nameIn(view, id)}
                  {id === view.me && <i> (you)</i>}
                </span>
                <span className="gh-note">
                  {ROLE[role].name}
                  {r.out.includes(id) && r.ending !== 'left' && ', in Berlin'}
                </span>
                {!!view.wins[id] && <span className="gh-wins">{view.wins[id]} {view.wins[id] === 1 ? 'win' : 'wins'} so far</span>}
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
              Another game
            </button>
            <button className="btn ghost small" disabled={!settled} onClick={() => send({ type: 'lobby' })}>
              Back to the lobby
            </button>
          </>
        ) : (
          <p className="waiting">{nameOf(view, view.hostId)} can start another game.</p>
        )}
      </div>
    </>
  )
}
