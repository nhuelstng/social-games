// Thumbs, keys and gamepad, boiled down to a stick and two buttons.
import type { Input } from '../../game/wiesn/types'

const REACH = 52
const DEAD = 6
const KEYS: Record<string, 'up' | 'down' | 'left' | 'right' | 'act' | 'whistle'> = {
  KeyW: 'up', KeyA: 'left', KeyS: 'down', KeyD: 'right', ArrowUp: 'up', ArrowLeft: 'left', ArrowDown: 'down', ArrowRight: 'right',
  Space: 'act', KeyE: 'act', KeyJ: 'act', Enter: 'act', KeyQ: 'whistle', KeyK: 'whistle', ShiftLeft: 'whistle', ShiftRight: 'whistle',
}
export type Device = 'touch' | 'keys' | 'pad'

export class Hands {
  device: Device = matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys'
  onDevice: (d: Device) => void = () => {}
  /** Where the thumb went down and how far it is from there, for drawing the stick. */
  stick: { x: number; y: number; dx: number; dy: number } | null = null
  private down = new Set<string>()
  private stickId = -1
  /** Buttons on the screen, by pointer. */
  private held = new Map<number, 'act' | 'whistle'>()
  /** Pressed since the last look, even if let go again: a quick tap must not fall between two frames. */
  private fresh = new Set<string>()
  private off: (() => void)[] = []

  constructor(private el: HTMLElement) {
    const on = <K extends keyof HTMLElementEventMap>(t: EventTarget, k: K, f: (e: HTMLElementEventMap[K]) => void) => {
      t.addEventListener(k, f as EventListener, { passive: false })
      this.off.push(() => t.removeEventListener(k, f as EventListener))
    }
    on(el, 'pointerdown', (e) => {
      const t = e.target as HTMLElement
      if (t.closest('button:not([data-do]), .wz-sheet')) return
      e.preventDefault()
      const what = t.closest<HTMLElement>('[data-do]')?.dataset.do as 'act' | 'whistle' | undefined
      if (what) {
        this.held.set(e.pointerId, what)
        this.fresh.add(what)
        if (e.pointerType !== 'mouse') this.use('touch')
      } else if (this.stickId < 0) {
        this.use(e.pointerType === 'mouse' ? this.device : 'touch')
        const at = el.getBoundingClientRect()
        this.stickId = e.pointerId
        this.stick = { x: e.clientX - at.left, y: e.clientY - at.top, dx: 0, dy: 0 }
      }
    })
    on(window, 'pointermove', (e) => {
      if (e.pointerId !== this.stickId || !this.stick) return
      const s = this.stick, at = this.el.getBoundingClientRect()
      s.dx = e.clientX - at.left - s.x
      s.dy = e.clientY - at.top - s.y
      // The stick follows a thumb that wanders off, so turning back is instant.
      const len = Math.hypot(s.dx, s.dy)
      if (len > REACH) {
        const k = 1 - REACH / len
        s.x += s.dx * k
        s.y += s.dy * k
        s.dx -= s.dx * k
        s.dy -= s.dy * k
      }
    })
    const lift = (e: PointerEvent) => {
      this.held.delete(e.pointerId)
      if (e.pointerId === this.stickId) (this.stickId = -1), (this.stick = null)
    }
    on(window, 'pointerup', lift)
    on(window, 'pointercancel', lift)
    on(el, 'contextmenu', (e) => e.preventDefault())
    // iOS still scrolls and zooms unless the touch itself is refused.
    on(el, 'touchmove', (e) => (e.target as HTMLElement).closest('.wz-sheet') || e.preventDefault())
    on(window, 'keydown', (e) => {
      const k = KEYS[e.code]
      if (!k || e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest?.('input, .wz-sheet, .sheet')) return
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
  private use(d: Device) {
    if (d !== this.device) this.onDevice((this.device = d))
  }
  private has(k: string) {
    for (const c of this.down) if (KEYS[c] === k) return true
    return this.fresh.has(k) || [...this.held.values()].includes(k as 'act')
  }

  /** Once per frame. */
  poll(): Input {
    let x = +this.has('right') - +this.has('left'), y = +this.has('down') - +this.has('up'), act = this.has('act'), whistle = this.has('whistle')
    if (x && y) (x *= Math.SQRT1_2), (y *= Math.SQRT1_2)
    if (this.stick) {
      const { dx, dy } = this.stick, len = Math.hypot(dx, dy), v = Math.min(1, Math.max(0, len - DEAD) / (REACH - DEAD - 6))
      if (len > DEAD) (x = (dx / len) * v), (y = (dy / len) * v)
    }
    for (const p of navigator.getGamepads?.() ?? []) {
      if (!p?.connected) continue
      const b = (n: number) => !!p.buttons[n]?.pressed, ax = p.axes[0] ?? 0, ay = p.axes[1] ?? 0
      const px = b(14) ? -1 : b(15) ? 1 : Math.abs(ax) > 0.16 ? ax : 0, py = b(12) ? -1 : b(13) ? 1 : Math.abs(ay) > 0.16 ? ay : 0
      if (px || py) (x = px), (y = py)
      act ||= b(0) || b(7)
      whistle ||= b(1) || b(2) || b(5)
      if (px || py || b(0) || b(1)) this.use('pad')
      break
    }
    this.fresh.clear()
    return { x, y, act, whistle }
  }
}
