import { SPOT } from '../../ui/gmoa/LandMap'
import { NAMES } from '../../ui/gmoa/Table'
import { GOOD_NAME } from '../../ui/gmoa/art'
import { CARD } from '../../ui/gmoa/words'

export const texts: string[] = [...Object.values(GOOD_NAME), ...Object.values(CARD).flatMap((c) => [c.name, c.text]), ...NAMES, ...Object.values(SPOT)]
