// Who steers with what when several people share this screen. Only this device
// needs to know, so it stays here and never travels to the others.
import { LOCAL_MODE } from '../../app/store'

/** `auto` is everything nobody else on this screen has claimed. */
export type Binding = 'auto' | 'wasd' | 'arrows' | 'touch' | `pad${number}`
export type Bindings = Record<number, Binding>

const store = (): Storage => (LOCAL_MODE ? sessionStorage : localStorage)
const key = (code: string) => `sg:kart:seats:${code}`
const VALID = /^(auto|wasd|arrows|touch|pad\d+)$/

export function loadBindings(code: string): Bindings {
  try {
    const raw = JSON.parse(store().getItem(key(code)) ?? '{}') as Record<string, unknown>
    return Object.fromEntries(Object.entries(raw).filter(([, b]) => typeof b === 'string' && VALID.test(b))) as Bindings
  } catch {
    return {}
  }
}
export function saveBindings(code: string, b: Bindings) {
  try {
    store().setItem(key(code), JSON.stringify(b))
  } catch {
    /* private window: they pick again after a reload */
  }
}

/** One binding per seat. Keys and gamepads belong to one person; a seat that lost its own gets what is free. */
export function settle(seats: number[], saved: Bindings): Bindings {
  const out: Bindings = {}, taken = new Set<Binding>()
  for (const n of [...seats].sort((a, b) => a - b)) {
    let b: Binding = saved[n] ?? 'auto'
    if (b !== 'auto' && b !== 'touch' && taken.has(b)) b = 'auto'
    if (b === 'auto' && n > 0) b = (['arrows', 'wasd'] as const).find((k) => !taken.has(k) && !Object.values(saved).includes(k)) ?? 'touch'
    taken.add((out[n] = b))
  }
  return out
}

export const padIndex = (b: Binding) => (b.startsWith('pad') ? Number(b.slice(3)) : -1)
export const pads = (): Gamepad[] => [...(navigator.getGamepads?.() ?? [])].filter((p): p is Gamepad => !!p?.connected && p.buttons.length > 3)
export const hasTouch = () => navigator.maxTouchPoints > 0

/** What this binding means right now, in words. */
export function describe(b: Binding, others: Binding[]): string {
  if (b === 'wasd') return 'W A S D keys'
  if (b === 'arrows') return 'Arrow keys'
  if (b === 'touch') return 'Touch'
  if (b !== 'auto') return `Gamepad ${padIndex(b) + 1}`
  const keys = others.includes('wasd') ? (others.includes('arrows') ? '' : 'Arrow keys') : others.includes('arrows') ? 'W A S D keys' : 'Keyboard'
  const pad = pads().find((p) => !others.includes(`pad${p.index}`))
  return [hasTouch() && 'Touch', keys, pad && `Gamepad ${pad.index + 1}`].filter(Boolean).join(' or ') || 'Nothing left to steer with'
}

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}
/** How `n` pictures share a screen, as fractions of it. Three leave a quarter free for the standings. */
export function panes(n: number, wide: boolean): Rect[] {
  if (n <= 1) return [{ x: 0, y: 0, w: 1, h: 1 }]
  if (n === 2) return wide ? [0, 0.5].map((x) => ({ x, y: 0, w: 0.5, h: 1 })) : [0, 0.5].map((y) => ({ x: 0, y, w: 1, h: 0.5 }))
  if (n === 3 && !wide) return [0, 1, 2].map((i) => ({ x: 0, y: i / 3, w: 1, h: 1 / 3 }))
  return Array.from({ length: n }, (_, i) => ({ x: (i % 2) / 2, y: Math.floor(i / 2) / 2, w: 0.5, h: 0.5 }))
}
