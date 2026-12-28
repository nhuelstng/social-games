// Who steers with what when several people share this screen. Only this device
// needs to know, so it stays here and never travels to the others.
import { t } from '../../lang'
import { LOCAL_MODE } from '../../app/store'

/** `auto` is everything nobody else on this screen has claimed. */
export type Layout = 'arrows' | 'wasd' | 'ijkl' | 'numpad'
export type Binding = 'auto' | Layout | 'touch' | `pad${number}`
export type Bindings = Record<number, Binding>

const store = (): Storage => (LOCAL_MODE ? sessionStorage : localStorage)
const key = (code: string) => `sg:kart:seats:${code}`
const VALID = /^(auto|wasd|arrows|ijkl|numpad|touch|pad\d+)$/

/** Where on a keyboard hands fit, in the order they are handed out, and what the keys are called. */
export const LAYOUTS: Record<Layout, { name: string; up: string; steer: string; down: string; drift: string; item: string }> = {
  arrows: { name: 'Arrow keys', up: '↑', steer: '← →', down: '↓', drift: 'Right Shift', item: 'Enter' },
  wasd: { name: 'W A S D', up: 'W', steer: 'A D', down: 'S', drift: 'Left Shift', item: 'Space' },
  ijkl: { name: 'I J K L', up: 'I', steer: 'J L', down: 'K', drift: 'U', item: 'O' },
  numpad: { name: 'Number pad', up: '8', steer: '4 6', down: '5', drift: '0', item: 'Enter' },
}
export const LAYOUT_IDS = Object.keys(LAYOUTS) as Layout[]
export const isLayout = (b: Binding): b is Layout => b in LAYOUTS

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

/** What somebody gets who has nothing yet. */
function free(taken: (b: Binding) => boolean): Binding {
  const [arrows, wasd, ...rest] = LAYOUT_IDS
  return [arrows, wasd].find((k) => !taken(k)) ?? (hasTouch() ? 'touch' : rest.find((k) => !taken(k)) ?? 'touch')
}

/** One binding per seat. Keys and gamepads belong to one person; a seat that lost its own gets what is free. */
export function settle(seats: number[], saved: Bindings): Bindings {
  const out: Bindings = {}, taken = new Set<Binding>()
  for (const n of [...seats].sort((a, b) => a - b)) {
    let b: Binding = saved[n] ?? 'auto'
    if (b !== 'auto' && b !== 'touch' && taken.has(b)) b = 'auto'
    if (b === 'auto' && n > 0) b = free((k) => taken.has(k) || Object.values(saved).includes(k))
    taken.add((out[n] = b))
  }
  return out
}

/** Seat `n` takes `b`. Whoever had it gets what `n` had, so nobody is ever left without. */
export function assign(seats: number[], now: Bindings, n: number, b: Binding): Bindings {
  const out: Bindings = { ...now, [n]: b }, other = seats.find((m) => m !== n && now[m] === b)
  if (b === 'auto' || b === 'touch' || other === undefined) return out
  const mine = now[n]
  out[other] = mine && (mine !== 'auto' || other === 0) ? mine : other === 0 ? 'auto' : free((k) => seats.some((m) => m !== other && out[m] === k))
  return out
}

export const padIndex = (b: Binding) => (b.startsWith('pad') ? Number(b.slice(3)) : -1)
export const pads = (): Gamepad[] => [...(navigator.getGamepads?.() ?? [])].filter((p): p is Gamepad => !!p?.connected && p.buttons.length > 3)
/** What it says on the gamepad, without the numbers browsers put around it. */
export const padName = (p: Pick<Gamepad, 'id'> | undefined) => (p?.id ?? '').replace(/^[0-9a-f]{4}-[0-9a-f]{4}-/i, '').replace(/\s*\(.*$/, '').trim()
export const hasTouch = () => navigator.maxTouchPoints > 0

/** The part of the keyboard a binding reads. `all` is both pairs for one person. */
export type KeyHalf = 'all' | Layout | null
export function halfFor(b: Binding, others: Binding[]): KeyHalf {
  if (isLayout(b)) return b
  if (b !== 'auto') return null
  return others.includes('wasd') || others.includes('arrows') ? LAYOUT_IDS.find((k) => !others.includes(k)) ?? null : 'all'
}

/** What this binding means right now, in words. */
export function describe(b: Binding, others: Binding[]): string {
  if (isLayout(b)) return t(LAYOUTS[b].name)
  if (b === 'touch') return t('Touch')
  if (b !== 'auto') return t('Gamepad {n}', { n: padIndex(b) + 1 })
  const half = halfFor(b, others), keys = half === 'all' ? t('Keyboard') : half && t(LAYOUTS[half].name)
  const pad = pads().find((p) => !others.includes(`pad${p.index}`))
  const all = [hasTouch() && t('Touch'), keys, pad && t('Gamepad {n}', { n: pad.index + 1 })].filter((x) => !!x) as string[]
  return all.length ? all.reduce((a, b) => t('{a} or {b}', { a, b })) : t('Nothing left to steer with')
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
