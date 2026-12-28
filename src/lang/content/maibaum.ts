import { MAPS } from '../../game/maibaum/maps'
import { AWARDS, LEVEL } from '../../ui/maibaum/MbRoom'
import { SAY } from '../../ui/maibaum/words'

/** The signposts at the border: a road has the same name in two villages. */
const roads = [...new Set(MAPS.flatMap((m) => m.exits.map((e) => e.name)))]
export const texts: string[] = [...MAPS.map((m) => m.about), ...roads, ...Object.values(LEVEL), ...Object.values(SAY), ...AWARDS.map((a) => a[1])]
