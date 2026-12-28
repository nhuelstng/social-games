// The middle of the table in every phase of a case: what there is to do now, and
// everything that lies there for all to see.
import { type ReactNode, useState } from 'react'
import { t } from '../../lang'
import { type Accusation, MATS } from '../../game/tatort/game'
import { CATS } from '../../game/tatort/logic'
import { isHost } from '../party/kit'
import { Alibi, Careful, catName, Clock, Icon, label, Mat, nameIn, spots, Suspects } from './bits'
import { PlaceIcon } from './icons'
import { PlacePick, Preview } from './Me'
import { type Book, useDraft } from './notes'
import { at, place as placeIn, quarrel, thing, tidy, who as whoIs } from './say'
import type { MatchProps } from './TatortRoom'

type Props = MatchProps & { book: Book; onOpen: (s: number) => void }

function Todo({ m, now, title, children }: Pick<MatchProps, 'm' | 'now'> & { title: string; children: ReactNode }) {
  return (
    <header className="tt-todo">
      <div>
        <h2>{title}</h2>
        <Clock endsAt={m.endsAt} now={now} />
      </div>
      {children}
    </header>
  )
}

/** Whom we are waiting for; people who are offline don't count. */
export function waitingFor({ m, view }: Pick<MatchProps, 'm' | 'view'>): string[] {
  return m.seats.flatMap((x, i) => (x.gone || m.ready.includes(i) || !view.players.find((p) => p.id === x.id)?.connected ? [] : [i === m.seat ? t('you') : x.name]))
}

const HostRow = ({ m, send, view, skip }: MatchProps & { skip: string }) =>
  isHost(view) ? (
    <div className="tt-host">
      <Careful label={skip} sure={t('Yes, everybody goes on')} onYes={() => send({ type: 'skip', phase: m.phase, act: m.act, step: m.step })} />
      {m.endsAt && (
        <button className="btn ghost small" onClick={() => send({ type: 'more' })}>
          {t('Two more minutes')}
        </button>
      )}
    </div>
  ) : null

function round(act: number): { title: string; todo: string[] } {
  if (act === 1)
    return {
      title: t('Round 1: What do you know?'),
      todo: [
        t('Look at your mats and tell the others what is on them.'),
        t('Each of you puts one mat on the table. What lies there is true.'),
        t('Cross out in your notebook what it can\'t have been.'),
      ],
    }
  if (act === 2)
    return {
      title: t('Round 2: What did you find?'),
      todo: [
        t('There are new mats. And ask the others what they found, and where.'),
        t('Two mats about the same place or thing belong together. That is where answers come from.'),
        t('You may ask anybody where they were. They may say that they\'d rather not.'),
      ],
    }
  return {
    title: t('Round 3: Who is lying?'),
    todo: [
      t('Now everybody has said where they were. If one of you did it, that one may have lied. All the others told the truth.'),
      t('Suppose it was the first one in the row below. Does everything else still add up? If not, try the next one.'),
      t('You may put {n} more mats on the table. After this round everybody accuses.', { n: MATS[3] }),
    ],
  }
}

export function Talk(p: Props) {
  const { m, send, now } = p
  const r = round(m.act)
  const ready = m.ready.includes(m.seat)
  const waiting = waitingFor(p)
  return (
    <>
      <Todo m={m} now={now} title={r.title}>
        <ol>
          {r.todo.map((todo) => (
            <li key={todo}>{todo}</li>
          ))}
        </ol>
        {m.seat >= 0 && (
          <button className={`btn small ${ready ? 'secondary' : 'primary'}`} aria-pressed={ready} onClick={() => send({ type: 'ready', on: !ready })}>
            {t(ready ? 'Wait, I\'m not done yet' : m.act === 3 ? 'I know enough, let us accuse' : 'I\'m done with this round')}
          </button>
        )}
        <p className="tt-wait" aria-live="polite">
          {m.ready.length > 0 && waiting.length > 0 ? t('Still talking: {names}', { names: waiting.join(', ') }) : t('It goes on when all of you are done.')}
        </p>
      </Todo>
      <Suspects m={m} done={m.ready} onOpen={p.onOpen} />
      <Table {...p} />
      <HostRow {...p} skip={t('End this round')} />
    </>
  )
}

/** The mats on the table, and what everybody says about their own evening. */
export function Table({ m, book }: Pick<Props, 'm' | 'book'>) {
  const [only, setOnly] = useState<'all' | 'new'>('all')
  const said = m.seats.flatMap((x, i) => (x.said === null ? [] : [i]))
  const mats = [...m.table].reverse().filter((c) => only === 'all' || !book.noted.includes(`m${c.id}`))
  const open = m.table.filter((c) => !book.noted.includes(`m${c.id}`)).length
  return (
    <>
      {said.length > 0 && (
        <section className="tt-lay">
          <h3>{t('Where they say they were')}</h3>
          <ul className="tt-alibis">
            {said.map((s) => (
              <Alibi key={s} m={m} seat={s} book={book} />
            ))}
          </ul>
        </section>
      )}
      <section className="tt-lay">
        <h3>
          {t('On the table')} <small>{m.table.length ? m.table.length : t('nothing yet')}</small>
        </h3>
        {m.table.length === 0 && <p className="tt-help">{t('Beer mats that somebody puts down turn up here, for all to read.')}</p>}
        {m.table.length > 4 && (
          <div className="tt-filter" role="radiogroup" aria-label={t('Which mats')}>
            <button role="radio" aria-checked={only === 'all'} onClick={() => setOnly('all')}>
              {t('All {n}', { n: m.table.length })}
            </button>
            <button role="radio" aria-checked={only === 'new'} onClick={() => setOnly('new')}>
              {t('Not in my notebook: {n}', { n: open })}
            </button>
          </div>
        )}
        <ul className="tt-mats two">
          {mats.map((c) => (
            <Mat key={c.id} m={m} card={c} book={book} from={c.by === m.seat ? t('from you') : t(m.seats[c.by].left ? 'from {name}, who has left' : 'from {name}', { name: nameIn(m, c.by) })} />
          ))}
        </ul>
      </section>
    </>
  )
}

export function Search(p: Props) {
  const { m, now, send } = p
  const [place, setPlace] = useState<number | null>(null)
  const mine = m.seat >= 0 ? m.seats[m.seat].looked : null
  const by = (x: number) => m.seats.findIndex((s) => s.looked === x)
  const found = m.hand.find((c) => c.at !== undefined && c.at === mine)
  const waiting = waitingFor(p)
  const free = place !== null && by(place) < 0
  return (
    <>
      <Todo m={m} now={now} title={t('Take a look around')}>
        {m.seat < 0 ? (
          <p>{t('They are searching the village. One place each.')}</p>
        ) : mine === null ? (
          <p>{t('Everybody picks one place and finds something there. Agree on who goes where: each place has room for one. What you find, only you will know.')}</p>
        ) : (
          <p>
            {t(found ? 'You searched {place}. This is what you found. It is one of your mats now.' : 'You searched {place}. There was nothing.', { place: placeIn(m, mine, 'acc') })}
          </p>
        )}
      </Todo>
      {found && (
        <ul className="tt-mats">
          <Mat m={m} card={found} book={p.book} />
        </ul>
      )}
      <div className="tt-map" role="radiogroup" aria-label={t('Places to search')}>
        {spots(m).map((x) => {
          const who = by(x)
          return (
            <button key={x} role="radio" aria-checked={place === x || mine === x} className={place === x || mine === x ? 'on' : ''} disabled={who >= 0 || mine !== null || m.seat < 0} onClick={() => setPlace(x)}>
              <PlaceIcon id={m.places[x]} size={52} />
              <b>{label(m, 'p', x)}</b>
              <span>{who >= 0 ? (who === m.seat ? t('you') : nameIn(m, who)) : t('free')}</span>
            </button>
          )
        })}
      </div>
      {m.seat >= 0 && mine === null && (
        <button className="btn primary tt-stick" disabled={!free} onClick={() => free && send({ type: 'look', place: place! })}>
          {place === null ? t('Pick a place') : free ? t('Search {place}', { place: placeIn(m, place, 'acc') }) : t('{name} was faster', { name: nameIn(m, by(place)) })}
        </button>
      )}
      {(mine !== null || m.seat < 0) && waiting.length > 0 && <p className="tt-wait">{t('Still looking around: {names}', { names: waiting.join(', ') })}</p>}
      <HostRow {...p} skip={t('Don\'t wait for the others')} />
    </>
  )
}

export function Alibis(p: Props) {
  const { m, now, send } = p
  const early = m.seat >= 0 && m.seats[m.seat].early
  const [place, setPlace] = useDraft<number | null>(`alibi:${m.key}`, m.guilty || !m.mine ? null : m.mine.p, (x): x is number | null => x === null || (typeof x === 'number' && spots(m).includes(x)))
  const [again, setAgain] = useState(false)
  const waiting = waitingFor(p)
  const done = early || (m.mySaid !== null && !again)
  return (
    <>
      <Todo m={m} now={now} title={t('Out with it: where were you?')}>
        {m.seat < 0 ? (
          <p>{t('Everybody has to say now where they were at nine o\'clock.')}</p>
        ) : done ? (
          <p>{t(early ? 'You told everybody already.' : 'You will say this, as soon as all of you are ready:')}</p>
        ) : (
          <p>{t('Everybody picks where they were. The answers come out all at once. Whoever is innocent can only say the truth.')}</p>
        )}
      </Todo>
      {m.seat >= 0 && !done && <PlacePick m={m} value={place} onPick={setPlace} />}
      {m.seat >= 0 && (done ? m.mySaid !== null : place !== null) && <Preview m={m} place={done ? m.mySaid! : place!} />}
      {m.seat >= 0 && !done && (
        <button className="btn primary tt-stick" disabled={place === null} onClick={() => (send({ type: 'say', place: place! }), setAgain(false))}>
          {t(place === null ? 'Pick a place' : 'That is what I say')}
        </button>
      )}
      {done && !early && waiting.length > 0 && (
        <button className="btn ghost small" onClick={() => setAgain(true)}>
          {t('Let me think again')}
        </button>
      )}
      {waiting.length > 0 && <p className="tt-wait">{t('Still blushing: {names}', { names: waiting.join(', ') })}</p>}
      <HostRow {...p} skip={t('Don\'t wait for the others')} />
      <Table {...p} />
    </>
  )
}

type Draft = (number | null)[]
export function Accuse(p: Props) {
  const { m, now, send, book } = p
  const [row, setRow] = useDraft<Draft>(
    `accuse:${m.key}`,
    m.myAccusation ?? [null, null, null, null],
    (x): x is Draft => Array.isArray(x) && x.length === 4 && x.every((n) => n === null || spots(m).includes(n as number)),
  )
  const [again, setAgain] = useState(false)
  const waiting = waitingFor(p)
  const full = row.every((x) => x !== null)
  const missing = CATS.filter((_, i) => row[i] === null)
  const done = m.myAccusation && !again
  return (
    <>
      <Todo m={m} now={now} title={t('Whom do you accuse?')}>
        {m.seat < 0 ? (
          <p>{t('Everybody decides on their own now.')}</p>
        ) : done ? (
          <p>{t('Your accusation is in the envelope.')}</p>
        ) : (
          <p>
            {t('Everybody on their own, and no more talking.')} {t(m.guilty ? 'You accuse somebody as well. Look honest.' : 'Three points for the right person, one each for where, with what and why. If you don\'t know, guess.')}
          </p>
        )}
      </Todo>
      {m.seat >= 0 && done && <p className="tt-speech big">{accusation(p, m.myAccusation!)}</p>}
      {m.seat >= 0 && !done && (
        <>
          <div className="tt-accuse">
            {CATS.map((cat, i) => (
              <fieldset key={cat}>
                <legend>{catName(cat)}?</legend>
                {spots(m).map((x) => {
                  const all = spots(m).map((y) => `${cat}${y}`)
                  const out = book.see(all[x], all)
                  return (
                    <button key={x} role="radio" aria-checked={row[i] === x} disabled={cat === 's' && x === m.seat} className={`${row[i] === x ? 'on' : ''} ${out === 1 || out === 'follows' ? 'out' : ''}`} onClick={() => setRow(row.map((o, j) => (j === i ? x : o)))}>
                      {cat !== 'q' && <Icon m={m} cat={cat} x={x} size={34} />}
                      <span>{label(m, cat, x)}</span>
                    </button>
                  )
                })}
              </fieldset>
            ))}
          </div>
          <button
            className="btn primary tt-stick"
            disabled={!full}
            onClick={() => {
              send({ type: 'accuse', row: row as Accusation })
              setAgain(false)
            }}
          >
            {full ? t('Into the envelope') : missing.length > 1 ? t('Still {n} questions open', { n: missing.length }) : t('Only missing: {question}', { question: catName(missing[0]).toLowerCase() })}
          </button>
        </>
      )}
      {done && waiting.length > 0 && (
        <button className="btn ghost small" onClick={() => setAgain(true)}>
          {t('Change it')}
        </button>
      )}
      {waiting.length > 0 && <p className="tt-wait">{t('Still thinking: {names}', { names: waiting.join(', ') })}</p>}
      <HostRow {...p} skip={t('Don\'t wait for the others')} />
    </>
  )
}

const accusation = ({ m }: Pick<MatchProps, 'm'>, [s, p, x, q]: Accusation) =>
  tidy(t('It was {who}, {at}, with {thing}, because of {quarrel}.', { who: whoIs(m, s, 'nom'), at: at(m, p), thing: thing(m, x, 'dat'), quarrel: quarrel(m, q, 'because') }))
export { accusation }
