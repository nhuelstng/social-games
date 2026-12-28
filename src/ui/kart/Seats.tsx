// "Who plays on this screen": tabs for the drivers sharing this device, their
// names, and what each of them steers with.
import { useState } from 'react'
import { t } from '../../lang'
import { MAX_RACERS } from '../../game/kart/kart'
import { type KartIntent, type KartView, MAX_SEATS, ownerOf, seatId, seatOf } from '../../game/kart/types'
import { saveName } from '../../app/store'
import { sound } from './audio'
import { type Binding, type Bindings } from './hands'
import { HandsList, PickHands } from './Hands'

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
  const [adding, setAdding] = useState(false)
  const seats = seatsOf(view)
  const free = Array.from({ length: MAX_SEATS }, (_, n) => n).find((n) => !seats.includes(n))
  const room = view.players.length < MAX_RACERS
  const nameOf = (n: number) => view.players.find((p) => p.id === seatId(view.me, n))?.name ?? ''
  const several = seats.length > 1

  return (
    <div className={`kt-seats ${several ? 'o3' : 'o7'}`}>
      {several && (
        <div className="kt-tabs" role="tablist" aria-label={t('Drivers on this screen')}>
          {seats.map((n) => (
            <button key={n} role="tab" aria-selected={n === seat} onClick={() => onSeat(n)}>
              {nameOf(n)}
            </button>
          ))}
        </div>
      )}
      <div className="kt-seat" role={several ? 'tabpanel' : undefined}>
        {seat > 0 ? <NameField key={seat} name={nameOf(seat)} on={(name) => send({ type: 'seat', n: seat, name })} /> : <MyName view={view} send={send} />}
        {seat > 0 && (
          <button
            className="kt-kick"
            aria-label={t('Remove {name}', { name: nameOf(seat) })}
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
      {several && <HandsList view={view} seats={seats} bindings={bindings} onBind={onBind} />}
      {free !== undefined && room && (
        <button className="kt-add" onClick={() => setAdding(true)}>
          + {t('Add a driver on this screen')}
        </button>
      )}
      {adding && free !== undefined && (
        <PickHands
          seat={free}
          name=""
          taken={new Map(seats.map((n) => [bindings[n], nameOf(n)]))}
          onClose={() => setAdding(false)}
          onPick={(b) => {
            sound.unlock()
            onBind(free, b)
            send({ type: 'seat', n: free, name: t('Driver {n}', { n: free + 1 }) })
            sound.hop()
            onSeat(free)
            setAdding(false)
          }}
        />
      )}
    </div>
  )
}

/** My own name, here and in the menu, also during a race. It is kept for the next room, too. */
export function MyName({ view, send }: Pick<Props, 'view' | 'send'>) {
  const name = view.players.find((p) => p.id === view.me)?.name ?? ''
  // A new key when the name has changed elsewhere, so that the field shows it.
  return <NameField key={name} name={name} on={(name) => (saveName(name.trim()), send({ type: 'rename', name }))} />
}

function NameField({ name, on }: { name: string; on: (name: string) => void }) {
  const [text, setText] = useState(name)
  const done = () => (text.trim() && text.trim() !== name ? on(text) : setText(name))
  return (
    <label className="kt-field">
      <small>{t('Name')}</small>
      <input value={text} maxLength={16} autoComplete="off" onFocus={(e) => e.target.select()} onChange={(e) => setText(e.target.value)} onBlur={done} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
    </label>
  )
}
