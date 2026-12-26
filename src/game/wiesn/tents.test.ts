// Every tent has to be walkable, and the money for the hearts within reach.
import { describe, expect, it, vi } from 'vitest'
import type { Mind } from './bot'
import { goalsFor, heartsFor, takings } from './game'
import { type Body, newBody, walk, weightOf } from './move'
import { stepTemp } from './shift'
import { Sim } from './sim'
import { tentOf, TENTS } from './tents'

vi.setConfig({ testTimeout: 30_000 })

describe.each(TENTS)('tent $name', ({ id }) => {
  const tent = tentOf(id)
  it('has everything a kitchen and a bar need', () => {
    for (const k of ['T', 'F', 'S', 'B', 'R', 'K', 'C'] as const) expect(tent.of(k).length, k).toBeGreaterThan(0)
    expect(tent.tables.length).toBeGreaterThanOrEqual(8)
    expect(tent.exits.length * tent.spawns.length).toBeGreaterThan(0)
  })
  it('lets you walk from everywhere to everything', () => {
    for (const goal of [...tent.stations, ...tent.tables, ...tent.exits.map((e) => ({ x: Math.floor(e.x), y: Math.floor(e.y), w: 1, h: 1 }))]) {
      const f = tent.field(goal)
      for (let y = 0; y < tent.h; y++)
        for (let x = 0; x < tent.w; x++) if (!tent.isSolid(x, y)) expect(f[y * tent.w + x], `${x},${y} to ${goal.x},${goal.y}`).toBeGreaterThanOrEqual(0)
    }
  })
  it('keeps people out of walls and tables, however hard they are pushed', () => {
    let seed = 5
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    const b = newBody(tent.spawns[0].x, tent.spawns[0].y)
    for (let i = 0; i < 6000; i++) {
      if (i % 40 === 0) (b.kx = (rnd() - 0.5) * 14), (b.ky = (rnd() - 0.5) * 14)
      walk(b, { x: rnd() * 2 - 1, y: rnd() * 2 - 1 }, { tent, weight: 0, dragging: false, crowd: [], mates: [], t: i / 60 })
      expect(tent.isSolid(Math.floor(b.x), Math.floor(b.y)), `${b.x},${b.y}`).toBe(false)
    }
  })
  it('the goals are fair: temps make two hearts, alone and as a crew', () => {
    for (const crew of [1, 3]) {
      const sim = new Sim(tent, 'regular', 120, 4711), minds = new Map<number, Mind>(), bodies = new Map<number, Body>()
      sim.setCrew(Array.from({ length: crew }, (_, slot) => ({ slot, bot: true })))
      while (sim.s.t < 120_000) {
        for (const w of sim.s.waiters) stepTemp(tent, sim, w.slot, minds, bodies)
        sim.step(1 / 30)
        expect(sim.s.waiters.every((w) => weightOf(w.load) <= 10)).toBe(true)
      }
      const r = sim.result(), all = takings(r), goals = goalsFor(crew, 2)
      expect(heartsFor(all, goals), `${crew}: ${all} of ${goals}`).toBeGreaterThanOrEqual(2)
      expect(all, `${crew}: too easy`).toBeLessThan(goals[2] * 1.7)
      expect(r.sales + r.tips).toBe(sim.s.sales + sim.s.tips)
    }
  })
})
