import { describe, expect, it, vi } from 'vitest'

vi.stubGlobal('location', { search: '' })
const kept = new Map<string, string>()
vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => kept.set(k, v) })
vi.stubGlobal('navigator', { maxTouchPoints: 0, getGamepads: () => [null, { index: 1, connected: true, buttons: Array(17) }] })
const { assign, describe: say, padName, panes, settle } = await import('./hands')
const { keysFor } = await import('./input')
const { Sound } = await import('./audio')

describe('who steers with what', () => {
  it('leaves the first driver whatever the others did not take', () => {
    expect(settle([0], {})).toEqual({ 0: 'auto' })
    expect(settle([0, 1], { 1: 'arrows' })).toEqual({ 0: 'auto', 1: 'arrows' })
    expect(say('auto', ['arrows'])).toBe('W A S D or Gamepad 2')
    expect(say('auto', ['wasd', 'arrows', 'pad1'])).toBe('I J K L')
    expect(say('auto', ['wasd', 'arrows', 'ijkl', 'numpad', 'pad1'])).toBe('Nothing left to steer with')
  })
  it('never gives two people the same keys or gamepad', () => {
    expect(settle([0, 1, 2], { 0: 'pad0', 1: 'pad0', 2: 'arrows' })).toEqual({ 0: 'pad0', 1: 'wasd', 2: 'arrows' })
    // Forgotten after a reload in a private window: both halves of the keyboard are handed out again.
    expect(settle([0, 1, 2], {})).toEqual({ 0: 'auto', 1: 'arrows', 2: 'wasd' })
    expect(settle([0, 1, 2, 3], {})).toEqual({ 0: 'auto', 1: 'arrows', 2: 'wasd', 3: 'ijkl' })
  })
  it('swaps when somebody takes what another driver has', () => {
    const seats = [0, 1, 2]
    expect(assign(seats, { 0: 'pad1', 1: 'arrows', 2: 'wasd' }, 2, 'arrows')).toEqual({ 0: 'pad1', 1: 'wasd', 2: 'arrows' })
    expect(assign(seats, { 0: 'pad1', 1: 'arrows', 2: 'wasd' }, 1, 'pad1')).toEqual({ 0: 'arrows', 1: 'pad1', 2: 'wasd' })
    // Only the first driver can have whatever is left; anybody else gets something of their own.
    expect(assign(seats, { 0: 'auto', 1: 'arrows', 2: 'wasd' }, 0, 'arrows')).toEqual({ 0: 'arrows', 1: 'ijkl', 2: 'wasd' })
    expect(assign(seats, { 0: 'pad1', 1: 'arrows', 2: 'wasd' }, 0, 'auto')).toEqual({ 0: 'auto', 1: 'arrows', 2: 'wasd' })
    // Whatever is tapped, the result is one that `settle` leaves alone.
    const all = ['arrows', 'wasd', 'ijkl', 'numpad', 'pad0', 'pad1'] as const
    let now = settle(seats, {})
    for (let i = 0; i < 60; i++) {
      now = assign(seats, now, (i * 7) % 3, all[(i * 5) % 6])
      expect(settle(seats, now)).toEqual(now)
      expect(new Set(Object.values(now)).size).toBe(3)
    }
  })
  it('no key ever moves two karts', () => {
    const sets = [['auto', 'arrows', 'numpad'], ['arrows', 'wasd', 'ijkl', 'numpad'], ['auto', 'ijkl'], ['auto', 'wasd', 'arrows']] as const
    for (const set of sets) {
      const codes = set.flatMap((b, i) => Object.keys(keysFor(b, set.filter((_, j) => j !== i))))
      expect(new Set(codes).size, set.join()).toBe(codes.length)
      for (const [i, b] of set.entries()) expect(new Set(Object.values(keysFor(b, set.filter((_, j) => j !== i)))).size, b).toBe(6)
    }
    expect(keysFor('auto', []).NumpadEnter).toBe('item')
    expect(keysFor('pad0', [])).toEqual({})
  })
  it('calls a gamepad by its name', () => {
    expect(padName({ id: 'Xbox 360 Controller (XInput STANDARD GAMEPAD Vendor: 045e Product: 028e)' })).toBe('Xbox 360 Controller')
    expect(padName({ id: '045e-028e-Microsoft X-Box 360 pad' })).toBe('Microsoft X-Box 360 pad')
    expect(padName(undefined)).toBe('')
  })
  it('covers the screen without overlaps; three leave a corner on a wide one', () => {
    const area = (n: number, wide: boolean) => panes(n, wide).reduce((a, r) => a + r.w * r.h, 0)
    for (const wide of [true, false]) for (const n of [1, 2, 4]) expect(area(n, wide)).toBeCloseTo(1)
    expect(area(3, false)).toBeCloseTo(1)
    expect(area(3, true)).toBeCloseTo(0.75)
  })
})

describe('how loud it is', () => {
  it('is remembered, tells whoever shows it, and turning a slider up ends the silence', () => {
    const a = new Sound(), seen = vi.fn()
    expect(a.volume).toEqual({ music: 0.6, fx: 1 })
    a.subscribe(seen)
    a.setVolume('music', 0)
    a.setVolume('fx', 0.35)
    expect(seen).toHaveBeenCalledTimes(2)
    expect(new Sound().volume).toEqual({ music: 0, fx: 0.35 })
    a.setMuted(true)
    expect(new Sound().muted).toBe(true)
    a.setVolume('music', 0)
    expect(a.muted).toBe(true)
    a.setVolume('music', 0.5)
    expect(new Sound().muted).toBe(false)
    kept.set('sg:kart:music', 'loud')
    expect(new Sound().volume.music).toBe(0.6)
  })
})
