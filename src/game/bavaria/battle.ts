// A battle between villages, the same on every device (../lockstep.ts).
import { type Deps, Lockstep, type Rules } from '../lockstep'
import { think } from './bot'
import { HZ, Sim } from './sim'
import type { Battle, Cmd } from './types'

const RULES: Rules<Battle, Sim, Cmd> = {
  hz: HZ,
  open: (run, saved) => new Sim(run, saved),
  seat: (run, id) => run.sides.findIndex((x) => x.id === id),
  minds: (run) => run.sides.map((x) => (x.bot ? [] : [x.id])),
  // A mayor looks after a village whose player is away.
  think: (sim, own, bot, run) => think(sim, own, bot ? run.level : 'normal', Math.random),
  // Whoever has the most points wins.
  stop: (sim) => sim.finish(sim.leader(), 'stopped'),
}
export class BattleRuntime extends Lockstep<Battle, Sim, Cmd> {
  constructor(run: Battle, d: Deps<Sim>) {
    super(run, d, RULES)
  }
}
