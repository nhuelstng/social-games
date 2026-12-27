// A siege, the same on every device (../lockstep.ts). In `hold` several people command one castle.
import { type Deps, Lockstep, type Rules } from '../lockstep'
import { think } from './bot'
import { HZ } from './catalog'
import { Sim } from './sim'
import type { Cmd, Siege } from './types'

const RULES: Rules<Siege, Sim, Cmd> = {
  hz: HZ,
  open: (run, saved) => new Sim(run, saved),
  seat: (run, id) => run.sides.findIndex((x) => x.ids.includes(id)),
  minds: (run) => run.sides.map((x) => x.ids),
  // A steward looks after a castle while everybody who commands it is away.
  think: (sim, own, bot, run) => think(sim, own, bot && run.mode === 'feud' ? run.level : 'normal', Math.random),
  stop: (sim) => (sim.run.mode === 'hold' ? sim.finish(null, 'stopped') : sim.finish(sim.leader(), 'stopped')),
}
export class SiegeRuntime extends Lockstep<Siege, Sim, Cmd> {
  constructor(run: Siege, d: Deps<Sim>) {
    super(run, d, RULES)
  }
}
