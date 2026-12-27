// A night without a picture, for the tests.
import { Gang } from './bot'
import type { Body } from './move'
import { SIM_DT, stepBot } from './night'
import { Sim } from './sim'
import { type NightResult, type Side, THIEF, WATCH } from './types'
import type { Village } from './village'

/** Two villages of bots; `peek` looks over their shoulders after every step. */
export function playNight(v: Village, thieves: number, watch: number, seed: number, secs: number, peek?: (sim: Sim) => void): NightResult {
  const crew = Array.from({ length: thieves + watch }, (_, slot) => ({ slot, side: (slot < thieves ? THIEF : WATCH) as Side, bot: true }))
  const sim = new Sim(v, seed, crew)
  let s = seed
  const rng = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  const gangs = [new Gang(v, rng), new Gang(v, rng)], bodies = new Map<number, Body>(), nobody = new Set<number>()
  while (sim.s.t < secs * 1000 && !sim.s.stolen) {
    for (const p of sim.s.people) stepBot(sim, p.slot, gangs[p.side], bodies, nobody)
    sim.step(SIM_DT)
    peek?.(sim)
  }
  return sim.result()
}
