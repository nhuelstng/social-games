import { TOWNS } from '../../game/bockerl/land'
import { NAMES } from '../../ui/bockerl/Ground'
import { GOODS } from '../../ui/bockerl/words'

export const texts: string[] = [...Object.values(GOODS), ...TOWNS.map((x) => x.name), ...NAMES.map((x) => x[0])]
