// "Who steers with what": every driver on this screen with their keys or gamepad.
// The dot beside a name moves with whatever that driver holds, so nobody has to guess.
import { useEffect, useRef, useState } from 'react'
import { t } from '../../lang'
import { rich } from '../../lang/rich'
import { type KartView, seatId } from '../../game/kart/types'
import { type Binding, type Bindings, describe, halfFor, hasTouch, isLayout, LAYOUT_IDS, LAYOUTS, padIndex, padName, pads } from './hands'
import { keysFor, padFor, readPad } from './input'
import { Pic } from './Pic'

interface Props {
  view: KartView
  seats: number[]
  bindings: Bindings
  onBind: (n: number, b: Binding) => void
}

export function HandsList({ view, seats, bindings, onBind }: Props) {
  const [asking, setAsking] = useState<number | null>(null)
  const found = usePads()
  const dots = useRef<(HTMLElement | null)[]>([])
  const nameOf = (n: number) => view.players.find((p) => p.id === seatId(view.me, n))?.name ?? ''
  const rest = (n: number) => seats.filter((x) => x !== n).map((x) => bindings[x])
  const now = useRef({ seats, bindings, rest })
  now.current = { seats, bindings, rest }

  useEffect(() => {
    const down = new Set<string>()
    const press = (e: KeyboardEvent) => {
      const { seats, bindings, rest } = now.current
      down.add(e.code)
      // Trying out the arrow keys must not scroll the page away.
      if (e.target === document.body && seats.some((n) => e.code in keysFor(bindings[n], rest(n)))) e.preventDefault()
    }
    const lift = (e: KeyboardEvent) => void down.delete(e.code), drop = () => down.clear()
    addEventListener('keydown', press)
    addEventListener('keyup', lift)
    addEventListener('blur', drop)
    const t = setInterval(() => {
      const { seats, bindings, rest } = now.current
      seats.forEach((n, i) => {
        const b = bindings[n] ?? 'auto', pad = padFor(b, rest(n)), p = pad ? readPad(pad) : null
        const keys = keysFor(b, rest(n)), acts = new Set([...down].map((c) => keys[c])), steer = p?.steer || Number(acts.has('right')) - Number(acts.has('left'))
        const el = dots.current[i], is = p?.item || acts.has('item') ? 'item' : p?.drift || acts.has('drift') ? 'drift' : p?.brake || acts.has('down') ? 'brake' : p?.gas || acts.has('up') ? 'gas' : steer ? 'steer' : ''
        if (!el) return
        el.style.setProperty('--x', steer.toFixed(2))
        if (el.dataset.is !== is) el.dataset.is = is
      })
    }, 40)
    return () => {
      clearInterval(t)
      removeEventListener('keydown', press)
      removeEventListener('keyup', lift)
      removeEventListener('blur', drop)
    }
  }, [])

  const idle = found.filter((p) => !seats.some((n) => padFor(bindings[n], rest(n))?.index === p.index))
  return (
    <div className="kt-hands">
      <ul>
        {seats.map((n, i) => {
          const b = bindings[n] ?? 'auto', pick = view.picks[seatId(view.me, n)], pad = found.find((p) => p.index === padIndex(b))
          return (
            <li key={n}>
              <button className="kt-hand" onClick={() => setAsking(n)}>
                {pick && <Pic of={`face:${pick.driver}`} />}
                <span>
                  <small>{nameOf(n)}</small>
                  {describe(b, rest(n))}
                  {padIndex(b) >= 0 && <small>{pad ? padName(pad) : t('not connected')}</small>}
                </span>
                <i className="kt-live" ref={(e) => void (dots.current[i] = e)} aria-hidden />
              </button>
            </li>
          )
        })}
      </ul>
      <p>{t('Press your keys or move your stick: the dot shows whose kart it steers. Tap a driver to change it.')}</p>
      {idle.map((p) => (
        <p key={p.index}>
          {rich('<b>Gamepad {n}</b> {name} is still free.', { n: p.index + 1, name: padName(p) })}
        </p>
      ))}
      {asking !== null && (
        <PickHands
          seat={asking}
          name={nameOf(asking)}
          mine={bindings[asking]}
          taken={new Map(seats.filter((n) => n !== asking).map((n) => [bindings[n], nameOf(n)]))}
          onClose={() => setAsking(null)}
          onPick={(b) => (onBind(asking, b), setAsking(null))}
        />
      )}
    </div>
  )
}

/** Gamepads that have shown up. Browsers only reveal one once somebody presses a button on it. */
function usePads() {
  const [found, setFound] = useState(pads)
  useEffect(() => {
    const t = setInterval(() => {
      const all = pads()
      setFound((old) => (old.map((p) => p.index + p.id).join() === all.map((p) => p.index + p.id).join() ? old : all))
    }, 300)
    return () => clearInterval(t)
  }, [])
  return found
}

interface PickProps {
  seat: number
  /** Empty for somebody who is not on this screen yet. */
  name: string
  mine?: Binding
  taken: Map<Binding, string>
  onPick: (b: Binding) => void
  onClose: () => void
}
export function PickHands({ seat, name, mine, taken, onPick, onClose }: PickProps) {
  const found = usePads()
  const now = useRef({ onPick, onClose, taken })
  now.current = { onPick, onClose, taken }
  // A press on a free gamepad is all it takes.
  useEffect(() => {
    const down = (p: Gamepad) => p.buttons.some((b) => b.pressed), held = new Set(pads().filter(down).map((p) => p.index))
    const t = setInterval(() => {
      for (const p of pads()) {
        if (!down(p)) held.delete(p.index)
        else if (!held.has(p.index) && !now.current.taken.has(`pad${p.index}`)) return clearInterval(t), now.current.onPick(`pad${p.index}`)
      }
    }, 50)
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && now.current.onClose()
    addEventListener('keydown', esc)
    return () => (clearInterval(t), removeEventListener('keydown', esc))
  }, [])

  // The first driver may live on whatever is left, and that shrinks when somebody takes a part of it.
  const rest = [...taken.keys(), ...(mine ? [mine] : [])].filter((b) => b !== 'auto'), left = taken.get('auto')
  const leftNow: (Binding | undefined)[] = left ? [halfFor('auto', rest) as Binding, `pad${padFor('auto', rest)?.index ?? -1}`] : []
  const row = (b: Binding, title: string, note: string) => {
    const by = b === 'touch' || b === 'auto' ? undefined : taken.get(b)
    return (
      <button key={b} className="kt-option" aria-pressed={b === mine} disabled={!!by && !name} onClick={() => onPick(b)}>
        <b>{title}</b>
        <span>{by ? t(name ? '{name} has this. You two swap.' : '{name} has this', { name: by }) : leftNow.includes(b) ? t('{name} uses this now and will get what is left.', { name: left! }) : note}</span>
      </button>
    )
  }
  return (
    <div className="kt-veil" onClick={onClose}>
      <div className="kt-sheet" role="dialog" aria-modal="true" aria-label={t('Controls')} onClick={(e) => e.stopPropagation()}>
        <h3>{name ? t('How does {name} steer?', { name }) : t('How does the next driver steer?')}</h3>
        <p>{t('Press any button on a free gamepad to take it, or choose:')}</p>
        {seat === 0 && row('auto', t('Whatever is left'), describe('auto', [...taken.keys()]))}
        {found.map((p) => row(`pad${p.index}`, t('Gamepad {n}', { n: p.index + 1 }), padName(p) || t('stick, right trigger, shoulder buttons')))}
        {mine && !isLayout(mine) && padIndex(mine) >= 0 && !found.some((p) => p.index === padIndex(mine)) && row(mine, describe(mine, []), t('not connected'))}
        {LAYOUT_IDS.map((k) => row(k, t(LAYOUTS[k].name), t('{drift} drifts, {item} throws', { drift: t(LAYOUTS[k].drift), item: t(LAYOUTS[k].item) })))}
        {hasTouch() && row('touch', t('Touch'), t('on their own part of the screen'))}
        <button className="kt-btn quiet" onClick={onClose}>
          {t('Cancel')}
        </button>
      </div>
    </div>
  )
}
