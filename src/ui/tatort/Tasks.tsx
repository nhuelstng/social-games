// The middle of the table in every phase of a case: what there is to do now, and
// everything that lies there for all to see.
import { type ReactNode, useState } from 'react'
import { type Accusation, MATS } from '../../game/tatort/game'
import { CATS } from '../../game/tatort/logic'
import { isHost } from '../party/kit'
import { Alibi, Careful, CAT_NAME, Clock, Icon, label, Mat, nameIn, spots, Suspects } from './bits'
import { PlaceIcon } from './icons'
import { PlacePick, Preview } from './Me'
import { type Book, useDraft } from './notes'
import { personOf, placeOf, quarrelOf, thingOf } from './say'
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
  return m.seats.flatMap((x, i) => (x.gone || m.ready.includes(i) || !view.players.find((p) => p.id === x.id)?.connected ? [] : [i === m.seat ? 'you' : x.name]))
}

const HostRow = ({ m, send, view, skip }: MatchProps & { skip: string }) =>
  isHost(view) ? (
    <div className="tt-host">
      <Careful label={skip} sure="Yes, everybody goes on" onYes={() => send({ type: 'skip', phase: m.phase, act: m.act, step: m.step })} />
      {m.endsAt && (
        <button className="btn ghost small" onClick={() => send({ type: 'more' })}>
          Two more minutes
        </button>
      )}
    </div>
  ) : null

const ROUND: Record<number, { title: string; todo: string[] }> = {
  1: {
    title: 'Round 1: What do you know?',
    todo: [
      'Look at your mats and tell the others what is on them.',
      'Each of you puts one mat on the table. What lies there is true.',
      'Cross out in your notebook what it can\'t have been.',
    ],
  },
  2: {
    title: 'Round 2: What did you find?',
    todo: [
      'There are new mats. And ask the others what they found, and where.',
      'Two mats about the same place or thing belong together. That is where answers come from.',
      'You may ask anybody where they were. They may say that they\'d rather not.',
    ],
  },
  3: {
    title: 'Round 3: Who is lying?',
    todo: [
      'Now everybody has said where they were. If one of you did it, that one may have lied. All the others told the truth.',
      'Suppose it was the first one in the row below. Does everything else still add up? If not, try the next one.',
      `You may put ${MATS[3]} more mats on the table. After this round everybody accuses.`,
    ],
  },
}

export function Talk(p: Props) {
  const { m, send, now } = p
  const r = ROUND[m.act]
  const ready = m.ready.includes(m.seat)
  const waiting = waitingFor(p)
  return (
    <>
      <Todo m={m} now={now} title={r.title}>
        <ol>
          {r.todo.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ol>
        {m.seat >= 0 && (
          <button className={`btn small ${ready ? 'secondary' : 'primary'}`} aria-pressed={ready} onClick={() => send({ type: 'ready', on: !ready })}>
            {ready ? 'Wait, I\'m not done yet' : m.act === 3 ? 'I know enough, let us accuse' : 'I\'m done with this round'}
          </button>
        )}
        <p className="tt-wait" aria-live="polite">
          {m.ready.length > 0 && waiting.length > 0 ? `Still talking: ${waiting.join(', ')}` : 'It goes on when all of you are done.'}
        </p>
      </Todo>
      <Suspects m={m} done={m.ready} onOpen={p.onOpen} />
      <Table {...p} />
      <HostRow {...p} skip="End this round" />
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
          <h3>Where they say they were</h3>
          <ul className="tt-alibis">
            {said.map((s) => (
              <Alibi key={s} m={m} seat={s} book={book} />
            ))}
          </ul>
        </section>
      )}
      <section className="tt-lay">
        <h3>
          On the table <small>{m.table.length ? m.table.length : 'nothing yet'}</small>
        </h3>
        {m.table.length === 0 && <p className="tt-help">Beer mats that somebody puts down turn up here, for all to read.</p>}
        {m.table.length > 4 && (
          <div className="tt-filter" role="radiogroup" aria-label="Which mats">
            <button role="radio" aria-checked={only === 'all'} onClick={() => setOnly('all')}>
              All {m.table.length}
            </button>
            <button role="radio" aria-checked={only === 'new'} onClick={() => setOnly('new')}>
              Not in my notebook: {open}
            </button>
          </div>
        )}
        <ul className="tt-mats two">
          {mats.map((c) => (
            <Mat key={c.id} m={m} card={c} book={book} from={c.by === m.seat ? 'from you' : `from ${nameIn(m, c.by)}${m.seats[c.by].left ? ', who has left' : ''}`} />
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
      <Todo m={m} now={now} title="Take a look around">
        {m.seat < 0 ? (
          <p>They are searching the village. One place each.</p>
        ) : mine === null ? (
          <p>Everybody picks one place and finds something there. Agree on who goes where: each place has room for one. What you find, only you will know.</p>
        ) : (
          <p>
            You searched {placeOf(m, mine).the}. {found ? 'This is what you found. It is one of your mats now.' : 'There was nothing.'}
          </p>
        )}
      </Todo>
      {found && (
        <ul className="tt-mats">
          <Mat m={m} card={found} book={p.book} />
        </ul>
      )}
      <div className="tt-map" role="radiogroup" aria-label="Places to search">
        {spots(m).map((x) => {
          const who = by(x)
          return (
            <button key={x} role="radio" aria-checked={place === x || mine === x} className={place === x || mine === x ? 'on' : ''} disabled={who >= 0 || mine !== null || m.seat < 0} onClick={() => setPlace(x)}>
              <PlaceIcon id={m.places[x]} size={52} />
              <b>{label(m, 'p', x)}</b>
              <span>{who >= 0 ? (who === m.seat ? 'you' : nameIn(m, who)) : 'free'}</span>
            </button>
          )
        })}
      </div>
      {m.seat >= 0 && mine === null && (
        <button className="btn primary tt-stick" disabled={!free} onClick={() => free && send({ type: 'look', place: place! })}>
          {place === null ? 'Pick a place' : free ? `Search ${placeOf(m, place).the}` : `${nameIn(m, by(place))} was faster`}
        </button>
      )}
      {(mine !== null || m.seat < 0) && waiting.length > 0 && <p className="tt-wait">Still looking around: {waiting.join(', ')}</p>}
      <HostRow {...p} skip="Don't wait for the others" />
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
      <Todo m={m} now={now} title="Out with it: where were you?">
        {m.seat < 0 ? (
          <p>Everybody has to say now where they were at nine o'clock.</p>
        ) : done ? (
          <p>{early ? 'You told everybody already.' : 'You will say this, as soon as all of you are ready:'}</p>
        ) : (
          <p>Everybody picks where they were. The answers come out all at once. Whoever is innocent can only say the truth.</p>
        )}
      </Todo>
      {m.seat >= 0 && !done && <PlacePick m={m} value={place} onPick={setPlace} />}
      {m.seat >= 0 && (done ? m.mySaid !== null : place !== null) && <Preview m={m} place={done ? m.mySaid! : place!} />}
      {m.seat >= 0 && !done && (
        <button className="btn primary tt-stick" disabled={place === null} onClick={() => (send({ type: 'say', place: place! }), setAgain(false))}>
          {place === null ? 'Pick a place' : 'That is what I say'}
        </button>
      )}
      {done && !early && waiting.length > 0 && (
        <button className="btn ghost small" onClick={() => setAgain(true)}>
          Let me think again
        </button>
      )}
      {waiting.length > 0 && <p className="tt-wait">Still blushing: {waiting.join(', ')}</p>}
      <HostRow {...p} skip="Don't wait for the others" />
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
      <Todo m={m} now={now} title="Whom do you accuse?">
        {m.seat < 0 ? (
          <p>Everybody decides on their own now.</p>
        ) : done ? (
          <p>Your accusation is in the envelope.</p>
        ) : (
          <p>
            Everybody on their own, and no more talking. {m.guilty ? 'You accuse somebody as well. Look honest.' : 'Three points for the right person, one each for where, with what and why. If you don\'t know, guess.'}
          </p>
        )}
      </Todo>
      {m.seat >= 0 && done && <p className="tt-speech big">{accusation(p, m.myAccusation!)}</p>}
      {m.seat >= 0 && !done && (
        <>
          <div className="tt-accuse">
            {CATS.map((cat, i) => (
              <fieldset key={cat}>
                <legend>{CAT_NAME[cat]}?</legend>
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
            {full ? 'Into the envelope' : missing.length > 1 ? `Still ${missing.length} questions open` : `Only missing: ${CAT_NAME[missing[0]].toLowerCase()}`}
          </button>
        </>
      )}
      {done && waiting.length > 0 && (
        <button className="btn ghost small" onClick={() => setAgain(true)}>
          Change it
        </button>
      )}
      {waiting.length > 0 && <p className="tt-wait">Still thinking: {waiting.join(', ')}</p>}
      <HostRow {...p} skip="Don't wait for the others" />
    </>
  )
}

const accusation = ({ m }: Pick<MatchProps, 'm'>, [s, p, t, q]: Accusation) =>
  `It was ${personOf(m, s).name}, ${placeOf(m, p).at}, with ${thingOf(m, t).the}, because of ${quarrelOf(m, q).about}.`
export { accusation }
