import { describe, expect, it, vi } from 'vitest'
import { think } from './bot'
import type { PeopleId } from './catalog'
import type { MapId } from './land'
import { Sim } from './sim'
import type { Level } from './types'

vi.setConfig({ testTimeout: 90_000 })
const seeded = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647

/** A whole battle between computers, `levels` one per village. */
function play(peoples: PeopleId[], map: MapId, levels: Level[], minutes: number, seed = 5) {
  const sim = new Sim({ map, seed, minutes, sides: peoples.map((people, team) => ({ id: `b${team}`, name: people, bot: true, people, team })) }), rng = seeded(seed)
  let ages = 0
  while (!sim.s.over && sim.s.t < 60 * 600) {
    sim.step(peoples.flatMap((_, own) => think(sim, own, levels[own], rng).map((c) => [own, c] as [number, unknown])))
    for (const e of sim.events) if (e.e === 'age') ages = Math.max(ages, e.age)
  }
  return { over: sim.s.over!, ages }
}
describe('villages of the computer', () => {
  it('get through a whole battle: ages, armies, a winner', () => {
    const { over, ages } = play(['franken', 'tirol'], 'bergtal', ['normal', 'normal'], 30)
    expect(ages).toBeGreaterThanOrEqual(3)
    expect(over.tally.every((t) => t.gathered > 3000 && t.beaten > 5)).toBe(true)
  })
  it('are easier when they should be', () => {
    // One battle can go either way, three hardly.
    const pairs: [PeopleId, PeopleId, MapId][] = [['niederbayern', 'wien', 'voralpen'], ['oberbayern', 'schwaben', 'bergtal'], ['franken', 'salzburg', 'bergtal']]
    const won = pairs.filter(([a, b, map], i) => play([a, b], map, ['easy', 'hard'], 30, 5 + i).over.team === 1)
    expect(won.length).toBeGreaterThanOrEqual(2)
  })
  it('leave a beginner time to look around', () => {
    // Nobody is home in the first village.
    const sim = new Sim({ map: 'voralpen', seed: 3, minutes: 0, sides: (['wien', 'franken'] as const).map((people, team) => ({ id: `b${team}`, name: people, bot: true, people, team })) }), rng = seeded(3)
    while (sim.s.t < 5 * 600) sim.step(think(sim, 1, 'easy', rng).map((c) => [1, c] as [number, unknown]))
    expect(sim.s.players[0].out).toBe(false)
    expect(sim.s.players[0].tally.lost).toBeLessThan(4)
  })
})
