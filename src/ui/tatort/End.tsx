// The end: who accused whom, one innocent after the other with their secret, and then
// the confession.
import { useLayoutEffect } from 'react'
import { t } from '../../lang'
import { rich } from '../../lang/rich'
import { AWAY_WITH_IT, type Laid } from '../../game/tatort/game'
import { CATS, type Row } from '../../game/tatort/logic'
import { isHost, nameOf, Scores } from '../party/kit'
import { useSettled } from '../party/settled'
import { accusation } from './Tasks'
import { Careful, catName, nameIn, spots } from './bits'
import { Face } from './faces'
import { PlaceIcon, ThingIcon } from './icons'
import { Paper } from './Paper'
import { at, excuse, fact, personOf, quarrel, quarrelOf, thing, thingOf, tidy, upper, who, withPlayer } from './say'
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
  const next = t(m.step === 0 ? 'Go on: who was it not?' : m.step < last - 1 ? 'And who else was it not?' : m.step === last - 1 ? 'So it was …' : 'Who gets the points?')
  return (
    <>
      <div className="content tt-end" key={m.step}>
        {m.step === 0 ? <Votes {...p} /> : m.end ? <Confession {...p} /> : cleared && <NotMe {...p} row={cleared} left={last - m.cleared.length} />}
        {m.step > 0 && m.step < last && (
          <ul className="tt-lineup" aria-label={t('Still under suspicion')}>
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
          <p className="waiting">{t('{name} turns the page', { name: nameOf(view, view.hostId) })}</p>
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
      <h2>{t('The envelopes are open')}</h2>
      <p className="tt-help">{t('Everybody points at somebody.')}</p>
      <ul className="tt-votes">
        {votes.map(({ s, by }, i) => (
          <li key={s} style={{ animationDelay: `${i * 250}ms` }}>
            <Face who={m.cast[s]} size={64} />
            <div>
              <b>{upper(withPlayer(m, s))}</b>
              <span>
                {t('accused by {names}', { names: by.map((x) => (x === m.seat ? t('you##accused by') : nameIn(m, x))).join(', ') })}
              </span>
            </div>
            <em>{by.length}</em>
          </li>
        ))}
        {!votes.length && <li className="none">{t('Nobody has accused anybody. The village prefers not to talk about it.')}</li>}
      </ul>
    </>
  )
}

/** One suspicion less, and the secret behind it. */
function NotMe({ m, row, left }: MatchProps & { row: Row; left: number }) {
  const seat = m.seats[row.s]
  const fooled = m.accused!.filter((a, i) => a?.[0] === row.s && i !== row.s).length
  const mine = row.s === m.seat
  return (
    <div className="tt-notme">
      <Face who={m.cast[row.s]} size={132} className="big" />
      <h2>{t('It was not {who}', { who: who(m, row.s, 'nom') })}</h2>
      <p className="tt-help">
        {mine ? t('That is you. Read it out loud, with dignity.') : seat && !seat.gone ? t('{name}, read it out loud.', { name: seat.name }) : tidy(t('{who} is not here to explain it. So here it is.', { who: who(m, row.s, 'nom') }))}
      </p>
      <blockquote>
        <p>
          {t('“At nine o\'clock I was {at}. {excuse}”', { at: at(m, row.p), excuse: excuse(m, row.s, row.p) })}
        </p>
        <p>
          {t('“And I had {thing} with me. {why}”', { thing: thing(m, row.t, 'acc'), why: t(thingOf(m, row.t).why) })}
        </p>
        <span>
          <PlaceIcon id={m.places[row.p]} size={44} />
          <ThingIcon id={m.things[row.t]} size={44} />
        </span>
      </blockquote>
      <p className="tt-help">
        {fooled > 0 && `${t(fooled === 1 ? 'One of you owes {who} a beer.' : '{n} of you owe {who} a beer.', { n: fooled, who: who(m, row.s, 'dat') })} `}
        {t(left === 1 ? 'One is left.' : '{n} are left.', { n: left })}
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
        {t('It was')}
      </div>
      <Paper
        no={m.n}
        head={t('{who} did it!', { who: t(p.full) })}
        sub={tidy(t(
          solved
            ? seat ? 'The Stammtisch solved the case. {who} was sitting among them the whole time.' : 'The Stammtisch solved the case. {who} was not even at the table.'
            : seat ? 'And the Stammtisch had no idea. {who} was sitting right among them.' : '{who} was not even at the table, and nobody thought of that.',
          { who: seat ? seat.name : who(m, row.s, 'nom') },
        ))}
        picture={
          <div className="tt-mug">
            <Face who={m.cast[row.s]} size={150} ring={false} />
            <PlaceIcon id={m.places[row.p]} size={64} />
            <ThingIcon id={m.things[row.t]} size={64} />
          </div>
        }
      >
        <p>
          {rich('<b>{at}, nine o\'clock.</b> {scene}', { at: upper(at(m, row.p)), scene: t(st.scene) })}{' '}
          {t(p.she ? 'Then {who} came in, and she had {thing} with her.' : 'Then {who} came in, and he had {thing} with him.', { who: who(m, row.s, 'nom'), thing: thing(m, row.t, 'acc') })}
        </p>
        <p>
          {t('It was about {quarrel}. “{line}”', { quarrel: quarrel(m, row.q, 'acc'), line: t(fromMe(quarrelOf(m, row.q).line)) })}
        </p>
        <p>
          {t(thingOf(m, row.t).blow)} {t(st.deed)}
        </p>
        <p>{t(st.after)}</p>
        <p className="tt-last">{t('“{text}”', { text: t(p.last) })}</p>
        <p>{t(solved ? st.got : st.away)}</p>
      </Paper>
    </>
  )
}

/** Whose mat it was, and whether the others ever got to read it. */
function had(m: MatchProps['m'], c: Laid): string {
  const shown = m.table.some((x) => x.id === c.id)
  return c.by === m.seat
    ? t(shown ? 'You had this one.' : 'You had this one, and it never got to the table.')
    : t(shown ? '{name} had this one.' : '{name} had this one, and it never got to the table.', { name: nameIn(m, c.by) })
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
          <h2>{end.solved ? t('Case closed') : culprit ? t('{name} got away with it', { name: culprit.name }) : t('The case stays open')}</h2>
          <p className="tt-help">
            {accusation(p, [end.row.s, end.row.p, end.row.t, end.row.q])} {culprit ? t('Played by {name}.', { name: culprit.name }) : t('Nobody at the table had lied.')}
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
                      {!guilty && best > 1 && end.points[i] === best && <i> {t('best detective')}</i>}
                      {guilty && <i> {t('the culprit')}</i>}
                    </b>
                    {guilty ? (
                      <span>
                        {end.solved ? t('Caught. A point for everybody who was fooled.') : t('Not caught, that is {n} points.', { n: AWAY_WITH_IT })}
                        {lied && ` ${t('Claimed to have been {at}.', { at: at(m, culprit.said!) })}`}
                      </span>
                    ) : a ? (
                      <span className="tt-hits">
                        {CATS.map((c, j) => (
                          <em key={c} className={hit![j] ? 'yes' : ''}>
                            {hit![j] ? '✓' : '✕'} {catName(c).toLowerCase()}
                          </em>
                        ))}
                      </span>
                    ) : (
                      <span>{t('Accused nobody.')}</span>
                    )}
                    {!guilty && (
                      <span>
                        {t(m.seats[i].early ? 'Came out with the secret early.' : 'Kept the secret until the end: one point.')}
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
              <h3>{t('The whole evening')}</h3>
              <Scores view={view} scores={view.scores} />
            </>
          )}
        </div>
        <div>
          {end.hidden.length > 0 && culprit && (
            <details className="tt-fold" open>
              <summary>{t('What {name} kept quiet about', { name: culprit.name })}</summary>
              <ul>
                {end.hidden.map((c) => (
                  <li key={c.id}>{fact(m, c.c)}</li>
                ))}
              </ul>
            </details>
          )}
          <details className="tt-fold" open>
            <summary>{t('How you could have known')}</summary>
            <p className="tt-help">{t('These {n} mats are enough, together with where the innocent said they were.', { n: end.core.length })}</p>
            <ul>
              {end.core.map((c) => (
                <li key={c.id}>
                  {fact(m, c.c)}
                  <small>
                    {had(m, c)}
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
              {t('Another case')}
            </button>
            <Careful label={t('Back to the lobby')} sure={t('Yes, back to the lobby')} onYes={() => send({ type: 'lobby' })} />
          </>
        ) : (
          <p className="waiting">{t('{name} decides whether there is another case', { name: nameOf(view, view.hostId) })}</p>
        )}
      </div>
    </>
  )
}
