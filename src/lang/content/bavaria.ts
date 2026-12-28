import { AGES, BUILDINGS, PEOPLES, POWERS, RES, TECHS, UNITS } from '../../game/bavaria/catalog'
import { MAYORS } from '../../game/bavaria/game'
import { MAPS } from '../../game/bavaria/land'
import { DOING } from '../../ui/bavaria/BattleView'
import { LEVEL_NAMES, MODE_NAMES } from '../../ui/bavaria/BvRoom'

export const texts: string[] = [
  ...MAYORS, ...Object.values(LEVEL_NAMES), ...MODE_NAMES.map(([, x]) => x), ...AGES.map((x) => x.name),
  ...[MAPS, Object.values(UNITS), Object.values(BUILDINGS), Object.values(TECHS), Object.values(POWERS)].flat().flatMap((x) => [x.name, x.about]),
  ...Object.values(PEOPLES).flatMap((x) => [x.name, x.about, ...x.perks, x.wonder, x.town]), ...RES, ...Object.values(DOING),
]
