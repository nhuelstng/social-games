// What only I may see: who I am, what I would rather not say, and my mats.
import { memo, useState } from 'react'
import { type Lang, t } from '../../lang'
import { rich } from '../../lang/rich'
import { KEPT, MATS } from '../../game/tatort/game'
import type { MatchProps } from './TatortRoom'
import { Careful, Mat, nameIn, spots } from './bits'
import { Face } from './faces'
import { PlaceIcon, ThingIcon } from './icons'
import type { Book } from './notes'
import { at, excuse, personOf, place as placeIn, placeOf, quarrelOf, thing, thingOf, topics, traitsOf, upper, who } from './say'
import { toYou } from './stories'

/** The mat that says who I am. The back looks the same for everybody, guilty or not. */
export function Role({ m, open, onTurn }: Pick<MatchProps, 'm'> & { open: boolean; onTurn: () => void }) {
  const me = m.mine
  if (!me) return null
  const p = personOf(m, me.s)
  if (!open)
    return (
      <button className="tt-role shut" onClick={onTurn}>
        <Face who={m.cast[me.s]} size={92} />
        <span>
          <b>{t('You are {who}', { who: who(m, me.s, 'nom') })}</b>
          <em>{t('Tap to turn it over. For your eyes only.')}</em>
        </span>
      </button>
    )
  return (
    <div className="tt-role">
      <header>
        <Face who={m.cast[me.s]} size={76} />
        <div>
          <h3>{t(p.full)}</h3>
          <p>
            {t(p.job)}, {traitsOf(m, me.s).join(', ')}
          </p>
        </div>
      </header>
      <p className="tt-about">{t(p.about)}</p>
      {m.guilty ? (
        <p className="tt-it">{t('It was you. Nobody else at the table knows.')}</p>
      ) : (
        <p className="tt-it">{t('It was not you. But it does look bad.')}</p>
      )}
      <dl>
        <dt>{t('Your quarrel')}</dt>
        <dd>{t(toYou(quarrelOf(m, me.q).line))}</dd>
        <dt>{t(m.guilty ? 'Where you did it' : 'Where you were at nine')}</dt>
        <dd className="with">
          <PlaceIcon id={m.places[me.p]} size={34} />
          <span>
            {upper(at(m, me.p))}. {!m.guilty && t('You would have to admit: “{excuse}”', { excuse: excuse(m, me.s, me.p) })}
          </span>
        </dd>
        <dt>{t(m.guilty ? 'What you did it with' : 'What you had in your hand')}</dt>
        <dd className="with">
          <ThingIcon id={m.things[me.t]} size={34} />
          <span>
            {upper(thing(m, me.t, 'nom'))}. {!m.guilty && t('“{text}”', { text: t(thingOf(m, me.t).why) })}
          </span>
        </dd>
      </dl>
      <p className="tt-may">
        {t(m.guilty
          ? 'You are the only one who may lie. Small lies work best: ask as many questions as the others, and say you were somewhere nobody talks about. Mats on the table are always true, so think about which one you put down.'
          : 'You may not lie. But you may say "I would rather not say where I was", until everybody has to.')}
      </p>
      <button className="btn ghost small" onClick={onTurn}>
        {t('Turn it face down')}
      </button>
    </div>
  )
}

export const Mine = memo(MyMats, (a, b) => a.m === b.m && a.book === b.book && a.lang === b.lang)

function MyMats({ m, send, book }: MatchProps & { book: Book; lang: Lang }) {
  const [open, setOpen] = useState(false)
  if (m.seat < 0) return <p className="tt-help">{t('You came in the middle of a case. You get mats of your own in the next one.')}</p>
  const early = m.seats[m.seat].early
  const ask = m.hand[0] && topics(m, m.hand[0].c)
  return (
    <section className="tt-mine" aria-label={t('Your mats')}>
      <Role m={m} open={open} onTurn={() => setOpen(!open)} />
      <h2>{t('Your mats')}</h2>
      {m.phase === 'talk' && (
        <p className="tt-help">
          {m.hand.length === 0
            ? t('You have nothing left to hide. In your hand, at least.')
            : m.may > 0
              ? t(m.may === 1 ? 'Tell the others about them. You may put one on the table in this round.' : 'Tell the others about them. You may put two on the table in this round.')
              : t(MATS[m.act] === 1 ? 'You have put down your mat for this round. The rest you have to tell the others.' : 'You have put down your mats for this round. The rest you have to tell the others.')}
        </p>
      )}
      {ask && m.phase === 'talk' && (
        <p className="tt-ask">
          {ask.length > 1 ? rich('<b>Try asking:</b> “Who knows anything about {one}, or about {two}?”', { one: ask[0], two: ask[1] }) : rich('<b>Try asking:</b> “Who knows anything about {a}?”', { a: ask[0] })}
        </p>
      )}
      <ul className="tt-mats">
        {m.hand.map((c) => (
          <Mat key={c.id} m={m} card={c} book={book} from={c.at !== undefined ? t('You found this {at}. Only you know.', { at: at(m, c.at) }) : undefined}>
            {m.may > 0 && (
              <button className="tt-small strong" onClick={() => send({ type: 'lay', id: c.id })}>
                {t('Put on the table')}
              </button>
            )}
          </Mat>
        ))}
      </ul>
      {m.phase === 'talk' && m.act < 3 && !early && <Early m={m} send={send} />}
    </section>
  )
}

/** Coming out with it before one has to. Looks the same for guilty and innocent until it is open. */
function Early({ m, send }: Pick<MatchProps, 'm' | 'send'>) {
  const [open, setOpen] = useState(false)
  const [place, setPlace] = useState<number | null>(m.guilty ? null : m.mine!.p)
  if (!open)
    return (
      <button className="btn ghost small" onClick={() => setOpen(true)}>
        {t('Under pressure? Say now where you were')}
      </button>
    )
  return (
    <div className="tt-early">
      <p>{t('Everybody will see it on the table, and you can\'t take it back. Whoever is innocent and keeps quiet until they are asked gets {n} point for it.', { n: KEPT })}</p>
      <PlacePick m={m} value={place} onPick={setPlace} />
      {place !== null && <Preview m={m} place={place} />}
      <Careful label={t('Out with it')} sure={t('Yes, tell everybody')} className="btn primary small" onYes={() => place !== null && send({ type: 'confess', place })} />
      <button className="btn ghost small" onClick={() => setOpen(false)}>
        {t('Better not')}
      </button>
    </div>
  )
}

/** The list of places. The innocent can only pick the true one, but from across the table it looks the same. */
export function PlacePick({ m, value, onPick }: Pick<MatchProps, 'm'> & { value: number | null; onPick: (p: number) => void }) {
  return (
    <div className="tt-spots" role="radiogroup" aria-label={t('Where were you?')}>
      {spots(m).map((p) => (
        <button key={p} role="radio" aria-checked={value === p} className={value === p ? 'on' : ''} disabled={!m.guilty && p !== m.mine!.p} onClick={() => onPick(p)}>
          <PlaceIcon id={m.places[p]} size={32} />
          {upper(t(placeOf(m, p).name))}
        </button>
      ))}
    </div>
  )
}

export const Preview = ({ m, place }: Pick<MatchProps, 'm'> & { place: number }) => (
  <p className="tt-speech big">
    {t('“I was {at}. {excuse}”', { at: at(m, place), excuse: excuse(m, m.seat, place) })}
  </p>
)

/** Everything about one suspect. */
export function Dossier({ m, s, onClose }: Pick<MatchProps, 'm'> & { s: number; onClose: () => void }) {
  const p = personOf(m, s)
  const seat = m.seats[s]
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet tt-dossier" role="dialog" aria-modal="true" aria-label={t(p.full)} onClick={(e) => e.stopPropagation()}>
        <Face who={m.cast[s]} size={112} />
        <h3>{t(p.full)}</h3>
        <p>
          {upper(t(p.job))}. {t(p.about)}
        </p>
        <p>
          <b>{upper(traitsOf(m, s).join(', '))}.</b>
        </p>
        <p>
          {!seat
            ? t('Not here tonight: {who} {away} Can still have done it.', { who: who(m, s, 'nom'), away: t(p.away) })
            : seat.left
              ? t('{name} has left. Their mats are on the table.', { name: nameIn(m, s) })
              : s === m.seat
                ? t('That is you.')
                : t('Played by {name}.', { name: seat.name })}
        </p>
        {seat && seat.looked !== null && <p>{t('Has searched {place}.', { place: placeIn(m, seat.looked, 'acc') })}</p>}
        {seat && seat.said !== null && <p>{t('Says: “I was {at}.”', { at: at(m, seat.said) })}</p>}
        <button className="btn primary" onClick={onClose}>
          {t('Back')}
        </button>
      </div>
    </div>
  )
}

