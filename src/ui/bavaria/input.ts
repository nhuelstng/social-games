// Fingers, mouse and keys on the map, turned into a few plain wishes.
//   finger: tap; drag to look around; two to zoom; hold, then drag, for a frame
//   mouse:  left click and frame to pick, right click to send, wheel, edges, middle to drag
export interface Wishes {
  tap: (x: number, y: number, how: 'touch' | 'mouse', twice: boolean) => void
  /** Right click. */
  send: (x: number, y: number) => void
  frame: (x0: number, y0: number, x1: number, y1: number, done: boolean) => void
  pan: (dx: number, dy: number) => void
  zoom: (k: number, x: number, y: number) => void
  hover: (x: number, y: number, how: 'touch' | 'mouse') => void
  /** Drags draw a frame right away instead of moving the map. */
  framing: () => boolean
  key: (e: KeyboardEvent) => boolean
}
const HOLD_MS = 380, SLOP = 9, TWICE_MS = 320, EDGE = 8

export class Hands {
  private fingers = new Map<number, { x: number; y: number }>()
  private from: { x: number; y: number; at: number; mode: 'wait' | 'pan' | 'frame' | 'zoom'; button: number } | null = null
  private hold: ReturnType<typeof setTimeout> | undefined
  private last = { x: 0, y: 0, at: 0 }
  private drift = { x: 0, y: 0 }
  private mouse: { x: number; y: number } | null = null
  private keys = new Set<string>()
  private off: (() => void)[] = []

  constructor(private el: HTMLElement, private w: Wishes) {
    const on = <K extends keyof HTMLElementEventMap>(t: HTMLElement | Window, k: K, f: (e: HTMLElementEventMap[K]) => void) => {
      t.addEventListener(k, f as EventListener, { passive: false })
      this.off.push(() => t.removeEventListener(k, f as EventListener))
    }
    on(el, 'pointerdown', (e) => this.down(e))
    on(window, 'pointermove', (e) => this.move(e))
    on(window, 'pointerup', (e) => this.up(e, false))
    on(window, 'pointercancel', (e) => this.up(e, true))
    on(el, 'contextmenu', (e) => e.preventDefault())
    on(el, 'wheel', (e) => {
      e.preventDefault()
      const [x, y] = this.at(e)
      w.zoom(Math.exp(-Math.max(-120, Math.min(120, e.deltaMode ? e.deltaY * 30 : e.deltaY)) * 0.0022), x, y)
    })
    on(window, 'keydown', (e) => {
      if ((e.target as HTMLElement)?.closest?.('input, textarea, dialog, [role=dialog]')) return
      if (/^Arrow|^Key[WASD]$/.test(e.code) && !e.ctrlKey && !e.metaKey) this.keys.add(e.code), e.preventDefault()
      else if (w.key(e)) e.preventDefault()
    })
    on(window, 'keyup', (e) => void this.keys.delete(e.code))
    on(window, 'blur', () => (this.keys.clear(), (this.mouse = null)))
    on(document.documentElement, 'pointerleave', () => (this.mouse = null))
  }
  dispose() {
    clearTimeout(this.hold)
    this.off.forEach((f) => f())
  }
  private at(e: MouseEvent): [number, number] {
    const r = this.el.getBoundingClientRect()
    return [e.clientX - r.left, e.clientY - r.top]
  }

  private down(e: PointerEvent) {
    const [x, y] = this.at(e)
    if (e.pointerType === 'mouse') {
      if (e.button === 2) return this.w.send(x, y)
      this.from = { x, y, at: e.timeStamp, mode: e.button === 1 ? 'pan' : 'wait', button: e.button }
      if (e.button === 1) e.preventDefault()
      this.fingers.set(e.pointerId, { x, y })
      return
    }
    this.drift = { x: 0, y: 0 }
    this.fingers.set(e.pointerId, { x, y })
    clearTimeout(this.hold)
    if (this.fingers.size === 1) {
      this.from = { x, y, at: e.timeStamp, mode: 'wait', button: 0 }
      this.w.hover(x, y, 'touch')
      this.hold = setTimeout(() => {
        if (this.from?.mode !== 'wait') return
        this.from.mode = 'frame'
        navigator.vibrate?.(18)
        this.w.frame(x - 1, y - 1, x + 1, y + 1, false)
      }, HOLD_MS)
    } else if (this.from) {
      if (this.from.mode === 'frame') this.w.frame(0, 0, 0, 0, false)
      this.from.mode = 'zoom'
    }
  }
  private move(e: PointerEvent) {
    const [x, y] = this.at(e), old = this.fingers.get(e.pointerId), f = this.from
    if (e.pointerType === 'mouse') {
      this.mouse = { x, y }
      // Not while on a button in front of the map.
      if (this.el.contains(e.target as Node)) this.w.hover(x, y, 'mouse')
    }
    if (!old || !f) return
    if (f.mode === 'zoom') {
      if (this.fingers.size < 2) return
      const other = [...this.fingers].find(([id]) => id !== e.pointerId)![1], was = Math.hypot(old.x - other.x, old.y - other.y), is = Math.hypot(x - other.x, y - other.y)
      this.w.pan((x - old.x) / 2, (y - old.y) / 2)
      if (was > 12 && is > 12) this.w.zoom(is / was, (x + other.x) / 2, (y + other.y) / 2)
    } else {
      if (f.mode === 'wait' && Math.hypot(x - f.x, y - f.y) > (e.pointerType === 'mouse' ? 5 : SLOP)) {
        clearTimeout(this.hold)
        f.mode = e.pointerType === 'mouse' || this.w.framing() ? 'frame' : 'pan'
      }
      if (f.mode === 'pan') {
        this.w.pan(x - old.x, y - old.y)
        this.drift = { x: this.drift.x * 0.6 + (x - old.x) * 0.4, y: this.drift.y * 0.6 + (y - old.y) * 0.4 }
      } else if (f.mode === 'frame') this.w.frame(Math.min(x, f.x), Math.min(y, f.y), Math.max(x, f.x), Math.max(y, f.y), false)
    }
    this.fingers.set(e.pointerId, { x, y })
  }
  private up(e: PointerEvent, lost: boolean) {
    if (!this.fingers.delete(e.pointerId)) return
    clearTimeout(this.hold)
    const f = this.from, [x, y] = this.at(e), touch = e.pointerType !== 'mouse'
    if (this.fingers.size || !f) return
    this.from = null
    if (f.mode !== 'pan' || !touch) this.drift = { x: 0, y: 0 }
    if (f.mode === 'frame') {
      // Held, but not moved: just a slow tap.
      if (!lost && Math.hypot(x - f.x, y - f.y) > SLOP) this.w.frame(Math.min(x, f.x), Math.min(y, f.y), Math.max(x, f.x), Math.max(y, f.y), true)
      else this.w.frame(0, 0, 0, 0, false), lost || this.w.tap(x, y, touch ? 'touch' : 'mouse', true)
    } else if (f.mode === 'wait' && !lost) {
      const twice = e.timeStamp - this.last.at < TWICE_MS && Math.hypot(x - this.last.x, y - this.last.y) < 30
      this.last = { x, y, at: twice ? 0 : e.timeStamp }
      this.w.tap(x, y, touch ? 'touch' : 'mouse', twice)
    }
  }

  /** Every frame: keys, the edge of the window, and a map that comes to rest slowly. */
  step(dt: number) {
    const has = (...k: string[]) => +k.some((x) => this.keys.has(x)), v = 900 * dt
    let dx = has('ArrowLeft', 'KeyA') - has('ArrowRight', 'KeyD'), dy = has('ArrowUp', 'KeyW') - has('ArrowDown', 'KeyS')
    if (this.mouse && !this.fingers.size && matchMedia('(pointer: fine)').matches && document.hasFocus()) {
      const { x, y } = this.mouse, { clientWidth: w, clientHeight: h } = this.el
      if (x >= 0 && y >= 0 && x <= w && y <= h) (dx += +(x < EDGE) - +(x > w - EDGE)), (dy += +(y < EDGE) - +(y > h - EDGE))
    }
    if (dx || dy) this.w.pan(Math.sign(dx) * v, Math.sign(dy) * v)
    if (!this.fingers.size && Math.abs(this.drift.x) + Math.abs(this.drift.y) > 0.4) {
      this.w.pan(this.drift.x, this.drift.y)
      const k = Math.exp(-dt * 6)
      this.drift = { x: this.drift.x * k, y: this.drift.y * k }
    }
  }
}
