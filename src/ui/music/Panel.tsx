import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { useRoomMusic } from './Music'
import { PieceSelect } from './PieceSelect'

export default function Panel({ game, onClose }: { game: string; onClose: () => void }) {
  const m = useRoomMusic(), v = Math.round(m.volume * 100)
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    addEventListener('keydown', esc)
    return () => removeEventListener('keydown', esc)
  }, [onClose])
  // Outside the room: top bars have layers of their own, and games listen for keys and touches in theirs.
  return createPortal(
    <div className="sheet-backdrop mu-back" onClick={onClose}>
      <div className="sheet mu-panel" role="dialog" aria-modal="true" aria-label="Music" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.key !== 'Escape' && e.stopPropagation()}>
        <h3>Music</h3>
        <p className="mu-now" aria-live="polite">{m.on ? (m.playing ? <>Now playing: <b>{m.playing}</b></> : 'The band is tuning…') : 'The band has a break.'}</p>
        <PieceSelect game={game} value={m.choice} onPick={(c) => (m.setChoice(c), m.on || m.setOn(true))} />
        <label className="mu-vol">
          <span>Volume</span>
          <input type="range" min={5} max={100} step={5} value={v} aria-valuetext={`${v} percent`} style={{ '--v': `${v}%` } as React.CSSProperties} onChange={(e) => m.setVolume(Number(e.target.value) / 100)} />
        </label>
        <div className="mu-two">
          <button className="btn" onClick={() => m.setOn(!m.on)}>{m.on ? 'Turn it off' : 'Turn it on'}</button>
          <button className="btn" disabled={!m.on} onClick={() => m.skip()}>Next piece</button>
        </div>
        <p>Only on this device. All in one room? Then one device is enough.</p>
        <button className="btn primary" onClick={onClose}>Back to the game</button>
      </div>
    </div>,
    document.body,
  )
}
