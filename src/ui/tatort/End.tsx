// The end: who accused whom, one innocent after the other with their secret, and then
// the confession.
import { useLayoutEffect } from 'react'
import { AWAY_WITH_IT } from '../../game/tatort/game'
import type { Row } from '../../game/tatort/logic'
import { isHost, nameOf, Scores } from '../party/kit'
import { useSettled } from '../party/settled'
import { accusation } from './Tasks'
import { Careful, nameIn, spots } from './bits'
import { Face } from './faces'
import { PlaceIcon, ThingIcon } from './icons'
import { Paper } from './Paper'
import { excuse, fact, personOf, placeOf, quarrelOf, thingOf, upper, withPlayer } from './say'
import { fromMe, STORY } from './stories'
import type { MatchProps } from './TatortRoom'

export function Reveal(p: MatchProps) {
  const { m, view, send } = p
  const host = isHost(view)
  const last = m.cast.length
  useLayoutEffect(() => {
    window.scrollTo(0, 0)
  }, [m.step])
  const cleared = m.cleared[m.cleared.length - 1]
  const next = m.step === 0 ? 'Go on: who was it not?' : m.step < last - 1 ? 'And who else was it not?' : m.step === last - 1 ? 'So it was …' : 'Who gets the points?'
  return (
    <>
      <div className="content tt-end" key={m.step}>
        {m.step === 0 ? <Votes {...p} /> : m.end ? <Confession {...p} /> : cleared && <NotMe {...p} row={cleared} left={last - m.cleared.length} />}
        {m.step > 0 && m.step < last && (
          <ul className="tt-lineup" aria-label="Still under suspicion">
            {spots(m).map((s) => (
              <li key={s} className={m.cleared.some((r) => r.s === s) ? 'free' : ''}>
                <Face who={m.cast[s]} size={52} />
                <span>{personOf(m, s).name}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="actions">
        {host ? (
          <button className="btn primary" onClick={() => send({ type: 'skip', phase: 'reveal', act: m.act, step: m.step })}>
            {next}
          </button>
        ) : (
          <p className="waiting">{nameOf(view, view.hostId)} turns the page</p>
        )}
      </div>
    </>
  )
}

function Votes({ m }: MatchProps) {
  const votes = spots(m)
    .map((s) => ({ s, by: m.accused!.flatMap((a, seat) => (a?.[0] === s ? [seat] : [])) }))
    .filter((x) => x.by.length)
    .sort((a, b) => b.by.length - a.by.length)
  return (
    <>
      <h2>The envelopes are open</h2>
      <p className="tt-help">Everybody points at somebody.</p>
      <ul className="tt-votes">
        {votes.map(({ s, by }, i) => (
          <li key={s} style={{ animationDelay: `${i * 250}ms` }}>
            <Face who={m.cast[s]} size={64} />
            <div>
              <b>{withPlayer(m, s)}</b>
              <span>
                accused by {by.map((x) => (x === m.seat ? 'you' : nameIn(m, x))).join(', ')}
              </span>
            </div>
            <em>{by.length}</em>
          </li>
        ))}
        {!votes.length && <li className="none">Nobody has accused anybody. The village prefers not to talk about it.</li>}
      </ul>
    </>
  )
}

/** One suspicion less, and the secret behind it. */
function NotMe({ m, row, left }: MatchProps & { row: Row; left: number }) {
  const p = personOf(m, row.s)
  const seat = m.seats[row.s]
  const fooled = m.accused!.filter((a, i) => a?.[0] === row.s && i !== row.s).length
  const mine = row.s === m.seat
  return (
    <div className="tt-notme">
      <Face who={m.cast[row.s]} size={132} className="big" />
      <h2>It was not {p.name}</h2>
      <p className="tt-help">
        {mine ? 'That is you. Read it out loud, with dignity.' : seat && !seat.gone ? `${seat.name}, read it out loud.` : `${p.name} is not here to explain it. So here it is.`}
      </p>
      <blockquote>
        <p>
          “At nine o'clock I was {placeOf(m, row.p).at}. {excuse(m, row.s, row.p)}”
        </p>
        <p>
          “And I had {thingOf(m, row.t).the} with me. {thingOf(m, row.t).why}”
        </p>
        <span>
          <PlaceIcon id={m.places[row.p]} size={44} />
          <ThingIcon id={m.things[row.t]} size={44} />
        </span>
      </blockquote>
      <p className="tt-help">
        {fooled > 0 ? `${fooled === 1 ? 'One of you owes' : `${fooled} of you owe`} ${p.name} a beer. ` : ''}
        {left === 1 ? 'One is left.' : `${left} are left.`}
      </p>
    </div>
  )
}

function Confession({ m }: MatchProps) {
  const { row, solved } = m.end!
  const st = STORY[m.story]
  const p = personOf(m, row.s)
  const seat = m.seats[row.s]
  return (
    <>
      <div className="tt-stamp" aria-hidden>
        It was
      </div>
      <Paper
        no={m.n}
        head={`${p.full} did it!`}
        sub={solved ? `The Stammtisch solved the case. ${seat ? `${seat.name} was sitting among them the whole time.` : `${p.name} was not even at the table.`}` : seat ? `And the Stammtisch had no idea. ${seat.name} was sitting right among them.` : `${p.name} was not even at the table, and nobody thought of that.`}
        picture={
          <div className="tt-mug">
            <Face who={m.cast[row.s]} size={150} ring={false} />
            <PlaceIcon id={m.places[row.p]} size={64} />
            <ThingIcon id={m.things[row.t]} size={64} />
          </div>
        }
      >
        <p>
          <b>{upper(placeOf(m, row.p).at)}, nine o'clock.</b> {st.scene} Then {p.name} came in, and {p.she ? 'she' : 'he'} had {thingOf(m, row.t).the} with {p.she ? 'her' : 'him'}.
        </p>
        <p>
          It was about {quarrelOf(m, row.q).about}. “{fromMe(quarrelOf(m, row.q).line)}”
        </p>
        <p>
          {thingOf(m, row.t).blow} {st.deed}
        </p>
        <p>{st.after}</p>
        <p className="tt-last">“{p.last}”</p>
        <p>{solved ? st.got : st.away}</p>
      </Paper>
    </>
  )
}

export function Over(p: MatchProps) {
  const { m, view, send } = p
  const settled = useSettled()
  const host = isHost(view)
  const end = m.end!
  const culprit = m.seats[end.row.s]
  const best = Math.max(...m.seats.map((_, i) => (i === end.row.s ? -1 : end.points[i])))
  const lied = culprit && culprit.said !== null && culprit.said !== end.row.p
  const ranked = m.seats.map((_, i) => i).sort((a, b) => end.points[b] - end.points[a])
  return (
    <>
      <div className="content tt-end tt-over">
        <div>
          <h2>{end.solved ? 'Case closed' : culprit ? `${culprit.name} got away with it` : 'The case stays open'}</h2>
          <p className="tt-help">
            {accusation(p, [end.row.s, end.row.p, end.row.t, end.row.q])} {culprit ? `Played by ${culprit.name}.` : 'Nobody at the table had lied.'}
          </p>
          <ul className="tt-result">
            {ranked.map((i) => {
              const a = m.accused![i]
              const guilty = i === end.row.s
              const hit = a && [a[0] === end.row.s, a[1] === end.row.p, a[2] === end.row.t, a[3] === end.row.q]
              return (
                <li key={i}>
                  <Face who={m.cast[i]} size={52} />
                  <div>
                    <b>
                      {nameIn(m, i)}
                      {!guilty && best > 1 && end.points[i] === best && <i> best detective</i>}
                      {guilty && <i> the culprit</i>}
                    </b>
                    {guilty ? (
                      <span>
                        {end.solved ? 'Caught. A point for everybody who was fooled.' : `Not caught, that is ${AWAY_WITH_IT} points.`}
                        {lied && ` Claimed to have been ${placeOf(m, culprit.said!).at}.`}
                      </span>
                    ) : a ? (
                      <span className="tt-hits">
                        {(['who', 'where', 'with what', 'why'] as const).map((w, j) => (
                          <em key={w} className={hit![j] ? 'yes' : ''}>
                            {hit![j] ? '✓' : '✕'} {w}
                          </em>
                        ))}
                      </span>
                    ) : (
                      <span>Accused nobody.</span>
                    )}
                    {!guilty && (
                      <span>
                        {m.seats[i].early ? 'Came out with the secret early.' : 'Kept the secret until the end: one point.'}
                      </span>
                    )}
                  </div>
                  <strong>+{end.points[i]}</strong>
                </li>
              )
            })}
          </ul>
          {view.match!.n > 1 && (
            <>
              <h3>The whole evening</h3>
              <Scores view={view} scores={view.scores} />
            </>
          )}
        </div>
        <div>
          {end.hidden.length > 0 && culprit && (
            <details className="tt-fold" open>
              <summary>What {culprit.name} kept quiet about</summary>
              <ul>
                {end.hidden.map((c) => (
                  <li key={c.id}>{fact(m, c.c)}</li>
                ))}
              </ul>
            </details>
          )}
          <details className="tt-fold" open>
            <summary>How you could have known</summary>
            <p className="tt-help">These {end.core.length} mats are enough, together with where the innocent said they were.</p>
            <ul>
              {end.core.map((c) => (
                <li key={c.id}>
                  {fact(m, c.c)}
                  <small>
                    {c.by === m.seat ? 'You' : nameIn(m, c.by)} had this one{m.table.some((x) => x.id === c.id) ? '' : ', and it never got to the table'}.
                  </small>
                </li>
              ))}
            </ul>
          </details>
        </div>
      </div>
      <div className="actions">
        {host ? (
          <>
            <button className="btn primary" disabled={!settled} onClick={() => settled && p.again()}>
              Another case
            </button>
            <Careful label="Back to the lobby" sure="Yes, back to the lobby" onYes={() => send({ type: 'lobby' })} />
          </>
        ) : (
          <p className="waiting">{nameOf(view, view.hostId)} decides whether there is another case</p>
        )}
      </div>
    </>
  )
}
