import { PLACES } from '../../game/rauhnacht/map'
import { DO, ROLE, TODO } from '../../ui/rauhnacht/words'

export const texts: string[] = [...PLACES.map((p) => p.about), ...Object.values(ROLE), ...Object.values(DO), ...Object.values(TODO).flat()]
