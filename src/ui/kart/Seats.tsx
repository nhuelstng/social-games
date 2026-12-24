// "Who plays on this screen": tabs for the drivers sharing this device, and the
// sheet where each of them picks up a gamepad or their half of the keyboard.
import { useEffect, useRef, useState } from 'react'
import { MAX_RACERS } from '../../game/kart/kart'
import { type KartIntent, type KartView, MAX_SEATS, ownerOf, seatId, seatOf } from '../../game/kart/types'
import { sound } from './audio'
import { type Binding, type Bindings, describe, hasTouch, pads } from './hands'

export const seatsOf = (view: KartView) => view.players.filter((p) => ownerOf(p.id) === view.me).map((p) => seatOf(p.id)).sort((a, b) => a - b)

interface Props {
  view: KartView
  send: (i: KartIntent) => void
  seat: number
  onSeat: (n: number) => void
  bindings: Bindings
  onBind: (n: number, b: Binding | null) => void
}

export function Seats({ view, send, seat, onSeat, bindings, onBind }: Props) {
  /** Seat whose controls are being chosen. */
  const [asking, setAsking] = useState<number | null>(null)
  const seats = seatsOf(view)
  const free = Array.from({ length: MAX_SEATS }, (_, n) => n).find((n) => !seats.includes(n))
  const room = view.players.length < MAX_RACERS
  const nameOf = (n: number) => view.players.find((p) => p.id === seatId(view.me, n))?.name ?? ''
  const rest = (n: number) => seats.filter((x) => x !== n).map((x) => bindings[x])
  const several = seats.length > 1

  return (
    <div className={`kt-seats ${several ? 'o3' : 'o7'}`}>
      {several && (
        <div className="kt-tabs" role="tablist" aria-label="Drivers on this screen">
          {seats.map((n) => (
            <button key={n} role="tab" aria-selected={n === seat} onClick={() => onSeat(n)}>
              {nameOf(n)}
            </button>
          ))}
        </div>
      )}
      {several && (
        <div className="kt-seat" role="tabpanel">
          {seat > 0 && <NameField key={seat} name={nameOf(seat)} on={(name) => send({ type: 'seat', n: seat, name })} />}
          <button className="kt-hand" onClick={() => setAsking(seat)}>
            <small>Steers with</small>
            {describe(bindings[seat] ?? 'auto', rest(seat))}
          </button>
          {seat > 0 && (
            <button
              className="kt-kick"
              aria-label={`Remove ${nameOf(seat)}`}
              onClick={() => {
                onSeat(0)
                onBind(seat, null)
                send({ type: 'unseat', n: seat })
              }}
            >
              ×
            </button>
          )}
        </div>
      )}
      {free !== undefined && room && (
        <button className="kt-add" onClick={() => setAsking(free)}>
          + Add a driver on this screen
        </button>
      )}
      {asking !== null && (
        <PickHands
          seat={asking}
          isNew={!seats.includes(asking)}
          name={nameOf(asking)}
          taken={new Map(seats.filter((n) => n !== asking).map((n) => [bindings[n], nameOf(n)]))}
          onClose={() => setAsking(null)}
          onPick={(b) => {
            sound.unlock()
            onBind(asking, b)
            if (!seats.includes(asking)) {
              send({ type: 'seat', n: asking, name: `Driver ${asking + 1}` })
              sound.hop()
            }
            onSeat(asking)
            setAsking(null)
          }}
        />
      )}
    </div>
  )
}

function NameField({ name, on }: { name: string; on: (name: string) => void }) {
  const [text, setText] = useState(name)
  const done = () => (text.trim() && text.trim() !== name ? on(text) : setText(name))
  return (
    <label className="kt-field">
      <small>Name</small>
      <input value={text} maxLength={16} autoComplete="off" onFocus={(e) => e.target.select()} onChange={(e) => setText(e.target.value)} onBlur={done} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
    </label>
  )
}

function PickHands({ seat, isNew, name, taken, onPick, onClose }: { seat: number; isNew: boolean; name: string; taken: Map<Binding, string>; onPick: (b: Binding) => void; onClose: () => void }) {
  const [found, setFound] = useState(() => pads().map((p) => p.index))
  const pick = useRef(onPick)
  pick.current = onPick
  const claimed = useRef(taken)
  claimed.current = taken
  // Browsers only reveal a gamepad once somebody presses a button on it, and that press is all it takes to join.
  useEffect(() => {
    const held = new Set(pads().filter((p) => p.buttons.some((b) => b.pressed)).map((p) => p.index))
    const t = setInterval(() => {
      const all = pads()
      setFound((old) => (old.join() === all.map((p) => p.index).join() ? old : all.map((p) => p.index)))
      for (const p of all) {
        const down = p.buttons.some((b) => b.pressed)
        if (!down) held.delete(p.index)
        else if (!held.has(p.index) && !claimed.current.has(`pad${p.index}`)) return clearInterval(t), pick.current(`pad${p.index}`)
      }
    }, 50)
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    addEventListener('keydown', esc)
    return () => (clearInterval(t), removeEventListener('keydown', esc))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const row = (b: Binding, title: string, note: string) => {
    const by = b === 'touch' || b === 'auto' ? undefined : taken.get(b)
    return (
      <button key={b} className="kt-option" disabled={!!by} onClick={() => onPick(b)}>
        <b>{title}</b>
        <span>{by ? `${by} has this` : note}</span>
      </button>
    )
  }
  return (
    <div className="kt-veil" onClick={onClose}>
      <div className="kt-sheet" role="dialog" aria-modal="true" aria-label="Controls" onClick={(e) => e.stopPropagation()}>
        <h3>{isNew ? 'How does the next driver steer?' : `How does ${name} steer?`}</h3>
        <p>Press any button on a gamepad to take it, or choose:</p>
        {seat === 0 && row('auto', 'Whatever is left', describe('auto', [...taken.keys()]))}
        {found.map((i) => row(`pad${i}`, `Gamepad ${i + 1}`, 'stick, right trigger, shoulder buttons'))}
        {row('wasd', 'W A S D', 'Left Shift drifts, Space throws')}
        {row('arrows', 'Arrow keys', 'Right Shift drifts, Enter throws')}
        {hasTouch() && row('touch', 'Touch', 'on their own part of the screen')}
        <button className="kt-btn quiet" onClick={onClose}>
          Cancel
        </button>
      </div>
    </div>
  )
}
