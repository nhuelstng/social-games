// A card once it is open: who said what, who drinks, and something to talk about.
import type { ReactNode } from 'react'
import { CARDS } from '../../game/hock/cards'
import { type Answer, cardOf, LOOK_MS } from '../../game/hock/game'
import type { PlayerId } from '../../game/party/party'
import { num, t } from '../../lang'
import { rich } from '../../lang/rich'
import { nameOf, seatOf } from '../party/kit'
import { Glass } from './art'
import { Card } from './Card'
import { Dot, type RoundScreen, textOf } from './HockRoom'
import { names as people } from './words'

export function Show(s: RoundScreen) {
  const { view, m, r, now, send } = s
  const drinkers = view.players.filter((p) => r.sips[p.id]).map((p) => p.id)
  const mine = r.sips[view.me] ?? 0
  const list = (ids: readonly PlayerId[]) => people(view, ids)
  const last = m.at >= m.of
  const everybody = drinkers.length > 2 && drinkers.length >= r.ids.length
  return (
    <>
      <Card {...s}>
        <Result {...s} />
      </Card>
      {r.kind !== 'wasser' && r.kind !== 'regel' && (
        <div className={`hk-verdict ${mine ? 'mine' : ''}`} role="status">
          <b>{t(mine ? (mine === 1 ? 'One stroke for you' : 'Two strokes for you') : drinkers.length ? 'Nothing for you' : 'No strokes')}</b>
          <span>{everybody ? t('A stroke for everybody. Prost!') : mine ? (drinkers.length > 1 ? t('Together with {names}. Prost!', { names: list(drinkers.filter((id) => id !== view.me)) }) : t('All on your own. Prost!')) : drinkers.length ? t(drinkers.length > 1 ? '{names} get strokes.' : 'A stroke for {names}.', { names: list(drinkers) }) : t('Clean Fuizl all round.')}</span>
        </div>
      )}
      <button className="btn primary" disabled={now - r.since < LOOK_MS} onClick={() => send({ type: 'next', n: r.n, phase: 'show' })}>
        {t(last ? 'Last orders' : r.kind === 'wasser' ? 'All done, next card' : 'Next card')}
      </button>
    </>
  )
}

/** Something to say now that the card is open. */
const Talk = ({ children }: { children: ReactNode }) => <p className="hk-talk">{children}</p>

function Result({ view, m, r }: RoundScreen) {
  const text = textOf(view, r), [one] = r.who, answers = r.answers ?? {}
  const who = (yes: (a: Answer) => boolean, not?: PlayerId) => r.ids.filter((id) => id !== not && answers[id] !== undefined && yes(answers[id]))
  const names = (ids: readonly PlayerId[], none = t('nobody')) => (
    <span className="hk-names">
      {ids.length ? ids.map((id) => <span key={id}><Dot seat={seatOf(view, id)} />{label(id)}</span>) : <em>{none}</em>}
    </span>
  )
  const label = (id: PlayerId) => (id === view.me ? t('You') : nameOf(view, id))
  const list = (ids: readonly PlayerId[], first = false) => people(view, ids, first)
  const mine = one === view.me, about = { name: nameOf(view, one) }
  const passed = who((a) => a === null)
  const quiet = passed.length > 0 && <p className="hk-note">{t('{names} passed.', { names: list(passed) })}</p>
  switch (r.kind) {
    case 'wer': {
      const got = r.ids.map((id) => [id, who((a) => a === id)] as const).filter(([, by]) => by.length).sort((a, b) => b[1].length - a[1].length)
      return (
        <>
          <h2><small>{t('Who of us')}</small>{text}</h2>
          <ul className="hk-rows">
            {got.map(([id, by]) => (
              <li key={id} className={r.sips[id] ? 'hit' : ''}>
                <Dot seat={seatOf(view, id)} />
                <span><b>{label(id)}</b><small>{t('picked by {names}', { names: list(by) })}</small></span>
                <strong>{by.length}</strong>
              </li>
            ))}
          </ul>
          {!got.length && <p className="hk-note">{t('Nobody pointed at anybody. How polite.')}</p>}
          {got.length > 0 && <Talk>{t('Whoever pointed says why.')}</Talk>}
          {quiet}
        </>
      )
    }
    case 'nia': {
      const have = who((a) => a === true), never = who((a) => a === false)
      return (
        <>
          <h2><small>{t('I have never')}</small>{text}</h2>
          <Sides parts={[[t('I have'), names(have), have.some((id) => r.sips[id])], [t('Never'), names(never), never.some((id) => r.sips[id])]]} />
          {have.length === 1 && never.length > 0 && <Talk>{rich(have[0] === view.me ? '<b>Only you.</b> The others get a stroke, and listen to the story.' : '<b>Only {name}.</b> The others get a stroke, and listen to the story.', { name: nameOf(view, have[0]) })}</Talk>}
          {have.length > 1 && <Talk>{t('Best story first.')}</Talk>}
          {quiet}
        </>
      )
    }
    case 'oder': {
      const o = cardOf('oder', r.card)![2]!, [a, b] = [0, 1].map((i) => who((x) => x === i))
      const mixed = a.length && b.length && a.length !== b.length
      return (
        <>
          <h2>{text}</h2>
          <Sides parts={[[t(o[0]), names(a), a.some((id) => r.sips[id])], [t(o[1]), names(b), b.some((id) => r.sips[id])]]} />
          {(a.length > 0 || b.length > 0) && <Talk>{t(mixed ? 'The smaller side may defend itself.' : a.length === b.length ? 'Exactly half and half, so everybody.' : 'All of one mind. That’s a stroke for everybody.')}</Talk>}
          {quiet}
        </>
      )
    }
    case 'kennst': {
      const truth = answers[one], o = cardOf('kennst', r.card)![2]!
      return (
        <>
          <h2>{text}</h2>
          {typeof truth !== 'number' ? <Talk>{t(mine ? 'You kept it to yourself. No strokes.' : '{name} kept it to themselves. No strokes.', about)}</Talk> : (
            <ul className="hk-rows">
              {o.map((option, i) => (
                <li key={option} className={i === truth ? 'true' : ''}>
                  <span><b>{t(option)}</b>{names(who((a) => a === i, one), ' ')}</span>
                  {i === truth && <strong>✓</strong>}
                </li>
              ))}
            </ul>
          )}
          {typeof truth === 'number' && <Talk>{t(r.sips[one] ? 'Everybody knew. You can read some people like a menu.' : mine ? 'You may explain.' : '{name} may explain.', about)}</Talk>}
        </>
      )
    }
    case 'zahl': {
      const said = who((a) => a !== null).sort((a, b) => (answers[a] as number) - (answers[b] as number))
      return (
        <>
          <h2><small>{t('Honestly now')}</small>{text}</h2>
          {r.count === null ? <Talk>{t('Too few answered to keep it a secret, so nobody finds out.')}</Talk> : (
            <>
              <p className="hk-count">{rich('<b>{n}</b> of {all} said yes', { n: r.count, all: said.length })}</p>
              <ul className="hk-guesses">{said.map((id) => <li key={id} className={r.sips[id] ? 'hit' : ''}><Dot seat={seatOf(view, id)} />{label(id)}<b>{answers[id] as number}</b></li>)}</ul>
              <Talk>{t('Those were the guesses. Who said yes stays a secret, unless somebody wants to talk.')}</Talk>
            </>
          )}
        </>
      )
    }
    case 'schwindel': {
      const right = who((a) => a === !r.lie), wrong = who((a) => a === r.lie)
      return (
        <>
          <h2><small>{t(mine ? 'Your story' : '{name}’s story', about)}</small>{text}</h2>
          <p className={`hk-stamp ${r.lie ? 'lie' : ''}`}>{r.lie ? 'Gschwindelt!' : 'Wahr!'}<small>{t(r.lie ? 'all made up' : 'it really happened')}</small></p>
          <Sides parts={[[t(r.lie ? 'Saw through it' : 'Believed it'), names(right), false], [t(r.lie ? 'Believed it' : 'Didn’t believe it'), names(wrong), wrong.length > 0]]} />
          {right.length > 0 && !wrong.length && <Talk>{t(mine ? 'Nobody was fooled. That’s two for you.' : 'Nobody was fooled. That’s two for {name}.', about)}</Talk>}
          {quiet}
        </>
      )
    }
    case 'schnell': {
      const order = r.ids.map((id) => [id, answers[id]] as const).sort(([, a], [, b]) => rank(a) - rank(b))
      return (
        <ol className="hk-rows hk-times">
          {order.map(([id, a]) => (
            <li key={id} className={r.sips[id] ? 'hit' : ''}>
              <Dot seat={seatOf(view, id)} />
              <span><b>{label(id)}</b></span>
              <strong>{a === undefined ? t('asleep') : a === -1 ? t('too early') : `${num((a as number) / 1000, 2)} s`}</strong>
            </li>
          ))}
        </ol>
      )
    }
    case 'paar': {
      const found = r.who.some((id) => answers[id] === true)
      return (
        <>
          <h2><small>{list(r.who, true)}</small>{text}</h2>
          <Talk>{t(found ? 'They found something. If you didn’t hear it, ask. The others get a stroke.' : 'Nothing in common? You do now: a stroke each.')}</Talk>
        </>
      )
    }
    case 'regel':
      return <><h2><small>{t((m.rule?.by ?? one) === view.me ? 'From now on, says you' : 'From now on, says {name}', { name: nameOf(view, m.rule?.by ?? one) })}</small>{t(CARDS.regel[m.rule?.card ?? r.card][0])}</h2><Talk>{t('Whoever slips gets a stroke. If you see it, tap “Caught!” below.')}</Talk></>
    case 'wasser':
      return <div className="hk-water"><Glass kind="wasser" size={110} seat="water" /><h2>{t('Everybody, a glass of water.')}</h2><Talk>{t('Stretch your legs, open a window, swap seats if you like.')}</Talk></div>
  }
}
/** Fastest first, then the hasty, then those who slept through it. */
const rank = (a: Answer | undefined) => (a === undefined ? 1e7 : a === -1 ? 1e6 : (a as number))

const Sides = ({ parts }: { parts: [string, ReactNode, boolean][] }) => (
  <div className="hk-sides">
    {parts.map(([title, body, hit]) => <section key={title} className={hit ? 'hit' : ''}><h3>{title}</h3>{body}</section>)}
  </div>
)
