import { DRIVERS, ITEMS, TEAMS, VEHICLES } from '../../game/kart/catalog'
import { LEVELS, MAPS } from '../../game/kart/maps'
import { BARS, BOTS, WHERE } from '../../ui/kart/Garage'
import { LAYOUTS } from '../../ui/kart/hands'
import { LOOKS } from '../../ui/kart/maps'
import { COUNT } from '../../ui/kart/RaceView'
import { HIT_BY } from '../../ui/kart/words'

const letters = (s: string) => /\p{Ll}{2}/u.test(s)
/** Names of courses and the signs along them stay as they are. */
export const texts: string[] = [
  ...DRIVERS.flatMap((x) => [x.name, x.note]), ...VEHICLES.flatMap((x) => [x.name, x.note]), ...ITEMS.flatMap((x) => [x.name, x.note]), ...TEAMS.map((x) => x.name),
  ...LEVELS.flatMap((x) => [x.name, x.note]), ...MAPS.map((m) => m.note), ...BOTS.map(([, x]) => x), ...BARS.map(([x]) => x),
  ...Object.values(LAYOUTS).flatMap((x) => [x.name, x.drift, x.item]).filter(letters), 'Shift', 'Space',
  ...Object.values(HIT_BY), ...WHERE, ...COUNT,
  // What is shouted at you on the way.
  ...Object.values(LOOKS).flatMap((l) =>
    [l.pit.says, l.roller?.says, l.pendulum?.says, l.jam?.opens, l.jam?.says, l.toll?.says, l.blast?.says, l.blast?.shut, l.train?.says, l.bar?.says, l.press?.says, l.bumper?.says, l.launch?.says, l.flood?.says, l.chase?.warns, l.chase?.says, l.strike?.says, l.crosser.says].filter((x) => x !== undefined),
  ),
]
