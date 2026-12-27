import { RANK_NAME, SUIT_NAME } from '../../game/schafkopf/cards'
import { KIND_ROWS } from '../../ui/schafkopf/SkTable'

export const texts: string[] = [...Object.values(SUIT_NAME), ...Object.values(RANK_NAME), ...KIND_ROWS.map((r) => r.label)]
