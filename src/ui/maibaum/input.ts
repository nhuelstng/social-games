// One thumb to walk, one to act; or keys, or a gamepad.
import type { Input } from '../../game/maibaum/types'
import { SNEAK } from '../../game/maibaum/move'

/** Thumb travel for running, in pixels. The stick itself stays where the page draws it. */
export const TRAVEL = 58
const DEAD = 7
type Key = 'up' | 'down' | 'left' | 'right' | 'act' | 'sneak'
const KEYS: Record<string, Key> = {
  KeyW: 'up', KeyA: 'left', KeyS: 'down', KeyD: 'right', ArrowUp: 'up', ArrowLeft: 'left', ArrowDown: 'down', ArrowRight: 'right',
  Space: 'act', KeyE: 'act', Enter: 'act', ShiftLeft: 'sneak', ShiftRight: 'sneak', KeyC: 'sneak',
}
export type Device = 'touch' | 'keys' | 'pad'

export class Hands {
  device: Device = matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys'
  onDevice: (d: Device) => void = () => {}
  /** How far the thumb is from the middle of the stick. */
  stick: { dx: number; dy: number } | null = null
  private down = new Set<string>()
  private stickId = -1
  private middle = { x: 0, y: 0 }
  private held = new Set<number>()
  /** Pressed since the last look, even if let go again: a quick tap must not fall between two frames. */
  private fresh = false
  private off: (() => void)[] = []

  constructor(private el: HTMLElement) {
    const on = <K extends keyof HTMLElementEventMap>(t: EventTarget, k: K, f: (e: HTMLElementEventMap[K]) => void) => {
      t.addEventListener(k, f as EventListener, { passive: false })
      this.off.push(() => t.removeEventListener(k, f as EventListener))
    }
    on(el, 'pointerdown', (e) => {
      const t = e.target as HTMLElement
      if (t.closest('button:not([data-do]), .sheet')) return
      e.preventDefault()
      if (t.closest('[data-do]')) {
        this.held.add(e.pointerId)
        this.fresh = true
        if (e.pointerType !== 'mouse') this.use('touch')
        return
      }
      if (this.stickId >= 0 || e.pointerType === 'mouse') return
      this.use('touch')
      const s = this.el.querySelector('.mb-stick')?.getBoundingClientRect(), side = this.el.getBoundingClientRect()
      if (!s || !s.width) return
      this.middle = { x: s.left + s.width / 2, y: s.top + s.height / 2 }
      // The stick stands still, but the thumb may land anywhere on its half of the screen.
      const left = this.middle.x < side.left + side.width / 2
      if (e.clientX < side.left + side.width / 2 !== left || e.clientY < side.top + side.height * 0.4) return
      this.stickId = e.pointerId
      this.move(e)
    })
    on(window, 'pointermove', (e) => e.pointerId === this.stickId && this.move(e))
    const lift = (e: PointerEvent) => {
      this.held.delete(e.pointerId)
      if (e.pointerId === this.stickId) (this.stickId = -1), (this.stick = null)
    }
    on(window, 'pointerup', lift)
    on(window, 'pointercancel', lift)
    on(el, 'contextmenu', (e) => e.preventDefault())
    // iOS still scrolls and zooms unless the touch itself is refused.
    on(el, 'touchmove', (e) => (e.target as HTMLElement).closest('.sheet') || e.preventDefault())
    on(window, 'keydown', (e) => {
      const k = KEYS[e.code]
      if (!k || e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest?.('input, .sheet, button:not([data-do])')) return
      e.preventDefault()
      this.use('keys')
      if (!e.repeat && k === 'act') this.fresh = true
      this.down.add(e.code)
    })
    on(window, 'keyup', (e) => void this.down.delete(e.code))
    on(window, 'blur', () => (this.down.clear(), this.held.clear()))
  }
  dispose() {
    this.off.forEach((f) => f())
  }
  private move(e: PointerEvent) {
    let dx = e.clientX - this.middle.x, dy = e.clientY - this.middle.y
    const l = Math.hypot(dx, dy)
    if (l > TRAVEL) (dx *= TRAVEL / l), (dy *= TRAVEL / l)
    this.stick = { dx, dy }
  }
  private use(d: Device) {
    if (d !== this.device) this.onDevice((this.device = d))
  }
  private has(k: Key) {
    for (const c of this.down) if (KEYS[c] === k) return true
    return false
  }

  /** Once per frame. */
  poll(): Input {
    let x = +this.has('right') - +this.has('left'), y = +this.has('down') - +this.has('up'), act = this.fresh || this.has('act') || this.held.size > 0
    this.fresh = false
    const k = (x && y ? Math.SQRT1_2 : 1) * (this.has('sneak') ? SNEAK : 1)
    x *= k
    y *= k
    if (this.stick) {
      const { dx, dy } = this.stick, l = Math.hypot(dx, dy)
      // The inner part of the way is for sneaking, and it is the larger one.
      const v = Math.min(1, Math.max(0, l - DEAD) / (TRAVEL - DEAD - 6)), s = v < 0.72 ? (v / 0.72) * SNEAK : SNEAK + ((v - 0.72) / 0.28) * (1 - SNEAK)
      if (l > DEAD) (x = (dx / l) * s), (y = (dy / l) * s)
    }
    for (const p of navigator.getGamepads?.() ?? []) {
      if (!p?.connected) continue
      const ax = p.axes[0] ?? 0, ay = p.axes[1] ?? 0, b = (n: number) => !!p.buttons[n]?.pressed
      if (Math.hypot(ax, ay) > 0.18) (x = ax), (y = ay), this.use('pad')
      if (b(0) || b(7)) (act = true), this.use('pad')
      break
    }
    return { x, y, act }
  }
}
