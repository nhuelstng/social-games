import { describe, expect, it } from 'vitest'
import { aimAt, CALM, type Dot, flicking, release } from './swing'

const from: Dot = { x: 200, y: 400, t: 0 }
/** Pull back to (dx, back), wait, flick forward at `v` px/s, bending off by `hook` px on the second half. */
function swing({ dx = 0, back = 100, v = CALM, hook = 0, hz = 60, len = 130 } = {}): Dot[] {
  const dots: Dot[] = [from], x = 200 + dx, y = 400 + back
  let t = 0
  for (let i = 1; i <= 20; i++) dots.push({ x: 200 + (dx * i) / 20, y: 400 + (back * i) / 20, t: (t += 16) })
  dots.push({ x, y, t: (t += 200) })
  const T = (len / v) * 1000, start = t
  // straight back over where it began
  for (; t < start + T;) {
    t = Math.min(start + T, t + 1000 / hz)
    const u = (t - start) / T, late = Math.max(0, u - 0.5) * 2
    dots.push({ x: x - (dx / back) * len * u + hook * late, y: y - len * u, t })
  }
  return dots
}

describe('the swing', () => {
  it('aims away from the finger, and further back is further', () => {
    expect(aimAt(from, { x: 200, y: 410, t: 1 })).toBeNull()
    const straight = aimAt(from, { x: 200, y: 500, t: 1 })!, left = aimAt(from, { x: 190, y: 500, t: 1 })!
    expect(straight.a).toBe(0)
    expect(left.a).toBeGreaterThan(100)
    expect(aimAt(from, { x: 200, y: 540, t: 1 })!.p).toBeGreaterThan(straight.p + 400)
    expect(aimAt(from, { x: 0, y: 900, t: 1 })!.a).toBeLessThanOrEqual(1000)
  })
  it('throws a calm flick where the preview said', () => {
    const f = release(from, swing())!, aim = aimAt(from, { x: 200, y: 500, t: 0 })!
    expect(Math.abs(f.shot.p - aim.p)).toBeLessThan(35)
    expect([f.shot.a, f.shot.w]).toEqual([0, 0])
  })
  it('goes further the quicker the flick, whatever the screen’s rate', () => {
    for (const hz of [60, 120, 240]) {
      const p = [500, 800, 1200, 2000, 3200].map((v) => release(from, swing({ v, hz }))!.shot.p)
      expect(p, `${hz} Hz`).toEqual([...p].sort((a, b) => a - b))
      expect(p[4] - p[0]).toBeGreaterThan(300)
    }
    // A thumb that is a tenth too quick misses by a few decimetres, not metres.
    expect(release(from, swing({ v: 1265 }))!.shot.p - release(from, swing())!.shot.p).toBeLessThan(45)
  })
  it('spins to the side the flick hooks to, and forgives a crooked thumb', () => {
    expect(release(from, swing({ hook: 60 }))!.spin).toBeGreaterThan(0.5)
    expect(release(from, swing({ hook: -60 }))!.spin).toBeLessThan(-0.5)
    expect(release(from, swing({ hook: 6 }))!.spin).toBe(0)
    expect(release(from, swing({ dx: 30 }))!.spin).toBe(0)
  })
  it('puts it back down without a flick', () => {
    expect(release(from, swing({ v: 150 }))).toBeNull()
    expect(release(from, [from, { x: 200, y: 400, t: 50 }, { x: 200, y: 400, t: 60 }])).toBeNull()
    const pulled = swing().slice(0, 22)
    expect(release(from, pulled)).toBeNull()
    expect(flicking(pulled)).toBeNull()
    expect(flicking(swing().slice(0, 27))?.y).toBe(500)
  })
  it('does not mind a finger that rests a moment before it lifts, or an “up” in the same place', () => {
    const dots = swing(), end = dots.at(-1)!, calm = release(from, dots)!.shot
    expect(release(from, [...dots, { ...end, t: end.t + 6 }])!.shot).toEqual(calm)
    expect(release(from, [...dots, { ...end, t: end.t + 30 }, { ...end, y: end.y + 1, t: end.t + 80 }])!.shot).toEqual(calm)
  })
  it('sees that same speed in a mouse with odd time stamps', () => {
    const dots = swing({ hz: 125 }).map((d) => ({ ...d, t: Math.floor(d.t) }))
    expect(Math.abs(release(from, dots)!.tempo)).toBeLessThan(0.15)
  })
})
