import { useEffect, useMemo, useRef, useState } from 'react'
import { mountClockwork, type DialGame } from './clockwork'

export interface Game extends DialGame {
  id: 'imposter'
  desc: string
}

export const GAMES: Game[] = [
  {
    id: 'imposter',
    name: 'Imposter',
    desc: 'A word game for 3 to 12 people in one room. All but one of you know the secret word. Find the one who is bluffing.',
  },
]

export function Menu({ onPlay }: { onPlay: (game: Game) => void }) {
  const clockRef = useRef<HTMLDivElement>(null)
  const [index, setIndex] = useState(0)
  const game = GAMES[index]

  useEffect(() => {
    const clock = mountClockwork(clockRef.current!, GAMES, setIndex)
    const pause = () => document.body.classList.toggle('cw-paused', document.hidden)
    document.addEventListener('visibilitychange', pause)
    return () => {
      clock.destroy()
      document.removeEventListener('visibilitychange', pause)
      document.body.classList.remove('cw-paused')
    }
  }, [])

  const stars = useMemo(() => {
    let seed = 11
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    return Array.from({ length: 46 }, (_, i) => ({
      left: rnd() * 100 + '%',
      top: rnd() * 70 + '%',
      animationDelay: -rnd() * 4 + 's',
      size: i % 7 === 0 ? 3 : 2,
      twinkle: i % 4 === 0,
    }))
  }, [])

  return (
    <main className="cw-screen">
      <div className="cw-sky" aria-hidden="true">
        {stars.map((s, i) => (
          <i
            key={i}
            className={`cw-star ${s.twinkle ? 'tw' : ''}`}
            style={{ left: s.left, top: s.top, animationDelay: s.animationDelay, width: s.size, height: s.size }}
          />
        ))}
        <div className="cw-crescent" />
        <div className="cw-mist back" />
        <div className="cw-hills">
          <svg viewBox="0 0 400 100" preserveAspectRatio="none">
            <path d="M0 52 C60 30 110 40 170 50 C240 62 300 26 400 38 V100 H0Z" fill="#24304a" />
            <path d="M0 74 C70 62 140 78 210 70 C280 62 340 80 400 66 V100 H0Z" fill="#1d2840" />
          </svg>
        </div>
      </div>

      <h1 className="cw-title">Pick a game</h1>
      <div className="cw-clock" ref={clockRef} role="group" aria-label="Game dial. Drag to turn it, or use the arrow keys." />
      <div className="cw-mist front" aria-hidden="true" />

      <section className="cw-info" aria-live="polite">
        <h2>{game ? game.name : 'Sealed'}</h2>
        <p>{game ? game.desc : 'There is no game behind this seal yet. New games will take the empty hours.'}</p>
        {game && <p className="facts">Each player uses their own phone.</p>}
        <button className="btn primary cw-play" hidden={!game} onClick={() => game && onPlay(game)}>
          Play
        </button>
      </section>
    </main>
  )
}
