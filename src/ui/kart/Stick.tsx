// Which thumb steers on this device. The other one drifts and throws. Nothing of it travels.
import { useSyncExternalStore } from 'react'
import { t } from '../../lang'

export type Side = 'left' | 'right'
const KEY = 'sg:kart:stick'
const listeners = new Set<() => void>()
let side: Side = 'left'
try {
  if (localStorage.getItem(KEY) === 'right') side = 'right'
} catch {
  /* private window */
}

function setSide(s: Side) {
  side = s
  try {
    localStorage.setItem(KEY, s)
  } catch {
    /* holds until the page is closed */
  }
  listeners.forEach((f) => f())
}
const subscribe = (f: () => void) => (listeners.add(f), () => void listeners.delete(f))
export const useStickSide = () => useSyncExternalStore(subscribe, () => side)

export function StickSide() {
  const now = useStickSide()
  return (
    <fieldset className="kt-sound kt-side">
      <legend>{t('Steering stick on this device')}</legend>
      {(['left', 'right'] as const).map((s) => (
        <label key={s} className="kt-check">
          <input type="radio" name="kt-side" checked={now === s} onChange={() => setSide(s)} />
          {t(s === 'left' ? 'Left' : 'Right')}
        </label>
      ))}
    </fieldset>
  )
}
