import { describe, expect, it, vi } from 'vitest'

vi.stubGlobal('location', { search: '' })
vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} })
vi.stubGlobal('navigator', { maxTouchPoints: 0, getGamepads: () => [null, { index: 1, connected: true, buttons: Array(17) }] })
const { describe: say, panes, settle } = await import('./hands')

describe('who steers with what', () => {
  it('leaves the first driver whatever the others did not take', () => {
    expect(settle([0], {})).toEqual({ 0: 'auto' })
    expect(settle([0, 1], { 1: 'arrows' })).toEqual({ 0: 'auto', 1: 'arrows' })
    expect(say('auto', ['arrows'])).toBe('W A S D keys or Gamepad 2')
    expect(say('auto', ['wasd', 'arrows', 'pad1'])).toBe('Nothing left to steer with')
  })
  it('never gives two people the same keys or gamepad', () => {
    expect(settle([0, 1, 2], { 0: 'pad0', 1: 'pad0', 2: 'arrows' })).toEqual({ 0: 'pad0', 1: 'wasd', 2: 'arrows' })
    // Forgotten after a reload in a private window: both halves of the keyboard are handed out again.
    expect(settle([0, 1, 2], {})).toEqual({ 0: 'auto', 1: 'arrows', 2: 'wasd' })
  })
  it('covers the screen without overlaps; three leave a corner on a wide one', () => {
    const area = (n: number, wide: boolean) => panes(n, wide).reduce((a, r) => a + r.w * r.h, 0)
    for (const wide of [true, false]) for (const n of [1, 2, 4]) expect(area(n, wide)).toBeCloseTo(1)
    expect(area(3, false)).toBeCloseTo(1)
    expect(area(3, true)).toBeCloseTo(0.75)
  })
})
