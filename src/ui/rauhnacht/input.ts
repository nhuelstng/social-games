// One thumb to walk, one for two buttons; or keys, or a gamepad.
import type { Input } from '../../game/rauhnacht/types'

/** Thumb travel for running, in pixels. The stick itself stays where the page draws it. */
export const TRAVEL = 56
const DEAD = 7
type Key = 'up' | 'down' | 'left' | 'right' | 'ball' | 'use'
const KEYS: Record<string, Key> = {
  KeyW: 'up', KeyA: 'left', KeyS: 'down', KeyD: 'right', ArrowUp: 'up', ArrowLeft: 'left', ArrowDown: 'down', ArrowRight: 'right',
  Space: 'ball', KeyE: 'use', Enter: 'use',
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
  private held = new Map<number, Key>()
  /** Pressed since the last look, even if let go again: a quick tap must not fall between two frames. */
  private fresh = new Set<Key>()
  private off: (() => void)[] = []

  constructor(el: HTMLElement) {
    const on = <K extends keyof HTMLElementEventMap>(to: EventTarget, k: K, f: (e: HTMLElementEventMap[K]) => void) => {
      to.addEventListener(k, f as EventListener, { passive: false })
      this.off.push(() => to.removeEventListener(k, f as EventListener))
    }
    on(el, 'pointerdown', (e) => {
      const at = e.target as HTMLElement
      if (at.closest('button:not([data-do]), .sheet')) return
      e.preventDefault()
      const what = at.closest<HTMLElement>('[data-do]')?.dataset.do as Key | undefined
      if (what) {
        this.held.set(e.pointerId, what)
        this.fresh.add(what)
        if (e.pointerType !== 'mouse') this.use('touch')
        return
      }
      if (this.stickId >= 0 || e.pointerType === 'mouse') return
      this.use('touch')
      const s = el.querySelector('.rn-stick')?.getBoundingClientRect(), all = el.getBoundingClientRect()
      if (!s?.width) return
      this.middle = { x: s.left + s.width / 2, y: s.top + s.height / 2 }
      // The stick stands still, but the thumb may land anywhere on its half of the screen.
      const half = all.left + all.width / 2
      if (e.clientX < half !== this.middle.x < half || e.clientY < all.top + all.height * 0.4) return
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
      if (!e.repeat) this.fresh.add(k)
      this.down.add(e.code)
    })
    on(window, 'keyup', (e) => void this.down.delete(e.code))
    on(window, 'blur', () => (this.down.clear(), this.held.clear()))
  }
  dispose() {
    this.off.forEach((f) => f())
  }
  private move(e: PointerEvent) {
    const dx = e.clientX - this.middle.x, dy = e.clientY - this.middle.y, k = Math.min(1, TRAVEL / (Math.hypot(dx, dy) || 1))
    this.stick = { dx: dx * k, dy: dy * k }
  }
  private use(d: Device) {
    if (d !== this.device) this.onDevice((this.device = d))
  }
  private has(k: Key) {
    return this.fresh.has(k) || [...this.held.values()].includes(k) || [...this.down].some((c) => KEYS[c] === k)
  }

  /** Once per frame. */
  poll(): Input {
    let x = +this.has('right') - +this.has('left'), y = +this.has('down') - +this.has('up'), ball = this.has('ball'), use = this.has('use')
    this.fresh.clear()
    if (this.stick) {
      const { dx, dy } = this.stick, l = Math.hypot(dx, dy), v = Math.min(1, Math.max(0, l - DEAD) / (TRAVEL - DEAD - 8))
      if (l > DEAD) (x = (dx / l) * v), (y = (dy / l) * v)
    }
    const pad = [...(navigator.getGamepads?.() ?? [])].find((p) => p?.connected)
    if (pad) {
      const ax = pad.axes[0] ?? 0, ay = pad.axes[1] ?? 0, b = (n: number) => !!pad.buttons[n]?.pressed
      if (Math.hypot(ax, ay) > 0.18) (x = ax), (y = ay), this.use('pad')
      if (b(2) || b(7)) (ball = true), this.use('pad')
      if (b(0)) (use = true), this.use('pad')
    }
    return { x, y, ball, use }
  }
}
