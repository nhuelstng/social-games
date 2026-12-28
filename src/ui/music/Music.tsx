// The note in the top bar. One tap turns the music on and shows what there is to choose.
import { lazy, Suspense, useEffect, useState, useSyncExternalStore } from 'react'
import { t } from '../../lang'
import { roomMusic } from './room'
import './music.css'

const Panel = lazy(() => import('./Panel'))

/** These have music in their own sound settings (`kart/Volume.tsx`), or are music. */
const OWN = ['kart', 'wiesn', 'bavaria', 'fortress', 'plattln']

export const useRoomMusic = () => (useSyncExternalStore(roomMusic.subscribe, () => roomMusic.changes), roomMusic)

export function Music({ game }: { game: string }) {
  return OWN.includes(game) ? null : <Note game={game} />
}

function Note({ game }: { game: string }) {
  const { on } = useRoomMusic()
  const [open, setOpen] = useState(false)
  useEffect(() => {
    roomMusic.enter(game)
    addEventListener('pointerup', roomMusic.wake)
    addEventListener('keydown', roomMusic.wake)
    document.addEventListener('visibilitychange', roomMusic.hide)
    return () => {
      removeEventListener('pointerup', roomMusic.wake)
      removeEventListener('keydown', roomMusic.wake)
      document.removeEventListener('visibilitychange', roomMusic.hide)
      roomMusic.leave()
    }
  }, [game])
  return (
    <>
      <button className={`link mu-note ${on ? 'on' : ''}`} aria-label={t(on ? 'Music is on' : 'Turn music on')} aria-haspopup="dialog" onClick={() => (on || roomMusic.setOn(true), setOpen(true))}>
        <svg viewBox="0 0 24 24" aria-hidden>
          <path d="M9 18V5.5l10-2V16" />
          <ellipse cx="6.4" cy="18" rx="2.9" ry="2.3" />
          <ellipse cx="16.4" cy="16" rx="2.9" ry="2.3" />
          {!on && <path className="x" d="M3 3l18 18" />}
        </svg>
      </button>
      {open && (
        <Suspense>
          <Panel game={game} onClose={() => setOpen(false)} />
        </Suspense>
      )}
    </>
  )
}
