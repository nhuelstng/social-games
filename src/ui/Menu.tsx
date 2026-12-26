import { useEffect, useRef, useState } from 'react'
import { mountClockwork } from './clockwork'
import { GAMES, type GameInfo } from './games'
import { Bunting, StubeTable, StubeWindow } from './stube'
import { Shelf } from './schafkopf/Wall'

export function Menu({ onPlay }: { onPlay: (game: GameInfo) => void }) {
  const clockRef = useRef<HTMLDivElement>(null)
  const [index, setIndex] = useState(0)
  const game = GAMES[index]

  useEffect(() => {
    const clock = mountClockwork(clockRef.current!, GAMES, setIndex)
    return () => clock.destroy()
  }, [])

  return (
    <main className="cw-screen">
      <div className="cw-stube" aria-hidden="true">
        <Bunting />
        <StubeWindow />
        <Shelf />
        <StubeTable />
      </div>

      <h1 className="cw-title">Pick a game</h1>
      <div className="cw-clock" ref={clockRef} role="group" aria-label="Game dial. Drag to turn it, or use the arrow keys." />

      <section className="cw-info" aria-live="polite">
        <h2>{game ? game.name : 'Sealed'}</h2>
        <p>{game ? game.desc : 'There is no game behind this seal yet. New games will take the empty hours.'}</p>
        {game && <p className="facts">{game.facts}</p>}
        <button className="btn primary cw-play" hidden={!game} onClick={() => game && onPlay(game)}>
          Play
        </button>
      </section>
    </main>
  )
}
