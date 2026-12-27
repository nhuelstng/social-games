// The start page: a wall of enamel signs, one per game, on shelves by mood. Any number of
// games fits. The clock next to it is for groups that can't decide.
import { useEffect, useMemo, useRef, useState } from 'react'
import { type Clockwork, mountClockwork, SLOTS } from './clockwork'
import { GAMES, type GameInfo, KINDS, suits } from './games'
import { Network } from './Network'
import { Bunting, StubeTable } from './stube'

const PEOPLE = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const
const KEY = 'sg:people'
const MOST = PEOPLE.length

const remembered = (): number | null => {
  try {
    const n = Number(sessionStorage.getItem(KEY))
    return n >= 1 && n <= MOST ? n : null
  } catch {
    return null
  }
}
const seats = ([a, b]: GameInfo['players']) => (a === b ? `${a}` : `${a}–${b}`)

export function Menu({ onPlay }: { onPlay: (game: GameInfo) => void }) {
  const [people, setPeople] = useState(remembered)
  const fit = useMemo(() => GAMES.filter((g) => suits(g, people)), [people])
  const choose = (n: number | null) => {
    setPeople(n)
    try {
      if (n) sessionStorage.setItem(KEY, String(n))
      else sessionStorage.removeItem(KEY)
    } catch {
      /* asks again next time */
    }
  }
  return (
    <main className="mn-screen">
      <Bunting />
      <div className="mn-page">
        <header className="mn-head">
          <h1>What shall we play?</h1>
          <Network />
          <p id="mn-people">How many are you?</p>
          <div className="mn-people" role="radiogroup" aria-labelledby="mn-people">
            <button role="radio" aria-checked={!people} onClick={() => choose(null)}>Any</button>
            {PEOPLE.map((n) => (
              <button key={n} role="radio" aria-checked={people === n} aria-label={n === MOST ? `${n} or more` : `${n}`} onClick={() => choose(people === n ? null : n)}>
                {n === MOST ? `${n}+` : n}
              </button>
            ))}
          </div>
        </header>

        <div className="mn-wall">
          {KINDS.map((k) => {
            const list = fit.filter((g) => g.kind === k.id)
            return list.length > 0 && (
              <section key={k.id} aria-label={k.name}>
                <h2>{k.name}</h2>
                <ul>
                  {list.map((g) => (
                    <li key={g.id}>
                      <button className="mn-sign" style={{ background: g.sign }} aria-label={g.name} onClick={() => onPlay(g)}>
                        <span className="mn-badge" aria-hidden dangerouslySetInnerHTML={{ __html: g.icon }} />
                        <b>{g.name}</b>
                        <span className="mn-short">{g.short}</span>
                        <span className="mn-seats" aria-label={`${seats(g.players)} players`}>{seats(g.players)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )
          })}
        </div>

        {/* A new group, a new dial. */}
        <Oracle key={people ?? 0} games={fit} onPlay={onPlay} />
      </div>
      <StubeTable />
    </main>
  )
}

const shuffled = <T,>(list: readonly T[]) => {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** "Can't decide?" The dial has room for twelve of the games that suit; a new mix with every visit. */
function Oracle({ games, onPlay }: { games: GameInfo[]; onPlay: (g: GameInfo) => void }) {
  const box = useRef<HTMLDivElement>(null), clock = useRef<Clockwork | null>(null)
  const [dial] = useState(() => {
    const mixed = shuffled(games)
    return Array.from({ length: SLOTS }, (_, i) => mixed[i % mixed.length])
  })
  const onDial = [...new Set(dial)]
  const [said, setSaid] = useState<GameInfo | null>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    const c = mountClockwork(box.current!, dial, (i) => {
      setSaid(dial[i])
      setBusy(false)
    })
    clock.current = c
    return () => c.destroy()
  }, [dial])
  return (
    <aside className="mn-oracle" aria-label="Let the clock decide">
      <div className="cw-clock" ref={box} role="group" tabIndex={0} aria-label="Game dial. Drag to turn it, or use the arrow keys." />
      <div className="mn-said" aria-live="polite">
        <h2>{busy ? 'Round it goes…' : said ? said.name : 'Can’t decide?'}</h2>
        <p>{busy ? 'No arguing afterwards.' : said ? said.short : 'The clock knows what suits you.'}</p>
      </div>
      <div className="mn-act">
        {said && !busy && <button className="btn primary" onClick={() => onPlay(said)}>Play it</button>}
        <button className={`btn ${said ? 'ghost' : 'primary'}`} disabled={busy} onClick={() => {
          setBusy(true)
          clock.current?.spin(dial.indexOf(onDial[Math.floor(Math.random() * onDial.length)]))
        }}>{said ? 'Ask again' : 'Turn the clock'}</button>
      </div>
    </aside>
  )
}
