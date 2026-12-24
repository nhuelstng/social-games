import { describe, expect, it } from 'vitest'
import { Adapt } from './adapt'

const run = (a: Adapt, secs: number, dt: (level: number) => number) => {
  const seen = [a.level]
  for (let t = 0; t < secs; ) {
    const d = dt(a.level)
    t += d
    if (a.frame(d)) seen.push(a.level)
  }
  return seen
}

describe('picture quality', () => {
  it('stays sharp on a fast device', () => expect(run(new Adapt(), 60, () => 1 / 60)).toEqual([0]))
  it('gets out of trouble within two seconds', () => {
    const a = new Adapt()
    run(a, 2, (l) => [0.05, 0.035, 0.016, 0.012][l])
    expect(a.level).toBe(2)
  })
  it('settles: a sharper step is tried once, not over and over', () => {
    const a = new Adapt()
    const seen = run(a, 200, (l) => [0.026, 1 / 60, 1 / 60, 1 / 60][l])
    expect(a.level).toBe(1)
    expect(seen.length).toBeLessThanOrEqual(4)
  })
  it('recovers after a slow start', () => {
    const a = new Adapt(2)
    run(a, 30, () => 1 / 60)
    expect(a.level).toBe(0)
  })
  it('leaves the picture alone when something else limits the frames', () => {
    const a = new Adapt()
    run(a, 10, () => 1 / 30)
    expect(a.level).toBe(0)
  })
  it('ignores pauses', () => expect(run(new Adapt(), 30, () => 0.5)).toEqual([0]))
})
