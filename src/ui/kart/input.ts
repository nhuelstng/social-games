// Thumbs, keys and gamepads, all boiled down to steer / gas / drift / brake / item.
import type { Input } from '../../game/kart/physics'
import { type Binding, halfFor, type KeyHalf, type Layout, padIndex, pads } from './hands'

export type Device = 'touch' | 'keys' | 'pad'
const REACH = 62 // px of thumb travel for full lock
/** Shorter forwards and back, so gas and brake are both close. */
const REACH_Y = 42
const DEAD = 8

type Act = 'left' | 'right' | 'up' | 'down' | 'drift' | 'item'
export type Keys = Record<string, Act>
const WASD: Keys = { KeyW: 'up', KeyA: 'left', KeyD: 'right', KeyS: 'down', ShiftLeft: 'drift', Space: 'item' }
const ARROWS: Keys = { ArrowUp: 'up', ArrowLeft: 'left', ArrowRight: 'right', ArrowDown: 'down', ShiftRight: 'drift', Slash: 'drift', Enter: 'item', Period: 'item' }
const IJKL: Keys = { KeyI: 'up', KeyJ: 'left', KeyL: 'right', KeyK: 'down', KeyU: 'drift', KeyO: 'item' }
const NUMPAD: Keys = { Numpad8: 'up', Numpad4: 'left', Numpad6: 'right', Numpad5: 'down', Numpad2: 'down', Numpad0: 'drift', NumpadEnter: 'item', NumpadAdd: 'item' }
const KEYS: Record<Layout, Keys> = { wasd: WASD, arrows: ARROWS, ijkl: IJKL, numpad: NUMPAD }
/** With the whole keyboard to yourself, the other hand gets a second pair. */
const ALL: Keys = { ...WASD, ...ARROWS, KeyJ: 'drift', KeyK: 'item', NumpadEnter: 'item' }

/** The keys of one person, without those that belong to somebody else on this screen. */
export function keysFor(b: Binding, others: Binding[]): Keys {
  const half = halfFor(b, others)
  if (!half) return {}
  const theirs = others.flatMap((o) => Object.keys(KEYS[o as Layout] ?? {}))
  return Object.fromEntries(Object.entries(half === 'all' ? ALL : KEYS[half]).filter(([code]) => !theirs.includes(code)))
}
/** The gamepad of one person: their own, or for `auto` the first that nobody else has. */
export function padFor(b: Binding, others: Binding[]): Gamepad | undefined {
  const n = padIndex(b)
  if (n < 0 && b !== 'auto') return
  return pads().find((p) => (n < 0 ? !others.includes(`pad${p.index}`) : p.index === n))
}
export function readPad(pad: Gamepad) {
  const b = (n: number) => !!pad.buttons[n]?.pressed, x = pad.axes[0] ?? 0, y = pad.axes[1] ?? 0
  return {
    steer: b(14) ? -1 : b(15) ? 1 : Math.abs(x) > 0.14 ? Math.sign(x) * ((Math.abs(x) - 0.14) / 0.86) ** 1.2 : 0,
    item: b(1) || b(2) || b(3),
    drift: b(4) || b(5),
    gas: b(0) || b(7) || b(12) || y < -0.4,
    brake: b(6) || b(13) || (y > 0.7 && y > Math.abs(x)),
  }
}

export class Controls {
  readonly input: Input = { steer: 0, drift: false, gas: false, brake: false }
  device: Device = 'keys'
  half: KeyHalf = null
  /** My gamepad was unplugged or fell asleep. */
  padGone = false
  onItem: (back: boolean) => void = () => {}
  onDevice: (d: Device) => void = () => {}
  /** Any tap or key: the moment browsers allow sound. */
  onGesture: () => void = () => {}
  /** How far the thumb is from the middle of the stick, which stays where the page draws it (`.kt-stick`). */
  stick: { dx: number; dy: number } | null = null

  private keys: Keys = {}
  private binding: Binding = 'auto'
  private others: Binding[] = []
  private bound = false
  private down = new Set<string>()
  private stickId = -1
  private middle = { x: 0, y: 0 }
  private drifts = new Set<number>()
  private itemTouch: { id: number; y: number } | null = null
  private padItem = false
  private keySteer = 0
  private off: (() => void)[] = []

  constructor(
    private el: HTMLElement,
    binding: Binding = 'auto',
    others: Binding[] = [],
  ) {
    this.rebind(binding, others)
    const on = <K extends keyof HTMLElementEventMap>(t: EventTarget, k: K, f: (e: HTMLElementEventMap[K]) => void) => {
      const g = f as EventListener
      t.addEventListener(k, g, { passive: false })
      this.off.push(() => t.removeEventListener(k, g))
    }
    on(el, 'pointerdown', this.press)
    on(window, 'pointermove', this.move)
    on(window, 'pointerup', this.lift)
    on(window, 'pointercancel', this.lift)
    on(el, 'contextmenu', (e) => e.preventDefault())
    // iOS still scrolls and zooms unless the touch itself is refused.
    on(el, 'touchmove', (e) => e.preventDefault())
    on(window, 'keydown', this.key)
    on(window, 'keyup', (e) => this.down.delete(e.code))
    on(window, 'blur', () => this.down.clear())
  }
  /** Other hands, also in the middle of a race. Lets go of everything held so far. */
  rebind(binding: Binding, others: Binding[]) {
    if (this.bound && binding === this.binding && others.join() === this.others.join()) return
    this.bound = true
    this.binding = binding
    this.others = others
    this.half = halfFor(binding, others)
    this.keys = keysFor(binding, others)
    this.down.clear()
    this.drifts.clear()
    this.stick = null
    this.stickId = -1
    this.itemTouch = null
    // A button that is down right now was pressed to choose the gamepad, not to throw.
    this.padItem = true
    const touch = binding === 'touch' || (binding === 'auto' && matchMedia('(pointer: coarse)').matches)
    this.use(touch ? 'touch' : this.half ? 'keys' : 'pad')
  }
  dispose() {
    this.off.forEach((f) => f())
  }

  private use(d: Device) {
    if (d !== this.device) this.onDevice((this.device = d))
  }

  private press = (e: PointerEvent) => {
    this.onGesture()
    const t = e.target as HTMLElement
    if (t.closest('button:not([data-act]), a, .kt-sheet')) return
    if (e.pointerType === 'mouse' && !t.closest('[data-act]')) return
    // In a split screen a tap on somebody's picture must not steer for them.
    if (this.binding !== 'auto' && this.binding !== 'touch') return
    if (e.pointerType !== 'mouse') this.use('touch')
    e.preventDefault()
    const at = this.el.getBoundingClientRect(), r = this.el.querySelector('.kt-stick')?.getBoundingClientRect()
    const middle = r && { x: r.left + r.width / 2, y: r.top + r.height / 2 }
    // How far across the picture, counted from the side the stick is on.
    const across = (e.clientX - at.left) / at.width, right = !!middle && middle.x > at.left + at.width / 2
    const act = t.closest<HTMLElement>('[data-act]')?.dataset.act
    if (act === 'item') this.itemTouch = { id: e.pointerId, y: e.clientY }
    // The whole other side drifts, so nobody has to look for the button.
    else if (act === 'drift' || (right ? 1 - across : across) > 0.55) this.drifts.add(e.pointerId)
    // The whole side of the stick steers, but always measured from the stick: straight ahead is in the same place every time.
    else if (this.stickId < 0 && middle) {
      this.stickId = e.pointerId
      this.middle = middle
      this.move(e)
    }
  }
  private move = (e: PointerEvent) => {
    if (e.pointerId !== this.stickId) return
    const within = (d: number, reach: number) => Math.max(-reach, Math.min(reach, d))
    this.stick = { dx: within(e.clientX - this.middle.x, REACH), dy: within(e.clientY - this.middle.y, REACH_Y) }
  }
  private lift = (e: PointerEvent) => {
    if (e.type === 'pointerup') this.onGesture()
    this.drifts.delete(e.pointerId)
    if (e.pointerId === this.stickId) {
      this.stickId = -1
      this.stick = null
    }
    if (this.itemTouch?.id === e.pointerId) {
      const back = e.clientY - this.itemTouch.y > 28 || this.input.brake
      this.itemTouch = null
      if (e.type === 'pointerup') this.onItem(back)
    }
  }
  private key = (e: KeyboardEvent) => {
    this.onGesture()
    const k = this.keys[e.code]
    if (!k || e.ctrlKey || e.metaKey || e.altKey) return
    const t = e.target as HTMLElement
    if (t.closest?.('input, .kt-sheet')) return
    e.preventDefault()
    this.use('keys')
    if (k === 'item' && !e.repeat) this.onItem(this.has('down'))
    this.down.add(e.code)
  }
  private has(k: string) {
    for (const c of this.down) if (this.keys[c] === k) return true
    return false
  }

  /** Read everything once per frame. */
  poll(dt: number): Input {
    const i = this.input
    const want = (this.has('right') ? 1 : 0) - (this.has('left') ? 1 : 0)
    // Keys are all or nothing: ease them in so a short tap is a small correction.
    this.keySteer += Math.max(-dt * 9, Math.min(dt * 9, want - this.keySteer))
    let steer = this.keySteer, drift = this.has('drift') || this.drifts.size > 0, gas = this.has('up'), brake = this.has('down')
    if (this.stick) {
      const { dx, dy } = this.stick, a = Math.max(0, Math.abs(dx) - DEAD) / (REACH - DEAD)
      steer = Math.sign(dx) * a ** 1.25
      // A little forward is enough, and it holds until the thumb comes back to the middle.
      gas ||= dy < (i.gas ? -4 : -10)
      brake ||= dy > REACH_Y * 0.7 && dy > Math.abs(dx) * 0.6
    }
    const pad = this.pad()
    this.padGone = !pad && this.binding.startsWith('pad')
    if (pad) {
      const { steer: s, item: it, drift: dr, gas: go, brake: br } = readPad(pad)
      if (s || it || dr || go) this.use('pad')
      if (s) steer = s
      drift ||= dr
      gas ||= go
      brake ||= br
      if (it && !this.padItem) this.onItem(brake)
      this.padItem = it
    }
    i.steer = Math.max(-1, Math.min(1, steer))
    i.drift = drift
    i.gas = gas && !brake
    i.brake = brake
    return i
  }

  private pad() {
    return padFor(this.binding, this.others)
  }

  /** Shake what the player holds. */
  rumble(ms: number, strength = 0.6) {
    if (this.device === 'touch') navigator.vibrate?.(ms)
    else if (this.device === 'pad') {
      void this.pad()?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms * 2, strongMagnitude: strength, weakMagnitude: strength }).catch(() => {})
    }
  }
}
