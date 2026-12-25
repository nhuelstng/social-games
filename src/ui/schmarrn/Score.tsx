// What it was, why, who gets the plums; and at the end the bill.
import type { Award, MatchView } from '../../game/schmarrn/game'
import { Token } from '../art'
import { isHost, nameOf, seatOf } from '../party/kit'
import { useSettled } from '../party/settled'
import { Plum, Zenzi } from './art'
import { Careful, listed, Plums, Question } from './bits'
import { seen } from './memory'
import { Sugar } from './Reveal'
import type { Screen } from './SchmarrnRoom'

type Props = Screen & { m: MatchView }

export function Score({ view, m, send }: Props) {
  const a = m.answer!
  const lies = a.options.filter((o) => o.kind !== 'truth').sort((x, y) => y.taken.length - x.taken.length)
  const ranking = [...m.ids].sort((x, y) => (m.scores[y] ?? 0) - (m.scores[x] ?? 0))
  const last = m.n === m.of
  return (
    <>
      <div className="content sm-two">
        <div className="sm-side">
          <Question m={m} fill={a.a} />
          <div className="sm-help">
            <Zenzi size={84} mood="wink" />
            <p className="sm-says">{a.why}</p>
          </div>
          <h3 className="sm-h sm-late">What else was in the pan</h3>
          <ul className="sm-menu sm-late">
            {lies.map((o) => (
              <li key={o.index}>
                <b>{m.options[o.index]}</b>
                <span>
                  {o.kind === 'house' ? 'by Zenzi' : `by ${listed(view, o.by)}`}
                  {o.taken.length > 0 && `, swallowed by ${listed(view, o.taken)}`}
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className="sm-side">
          <h3 className="sm-h">Plums{m.double && ', counted double'}</h3>
          <ol className="sm-scores">
            {ranking.map((id) => (
              <li key={id} className={id === view.me ? 'me' : ''}>
                <Token index={seatOf(view, id)} />
                <span className="name">{id === view.me ? `${nameOf(view, id)} (you)` : nameOf(view, id)}</span>
                <Gain n={a.gains[id] ?? 0} />
                <b className="pts">{m.scores[id] ?? 0}</b>
              </li>
            ))}
          </ol>
        </div>
      </div>
      <div className="actions">
        {isHost(view) ? (
          <>
            <button className="btn primary" onClick={() => send({ type: 'next' })}>
              {last ? 'The bill, please' : m.n + 1 === m.of ? 'Last question, counts double' : 'Next question'}
            </button>
            {!last && <Careful label="End the game" sure="Yes, back to the lobby" onYes={() => send({ type: 'lobby' })} />}
          </>
        ) : (
          <p className="waiting">{last ? `${nameOf(view, view.hostId)} asks for the bill…` : `${nameOf(view, view.hostId)} brings the next question…`}</p>
        )}
      </div>
    </>
  )
}

const Gain = ({ n }: { n: number }) => (n ? <Plums n={n} /> : <span className="sm-zero">nothing</span>)

const HEART: Record<Award['id'], { title: string; why: (n: number) => string }> = {
  liar: { title: 'Best liar', why: (n) => `fooled ${n}` },
  nose: { title: 'Fine nose', why: (n) => `${n}× the truth` },
  gullible: { title: 'Good eater', why: (n) => `swallowed ${n} ${n === 1 ? 'lie' : 'lies'}` },
  zenzi: { title: "Zenzi's pet", why: (n) => `fell for her ${n}×` },
  honest: { title: 'Too honest', why: (n) => `wrote the truth ${n}×` },
}

export function Podium({ view, m, send }: Props) {
  const settled = useSettled()
  const { awards, best } = m.podium!
  const ranking = [...m.ids].sort((x, y) => (m.scores[y] ?? 0) - (m.scores[x] ?? 0))
  const place = (id: string) => 1 + ranking.filter((x) => (m.scores[x] ?? 0) > (m.scores[id] ?? 0)).length
  const winners = ranking.filter((id) => place(id) === 1)
  const top = ranking.slice(0, 3)
  return (
    <>
      <div className="content sm-two sm-bill">
        <Sugar n={60} />
        <div className="sm-side">
          <p className="label center">Tonight's top {winners.length > 1 ? 'liars' : 'liar'}</p>
          <h2 className="sm-winner">{winners.map((id) => nameOf(view, id)).join(' & ')}</h2>
          <ol className="sm-podium">
            {[1, 0, 2].map((i) =>
              top[i] ? (
                <li key={top[i]} className={`p${place(top[i])}`} style={{ animationDelay: `${[1.1, 0.6, 0][i]}s` }}>
                  <span className="who">
                    {place(top[i]) === 1 && <Zenzi size={58} mood="laugh" />}
                    <b>{nameOf(view, top[i])}</b>
                  </span>
                  <span className="pile">
                    <b>{m.scores[top[i]] ?? 0}</b>
                    <Plum size={22} />
                  </span>
                </li>
              ) : null,
            )}
          </ol>
          {ranking.length > 3 && (
            <ol className="sm-scores rest">
              {ranking.slice(3).map((id) => (
                <li key={id} className={id === view.me ? 'me' : ''}>
                  <span className="place">{place(id)}.</span>
                  <Token index={seatOf(view, id)} />
                  <span className="name">{id === view.me ? `${nameOf(view, id)} (you)` : nameOf(view, id)}</span>
                  <b className="pts">{m.scores[id] ?? 0}</b>
                </li>
              ))}
            </ol>
          )}
        </div>
        <div className="sm-side">
          {best && (
            <div className="sm-best">
              <p className="label">Lie of the evening</p>
              <p className="sm-piece s2 still">
                <span>{best.text}</span>
              </p>
              <p>
                {`by ${listed(view, best.by)}, swallowed by ${best.fooled} ${best.fooled === 1 ? 'person' : 'people'}, for “${best.q.replace(/___\.?/, '…')}”`}
              </p>
            </div>
          )}
          {awards.length > 0 && (
            <ul className="sm-hearts" aria-label="Awards">
              {awards.map((x, i) => (
                <li key={x.id} style={{ animationDelay: `${1.4 + i * 0.25}s` }}>
                  <div className="heart">
                    <Heart />
                    <span className="t">{HEART[x.id].title}</span>
                  </div>
                  <b>{x.ids.map((id) => nameOf(view, id)).join(' & ')}</b>
                  <span>{HEART[x.id].why(x.n)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      <div className="actions">
        {isHost(view) ? (
          <>
            <button className="btn primary" disabled={!settled} onClick={() => send({ type: 'start', seen: seen() })}>
              Another pan
            </button>
            <button className="btn ghost small" disabled={!settled} onClick={() => send({ type: 'lobby' })}>
              Back to the lobby
            </button>
          </>
        ) : (
          <p className="waiting">{nameOf(view, view.hostId)} decides whether there are seconds…</p>
        )}
      </div>
    </>
  )
}

/** Gingerbread heart with icing, as sold at every fair. */
const Heart = () => (
  <svg viewBox="0 0 160 146" aria-hidden>
    <path d="M80 142C28 104 4 76 4 42 4 18 22 4 42 4c18 0 31 10 38 24C87 14 100 4 118 4c20 0 38 14 38 38 0 34-24 62-76 100z" fill="#7a4420" />
    <path
      d="M80 129C34 95 14 71 14 43c0-18 13-29 29-29 16 0 27 8 37 22 10-14 21-22 37-22 16 0 29 11 29 29 0 28-20 52-66 86z"
      fill="none"
      stroke="#fffaf0"
      strokeWidth="4"
      strokeDasharray="1 8"
      strokeLinecap="round"
    />
  </svg>
)
