// Every course there is. To add one: describe it in a file here, append it to
// MAPS, give it scenery in ui/kart/maps/, run the tests. See AGENTS.md.
import { type Level, Track } from '../track'
import { alm } from './alm'
import { brenner } from './brenner'
import { christkindl } from './christkindl'
import { dungeon } from './dungeon'
import { flipper } from './flipper'
import { flughafen } from './flughafen'
import { garmisch } from './garmisch'
import { hallertau } from './hallertau'
import { himmel } from './himmel'
import { kasladen } from './kasladen'
import { muenchen } from './muenchen'
import { passau } from './passau'
import { rauhnacht } from './rauhnacht'
import { salz } from './salz'
import { schloss } from './schloss'
import { stamm } from './stamm'
import { stueberl } from './stueberl'
import { sudhaus } from './sudhaus'
import { wiesn } from './wiesn'
import { zugspitze } from './zugspitze'

export const MAPS = [alm, rauhnacht, muenchen, wiesn, garmisch, himmel, kasladen, sudhaus, stueberl, christkindl, brenner, schloss, salz, stamm, dungeon, flipper, flughafen, hallertau, passau, zugspitze] as const
/** Easiest first; the picker shows them in these groups. */
export const LEVELS: { id: Level; name: string; note: string }[] = [
  { id: 'simple', name: 'Simple', note: 'One road, one joke. Good for a first race.' },
  { id: 'medium', name: 'Medium', note: 'Holes, gusts and gates. Look where you’re going.' },
  { id: 'complex', name: 'Complex', note: 'Long, with several roads at once and no time to choose.' },
]
export type MapId = (typeof MAPS)[number]['id']
export const isMapId = (x: unknown): x is MapId => MAPS.some((m) => m.id === x)

const built = new Map<string, Track>()
/** Unknown ids (a room saved by an older version) fall back to the first map. */
export function trackOf(id: MapId | undefined): Track {
  const def = MAPS.find((m) => m.id === id) ?? MAPS[0]
  let t = built.get(def.id)
  if (!t) built.set(def.id, (t = new Track(def)))
  return t
}
