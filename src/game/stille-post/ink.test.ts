import { describe, expect, it } from 'vitest'
import { FILLER_DRAWINGS } from './fillers'
import { curve, decodeInk, encodeInk, encodeStroke, GRID, inkOk, MAX_INK, RUBBER, simplify, type Stroke } from './ink'

/** Largest distance of any point of `a` from the polyline `b`. */
function apart(a: number[], b: number[]) {
  let worst = 0
  for (let i = 0; i < a.length; i += 2) {
    let best = Infinity
    for (let k = 0; k < b.length - 2; k += 2) {
      const dx = b[k + 2] - b[k]
      const dy = b[k + 3] - b[k + 1]
      const l = dx * dx + dy * dy
      const t = l ? Math.min(1, Math.max(0, ((a[i] - b[k]) * dx + (a[i + 1] - b[k + 1]) * dy) / l)) : 0
      best = Math.min(best, Math.hypot(a[i] - b[k] - t * dx, a[i + 1] - b[k + 1] - t * dy))
    }
    worst = Math.max(worst, best)
  }
  return worst
}

/** A finger moving through these corners, a few units per event, with a slight tremble. */
function finger(corners: number[], stepLength = 6) {
  const out: number[] = []
  for (let i = 0; i < corners.length - 2; i += 2) {
    const [x0, y0, x1, y1] = corners.slice(i, i + 4)
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / stepLength)
    for (let k = 0; k < n; k++) out.push(x0 + ((x1 - x0) * k) / n + Math.sin(out.length) * 0.4, y0 + ((y1 - y0) * k) / n + Math.cos(out.length * 1.7) * 0.4)
  }
  return [...out, ...corners.slice(-2)]
}
const round = (cx: number, cy: number, r: number, turns = 1, grow = 0) =>
  Array.from({ length: Math.ceil(turns * 240) + 1 }, (_, i) => {
    const a = (i / 240) * 2 * Math.PI
    return [cx + (r + grow * a) * Math.cos(a), cy + (r + grow * a) * Math.sin(a)]
  }).flat()

describe('ink', () => {
  it('comes back from the string as it went in', () => {
    const strokes: Stroke[] = [
      { colour: 0, size: 0, pts: [0, 0] },
      { colour: RUBBER, size: 2, pts: [1000, 0, 0, 1000, 1000, 1000, 970, 1000, 969, 1000] },
      { colour: 6, size: 1, pts: [500, 500, 531, 469, 469, 531] },
    ]
    const ink = encodeInk(strokes)
    expect(decodeInk(ink)).toEqual(strokes)
    expect(JSON.stringify(ink)).toHaveLength(ink.length + 2)
  })

  it('survives every step length', () => {
    for (let d = 0; d <= GRID; d++) {
      const s = { colour: 1, size: 1, pts: [0, GRID, d, GRID - d, 0, GRID] }
      expect(decodeInk(encodeStroke(s))).toEqual([s])
    }
  })

  it('refuses what is no drawing', () => {
    const good = encodeStroke({ colour: 0, size: 0, pts: [10, 10, 20, 20] })
    expect(inkOk(good)).toBe(true)
    for (const bad of [null, undefined, 5, {}, [], '', '|', good + '|', '|' + good, good + '||' + good, good.slice(0, -1), good + '"', good + 'ä', good + '\u0000', 'x'.repeat(MAX_INK + 1), ' ' + good])
      expect(inkOk(bad), JSON.stringify(bad)).toBe(false)
    // off the paper
    expect(inkOk(encodeStroke({ colour: 0, size: 0, pts: [10, 10, -5, 20] }))).toBe(false)
    expect(inkOk(encodeStroke({ colour: 0, size: 0, pts: [GRID + 1, 10] }))).toBe(false)
    expect(inkOk(encodeStroke({ colour: 9, size: 0, pts: [1, 1] }))).toBe(false)
    // nothing but rubbing out
    expect(inkOk(encodeStroke({ colour: RUBBER, size: 0, pts: [1, 1, 5, 5] }))).toBe(false)
    let seed = 1
    for (let i = 0; i < 3000; i++) {
      const junk = Array.from({ length: i % 30 }, () => String.fromCharCode(30 + ((seed = (seed * 16807) % 2147483647) % 100))).join('')
      expect(() => decodeInk(junk)).not.toThrow()
    }
  })

  it.each([
    ['a triangle', finger([200, 800, 500, 200, 800, 800, 200, 800])],
    ['a long straight line', finger([10, 10, 990, 700])],
    ['a circle', round(500, 500, 300)],
    ['a tiny circle', round(500, 500, 14)],
    ['a spiral', round(500, 500, 10, 5, 12)],
    ['a zigzag', finger(Array.from({ length: 30 }, (_, i) => [100 + i * 25, i % 2 ? 300 : 500]).flat())],
    ['a wave', Array.from({ length: 300 }, (_, i) => [100 + i * 2.6, 500 + Math.sin(i / 18) * 160]).flat()],
    ['a line that turns into a hook', [...finger([100, 500, 700, 500]), 712, 506, 722, 516, 727, 530, 722, 545, 710, 553, 698, 550]],
  ])('keeps the shape of %s, with far fewer points', (_, raw) => {
    const kept = simplify(raw)
    const line = curve(kept)
    expect(apart(raw, line), 'the drawn line leaves the finger').toBeLessThan(3)
    expect(apart(line, raw), 'the drawn line bulges').toBeLessThan(3)
    expect(kept.length).toBeLessThan(raw.length / 2)
  })

  it('makes dots of taps', () => {
    expect(simplify([500.2, 500.4])).toEqual([500, 500])
    expect(simplify([500.2, 500.4, 500.3, 500.1])).toEqual([500, 500])
    expect(curve([500, 500])).toEqual([500, 500])
    expect(simplify([-20, 1200])).toEqual([0, 1000])
  })

  it('has fillers that are drawings', () => {
    for (const f of FILLER_DRAWINGS) {
      expect(inkOk(f)).toBe(true)
      expect(f.length).toBeLessThan(2500)
    }
  })
})
