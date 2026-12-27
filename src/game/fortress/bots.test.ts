import { describe, expect, it, vi } from 'vitest'
import { think } from './bot'
import type { LandId } from './land'
import { Sim } from './sim'
import type { Cmd, Level, Side } from './types'

vi.setConfig({ testTimeout: 90_000 })
const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647
function play(mode: 'hold' | 'feud', land: LandId, level: Level, levels: Level[], minutes: number, seed: number) {
  const sides: Side[] = [{ ids: ['a'], name: 'A', team: 0 }, { ids: [], name: 'B', team: 1, ...(mode === 'hold' ? { horde: true } : {}) }]
  const sim = new Sim({ land, seed, sides, minutes, mode, waves: 5, level }), rng = dice(seed)
  while (!sim.s.over && sim.s.t < 45 * 600) sim.step(sides.flatMap((_, own) => think(sim, own, levels[own], rng).map((c) => [own, c] as [number, Cmd])))
  return sim.s.over
}
describe('stewards', () => {
  it('hold a castle against an easy siege', () => {
    const held = (['anger', 'fluss', 'fels'] as const).filter((land) => play('hold', land, 'easy', ['normal', 'normal'], 0, 5)?.how === 'held')
    expect(held.length).toBeGreaterThanOrEqual(2)
  })
  it('bring a feud to an end, and the harder one usually wins', () => {
    const won = ([['anger', 5], ['fluss', 6], ['fels', 7]] as const).filter(([land, seed]) => play('feud', land, 'normal', ['easy', 'hard'], 40, seed)?.team === 1)
    expect(won.length).toBeGreaterThanOrEqual(2)
  })
})
