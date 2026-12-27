import { BUILDINGS, GOOD, GOODS, RATIONS, TAXES, UNITS } from '../../game/fortress/catalog'
import { SIDE_NAMES } from '../../game/fortress/game'
import { LANDS, landOf } from '../../game/fortress/land'
import { REASONS, SHELVES } from '../../ui/fortress/Books'
import { LEVEL_NAMES, MODE_NAMES } from '../../ui/fortress/FtRoom'
import { TAB_NAMES, WHY } from '../../ui/fortress/SiegeView'

export const texts: string[] = [
  ...SIDE_NAMES, ...Object.values(LEVEL_NAMES), ...MODE_NAMES.map(([, x]) => x), ...LANDS.flatMap((x) => [x.name, x.about]), ...landOf('anger', 1, 1).entries.map((x) => x.name),
  ...Object.values(BUILDINGS).flatMap((x) => [x.name, x.about]), ...Object.values(UNITS).flatMap((x) => [x.name, x.about]),
  // As a heading, and in the middle of a sentence.
  ...GOODS.flatMap((g) => [GOOD[g].name, g]), 'gold', 'food',
  ...[...TAXES, ...RATIONS].map((x) => x.name), ...Object.values(REASONS).flat().filter(Boolean), ...SHELVES.map(([, x]) => x),
  ...Object.values(TAB_NAMES), ...Object.values(WHY),
  // Buttons and map come from ui/bavaria.
  'Sure?', '{n} of {all} health', 'Map of the land',
]
