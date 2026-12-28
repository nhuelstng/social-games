import { RINKS } from '../../game/eisstock/rinks'
import { LEVEL, MODE, SHOUTS, SIDES } from '../../ui/eisstock/words'

/** What people shout stays Bavarian for everybody; what it means doesn't. */
export const texts: string[] = [...RINKS.map((r) => r.about), ...SIDES.map((s) => s.name), ...Object.values(LEVEL), ...Object.values(MODE), ...SHOUTS.map((s) => s.means)]
